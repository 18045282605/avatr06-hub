---
id: guangmu-vehicle-signals-ambient
title: 光幕座舱车辆信号接口、遥测融合与氛围灯硬件控制
module: general
type: reference
tags: [光幕座舱, 车辆信号, VehicleCabinManager, VehicleActuatorCallback, TLV, 氛围灯, AtmosphereLamp, HorizonTelemetry, 充电, 胎压]
summary: 光幕座舱直连 OEM VehicleControlService 与五大 Manager，读 50+ 信号并写 Cabin_Lights_AtmosphereLamp_*（含 TLV RGB）；氛围灯 200ms 循环，按刹车→转向→充电→律动→静态优先级驱动，支持 3 类色源与 5 套多色流水。
source: 光幕座舱（先锋版）v1.0.0 完整拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md]
---

## 1. OEM 接口与信号

依赖类：`com.huawei.ivi.vehicleservice.control.ipc.VehicleControlService.connect()`、`VehicleCabinManager / VehicleChassisManager / VehicleBodyManager / VehicleDriveTrainManager / VehicleExtensionManager`、`PropertyInfo / SubscriberFilter / VehicleActuatorCallback / VehicleSignalCallback / VsSubscription`、`TlvBox / TlvTag`；兜底反射 `LightManager` 与 `VehicleDriveTrainManager.getVehicleSignal(Class,String,int)`。

核心信号（完整表见完整报告 §6.2）：

| 领域 | 信号 |
|---|---|
| 车速/档位/模式 | `Body_Speed`（订阅 200ms）、`Drivetrain_Transmission_Gear`（1=P 2=N 3=R 4=D，另 750ms 轮询）、`Drivetrain_Transmission_DriveMode` |
| 能耗/SOC/能量流 | `..._CurrentTripAveragePowerConsumption`、`..._TripAveragePowerConsumption`、`Body_DrivingStatistics_CurrentTrip_Electric_Consumption/_Fuel_Consumption`、`..._BatteryCapacity`（SOC）、`..._EnergyFlowInf`、`Body_AmbientAirTemperature` |
| 充电 | `..._ChargingStatus`、`..._Customized_..._ChargingStatus`、`..._ChargingPowerConsumption`、`..._ChargingRemainTime`、`..._ChrgDchaCurrent`、`..._ACGunStatus`(0..5/默认7)、`..._DCGunStatus`(0..4/默认7)、`Chassis_Customized_ChrgGunCCSts` |
| 胎压 | `Chassis_Axle_Wheel_Tire_Pressure / Temperature / TPMSStatus`，zone `4100/4098/8196/8194` 对应左前/右前/左后/右后，统一归一化 Bar |
| 灯光/转向/刹车 | `Body_Lights_IsLeft/RightIndicatorOn`、`Left/RightTurnLampSwitch`、`IsHazardOn`、`IsBrakeOn`、`IsHighBeamOn`、`EmergencyBrakeLight`、`Chassis_Brake_PedalStatus/PedalPosition`、`Chassis_ESP_EmergencyBrakeState` |
| 车门/尾门 | `Cabin_Door_IsOpen`、显式 `Cabin_Door_Row1_Left/Right_IsOpen`、`Row2_Left/Right_IsOpen`、`Cabin_Door_Position/Switch`(zone 8)、`Cabin_Door_Rear_Position/Switch`(zone 0) |
| 其他探针信号 | `Body_YawAngle`、`Pitch/RollAngle`、`LightSensor_IsDim`、`RSM_Illuminance`、`Tire_BlowOutDriveSts`、`IBCU_BrakeBackupStatus`、`SpdPlayerMode_SlipperyModeSwitch/VirtlDiffLckModeSwitch`、`EVReminderMileage`、`FuelRemainingRange`、`Cluster_Display_CurrentTripDistance` |

订阅：`SubscriberFilter.setInterval(ms)`（速度 200ms，其余 `Long.MAX_VALUE` 变化推送）；`VehicleSignalCallback`；`unsubscribeAll()` 按域退订。

## 2. 氛围灯 Actuator 写入

| 方法 | 信号 |
|---|---|
| open | `Cabin_Customized_Lights_AtmosphereLamp_State`(1/0) + `Cabin_Lights_AtmosphereLamp_IsOpen` |
| mode | `Cabin_Customized_Lights_AtmosphereLamp_Mode` + `...Lamp2_Mode`（静态=3/呼吸=1/流水=2） |
| brightness | `Cabin_Lights_AtmosphereLamp_Brightness`（0..100） |
| colour index | `Cabin_Lights_AtmosphereLamp_Colour` + `...Lamp2_Colour`（1..64） |
| RGB | `Cabin_Lights_AtmosphereLamp_RGBColor`（TLV buffer, `sendVehicleBufferSignal`）+ `..._Color_R/G/B` |
| music rhythm | `..._MusicRhythm`、`..._MusicRhythmEnable`、`..._MusicRhythmMode`（1..3，双 Lamp 两份），并反射 `LightManager.setAtmosphereLampMusicRhythmSwitch(v,2参)` 兜底 |
| theme mode | `Cabin_Customized_Lights_AtmosphereLamp_ThemeModeSwitch` + `...Lamp2_ColourThemeModeType`；`...ThemeModeType` + `...Lamp2_ColourThemeModesSelect` |

所有写入走 `VehicleCabinManager.setVehicleActuator(signal, zone=0, cb, value)`。

## 3. 氛围灯同步逻辑（200ms 循环）

优先级：**总开关 → 刹车红（`brake_ambient`，色号 13）→ 转向灯闪（350ms 翻转，退出保持 650ms）→ 充电呼吸（按 SOC 选色号）→ 音乐律动（1-3 或自动跟随）→ 静态/呼吸/流水**。

- 主题渐变：主题 `ambientColorBand[4]` 往返 ping-pong，周期 `ambient_cycle_sec`（默认 14s，6..30），每步延迟 clamp(200..1000ms)。
- 自定义单色：`ambient_color_index` 1..64（默认 36）。
- 多色流水：`ambient_multi_flow_preset` 1..5，`multiFlowSequence(preset)` 轮转。
- 预览：`AmbientLightSyncController.triggerLightPreview(effect, durationMs)`；状态 `AmbientLightState(isHardwareConnected,currentColor,lastStatusMessage,brakeActive,turnBlinkActive)` 反推给 HUD。
- 遥测切片：`isCharging/batterySocPercent/turnSignalEngaged/isBrakeOn`；充电推断窗口 240s。

## 4. 遥测融合节拍（HorizonTelemetryRepository）

- 150ms 快速融合轮询；档位 750ms；胎压+天气 30s；天气缓存 15min；门轮询 2s（有权限）/10s；急刹保持 1600ms；音乐暂停去抖 1800ms；行程摘要 5s；媒体桥失败时 4 句 demo 歌词 6s 轮换。
- 字段 50 个：`HorizonTelemetry` 含 SOC、充电功率/剩余、枪状态、胎压/胎温/告警 4 组、门 4+尾门、档位/模式、能耗/油耗/里程、灯光、导航 `HorizonNaviState`、歌词 6 字段、天气/城市/温度、行程摘要等。
