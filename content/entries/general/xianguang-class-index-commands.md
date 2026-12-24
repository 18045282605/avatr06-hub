---
id: xianguang-class-index-commands
title: 弦光全部 113 个类清单与关键命令速查
module: general
type: reference
tags: [弦光, Xianguang, 类清单, 命令速查, logcat, dumpsys, FeatureHostBuild]
summary: 弦光业务 107 类 + update 6 类的职责表，以及星环上屏、华为地图红绿灯、仪表歌词、VHAL、电源日志和壁纸引擎登记的命令速查。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 附录 A：全部类清单（113 个 Java 文件）

> 业务类 107 个 + `update/` 6 个；`FeatureHostBuild` 为构建时生成，不在源码 zip 中。

| 模块 | 类与职责 |
|---|---|
| 入口/UI | `PreviewActivity`（总设置页）、`MusicPermissionActivity`（麦克风/通知授权说明）、`StarRingCropActivity`（星环三档裁剪 UI）、`AppUpdateDialog`（整包更新弹窗）、`SettingsCards`（壁纸卡片）、`SettingsAppearance`（外观设置）、`SettingsEnergy`（能耗四页）、`SettingsWidgets`（小组件/开关）、`SettingsPermissions`（权限与诊断页） |
| 星环投送 | `StarRingDisplay`（找屏、displayPolicy、跨进程会话、唤醒恢复）、`StarRingActivity`（星环画面容器）、`StarRingFullscreenOverlay`（驻车 overlay 搬树）、`StarRingGear`（档位/速度订阅）、`StarRingReadouts`（三读数浮窗）、`StarRingChargeOverlay`（充电浮层）、`StarRingWallpaperLayout`（三档布局）、`StarRingFeather`（羽化）、`StarRingTrafficBadges`（红绿灯徽标）、`StarRingRouteLights`（华为地图日志解析）、`StarRingGreenReminder`（绿灯起步提醒）、`StarRingCrop`（裁剪几何）、`StarRingCropEncoder`（GPU 裁剪转码 30fps）、`StillVideoEncoder`（静帧转视频循环） |
| 车辆/能耗 | `VehiclePropertyReader`（反射 OEM Manager）、`VehicleEnergy`（1s 轮询与融合）、`EnergySignals`（28 字段/正则/TTL）、`EnergyTrip`（行程累计）、`EnergyArchive`（能耗历史 JSON）、`ChargingWatcher`（枪状态 ContentObserver）、`VehiclePowerTransition`（电源跳变状态机）、`LockPowerEvents`（日志/轮询融合防抖）、`LockSoundService`（锁车音效前台服务）、`LockSoundSettings`（音效偏好）、`ChargingSettings`（充电自动动画开关）、`AmbientCoverLights`（封面主色→64 色氛围灯） |
| 音乐/歌词 | `MusicAccessService`（通知监听）、`MusicRepository`（会话/歌词/封面/时钟）、`PlaybackSession`（dumpsys audio 找 session）、`PlaybackClock`（播放时钟插值）、`LyricTrack`（歌曲身份/匹配）、`PlayerLyrics`（分派+汽水接口）、`QqPlayerLyrics`（QQ 搜索/QRC）、`NeteasePlayerLyrics`（网易云 YRC/LRC）、`QqLyricResume`（QQ 暂停/续播对行）、`PlayerLyricRequest`（异步请求去重）、`CarLyrics`（仪表 MultiMedia 日志）、`TimedLyrics`（LRC/YRC/KRC/QRC 解析）、`QrcDecoder`（QRC 3DES/解压）、`SimplifiedChinese`（OpenCC 简繁）、`MusicSettings`（歌词/舞台偏好）、`MusicSettingsProvider`（跨进程 call）、`LyricCanvas`（歌词画布/5 风格）、`MusicOverlayView`（歌词浮层）、`LyricBeatMonitor`（Visualizer 驱动）、`LyricCoverColor`（封面取色）、`NebbiaLyricLayout`（词组排版） |
| 音频/音效 | `ExternalSoundOverlayService`（左缘面板+浮窗托管）、`ExternalSoundPlayer`（外放总线/音效库）、`RoutedSoundPlayer`（指定总线/MediaPlayer）、`ExternalTalkService`（喊话/K歌）、`ExteriorSpeechProcessor`（8k 喊话 DSP）、`WorkshopAudio`（FFT/onset 节拍）、`OnlineSoundCatalog`（bwpow 在线音效）、`OnlineSoundView`（在线音效页） |
| 视觉舞台 | `MusicVisualization`（壁纸/舞台模式与偏好）、`MusicSpectrum`（8 频带帧）、`SonicAudio`（14 频带+鼓点/流星）、`SonicRenderer`（02 版地形 GL）、`SonicSettings`（sonic 参数）、`TerrainRenderer`（地形 GL）、`TerrainSurface`（GL 线程/帧率）、`TerrainAnimation`（地形物理/涟漪）、`TerrainGrid`（网格）、`TerrainMeteors`（陨石/粒子/拾取）、`TerrainPalette`（配色）、`TerrainAppearance`（主题/封面取色）、`RainStageRenderer`（三遍雨夜 GL）、`RainStageSettings`（雨夜参数）、`RainLyricTiming`（歌词时间轴）、`RainLyricMask`（歌词擦雾蒙版）、`RainStrokeFont`（笔画字库）、`KamehamehaRenderer`（充电动画 GL）、`EnergyChargeAnimation`（充电动画包装）、`ChargeAnimationView`（充电 View/降级） |
| 壁纸/桌面 | `VideoWallpaperService`（壁纸引擎服务）、`WallpaperScreen`（设置壁纸页面）、`WallpaperAgent`（本机代理 socket）、`AgentAuthorizationProvider`（adb shell 授权 Provider）、`DesktopEngine`（安全设置+ThemeManager 绑定/恢复）、`DesktopWebViewport`（场景 WebView 视口）、`DteTheme`（华为 ThemeManager 反射）、`ThemeColors`（主题色常量）、`SceneWallpaper`（华为场景包解析）、`SceneWallpaperRenderer`（场景包 GL 水波）、`VideoLibrary`（壁纸库/导入/裁剪）、`VideoPicker`（系统媒体选择器封装）、`LoopingVideo`（循环解码）、`TextureVideoView`（跨窗口 SurfaceTexture）、`WallpaperPlayback`（壁纸播放状态机）、`OnlineWallpaperView`（haowallpaper WebView 下载）、`BrowserDownloadFiles`（WebMessagePort 分块落盘） |
| 系统/更新 | `QuickPanelStartupReceiver`（开机/覆盖安装恢复）、`UnlockReceiver`（解锁恢复+代理应用）、`ShareDefaults`（首装预置默认配置）、`AppUpdate`（整包检查/下载/安装）、`AppUpdateDialog`（已列）、`AppUpdateInstallReceiver`（安装结果）、`update.FeatureApplication`（动态加载 Application）、`update.FeatureComponentFactory`（组件工厂/HostParent）、`update.FeaturePackage`（清单验签/DEX 下载校验）、`update.FeatureStore`（staged/live/rollback 文件锁）、`update.FeatureUpdateActivity`（切换进程壳）、`update.FeatureUpdates`（对外更新 API）；构建时生成 `update.FeatureHostBuild`（FEED/PUBLIC_KEY/ID/COMPONENTS/BUILT_IN_VERSION） |

