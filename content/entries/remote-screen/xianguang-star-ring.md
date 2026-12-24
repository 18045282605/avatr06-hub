---
id: xianguang-star-ring
title: 弦光星环屏系统：displayPolicy 上屏、全屏浮层、三档布局与接缝羽化
module: remote-screen
type: reference
tags: [弦光, Xianguang, 星环屏, 远端屏, 4032x284, 接缝, displayPolicy, Overlay, SurfaceTexture]
summary: 弦光绕过原厂限制把 Activity 投到 4032×284 星环屏：dumpsys displayPolicy disable→setLaunchDisplayId→900ms 后 enable；驻车时搬树到全屏 overlay；三档布局 NO_MAP left=1042、WITH_MAP left=1952，16 段 smoothstep 羽化。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 4. 星环屏系统（最值得看的部分）

### 4.1 找屏

`StarRingDisplay.find()` 遍历 `DisplayManager.getDisplays()`：

- 跳过默认屏与 `STATE_OFF` 的屏；
- 用 `getRealSize()` 判断；
- 名称含 `cluster` 或 `ace screen`，**或**分辨率 `x >= 3000 && y <= 400`；
- 命中后记录 `displayId`，后续统一用这个 ID。

4032×284 的屏正好命中尺寸条件。

### 4.2 绕过原厂上屏限制

源码注释写得很直白：固件用 display policy 把非系统 Activity 挡在星环屏外，原厂 `dumpsys` 命令可以临时打开，参考第三方 App 的做法。

启动线程 `star-ring-launch` 里的顺序：

```java
boolean confirmed = policy("disable");      // dumpsys hwIviManager displayPolicy disable
if (!confirmed) Log.w(...);                 // 即使没确认也照样尝试
MAIN.post(() -> launch(session, revision)); // startActivity + setLaunchDisplayId
SystemClock.sleep(900);                     // 关键 900ms 窗口
policy("enable");                           // dumpsys hwIviManager displayPolicy enable
```

`policy(action)` 的实现：

- `new ProcessBuilder("dumpsys", "hwIviManager", "displayPolicy", action)`；
- 最多等 2.5 秒；
- 输出必须包含 `Policy disable` / `Policy enable` 才算 `confirmed`，否则打 warning；
- 无 root，只需要 App 拿到 `android.permission.DUMP`。

启动方式：

```java
Intent intent = new Intent(app, StarRingActivity.class)
    .addFlags(NEW_TASK | CLEAR_TOP | SINGLE_TOP);
ActivityOptions options = ActivityOptions.makeBasic()
    .setLaunchDisplayId(session.displayId);
app.startActivity(intent, options.toBundle());
```

**和咱们现有方案对比**：

| 方案 | 权限 | 做法 | 风险/备注 |
|---|---|---|---|
| 弦光 | `DUMP` | `dumpsys hwIviManager displayPolicy disable` → `setLaunchDisplayId` → 900ms 后 `enable` | 依赖固件有 `hwIviManager` 命令；进程若恰在 900ms 内被杀，policy 可能停在 disable 状态，需要补 `enable` 兜底 |
| 咱们之前 | shell/adb | `am display move-stack <rootTaskId> 1` 搬任务 | 不依赖 App 持 DUMP，但时序更重、不适合 App 内自启动 |

建议：实车先手测 `adb shell dumpsys hwIviManager displayPolicy` 是否存在、输出什么，再决定要不要把“临时 disable + 启动 + enable”做成我们自己的备用上屏路径。

### 4.3 星环 Activity 的生命周期与恢复

- 启动超时 6.5 秒，停止超时 2.5 秒；超时直接 `fail()`。
- `onResume` 发 `PROJECTION_STARTED`；`onStop` 发 `PROJECTION_HIDDEN` 并暂停视频、停档位/红绿灯、暂停音乐；`onDestroy` 发 `PROJECTION_CLOSED`。
- 非配置变更的销毁才报 `CLOSED`。
- 用户手动打开后会保存 `star_restore_mode` 与 `star_restore_fullscreen`；亮屏/解锁后 `WakeRestore` 按 **2s、3s、4.5s、6.5s、8s、10s** 六次重试；若平台不可交互/未解锁则等下一轮。
- 如果进程和服务还活着，先用 `RESUME_PLAYBACK`；活着的会话能直接 `SET_CONTENT` 切壁纸/舞台，不重新走 displayPolicy。
- 收到 `Intent` 若缺少 `mode`、`display_id`、`session`、`status` Binder 等必需参数，会打 `projection_rejected` 并结束，避免系统按旧 Intent 恢复出一个无主 Activity。

