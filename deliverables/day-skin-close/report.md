# 日间皮收尾 + v0.4.0 反馈 · 实测与验收记录（PR #17 复核修订）

- 分支：`feat/day-skin-close`（从 `next@62afddb` 切出，PR base = `next`，不合并）
- 规格/基线 commit：`62afddb6fc3947867bd14888e8d0ce90c76f994b`
- 日期：2026-12-19
- 范围：日间线收尾（B 版核对、3.226、全套样张、门禁）＋ v0.4.0 总览反馈（日环沿用夜环形态保留；语音条放大/对齐已回退；`drawDayAtmosphere` 已撤除；旧车道元素从生产移除；红绿灯红/黄标「未接」）。

## 0. PR #17 复核修订（相对首版）

| 项 | 首版 | 复核后 |
| --- | --- | --- |
| 语音波形条 | v0.4.0 图中放大/对齐 + render-v3 `VOICE_GEO`/`drawVoiceWave` | **回退**：撤掉 `VOICE_GEO`/`drawVoiceWave`/`VOICE_STATE`，v0.4.0 语音条恢复旧尺寸/旧位置 |
| 日间层次 | `main.js` 新增 `drawDayAtmosphere()`，信息层改后 13.92/11.68/204.53/0 | **撤除** `drawDayAtmosphere()`；看不出区别就不留代码；信息层改后 = 改前（13.69/12.36/207.55/0） |
| 日环 | 复用夜环形态 + 日皮色值 | **保留**（已通过）：bbox `[759,51,802,117]` = 夜环 |
| 红绿灯红/黄 | 未单列 | 代码红/黄绘制分支已有，但**数据源未接** → 标「未接」，不编造红/黄样张 |
| 旧车道元素 | 生产 T1-cruise/T2/T3/R 仍绘旧车道示意 | 核对为**生产 `main.js` 残留**（非 render-v3），信息层（`surge-info.html` 九形态）已停绘并重出；影片 `surge-film.html` 保留（B5 门禁依赖其 stage 亮墨，删全局会破 5/0） |

## 1. 日间 B 版现状核对（门槛 vs 实测）

结论：**`next@62afddb` 上没有独立的「日间 B 版」实现**；`fs-info-layer.md` §11.6 的 D-22 裁决钉住的是 **A 版大气弥散**（`render/surge/day-bg-A.png`，注明"不得重开"）。按任务给的四项 B 版门槛，在 `next` 的日间形态路径 `surge-info.html?skin=day` 实测（样本 `info_T1-cruise.png`，t=13s）：

| 指标 | 任务门槛 | next@62afddb 实测 | 本分支（复核后） | 判定 |
| --- | --- | --- | --- | --- |
| 主文字对比度（模式标「舒适」36/500） | ≥ 12.99:1 | **13.69:1** | **13.69:1** | PASS |
| 次级对比度（`COMFORT` 16/500） | ≥ 8.90:1 | **12.36:1** | **12.36:1** | PASS |
| 发丝线暗度差 `(L171+L173)/2 − L172` | ≥ 202.3 | **p05 207.55 / 中位 221.09** | **p05 207.55 / 中位 221.09** | PASS |
| 带外越界（`y<48` / `y≥236`，luma>10） | 0 | **0 / 387,072 px**（max RGB 0） | **0 / 387,072 px**（max RGB 0） | PASS |

- 改前四项已全部达到门槛，**未重复改 B 版/底图**；首版新增的 `drawDayAtmosphere()` 因复核认为看不出区别已撤除，所以改后 = 改前，四项仍全部 ≥ 门槛（`metrics.json.day_b_check.after_pass = true`）。
- 9 形态 `?skin=day`（t=13s）：改前/改后带外 luma>10 均为 0；非 CHG 发丝线 p05 均 207.55（≥202.3）；CHG 为既有限电阻断形态，不做文字对比度判定。

## 2. 「日间导航微标 3.226」定位与结论