> 说明：`AppUpdateDialog` 同时属于入口/UI 与系统/更新，上表为避免重复只计一次。

---

## 附录 B：关键命令与常量速查

```text
# 星环屏上屏（弦光源码实际调用）
dumpsys hwIviManager displayPolicy disable
dumpsys hwIviManager displayPolicy enable
# 然后 ActivityOptions.setLaunchDisplayId(displayId) 启动 StarRingActivity

# 华为地图红绿灯
logcat -b main -v epoch -T <90s前> --uid=<地图uid> \
  --regex "routeRemainLightCount|onUpdateNaviInfo.*curPathId:|onUpdateTrafficLightCountdown: isAds=(true|false),|bdSendHwTrafficLightCountdownIsNull|startNavi: naviType=|stopNavi: currentPathId="

# 仪表歌词
logcat -b main -v threadtime -v epoch -T 1 --uid=<uid[,uid]> -s MultiMedia:I

# VHAL 车辆日志
logcat -b main,system -v epoch -T 3000 --regex "path=(Vehicle\\....), Read Value:|getBatteryNowEnergy|ChargePowerView|ChargeVoltageView|..."

# 电源模式日志
logcat -b all -v epoch -T 12000 --regex "Vehicle\\.Drivetrain\\.PowerMode,\\s*Read Value:\\s*(\\d{1,3})\\b"

# 华为壁纸引擎登记
settings put secure com.huawei.dte.openecology.theme.wallpaperengine \
  '{"packageName":"local.codex.videowallpaper","className":"local.codex.videowallpaper.VideoWallpaperService"}'
```

```text
星环：4032×284；FULL left=0 / NO_MAP left=1042 / WITH_MAP left=1952
接缝：日 #E8EAEE，夜 #080A0B；羽化宽 min(w/4, h*1.6)=454.4；16 段 smoothstep
红绿灯：status 2/3=红 5=绿 8=黄；dir 1=左 2=右 7=掉头 8=直行；TTL 11s；剩余数 TTL 90s
绿灯闪：6×400ms=2.4s；静止≥2s，速度≤0.1km/h
歌词：TTL/超时见源码；仪表行最大提前 1.2s、滞后 30s（未识别歌曲 10s）
电源：non-zero→0 触发；种子 120s；直接值 4s 新鲜；初值 0 需 350ms 确认
Feature：schema=1；manifest≤16KiB；DEX≤8MiB；RSA-SHA256；dex 文件必须 xianguang-feature-<version>.dex
```

---

*报告完。*

## 关联

- 总览：`xianguang-1-77-24-dissection`
