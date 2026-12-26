---
id: guangmu-deep-render-math
title: 光幕座舱深度：主题色带、浮窗动效常量与节庆渲染时间线
module: general
type: reference
tags: [光幕座舱, 深度拆解, HorizonScheme, 色带, 转向色, 浮窗动画, 插值器, NoelTiming, ChunxiTiming, SilksongTiming, 渲染]
summary: 14 套主题 ambientColorBand 色号带与转向取中位规则；RemoteOverlayWindowManager 全部动效时长/4 组插值器/3 个偏好键；NOËL/春禧/丝之歌逐段开场时间线与 Doomsday/IronMan/Eclipse 渲染特征。
source: 光幕座舱（先锋版）v1.0.0 深度拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_深度拆解_20261226.md]
---

## 1. 主题环境色带（ambientColorBand）

| 主题 | 色号带 |
|---|---|
| AURORA 极光 | `[28, 29, 30, 31]` |
| ORBIT 轨道 | `[59, 60, 61, 62]` |
| EMBER 余烬 | `[45, 46, 47, 48]` |
| NEON 霓虹 | `[5, 6, 7, 8]` |
| EMERALD 翡翠 | `[22, 23, 24, 25]` |
| CRIMSON 绯刃 | `[11, 12, 13, 14]` |
| DOOMSDAY 毁灭日 | `[23, 24, 27, 29]` |
| IRON_MAN 钢铁侠 | `[31, 32, 33, 34]` |
| SILK 绢流 | `[44, 45, 46, 47]` |
| FOLD 折序 | `[59, 60, 61, 62]` |
| ECLIPSE 月蚀 | `[45, 46, 47, 48]` |
| NOEL 星落圣夜 | `[37, 38, 39, 40]` |
| CHUNXI 春禧 | `[12, 13, 46, 47]` |
| SILKSONG 丝之歌 | `[11, 12, 13, 46]` |

- 转向色 `getTurnColorIndex()` = `band[band.length / 2]`（4 段取 `band[2]`）；
- 每主题还有完整 `darkStops` / `lightStops` 渐变节点；
- 内联保留常量：`FEATURE_SUPPORT_ACTION_BAR=108`、`QUALITY_BALANCED_POWER_ACCURACY=102`、`QUALITY_LOW_POWER=104`。

## 2. 中控浮窗动效常量（RemoteOverlayWindowManager）

| 常量 | 值 |
|---|---|
| AUTO_DIM_ANIM_MS | 180 |
| RESTORE_ANIM_MS | 260 |
| RESTORE_DELAY | 3000 |
| COLLAPSE_HUD | 280 |
| COLLAPSE_TAB | 300 |
| COLLAPSE_DELAY | 120 |
| EXPAND_HUD | 340 |
| EXPAND_DELAY | 55 |
| EXPAND_TAB | 170 |
| DEFAULT_BOTTOM_BAR_H | 96 |
| DEFAULT_STATUS_BAR_H | 96 |
| QUICK_BAR_AUTO_HIDE | 4000 |

插值器：

1. `(0.4, 0, 0.2, 1)` 标准强调减速
2. `(0.22, 1.12, 0.36, 1)` 回弹过冲
3. `(0.4, 0, 1, 1)` 加速退场
4. `(0.16, 1, 0.3, 1)` 强缓出

偏好键：`floating_banner_top_extended`、`floating_vertical_right_1_5`、`floating_banner_y`。

## 3. 节庆渲染器时间线

### NOËL（帧间隔 20ms）

`ENTER 4.72`、`EXIT 4.62`、`GALLERY 6.22`、`IGNITE 5.24`、`LAND 5.12`、`RELEASE 4.3`（秒）。

### CHUNXI 春禧（帧间隔 18ms，END 9.6s）

| 阶段 | 秒 |
|---|---|
| COUPLET_DROP | 1.75 |
| FIRECRACKER | 1.75 → 4.05 |
| LION_PEAK | 5.25 |
| FU_FORM | 5.65 → 6.95 |
| REMOTE_EXIT | 4.05 → 4.55 |
| RETURN_BEAM | 6.65 → 7.35 |
| WAVE | 7.15 → 8.55 |
| REVEAL | 8.35 → 9.52 |
| CONSOLE_ENTER | 4.58 → 5.05 |

### SILKSONG 丝之歌（帧间隔 16ms，END 11.2s）

`0.2→2.3` silkRise、`2.5→4.1` needlePierce、`3.3→6.2` shockExpand、`5.2→7.6` crestBloom、`6.2→9.4` lightSweep、`5.4→8.2` sceneAlpha、`9.2→11.2` veilAlpha。

### 其他主题渲染

- `DoomsdayArtRenderer` / `IronManArtRenderer`：固定色常量（如 `COL_BRIGHT_EMERALD_DARK=-9699400`、`COL_ARC_CORE_DARK=-1507841`），按背景/刹车/开场/矩阵遥测/歌词舞台五层；
- `EclipseRenderer`：行程摘要 `本次行程 / 平均电耗 / 平均油耗`；
- `SilksongRenderer`：能量流回收态显示 `回收 / 纯电动能回收`，否则驱动模式名；
- `NoelRenderer`：状态行优先充电文案，其次 `energyFlowState.detailLabel()`。

## 4. 复用提示

- 4 组插值器与项目现有 `cubic-bezier(.40,0,.20,1)` 对齐，可直接沿用；
- 节庆分段时刻表适合做设计验收基线；
- `HorizonScheme` 色带与 `AMB_COLOR_ANCHORS` 联动，改主题时需同步转向色中位规则。
