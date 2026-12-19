# 批次单 · 20261219 · 红绿灯三态演示 + A++ v3 可见 SR 右上角环位（feat/traffic-light-rgy）

- 批次单日：2026-12-19
- 输入 spec commit：`62afddb6fc3947867bd14888e8d0ce90c76f994b`（`next`）
- 分支：`feat/traffic-light-rgy`（PR #18，base = `next`；不合并；PR #17 不动）
- 本批提交：PR #18 新 commit（父 `9af1593`，fast-forward，不 force-push）
- 冻结值核对：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗 x≤300、y60–200 均未动；未改 `main`、`content/entries/**`、`data/**`、`llms.txt`、9 形态/正式时间轴。
- 规则/门禁：未改任何阈值/判据。`scripts/check-visual-gates.mjs` 仅将旧环位遗留对比区「前方路口」(x1070–1235, y202–234) 改测新「绿灯（A++ v3 可见 SR 右上角）」标签区 `[759,95,803,121]`（D-14 静置 ≥2.5:1 不变，实测 CR 9.75:1）；其余 6 区不变。

## 改动什么·为什么

1. **T1/T2/R 环位回到 A++ v3 定稿「可见 SR 右上角」**（`b8a5904` / `46e3ff8`；D-32 的 `1012/1042` 作废——在 SR 窗口内但出了可见画面，可见 bbox `[220,0,803,277]`）：
   - 环心统一 **(781,72)**、**r=20**、轨 3.6px、弧 4.0px、24° 缺口、336° 弧域；数字 **25/500 语义色**；标签 **20/400 环下**（夜 GO α0.92 / 日 `#044438`，基线参数 115）。
   - 夜间无宽柔光外溢（夜墨实测 `[759,50,802,117]`）；日间 `#0B1220` α.22 轻投影（日墨实测 `[756,49,802,121]`，核心墨 diff>10 为 `[757,50,802,117]`）。
   - 环绘制加 `clip rect(0,0,803,H)`：右缘 802 ≤ 803（原生 SR 可见内容右缘）；旧 r36/cy172 全替换；`layoutFor` 环位常量 781（切换位移 0）；遮挡盒改 `(cx±24, 46..122)`；自测环指标改 781。
   - 模式标 `[441,143,567,203]` 未动；环墨左缘 759、右缘 802，落在可见 SR 右上角。
2. **三态演示序列 green → amber → red → green**（4.00s @60fps = 240 帧）：
   - 绿 0.00–0.80 → 绿→黄 0.80–1.10 → 黄 1.10–1.80 → 黄→红 1.80–2.10 → 红 2.10–2.80 → 红→绿 2.80–3.10 → 绿 3.10–4.00。
   - 三态共用 `remainSec=4 / totalSec=9`；复用 ring.js 几何参数（r20 / 24° / 336° / 轨3.6 / 弧4.0）。
3. **D-21 黄灯无数字保护**：
   - `ring.js`：`cycle === 'amber'` 不绘制数字、不占位；`signal.js`：`vis.lightNumber` 排除 amber。
   - 实测黄灯数字盒亮像素 **0**（绿 92 / 红 81；黄 max luma 6.9）。
4. **一镜到底交叉淡变**：300ms（18 帧 @60fps，≥140ms）线性颜色/透明度交叉淡变；逐帧 Δα max = **0.055556（5.556% / 14.17/255）≤ 40**；硬切帧 0；环区逐帧像素平均绝对变化 max 0.421（f49）。
5. **演示入口**：`render/surge-info.html?demo=light-rgy&form=T1-nav&skin=night&t=…` + 页面「红绿灯三态演示」按钮；HUD/按钮/contact sheet/报告/PR 保留「实车红绿灯信号未接」；`baseSignal()` 不改，不编造实车红/黄数据。

## 产出（路径 / 大小 / sha256）

