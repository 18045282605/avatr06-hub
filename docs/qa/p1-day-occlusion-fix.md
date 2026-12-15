# P1 日间版 BAY 让位窗侵入修复（复核报告）

## 1. 结论

- **采用 A（改日间皮构图）**。日间 poster 的 BAY 从 **77.006% / max luma 46.09** 变为 **0.000% / max luma 13.65**，白字对比度 13.51:1 → **19.33:1**，窗内是暗底、窗沿是 460px 渐变、没有黑框。
- **左下条顺带修好**：实际 BAR `40,218,404,236` 从 **4.355% / max 27.95** 变为 **0.000% / max 10.87**。根因同一个（日间底色整体抬亮），不是单独打的补丁。
- **上下系统带保持 0.000%**（max luma 22.74 / 21.59，与改前同值）。
- **夜间分支逐像素未变**：3 个关键时间点 before/after 的 `maxDelta = 0`、`meanDelta = 0`。
- **B（46.8% 蒙层）实测不够**：BAY 仍余 20 px（0.047% / max 25.01），BAR 仍 1.413%；要 ~50% 才把 BAY 压到 23.15。B 只作为退路记录，未采用。

## 2. 被测画面与坐标

| 项 | 值 |
| --- | --- |
| 图 | `docs/qa/assets/20261215/surge-v6-day-poster-bayfix-4032x284.png` |
| 尺寸 | 4032×284 |
| 帧 | 第 1334 帧，t = 22.2333 s（爆表态，与 v6 夜间 poster 同帧） |
| sha256 | `8545504d86c2de9096d90e37bdfdce3ff6e116741b1a46fa25239a176c638f3e` |
| 字节数 | 1,628,909 |
| 渲染 | `?skin=day`（A 为默认），headless Chrome，`render/surge` 当前工作树 |

四个 gate 与一个参考（本轮口径：左下条用**实际 BAR**，不用 `0,200,600,236` 大框）：

| 区域 | 类型 | 矩形 |
| --- | --- | --- |
| `speed`（BAY，车速块） | gate | 0,60,300,200 |
| `left-bottom`（实际 BAR） | gate | 40,218,404,236 |
| `top-band` | gate | 0,0,4031,47 |
| `bottom-band` | gate | 0,237,4031,283 |
| `left-instrument` | reference（不判） | 0,48,1042,236 |

BAY / BAR 出处：`content/entries/remote-screen/fs-surge-film.md` §2 第 37 行 / 第 40 行。

## 3. 改了什么（方案 A）

只动 `render/surge/` 的日间分支，夜间皮走的是另一条路径（`dayBayK ≡ 1`、`DAY_BAY = null`）。

| 文件 | 位置 | 内容 |
| --- | --- | --- |
| `render/surge/core.js` | 第 49–67 行 | 新增 `QS` / `DAY_BAY_MODE` / `DAY_BAY` / `BAY_SCRIM` / `dayBayK`：日间皮 BAY 让位窗的两套方案与横向倍率。`DAY_BAY = { x1: 300, fade: 460, keep: 0.07, tint: [5,8,15] }` |
| `render/surge/field.js` | 第 140–150 行 | `dayLeftShade()`：底色横向退回夜间暗底（`x≤300` 只留 7% 日间底色 + 93% 夜间暗底，`300→760` 同一条 smoothstep 缓回），不是纯黑 |
| `render/surge/field.js` | 第 163–171 行 | `drawSky()` 填完天空底色后压一层 `dayLeftShade` |
| `render/surge/field.js` | 第 447 行 | `drawGround()` 填完地面基色后压同一条坡道，避免地平线两侧出现横向接缝 |
| `render/surge/field.js` | 第 59 / 125 / 190 / 202 / 301 / 425 / 599 行 | 极光、光斑、地平线光带、拉丝亮带、光流、速度线、READY 涟漪各乘一次 `dayBayK(x)`：日间装饰在 BAY 内退场，`x=760` 回到 100% |
| `render/surge/main.js` | 第 547 行 | `drawBayScrim(m)`：方案 B 的蒙层钩子（仅 `?skin=day&bay=scrim` 生效，默认是空的） |
| `render/surge/main.js` | 第 560 行 | `__init()` 回报里加 `bay: 'comp' \| 'scrim' \| null`，便于复算时确认跑的是哪套 |

观感上等价于「把日间的那池光重新布置到舞台一侧」：左端落在阴影里，光带、极光、刻度仍从 x≈300 起连续接回来，没有任何位置跳变、没有硬切；一镜到底的时间线与事件包络一个字节没动。

与规格的关系：`fs-surge-film.md` §2 第 37 行的口径是「窗内极光只留 26%」，A 在日间皮上把极光/光带/光流/速度线/光斑/涟漪压到 7% 并在 x=760 缓回，属于更严的取值，不与规格冲突。

对比图（红框 = BAY `0,60,300,200`）：