- **指标**：**WCAG 相对亮度对比度**（不是字号，不是位置）。
- **对象**：D-32 日间 B「放开」底图 `日_放开_4032x284.png`（sha256 `aec8094b…`）的**导航微标「静态占位 · MAP」**，对象框 `[1758,86,1877,101]`。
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
- 改前/改后关系（复核后）：
  - 信息层 **4 张不同**：`T1-cruise`、`T2`、`T3`、`R`，差异仅为旧车道示意从生产移除；
  - 信息层 **5 张逐字节一致**：`T0`、`T1-nav`、`CHG`、`voice`、`IMM`（`drawDayAtmosphere` 撤除后无差异）；
  - 影片 6 帧**逐字节一致**（本轮未改影片日间提亮皮）。完整 sha256 见 `metrics.json.manifest`。
- `surge-film.html?skin=day` 按现行 `fs-surge-film.md` 是既有「日间提亮皮」（负极性），与信息层正极性 A 版不是同一张皮；本轮只出样张未改。

## 4. v0.4.0 反馈（夜/日 × 守定稿/语音，改前改后同帧）

目录：`deliverables/day-skin-close/v040/{before,after}/`（各 6 张）：`night_fixed`、`day_fixed`、`night_voice_listen`、`day_voice_listen`、`night_voice_speak`、`day_voice_speak`；另有 `render-v3/{before,after}/` 生产代码层同口径对照帧。量测见 `v040/metrics.json` 与 `render-v3/metrics.json`。

### 4.1 语音波形条（已回退到改前）

- 复核结论：撤掉放大/对齐那套 `VOICE_GEO`，恢复旧尺寸与位置；`render-v3.html` 已删除 `VOICE_GEO`、`drawVoiceWave()`、`VOICE_STATE` 及调用。
- v0.4.0 语音帧恢复改前几何（`v040/geometry.json` 中 `reverted: true`，`after = before`）：

| 帧 | bbox（改前 = 改后） | 宽×高 | 中心 |
| --- | --- | --- | --- |
| 日·聆听 | [2382,171,2604,173] | 223×3 | (2493.0, 172.0) |
| 夜·聆听 | [2381,169,2605,175] | 225×7 | (2493.0, 172.0) |
| 日·播报 | [2382,168,2604,177] | 223×10 | (2493.0, 172.5) |
| 夜·播报 | [2382,167,2604,182] | 223×16 | (2493.0, 174.5) |

- 夜帧 `after` 与 `before` 逐字节一致；日帧只保留既有日间层次/日环修订，不改波形本体。

### 4.2 日间层次

- **信息层 `drawDayAtmosphere()` 已撤除**（`render/surge/info/main.js`）；看不出区别就不在看不见的地方加代码。改后信息层与改前一致（除旧车道移除），B 门槛维持 13.69 / 12.36 / 207.55 / 0。
- v0.4.0 日帧背景层次保留（`render-v3.html` `drawDayLayers()` / 交付图 `apply_day_layers`）：
  - `day_fixed` std **6.74 → 8.88**、p05–p95 跨度 **3.00 → 22.27**；`day_voice_listen` std **6.83 → 8.95**、跨度 **4.00 → 22.42**；`day_voice_speak` std **6.92 → 9.01**、跨度 **4.00 → 22.42**。
  - 对比度（回执口径测点，`v040/metrics.json`）：主文字最低 CR **10.92 → 10.92**、次级最低 **6.73 → 6.72**（`no_regression: true`；v0.4.0 门槛 主≥7.0 / 次≥4.5 仍过）。
  - render-v3 日背景纯色区（4 个无 UI 区域）p05–p95 **233.9–233.9（跨度 0）→ 218.3–236.7（跨度 18.4）**；文字对比无回归（mode 13.33、time 15.68、nav 15.68→16.26、weather 11.23、climate 15.68→15.39、date 11.23）。