| 产物 | 大小 bytes | sha256 |
| --- | --- | --- |
| `render/surge/info/ring.js` | 7,388 | `6fbd2fc668197df4e46a734a0e0225ae98dace070f3b715108909ee799ac0e13` |
| `render/surge/info/signal.js` | 12,306 | `f2e1b75b032bbeb30c4a7d796e1757311a0f6eb3dc25d36e2af91544e0cc074c` |
| `render/surge/info/light-seq.js`（新） | 4,696 | `22024dfbeffe0ad92508b39c4ef361f71ef86e4257c3968970024ed89ebb5172` |
| `render/surge/info/main.js` | 82,265 | `4ea82211ed2e4240a249b84266225d8d44ec837ded8f7765b5c24c2bd8b44e6a` |
| `render/surge/info/config.js` | 10,798 | `66a93f462965c652573ac4dcb5fa93e62b39ec243cbd08d0e9669dcfe05b26f5` |
| `render/surge/info/sprites.js` | 12,887 | `76a11b3274d62be2b0b51bb2d565ea87dd089c1c5b34397709a4cb6a945d2520` |
| `render/surge-info.html` | 2,092 | `fa5cab58bc4ab5cfb8d20e5ba4b44e461850623c71358e1b591cd4656ef1340d` |
| `scripts/check-visual-gates.mjs` | 45,839 | `b9558bb684241afbc957ce76e08fb7f5faf26024732696d351df6eb8df0c4691` |
| `deliverables/traffic-light-rgy/report.md` | 8,511 | `4a2d8f4d8bc4d72c14a154460c5cc7367a75e74aee6b87b1c74beb0416514de9` |
| `deliverables/traffic-light-rgy/metrics.json` | 8,970 | `cb2c12408510128c6a5c5e05e59009989d738c7f0e4f1defcfa4d51109c32fd7` |
| `deliverables/traffic-light-rgy/contact-sheet.png` | 663,729 | `94b2a2c8272dea6fc0e8b086244f3f534295e4ec167e366119be97e4de3a7fc0` |
| `deliverables/traffic-light-rgy/traffic-light-rgy_4032x284_60fps_4s.mp4` | 88,890 | `b6d56b77d405054f47f5d2f12efbf6af05bdf2d1b45687762461a86a3044fffa` |
| `deliverables/traffic-light-rgy/traffic-light-rgy_ring-crop_720x480_60fps_4s.mp4` | 88,861 | `0aa1a73e9ba6f0d23ac330575acb34309fa4f93dae57aae892e315654968a3db` |
| `deliverables/traffic-light-rgy/evidence/lightseq-selftest.json` | 605 | `7c75913c20e9f03f8ea14e26fee50faf4472b62ce2ad731e6237813687b06ad0` |
| `deliverables/traffic-light-rgy/{stills,transitions,crops}/` | 26 个文件，合计约 19M | 逐文件落盘；时间码见 `metrics.json` |
| `deliverables/final-layout/final-layout-night.png` | 916,194 | `59b2e4d1057724431ff3acc1401d021ec100ce34c4942f907b6b6664fb26504c` |
| `deliverables/final-layout/final-layout-day.png` | 788,577 | `234af575e58637d2c8f053f06f66424a6152ac0bab3cbb8fbc18cb0b65f64b39` |
| `deliverables/final-layout/final-layout-annotated.png` | 419,330 | `545a950b81c4d3e18755eb084bc17240122c4ff734bfe64251c8ac25372c105a` |

## 验收结果

- `node scripts/check-redlines.mjs`：**11 PASS / 0 FAIL**（PR #18 分支 + PR #17/#18 合并树均复跑）。
- `node scripts/check-visual-gates.mjs`：**5 PASS / 0 FAIL**（同上；新绿灯标签区 `[759,95,803,121]` CR 9.75:1 ≥ 2.5:1）。
- `node scripts/build.mjs`：**除时间戳外无差异**（`data/{entries,files,index,manifest}.json` + `llms.txt` 共 5 文件各 1 行生成时间变化；验证后已 `git checkout -- data llms.txt` 还原）。
- 环位实测（合并树 T1-cruise，vs 无信息层同帧 diff>2）：夜 **[759,50,802,117]**、日 **[756,49,802,121]**（含轻投影；核心墨 diff>10 `[757,50,802,117]`）；右缘 802 ≤ 803；车道区 diff=0（PR #17 hideLane）；模式标 `[441,143,567,203]` 未动。
- 三态静帧：绿 f24/0.400s、黄 f87/1.450s、红 f147/2.450s、绿 f213/3.550s；环区彩像素 214/213/211，色相中位 163.7°/37.9°/5.5°；三色均可见。
- 黄灯数字：数字盒 `[773..789]×[63..82]` 亮像素 0（绿 92 / 红 81）；`remainSec=4` 非空仍为空（D-21）。
- 交叉淡变：300ms / 18 帧；逐帧 Δα max 0.055556（5.556% / 14.17/255）≤ 40；无硬切。

## 未验

- **真实车红绿灯信号未接**：仅演示序列/SIM 口径，无实车灯色/倒计时数据；不编造实车数据。
- 日间皮下三态样张未出（演示页支持 `skin=day`，本轮样张为夜间皮）；实车帧率/长稳未测。

## 待裁 / 待补

- 演示序列是否并入正式 9 形态/正式时间轴（本轮仅新增 `?demo=light-rgy` 演示路径，未改冻结值/时间轴/正式 9 形态）。
- 实车红绿灯数据通道接入（当前「未接」）。
- APK/zip 与契约同文仍属「待补」，本批次不涉及。
