---
id: remotevideoplayer-remote-screen-projection
title: remotevideoplayer 远端屏直写：displayPolicy disable、librvpsec 原生窗口与投送方式
module: remote-screen
type: reference
tags: [remotevideoplayer, 远端屏, displayPolicy, MultiDisplayManager, RemoteScreen, librvpsec, Overlay, 4032x284]
summary: remotevideoplayer 用反射 MultiDisplayManager 发 displayPolicy disable（未见 enable），再用 librvpsec 原生 createDisplayContext/createWindowContext + LayoutParams 直接挂远端屏浮窗，Activity 走 setLaunchDisplayId。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. 找屏

`MainActivity.enumerateDisplays()` 遍历 `DisplayManager.getDisplays()`，`looksLikeRemoteDisplay` 判定：

- `displayId != 0`
- `getState() == 2`（`Display.STATE_ON`）
- `isValid()`
- 物理宽度 `>= 3000`
- 物理高度 `240 .. 901`
- 宽高比 `>= 8.0`

否则兜底取“第一个非默认屏”。4032×284 远端屏命中。

## 2. displayPolicy disable（只关不开）

`MainActivity.disableClusterDisplayPolicy()`（约 9709 行，约 9745 行调用）：

1. 反射 `com.huawei.hosauto.multidisplay.MultiDisplayManager`；
2. 读取静态单例字段 `MULTIDISPLAY_MANAGER_SINGLETON`，调 `get()` 拿到 Manager；
3. 对 Manager（要求实现 `IBinder`）构造 `Parcel`：
   - 写入 `/dev/null` 的 fd；
   - 写入 `String[]{"displayPolicy", "disable"}`；
4. `IBinder.transact(1598311760, data, reply, 0)`；
5. 成功置 `sClusterPolicyOff = true`，日志 `displayPolicy disable ok`。

**全文 grep 只找到 disable，没有 enable/恢复调用**。风险：

- `sClusterPolicyOff` 只是进程内静态布尔，进程重启即丢；
- 若 `MultiDisplayManager` 状态在当前系统会话持久，App 被杀/强停后可能一直停留在 disable；
- binder code `1598311760` 与固件实现强耦合，OTA 后可能失效。

**对比**：

| 方案 | 做法 | 恢复 |
|---|---|---|
| 弦光 | `dumpsys hwIviManager displayPolicy disable` → `setLaunchDisplayId` → 900ms 后 `enable` | 有 |
| remotevideoplayer | 反射 `MultiDisplayManager` + `IBinder.transact(1598311760)` 发 `displayPolicy disable` | 代码中未见 |
| 我们现有 | `am display move-stack <rootTaskId> 1` | 无需恢复 |

## 3. `librvpsec.so` 的 RemoteScreen

Java 侧：

```java
Context ctx = RemoteScreen.context(this, remoteDisplay);
WindowManager wm = (WindowManager) ctx.getSystemService("window");
WindowManager.LayoutParams lp = RemoteScreen.params(displayMetrics.widthPixels,
                                                     displayMetrics.heightPixels);
wm.addView(root, lp);
```

JNI 导出：

- `nativeContext(Context, Display, int sdkInt)`
- `nativeParams(int width, int height)`
- `nativeParamsWithFlags(int width, int height, int flags)`
- `DeviceFingerprint.nativeSign(String)`

`librvpsec.so` 内部调用：

- `Context.createDisplayContext(Display)`
- `Context.createWindowContext(int type, Bundle options)`（API 30+）
- `WindowManager$LayoutParams` 构造/字段赋值

观察到调用实参有 `40` 和 `56`，对应 `LayoutParams` 常见组合：

- `40 = 8 + 32`：`FLAG_NOT_FOCUSABLE | FLAG_NOT_TOUCH_MODAL`，卡片可触摸但不聚焦；
- `56 = 8 + 16 + 32`：再加 `FLAG_NOT_TOUCHABLE`，完全不可触摸，适合壁纸/展示层。

`MainActivity` 还有 `freshRemoteWm()`：远端屏变化后重新从 `RemoteScreen.context` 取 `WindowManager` 并重挂窗口；`overlayRepairScheduled` 修复掉层。

## 4. Activity 投送

多处使用：

```java
ActivityOptions opts = ActivityOptions.makeBasic();
opts.setLaunchDisplayId(remoteDisplay.getDisplayId());
startActivity(intent, opts.toBundle());
```

Intent flags 常量 `402718720`。ADB 自救控制台另有 `am start --display <id> -n <component>`。

`RemoteWarmUpActivity`：透明全屏、`addFlags(16)`（`FLAG_NOT_TOUCHABLE`）、`clearFlags(2)` 去 dim；`onResume` 执行 `onReady`，收 `STOP_REMOTE` 广播结束。用于先让远端屏就绪再加窗。

## 5. 远端屏显示内容

| 类别 | 窗口字段 / 标题 |
|---|---|
| 壁纸 | `weWallpaperRoot`，标题 `VideoWallpaper`、`WebWallpaper`、`WeNativeWallpaper`、`ImageWallpaper`、`SolidWallpaper`、`WeSceneWallpaper` |
| 时钟/仪表 | `dashboardWm`、`clockWm` |
| 胎压/续航 | `tireNarrowWm`、`mileageNarrowWm`、`mileageWm` |
| 媒体 | `mediaCardWm`、`mediaConsoleWm`、`mvRemoteWm`、`mvConsoleWm`、`tvWm`、`tvConsoleWm` |
| 歌词 | `lyricsWm`、`consoleLyricsWm`，`bringLyricsToFront()` 抬层 |
| 内容卡片 | `stockWm`、`foodWm`、`horoscopeWm`、`newsWm`、`webCardWm` |
| 宠物 | `petCenterWm`、`petRemoteWm` |
| 摄像头 | `camFrontWm`、`camIncarWm` |
| 全屏 Activity | `RemoteVideoActivity`、`RemoteStockActivity`、`RemoteImageActivity`、`RemoteCameraActivity` |

## 6. 对阿维塔06的启示

- 复现验证顺序：先查 `MultiDisplayManager` 单例与 transact code；再确认 disable 后能否加窗；**最后必须确认如何恢复（enable/重启/超时看门狗）**。
- 远端屏窗口必须换远端屏 `WindowManager`（我们已有经验一致）；`createDisplayContext + createWindowContext` 在 API 30+ 可直接在 Java/Kotlin 实现，不一定需要 native。
- 建议做“临时 disable + finally enable + 超时看门狗 + 开机校验”，不要复制只关不开的实现。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 复用清单：`remotevideoplayer-reuse-checklist`