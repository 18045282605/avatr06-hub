---
id: guangmu-deep-probe-classes
title: 光幕座舱深度：探针信号清单、类规模画像与第一轮报告勘误
module: general
type: reference
tags: [光幕座舱, 深度拆解, 数据探针, RemoteScreenDataProbe, 类规模, 勘误, 反编译]
summary: RemoteScreenDataProbe 42 项探针可确证信号/API（含 24 个精确信号名与失败文案）；Top 20 类行数画像；对第一轮报告 8 处补充与 2 项未决（jadx 7 处错误、官方 beta2 未下载）。
source: 光幕座舱（先锋版）v1.0.0 深度拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_深度拆解_20261226.md]
---

## 1. 探针（RemoteScreenDataProbe，2,826 行）

42 个唯一 `ProbeItem`，6 卡片，隐藏入口（10 连点版本解锁）进入 `DataProbeActivity` 自动刷新。

### 可确证信号 / API

| 卡片 | 信号 / API |
|---|---|
| 胎压底盘 | `Chassis_Axle_Wheel_Tire_SystemStatus`、`Chassis_Axle_Wheel_Tire_BlowOutDriveSts`、`Chassis_IBCU_BrakeBackupStatus` |
| 仪表姿态安全 | `Body_YawAngle`、`Body_Customized_PitchAngle`、`Body_Customized_RollAngle`、`SpdPlayerMode_SlipperyModeSwitch`、`SpdPlayerMode_VirtlDiffLckModeSwitch`、`Drivetrain_Customized_SpdPlayerMode_SlipperyModeSwitch`、`Drivetrain_Customized_SpdPlayerMode_VirtlDiffLckModeSwitch`、`BrakeManager`、`LightManager.getBrakeLampStatus` |
| 里程能耗电量 | `BatteryManagement_EnergyFlowInf`、`Drivetrain_BatteryManagement_FuelRemainingRange`、`Drivetrain_Customized_BatteryManagement_EVReminderMileage`、`Customized_BatteryManagement_ChargingStatus`、`Cluster_Display_CurrentTripDistance`、`CurrentTrip_Fuel_Consumption`、`BatteryManager.getFuelRemainingRange`、`BatteryManager.getChargingRealTimePower`、`DrivingStatisticsManager.getTotalMileage`、`getCurrentTripElectricalDistance`、`getCurrentTripFuelDistance`、`Settings.System: ivi_unit_type_distance`、`DoorManager`、`Cabin_Door_IsOpen` |
| 环境氛围灯 | `Cabin_HVAC_AmbientAirTemperature`、`Body_Lights_LightSensor_IsDim`、`Body_RSM_Illuminance` |
| 媒体歌词导航 | MediaSession 活动会话数、logcat `MultiMedia`/`MetaDataCallback`、`MusicCardManager.getMediaInfo/getMediaControlStatus`、`MultiDisplayDataManager(flag=272)` |
| 天气定位配置 | GPS/融合定位、Open-Meteo、Geocoder/BigDataCloud/Nominatim/GeoJS/ipwho.is、系统时钟时区、`CdmManager.getVehicleInfo`、`ConfigurationManager.getVehicleVin`、`content://com.huawei.hmsauto.usercenter/getCurrentAccountInfo`、`content://com.avatr.ivi.remotescreen.pet_event` |

失败原因文案：`已连接但 getMediaInfo()=null (三方App无权限)`、`无 getClusterSignal 方法`、`ClusterManager=null`、`getMusicCardManager() = null`。

## 2. 类规模 Top 20

| 行数 | 类 |
|---|---|
| 6,080 | HorizonCompactDockView |
| 5,974 | HorizonRemoteNaviOverlay |
| 5,471 | MainActivity |
| 5,160 | NeoMotion |
| 4,003 | HosAutoVehicleBridge |
| 3,988 | EclipseRenderer |
| 3,870 | CoutureRenderer |
| 3,476 | RemoteOverlayWindowManager |
| 2,923 | NoelRenderer |
| 2,826 | RemoteScreenDataProbe |
| 2,792 | ChunxiRenderer |
| 2,658 | HorizonVerticalThemeRenderer |
| 2,126 | RemoteAmbientStripView |
| 2,117 | LogcatNaviMonitor |
| 2,071 | SilksongRenderer |
| 1,874 | NeoMind |
| 1,748 | HorizonTelemetryRepository |
| 1,589 | SilksongArt |
| 1,513 | AmbientLightSyncController$start$1 |

## 3. 第一轮报告勘误

| 项 | 修正 |
|---|---|
| 外网端点 | 1 个 → **5 个主机**（Open-Meteo/BigDataCloud/Nominatim/GeoJS/ipwho.is） |
| 定位 | 补全 Geocoder→BigDataCloud→Nominatim→GeoJS→ipwho.is 回退链、UA、6s 超时 |
| 偏好 | 新增独立 `neo_memory`（926 字节 `context1` + CRC32） |
| 氛围灯 | 补 26 色锚点、64 色号/10 级亮度/律动 1..6、TLV tag 1/2/3、5 套流水 |
| 歌词 | 补 LRC 正则、语速学习 110..480ms EMA、时长公式 |
| 导航 | 补状态码、动画时钟、200/21 项预生成文案、车道掩码、摄像头条件 |
| 灯带 | 补 512 灯珠逐模式合成算法与全部常量 |
| 探针 | 补精确信号/API 与失败文案 |

## 4. 未决项

- jadx 报告 `finished with errors, count: 7`；`mapDriveMode` 输出曾异常为空，已通过调用点/行号 1745 交叉确认语义，其余 6 处未逐一定位，不影响结论。
- 官方 Gitee 最新 `v1.0.0-beta2` 二进制需登录（403），未做二进制 diff；`docs/INSTALL.md` 7 条 ADB 命令已一致。
