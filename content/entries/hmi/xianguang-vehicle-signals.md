---
id: xianguang-vehicle-signals
title: 弦光车辆信号与能耗：cdc_framework 反射、VHAL 日志与 28 个字段
module: hmi
type: reference
tags: [弦光, Xianguang, 车辆信号, VHAL, cdc_framework, EnergySignals, 能耗, 氛围灯, 锁车]
summary: 弦光用 cdc_framework.z.jar 反射原厂 Manager + VHAL logcat 兜底，维护 28 个 EnergySignals 字段（含 FuleRemainingMileage 等原厂拼写），并做 1 秒轮询/行程累计/锁车电源跳变/氛围灯跟随。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 6. 车辆信号与能耗系统

### 6.1 读取方式一：反射原厂 Manager

`VehiclePropertyReader` 不依赖编译期 SDK，运行时：

1. 若 `/system/framework/cdc_framework.z.jar` 存在，用 `PathClassLoader` 加进 classpath；
2. 先试 `Class.forName("com.huawei.hosauto.vehiclecontrol.XxxManager")`；
3. 失败则用 `framework.loadClass(...)`；再失败自动换成 `hoscockpit.vehicleservice.control.XxxManager`；
4. 实例化：先 `getInstance()`，没有再 `getInstance(Context)`；
5. 方法全部反射缓存，失败 12–15 秒退避，参数超范围/非数值直接丢弃；
6. 自定义属性走 `getCustomProperty(Class type, String propertyId)`，`propertyId` 由 VHAL path 去掉 `Vehicle.`、点换下划线得到（如 `Drivetrain_BatteryManagement_BatteryCapacity`）。

用到的 Manager：

- `BatteryManager`
- `TransmissionManager`
- `SpeedManager`
- `DrivingStatisticsManager`
- `VehicleExtensionManager`
- `AmbienceMonitor`
- `LightManager`（氛围灯，见 6.6）

部分常用方法：

| Manager | 方法 |
|---|---|
| BatteryManager | `getCapacity`、`getHighPrecisionCapacity`、`getBatteryTemperature`、`getBatteryMinTemperature`、`getBatteryMaxTemperature`、`getStateOfEnergy`、`getRemainingMileage`、`getTotalRemainingRange`、`getTotalRemainingMileage`、`getFuelRemainingRange`、`getFuelRemainingMileage`、`getChargingRealTimeVoltage`、`getChargingRealTimeCurrent`、`getChargingRealTimePower`、`getDcChargingPower`、`getAcChargingPower`、`getDrivingOutputPower`、`getPowertrainInfo`、`getVehiclePowerMode` / `getPowerMode` |
| TransmissionManager | `getTransmissionGear`、`getRangeExtenderSpeed` |
| SpeedManager | `getBodySpeed` |
| DrivingStatisticsManager | `getTotalMileage`、`getTotalRange`、`getCurrentTripFuelConsumption`、`getCurrentTripElectricalDistance`、`getCurrentTripFuelDistance` |
| AmbienceMonitor | `getInsideAmbientTemperature` |

`BatteryManager.getPowertrainInfo()` 返回一个包，再用反射调 `getYear/getMonth/getDay/getHour/getMinute/getSecond` 与 `getBatteryVoltage()/getBatteryCurrent()` 得到时间戳与每包电压/电流数组；只接受现在 ±2.5 秒内的帧，算总功率 `Σ(V_i × A_i) / 1000`。

### 6.2 读取方式二：VHAL logcat 兜底

- 日志 TAG：`vendor.huawei.hardware.automotive.vehicle@2.1-service`
- 主正则：

```text
^\s*(\d{9,}\.\d{3,})\s+.*?vendor\.huawei\.hardware\.automotive\.vehicle@2\.1-service:\s+path=(Vehicle\.[\w.]+),\s*Read Value:\s*<数值>
```

- 另一个通用别名正则兼容 `value:` / `onChange:` / `result:` / `:` 等格式；
- 命令：`logcat -b main,system -v epoch -T 3000 --regex <过滤表达式>`，退出后 5 秒重连；
- 车速/档位/一部分电池字段会优先用 Manager，读不到再落回日志；日志字段有 2.5s–120s 的不同 TTL。

### 6.3 关键信号表（共 28 个 `EnergySignals.Field`）

所有路径都在前面加 `Vehicle.`；`ttl` 为日志读数有效期。

