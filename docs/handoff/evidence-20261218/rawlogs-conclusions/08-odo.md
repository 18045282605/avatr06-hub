# 08-odo 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录（host_start 11:44:32.159），用户打开车控「里程信息」弹窗查看总里程后切片。
- 有效窗口：2026-12-18 11:45:05.000 – 11:45:30.000（25s）。
- 文件：raw.txt（22838 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt / raw-full.txt（111344 行，11:44:31–11:46:50）。
- 计数：unique_vss_keys=84，read_value_lines=83，unique_read_value_shapes=8。

## 关键日志

| 时间 | 来源 | 内容 |
|---|---|---|
| 11:45:08.763 | VESM | `get Vehicle.Body.TravelledDistance,Value: 13986.000000, float.Pid:939` |
| 11:45:08.764 | VEHICLE_SIGNAL | `[DRIVINGSTATISICS_TOTAL_MILEAGE] get value = 13986.0!` → `value 13986.0 to observers(1), index [0]`（11:45:08.788 再次广播） |
| 11:45:28.945 | HwCarControl | `MileageInfoDialog10 initView`（用户打开里程信息弹窗） |
| 11:45:28.956 | HwCarControl | `MileageInfoDialog10 TOTAL_MILEAGE value = 13986.0 / status error = 0` |
| 11:45:28.962–28.975 | Vehicle Read Value | `DrivingStatistics.TripA.Fuel.Distance=6593.2`、`TripA.Electric.Distance=7350.4`、`TripA.Fuel.Consumption=6.5`、`CurrentTrip.Electric.Distance=0.1`、`CurrentTrip.Fuel.Distance=0.0`、`CurrentTrip.Fuel.Consumption=51.100002` |
| 11:45:28.952 | HwCarControl | `MileageInfoDialog10 TRIP_AVERAGE_POWER_CONSUMPTION: value: 21.1` |
| 11:45:06.060–064 | Read Value | `RemainingMileage=705.0`（EV，另有 `EVReminderMileage=133.0`） |

## VSS / 信号键

- `DRIVINGSTATISICS_TOTAL_MILEAGE` = 13986.0 km（源 `Vehicle.Body.TravelledDistance`）
- `DRIVINGSTATISICS_TRIP_A_FUEL_DISTANCE` = 6593.2；`DRIVINGSTATISICS_TRIP_A_ELECTRIC_DISTANCE` = 7350.4；`DRIVINGSTATISICS_TRIP_A_FUEL_CONSUMPTION` = 6.5
- `DRIVINGSTATISICS_CURRENT_TRIP_ELECTRIC_DISTANCE` = 0.1；`_FUEL_DISTANCE` = 0.0；`_FUEL_CONSUMPTION` = 51.100002
- `BATTERY_TRIP_AVERAGE_POWER_CONSUMPTION` = 21.1；`BATTERY_CURRENT_TRIP_AVERAGE_POWER_CONSUMPTION` = 51.100002
- `Vehicle.Body.TravelledDistance`（VESM 读值 13986.0，Read Value 2 条）；`Vehicle.Body.DrivingStatistics.TripA.*` / `CurrentTrip.*` 各 5 条 Read Value。

## 结论

- 08-odo：**出现**。总里程 13986.0 km，主通道 `DRIVINGSTATISICS_TOTAL_MILEAGE`（VSS 观察者广播）与 `Vehicle.Body.TravelledDistance`（VESM/Read Value）双路可读；同时拿到小计里程 A（燃油 6593.2 + 纯电 7350.4）、当前行程与平均电耗 21.1 kWh/100km。