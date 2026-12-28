---
id: guangmu-themes-ui
title: 光幕座舱主题系统、渲染器、控制台与 42 项数据探针
module: general
type: reference
tags: [光幕座舱, 主题, HorizonScheme, CoutureRenderer, NoelRenderer, ChunxiRenderer, SilksongRenderer, Doomsday, IronMan, Neo, 控制台, 数据探针, ThemeField]
summary: 14 套主题（6 标准 + 3 质感 + 2 节日 + 3 高定）及专属 Renderer、7.2/9.6/11.2s 双屏开场、横 1920×144 / 竖 384×888 画布、7 页控制台与 10 连点解锁开发工具、42 项探针清单；2026-12-28 增补 beta2 字体 10 项与光幕歌词三风格。
source: 光幕座舱（先锋版）v1.0.0 完整拆解 2026-12-26；beta2 增量拆解 2026-12-28
status: ready
created: 2026-12-26
updated: 2026-12-28
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md, content/files/general/20261228/光幕座舱v1.0.0-beta2_增量拆解_20261228.md]
---

## 1. 14 套主题（HorizonScheme）

| 分类 | 主题（id / 标题） |
|---|---|
| STANDARD | `aurora` 极光 Aurora、`orbit` 轨道 Orbit、`ember` 余烬 Ember、`neon` 霓虹 Neon、`emerald` 翡翠 Emerald、`crimson` 绯刃 Crimson |
| TEXTURE | `silk` 绢流 SILK、`fold` 折序 FOLD、`eclipse` 月蚀 ECLIPSE |
| FESTIVAL | `noel` 星落圣夜 NOËL、`chunxi` 春禧 CHUNXI |
| OTHER | `doomsday` 毁灭日 Doomsday（复联五）、`iron_man` 钢铁侠 Iron Man（Mark LXXXV）、`silksong` 丝之歌 SILKSONG |

每主题带 `title/tagline/label/ambientColorBand[4]/ambientColorBandDark[4]/swatchColors` 与派生色；完整配色见报告 §11.1。

## 2. Renderer 分工

| 主题 | 横屏（HorizonCompactDockView） | 竖屏（HorizonVerticalStripView） |
|---|---|---|
| STANDARD + SILK/FOLD | `CoutureRenderer` | `HorizonVerticalThemeRenderer` |
| ECLIPSE | `EclipseRenderer` | `EclipseRenderer` |
| NOEL | `NoelRenderer`（Santa/Particles/Flight/Glass/Figures/Gear/Lamps/Gallery/ConsoleIntro） | 同 |
| CHUNXI | `ChunxiRenderer`（Lamps/Material/Gallery/Opening/ConsoleIntro） | 同 |
| SILKSONG | `SilksongRenderer` + `SilksongArt`（Material/Gallery/Lamps/ConsoleIntro） | 同 |
| DOOMSDAY / IRON_MAN | `DoomsdayArtRenderer` / `IronManArtRenderer`（背景/刹车/开场/矩阵遥测/歌词舞台） | 同 |

- 另有 `NeoView` 星灵小机器人（`Neo*` 26 类，`assets/neo/shell.vert|frag`）、`HorizonParkingArt`、`HorizonCharge`、`HorizonHighBeam`、`RemoteAmbientStripView`（H_LEDS=512/V_LEDS=48，8 种灯效模式）、`HorizonRemoteNaviOverlay`（5964 行）。
- 画布：横 1920×144、竖 384×888，按屏宽缩放；ADAS 安全区 760/4032，内容 pad 160。

## 3. 主题开场

| 主题 | 时长 | 跳过文案 |
|---|---|---|
| 普通 | 7.2s | — |
| NOEL | 7.2s | 圣诞限定双屏联动 · 7.2 秒，轻触屏幕跳过 |
| CHUNXI | 9.6s | 春节高定双屏联动 · 9.6 秒，轻触屏幕跳过 |
| SILKSONG | 11.2s | 丝之歌限定高定双屏联动 · 11.2 秒，轻触屏幕跳过 |

`ThemeOpening.allowed`：`theme_intro_enabled` 开、`clear/parkedAndClear/remoteClear` 通过、无行程摘要/胎压异常；`driving_effects=FULL` 且 D/R 时远端屏清场。

## 4. 控制台（MainActivity）

7 页：**主题外观 / 屏幕显示 / 氛围灯光 / 行车联动 / 主题数据 / 权限设置 / 关于**。

