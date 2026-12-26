---
id: guangmu-deep-vehicle-ambient
title: 光幕座舱深度：车辆信号换算、充电推理与氛围灯量化协议
module: general
type: reference
tags: [光幕座舱, 深度拆解, 车辆信号, 驾驶模式, 能量流, 充电, 氛围灯, 色号, TLV, 灯带]
summary: HosAutoVehicleBridge 信号换算（胎压 >20 除 100、驾驶模式 3/0/2/1/4/17/5 映射、能量流四态区间、充电推理 240s/360s）、胎压异常 2.2-3.2bar/0.35 差值、氛围灯 26 锚点与 64 色号/10 级亮度量化、512 灯珠 8 模式合成算法。
source: 光幕座舱（先锋版）v1.0.0 深度拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_深度拆解_20261226.md]
---

## 1. 信号换算纯函数（可移植）

| 函数 | 规则 |
|---|---|
| `normalizeTireToBar(raw)` | `raw > 20 ? raw / 100 : raw`（250 → 2.5 bar） |
| `wholeSoc(Number)` | 取整 SOC |
| `mapDriveMode(raw)` | `3→("节能",0)`；`0/2→("舒适",1)`；`1/4/17→("运动",2)`；`5→("自定义",3)`；其余 `(null,null)` |
| `resolveEnergyFlowState(raw)` | `4..12`、`16..19`、`22..24 → REEV_ACTIVE`；`1..3 → EV`；`13..15 → REGEN`；其余 `STANDBY` |
| `resolveChargingActive(...)` | `inferred \|\| (chgPowerKw > 1.5 && chgRemainMin > 0)` |
| 推理充电 | 驻车且 SOC 上升 → `inferred`，保持 `240000ms`；窗口 `360000ms` |
| `detectTireAnomalies()` | 有效 `>0.5 bar`；正常 `2.2..3.2 bar`；最大差 `≥0.35 bar` 异常；胎温 `≥65°C` 输出标签 |

`EnergyFlowState` 文案：`STANDBY 待机/待机未运行`、`EV EV/纯电驱动`、`REEV_ACTIVE 增程/增程器已启动`、`REGEN 回收/纯电动能回收`。

## 2. 充电枪与能量流

- AC 枪 `Drivetrain_BatteryManagement_ACGunStatus` 范围 `0..5`；DC 枪 `Drivetrain_BatteryManagement_DCGunStatus` 范围 `0..4`。
- 能量流读取顺序：`VehicleExtensionManager.getCustomProperty(Integer.class, "Drivetrain_Customized_BatteryManagement_EnergyFlowInf")` → `VehicleDriveTrainManager.getVehicleSignal`；失败按 `failedOps` 去重记日志。
- `HorizonCharge.status` 文案：`充电中`、`DC 充电中`、`DC 已插枪`、`AC 充电中`、`AC 半连接`（接触为空且 AC 枪 == 2）、`AC 已插枪`。

## 3. 遥测节拍

| 任务 | 周期 |
|---|---|
| 快轮询 | 150ms |
| 档位 | 750ms |
| 胎压 + 天气 | 30000ms（天气实际 900000ms） |
| 车门 | 2000ms 或 10000ms |
| 行程摘要 | 5000ms |
| 急刹保持 | 1600ms |
| 音乐暂停防抖 | 1800ms |
| 演示歌词 | 6000ms（4 行） |

## 4. 氛围灯写入量化

- 主循环 `200ms`；转向半周期 `350ms`；转向退出保持 `650ms`；流水最大休眠 `1000ms`；刹车红 `BRAKE_RED=13`。
- 优先级：刹车 → 转向 → 充电 → 音乐律动 → 静态/呼吸/流水。
- 充电色号 `clamp(soc*10/100 + 13, 13, 23)`；文案 `充电联动 · 电量 X%...`。
- 亮度 `clamp((pct + 5)/10, 1, 10)` 共 10 级；色号 `1..64`；律动 `1..6`；主题 `1..7`；灯效 `1..3`；RGB 走 `TlvBox` tag 1/2/3。
- 状态消息 `已同步实车 · ...`；刹车文案 `刹车联动 · 红色常亮` / `等待车机响应`；转向准备延迟 30/60/20/40ms。

### 26 个色锚点

| 色号:RGB | 色号:RGB | 色号:RGB | 色号:RGB |
|---|---|---|---|
| 1:`#6A00CC` | 5:`#BB00FF` | 6:`#7F00FF` | 7:`#FF00CB` |
| 13:`#FF0017` | 16:`#FF5F00` | 17:`#FFB300` | 19:`#F7FF00` |
| 20:`#FFD700` | 23:`#00FF03` | 24:`#37FF00` | 27:`#00FF33` |
| 29:`#00FF9D` | 30:`#00FFB7` | 32:`#3700FF` | 33:`#00DBFF` |
| 36:`#00A8FF` | 40:`#5533FF` | 45:`#FF3B00` | 47:`#FF8F00` |
| 51:`#FFBF00` | 55:`#97FF00` | 60:`#007BFF` | 61:`#0003FF` |
| 63:`#FFF0D4` | 64:`#FFFFFF` | | |

### 5 套多色流水

| # | 名称 | 区间 | 主题色 |
|---|---|---|---|
| 1 | 全彩彩虹（pingPong） | 5..36 | `#38BDF8` |
| 2 | 极光星海 | 27..36 | `#2DD4BF` |
| 3 | 赛博霓虹 | 5..13 | `#F43F9E` |
| 4 | 落日余晖 | 13..20 | `#FB923C` |
| 5 | 翡翠秘境 | 23..33 | `#34D399` |

## 5. 灯带视图（RemoteAmbientStripView）

常量：`HALO_ROWS=16`、`TUBE_ROWS=6`、`H_LEDS=512`、`V_LEDS=48`、`IGNITION_DURATION_MS=600`、`LOG_SPECTRUM_STALE_MS=2400`、`STATIC_IDLE_FRAME_INTERVAL_MS=120`、`TURN_SESSION_HOLD_MS=900`、`TURN_SWEEP_DURATION_MS=640`。

优先级：转向 → 紧急制动 → 刹车 → 充电 → 回收 → 音乐/车速 → 待机。

| 模式 | 算法要点 |
|---|---|
| 转向 | 边缘 0.28 宽度扫过，640ms，会话保持 900ms |
| 急刹 | 全条红闪，`sin(brakeSeconds*22)` |
| 刹车 | 中心亮区 `0.16..0.34` 归一化半径向两侧衰减 |
| 充电 | SOC 进度条 + 交接脉冲；`<50%` `#FF1E2D→#FFD400`，`≥50%` 至 `#00EB7A` |
| 回收 | 3 个移动脉冲 |
| 音乐 | 12 段频谱 + 波形 + 歌词节拍 + groove；频谱 2400ms 过期 |
| 车速 | 0..140 km/h 仪表 |
| 待机 | 静态/呼吸/流水 + 600ms 点火；静态 120ms 节流 |

## 6. 复用建议

四个纯函数（`mapDriveMode` / `normalizeTireToBar` / `resolveEnergyFlowState` / `detectTireAnomalies`）与色号锚点表可直接移植；OEM 信号读取建议封装成独立 provider，便于非阿维塔车型替换。
