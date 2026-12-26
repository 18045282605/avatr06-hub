---
id: guangmu-deep-navi-lyric
title: 光幕座舱深度：红绿灯视觉状态机与歌词语速学习引擎
module: general
type: reference
tags: [光幕座舱, 深度拆解, 红绿灯, 导航, 车道, TMC, 歌词, LrcSyncEngine, 语速学习, 动画]
summary: HorizonRemoteNaviOverlay 方向位/红绿灯状态码/深浅色 RGB/0.24s 秒针/0.35s 跳动/0.32s 爆闪/35% 推断混色/200 项倒计时文案；LrcSyncEngine 正则、8s/15s 过期保护、110-480ms/字 EMA 语速学习与 clamp(字数*195+550,1300,5200) 保守公式。
source: 光幕座舱（先锋版）v1.0.0 深度拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_深度拆解_20261226.md]
---

## 1. 导航叠加层（HorizonRemoteNaviOverlay，5,974 行）

### 方向位

`DIR_STRAIGHT=1`、`DIR_LEFT=2`、`DIR_RIGHT=4`、`DIR_UTURN_LEFT=8`、`DIR_UTURN_RIGHT=16`。

### 红绿灯状态

- 状态码映射：`1|2 → 红`；`3|6|8 → 黄`；其余有效码 → 绿。
- 占位条件：`countdown <= 0 && waitNum <= 0` 或 `status >= 7 && status != 8`。
- 推断状态与真实状态按 35% 混合。
- 倒计时最大观测值 `maxObservedSec` 只降不升。

| 元素 | 深色 | 浅色 |
|---|---|---|
| 红 | `#FF3B4E` (-50354) | `#E52238` (-1760712) |
| 黄 | `#FFB300` (-19712) | `#D98200` (-2522624) |
| 绿 | `#00E676` (-16718218) | `#00A854` (-16734124) |
| 占位 | `#94A3B8` (-7035976) | `#475569` (-12102295) |
| TMC 绿 | `#00E676` (-16718218) | `#00B25A` (-16731558) |

TMC：`1` 绿；`2/3/4` 其他拥堵色。

### 动画参数

| 动画 | 参数 |
|---|---|
| 秒针 `sepTick` | 0.24s |
| 跳动 `jumpPulse` | 0.35s，剩余秒变化 `≥5` 触发 |
| 切换爆闪 `switchBurst` | 0.32s |
| 占位进场 | 0.32s |
| 颜色指数混合 | 9.5 |
| 文案预生成 | `SEC_STRINGS` 200 项 `"0".."199"`；`WAIT_STRINGS` 21 项 `"等0轮".."等20轮"` |

### 其他元素

- 车道：`decodeLaneDirMask` 将 action 0..21 映射为方向位，最多 12 条，推荐车道高亮 alpha；
- 测速摄像头：车速 `10..150 km/h` 且距离 `1..800 m` 才显示；
- 服务区距离：`1000ms` 过滤防抖。

## 2. 歌词同步引擎（LrcSyncEngine，698 行）

### 正则

| 名称 | 模式 |
|---|---|
| `LRC_TAG` | `\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?]` |
| `ARTIST_SPLIT` | 多歌手分隔 |
| `NORM_LYRIC` | 空白/全角归一 |
| `STRIP_PAREN` | 去括号翻译 |
| `TITLE_ARTIST_SEP` | 标题-歌手分隔 |
| `CREDIT_SPACE` | 制作信息行识别 |

毫秒位：1 位 ×100、2 位 ×10、3 位原值。

### 过期与隔离

- `STALE_LYRIC_GUARD_MS = 8000`；
- `STALE_TIMESTAMP_GAP_MS = 15000`；
- 曲目键 `lower(pkg)|lower(title)|lower(artist)`；
- 来源优先级：`MediaSession 原生` > logcat；已有 logcat 歌词时 `onDirectLyric` 跳过。

### 语速学习

| 场景 | 公式 |
|---|---|
| 已学习 | `clamp(chars * learned, 1200, 6200)`；`learned ∈ [110, 480] ms/字`；EMA 0.35 新 + 0.65 旧；日志"动态语速估算" |
| 未学习 | `clamp(chars * 195 + 550, 1300, 5200)`；日志"保守字数估算" |

有效字数：CJK `1.0`、拉丁 `0.45`。

### 输出边界

- 二分查找当前行；
- 提前 `+150ms` 预亮；
- 下一行时长 `800..12000ms`；
- 尾行 `1200..8000ms`；
- 媒体暂停 `1800ms` 防抖。

## 3. 复用建议

- 语速学习器可独立为 `LyricTimingEstimator`，与 UI 解耦；
- 红绿灯状态机建议用显式 `TrafficLightVisualState`（含 `sepTick / jumpPulse / switchBurst / placeholderEnter / color exp`）迁移；
- 预生成字符串表比每秒 `String.format` 更省 GC。
