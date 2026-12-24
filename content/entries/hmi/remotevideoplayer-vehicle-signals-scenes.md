---
id: remotevideoplayer-vehicle-signals-scenes
title: remotevideoplayer 车辆信号与智能场景：12 个原厂 Manager、logcat 正则与 hold/once 场景引擎
module: hmi
type: reference
tags: [remotevideoplayer, VehicleInfoReader, 车辆信号, SignalMap, CarSoundEffectService, SmartSceneEngine, 智能场景, logcat]
summary: VehicleInfoReader 反射 12 个原厂车辆 Manager（约 90 个 getter，覆盖三电、充电、胎压、座椅、灯光、制动等），CarSoundEffectService 混用 logcat 正则与 API 轮询，SmartSceneEngine 支持全条件满足、冷却与 hold 动作回收。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. `VehicleInfoReader`

反射包：`com.huawei.hosauto.vehiclecontrol.*`、`com.huawei.hosauto.advancedmanager.*`。不直接依赖编译期车辆 API。

| Manager | 方法（节选） |
|---|---|
| `TransmissionManager` | `getTransmissionGear` |
| `TiresManager` | `getTirePressure`、`getTireTemperature`、`getTpmsStatus`；四轮枚举 `ROW1_LEFT/RIGHT`、`ROW2_LEFT/RIGHT` |
| `SpeedManager` | `getBodySpeed` |
| `BatteryManager` | `getStateOfEnergy`、`getRemainingMileage`、`getCltcRemainingRange`、`getWltcRemainingRange`、`getTotalRange`、`getTotalRemainingMileage`、`getChargingStatus`、`getDcChargingStatus`、`getChargingRealTimeVoltage/Current/Power`、`getChargingDcRemainTime`、`getChargingPortLidSwitch`、`getBatteryTemperature`、`getBatteryType`、`getMainLvBatteryVoltage`、`getPowerMode`、`getReadyIndicatorStatus`、`getHeating`、`getLowBatteryAlarm`、`getLowPowerReminder`、`getDischargingStatus` |
| `FuelSystemManager` | `getFuelLevel`、`getFuelRemainingRange`、`getFuelCapFault`、`getFuelCapLockSwitch`、`getFuelFillerLidSwitch`、`getLowFuelLevelAlarm`、`getRangeExtenderRunningStatus`、`getRangeExtenderSpeed`、`getRangeExtenderHeatingSwitchStatus`、`getRangeExtenderFaultIndication`、`getMaxFuelConsumptionMode` |
| `DrivingStatisticsManager` | `getTotalMileage`、`getCurrentTripElectricalDistance`、`getCurrentTripFuelDistance`、`getCurrentTripFuelConsumption`、`getCurrentTripPowerConsumption`、`getTripATimeLength`、`getTripBDistance` |
| `SeatManager` | `getCurrentHeight`、`getCurrentMode`、`getVentilating`、`getHeating` 等 |
| `LightManager` | 氛围灯状态/亮度/颜色/颜色模式、前雾灯、双闪、刹车灯、自动远光 |
| `BrakeManager` | `getBrakePedalPosition`、`getEpbStatus` |
| `SteeringWheelManager` | `getRotationAngle` |
| `WheelManager` | `getWheelSpeed` |
| `SuspensionManager` | `getCurrentHeight`、`getCurrentMode` |
| `DoorManager`（advanced） | `getCenterLockStatus`（配合 `SetCallback`） |
| 其他 | `VehicleExtensionManager`、`AmbienceMonitor.getInsideAmbientTemperature` |

细节：

- `HotSlot` 对档位/车速/座椅等做 1 秒 TTL 缓存；
- `signal(manager, method)` / `signalError(manager, method)` 是界面调试探针，可区分：`Manager 不可用` / `本车机没有这个接口` / `权限被拒` / `信号此刻无效` / 其他异常；
- 档位常量：`GEAR_P = 1`；`GEAR_R = 3`、`GEAR_D = 4`（CarSoundEffectService 使用）。

## 2. `CarSoundEffectService` 轮询

