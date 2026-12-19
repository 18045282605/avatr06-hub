# 日间皮收尾 · 实测与验收记录

- 分支：`feat/day-skin-close`（从 `next@62afddb` 切出，PR base = `next`）
- 规格/基线 commit：`62afddb6fc3947867bd14888e8d0ce90c76f994b`
- 日期：2026-12-19
- 范围：只核对日间线；未改 `main`、未动冻结值、未改门禁判据。

## 1. 日间 B 版现状核对（门槛 vs 实测）

先说结论：**`next@62afddb` 上没有独立的「日间 B 版」实现**；`fs-info-layer.md` §11.6 的 D-22 裁决钉住的是 **A 版大气弥散**（`render/surge/day-bg-A.png`，注明"不得重开"）。按任务给的四项 B 版门槛，在 `next` 的日间形态路径 `surge-info.html?skin=day` 实测（样本 `info_T1-cruise.png`，t=13s）：

| 指标 | 任务门槛 | next 实测 | 判定 |
| --- | --- | --- | --- |
| 主文字对比度（模式标「舒适」36/500） | ≥ 12.99:1 | **13.69:1** | PASS |
| 次级对比度（`COMFORT` 16/500） | ≥ 8.90:1 | **12.36:1**（中位 / 核心 30% 同值；D-22 A 版静帧口径 10.19:1） | PASS |
| 发丝线暗度差 `(L171+L173)/2 − L172` | ≥ 202.3 | **p05 207.55 / 中位 221.09 / max 223.62**（干净段口径；极少数列被前景压线，全幅 min 121.06，非发丝线本体） | PASS |
| 带外越界（`y<48` / `y≥236`，luma>10） | 0 | **0 / 387,072 px**（max RGB 0） | PASS |

- 结论：**四项全部达到或超过门槛，已实现，不重复改渲染代码。**
- 9 形态（`?skin=day`，t=13s）同口径核对：9 张带外 luma>10 均为 0；非 CHG 形态发丝线 p05 均为 207.55；全帧主墨核心 30% 对比度 12.40–13.80:1。`CHG` 为既有充电阻断形态（z0 底板 ×0.35、z1–z6 ink 0），不做文字对比度判定，带外仍为 0。
- 备注：上表为渲染路径实测；D-22 A 版静帧原值见 `docs/qa/day-bg-v2.md`（主 13.69 / 次 10.19 / 发丝线 min 207.55 / 带外 0）。

## 2. 「日间导航微标 3.226」定位与结论

- **是哪项指标**：**WCAG 相对亮度对比度**（不是字号，不是位置）。
- **对象**：D-32 日间 B「放开」底图 `日_放开_4032x284.png`（sha256 `aec8094b…`）的**导航微标「前方 · 右转」**，对象框 `[1758,86,1877,101]`。
- **改前实测**：实心墨 `rgb(120,131,145)` 对背景 `rgb(233,235,239)`（(1836,99)）→ **CR = 3.226:1**，低于回执 v0.4.0 次级门槛 `4.5`（也低于 hub §11.2 日间次级目标 7:1）；同对象其余点 3.456 / 2.674。
- **判定**：**accepted 存量，标「未修」**。证据：
  - `docs/handoff/20261218-v040-acceptance.md` §3「日间存量缺陷（登记，不计本轮 FAIL）」：对象导航微标 `[1758,86,1877,101]`，实心 CR 3.226，低于次级阈值 4.5；底图同点同为 3.226，本轮降幅 0，属存量而非本轮引入；最小改法墨色 `(90,102,117)` 可提升至 4.9；处理：仅登记，不计入本轮 FAIL。
  - 回执 v0.4.0 §6.2 附表 / §6.4：日 次-导航微标 实心点最低 `3.23 < 4.5`，按「B 底既有不足」申报，本轮最大降幅 0.000，不计 FAIL。
  - 本轮复算：`deliverables/day-skin-close/tools/measure_day_skin.py` → `metrics.json.legacy_3_226`，CR 复算 3.226；证据图 `evidence/day-open-4032x284.png`、`evidence/day-nav-micro-label-before-4x.png`。
- 本轮**未修**该底图/该元素，**未改判据、未放宽阈值**。最小改法（墨色 `(90,102,117)` → 4.9）仅记录，待创始人另行拍板。

## 3. 日间全套样张（改前 / 改后同帧）

- 位置：`deliverables/day-skin-close/before/` 与 `deliverables/day-skin-close/after/`，各 15 张 4032×284 PNG。
- 信息层 9 形态（`surge-info.html?skin=day&form=<form>&t=13`）：`T0`、`T1-nav`、`T1-cruise`、`T2`、`T3`、`R`、`CHG`、`voice`、`IMM`。
- 影片 6 帧（`surge-film.html?skin=day`）：`t=8 / 13 / 17 / 27.5 / 30.3 / 31.9`。
- **改前 / 改后逐字节一致**（15/15，sha256 见 `metrics.json.manifest`）：本轮未改 `render/` 代码，改前 `next@62afddb` 与改后 `feat/day-skin-close` 用同一渲染代码两次独立渲染，两次输出 `diff -rq` 无差异且与 before/after 完全一致。
- 说明：`surge-film.html?skin=day` 按现行 `fs-surge-film.md` 是既有「日间提亮皮」（负极性，底色抬亮），与信息层正极性 A 版底不是同一张皮；本轮只出样张、不改该路径。影片 6 帧带外 luma>10 均为 0。

## 4. 逐项验证

| 项 | 命令 | 结果 |
| --- | --- | --- |
| 红线/视觉门禁 | `node scripts/check-redlines.mjs` | **11 PASS / 0 FAIL** |
| 视觉子门禁 | `node scripts/check-visual-gates.mjs` | **5 PASS / 0 FAIL** |
| 构建一致 | `node scripts/build.mjs` | **除时间戳外无差异**：仅 `data/{entries,files,index,manifest}.json` 与 `llms.txt` 各 1 行 `generated_at`/生成时间变化；验证后已 `git checkout -- data llms.txt` 还原，PR 不含时间戳改动 |

## 5. 本轮改了哪些文件

- 仅新增交付物与批次单：
  - `deliverables/day-skin-close/**`
  - `docs/changes/20261219-day-skin-01.md`
- **未改**：`render/**`、`content/entries/**`、`data/**`、`llms.txt`、`scripts/**`、`main` 分支；冻结值未动；门禁判据/阈值未动。
- 未验：真车日间观感/背光/色温、影片日间提亮皮动态全段；3.226 存量按「未修」保留。

## 6. 复算

```bash
# 渲染（与本次交付同口径）
EDGE_PATH=/opt/google/chrome/chrome node render/capture-film.mjs --page surge-info.html --query "?skin=day" --out <dir> ...
# 交付物量测（读 before/after 与 evidence）
python3 deliverables/day-skin-close/tools/measure_day_skin.py
# 输出：deliverables/day-skin-close/metrics.json
```
