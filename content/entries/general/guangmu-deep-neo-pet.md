---
id: guangmu-deep-neo-pet
title: 光幕座舱深度：Neo 星灵小机器人行为库、台词库与隐藏二进制记忆
module: general
type: reference
tags: [光幕座舱, 深度拆解, Neo, 星灵, 宠物, NeoShow, NeoCrossing, NeoWords, NeoMemory, SharedPreferences, 二进制]
summary: Neo 26 类体系：15 个 Act + 5 个 Crossing 动作时长、20+ Scene 与 20+ Cue、4 语气台词库与 7 个徽章位、台词评分公式、独立 neo_memory 偏好（926 字节 context1 + CRC32 + 6 收藏槽 + 32 路线槽）。
source: 光幕座舱（先锋版）v1.0.0 深度拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_深度拆解_20261226.md]
---

## 1. 动作库

### NeoShow.Act（15）

| 动作 | 秒 | 动作 | 秒 |
|---|---|---|---|
| SIGNATURE | 4.2 | JUGGLE | 6.0 |
| WATER | 4.4 | ROCKET | 4.6 |
| POP | 3.6 | ROLL | 5.6 |
| SWING | 6.2 | LIE_DOWN | 6.2 |
| PINWHEEL | 4.8 | BELLY_UP | 6.0 |
| YOYO | 5.2 | SPIN_FLIP | 4.6 |
| BUTTERFLY | 5.6 | SIT_SWAY | 5.8 |
| MAGIC | 5.5 | | |

### NeoCrossing（5，跨屏动画）

`PEEK 6.0`、`DROP_IN 6.2`、`GLASS_TAP 6.4`、`SOMERSAULT 6.0`、`SWOOP_GLIDE 6.8`。

## 2. 场景与线索

- **NeoScene（20+）**：`MORNING / DAY / NIGHT / BRAKE / LOW / CHARGE / FULL / RED / PARK / DISTANCE / COMMUTE / WEEKEND / ROUGH / RAIN / MEMORY / SNOW / JAM / SONG / SOFT / CHORUS`
- **NeoCue（20+）**：`REUNION / CLEARING / REVIVE / CURIOUS / DETOUR / LATE / EXHALE / SKIPPED / FAVOURITE / CELEBRATE / FIRST / GENTLE / WAKE / FEED / RECALL / SNOW_AGAIN / FREE`

## 3. 台词库（NeoWords）

- 每场景 4 组语气：`brief / soft / bright / close`，组内 `|` 分隔；
- 引导/尾字：
  - `SHORT`：`"唔，"` … `"呢"`
  - `QUIET`：`"嗯，"` … `"呀"`
  - `PLAY`：`"喵，"` … `"～"`
- 徽章位台词：rain `1`、snow `2`、2am `4`、month `8`、100days `16`、1000km `32`、10000km `64`。

选择评分：

```
score = p*mind.p + a*mind.a + d*mind.d + toneMatch
        + min(days, 16)*0.018 + random*0.85
```

最近 30 条进入信任/去重列表。

## 4. 隐藏记忆（SharedPreferences "neo_memory"）

与主配置 `avatr_horizon_prefs` 分离。

### NeoProfile 键

`drive`、`hours`、`charges`、`words`、`days`、`date`、`rain`、`long_gentle`（默认 0.5）、`long_nocturnal`、`long_skips`、`long_samples`。

### NeoMemory 二进制 key `context1`

- `Base64(byte[926])`；
- `MAGIC = 78 ('N')`、`VERSION_V3 = 3`、`SIZE_V3 = 926`、CRC32 位于偏移 `922`；
- 字段：`day / first / stopped / gear / sky / soc / asleep / act / waryUntil / sportUntil / hungrySeconds / distance / badges`；
- `FAV_SLOTS = 6`、`ROAD_SLOTS = 32`；
- 徽章位：`STORM=1`、`SNOW=2`、`TWO_AM=4`、`MONTH=8`、`HUNDRED=16`、`THOUSAND_KM=32`、`TEN_THOUSAND_KM=64`。

### 采样持久化

- 时钟观察每 `30s`；行为采样每 `1s`；
- 30 样本窗口计算 `gentle / nocturnal / skips`；
- 字段变化或 30 样本边界才写盘；
- `remember(core)` 保留最近 30 词。

## 5. NeoContext 阈值

- 运动模式（`driveModeDotIndex == 1`）持续 `≥30s` → `sportSeconds` 累积；
- 退出运动后进入 `wary`（警觉），最长约 `120s`；
- 饥饿度 `clamp(hungrySeconds / 600, 0, 1)`；
- 打盹条件：`enabled && !wary && !brake && !turnSignalEngaged && memory.prop != null`。

## 6. 隐私与复用提示

`neo_memory` 实际存储"陪伴天数/里程/天气/偏好"隐性画像，未加密（仅 CRC32 完整性）。自研类似功能时应提供清除入口并在隐私政策说明；动作/台词评分模型可独立复用为通用桌宠调度器。
