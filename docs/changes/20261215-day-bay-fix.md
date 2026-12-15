# 20261215 · 修 P1 日间版 BAY / BAR 遮挡（改用蒙层）

## 背景与方向变更

日间皮 BAY（`0,60,300,200`）实测 ink 76.968% / max luma 45.81，实际 BAR（`40,218,404,236`）也带 4.355% / max 27.95；夜间皮干净。

根因：夜间靠「暗底 + 极光只留 26%」；日间把天空/地面基色抬到 luma 20–39，而基色没有让位通道，BAY 与左下条整块越过 ink 阈值。

**第一版做的是 A（改构图：日间底色在左端退回暗底 + 装饰退场）**，BAY 能到 0.000% / 13.65。用户否决：不要阴影，要「只在窗口内叠一层可控蒙层」。A 已**完整回退**（`dayLeftShade`、`dayBayK` 全部删除，不带蒙层的 `?skin=day` 与原始代码逐像素相同），A 的数值与图片见 `docs/qa/p1-day-occlusion-fix.md` §2 的作废说明。

## 最终方案：纯黑蒙层，两个窗口各自 alpha

| 窗口 | 矩形 | alpha | 覆盖 |
| --- | --- | --- | --- |
| BAY | `0,60,300,200` | **0.489** | 只盖窗口本身 |
| BAR | `40,218,404,236` | **0.202** | 只盖窗口本身 |

- 颜色是纯黑 `rgba(0,0,0,α)`，不带色调；窗外一个像素都不压。
- alpha 用二分找「刚好把窗内 max luma 压到 ≤23（ink 归零）」的最小值，搜索帧取各窗口全时间轴 worst 帧（BAY 22.2333 s 的 46.09；BAR 20.90 s 的 29.66），每一步真渲染 + `shot-audit` 复算，终止宽度 0.002。轨迹与曲线见 `docs/qa/p1-day-occlusion-fix.md` §4。
- 边缘两版：**`feather`（向外 2px 羽化，默认）** 与 `hard`（矩形直接盖，`?edge=hard`）。两版窗内数值完全一致，都过 gate。

## 改动

| 文件 | 位置 | 改动 |
| --- | --- | --- |
| `render/surge/core.js` | 第 49–68 行 | `SKIN` 统一用 `QS` 取参；新增 `BAY_SCRIM`：`edge`（hard/feather）、`feather: 2`、`win` 两个窗口（id / 矩形 / alpha） |
| `render/surge/field.js` | 第 140–170 行 | 新增 `scrimMask()`（按窗口尺寸 + alpha + 羽化宽度生成并缓存掩膜，逐像素算 alpha）与 `drawBayScrim()`（按窗口画到画布） |
| `render/surge/main.js` | 第 547 行 | `renderFrame()` 在 `finish()` 之后、原车示意叠层之前调用 `drawBayScrim(m)`；非 `?skin=day&bay=scrim` 时为空操作 |
| `render/surge/main.js` | 第 560 行 | `__init()` 回报 `scrim: [edge, [id, alpha], ...]`，便于复算确认参数 |
| `render/surge/main.js` | 第 571 行 | 预览注释补 `?skin=day&bay=scrim`（默认 2px 羽化）与 `&edge=hard` |

撤销的 A 代码：`dayLeftShade()`、`DAY_SHADE_X`、`dayBayK` 及其在极光 / 光斑 / 地平线光带 / 拉丝 / 光流 / 速度线 / READY 涟漪 / 天空 / 地面上的全部乘子。

## 验证

- 四个 gate（终版羽化 poster，22.2333 s，实际 BAR 口径）：BAY **0.000% / 22.94**、BAR **0.000% / 21.94**、top **0.000% / 22.74**、bottom **0.000% / 21.59**；`left-instrument` 64.630%（reference，不判）；四边黑边 **0/0/0/0**，整体 `PASS`。
- 改前同帧：BAY 77.006% / 46.09、BAR 4.355% / 27.95、top 0.000% / 22.74、bottom 0.000% / 21.59、left-instrument 81.598%。
- 12 帧时间轴抽样：BAY / BAR 全部 0.000%，窗内 max luma 15.73–22.94，四边黑边全程 0。唯一非零是 `3.60 s` 的 bottom-band 0.077%，**改前改后同值**（READY 涟漪探底），属预存在，不在本次范围。
- 夜间分支：3 帧（12.00 / 17.40 / 22.23 s）对原始代码 `maxDelta = 0`、`meanDelta = 0`、差异像素 0。
- 日间不带蒙层：22.23 s 对原始代码 `maxDelta = 0`、差异像素 0（A 已完全回退）。
- 硬边 / 羽化：窗内 BAY/BAR 的 max luma 与 ink 完全相同，差异只在窗口外沿 2px。

