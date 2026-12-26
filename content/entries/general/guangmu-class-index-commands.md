---
id: guangmu-class-index-commands
title: 光幕座舱全部类清单与关键命令速查
module: general
type: reference
tags: [光幕座舱, 类清单, 命令速查, logcat, adb, dumpsys, HorizonScheme, RemoteClusterCaster, HosAutoVehicleBridge]
summary: 光幕座舱 181 个业务/绑定类的分组职责表（另含 R），以及投屏/浮层/授权/logcat/dumpsys 命令与 Prefs 速查。
source: 光幕座舱（先锋版）v1.0.0 完整拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md]
---

## 附录 A：类清单（顶层 182 = 业务 181 + R；另有 55 个内部/协程类）

| 包 / 模块 | 类与职责 |
|---|---|
| 根 (`com.avatr.horizon`) | `HorizonApplication`（启动编排：Prefs/字体/主题监听/车辆桥/遥测/氛围灯/歌名切主题/恢复悬浮与投屏）、`R` |
| ambient | `AmbientLightSyncController`（200ms 氛围灯主循环、优先级/色源/律动/预览）、`AmbientPreviewEffect`（预览效果枚举） |
| data | `HorizonPreferences`（Prefs key/默认值/双写）、`HorizonSettings`（不可变设置快照）、`HorizonTelemetryRepository`（50 字段遥测融合）、`SystemThemeMonitor`（深/浅色）、`ThemeOpening`（开场允许/清场）、`TurnSignalTracker`（转向灯状态跟踪）、`DrivingEffects`、`HudPreviewEffect` |
| databinding | `ActivityMainBinding`、`ActivityDataProbeBinding` |
| display | `RemoteClusterCaster`（投送反射/userId/重试/看门狗/恢复）、`RemoteOverlayWindowManager`（中控横条/竖栏/折叠/拖拽/快捷栏/避让）、`RemoteDisplayController`（找屏/尺寸）、`RemoteCastTriggerActivity`（投送兜底）、`RemoteCastWatchReceiver`（Alarm 看门狗）、`RemoteCastState`、`OverlayState`、`DetectedDisplayInfo` |
| model | `HorizonScheme`（14 主题/色带/分类）、`HorizonPalette`、`HorizonPigment`、`HorizonSchemeCategory`、`HorizonTelemetry`、`HorizonNaviState`、`NaviTrafficLight`、`NaviLaneItem`、`NaviTmcSegment`、`AmbientLightState`、`AudioSpectrumFrame`、`EnergyFlowState`、`TurnReadings`、`GunContact`、`TireAnomaly`、`HorizonFont`、`ThemeField`、`RemoteNaviItem`、`ColorMode`、`AmbientEffectMode`、`AmbientColorSource`、`FloatingLayoutMode`、`RemoteAmbientStripMode`、`RemoteAmbientStripLayout`、`RemoteAmbientStripThickness`、`RemoteModuleSize` |
| probe | `RemoteScreenDataProbe`（42 项检查/硬件/Provider）、`ProbeItem`、`ProbeSnapshot` |
| sdk | `HosAutoVehicleBridge`（车辆信号/Actuator/TLV/反射兜底）、`HosAutoMediaLyricBridge`（MDSM/MusicCard/天气/定位）、`HorizonMediaListenerService`（通知监听/MediaSession）、`LogcatNaviMonitor`、`LogcatLyricMonitor`、`LogcatAudioSpectrumMonitor`、`LogcatDoorMonitor`、`LogcatLyricEvent`、`LogcatDoorEvent`、`LrcSyncEngine`、`LrcLine`、`LiveLyricUpdate`、`LiveMediaUpdate`、`LiveWeatherUpdate`、`MediaPlaybackSnapshot` |
| service | `HorizonOverlayService`（前台服务/watchdog/Alarm 重启/actions）、`HorizonKeepAliveAccessibilityService`（保活/2032/避让/唤醒）、`HorizonKeepAliveJobService`（Job 4096/15min）、`BootReceiver`（11 广播恢复） |
| ui | `HorizonFontManager`（4 字体） |
| ui.control | `MainActivity`（7 页控制台/10 连点开发工具/权限检测）、`DataProbeActivity`（探针页/自动刷新）、`AmbientRingView`、`ConsoleIcon`、`ConsoleSymbol`、`FieldIconsKt`、`ThemeFieldThumbnail`、`ThemeGrid`、`ThemeThumbnail` |
| ui.view（核心） | `HorizonCompactDockView`（横屏 HUD 主视图）、`HorizonVerticalStripView`（竖栏）、`HorizonRemoteNaviOverlay`（5964 行导航绘制/红绿灯/车道/TMC）、`RemoteAmbientStripView`（512/48 LED 流光条）、`RemoteLeftTurnEdgeView`、`HorizonEdgeTabView`（贴边折叠标签）、`HorizonCharge`、`HorizonHighBeam`、`HorizonParkingArt`、`HorizonLyric(+Kt)`、`HorizonAperture`、`HorizonBlock`、`HorizonCockpitSlider`、`HorizonComposition`、`HorizonDrawHelpers`、`HorizonFigures`、`HorizonFinish`、`HorizonInterlude`、`HorizonLamp`、`HorizonMaterial`、`HorizonShift`、`HorizonSignals`、`HorizonSurface`、`HorizonToggleSwitch`、`HorizonTrackMeta`、`HorizonTurnLens`、`HorizonWheels`、`ConsoleGlowView`、`AdaptiveSlots`、`Arrangement`、`FieldLayout`、`ManeuverKind(+Kt)` |
| ui.view（主题 Renderer） | `CoutureRenderer (+CoutureEdgeKt)`、`EclipseRenderer (+EclipseEdgeKt)`、`HorizonVerticalThemeRenderer`、`DoomsdayArtRenderer`、`IronManArtRenderer` |
| ui.view（NOEL 16） | `NoelRenderer`、`NoelSanta`、`NoelParticles`、`NoelFlight`、`NoelGlass(+Kt)`、`NoelFigures`、`NoelGear`、`NoelLamps`、`NoelGallery`、`NoelConsoleIntroView`、`NoelTiming`、`NoelIntroKt`（+Kt 辅助） |
| ui.view（CHUNXI 9） | `ChunxiRenderer`、`ChunxiLamps`、`ChunxiMaterial(+Kt)`、`ChunxiGallery`、`ChunxiOpening`、`ChunxiConsoleIntroView`、`ChunxiTiming` |
| ui.view（SILKSONG 7） | `SilksongRenderer`、`SilksongArt`、`SilksongMaterial(+Kt)`、`SilksongGallery`、`SilksongLamps`、`SilksongOpening`、`SilksongConsoleIntroView`、`SilksongTiming` |
| ui.view（Neo 26） | `NeoView`、`NeoRenderer`、`NeoModel`、`NeoRig`、`NeoPose`、`NeoStage`、`NeoSky`、`NeoScene`、`NeoMotion`、`NeoMind`、`NeoMood`、`NeoMemory`、`NeoShow(+Kt)`、`NeoSignals`、`NeoBubble`、`NeoContext`、`NeoCrossing`、`NeoCue`、`NeoGait`、`NeoListening`、`NeoPreview`、`NeoProfile`、`NeoProps`、`NeoReactions`、`NeoRideState`、`NeoRoute`、`NeoVisit`、`NeoWardrobe`、`NeoWords` |
| `com.huawei.cariclauncher.dashboard` | `ClusterActivity`（远端屏投送载体/2032-2038 浮层/双屏主题） |