- HUD 字段 `ThemeField` 16 项：NAVI、GEAR、DRIVE、BATTERY、ENERGY、TRIP、ODOMETER、ELECTRIC、FUEL、LYRICS、TIRES、DATE、WEEKDAY、TIME、CITY、WEATHER。
- 远端导航项 `RemoteNaviItem` 16 项：TBT、TRAFFIC_LIGHT、NEXT_TRAFFIC_LIGHT、LANES、SPEED_LIMIT、SPEED_CAMERA、NEXT_MANEUVER、EXIT、REMAIN_DIST、REMAIN_TIME、ARRIVAL_TIME、REMAIN_LIGHTS、TMC_BAR、VIOLATION_CAMERA、CONGESTION_HINT、SERVICE_AREA。
- 字体（beta2 起 10 项枚举 / 9 个 ttf）：`DEFAULT` 系统默认、`SMILEY_SANS` 得意黑、`LXGW_WENKAI` 霞鹜文楷、`FUSION_PIXEL` 缝合像素、`LXGW_MARKER_GOTHIC` 霞鹜漫黑、`WENCANG_SHUFANG` 问藏书房、`ZCOOL_WENYI` 站酷文艺体、`ZHI_MANG_XING` 志莽行书、`ZHUQUE_FANGSONG` 朱雀仿宋、`CHILL_ROUND_F` 寒蝉全圆体；见 `guangmu-beta2-lyrics-fonts-navi`。
- 歌名切主题：`song_switch_theme_enabled` + `song_switch_theme_pool`（默认全部主题）。
- 待机语录可编辑（默认 3 条，12s 轮播）；避让包名可编辑（默认 23+ 项见 `guangmu-remote-display-overlay`）。
- 预览：普通 3000ms、充电 5000ms；`预览`/`远端屏预览`/`悬浮条预览`/`氛围灯预览`。
- **开发工具**：2 秒内连点版本区 10 次解锁（剩 ≤3 次 Toast `再点击 N 次开启开发工具`），显示 `layoutDevTools` 与“打开数据探针”。
- 权限设置：悬浮窗、通知监听、无障碍、定位、电池优化、READ_LOGS，显示“已授权”/“去授权 ›”。

## 5. 数据探针（DataProbeActivity + RemoteScreenDataProbe，42 项唯一）

1. **胎压与底盘**：`Chassis_Axle_Wheel_Tire_SystemStatus`。
2. **仪表/姿态/安全**：`EVReminderMileage`、`BatteryManager.getFuelRemainingRange`、`Body_YawAngle`、`PitchAngle`、`RollAngle`、`Tire_BlowOutDriveSts`、`IBCU_BrakeBackupStatus`、`SpdPlayerMode_SlipperyModeSwitch`、`SpdPlayerMode_VirtlDiffLckModeSwitch`。
3. **里程/能耗/电量/能量流**：SOC、充电权限、远端屏实际窗口、`getChargingRealTimePower`、`ChargingPowerConsumption`、`Customized_ChargingStatus`、`EnergyFlowInf`、`DrivingStatisticsManager.getTotalMileage`、本次总/纯电/用油里程、平均油耗、`Settings.System: ivi_unit_type_distance`、转向灯 4 路、`DoorManager/Cabin_Door_IsOpen/Rear.Position/Rear.Switch`、`BrakeManager/LightManager.getBrakeLampStatus`。
4. **环境/氛围灯**：`Cabin_HVAC_AmbientAirTemperature`、`Body_Lights_LightSensor_IsDim`、`Body_RSM_Illuminance`。
5. **媒体/歌词/导航**：标准 MediaSession、logcat MultiMedia/MetaDataCallback、`getMusicCardManager`、`MultiDisplayDataManager(flag=272)`（歌词/TBT/车道/来电）。
6. **天气/定位/时钟/配置**：GPS、Open-Meteo + 中文反地理编码、System/TimeZone、`CdmManager.getVehicleInfo`、`ConfigurationManager.getVehicleVin`、`content://com.huawei.hmsauto.usercenter/getCurrentAccountInfo`、`content://com.avatr.ivi.remotescreen.pet_event`。

探针失败原因示例：`已连接但 getMediaInfo()=null (三方App无权限)`、`无 getClusterSignal 方法`、`ClusterManager=null`、`getMusicCardManager() = null`。

## 6. beta2 增补（2026-12-28）

- 控制台仍 7 页；「屏幕显示」页新增投送模式二选一（**光幕主题 / 光幕歌词**）、歌词风格三选一（**天际幻彩 / 极光光幕 / 星河流光**）、**中控全屏拆字**与**避让地图**两个开关。完整文案与状态机见 `guangmu-beta2-lyrics-fonts-navi`。
- 新增 `ConsoleLyricActivity`（中控全屏拆字，非导出、横屏、singleTop）与 `ConsoleSplitLyricView`（1920×1080 参考，56 字符池，5 行幕布/76 采样/28 星点/2 行倒影，入 680ms/出 820ms）。
- 歌词模式挂载：`ClusterActivity` 的 `overlayCanvasRoot` 叠 `stripView`、三套歌词 View、左右转向边缘、氛围灯条，按 `remote_cast_mode + remote_lyric_style` 互斥显隐；主题模式下才挂 Neo。
- 避让地图：D/R + `remote_lyric_avoid_map` 触发，展开 880ms / 收回 920ms；天际中心 0.5→0.7 wf，极光 `saveLayer` 左侧羽化切口约 0.385 wf，星河舞台 0.48→0.42 wf。
- 字体见上条 10 项；`global_font` 仍是统一入口，各歌词/导航 View 用 `fontVersion` 感知切换。
- 画面/导航叠加层同时新增距离稳定化与布局缓存，单列 `guangmu-navi-distance-smoothing`。
