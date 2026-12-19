# 批次单 · 20261219 · 日间皮收尾（feat/day-skin-close）

- 批次单日：2026-12-19
- 输入 spec commit：`62afddb6fc3947867bd14888e8d0ce90c76f994b`（`next`）
- 分支：`feat/day-skin-close`（PR base = `next`，不合并）
- 冻结值核对：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗 x≤300、y60–200 均未动；未改 `main`、`content/entries/**`、`data/**`、`llms.txt`、`scripts/**`、门禁判据/阈值。
- 规则：未修改规格；本批次为渲染皮层/交付样张，不触发 `data/` 与 `llms.txt` 内容变化。

## 改动什么·为什么

1. **日间 B 版现状核对**：`next@62afddb` 上为 D-22 钉住的 A 版大气弥散（非独立 B 版）；按门槛实测 主 13.69 / 次 12.36 / 发丝线 p05 207.55 / 带外 0，已达标 → **不重复改**。
2. **日间导航微标 3.226**：定位为 WCAG 对比度（非字号/位置），对象 `[1758,86,1877,101]`，实心墨 `rgb(120,131,145)` vs 底 `rgb(233,235,239)` = 3.226:1；属 accepted 存量（回执 v0.4.0 §6.2/§6.4 + `docs/handoff/20261218-v040-acceptance.md` §3）→ **标「未修」**，不改判据/阈值/底图。
3. **v0.4.0 总览三条反馈**（夜/日 × 守定稿/语音，改前/改后同帧）：
   - 语音波形条：放大（水平 ×1.5、垂直 聆听 ×2.0 / 播报 ×1.8），中心线严格对齐发丝/车速条 **y=172.5**、水平中心 **x=2493**；聆听 223×3→335×6（日）/ 225×7→339×14（夜），播报 223×10→335×18（日）/ 223×16→335×30（夜）。
   - 日间皮层次：新增低饱和天光/地平暖/地面冷/斜向薄雾/侧缘压暗；v0.4.0 日帧背景 std 6.74→8.88、p05–p95 3.00→22.27；render-v3 日底纯色区跨度 0→18.4；主/次对比无回归，hub 日间 B 门槛改后 13.92 / 11.68 / 204.53 / 0 全过。
   - 日间红绿灯：改用夜环像素同源形状（环/缺口/描边/环宽/数字/标签完全同源），仅换日皮色 `#0A6F5C` / 暗轨 `#5B6F85`、去辉光；日环 bbox 改后 `[759,51,802,117]` = 夜环。

## 产出（路径 / 大小 / sha256）

| 产物 | 大小 bytes | sha256 |
| --- | --- | --- |
| `render/surge/info/main.js` | — | `fb1c88a20edec01b969fafed10bd1adbc693471dcd51b2de8875cf31a8ba6568` |
| `deliverables/d32-v16-ab/render-v3.html` | — | `a724c5eca5d38fb8a310a4854145851e99648de5a5031ad5839b0d46050f8581` |
| `deliverables/day-skin-close/report.md` | — | `ee4b41140d3a9049220bf7d183e052661cf742f77e3ddedf0bffff739718ad6b` |
| `deliverables/day-skin-close/metrics.json` | — | `53d2076efd9f11093fbaba169aaba00d5f994d018a4d8a70ca02560b5a8b665a` |
| `deliverables/day-skin-close/v040/metrics.json` | — | `c23f0d8c8f878b823467e4aed74801e7d42a64b36231458de898ca03cfad2449` |
| `deliverables/day-skin-close/v040/geometry.json` | — | `ca5a769d876e76af45aca7887733f93a93934014f16b7c02fa3d5494bbee7dc5` |
| `deliverables/day-skin-close/render-v3/metrics.json` | — | `1f69769b3625dc17d406506d3bc7fe20e44a8740f6679716bef78848583e555e` |
| `deliverables/day-skin-close/evidence/day-open-4032x284.png` | 610,054 | `aec8094b66b78a3a6024bc3853278c7f399fcd9181cf2a60f11d538ec91f197a` |
| `deliverables/day-skin-close/{before,after}/` 15+15 张（信息 9 + 影片 6） | 见 `metrics.json.manifest` | 逐文件 sha256 见 `metrics.json.manifest` |
| `deliverables/day-skin-close/v040/{before,after}/` 6+6 张（夜/日 × 守定稿/聆听/播报） | — | 逐文件落盘；几何见 `v040/geometry.json` |
| `deliverables/day-skin-close/render-v3/{before,after}/` 2+6 张 | — | 逐文件落盘；量测见 `render-v3/metrics.json` |

## 验收结果

- `node scripts/check-redlines.mjs`：**11 PASS / 0 FAIL**。
- `node scripts/check-visual-gates.mjs`：**5 PASS / 0 FAIL**。
- `node scripts/build.mjs`：**除时间戳外无差异**（`data/{entries,files,index,manifest}.json` + `llms.txt` 共 5 文件各 1 行 `generated_at`/生成时间变化；验证后已 `git checkout -- data llms.txt` 还原，PR 不含时间戳改动）。
- 日间 B 门槛改后实测（`metrics.json.day_b_check`）：主 **13.92** ≥12.99、次 **11.68** ≥8.90、发丝线 p05 **204.53** ≥202.3、带外 **0** → PASS；探针纯背景中位 223.72、max channel 239、S max 11.63%。

## 未验

- 真车日间观感/背光/色温；v0.4.0 日皮层次在实车反射下的表现；影片 `?skin=day` 日间提亮皮全段动态（本轮未改，6 帧样张改前=改后）。
- 3.226 存量按 accepted 保留「未修」；最小改法（墨色 `(90,102,117)` → 4.9）未实施，待创始人另行拍板。

## 待裁 / 待补

- 日间 B 版是否需要在 next 上单独落地（当前只有 A 版大气弥散；四项门槛实测已过）。
- 3.226 是否由创始人批准应用最小改法（本轮未修）。
- APK/zip 与契约同文仍属「待补」，本批次不涉及。
