---
id: remotevideoplayer-wallpaper-video
title: remotevideoplayer 壁纸与远端媒体：WallpaperEngine 绑定、VideoWallpaperService、RemoteVideo/Stock/Camera
module: remote-screen
type: reference
tags: [remotevideoplayer, VideoWallpaperService, WallpaperBridge, wallpaperengine, RemoteVideoActivity, RemoteStockActivity, WE场景]
summary: 用内置 adb 写 com.huawei.dte.openecology.theme.wallpaperengine 并用 service call wallpaper 绑定壁纸组件；VideoWallpaperService 在 :wallpaper 进程支持视频/场景/Web 壁纸，RemoteVideoActivity 用 MediaPlayer+SurfaceView 支持 1.13 倍底部放大与 16 秒平移。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. 系统壁纸引擎绑定（`WallpaperComponentSetter`）

使用内置 adb 执行：

```text
settings --user <userId> put secure \
  com.huawei.dte.openecology.theme.wallpaperengine \
  '{"className":"<cls>","packageName":"<pkg>"}'
```

```text
service call wallpaper 2 i32 1 s16 <pkg> s16 <cls> s16 com.android.shell i32 <userId>
```

随后 5 次、每 700ms 执行 `dumpsys wallpaper`，检查：

```text
mWallpaperComponent=ComponentInfo{<pkg>/<cls>}
```

> 成功后本应用的 `VideoWallpaperService` 成为系统壁纸引擎；命令依赖当前固件的 `service call` 事务号与 secure 键是否允许 shell 写入。

## 2. `VideoWallpaperService`（`:wallpaper` 进程，2,507 行）

- 继承 `WallpaperService`，`onCreate` 先 `WallpaperBridge.ensureLoaded/requestState`；
- 与主进程广播协议：
  - `com.example.remotevideoplayer.WALLPAPER_STATE`
  - `...WALLPAPER_DIE`
  - `...WALLPAPER_THROTTLE`
  - `...WALLPAPER_SYNC_PROGRESS`
  - `...WALLPAPER_REQUEST_STATE`
- `WallpaperBridge` 使用 SharedPreferences `RemoteVideoPlayerPrefs`：
  - `wallpaper_video_path`、`wallpaper_scene_dir`、`wallpaper_native_pkg`、`wallpaper_web_html`、`wallpaper_image_path`
  - `wallpaper_keep_playing`、`wallpaper_touch_input`
  - `console_crop_center_day`、`console_crop_center_night`
- `VideoEngine` 内置：`MediaPlayer`、`CropVideoPlayer`、`ScenePlayer`（`libscenejni`）、`WebWallpaperPlayer`；
- 有 watchdog、重试、节流（`throttled`）、`permanentFail`；`onSurfaceDestroyed` 负责 Surface 生命周期。

## 3. 远端屏壁纸窗口

`MainActivity.addWeWallpaperWindow()`：

- 用 `RemoteScreen.context(this, remoteDisplay)` 取远端屏 Context；
- `addView` 一个 `FrameLayout`，标题按内容设置：`VideoWallpaper` / `WebWallpaper` / `WeNativeWallpaper` / `ImageWallpaper` / `SolidWallpaper` / `WeSceneWallpaper`；
- `weBackdropWm` 做背景层；
- `weCrossfadeMode` 做旧/新壁纸交叉淡入；
- 充电时按 `ChargeWallpaperHider.shouldBeHidden()` 隐藏；
- `applyWeWallpaperWidthMode()` 处理全屏/留地图区域宽度。

## 4. `RemoteVideoActivity`（614 行）

- `MediaPlayer` + `SurfaceView`；
- 读取远端屏真实分辨率 `getRealMetrics()` 做布局缩放；
- 宽度模式：`WIDTH_FULL = 0`、`WIDTH_TO_MAP_LEFT = 1`、`WIDTH_TO_MAP_RIGHT = 2`；
- 底部放大 `BOTTOM_BIG_SCALE = 1.13f`；
- 自动上下平移 `PAN_PERIOD_MS = 16000`、`SCROLL_PASS_MS = 16000`；
- 支持静音、播放列表、`CarAudioFocus` duck、`UPDATE_ENHANCE` 广播；
- Intent extras：`videoPaths`、`muted`、`autoPan`、`bottomBig`、`videoWidthMode`、`videoY`。

## 5. 其他远端 Activity

| Activity | 要点 |
|---|---|
| `RemoteImageActivity` | ImageView + 16,000 ms 周期平移 |
| `RemoteCameraActivity` | 多路 SurfaceView 预览；最大宽 1280、最小 320；重试 1 次、间隔 250ms |
| `RemoteStockActivity` | 分时/5分/15分/60分/日K/周K/月K，K 线 120 根；腾讯行情 |
| `RemoteWarmUpActivity` | 透明全屏暖机，`onResume` 回调，收 `STOP_REMOTE` 结束 |

## 6. WE 场景与资源

- `WeSceneLoader`：解析 `project.json`、`scene.json`、`models/bg.json`；区分场景与 Web 项目；从 `style.vertidrama.com` / `wp.vertidrama.com/f?p=` 下载；
- 场景播放由 `libscenejni.so`（41.9 MB）+ `assets/materials`、`assets/shaders` 驱动；
- 内置预设壁纸 `assets/preset_wallpapers/3384272068/`（ARCANE 10.79 MB + preview.gif）。

## 7. 复用建议

- 壁纸引擎绑定命令可直接作为模板，但先在实车验证 secure 键与 `service call` 事务号；
- 远端屏视频的“底部 1.13 倍放大 + 16 秒缓慢平移”适合 4032×284 超宽屏的构图补偿，可借鉴；
- 壁纸/视频的远端屏窗口同样必须用远端屏 `WindowManager`。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 远端屏直写：`remotevideoplayer-remote-screen-projection`
- 内容与网络：`remotevideoplayer-content-cards-network`