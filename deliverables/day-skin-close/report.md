# 日间皮收尾 + v0.4.0 三条反馈 · 实测与验收记录

- 分支：`feat/day-skin-close`（从 `next@62afddb` 切出，PR base = `next`，不合并）
- 规格/基线 commit：`62afddb6fc3947867bd14888e8d0ce90c76f994b`
- 日期：2026-12-19
- 范围：日间线收尾（核对、3.226、全套样张、门禁）＋ v0.4.0 总览三条反馈（语音波形条放大/对齐、日间皮层次、日环沿用夜环形态）。

## 1. 日间 B 版现状核对（门槛 vs 实测）

结论：**`next@62afddb` 上没有独立的「日间 B 版」实现**；`fs-info-layer.md` §11.6 的 D-22 裁决钉住的是 **A 版大气弥散**（`render/surge/day-bg-A.png`，注明"不得重开"）。按任务给的四项 B 版门槛，在 `next` 的日间形态路径 `surge-info.html?skin=day` 实测（样本 `info_T1-cruise.png`，t=13s）：

| 指标 | 任务门槛 | 改前（next@62afddb） | 改后（本分支） | 判定 |
| --- | --- | --- | --- | --- |
| 主文字对比度（模式标「舒适」36/500） | ≥ 12.99:1 | **13.69:1** | **13.92:1** | PASS |
| 次级对比度（`COMFORT` 16/500） | ≥ 8.90:1 | **12.36:1** | **11.68:1** | PASS |
| 发丝线暗度差 `(L171+L173)/2 − L172` | ≥ 202.3 | **p05 207.55 / 中位 221.09** | **p05 204.53 / 中位 218.43** | PASS |
| 带外越界（`y<48` / `y≥236`，luma>10） | 0 | **0 / 387,072 px**（max RGB 0） | **0 / 387,072 px**（max RGB 0） | PASS |

- 改前四项已全部达到门槛，**未重复改 B 版/底图**；改后仅按新反馈叠加日间皮层，四项仍全部 ≥ 门槛（`metrics.json.day_b_check.after_pass = true`）。
- 9 形态 `?skin=day`（t=13s）：改前/改后带外 luma>10 均为 0；非 CHG 发丝线 p05 改前 207.55 → 改后 204.53（仍 ≥ 202.3）；CHG 为既有限电阻断形态，不做文字对比度判定。
- 日间皮层细节见 §6.2（背景 std 10.86 → 13.82，层次可见）。

## 2. 「日间导航微标 3.226」定位与结论

- **指标**：**WCAG 相对亮度对比度**（不是字号，不是位置）。
- **对象**：D-32 日间 B「放开」底图 `日_放开_4032x284.png`（sha256 `aec8094b…`）的**导航微标「前方 · 右转」**，对象框 `[1758,86,1877,101]`。
- **改前实测**（本题复算，脚本 `tools/measure_day_skin.py` → `metrics.json.legacy_3_226`）：实心墨 `rgb(120,131,145)` 对背景 `rgb(233,235,239)` → **CR = 3.226:1**，低于回执 v0.4.0 次级门槛 `4.5`（也低于 hub §11.2 日间次级目标 7:1）；同对象其余点 3.456 / 2.674。
- **判定：accepted 存量，标「未修」**，不改判据、不放宽阈值、不改该底图。证据：
  - 回执 v0.4.0 §6.2 附表/§6.4（已入库副本 `evidence/receipt-v0.4.0.md`）：日 次-导航微标 实心点最低 `3.23 < 4.5`，按「B 底既有不足」申报，本轮降幅 0.000，不计 FAIL。
  - `docs/handoff/20261218-v040-acceptance.md` §3（位于 `docs/handoff-reconcile-20261218` 分支，未合入 next）：标题即「日间存量缺陷（登记，不计本轮 FAIL）」，对象导航微标 `[1758,86,1877,101]`、实心 CR 3.226、底图同点同为 3.226、降幅 0；最小改法墨色 `(90,102,117)` → 4.9；处理：仅登记。
  - 团队知识库已定：日间存量缺陷（导航微标 3.226）。
- 最小改法（墨色 `(90,102,117)` → 4.9）本轮**不实施**，仅记录待创始人另行拍板。

## 3. 日间全套样张（信息层 9 形态 + 影片 6 帧，改前/改后同帧）

