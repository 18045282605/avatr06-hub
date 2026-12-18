# 05-hvac 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（host_start 11:37:58.225，重开后用户操作「温度/风量/AC/香氛/水离子净化」），事后切片。
- 有效窗口：2026-12-18 11:38:04.000 – 11:38:29.000（25s）。
- 文件：raw.txt（29535 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt / raw-full.txt（62530 行）。
- 计数：unique_vss_keys=70，read_value_lines=144，unique_read_value_shapes=62。

## 时序（vendor.huawei.hardware.automotive.vehicle@2.1-service Read Value）

| 时间 | 信号 | 值 / 变化 |
|---|---|---|
| 11:37:57.726 | `HVAC.Switch.IsACOpen` | 1 |
| 11:37:58.025 | `HVAC.Switch.IsAutoOpen` | 1（随后 58.338→0） |
| 11:37:58.335/337 | `HVAC.Row1.Right/Left.Temperature` | 32.5 / 32.5（高温） |
| 11:37:58.339 | `HVAC.Switch.IsMaxHeatingOpen` | 1 |
| 11:37:58.435 | `Customized.HVAC.WorkingStatus` | 3 |
| 11:37:58.934 | `HVAC.Switch.IsSystemOpen` / `FanSpeedGlobal` | 1 / 3 |
| 11:37:58.935/936 | `Row1.Right/Left.Temperature` | 17.5 / 17.5 |
| 11:37:58.937 | `HVAC.Switch.IsMaxACOpen` | 1（58.941 MaxHeating→0） |
| 11:37:59.337/338 | `Row1.Right/Left.Temperature` | 25.0 / 25.0 |
| 11:37:59.339 | `HVAC.Switch.IsMaxACOpen` | 0 |
| 11:37:59.437 | `HVAC.IsRecirculationActive` | 1（后 11:38:04.434→2，11:38:05.934→1，11:38:16.929→2） |
| 11:37:59.935 | `FanSpeedGlobal` | 2 |
| 11:38:02.325 | `IsSystemOpen` / `FanSpeedGlobal` / `IsACOpen` | 0 / 0 / 0（11:38:02.936 WorkingStatus=0） |
| 11:38:04.035/036/038 | `IsSystemOpen` / `FanSpeedGlobal` / `IsACOpen` | 1 / 1 / 1 |
| 11:38:04.039 | `HVAC.Row1.Left.Temperature` | 26.5（11:38:20.426 Right→26.5） |
| 11:38:05.127 | `Customized.HVAC.ItmsAirPurifActvSts` | 1（空气净化开） |
| 11:38:05.433 / 06.433 | `FanSpeedGlobal` | 2 → 3 |
| 11:38:05.127–05.132 | `HVAC.Fragrance.Position / Switch / Pos1.Type / Concentration` | 0 / 0 / 0 / -1 |
| 11:38:08.425–08.429 | `Fragrance.Position / Switch / Pos1.Type / Concentration` | 3 / 1 / 3 / 2（香氛开启） |
| 11:38:08.925–08.926 | `Fragrance.Position / Pos1.Type` | 2 / 2 |
| 11:38:10.126 | `Fragrance.Concentration` | 1 |
| 11:38:11.024 | `Fragrance.Concentration` | 0 |
| 11:38:11.426–11.428 | `Fragrance.Position / Pos1.Type` | 1 / 1 |
| 11:38:11.926/927 | `Fragrance.Position / Pos1.Type` | 3 / 3 |
| 11:38:16.225 | `ItmsAirPurifActvSts` | 0（空气净化关） |
| 11:38:16.226–16.929 | `IsSystemOpen / FanSpeedGlobal / IsACOpen / IsRecirculationActive` | 0 / 0 / 0 / 2 → 1 / 1 / 1 / 2 |
| 11:38:17.928–18.826 | `IsACOpen` 1→0→1→0；`IsAutoOpen` 1→0；`IsSystemOpen` 0→1 | AC/AUTO 反复切换 |
| 11:38:21.026 | `IsSystemOpen / FanSpeedGlobal` | 0 / 0 |
| 11:38:21.928–21.931 | `IsSystemOpen / FanSpeedGlobal / IsACOpen / IsAutoOpen` | 1 / 1 / 1 / 1 |
| 11:38:22.225–22.228 | 同上 | 0 / 0 / 0 / 0（11:38:22.429 WorkingStatus=3） |
| 11:38:24.126–24.130 | 同上 | 1 / 1 / 1 / 1 |
| 11:38:24.426–24.428 | 同上 | 0 / 0 / 0 / 0 |
| 11:38:24.926–24.930 | 同上 | 1 / 1 / 1 / 1 |
| 11:38:25.326–25.329 | 同上 | 0 / 0 / 0 / 0 |
| 11:38:25.826–25.837 | `Fragrance.Position / Switch / Pos1.Type` / `ItmsAirPurifActvSts` | 0 / 0 / 0 / 1（香氛关、净化回 1） |

## 结论

- 05-hvac：**出现**，信号很全。温度（左/右 32.5→17.5→25.0→26.5）、风量（3→2→0→1→2→3）、A/C 开关、AUTO、系统开关、MaxAC/MaxHeating、内循环、出风模式/扫风、`WorkingStatus` 均在 `vehicle@2.1-service` 的 Read Value 中有逐次变化。
- **香氛**：`HVAC.Fragrance.Switch` 0→1、`Position` 0→3→2→1→3、`Pos1.Type` 0→3→2→1→3、`Concentration` -1→2→1→0，整套信号完整，用户按香氛被准确捕获。
- **水离子/空气净化**：`Cabin.Customized.HVAC.ItmsAirPurifActvSts` 1→0→1 随用户按压同步翻转（与香氛操作同段），可认定为净化类开关信号。
- VSS 侧同步可见 `HVAC_AC_SWITCH_STATUS`、`HVAC_FAN_SPEED_STATUS`、`HVAC_AIR_SYSTEM_SWITCH_STATUS`、`HVAC_AUTO_SWITCH_STATUS`、`HVAC_TEMPERATURE_ROW1_LEFT/RIGHT`、`HVAC_FRAGRANCE_SWITCH_STATUS`、`HVAC_RECIRCULATION_MODE`、`HVAC_FRONT_AIR_OUTLET_MODE`、`HVAC_SWING_MODE_STATUS`、`HVAC_PM_INNER_DATA_STATUS` 等。