# 红绿灯三态演示（green → amber → red → green）· 实测与验收记录

- 分支：`feat/traffic-light-rgy`（从 `next@62afddb` 切出；PR base = `next`，不合并）
- 规格/基线 commit：`62afddb6fc3947867bd14888e8d0ce90c76f994b`
- 日期：2026-12-19
- 范围：红绿灯红/黄/绿三态演示序列；复用现有 `ring.js` 几何；补 D-21 黄灯无数字保护；颜色/透明度 ≥140ms 交叉淡变；**真实车信号仍无通道，保留「未接」标注，不编造实车数据**。

## 1. 序列与时间码（4.00s @60fps = 240 帧）

| 阶段 | 时间 | 帧区间（起–止） | 说明 |
| --- | --- | --- | --- |
| 绿稳态 | 0.000–0.800s | f0–f47 | 绿灯 + 数字 4（remainSec=4/total=9） |
| 绿→黄 | 0.800–1.100s | f48–f66 | 300ms 交叉淡变（18 帧） |
| 黄稳态 | 1.100–1.800s | f66–f107 | 黄灯；**数字为空（D-21）** |
| 黄→红 | 1.800–2.100s | f108–f126 | 300ms 交叉淡变（18 帧） |
| 红稳态 | 2.100–2.800s | f126–f167 | 红灯 + 数字 4 |
| 红→绿 | 2.800–3.100s | f168–f186 | 300ms 交叉淡变（18 帧） |
| 绿稳态（回到） | 3.100–4.000s | f186–f239 | 绿灯 + 数字 4 |

- 静帧时间码：绿 **f24 / 0.400s**、黄 **f87 / 1.450s**、红 **f147 / 2.450s**、绿（回到）**f213 / 3.550s**。
- 过渡中点：绿→黄 **f57 / 0.950s w=0.500**；黄→红 **f117 / 1.950s w=0.500**；红→绿 **f177 / 2.950s w=0.500**。
- 过渡 5 采样帧（k=0/4/9/13/18，w=0/0.222/0.500/0.722/1.000）见 `transitions/`。
- MP4：4.000s / 240 帧 / 60fps；全幅 4032×284 与环区裁切 780×480 各一份。

## 2. 实现（复用几何，不另起形态）

- `render/surge/info/ring.js`
  - D-21 保护：`cycle === 'amber'` 时无论 `remainSec` 是否有值都不绘制数字、不占位（仍绘制灯环/剩余弧/黄灯标签）。
  - 夜间柔光改为按当前灯色同色相生成（绿 `96,226,190` 保持不变；红/黄不再套绿灯柔光）；几何 r=36 / 轨 3.6px / 弧 4.5px / 24° 缺口 / 336° 全部沿用。
- `render/surge/info/signal.js`：`vis.lightNumber` 排除 `amber`（D-21 可见性同步）。
- `render/surge/info/light-seq.js`（新增）：4.0s 序列/相位/α 轨；三态共用 `remainSec=4 / totalSec=9`，`showNumber` 仅黄灯为 false；交叉淡变 300ms 线性。
- `render/surge/info/main.js`：`?demo=light-rgy` 演示模式；`drawInfoContent` 环绘制支持多层 α 交叉叠加（常规路径仍单层、逐像素不变）；HUD 标注「演示序列；实车红绿灯信号未接」；页面按钮 / `__setDemo` 入口。
- `render/surge-info.html`：引入 `light-seq.js`，新增「红绿灯三态演示」按钮（title 标注实车信号未接）。
- **未接标注**：演示页 HUD、按钮 title、contact sheet（`DEMO · 实车未接`）、本报告与 PR 均保留「实车红绿灯信号未接」；`baseSignal()` 仍只写死绿灯，不编造实车红/黄数据。

## 3. 量测（`metrics.json`，由 `tools/measure_rgy.py` 从 240 帧实测）

### 3.1 交叉淡变与逐帧约束

- 交叉淡变：**300ms = 18 帧 @60fps（≥140ms）**，线性。
- 逐帧 **Δα 最大值 = 0.055556**（= 1/18 = **5.556% = 14.17/255**）**≤ 40**；硬切帧 0。
- 环区逐帧像素平均绝对变化 max = **0.459**（帧 109），无单帧硬切。
- 三段过渡各自 `max_delta_alpha = 0.055556`。

### 3.2 三态可见性（环区彩色像素 + 色相）

