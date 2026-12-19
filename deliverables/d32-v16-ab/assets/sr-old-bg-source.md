# sr-old-bg · 来源说明

## 已复制文件

`surge-v6-poster-4032x284.png`（文件名未改）

| 项 | 值 |
| --- | --- |
| 来源仓库 | `avatr06-hub`（`https://github.com/18045282605/avatr06-hub`） |
| 来源分支 / commit | `main` @ `fbddf16`；同一文件（同一 blob `ca82a974c45e7d2a66da0077d3aa5bc758b0284a`）也存在于 `render/film-info-unify` @ `66c4ea4`、`feat/ideas-p1` @ `331d110`、`feat/ideas-p0` @ `6a5bc73`、`render/film-lanes` @ `b4c3517`、`spec/info-layer-v16` @ `11e6a4d`、`spec/d32-sr-overlay` @ `2cb0c2d`（本地为浅克隆，最早可见提交 `fbddf16`） |
| 文件路径 | `content/files/remote-screen/20261214/surge-v6-poster-4032x284.png` |
| 静帧还是视频 | **静帧**（SURGE v6 夜景成片第 1334 帧，t=22.23s 爆表态；视频母版另见候选清单） |
| 有无 alpha | PNG 为 RGBA（4 通道），但 alpha 全 255、非不透明像素 0 → **等效无 alpha / 全不透明** |
| 原始尺寸 | **4032 × 284** |
| 是否含车模 | **否**（无 3D 车模；合成版 `surge-v6-composite-poster` 才有原车车速/仪表叠层） |
| 是否含城市 | **否**（无城市天际线；NOCTURNE 海报才有城市剪影） |
| 是否含闪电 | **是**（爆表态闪电 + 光场/刻度尺/光流/速度线；该帧为 22.23s 爆表段） |
| 其他画面内容 | 夜景 SURGE 光场（极光/地平线光带/湿地面/发丝线）；右侧含模式标文字「运动 SPORT」；无歌词/导航/右翼完整信息层 |
| 文件大小 | 1,344,251 字节 |
| sha256 | `51248ac5e037fb1c5241576b82e14cbb09be8063ebad87e7536cf1798b30fe07` |
| git blob | `ca82a974c45e7d2a66da0077d3aa5bc758b0284a` |
| 像素统计 | mean RGB ≈ (34.38, 32.93, 34.24)，max 255，min 0；内容带 y48–236 均值约 49.83 |

> 说明：这是仓库内可直接取到的 SURGE 夜景成片关键帧，不是 D-32 平底（`#0A0C10` / `#E8EAEE`）。它含闪电与模式标文字，不是纯背景；若需无文字/无闪电的纯背景底板，见下方候选。

## 候选清单（未复制，供选择）

| 候选 | 分支 / commit / 路径 | 类型 | 尺寸 / alpha | 车模 / 城市 / 闪电 | 说明 |
| --- | --- | --- | --- | --- | --- |
| SURGE v6 夜景母版 | `main` @ `fbddf16`；`content/files/remote-screen/20261214/surge-v6-master-4032x284.mp4` | 视频（34.20s / 60fps / 2052 帧） | 4032×284，无 alpha | 无车模 / 无城市 / 20.67–23.83s 有闪电 | 可抽任意时间点；t=13.0s 为歌词段，无闪电 |
| SURGE v6 原车合成关键帧 | 同上目录 `surge-v6-composite-poster-4032x284.png` | 静帧（同 f1334 / 22.23s） | 4032×284，RGBA 全不透明 | 无车模 / 无城市 / 有闪电；含原车车速等三处叠层 | 不适合做纯背景 |
| SURGE 纯夜景背景底板（t=13.000s，关信息层） | 不在 git 跟踪；生成自仓库 `render/surge-film.html` @ `11e6a4d` 系列（t=13.000s / f780，关闭信息层）；现存共享盘 `p3-v11/p3-v11-plate-ref-t13-4032x284.png`（同 `p3-v14-handoff/baseline-v13/plate-v13-t13-4032x284.png`） | 静帧（纯背景底板） | 4032×284，RGBA 全不透明 | 无车模 / 无城市 / 无闪电 | 最接近「纯背景」；含 SURGE 刻度/光流/地平线光带/发丝线，无任何信息层与模式标 |
| SURGE 日间背景底 | `render/film-info-unify` @ `66c4ea4`；`render/surge/day-bg-A.png`（及 `deliverables/day-bg-A-t1-cruise-4032x284.png`） | 静帧（日间底） | 4032×284 | 无车模 / 无城市 / 无闪电 | 日间 D-22 A 版，不是夜景 |
| 程序化夜景背景生成器 | `render/film-info-unify` @ `66c4ea4`；`render/surge-film.html` + `render/surge/*`；`__frameField(t)` 仅渲染 field（无信息层） | 渲染源码 | 输出 4032×284 | 无车模 / 无城市 / 闪电取决于 t | 可复现任意时刻纯背景；仓库只读未改动 |
| NOCTURNE 夜景海报（另一条成片） | `main` @ `fbddf16`；`content/files/remote-screen/20261214/nocturne-poster-4032x284.png` | 静帧（06:12，含时间文字） | 4032×284，RGBA 全不透明 | 无车模 / **有城市天际线** / 无闪电 | 不是 SURGE 成片，仅作对照 |

## 备注

- 未修改 `avatr06-hub` 仓库；仅读取 git 对象与工作区文件并复制到本目录。
- 主文件与仓库源文件逐字节一致（sha256 同上）。