## 产物

| 文件 | 说明 |
| --- | --- |
| `docs/qa/assets/20261215/surge-v6-day-poster-scrim-feather-final-4032x284.png` | **终版日间 poster（默认 2px 羽化）**，4032×284 / 1,663,163 B，t=22.2333 s（第 1334 帧），sha256 `4a402be251a270d15578ae9cfc615205f29b61853990fdeebc32e62103d97cde` |
| `docs/qa/assets/20261215/surge-v6-day-poster-scrim-4032x284.png` | 早期预览 poster（硬边），sha256 `620ce6aa7c70a8202351aea9ea542b534ae9b9f229d52091357f9a4e3ac1f949` |
| `docs/qa/assets/20261215/surge-v6-day-poster-scrim-feather-4032x284.png` | 早期预览 poster（羽化，内容与终版一致），sha256 `4a402be251a270d15578ae9cfc615205f29b61853990fdeebc32e62103d97cde` |
| `docs/qa/assets/20261215/p1-day-scrim-edge-hard-closeup.png` | 硬边左端近景（红框 BAY / 青框 BAR） |
| `docs/qa/assets/20261215/p1-day-scrim-edge-feather-closeup.png` | 羽化左端近景 |
| `docs/qa/assets/20261215/p1-day-scrim-edge-zoom-hard-vs-feather.png` | 5× 放大窗沿对比（上硬边 / 下羽化） |
| `docs/qa/assets/20261215/p1-day-scrim-before-after-22.23.png` | 改前 / 加蒙层 同帧全幅 |
| `docs/qa/assets/20261215/p1-night-regression-before-after-diff.png` | 夜间回归：改前 / 改后 / 差异图（全黑） |

A 的旧图（`*-bayfix-*`、`p1-day-bay-*`）已删除；`content/files/remote-screen/20261214/` 下的 v6 图一张没动。

详细数值、二分表、alpha 曲线与复算命令：`docs/qa/p1-day-occlusion-fix.md`。验收 stdout 原文在 `out/p1day/acceptance-stdout.txt`（`out/` 已被 gitignore，不随提交）。

提交包：`day-bay-fix-push.zip`（仓库根解压），只含本次要提交的三个 render 文件、两份文档、本次新增对比图与 `manifest.txt`（sha256 / 字节数 / 仓库相对路径）。

## 约束遵守

- 只改 `render/surge/{core.js,field.js,main.js}`；夜间分支与不带蒙层的日间皮逐像素未变（均已实测 `maxDelta = 0`）。
- 未动 `content/`、`data/`、`llms.txt`；未跑 `scripts/build.mjs`；未 push。
- 冻结值未动：4032×284、60fps、`SDUR = 34.2`、2052 帧、`ST` 时间线、`BAY` / `BAR` 矩形。
- 一镜到底：蒙层是静态叠层，不新增时间事件、不改任何转场。

## 已知残留

1. `3.60 s` bottom-band 0.077%（预存在，建议另开单）。
2. `left-bottom` 默认大框 `0,200,600,236` 仍 46.130% / max 47.16，但 10258 px 全部在实际 BAR 之外（8693 px 在 y200–217、1565 px 在 x405–600，BAR 内 0 px）；本轮按实际 BAR `40,218,404,236` 判定为 0.000%。
3. 边缘已定 **2px 羽化**（默认），硬边保留为 `&edge=hard`，不再是默认。
4. 未上真车，BAY 标定仍有约 ±20 单位不确定度。
5. 本轮只交 QA 资产：poster 正片入 `content/files` 与条目回写留到下一版发布。