- [左端 1200px 近景，上=改前 下=改后](assets/20261215/p1-day-bay-left-closeup-before-after.png)
- [3 个关键时间点全幅，左=改前 右=改后（行序 12.00 / 17.40 / 22.23 s）](assets/20261215/p1-day-bay-3frames-before-after.png)
- [A 构图让位 vs B 蒙层（同帧）](assets/20261215/p1-day-bay-comp-vs-scrim.png)
- [夜间分支回归：改前 / 改后 / 差异图](assets/20261215/p1-night-regression-before-after-diff.png)

## 4. 四个 gate 改前 / 改后

同一帧（t = 22.2333 s）、同一套阈值（`ink = luma > 24`，`max-intrusion = 0`）：

| 区域 | 改前 ink / max luma | 改后 ink / max luma | 判定 |
| --- | --- | --- | --- |
| BAY `0,60,300,200` | **77.006%** / 46.09 | **0.000%** / 13.65 | PASS（改前 FAIL） |
| BAR `40,218,404,236` | **4.355%** / 27.95 | **0.000%** / 10.87 | PASS（改前 FAIL） |
| top-band `0,0,4031,47` | 0.000% / 22.74 | 0.000% / 22.74 | PASS |
| bottom-band `0,237,4031,283` | 0.000% / 21.59 | 0.000% / 21.59 | PASS |
| left-instrument（参考） | 81.598% / 239.70 | 48.928% / 239.70 | 只记录，不判定 |

补充数值（同一帧）：

| 项 | 改前 | 改后 |
| --- | --- | --- |
| BAY 平均 luma | 30.50 | 8.03 |
| BAY 最亮像素 | (171,80) RGB 41/46/62 | (293,120) RGB 10/14/21 |
| BAY 白字对比度（按最亮像素 sRGB 相对亮度算） | 13.51:1 | **19.33:1** |
| 全图 ink 包围盒 minX | 0 | 309 |
| 四边黑边 | 0/0/0/0 | 0/0/0/0 |

对比度算法与 `docs/qa/p1-occlusion.md` 一致：`1.05 / (L + 0.05)`，`L` 为最亮像素的 sRGB 相对亮度。用同一算法复算夜间 poster 得 18.37:1，与既有报告吻合。任务书记录的日间基线是 45.81 / 13.56:1，本次复现是 46.09 / 13.51:1，差异来自渲染器抗锯齿，量级一致。

## 5. 方案 B（退路）实测

`?skin=day&bay=scrim`，构图完全不动，只在 x≤300 叠 46.8% 纯黑蒙层（右缘 96px 淡出）：

| 区域 | B 46.8% | B 提到 50% | 结论 |
| --- | --- | --- | --- |
| BAY `0,60,300,200` | 0.047%（20 px）/ 25.01 | 0.000% / 23.15 | 46.8% **压不到阈值以下**；50% 才刚过，余量仅 0.85 luma |
| BAR `40,218,404,236` | 1.413% / 27.95 | 1.399% / 27.95 | B 的口径只覆盖 BAY，BAR 基本没修 |
| left-instrument（参考） | 61.450% | — | 蒙层把整块压灰，窗内仍是灰雾 |

B 的两个问题：一是 46.8% 只在「基线恰好 45.81」时成立，本渲染器上基线 46.09 就漏 20 px；二是它只压 BAY、不压 BAR，且窗内保留灰雾（见 A/B 对比图）。因此 B 仅作为退路保留在 `?bay=scrim`，默认不启用。

## 6. 时间轴抽样（11 帧）

日间皮，按当前代码渲染，四个 gate 用实际 BAR 坐标：

| t (s) | BAY ink / max luma | BAR ink / max luma | top-band | bottom-band | 四边黑边 L/T/B/R |
| --- | --- | --- | --- | --- | --- |
| 1.60 | 0.000% / 10.65 | 0.000% / 10.65 | 0.000% / 22.59 | 0.000% / 20.59 | 0/0/0/0 |
| 3.60 | 0.000% / 10.73 | 0.000% / 10.15 | 0.000% / 21.38 | **0.077% / 27.80** | 0/0/0/0 |
| 5.20 | 0.000% / 10.73 | 0.000% / 10.08 | 0.000% / 20.45 | 0.000% / 20.59 | 0/0/0/0 |
| 12.00 | 0.000% / 10.65 | 0.000% / 10.73 | 0.000% / 21.45 | 0.000% / 20.59 | 0/0/0/0 |
| 17.40 | 0.000% / 10.65 | 0.000% / 10.73 | 0.000% / 21.45 | 0.000% / 20.59 | 0/0/0/0 |
| 20.90 | 0.000% / 15.80 | 0.000% / 10.87 | 0.000% / 21.45 | 0.000% / 21.59 | 0/0/0/0 |
| 22.23 | 0.000% / 13.65 | 0.000% / 10.87 | 0.000% / 22.74 | 0.000% / 21.59 | 0/0/0/0 |
| 24.50 | 0.000% / 10.73 | 0.000% / 10.87 | 0.000% / 21.66 | 0.000% / 21.31 | 0/0/0/0 |
| 26.00 | 0.000% / 11.65 | 0.000% / 10.65 | 0.000% / 21.45 | 0.000% / 20.59 | 0/0/0/0 |
| 30.00 | 0.000% / 10.73 | 0.000% / 10.65 | 0.000% / 21.45 | 0.000% / 20.52 | 0/0/0/0 |
| 32.50 | 0.000% / 13.87 | 0.000% / 10.73 | 0.000% / 22.66 | 0.000% / 20.59 | 0/0/0/0 |