周期：快 250ms / 常规 1.5s / 空闲 5s；冷却 250ms；低速阈值 30 km/h；哨兵级别 2；充电枪连接值 1。

### logcat 正则

- 档位：`The gear changed, value is` / `TRANSMISSION_TRANSMISSION_GEAR]value`
- 充电枪：`BATTERY_AC_GUN_STATUS` / `BATTERY_DC_GUN_STATUS` / `AC GunStatus` / `DC GunStatus`
- 充电口盖：`ChargingPortLid` / `BATTERY_CHARGING_PORT_LID_SWITCH`
- 哨兵：`CVMSGuardCallback.*receive event, level = 1`、`RemoteControlManager.*sendAlarmEventMsg level = 2`、`SentryMode_app.*openSentryModeDialog` / `SentryModeState eventLevel`
- 中控锁：`IsCenterLockOpen, Read Value:`
- 交流充电电流：`InputRealTimeACCurrent, Read Value:`
- 转向灯：左右转向时间戳 + 1500ms 成对窗口

### 14 条 API 诊断条件

`HvacManager.getAcSwitchStatus`、`getFrontDefrosterStatus`、`getFragranceSwitch`；`WiperManager.getRunningStatus`；`LightManager.getFrontFogStatus`、`getHazardWarningLampStatus`、`getBrakeLampStatus`、`getHeadLampAutomaticMode`；`BatteryManager.getChargingStatus`、`getDcChargingStatus`、`getHeatingStatus`、`getDischargingStatus`；`AmbienceMonitor.getInsideAmbientTemperature`；`BatteryManager.getBatteryTemperature`。

## 3. `SmartSceneEngine` / `SmartSceneActions`

- 存储：SharedPreferences `smart_scene`（`scene_master`、`scene_rules`）
- 状态：`condNow`、`sceneAll`、`lastFire`、`holdActive`
- 触发：场景启用 + 条件非空 + 动作非空 + **全部条件满足**；
- 冷却：一次性动作 `max(1000, cooldownMs)`；
- 动作模式：`once`（每次满足触发）/ `hold`（条件失效时 `release` 收回）；服务停止时 `releaseAll()` 清理。
- 动作类型：

| type | 说明 |
|---|---|
| `outside_talk` | 车外喊话开始/停止 |
| `media_outside` / `media_inside` | 媒体外放 / 回座舱并播放 |
| `media_pause` / `media_next` | 暂停 / 下一首 |
| `play_sound` | 播放音效（核心载荷 / trial） |
| `speak_text` | TTS（`com.huawei.hiai`） |
| `lamp_switch` / `lamp_colour` / `lamp_brightness` | 氛围灯控制 |
| `seat_write` | 座椅控制 |
| `remote_card` | 远端屏卡片显示/收回 |
| `open_app` | 打开指定 App |

条件目录由 `SfxApi.conditions()` 注入 `SoundEffects.CONDITIONS`，具体 ID 随云端载荷版本变化。

## 4. `HighBeamWatcher`

- 反射 `LightManager` 订阅高灯状态；
- logcat 兜底正则：`IsHighBeamOn` / `IS_HIGH_BEAM_ON`，`IsHighBeamOn,\s*Read Value:\s*(\d+)` / `(?i)IS_HIGH_BEAM_ON\]value\D{0,8}(\d)`；
- 2 秒轮询；供 `HighBeamTalkService`（FGS microphone）联动车外喊话。

## 5. 对 SignalMap 的用法

- 按上表优先补：续航（CLTC/WLTC/总续航）、充电（状态/电压/电流/功率/剩余时间/口盖）、胎压三件套、中控锁、EPB、制动踏板、方向盘转角、轮速、灯光、空调、香氛；
- 用 `signalError()` 式探针做实车诊断，区分“无接口/权限拒绝/动态无效”；
- 把 logcat 正则作为 BUFFER 层补键，与真实 API LIVE 状态分开标记。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 复用清单：`remotevideoplayer-reuse-checklist`
- 音频/手势：`remotevideoplayer-audio-gesture`