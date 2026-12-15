# 20261215 · 修 P1 日间版 BAY 让位窗侵入

## 背景

夜间皮 BAY（`0,60,300,200`）干净，日间皮不干净：日间 poster 在 BAY 内 **ink 77.006% / max luma 46.09**（任务书实测 76.968% / 45.81 @(171,140) RGB 40/46/61，对比度 13.56:1），实际 BAR `40,218,404,236` 也带 4.355% / max 27.95。

根因不是装饰层没让位：夜间皮靠的是「暗底 + `yieldK` 只留 26% 极光」，日间皮把天空/地面基色整体抬亮到 luma 20–39，而 `yieldK` 只作用在极光上，**底色本身没有让位通道**，所以 BAY 整块越过 ink 阈值（24）。同理，BAR 的抬亮也来自地面基色。

## 改动

| 文件 | 位置 | 改动 |
| --- | --- | --- |
| `render/surge/core.js` | 第 49–67 行 | `SKIN` 改用 `QS` 统一取参；新增 `DAY_BAY_MODE`（`comp` / `scrim`）、`DAY_BAY = { x1:300, fade:460, keep:0.07, tint:[5,8,15] }`、`BAY_SCRIM = { x1:300, fade:96, a:0.468 }`、`dayBayK(x)`（窗内 0.07，x=760 回到 1） |
| `render/surge/field.js` | 第 140–150 行 | 新增 `dayLeftShade()`：横向把日间底色退回夜间暗底，`x≤300` 只留 7% 日间底色 + 93% 夜间暗底，`300→760` smoothstep 缓回；停靠点按坡道取样 |
| `render/surge/field.js` | 第 163–171 行 | `drawSky()` 填完天空渐变后压 `dayLeftShade` |
| `render/surge/field.js` | 第 447 行 | `drawGround()` 填完地面基色后压同一条坡道（地平线两侧不产生横向接缝） |
| `render/surge/field.js` | 第 59 / 125 / 190 / 202 / 301 / 425 / 599 行 | 极光、光斑、地平线光带、拉丝亮带、光流、速度线、READY 涟漪各乘 `dayBayK(x)`：日间装饰在 BAY 内退场 |
| `render/surge/field.js` | 第 151–162 行 | 新增 `drawBayScrim()`：方案 B 的 46.8% 纯黑蒙层（右缘 96px 淡出） |
| `render/surge/main.js` | 第 547 行 | `renderFrame()` 在 `finish()` 之后调用 `drawBayScrim(m)`（默认空操作） |
| `render/surge/main.js` | 第 560 行 | `__init()` 回报 `bay`，便于复算确认跑的是哪套方案 |
| `render/surge/main.js` | 第 571 行 | 预览注释补 `?skin=day&bay=scrim` |

## 为什么是 A 不是 B

| | A 构图让位（采用） | B 46.8% 蒙层（退路） |
| --- | --- | --- |
| BAY | **0.000% / 13.65**，对比度 19.33:1 | 0.047% / 25.01（20 px 仍越阈值），对比度 17.55:1 |
| BAR `40,218,404,236` | **0.000% / 10.87** | 1.413% / 27.95（不覆盖 BAR） |
| 窗内观感 | 暗底，窗沿 460px 渐变 | 灰雾仍在，右缘 396 处有可见边界 |
| 余量 | 阈值 24 下留 10.35 luma | 重新渲染基线 46.09 就漏 20 px；提到 50% 才 23.15 |

48%–50% 那条路留在 `?skin=day&bay=scrim`，默认不启用；A 是默认 `?skin=day`。

## 验证

- 四个 gate（实际 BAR 口径）：BAY 0.000% / 13.65、BAR 0.000% / 10.87、top 0.000% / 22.74、bottom 0.000% / 21.59；`left-instrument` 48.928%（reference，不判）。改前同帧：77.006% / 46.09、4.355% / 27.95、0.000% / 22.74、0.000% / 21.59、81.598%。
- 11 帧时间轴抽样：BAY / BAR 全程 0.000%，BAY max luma 10.65–15.80，BAR max luma 10.08–10.87，四边黑边全程 0。唯一非零是 `3.60 s` 的 bottom-band 0.077% / 27.80，**改前改后同值**，属预存在（READY 涟漪探底），不在本次范围。
- 夜间分支：原始三文件（`f9cd982`）与新代码各渲一次，12.00 / 17.40 / 22.23 s 三帧 `maxDelta = 0`、`meanDelta = 0`、差异像素 0。
- 详细数值、对比图与复算命令：`docs/qa/p1-day-occlusion-fix.md`。

## 产物

| 文件 | 说明 |
| --- | --- |
| `docs/qa/assets/20261215/surge-v6-day-poster-bayfix-4032x284.png` | 新日间 poster，4032×284，t=22.2333 s（第 1334 帧），sha256 `8545504d86c2de9096d90e37bdfdce3ff6e116741b1a46fa25239a176c638f3e` |
| `docs/qa/assets/20261215/p1-day-bay-left-closeup-before-after.png` | 左端 1200px 近景，上=改前 下=改后，红框 BAY |
| `docs/qa/assets/20261215/p1-day-bay-3frames-before-after.png` | 3 帧全幅对比（12.00 / 17.40 / 22.23 s），左=改前 右=改后 |
| `docs/qa/assets/20261215/p1-day-bay-comp-vs-scrim.png` | A vs B 同帧对比 |
| `docs/qa/assets/20261215/p1-night-regression-before-after-diff.png` | 夜间回归：改前 / 改后 / 差异图（全黑） |

`content/files/remote-screen/20261214/` 下的 v6 图一张没动。

## 约束遵守

- 只改 `render/surge/{core.js,field.js,main.js}` 的日间分支；夜间分支逐像素未变（`dayBayK ≡ 1`、`DAY_BAY = null`、`drawBayScrim` 空操作）。
- 未动 `content/`、`data/`、`llms.txt`；未跑 `scripts/build.mjs`；未 push。
- 冻结值未动：4032×284、60fps、`SDUR = 34.2`、2052 帧、`ST` 时间线、`BAY` / `BAR` 矩形。
- 一镜到底：只是把日间底色/装饰在 x 方向的让位曲线改了，没有新增图层、没有切分镜、没有位置跳变。

## 已知残留

1. `3.60 s` bottom-band 0.077%（预存在，建议另开单）。
2. `left-bottom` 默认大框 `0,200,600,236` 仍 3.980%，全部落在 x497–600、y≤217，即实际 BAR 之外；本轮按实际 BAR 判定。
3. 未上真车，BAY 标定仍有约 ±20 单位不确定度。