### 4.4 驻车全屏浮层（Activity → Overlay 搬树）

`StarRingActivity` 在 **驻车 + 壁纸模式 + 全屏** 时，不满足于 Activity 窗口：通过 `StarRingFullscreenOverlay` 把整个渲染视图搬到 `TYPE_APPLICATION_OVERLAY` 窗口里，让它在系统 UI 层级里盖住原厂元素。

关键实现：

1. 先拿到目标屏上下文：

```java
Context screen = context.createDisplayContext(display);
Context window = Build.VERSION.SDK_INT >= 30
    ? screen.createWindowContext(TYPE_APPLICATION_OVERLAY, null) : screen;
```

2. 添加 LayoutParams 标志：
   `FLAG_NOT_FOCUSABLE | FLAG_NOT_TOUCHABLE | FLAG_LAYOUT_IN_SCREEN | FLAG_LAYOUT_NO_LIMITS | FLAG_FULLSCREEN | FLAG_HARDWARE_ACCELERATED`，`PixelFormat.TRANSLUCENT`，并 `setFitInsetsTypes(0)`。
3. 把 `ProjectionLayout` 从 Activity 的 `android.R.id.content` 移除，再 `addView` 到 overlay 的 WindowManager；
4. 退出驻车/全屏时反向搬回 Activity 窗口。
5. 切换前调用 `video.beginWindowMove()`、`video.endWindowMove()`：`TextureVideoView` 会暂时“忽略” `onSurfaceTextureDestroyed`，保住当前 `SurfaceTexture`，新窗口重新挂上同一个纹理，避免 SurfaceView 重建导致黑帧或视频重播。
6. `ExternalSoundOverlayService.raiseStarOverlays()` 通过 `startForegroundService` 带 `RAISE_STAR_OVERLAYS` 动作，把主进程挂在星环屏上的读数/充电浮窗重新 raise 到全屏浮层之上。

这套“display context + createWindowContext + overlay + Surface 保持”与之前总结里“副屏浮窗必换 WM”的经验一致，是同一套系统机制。

### 4.5 星环屏画面布局：三档位 + 接缝羽化

`StarRingWallpaperLayout` 定义三档：

| 档位 | 左边界 `left` | 显示宽 `width` | 编码宽 `encodedWidth` | 使用时机 |
|---|---:|---:|---:|---|
| `FULL` | 0 | 4032 | 4032 | 驻车或手动全屏，且不是 TERRAIN 舞台、不保留微地图 |
| `NO_MAP` | 1042 | 2990 | 2992 | 行驶中默认；左侧 0–1042 留给原厂仪表/SR，右侧贴壁纸 |
| `WITH_MAP` | 1952 | 2080 | 2080 | 中间要留 910 px 给微地图/红绿灯徽标 |

三档**右边缘共用 4032**；`leftAt(displayWidth)` 按比例换算到其他分辨率；编码宽向上对齐到 4 的倍数。

布局选择逻辑：

```text
FULL        当 !sonicLayout && !reserveMiniMap && (parked || manualFullWallpaper)
WITH_MAP    非全屏且 reserveMiniMap
NO_MAP      其余
```

TERRAIN（音域回响）强制 `sonicLayout=true`，所以永远不占全宽；RAIN 舞台不受 `sonicLayout` 限制，驻车时仍可全宽。

**行驶中隐藏裁剪**：即使状态是 `FULL`，只要 `!parked`，`ProjectionLayout.draw()` 仍会 `clipRect` 到 `NO_MAP.leftAt(width)`，因为原厂仪表层在行驶时会压在满宽壁纸上面；同时把左侧边缘渐变的 `start` 设为 1042 的位置。

**接缝**：

- 日间集群底色：`#E8EAEE`（`ThemeColors.STAR_RING_DAY_BACKGROUND`）
- 夜间集群底色：`#080A0B`（`STAR_RING_NIGHT_BACKGROUND`）
- SONIC 夜间底色：`#030609`
- `WallpaperEdge` 画在壁纸上方、歌词下方，从 `start` 开始向左/右做 RGB 不变、仅 alpha 过渡的渐变；
- 羽化算法（`StarRingFeather`）：
  - 宽度 `min(w / 4, h * 1.6)`；4032×284 时上限 `454.4 px`，所以 NO_MAP/WITH_MAP 实际都是约 454 px 的过渡带；
  - 16 段 smoothstep：`ramp(t) = t*t*(3 - 2*t)`；
  - 生成 `LinearGradient(start, 0 → start+width, 0)`，颜色为底色 RGB + alpha 从 255 递减到 0（`reveal=false`）。
