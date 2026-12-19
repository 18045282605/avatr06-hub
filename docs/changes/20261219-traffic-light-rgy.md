# 批次单 · 20261219 · 红绿灯三态演示（feat/traffic-light-rgy）

- 批次单日：2026-12-19
- 输入 spec commit：`62afddb6fc3947867bd14888e8d0ce90c76f994b`（`next`）
- 分支：`feat/traffic-light-rgy`（PR base = `next`，不合并；独立于 PR #17）
- 冻结值核对：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗 x≤300、y60–200 均未动；未改 `main`、`content/entries/**`、`data/**`、`llms.txt`、`scripts/**`、门禁判据/阈值、9 形态/正式时间轴。
- 规则：未修改规格（D-21 已在 `fs-info-layer.md`，本批仅补代码保护）。

## 改动什么·为什么

1. **三态演示序列 green → amber → red → green**（4.00s @60fps = 240 帧）：
   - 绿 0.00–0.80 → 绿→黄 0.80–1.10 → 黄 1.10–1.80 → 黄→红 1.80–2.10 → 红 2.10–2.80 → 红→绿 2.80–3.10 → 绿 3.10–4.00。
   - 复用现有 `ring.js` 几何（r=36 / 轨 3.6px / 弧 4.5px / 24° 缺口 / 336°），不另起形态；三态共用 `remainSec=4 / totalSec=9`。
2. **D-21 黄灯无数字保护**：
   - `ring.js`：`cycle === 'amber'` 时不绘制 `light:{n}`、不占位（`remainSec` 非空也不出）；夜间柔光按当前灯色同色相（绿灯保持原值）。
   - `signal.js`：`vis.lightNumber` 排除 `amber`。
   - 实测黄灯帧数字盒亮像素 **0**（绿 223 / 红 228）。
3. **一镜到底交叉淡变**：300ms（18 帧 @60fps，≥140ms）线性颜色/透明度交叉淡变；逐帧 Δα max = **0.055556（5.556% / 14.17/255）≤ 40**；硬切帧 0；环区逐帧像素平均绝对变化 max 0.459。
4. **演示入口**：`render/surge-info.html?demo=light-rgy&form=T1-nav&skin=night&t=…` + 页面「红绿灯三态演示」按钮；HUD/按钮/contact sheet/报告/PR 均保留「实车红绿灯信号未接」标注；`baseSignal()` 不改，不编造实车红/黄数据。

## 产出（路径 / 大小 / sha256）

| 产物 | 大小 bytes | sha256 |
| --- | --- | --- |
| `render/surge/info/ring.js` | — | `b3f32ca5b5340df77f1cd412e088814170e9fd0773efafb0c3fb68850608cfa3` |
| `render/surge/info/signal.js` | — | `f2e1b75b032bbeb30c4a7d796e1757311a0f6eb3dc25d36e2af91544e0cc074c` |
| `render/surge/info/light-seq.js`（新） | — | `22024dfbeffe0ad92508b39c4ef361f71ef86e4257c3968970024ed89ebb5172` |
| `render/surge/info/main.js` | — | `08e4b4e0a202d293986db7002c835e96b29f167870515f1b76d6c885e65e0b07` |
| `render/surge-info.html` | — | `fa5cab58bc4ab5cfb8d20e5ba4b44e461850623c71358e1b591cd4656ef1340d` |
| `deliverables/traffic-light-rgy/report.md` | — | `9c2db5c6d75bb08c98f0b071eaf04ea5e4ecd73bdc7618d350350e06d2e0280b` |
| `deliverables/traffic-light-rgy/metrics.json` | — | `cf280257e8a488fd7d7cc486177eb591ffaaf684239c9c7802145c175641f631` |
| `deliverables/traffic-light-rgy/contact-sheet.png` | 793,310 | `e58896e5f0a17f7253aa7539ccc2343f606fb202a0d830bcf4c6b740739149ac` |
| `deliverables/traffic-light-rgy/traffic-light-rgy_4032x284_60fps_4s.mp4` | 94,632 | `ab5e9d8b5880a7e86e65bb877cb5621f576ac32d7b6ef715df59cac8995d09c6` |
| `deliverables/traffic-light-rgy/traffic-light-rgy_ring-crop_780x480_60fps_4s.mp4` | 99,451 | `280ade5bba43b90bf63493ca43e44be05ba5c0f4cf0fce114b91ad89738e7b5c` |
| `deliverables/traffic-light-rgy/evidence/lightseq-selftest.json` | — | `7c75913c20e9f03f8ea14e26fee50faf4472b62ce2ad731e6237813687b06ad0` |
| `deliverables/traffic-light-rgy/{stills,transitions,crops}/` | 46 个文件合计 22M | 逐文件落盘；时间码见 `metrics.json` |

## 验收结果

- `node scripts/check-redlines.mjs`：**11 PASS / 0 FAIL**。
- `node scripts/check-visual-gates.mjs`：**5 PASS / 0 FAIL**。
- `node scripts/build.mjs`：**除时间戳外无差异**（`data/{entries,files,index,manifest}.json` + `llms.txt` 共 5 文件各 1 行生成时间变化；验证后已 `git checkout -- data llms.txt` 还原）。
- 三态静帧：绿 f24/0.400s、黄 f87/1.450s、红 f147/2.450s、绿 f213/3.550s；红/黄/绿均可见（环区彩像素 515/505/526，色相中位 163.7°/37.9°/5.5°）。
- 黄灯数字：数字盒亮像素 0（绿 223 / 红 228）；`remainSec=4` 非空仍为空（D-21）。
- 交叉淡变：300ms / 18 帧；逐帧 Δα max 0.055556（5.556% / 14.17/255）≤ 40；无硬切。

## 未验

- **真实车红绿灯信号未接**：仅演示序列/SIM 口径，无实车灯色/倒计时数据；不编造实车数据。
- 日间皮下三态样张未出（演示页支持 `skin=day`，本轮样张为夜间皮）；实车帧率/长稳未测。

## 待裁 / 待补

- 演示序列是否并入正式 9 形态/正式时间轴（本轮仅新增 `?demo=light-rgy` 演示路径，未改冻结值/时间轴/门禁判据）。
- 实车红绿灯数据通道接入（当前「未接」）。
- APK/zip 与契约同文仍属「待补」，本批次不涉及。
