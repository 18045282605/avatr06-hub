---
id: remotevideoplayer-class-index-commands
title: remotevideoplayer 类索引、日志 TAG 与 ADB/content call 命令速查
module: general
type: reference
tags: [remotevideoplayer, 类索引, 命令速查, adb, logcat, content call, SharedPreferences]
summary: remotevideoplayer 关键类职责表、日志 TAG、ADB 检查命令（含导出 KeepAliveProvider 的 content call）与持久化文件/SharedPreferences 位置速查。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. 核心类

| 主题 | 类 |
|---|---|
| 入口/主界面 | `MainActivity`（32,434 行）、`RemoteWarmUpActivity` |
| 远端屏/窗口 | `RemoteScreen`、`librvpsec.so`；`MainActivity.disableClusterDisplayPolicy` / `freshRemoteWm` / `add*Window` |
| 远端 Activity | `RemoteVideoActivity`、`RemoteImageActivity`、`RemoteStockActivity`、`RemoteCameraActivity` |
| 壁纸 | `VideoWallpaperService`（2,507 行）、`WallpaperBridge`、`WallpaperComponentSetter`、`WeSceneLoader`、`SceneRenderer`、`libscenejni.so` |
| 内置 ADB/安装 | `AdbShell`、`SilentApkInstaller`、`AdbRescueActivity`、`libadb.so` |
| 权限激活 | `AvatrPermissionEnabler` |
| 授权/云控 | `LicenseGate`、`DeviceFingerprint`、`IntegrityCheck`、`PayloadStore`、`CoreLoader`、`CoreApi`、`UpdateChecker`、`InstallSourceReport` |
| 动态载荷接口 | `LyricsApi`、`LyricsCtlApi`、`MvApi`、`TvChannelsApi`、`PetCatalog`、`DvrApi`、`SfxApi`、`MediaCardPlayer`、`WebAudioFeed` |
| 车辆信号 | `VehicleInfoReader`、`VehicleSeatController`、`VehicleLampController`、`HighBeamWatcher`、`DriverSeatWatcher`、`VehicleVin` |
| 场景/音效 | `SmartSceneEngine`、`SmartScene`、`SmartSceneActions`、`CarSoundEffectService`、`SoundEffects`、`SoundDownloadActivity` |
| 音频 | `CarAudioRouter`、`OutsideTalkManager`、`SystemMediaOutsideRouter`、`CarAudioFocus`、`HighBeamTalkService` |
| 手势 | `FistGestureDetector`、`FrontCameraFistWatcher`、`FistMusicTriggerService` |
| 宠物/内容 | `Pet`、`PetCatalog`、`PetWebsiteActivity`、`StockQuoteClient`、`HotNewsClient`、`HoroscopeClient`、`AmapFoodClient`、`IpCityClient` |
| 保活 | `BootReceiver`、`AutoRunService`、`AutoRunJobService`、`WakeWatchdogReceiver`、`KeepAliveProvider` |
| 上传 | `UploadService`、`UploadServer`、`UploadNet` |

## 2. ADB 速查

```bash
# 包与权限
adb shell dumpsys package com.example.remotevideoplayer | grep -E 'versionName|granted=true'

# 远端屏/显示
adb shell dumpsys display | grep -E 'DisplayDeviceInfo|mDisplayId|real'

# 壁纸组件与引擎设置
adb shell dumpsys wallpaper | grep mWallpaperComponent
adb shell settings get secure com.huawei.dte.openecology.theme.wallpaperengine

# 关键日志
adb logcat -s VehicleInfo SmartSceneEngine SmartSceneAct CarSoundFx CarAudioRouter \
  WallpaperComponentSetter VideoWallpaper RemoteVideoAct RemoteStockAct FistGesture HighBeamTalk \
  AdbShell SilentInstall LicenseGate Integrity PayloadStore CoreLoader

# 导出 Provider（无权限保护）
adb shell content call --uri content://com.example.remotevideoplayer.provider --method getLicense
adb shell content call --uri content://com.example.remotevideoplayer.provider --method getUnlock
adb shell content call --uri content://com.example.remotevideoplayer.provider --method dumpLog
adb shell content call --uri content://com.example.remotevideoplayer.provider --method startProc --arg test

# 往远端屏拉 Activity（需先有可用 displayPolicy 或 move-stack）
adb shell am start --display <displayId> -n com.example.remotevideoplayer/.RemoteVideoActivity \
  --es videoPaths /sdcard/Download/RemoteVideo/demo.mp4

# 查内置 adb 文件（仅 shell/run-as 有权限时）
adb shell run-as com.example.remotevideoplayer ls -l lib/arm64-v8a/libadb.so
```

## 3. 日志 TAG

- `AdbShell`、`SilentInstall`、`RescueAdbConnect`
- `VehicleInfo`、`HighBeamWatch`、`FistCamera`、`FistGesture`
- `SmartScene`、`SmartSceneEngine`、`SmartSceneAct`、`CarSoundFx`
- `CarAudioRouter`、`OutsideTalk`、`HighBeamTalk`
- `WallpaperComponentSetter`、`VideoWallpaper`
- `LicenseGate`、`Integrity`、`DeviceFingerprint`、`PayloadStore`、`CoreLoader`
- `RemoteVideoAct`、`RemoteStockAct`、`RemoteImageAct`、`RemoteCameraAct`

## 4. 持久化位置

| 位置 | 内容 |
|---|---|
| `SharedPreferences: RemoteVideoPlayerPrefs` | 壁纸路径/开关、`console_crop_center_day/night`、`debug_adb_rescue_unlocked`、`highbeam_talk_enabled` 等 |
| `SharedPreferences: license` | `blob`（AES-GCM 授权） |
| `files/.rvp_lic` | 加密 license blob |
| `SharedPreferences: core_payload` | `version`、`key`（Base64 32B）、`sha256`、`checked_at`、`app_vc` |
| `files/core/core.enc` | AES-GCM 动态核心载荷 |
| `SharedPreferences: smart_scene` | `scene_master`、`scene_rules` |
| `files/third_party_unlock.flag` | 第三方 APK 安装许可标记 |
| `Download/RemoteVideo/` | 手机上传视频目录 |
| `files/pets/` | 宠物资源 |
| `files/scene_dbg.log` | 场景调试日志 |

## 5. 关键常量

- 包名 `com.example.remotevideoplayer`；`versionCode 2026122413`
- 远端屏尺寸判定：宽 `>=3000`、高 `240..901`、比例 `>=8.0`
- displayPolicy transact：`1598311760`
- 默认 adb：`127.0.0.1:5555`
- 权限协议：`192.168.69.6:13400`
- 壁纸 secure 键：`com.huawei.dte.openecology.theme.wallpaperengine`
- HDB：`directinstallhdb5.dex` / `com.huawei.appinstaller.car` / `codex_hdb_key_20260816`
- 核心载荷：`files/core/core.enc`、`CoreImpl`、`apiVersion == 6`

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 复用清单：`remotevideoplayer-reuse-checklist`