- 驻车全屏时隐藏 `WallpaperEdge`；行驶或非全屏才显示。
- 全屏浮层开启时，Activity 本身 `setBackgroundColor(BLACK)`。

**注意**：弦光的 `1042` 是它按这台车原厂仪表区留的固定值，不是咱们实测的 SR 显示面积 803 / 原厂接缝 965。能抄的是**结构**（左缘裁切、shared right edge、smoothstep 羽化、日/夜底色），坐标必须换成我们的 965 体系，不能照搬 1042。

### 4.6 星环读数和充电动画

`StarRingReadouts` 用 `TYPE_APPLICATION_OVERLAY` 在星环屏上挂三个可选读数，默认只开电量：

| 指标 | 默认启用 | 默认坐标 x,y,w,h | 内容 |
|---|---|---:|---|
| 总里程 `odometer` | 否 | 386, 237, 113, 25 | `12,345 km`，读 `ODOMETER` 或缓存值 |
| 车内温度 `cabin_temp` | 否 | 987, 244, 92, 25 | `23.4°C` |
| 电量 `battery_soc` | 是 | 11, 210, 74, 25 | `78%` |

- 1 秒刷新；设置变化通过 `SharedPreferences` 监听即时重建；位置按 4032×284 边界 clamp，每次移动约 4 px（`STEP`）。
- 星环全屏浮层启动时 `setCovered(true)` 会卸掉独占窗口，避免和全屏壁纸打架。
- 靠 `ExternalSoundOverlayService` 保活；没有悬浮窗权限时状态显示“请先开启悬浮窗权限”。

`StarRingChargeOverlay`：

- 开关键 `charging_auto.enabled` 默认开；
- `ChargingWatcher` 监听 `Settings.Global.pre_ac_gun_status`、`pre_dc_gun_status` 两个 ContentObserver，每 5 秒兜底轮询；
- 判定：AC 为 1–4 **或** DC 为 1/4 → 已连接；两者都为 0 → 未连接；
- 连枪后读取 SOC，用 `ChargeAnimationView`/`KamehamehaRenderer`（`goku.webp` + `landscape.webp` + GLSL `kamehameha.vert/frag`）把充电进度映射为“能量波”的 `uProgress`；
- 驻车用 `FULL` 区域；非驻车按是否保留微地图选 `NO_MAP`/`WITH_MAP`；
- 窗口同样用星环 display context 的 overlay，设置 `FLAG_NOT_FOCUSABLE | FLAG_NOT_TOUCHABLE`，每秒更新，窗口标题 `Xianguang star-ring charging`。

### 4.7 星环壁纸导入与三档裁切

`VideoLibrary` 导入星环壁纸时：

- 普通视频/静态图：生成三套 `StarRingWallpaperLayout`（FULL、NO_MAP、WITH_MAP）的裁剪版本；
- 画面通过 `StarRingCropEncoder`：MediaCodec 解码 → OpenGL 裁剪到目标宽高 → MediaCodec 编码 AVC/HEVC（优先 AVC）→ MediaMuxer 输出 MP4；
- 固定 **30 fps**、高度 **284**，基准码率 12 Mbps 并按宽度等比缩放；音频若源视频有则一起 passthrough/转码（`Audio` 内部处理）；
- 静态图走 `StillVideoEncoder`/`StarRingCropEncoder` 的 30 帧循环，避免另做一套图片播放器；
- 不支持动图（GIF/APNG/动画 WebP）作为星环壁纸，导入时会报 `Animated image wallpapers are no longer supported`；桌面普通壁纸的静态图会先编码成 1920 或 1280 的静态视频。

`StarRingCropActivity` 提供交互式裁剪：三套方案共用同一个预选区域，但各自可微调；`StarRingCrop` 负责按源旋转、缩放和焦点计算最终 `RectF`。

## 关联

- 总览：`xianguang-1-77-24-dissection`
- 对阿维塔06的复用清单：`xianguang-reuse-checklist`
- 架构与跨进程通信：`xianguang-architecture-ota`
