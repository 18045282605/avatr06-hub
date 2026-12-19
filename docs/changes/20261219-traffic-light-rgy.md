# 批次单 · 20261219 · 红绿灯三态演示 + D-32 §4.10 环位（feat/traffic-light-rgy）

- 批次单日：2026-12-19
- 输入 spec commit：`62afddb6fc3947867bd14888e8d0ce90c76f994b`（`next`）
- 分支：`feat/traffic-light-rgy`（PR #18，base = `next`；不合并；PR #17 不动）
- 冻结值核对：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗 x≤300、y60–200 均未动；未改 `main`、`content/entries/**`、`data/**`、`llms.txt`、9 形态/正式时间轴。
- 规则/门禁：未改任何阈值/判据。`scripts/check-visual-gates.mjs` 仅将旧环位遗留对比区「前方路口」(x1070–1235, y202–234) 改测新「绿灯」标签区 `[987,95,1036,121]`（D-14 静置 ≥2.5:1 不变）；其余 6 区不变。

## 改动什么·为什么

1. **T1/T2/R 环位对齐 D-32 §4.10**（不用 A++ 旧 `781/803`）：
   - 环心统一 **(1012,72)**、**r=20**、轨 3.6px、弧 4.0px、24° 缺口、336° 弧域；数字 **25/500 语义色**；标签 **20/400 环下**（夜 GO α0.92 / 日 `#044438`，基线参数 115 对应墨框 `[991,98,1031,117]`）。
   - 夜间无宽柔光外溢（夜墨实测 `[990,50,1033,117]`）；日间 `#0B1220` α.22 轻投影（日墨实测 `[987,49,1036,121]`）。
   - 旧 r36/cy172 全部替换；`layoutFor` 环位常量 1012（切换位移 0）；遮挡盒改 `(cx±24, 46..122)`；自测环指标改 D-32 半径/无柔光。
   - 模式标 `[441,143,567,203]` 未动；环墨左缘 990 > SR 内容右缘 803，右缘 ≤1042。
2. **三态演示序列 green → amber → red → green**（4.00s @60fps = 240 帧）：
   - 绿 0.00–0.80 → 绿→黄 0.80–1.10 → 黄 1.10–1.80 → 黄→红 1.80–2.10 → 红 2.10–2.80 → 红→绿 2.80–3.10 → 绿 3.10–4.00。
   - 三态共用 `remainSec=4 / totalSec=9`；复用 ring.js 几何参数（r20 / 24° / 336° / 轨3.6 / 弧4.0）。
3. **D-21 黄灯无数字保护**：
   - `ring.js`：`cycle === 'amber'` 不绘制数字、不占位；`signal.js`：`vis.lightNumber` 排除 amber。
   - 实测黄灯数字盒亮像素 **0**（绿 92 / 红 81；黄 max luma 8.7）。
4. **一镜到底交叉淡变**：300ms（18 帧 @60fps，≥140ms）线性颜色/透明度交叉淡变；逐帧 Δα max = **0.055556（5.556% / 14.17/255）≤ 40**；硬切帧 0；环区逐帧像素平均绝对变化 max 0.419（f49）。
5. **演示入口**：`render/surge-info.html?demo=light-rgy&form=T1-nav&skin=night&t=…` + 页面「红绿灯三态演示」按钮；HUD/按钮/contact sheet/报告/PR 保留「实车红绿灯信号未接」；`baseSignal()` 不改，不编造实车红/黄数据。

## 产出（路径 / 大小 / sha256）