| 字段 | VHAL 路径（去掉 `Vehicle.`） | 主要别名/备注 | 范围 | TTL |
|---|---|---|---|---:|
| `SOC` | `Drivetrain.BatteryManagement.BatteryCapacity` | 别名 `BatteryHighPrecisionCapacity`；Manager `getCapacity` / `getHighPrecisionCapacity` | 0–100 | 20s |
| `TEMP` | `Drivetrain.BatteryManagement.BatteryTemperature` | Manager `getBatteryTemperature` | -60–100 | 20s |
| `CABIN_TEMP` | `Cabin.HVAC.AmbientAirTemperature` | `getInsideAmbientTemperature`、`InsideTemp` 等 | -40–85 | 20s |
| `ELECTRIC_RANGE` | `Drivetrain.Customized.BatteryManagement.EVReminderMileage` | Manager `getRemainingMileage`、`getVcuEVEstimatedRange` | 0–2000 | 120s |
| `DISPLAY_RANGE` | `Drivetrain.RemainingMileage` | `getTotalRemainingRange` / `getTotalRemainingMileage` | 0–2000 | 120s |
| `CHARGE_VOLTS` | `Drivetrain.BatteryManagement.ChargingRealTimeVoltage` | `REAL_TIME_VOLTAGE` | 50–1200 | 25s |
| `CHARGE_AMPS` | `Drivetrain.BatteryManagement.ChargingRealTimeCurrent` | `REAL_TIME_CURRENT` | -1500–1500 | 2.5s |
| `CHARGE_POWER` | `Drivetrain.BatteryManagement.ChargingRealTimePower` | `DCChargingPower`、`ACChargingPower`、`REAL_TIME_POWER` | 0–600 | 5s |
| `AC_VOLTS` | `Drivetrain.BatteryManagement.InputRealTimeACVoltage` | `REAL_TIME_AC_VOLTAGE` | 50–500 | 25s |
| `AC_AMPS` | `Drivetrain.BatteryManagement.InputRealTimeACCurrent` | `REAL_TIME_AC_CURRENT` | 0–250 | 2.5s |
| `DRIVE_POWER` | `Drivetrain.BatteryManagement.DrivingOutputPower` | `getDrivingOutputPower` | -600–600 | 2.5s |
| `MIN_TEMP` | `Drivetrain.BatteryManagement.BatteryMinTemperature` | — | -60–100 | 60s |
| `MAX_TEMP` | `Drivetrain.BatteryManagement.BatteryMaxTemperature` | — | -60–100 | 60s |
| `REMAIN_KWH` | `Drivetrain.BatteryManagement.StateOfEnergy` | `getStateOfEnergy` | 0–250 | 120s |
| `AVG_10` | `Drivetrain.Customized.BatteryManagement.AvgEnergyConsumptionIn10km` | `VcuVehEgyCnseIn10km`、`Drivetrain.BatteryManagement.AvgEnergyConsumptionIn10km` | 0.01–100 | 120s |
| `AVG_25` | `…AvgEnergyConsumptionIn25km` | 同上 25 km 别名 | 0.01–100 | 120s |
| `AVG_50` | `…AvgEnergyConsumptionIn50km` | 同上 50 km 别名 | 0.01–100 | 120s |
| `RANGE_50` | `Drivetrain.Customized.BatteryManagement.ResiMilgIn50km` | `VcuVehResiMilgIn50km` | 0–1500 | 120s |
| `SENTRY` | `Body.SceneMode.SentryStatus` | `Body.Customized.SceneMode.RespiteMode.SentryMode.Switch` | 0–10 | 120s |
| `SPEED` | `Body.Speed` | `SpeedManager.getBodySpeed` | 0–300 | 2.5s |
| `GEAR` | `Drivetrain.Transmission.Gear` | `TransmissionManager.getTransmissionGear` | 1–7 | 20s |
| `ODOMETER` | `Body.TravelledDistance` | `getTotalMileage`（失败再试 `getTotalRange`）、`Body_TravelledDistance` | 0–2,000,000 | 2.5s |
| `VCU_FUEL` | `Body.DrivingStatistics.CurrentTrip.Fuel.Consumption` | `getCurrentTripFuelConsumption` | 0–80 | 120s |
| `ELECTRIC_KM` | `Body.DrivingStatistics.CurrentTrip.Electric.Distance` | `getCurrentTripElectricalDistance` | 0–5000 | 120s |
| `FUEL_KM` | `Body.DrivingStatistics.CurrentTrip.Fuel.Distance` | `getCurrentTripFuelDistance` | 0–5000 | 120s |
| `EV_RANGE` | `Chassis.Customized.EVCLTCRang` | `BATTERY_CLTC_REMAINING_RANGE`、`CLTCRemainingMileage` | 0–1500 | 120s |
| `FUEL_RANGE` | `Drivetrain.FuelSystem.FuleRemainingMileage` | 原厂就是拼错的 `Fule`；别名 `FuelRemainingRange`、`getVcuFuelRemainRange` | 0–2000 | 120s |
| `TRIP_KM` | `Drivetrain.Customized.BatteryManagement.CurrentTripDistance` | `Cluster.Display.CurrentTripDistance` | 0–5000 | 120s |

