# 04-light 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（host_start 11:25:14.556），用户实操「中控控制中心切换日夜模式」后切片。
- 有效窗口：2026-12-18 11:25:44.000 – 11:26:09.000（25s，覆盖两次日夜切换）。
- 文件：raw.txt（37732 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt / raw-full.txt。
- 计数：unique_vss_keys=37，read_value_lines=54，unique_read_value_shapes=5。

## 实际动作（来自日志）

用户未遮光感、未进出隧道，做的是「切日夜」：
- 11:25:47.497 `UiModeManager: proxy setNightMode, userId:12, mode:1`（切浅色）；`mNightMode 2→1`，`uiMode=19`（UI_MODE_NIGHT_NO）。
- 11:25:54.323 `UiModeManager: proxy setNightMode, userId:12, mode:2`（切回深色）；`mNightMode 1→2`，`uiMode=35`（UI_MODE_NIGHT_YES）。

| 时间 | 层 | 关键日志 / 值 |
|---|---|---|
| 11:25:47.497 | UiModeManager | `setNightMode mode:1` → `uiMode=19`（浅色） |
| 11:25:47.547 | AdsHmiApp | `ADS_HMI_SKIN_syncThemeStyle: isDark=false`；`DayNightAdaptManager refreshDayNightMode isDay: true` |
| 11:25:47.548 | HiAdsHmiNative | `NativeJniSetTheme, theme=1`；`ThemeManager Receive theme change, lastTheme_=0, currTheme_=1` |
| 11:25:47.568 | HiAdsHmiNative | `ThemeManager sync theme=1`；`SkinService ThemeSync Start!` |
| 11:25:47.689 | CarMDSP | `syncThemeToCluster, mTheme = 1`；`{"theme":1}` |
| 11:25:47.743 | CarCtrlCtr | `DayNightTile handleUpdateState: 1`；label=`浅色模式` |
| 11:25:48.140 | HiAdsHmiNative | `MainCarController change theme from 0 to 1`；SkySphere/SR viewport/DrivableSpace/RouterLine 等主题 1 |
| 11:25:54.323 | UiModeManager | `setNightMode mode:2` → `uiMode=35`（深色） |
| 11:25:54.338 | AdsHmiApp | `isDark=true`；`refreshDayNightMode isDay: false` |
| 11:25:54.339 | HiAdsHmiNative | `NativeJniSetTheme, theme= 0` |
| 11:25:54.366 | CarMDSP | `syncThemeToCluster, mTheme = 2`；`ColorModeChangeMonitor newTheme=2 currentTheme=1` |
| 11:25:54.400 | HiAdsHmiNative | `ThemeManager Receive theme change, lastTheme_=1, currTheme_=0` |
| 11:25:54.436 | CarCtrlCtr | `DayNightTile handleUpdateState: 2`；label=`深色模式` |

## 光感 / 车灯信号

- 光感 HAL 持续报错：`SENSOR_LightSensor: SensorHal_LightSensor: [3]read light_sensor device file failed fd:6, result:0`（整段长录每 ~1.4s 一条，无 lux 数值）。
- `DTE_AaMgt: a=LightStatus,v=3` 共 28 条，时间止于 11:25:28.030，值为 3，**没有随日夜切换变化**。
- 车辆 Read Value 无任何 `Vehicle.*Light/Lamp/Beam` 信号变化（仅见 EPBFctLamp）。

## 结论

- 04-light：**部分出现 / 切日夜出现**。手动切日夜能完整抓到 `UiModeManager setNightMode`、`AdsHmiApp isDark`、`HiAdsHmiNative ThemeManager 0↔1`、`SkySphere/MainCarController theme`、`CarMDSP syncThemeToCluster theme 1/2` 与 `DayNightTile` 状态；这条链路走系统 UiMode/主题，不在 `vehicle@2.1` 的 Read Value 通道。
- 光感/遮光/隧道本次未做；`light_sensor` 设备文件读取失败，无光感原始值可采。
- 未发现 `Vehicle.*` 外灯/光照度信号变化。