> 内部类/协程类 55 个：`HorizonTelemetryRepository$start*`、`$subscribeVehicleSignals$*`、`AmbientLightSyncController$start$1`、`HorizonApplication$start*`、`HorizonMediaListenerService$*`、`HorizonCompactDockView$*` 等，细节在 jadx 快照。

## 附录 B：命令与常量速查

```text
# 授权 7 条
adb shell pm grant com.avatr.horizon android.permission.READ_LOGS
adb shell cmd appops set com.avatr.horizon SYSTEM_ALERT_WINDOW allow
adb shell cmd appops set com.avatr.horizon RUN_IN_BACKGROUND allow
adb shell dumpsys deviceidle whitelist +com.avatr.horizon
adb shell am set-standby-bucket com.avatr.horizon active
adb shell cmd notification allow_listener com.avatr.horizon/com.avatr.horizon.sdk.HorizonMediaListenerService
adb shell cmd appops set com.avatr.horizon RUN_ANY_IN_BACKGROUND allow

# 投屏/浮层验证
adb shell dumpsys window windows | grep -E 'AvatrHorizonRemoteTopOverlay|ClusterActivity|avatr.horizon'
adb shell dumpsys activity activities | grep -E 'ClusterActivity|RemoteCastTrigger'
adb shell dumpsys display | grep -E 'mDisplayId|4032|284'
adb shell dumpsys package com.avatr.horizon | grep -E 'READ_LOGS|SYSTEM_ALERT'
adb shell cmd appops get com.avatr.horizon
adb shell settings get secure enabled_notification_listeners

# logcat 四条流（详见完整报告 §8/§9）
logcat -b main -T 1 -v brief -e 'hudManeuverId|distRemain:|hudLanes|TrafficLightCountdown|setHwLightBarItem:|HorizonNaviHb|...'
logcat -b main -T 1 -v brief -s MultiMedia:I MetaDataCallback:I HorizonLyricHb:I *:S
logcat -b main -T 1 -v brief -s auto_audio_hw:I asd_out_fwk:I HorizonSpecHb:I *:S
logcat -T 1 -v brief -e '(?i)(onDoorStatusChanged|rearDoorStatus|setBackDoorStatus|setDoorStatus|Cabin_Door_IsOpen|DoorStatus)'

# 关键常量
ClusterActivity: com.huawei.cariclauncher.dashboard.ClusterActivity
Reflection: com.huawei.hosauto.multidisplay.MultiDisplayManager.castActivityToClusterDisplayAsUser
Overlay type: 2032 (priority) / 2038 (fallback); flags 16778040 pass / 16778024 touch
Geometry: 4032x284, ADAS safe 760, pad 160; HUD 1920x144 / 384x888
Watchdog: Alarm req 23063, 10s/30s; Job 4096 15min; FGS notif 1024; restart req 2048
Prefs: avatr_horizon_prefs (normal + device-protected); floating_banner_top_extended/y, floating_vertical_right_1_5
Open-Meteo: https://api.open-meteo.com/v1/forecast?latitude=..&longitude=..&current=temperature_2m,weather_code&timezone=auto
```

> 完整数据见原始报告 `content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md`。