- 目录：`deliverables/day-skin-close/{before,after}/`，各 15 张 4032×284 PNG。
  - 信息层 9 形态（`surge-info.html?skin=day&form=<form>&t=13`）：`T0`、`T1-nav`、`T1-cruise`、`T2`、`T3`、`R`、`CHG`、`voice`、`IMM`。
  - 影片 6 帧（`surge-film.html?skin=day`）：`t=8 / 13 / 17 / 27.5 / 30.3 / 31.9`。
- 改前/改后关系：信息层 9 形态改前改后**不同**（新增日间皮层）；影片 6 帧**逐字节一致**（本轮未改影片日间提亮皮）。完整 sha256 见 `metrics.json.manifest`。
- `surge-film.html?skin=day` 按现行 `fs-surge-film.md` 是既有「日间提亮皮」（负极性），与信息层正极性 A 版不是同一张皮；本轮只出样张未改。

## 4. v0.4.0 总览三条反馈（夜/日 × 守定稿/语音，改前改后同帧）

目录：`deliverables/day-skin-close/v040/{before,after}/`（各 6 张）：`night_fixed`、`day_fixed`、`night_voice_listen`、`day_voice_listen`、`night_voice_speak`、`day_voice_speak`；另有 `render-v3/{before,after}/` 生产代码层同口径对照帧。量测见 `v040/metrics.json` 与 `render-v3/metrics.json`。

### 4.1 语音波形条放大 + 与车速条垂直中心对齐

- 口径：竖直中心线对齐发丝/车速条中心 **y=172.5**，水平中心保持 **x=2493** 不变；仅放大波形本体，不改时间轴/事件包络。
- 具体尺寸/坐标（`v040/geometry.json`）：

| 帧 | 改前 bbox | 改前 宽×高 | 改前中心 | 改后 bbox | 改后 宽×高 | 改后中心 |
| --- | --- | --- | --- | --- | --- | --- |
| 日·聆听 | [2382,171,2604,173] | 223×3 | (2493.0, 172.0) | [2326,170,2660,175] | **335×6** | (2493.0, **172.5**) |
| 夜·聆听 | [2381,169,2605,175] | 225×7 | (2493.0, 172.0) | [2324,166,2662,179] | **339×14** | (2493.0, **172.5**) |
| 日·播报 | [2382,168,2604,177] | 223×10 | (2493.0, 172.5) | [2326,164,2660,181] | **335×18** | (2493.0, **172.5**) |
| 夜·播报 | [2382,167,2604,182] | 223×16 | (2493.0, 174.5) | [2326,158,2660,187] | **335×30** | (2493.0, **172.5**) |

- 放大倍率：水平 ×1.5、垂直 ×2.0（播报 ×1.8）；改后中心线与 y=172.5 偏差 0；水平中心 x=2493。
- 生产代码同口径：`deliverables/d32-v16-ab/render-v3.html` 新增 `VOICE_GEO = {cx:2493, coreW:300, fadeW:29, yc:172.5}` + `drawVoiceWave()`，支持 `?voice=listen|think|speak|fail`，默认关闭不影响守定稿帧。
- 证据图：`v040/evidence/day_voice_speak_{before,after}_x.png`。

### 4.2 白天变化 / 日间皮层次（不破坏对比度门禁）

- `v0.4.0` 日帧新增低饱和多层：天光冷灰 / 地平暖灰 / 地面冷层 / 斜向薄雾 / 侧缘压暗（只作用亮背景，文字墨迹与环形/语音层不变）。
  - 背景（x>1042 亮底）改前 → 改后：`day_fixed` std **6.74 → 8.88**、p05–p95 跨度 **3.00 → 22.27**；`day_voice_listen` std **6.83 → 9.26**、跨度 **4.00 → 22.42**；`day_voice_speak` std **6.92 → 9.23**、跨度 **4.00 → 22.42**。
  - 对比度（回执口径测点，`v040/metrics.json`）：主文字最低 CR **10.92 → 10.92**、次级最低 **6.73 → 6.72**（无回归；v0.4.0 底图门槛 主≥7.0 / 次≥4.5 仍过）。
  - hub 日间 B 门槛（信息层 T1-cruise）：改后 **主 13.92 ≥12.99、次 11.68 ≥8.90、发丝线 p05 204.53 ≥202.3、带外 0**，全部 PASS；探针纯背景中位 223.72（195–235）、max channel 239（≤240）、S max 11.63%（≤12%）。