### 4.3 白天红绿灯沿用夜间形态（保留，已通过）

- 日环**复用夜环 ringSnap 像素几何**（同一环/缺口/描边/环宽/数字/标签），仅按日皮换色：亮墨 `#0A6F5C`、暗轨 `#5B6F85`，去夜辉光。
- 几何对照：夜环 bbox **`[759,51,802,117]`**；日环改前 `[759,51,802,118]`（粗环/实心感）→ 改后 **`[759,51,802,117]`** 与夜环完全一致。
- 生产代码同口径：`render-v3.html` 的 `drawDayRing()` 从 `RING_BOX=[984,42,56,82]` 取夜环快照按 alpha 分亮墨/暗轨重着色后原坐标落位；render-v3 日环墨像素改前 **1086 px** → 改后 **713 px**（夜环 767 px，同形同宽，差异来自日/夜阈值与无辉光）。
- 证据图：`v040/evidence/day_ring_{before,after}_3x.png`。

### 4.4 红绿灯红/黄状态结论：**未接**

- **代码现状（渲染分支已有）**：
  - hub `render/surge/info/signal.js` L11–15：`LIGHT_COLORS` 含 `green / red / amber`（红 `rgb(224,106,94)`、黄 `rgb(232,180,90)`）；`lightOf()` 支持三者。
  - hub `render/surge/info/ring.js` L42：按 `cycle === 'red' / 'amber'` 取色；`config.js` L197–198 日皮 `amber: #8A5A00`、`red: #A32626`；`sprites.js` L82–83 有「红灯 / 黄灯」标签。
  - surge `overlay-proto` `OverlayRenderer.java` L666–697：红/黄/绿取色、黄灯不出数字、标签「红灯/黄灯/绿灯」。
- **数据源（未接）**：
  - hub 信息层输入为 `InfoSignalV1.light`；`render/surge/info/main.js` 演示数据 `baseSignal()` 只写死 `light: { color: 'green', remainSec: 6, totalSec: 9 }`（L45），仅 `light-unknown` / `light-no-countdown` 两个缺数用例（L95–96），无红/黄数据。
  - 实车通道：surge `docs/changes/20261218-overlay-ui.md` L61/L91 明确「**红绿灯：无独立实车通道；SIM `light=green/red/yellow` + `light_sec`，占位/模拟；实车灯色/倒计时信号未接**」；`OverlayInput.java` 仅从 SIM 广播解析 `light`（L403–415）。
  - 契约 `content/entries/hmi/hmi-nav-signal-contract.md` §4 要求地图 App 推 `light.color R/Y/G/YB`（码表 `1–4`），但当前无生产端接入；hub `signal.js` 现有键为 `green/red/amber`，未接 `R/Y/G/YB` 归一化。
- **判定：红/黄 = 「未接」**。有渲染分支但无真实数据源，按要求**不编造**红/黄样张/演示数据，本轮不补假数据。
- 附注（未触发、待后续）：HEAD `ring.js` L79 对 `amber` 未做 D-21「黄灯不显示数字」保护（未合入的 `fix/d18-align` 分支已有该保护）；因红/黄数据未接，本轮未触及。

### 4.5 旧车道元素核对：**生产 `main.js` 残留，已删**

- 核对结果：contact sheet 中 T1-cruise 的旧车道示意来自**生产 `render/surge/info/main.js`**（`surge-info.html` 生产信息层，`signal.js` 车道可见性 + `main.js` 调用 `INFO.lane.drawLane`），**不是** `render-v3.html` 测试页残留（render-v3 内查无车道绘制代码）。
- 处理（仅信息层生产输出停绘，不破门禁）：
  - `render/surge/info/main.js`：`drawInfoContent()` 读取 `opts.hideLane`；为真时 `laneA=0` 且不调用 `INFO.lane.drawLane(...)`；`renderInfoFrame()` 与 `renderScene()`（`surge-info.html` 信息层路径）默认传 `hideLane: true`，遮挡盒计算同步把 lane 归零。
  - 影片路径 `render/surge/main.js` 直接调用 `INFO.drawInfoContent()` 且不传 `hideLane`，保持既有车道画面；实测若全局删车道，`check-visual-gates` 第 5 项 B5「其余 UI 文字/舞台」会因无 UI 亮墨变 unresolved → 5 PASS 变 4 PASS/1 FAIL，故不改影片、不改门禁判据。**创始人 2026-12-19 已定：影片车道保留，不删；不再为车道出样张、不改 B5。**
  - `signal.js` 车道可见性公式保持不变（未改）。