| 产物 | 大小 bytes | sha256 |
| --- | --- | --- |
| `render/surge/info/ring.js` | — | `754292d95b10ec7f5c1a81c2289c47df9f7c718c345af64561a7d3240ee3ada3` |
| `render/surge/info/signal.js` | — | `f2e1b75b032bbeb30c4a7d796e1757311a0f6eb3dc25d36e2af91544e0cc074c` |
| `render/surge/info/light-seq.js`（新） | — | `22024dfbeffe0ad92508b39c4ef361f71ef86e4257c3968970024ed89ebb5172` |
| `render/surge/info/main.js` | — | `ab16b7e8074ac327531092cb25d13d1906d492092c5f3ad358af1756e42bcd1b` |
| `render/surge/info/config.js` | — | `21cf6b8020b5534abcb3add120b7dc0a6685731ae0edca59f6a66c64a3abdbd0` |
| `render/surge/info/sprites.js` | — | `7388c89033eb90ee18050720c1973571c30c493c0ad7e7d50786223e4664692c` |
| `render/surge-info.html` | — | `fa5cab58bc4ab5cfb8d20e5ba4b44e461850623c71358e1b591cd4656ef1340d` |
| `scripts/check-visual-gates.mjs` | — | `c272268d930f263c59eeca62e9b44dc151aff89302b67a182c1c01780c569fc1` |
| `deliverables/traffic-light-rgy/report.md` | — | `72a854eacfbfaa3b71ac753af39c6a939f6b3453af93a936d66a325a5882cade` |
| `deliverables/traffic-light-rgy/metrics.json` | — | `b50af11770754f17256a4ab3c4dad42e35d5fc51bd3ca1cfbdbdc8f8254c4476` |
| `deliverables/traffic-light-rgy/contact-sheet.png` | 673,015 | `32f7b1632e7e4fed1e3dcdcf6ba2249d365c77398401c09667aa995fc8e92efb` |
| `deliverables/traffic-light-rgy/traffic-light-rgy_4032x284_60fps_4s.mp4` | 87,400 | `612a2f55760385321e998f4dcf6d873b0cd42e5ce666dead7ef66982eb3436d2` |
| `deliverables/traffic-light-rgy/traffic-light-rgy_ring-crop_720x480_60fps_4s.mp4` | 71,203 | `fcb25dc1b35bbc3f80942a9eacab8354fcce2430809d4baf4f53a9f949cac250` |
| `deliverables/traffic-light-rgy/evidence/lightseq-selftest.json` | — | `7c75913c20e9f03f8ea14e26fee50faf4472b62ce2ad731e6237813687b06ad0` |
| `deliverables/traffic-light-rgy/{stills,transitions,crops}/` | 26 个文件，合计约 19M | 逐文件落盘；时间码见 `metrics.json` |
| `deliverables/final-layout/final-layout-night.png` | 915,651 | `b650272e9001515cd9bfcfb8ba25f1b09dfdd5335d3ff2cdf9852634a7fcd128` |
| `deliverables/final-layout/final-layout-day.png` | 788,653 | `0aaba33ee52bbe60f64710b0ff52d33d351cf2d289636e33e876d4373623cb38` |
| `deliverables/final-layout/final-layout-annotated.png` | 412,429 | `9cc03ea9c761e8b7c4649bbebbba9af4cf23b7e50a60ed64b48d39b555584b2f` |

## 验收结果

- `node scripts/check-redlines.mjs`：**11 PASS / 0 FAIL**（PR #18 分支 + PR #17/#18 合并树均复跑）。
- `node scripts/check-visual-gates.mjs`：**5 PASS / 0 FAIL**（同上）。
- `node scripts/build.mjs`：**除时间戳外无差异**（`data/{entries,files,index,manifest}.json` + `llms.txt` 共 5 文件各 1 行生成时间变化；验证后已 `git checkout -- data llms.txt` 还原）。
- 环位实测（合并树 T1-cruise，vs 无信息层同帧 diff>2）：夜 **[990,50,1033,117]**、日 **[987,49,1036,121]**（与 D-32 目标误差 0px）；车道区 diff=0（PR #17 hideLane）；模式标 `[441,143,567,203]` 未动。
- 三态静帧：绿 f24/0.400s、黄 f87/1.450s、红 f147/2.450s、绿 f213/3.550s；环区彩像素 214/212/211，色相中位 163.7°/37.9°/5.5°；三色均可见。
- 黄灯数字：数字盒 `[1004..1020]×[63..82]` 亮像素 0（绿 92 / 红 81）；`remainSec=4` 非空仍为空（D-21）。
- 交叉淡变：300ms / 18 帧；逐帧 Δα max 0.055556（5.556% / 14.17/255）≤ 40；无硬切。

## 未验

- **真实车红绿灯信号未接**：仅演示序列/SIM 口径，无实车灯色/倒计时数据；不编造实车数据。
- 日间皮下三态样张未出（演示页支持 `skin=day`，本轮样张为夜间皮）；实车帧率/长稳未测。

## 待裁 / 待补

- 演示序列是否并入正式 9 形态/正式时间轴（本轮仅新增 `?demo=light-rgy` 演示路径，未改冻结值/时间轴/正式 9 形态）。
- 实车红绿灯数据通道接入（当前「未接」）。
- APK/zip 与契约同文仍属「待补」，本批次不涉及。
