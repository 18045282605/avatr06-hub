---
id: remotevideoplayer-manifest-security
title: remotevideoplayer Manifest 与安全面：53 权限、组件清单与导出 KeepAliveProvider
module: general
type: reference
tags: [remotevideoplayer, AndroidManifest, 权限, 导出组件, KeepAliveProvider, 安全面]
summary: remotevideoplayer 清单含 53 个权限（27 Android + 26 鸿蒙/车机）与 9 Activity/10 Service/6 Receiver/2 Provider；KeepAliveProvider 无权限导出，可读授权与日志、冷启动进程。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. Application 级开关

| 属性 | 值 | 影响 |
|---|---|---|
| `usesCleartextTraffic` | `true` | 允许 HTTP：ip-api、pconline、腾讯行情、CCTV、局域网 8080 等 |
| `allowBackup` | `true` | 允许备份应用数据 |
| `directBootAware` | `true` | 开机未解锁即可运行部分组件 |
| `requestLegacyExternalStorage` | `true` | targetSdk 29 旧存储模型 |
| `extractNativeLibs` | `true` | 原生库解压到 `nativeLibraryDir`，`libadb.so` 可执行 |
| `debuggable` | 未见开启 | 非 debuggable |

## 2. 53 个权限

**Android 27 个**，重点：

`READ_LOGS`、`WRITE_SECURE_SETTINGS`、`SYSTEM_ALERT_WINDOW`、`REQUEST_INSTALL_PACKAGES`、`QUERY_ALL_PACKAGES`、`MANAGE_EXTERNAL_STORAGE`、`READ/WRITE_EXTERNAL_STORAGE`、`CAMERA`、`RECORD_AUDIO`、`SET_WALLPAPER`、`RECEIVE_BOOT_COMPLETED`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`、`RUN_ANY_IN_BACKGROUND`、`RUN_IN_BACKGROUND`、`WAKE_LOCK`、`ACCESS_FINE/COARSE_LOCATION`、`FOREGROUND_SERVICE`、`FOREGROUND_SERVICE_MEDIA_PLAYBACK`、`FOREGROUND_SERVICE_MICROPHONE`、`POST_NOTIFICATIONS`、`MODIFY_AUDIO_SETTINGS`。

**鸿蒙/车机 26 个**：

- `ohos.permission.multidisppower.MULTI_DISP_POWER`
- `ohos.permission.multidisppower.SCREEN_STATE`
- 24 条 `ohos.permission.vehicle.*`：
  `ATMOSPHERELAMP_INFO`、`BATTERY_INFO`、`CAR_MOVING_INFO`、`CHASSIS_INFO`、`CLUSTER_SETTING_INFO`、`CONTROL_ATMOSPHERELAMP`、`CONTROL_BATTERY`、`CONTROL_DRIVER_SEAT`、`CONTROL_DRIVING_MODE`、`CONTROL_SEATS`、`DOORS_INFO`、`DRIVING_ASSIST_INFO`、`DRIVING_MODE_INFO`、`EXTERIOR_LIGHTS_INFO`、`FUELSYSTEM_INFO`、`HVAC_INFO`、`READ_VEHICLE_TRANSMISSION_INFO`、`SEAT_COMFORT_SETTING`、`SEATS_INFO`、`SPEED_INFO`、`TRANSMISSION_INFO`、`VEHICLE_INFO`、`VEHICLE_POWER`、`WINDSHIELD_INFO`。

## 3. 组件清单

### Activity（9）

| 组件 | exported | 说明 |
|---|---|---|
| `MainActivity` | true（LAUNCHER，singleTask） | 主界面、设置、卡片、场景、授权、ADB 入口 |
| `SoundDownloadActivity` | false | 音效下载站 |
| `PetWebsiteActivity` | false | 宠物 WebView |
| `AdbRescueActivity` | false | 内置 adb 控制台 |
| `RemoteVideoActivity` | false | 远端视频 |
| `RemoteStockActivity` | false | 远端股票 |
| `RemoteImageActivity` | false | 远端图片 |
| `RemoteCameraActivity` | false | 远端摄像头 |
| `RemoteWarmUpActivity` | false | 远端暖机 |

### Service（10，含 2 个支撑）

| 组件 | 关键点 |
|---|---|
| `MusicNotificationService` | exported=true，directBootAware，`BIND_NOTIFICATION_LISTENER_SERVICE`，通知监听/歌词 |
| `UploadService` | FGS `0x1`，局域网 8080 上传 |
| `VideoWallpaperService` | `:wallpaper` 进程，exported=true，`BIND_WALLPAPER` |
| `CarSoundEffectService` | FGS `0x1`，车况音效/场景轮询 |
| `FistMusicTriggerService` | FGS `0x42`（camera + mediaPlayback），握拳手势 |
| `HighBeamTalkService` | FGS `0x80`（microphone），远光灯喊话 |
| `AutoRunService` | directBootAware，FGS `0x1`，开机自启/10s 巡检 |
| `AutoRunJobService` | directBootAware，`BIND_JOB_SERVICE`，持久化周期任务 |
| `TransportBackendDiscovery` / `JobInfoSchedulerService` | DataTransport 支撑 |

### Receiver（6）

`WallpaperStateReceiver`（false）、`BootReceiver`（true，directBootAware，priority=1000，监听 LOCKED_BOOT_COMPLETED/BOOT_COMPLETED/USER_PRESENT/SCREEN_ON/POWER_CONNECTED）、`WakeWatchdogReceiver`（false）、`ChargeWallpaperHider`（false）、`UpdateInstallReceiver`（false）、DataTransport 的 `AlarmManagerSchedulerBroadcastReceiver`（false）。

### Provider（2）

| 组件 | 属性 |
|---|---|
| `KeepAliveProvider` | **exported=true，无权限**，authority `com.example.remotevideoplayer.provider`，directBootAware |
| `InitializationProvider` | AndroidX Startup，exported=false |

## 4. `KeepAliveProvider` 的暴露面

`call()` 支持的方法：

| method | 返回/行为 |
|---|---|
| `getLicense` | `activated`（0/1）、`unlocked`（third_party_unlock 标记） |
| `getUnlock` | `unlocked`（0/1） |
| `dumpLog` | `AutoRunService.readDbgLog()` 调试日志 |
| `dumpSceneLog` | 读取 `files/scene_dbg.log` 末尾 16 KB |
| `startProc` | 触发 `AutoRunService.wake()`，必要时 `launchNow()` 冷启动主界面；`arg` 为 reason |

任何三方应用都可 `content call` 调用，不需要权限。它不直接泄露 VIN/密钥，但泄露授权/调试状态并能拉活应用，属于应关闭或加权限的组件。

## 5. 风险摘要

- 权限面与系统工具同级：可写 secure 设置、看日志、装 APK、读车辆总线、控制座椅/灯光/驾驶模式；
- `BootReceiver` priority 1000 + directBootAware，与自动保活组合偏激进；
- 导出 `KeepAliveProvider` 是明确可被第三方利用的入口；
- 详细安装链见 `remotevideoplayer-adb-hdb-install`，授权协议见 `remotevideoplayer-permission-protocol`。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 类索引与命令：`remotevideoplayer-class-index-commands`