- 重出结果：`T1-cruise`、`T2`、`T3`、`R` 4 张日间样张由生产页重新渲染，旧车道区域已清空；其余 5 形态与改前逐字节一致。contact sheet 已换用更新后的生产图（信息层 T1-cruise 无旧车道）。

## 5. 逐项验证（最终代码）

| 项 | 命令 | 结果 |
| --- | --- | --- |
| 红线门禁 | `node scripts/check-redlines.mjs` | **11 PASS / 0 FAIL** |
| 视觉子门禁 | `node scripts/check-visual-gates.mjs` | **5 PASS / 0 FAIL** |
| 构建一致 | `node scripts/build.mjs` | **除时间戳外无差异**：仅 `data/{entries,files,index,manifest}.json` 与 `llms.txt` 各 1 行 `generated_at`/生成时间变化（5 files, 5 insertions, 5 deletions）；验证后 `git checkout -- data llms.txt` 还原，PR 不含时间戳改动 |
| 日间 B 门槛（改后） | `python3 deliverables/day-skin-close/tools/measure_day_skin.py` | 主 13.69 / 次 12.36 / 发丝线 p05 207.55 / 带外 0 → PASS |
| v0.4.0 量测 | `python3 deliverables/day-skin-close/tools/measure_v040.py` | 语音回退（after=before）、日环 bbox = 夜环、日帧层次 std 上升、主/次对比无回归 |

## 6. 改动文件

- 代码：
  - `render/surge/info/main.js`：撤除 `drawDayAtmosphere()`；`drawInfoContent()` 增加 `opts.hideLane` 开关（信息层 `surge-info.html` 默认停绘旧车道；影片路径不传、保持原画面）；`renderInfoFrame()` / `renderScene()` 传 `hideLane: true` 并同步遮挡盒 lane 归零。
  - `deliverables/d32-v16-ab/render-v3.html`：移除 `VOICE_GEO` / `drawVoiceWave()` / `VOICE_STATE`；保留 `drawDayLayers()` / `drawDayRing()`。
  - `render/surge/info/signal.js`：**未改**（最终无 diff）。
- 交付物：`deliverables/day-skin-close/**`（更新 after 信息层 4 张、v040 before/after 图与 geometry/metrics、render-v3 after 6 张、tools、report、metrics；`day-skin-close-contact-sheet/contact-sheet.png` 同步更新）。
- 批次单：`docs/changes/20261219-day-skin-close.md`。
- **未改**：`content/entries/**`、`data/**`、`llms.txt`、`scripts/**`、`main` 分支；冻结值未动；门禁判据/阈值未动；3.226 底图未改；未编造红/黄数据。
- 未验：真车日间观感/背光/色温、v0.4.0 日皮在实车反光下的层次表现、影片日间提亮皮动态全段、红/黄实车数据（未接）；3.226 存量按「未修」保留。

## 7. 复算

```bash
# 交付物量测（读 before/after 与 evidence）
python3 deliverables/day-skin-close/tools/measure_day_skin.py
# v0.4.0 修订 + 量测
python3 deliverables/day-skin-close/tools/apply_v040_fixes.py
python3 deliverables/day-skin-close/tools/measure_v040.py
# 输出：deliverables/day-skin-close/metrics.json、v040/metrics.json、render-v3/metrics.json
```
