# 批次单 · 20261219 · 日间皮收尾（feat/day-skin-close · PR #17 复核修订）

- 批次单日：2026-12-19
- 输入 spec commit：`62afddb6fc3947867bd14888e8d0ce90c76f994b`（`next`）
- 分支：`feat/day-skin-close`（PR #17，base = `next`，不合并）
- 冻结值核对：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗 x≤300、y60–200 均未动；未改 `main`、`content/entries/**`、`data/**`、`llms.txt`、`scripts/**`、门禁判据/阈值。
- 规则：未修改规格；本批次为渲染/视觉交付，不触发 `data/` 与 `llms.txt` 内容变化。

## 改动什么·为什么

1. **日间 B 版现状核对**：`next@62afddb` 上为 D-22 钉住的 A 版大气弥散（非独立 B 版）；按门槛实测 主 13.69 / 次 12.36 / 发丝线 p05 207.55 / 带外 0，已达标 → **不重复改**。
2. **日间导航微标 3.226**：定位为 WCAG 对比度（非字号/位置），对象 `[1758,86,1877,101]`（「静态占位 · MAP」），实心墨 `rgb(120,131,145)` vs 底 `rgb(233,235,239)` = 3.226:1；属 accepted 存量（回执 v0.4.0 §6.2/§6.4 + `docs/handoff/20261218-v040-acceptance.md` §3）→ **标「未修」**，不改判据/阈值/底图。
3. **PR #17 复核修订**：
   - **语音波形条回退**：撤掉 `VOICE_GEO` / `drawVoiceWave()` / `VOICE_STATE`（`render-v3.html`）；v0.4.0 语音帧恢复改前尺寸/位置（日聆听 223×3、夜聆听 225×7、日播报 223×10、夜播报 223×16；`v040/geometry.json` `reverted: true`，`after = before`）。
   - **日间层次 `drawDayAtmosphere` 撤除**：`render/surge/info/main.js` 删除该函数及调用；信息层改后 = 改前，B 门槛 13.69 / 12.36 / 207.55 / 0 全过；v0.4.0 日帧 `drawDayLayers()` 层次保留（std 6.74→8.88，主/次对比无回归）。
   - **日环保留（已通过）**：复用夜环形态，仅换日皮色 `#0A6F5C` / 暗轨 `#5B6F85`、去辉光；日环 bbox `[759,51,802,117]` = 夜环。
   - **红绿灯红/黄 = 未接**：渲染分支已有（hub `signal.js` `green/red/amber`、`ring.js`、`sprites.js`、`config.js`；surge `OverlayRenderer.java`），但真实数据源未接——hub 演示 `baseSignal()` 只写死 `light: green`；surge 无独立实车通道、仅 SIM 广播（`docs/changes/20261218-overlay-ui.md` L61/L91）；契约 `hmi-nav-signal-contract.md` §4 的 `R/Y/G/YB` 无生产端接入。**不编造红/黄样张/数据**。
   - **旧车道元素核对与移除**：来源为**生产 `render/surge/info/main.js`**（非 `render-v3.html` 残留）；`drawInfoContent()` 增加 `opts.hideLane` 开关，信息层 `renderInfoFrame()` / `renderScene()` 默认 `hideLane: true` 并同步遮挡盒 lane 归零 → `T1-cruise`、`T2`、`T3`、`R` 4 张日间样张重出且旧车道已清空，其余 5 形态与改前逐字节一致。影片 `surge-film.html` 路径不传 `hideLane`、保留既有画面（全局删车道会使 `check-visual-gates` 第 5 项 B5 的 stage UI 亮墨 unresolved → 5/0 变 4/1，故不破门禁）。

## 产出（路径 / 大小 / sha256）