- 生产代码同口径：`render/surge/info/main.js` 新增 `drawDayAtmosphere()`（A 版底板之上叠加，不改底板/墨色）；`deliverables/d32-v16-ab/render-v3.html` 新增 `drawDayLayers()` 替换日底纯色 #E8EAEE：
  - render-v3 日背景纯色区（4 个无 UI 区域）改前 p05–p95 **233.9–233.9（跨度 0）** → 改后 **218.3–236.7（跨度 18.4）**；文字对比无回归（mode 13.33、time 15.68、nav 15.68→16.26、weather 11.23、climate 15.68→15.39、date 11.23）。

### 4.3 白天红绿灯沿用夜间形态（只调日皮色值/亮度）

- 日环改为**复用夜环 ringSnap 像素几何**（同一环/缺口/描边/环宽/数字/标签），仅按日皮换色：亮墨 `#0A6F5C`、暗轨 `#5B6F85`，去夜辉光。
- 几何对照：夜环 bbox **`[759,51,802,117]`**；日环改前 `[759,51,802,118]`（粗环/实心感）→ 改后 **`[759,51,802,117]`** 与夜环完全一致。
- 生产代码同口径：`render-v3.html` 的 `drawDayRing()` 不再另画 arc/cap，改为从 `RING_BOX=[984,42,56,82]` 取夜环快照按 alpha 分亮墨/暗轨重着色后原坐标落位；render-v3 日环墨像素改前 **1086 px**（粗环）→ 改后 **713 px**（夜环 767 px，同形同宽，差异来自日/夜阈值与无辉光）。
- 证据图：`v040/evidence/day_ring_{before,after}_3x.png`。

## 5. 逐项验证

| 项 | 命令 | 结果 |
| --- | --- | --- |
| 红线门禁 | `node scripts/check-redlines.mjs` | **11 PASS / 0 FAIL** |
| 视觉子门禁 | `node scripts/check-visual-gates.mjs` | **5 PASS / 0 FAIL** |
| 构建一致 | `node scripts/build.mjs` | **除时间戳外无差异**：仅 `data/{entries,files,index,manifest}.json` 与 `llms.txt` 各 1 行 `generated_at`/生成时间变化（5 files, 5 insertions, 5 deletions）；验证后 `git checkout -- data llms.txt` 还原，PR 不含时间戳改动 |
| 日间 B 门槛（改后） | `python3 deliverables/day-skin-close/tools/measure_day_skin.py` | 主 13.92 / 次 11.68 / 发丝线 p05 204.53 / 带外 0 → PASS |
| v0.4.0 三条量测 | `python3 deliverables/day-skin-close/tools/measure_v040.py` | 语音几何中心 y=172.5、日层次 std 上升、日环 bbox = 夜环、主/次对比无回归 |

## 6. 本轮改了哪些文件

- 代码：`render/surge/info/main.js`（日间皮层 `drawDayAtmosphere`，仅 day 路径）、`deliverables/d32-v16-ab/render-v3.html`（`drawDayLayers` / `drawDayRing` 复用夜环 / `drawVoiceWave` + `VOICE_GEO`）。
- 交付物：`deliverables/day-skin-close/**`（before/after 全套样张、v040 before/after、render-v3 before/after、evidence、tools、metrics、report）。
- 批次单：`docs/changes/20261219-day-skin-close.md`。
- **未改**：`content/entries/**`、`data/**`、`llms.txt`、`scripts/**`、`main` 分支；冻结值未动；门禁判据/阈值未动；3.226 底图未改。
- 未验：真车日间观感/背光/色温、v0.4.0 日皮在实车反光下的层次表现、影片日间提亮皮动态全段；3.226 存量按「未修」保留。

## 7. 复算

```bash
# 交付物量测（读 before/after 与 evidence）
python3 deliverables/day-skin-close/tools/measure_day_skin.py
# v0.4.0 三条反馈修订 + 量测
python3 deliverables/day-skin-close/tools/apply_v040_fixes.py
python3 deliverables/day-skin-close/tools/measure_v040.py
# 输出：deliverables/day-skin-close/metrics.json、v040/metrics.json、render-v3/metrics.json
```