| 状态 | 帧 / 时间 | 环区彩色像素 | 环色相中位 | 目标色相 | 误差 | 标签彩色像素 | 结论 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 绿 | f24 / 0.400s | 515 | 163.7° | 163.4° | 0.3° | 559（166.3°） | 可见 |
| 黄 | f87 / 1.450s | 505 | 37.9° | 38.0° | 0.1° | 592（38.0°） | 可见 |
| 红 | f147 / 2.450s | 526 | 5.5° | 5.5° | 0.0° | 472（3.9°） | 可见 |
| 绿（回到） | f213 / 3.550s | 517 | 163.4° | 163.4° | 0.0° | 572（165.6°） | 可见 |

**红/黄/绿三态均可见**（环区彩色像素 505–526，色相误差 ≤0.3°；标签同步换色）。

### 3.3 黄灯数字为空

- 数字检测盒 `[1135..1171] × [158..186]` 亮像素（luma>100）：
  - 绿 **223**（max luma 210.9）
  - 黄 **0**（max luma 56.6，仅背景/发丝线）
  - 红 **228**（max luma 219.9）
- 黄灯 `remainSec=4`（非空）、`showNumber=false`：**数字为空**（D-21 生效）。

## 4. 交付物

- `deliverables/traffic-light-rgy/stills/`：`green_f0024_t0.400s.png`、`amber_f0087_t1.450s.png`、`red_f0147_t2.450s.png`、`green_return_f0213_t3.550s.png`（4032×284）
- `deliverables/traffic-light-rgy/transitions/`：三段过渡各 5 帧（f48/52/57/61/66、f108/112/117/121/126、f168/172/177/181/186），文件名含帧号/时间码/w
- `deliverables/traffic-light-rgy/traffic-light-rgy_4032x284_60fps_4s.mp4`（4032×284 / 60fps / 4.000s / 240 帧）
- `deliverables/traffic-light-rgy/traffic-light-rgy_ring-crop_780x480_60fps_4s.mp4`（环区 3× 裁切 / 780×480 / 60fps / 4.000s）
- `deliverables/traffic-light-rgy/contact-sheet.png`（2400×1854，三态静帧 + 过渡中点 + 量测/时间码）
- `deliverables/traffic-light-rgy/crops/`（各状态/过渡帧 3× 环区裁切 780×480）
- `deliverables/traffic-light-rgy/metrics.json`、`evidence/lightseq-selftest.json`、`tools/capture_rgy.mjs`、`tools/measure_rgy.py`、`report.md`

## 5. 逐项验证

| 项 | 命令 | 结果 |
| --- | --- | --- |
| 红线门禁 | `node scripts/check-redlines.mjs` | **11 PASS / 0 FAIL** |
| 视觉子门禁 | `node scripts/check-visual-gates.mjs` | **5 PASS / 0 FAIL** |
| 构建一致 | `node scripts/build.mjs` | **除时间戳外无差异**：仅 `data/{entries,files,index,manifest}.json` + `llms.txt` 各 1 行生成时间变化（5 files, 5 insertions, 5 deletions）；验证后 `git checkout -- data llms.txt` 还原 |
| 序列自测 | `INFO.lightSeq.selfTest()`（浏览器） | `maxDeltaAlpha=0.055556`、`deltaAlphaUnder40=true`、`amberSample.showNumber=false` |
| 像素量测 | `python3 deliverables/traffic-light-rgy/tools/measure_rgy.py` | 三态可见、黄灯数字盒 0 亮像素、Δα 0.0556 ≤40、无硬切 |

## 6. 复算

```bash
# 1) 渲染 240 帧（需要本机 Chrome；输出到临时目录）
node deliverables/traffic-light-rgy/tools/capture_rgy.mjs /tmp/rgy_frames all
# 2) 量测（写 metrics.json）
python3 deliverables/traffic-light-rgy/tools/measure_rgy.py /tmp/rgy_frames deliverables/traffic-light-rgy/metrics.json
# 3) 页面直达
# render/surge-info.html?demo=light-rgy&form=T1-nav&skin=night&t=1.45
```

## 7. 未验 / 待裁

- **未接（不改标）**：真实车红绿灯信号仍无独立通道（仅演示序列/SIM 口径），未接实车数据；本轮未编造实车红/黄数据。
- 未验：实车灯色/倒计时信号、日间皮下的三态样张（演示页支持 `skin=day` 切换，本轮样张为夜间皮）、实车帧率/长稳。
- 待裁：演示序列是否需要并入正式 9 形态/时间轴（本轮仅新增 `?demo=light-rgy` 演示路径，未改 9 形态、未改冻结值/时间轴/门禁判据）。