另有日志专用抓取：
- `getBatteryNowEnergy … capacity : X batteryMaxEnergy :` → 当前可用电量；
- `ChargePowerView … power=X`、`ChargeVoltageView … voltage=X` → 充电页兜底；
- 档位日志兼容：`The gear changed, value is`、`TRANSMISSION_TRANSMISSION_GEAR`、`vehicleInfo.gear`、`gearPosition/newGearPosition`（数字或 PARKING/DRIVING/REVERSE/NEUTRAL）。

**给 SignalMap 的提示**：这份表里有大量现成的带 `Vehicle.` 前缀的键，尤其是 `Body.SceneMode.SentryStatus`、`Body.DrivingStatistics.CurrentTrip.*`、`Chassis.Customized.EVCLTCRang`、`Drivetrain.Customized.BatteryManagement.*`、`Drivetrain.FuelSystem.FuleRemainingMileage` 以及 Manager 反射路径，可以直接拿去和我们的 `SignalMap` 做差集；注意保留 `FuleRemainingMileage` 原拼写，不要“顺手纠错”导致键名丢失。

### 6.4 轮询与融合策略

- `VehicleEnergy` 单例，前台服务/页面启动后 `start()`，`ScheduledExecutorService` 每 1 秒 `poll()`；
- 慢变量每 4 秒刷新一次（`SLOW_POLL_MS=4000`），`Snapshot` 发布 TTL 5 秒；
- 字段读取优先级：Manager/扩展属性实时值 > 日志新鲜值 > 最近缓存（按字段 TTL）；
- 对同一个物理量用 `first finite` 合并（如 `prefer(kph, 日志)`）；
- 充电：`voltage`、`current` 一对必须时间差 ≤25 秒才算 `paired`；没有上报功率但电压/电流有效时，估算 `|V×A|/1000`，并标记 `estimatedChargePower`；交流输入时不用 V×A 冒充 kW；
- 充电判定：有枪且（功率 ≥0.25 kW 或 |电流| ≥1.5 A）；即使只插枪未充，`plugged=true`；
- 档位：`parked = gear == 1`，`driveGear = gear > 1`；`SpeedManager` 与档位结合用于锁车音效、绿灯提醒、行程起止、驻车全屏。

### 6.5 行程与能耗

`EnergyTrip` 用单调时钟做一次行程累计：

- 忽略采样间隔 >3.2 秒的跳变；
- 驻车 45 秒、停车 5 分钟判定结束；
- 记录里程、起止 SOC、充放电量、峰值功率、平均电耗、母线净电量；
- 增程器判断：凸轮轴/增程器转速、燃油里程消耗、`startFuelKnown/endFuelKnown` 三选一；
- 电量计融合：`Bus.PACK`（BatteryManager 帧）、`Bus.VEHICLE`（整车 `DrivingOutputPower`）、`Bus.CHARGER`（充电桩功率）；
- 新增的 `fuelPer100Km` 用 `Body.DrivingStatistics.CurrentTrip` 中 `Fuel.Distance/Consumption` 与本次里程做对齐窗口（0.15 km 起止窗口），并区分 `engineOffThroughout`、`fuelCounterReset`、`fuelMatchedOemKm` 等脏数据场景。

`EnergyArchive` 把行程/充电/哨兵三类记录存到 `files/energy-history.json`，包含起止 SOC、里程、时长、峰值功率、油/电耗等，`SettingsEnergy` 的“行车/充电/哨兵/电池”四页就是它的回放界面。

### 6.6 锁车电源与氛围灯

**锁车音效触发**（`LockSoundService` + `LockPowerEvents` + `VehiclePowerTransition`）：

- 每 400ms 调 `BatteryManager.getVehiclePowerMode()` / `getPowerMode()`，失败回退日志；
- 日志：`Vehicle.Drivetrain.PowerMode, Read Value: (\d{1,3})`，`logcat -b all -v epoch -T 12000 --regex ...`；
- 状态 `non-zero → 0` 才触发；
- 防误触：启动时的 `0` 需要 350ms 确认；日志种子最多 120s；实时样本只接受 4s 内；直接轮询结果与日志结果冲突时，日志在 `DIRECT_PRIORITY_MS=1200ms` 内让位；刚覆盖安装后只接受 `packageUpdatedAt` 之后的新事件；
- 触发后取 20 秒 PARTIAL_WAKE_LOCK，按 `RoutedSoundPlayer`/外放总线播放；播完/电源恢复时停播并释放 wake lock。

**氛围灯跟随封面**（`AmbientCoverLights`）：

- 读当前歌曲封面主色（`TerrainPalette.fromCover`）；
- 反射 `com.huawei.hosauto.vehiclecontrol.LightManager`，寻找支持 RGB 或 64 色索引的 Channel；
- 没有 RGB 时，用加权距离 `2R²+4G²+3B²` 映射到原厂 64 个预设色；
- 只在封面变化时写一次；退出时若当前值仍是自己写入的值，恢复进入前的颜色。

## 关联

- 总览：`xianguang-1-77-24-dissection`
- 复用清单：`xianguang-reuse-checklist`
- 全部命令速查：`xianguang-class-index-commands`