`3.60 s` 的 bottom-band 0.077% 是**改前就存在**的：同一帧在改前代码上复算，bottom-band 也是 0.077% / 27.80（逐位同值）。来源是 READY 光涟漪向上/向下扩到 y≈237 之外，与本次 BAY 修复无关，也不在本次范围内。

## 7. 夜间分支回归

同一台渲染器：改前用 `git show f9cd982:render/surge/{core.js,field.js,main.js}` 还原原始三文件到 `/tmp/orig-render` 渲染一次，改后直接用当前工作树渲染一次，逐像素比：

| t (s) | max ΔRGB | mean ΔRGB | 差异像素 |
| --- | --- | --- | --- |
| 12.00 | 0 | 0 | 0 |
| 17.40 | 0 | 0 | 0 |
| 22.23 | 0 | 0 | 0 |

夜间 poster 的四项 gate 也未变：BAY 0.000% / 20.29、top 0.000% / 6.72、bottom 0.000% / 5.00，与 `docs/qa/p1-occlusion.md` 记录一致。

## 8. 残留与不归零说明

1. **`left-bottom` 默认大框 `0,200,600,236` 仍有 3.980%（885 px / max 35.30）**，全部落在 x 497–600、y≈200–217，即**实际 BAR 之外**。按本轮口径大框只当参考，实际 BAR `40,218,404,236` 为 0.000%。改前大框是 48.829%，同样包含 BAR 内像素。
2. **`3.60 s` bottom-band 0.077%**：改前改后同值，属预存在缺陷（READY 涟漪探到系统底带），建议另开单，不在本次 BAY 修复内。
3. **`left-instrument` 从 81.598% 降到 48.928%**：这是参考指标，不参与判定。下降是构图让位的直接结果——BAY 外 x300–1042 的装饰极光仍在，只是左端退到阴影。
4. **B 未采用**：46.8% 在本渲染器上压不到 24 以下，且不覆盖 BAR。
5. **未上真车**：本文只覆盖程序化渲染的静态帧，不含仪表罩遮挡、背光、环境光反射与屏幕局部调光；BAY 标定本身仍有约 ±20 单位不确定度。

## 9. 复算命令

出图（A，默认）：

```bash
EDGE_PATH=/opt/google/chrome/chrome node render/capture-film.mjs \
  --page surge-film.html --query "?skin=day" \
  --times 22.233333 --out out/p1day/after2
```

> Windows 上不设 `EDGE_PATH`，脚本默认走 Edge；本次在 Linux 沙箱里指向本机 Chrome（`/opt/google/chrome/chrome`）。

四个 gate（左下条用实际 BAR）：

```bash
node scripts/verify/shot-audit.mjs \
  --input docs/qa/assets/20261215/surge-v6-day-poster-bayfix-4032x284.png \
  --region left-bottom=40,218,404,236 \
  --out out/p1day/final-day-audit
```

预期：`speed 0.000% / 13.65`、`left-bottom 0.000% / 10.87`、`top-band 0.000% / 22.74`、`bottom-band 0.000% / 21.59`、`left-instrument 48.928%（参考）`、四边黑边 0/0/0/0，整体 `PASS`。

改前基线（同一帧，原始代码）：

```bash
node scripts/verify/shot-audit.mjs \
  --input out/p1day/before/still_22_23.png \
  --region left-bottom=40,218,404,236 \
  --out out/p1day/final-day-before
```

预期：`speed 77.006% / 46.09`、`left-bottom 4.355% / 27.95`、`left-instrument 81.598%（参考）`。

方案 B：

```bash
EDGE_PATH=/opt/google/chrome/chrome node render/capture-film.mjs \
  --page surge-film.html --query "?skin=day&bay=scrim" \
  --times 22.233333 --out out/p1day/scrim2
node scripts/verify/shot-audit.mjs \
  --input out/p1day/scrim2/still_22_23.png \
  --region left-bottom=40,218,404,236 --out out/p1day/final-scrim
```

预期：`speed 0.047% / 25.01`（不达标）、`left-bottom 1.413% / 27.95`（不达标）。

夜间回归（同一帧两版对比，`--ref` 差异必须为 0）：

```bash
EDGE_PATH=/opt/google/chrome/chrome node render/capture-film.mjs \
  --page surge-film.html --times 22.233333,12,17.4 --out out/p1day/night-after2
node scripts/verify/shot-audit.mjs \
  --input out/p1day/night-after2/still_22_23.png \
  --ref out/p1day/night-before/still_22_23.png --out out/p1day/final-night
```