| 产物 | 大小 bytes | sha256 |
| --- | --- | --- |
| `render/surge/info/main.js` | — | `1b068c250e3ca626d7204bc2ba2dcee12d0067a54d206ad0e73fe84a54ed1ca3` |
| `deliverables/d32-v16-ab/render-v3.html` | — | `98e9851d69cda86af5e84af115fd780e840c671bcb1f34d915622ab977ef7b14` |
| `deliverables/day-skin-close/report.md` | — | `fcb05d9add2c6111993127c8374013ae12eb02d81d18986a2b8767653baf3714` |
| `deliverables/day-skin-close/metrics.json` | — | `179ab78ee876e020027b99817dfc2de1ba76a6ae4cb5eca17a211acf8ff6b9c8` |
| `deliverables/day-skin-close/v040/metrics.json` | — | `a013b232dcf113e313d3f7b82fd964e5be54a711ecbd57dcd9e2c4c1fd67e612` |
| `deliverables/day-skin-close/v040/geometry.json` | — | `7783c476b35bf6d07153fd148dfebb130368d6b22d07f313dec029bfa4c74624` |
| `deliverables/day-skin-close/render-v3/metrics.json` | — | `1f69769b3625dc17d406506d3bc7fe20e44a8740f6679716bef78848583e555e` |
| `deliverables/day-skin-close/evidence/day-open-4032x284.png` | 610,054 | `aec8094b66b78a3a6024bc3853278c7f399fcd9181cf2a60f11d538ec91f197a` |
| `day-skin-close-contact-sheet/contact-sheet.png` | 1,491,869 | `018b682372368654b6361e0e7363470442fc8633d27de04b24a369f2bca05d92` |
| `deliverables/day-skin-close/{before,after}/` 15+15 张（信息 9 + 影片 6） | 见 `metrics.json.manifest` | 逐文件 sha256 见 `metrics.json.manifest` |
| `deliverables/day-skin-close/v040/{before,after}/` 6+6 张（夜/日 × 守定稿/聆听/播报） | — | 逐文件落盘；几何见 `v040/geometry.json` |
| `deliverables/day-skin-close/render-v3/{before,after}/` 2+6 张 | — | 逐文件落盘；量测见 `render-v3/metrics.json` |

## 验收结果

- `node scripts/check-redlines.mjs`：**11 PASS / 0 FAIL**。
- `node scripts/check-visual-gates.mjs`：**5 PASS / 0 FAIL**。
- `node scripts/build.mjs`：**除时间戳外无差异**（`data/{entries,files,index,manifest}.json` + `llms.txt` 共 5 文件各 1 行 `generated_at`/生成时间变化；验证后已 `git checkout -- data llms.txt` 还原，PR 不含时间戳改动）。
- 日间 B 门槛改后实测（`metrics.json.day_b_check`）：主 **13.69** ≥12.99、次 **12.36** ≥8.90、发丝线 p05 **207.55** ≥202.3、带外 **0** → PASS；`drawDayAtmosphere` 已撤，改后 = 改前。
- 日间样张：信息层 4 张因旧车道移除而不同（T1-cruise/T2/T3/R），5 张逐字节一致；影片 6 帧逐字节一致。
- v0.4.0：语音条回退（after=before）；日环 bbox = 夜环；日帧层次 std 6.74→8.88；主/次对比无回归。

## 未验

- 真车日间观感/背光/色温；v0.4.0 日皮层次在实车反射下的表现；影片 `?skin=day` 日间提亮皮全段动态（本轮未改，6 帧样张改前=改后）。
- 红/黄灯：渲染分支已有但实车数据源未接，未出红/黄验收样张（不编造）；hub `ring.js` 的 D-21「黄灯不出数字」保护缺失（在未合的 `fix/d18-align`），因数据未接触发不到。
- 3.226 存量按 accepted 保留「未修」；最小改法（墨色 `(90,102,117)` → 4.9）未实施，待创始人另行拍板。

## 已定 / 待裁 / 待补

- **已定（创始人 2026-12-19）**：影片 `surge-film.html` 车道保留，不删；不再为车道出样张、不改 B5 门禁；PR #17 按当前状态收口。
- 红绿灯红/黄实车数据源接入（当前「未接」）。
- 日间 B 版是否需要在 next 上单独落地（当前只有 A 版大气弥散；四项门槛实测已过）。
- 3.226 是否由创始人批准应用最小改法（本轮未修）。
- APK/zip 与契约同文仍属「待补」，本批次不涉及。
