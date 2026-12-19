# 红绿灯三态演示（green → amber → red → green）· A++ v3 可见 SR 右上角环位与实测验收

- 分支：`feat/traffic-light-rgy`（PR #18，base = `next`；不合并；PR #17 不动）
- 基线规格：`next@62afddb`；环位以 **A++ v3 定稿（`b8a5904` / `46e3ff8`）** 为准——可见 SR 右上角 环心 **`(781,72)`**、墨框 **`[759,50,802,117]`**；D-32 的 `1012/1042` 作废（在 SR 窗口内但出了可见画面，可见 bbox `[220,0,803,277]`）。
- 日期：2026-12-19
- 范围：T1/T2/R 灯环统一 `(781,72)`（切换位移 0）；red/amber/green 三态演示；D-21 黄灯无数字；300ms 交叉淡变；真实车红绿灯信号仍无通道，保留「未接」标注，不编造实车数据。

## 0. 环位几何（A++ v3 定稿，取代旧 r36 / cy172 与 D-32 1012）

| 参数 | 旧（r36/cy172） | 新（A++ v3 可见 SR 右上角） |
| --- | --- | --- |
| 环心 | T1 1153,172 / T2·R 1104,172 | **781,72**（T1/T2/R 统一，切换位移 0） |
| 半径 / 线宽 | r=36 / 轨 3.6px / 弧 4.5px | **r=20 / 轨 3.6px / 弧 4.0px** |
| 缺口 / 弧域 | 24° / 336°（12 点缺口） | 24° / 336°（不变） |
| 数字 | Saira 36/500 白 | **Saira 25/500 语义色**（基线 cy+9=81） |
| 标签 | 36/400 环上 baseline 130 | **20/400 环下 baseline 115**（夜 GO α0.92；日 `#044438`） |
| 夜间投影 | GO 柔光 blur14 | 无宽柔光外溢（夜墨仅 1px 抗锯齿边） |
| 日间投影 | 关闭 | `#0B1220` α.22 轻投影（整环经暗轨单次投影 + 标签） |
| 实测墨框（vs 无信息层 diff>2） | 夜 `[1115,101,1190,209]` | **夜 `[759,50,802,117]` / 日 `[756,49,802,121]`**（日含轻投影外溢；核心墨阈值 diff>10 时 `[757,50,802,117]`；右缘 802 ≤ 803 可见 SR 右缘） |

- 环绘制加 `clip rect(0,0,803,H)`：确保右缘不越可见 SR 内容右缘 803（日间投影外溢被裁至 802）。
- 模式标 `[441,143,567,203]` 未动；环墨落在可见 SR 右上角（x 759–802 ≤ 803）。
- `ring.js` 紧凑环路径（`profile:'d32'` 参数沿用 A++ v3 几何）；`config.js` 更新 `RING`（cxT1/cxT2=781）；`sprites.js` 保留 `lightD32:*`（25/500 语义色）与 `goLabelD32:*`（20/400）；`main.js` 统一环心 781/72、环 r20、遮挡盒 (cx±24, 46..122)、自测环指标改 781。
- 门禁兼容：`scripts/check-visual-gates.mjs` 中旧「前方路口」对比区（x1070–1235, y202–234，旧环位已撤）改测新「绿灯（A++ v3 可见 SR 右上角）」标签区 `[759,95,803,121]`；**判据/阈值不变**（D-14 次级静置 ≥2.5:1，实测 CR 9.75:1），其余 6 区不变。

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
- MP4：4.000s / 240 帧 / 60fps；全幅 4032×284 与环区裁切（裁切 `[689,30,869,150]` 180×120 → 4× 720×480）各一份。

## 2. 三态量测（`metrics.json`，由 `tools/measure_rgy.py` 从 240 帧实测）

### 2.1 交叉淡变与逐帧约束

- 交叉淡变：**300ms = 18 帧 @60fps（≥140ms）**，线性。
- 逐帧 **Δα 最大值 = 0.055556**（= 1/18 = **5.556% = 14.17/255**）**≤ 40**；硬切帧 0。
- 环区（711..851 × 40..130，绕新环心 781,72）逐帧像素平均绝对变化 max = **0.421**（帧 49），无单帧硬切。

### 2.2 三态可见性（环区径向 14–28px 彩色像素 + 色相）

| 状态 | 帧 / 时间 | 环区彩色像素 | 环色相中位 | 目标色相 | 误差 | 标签彩色像素 | 结论 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 绿 | f24 / 0.400s | 214 | 163.7° | 163.4° | 0.3° | 240（166.3°） | 可见 |
| 黄 | f87 / 1.450s | 213 | 37.9° | 38.0° | 0.1° | 265（37.8°） | 可见 |
| 红 | f147 / 2.450s | 211 | 5.5° | 5.5° | 0.0° | 199（3.9°） | 可见 |
| 绿（回到） | f213 / 3.550s | 214 | 163.4° | 163.4° | 0.0° | 245（166.2°） | 可见 |

**红/黄/绿三态均可见**（紧凑环区彩色像素 211–214，色相误差 ≤0.3°；标签同步换色）。

### 2.3 黄灯数字为空

- 数字检测盒 `[773..789] × [63..82]`（避开 r18–22 环弧）亮像素（luma>100）：
  - 绿 **92**（max luma 189.7）
  - 黄 **0**（max luma 6.9，纯背景）
  - 红 **81**（max luma 130.2）
- 黄灯 `remainSec=4`（非空）、`showNumber=false`：**数字为空**（D-21 生效）。

## 3. 交付物

- `deliverables/traffic-light-rgy/stills/`：`green_f0024_t0.400s.png`、`amber_f0087_t1.450s.png`、`red_f0147_t2.450s.png`、`green_return_f0213_t3.550s.png`（4032×284）
- `deliverables/traffic-light-rgy/transitions/`：三段过渡各 5 帧（f48/52/57/61/66、f108/112/117/121/126、f168/172/177/181/186）
- `deliverables/traffic-light-rgy/traffic-light-rgy_4032x284_60fps_4s.mp4`（4032×284 / 60fps / 4.000s / 240 帧）
- `deliverables/traffic-light-rgy/traffic-light-rgy_ring-crop_720x480_60fps_4s.mp4`（环区 `[689,30,869,150]` 4× 裁切 / 720×480 / 60fps / 4.000s）
- `deliverables/traffic-light-rgy/contact-sheet.png`（2400×1680，三态静帧 + 过渡中点 + 量测/时间码）
- `deliverables/traffic-light-rgy/crops/`（各状态/过渡中点 3× 环区裁切 540×360）
- `deliverables/traffic-light-rgy/metrics.json`、`evidence/lightseq-selftest.json`、`tools/capture_rgy.mjs`、`tools/measure_rgy.py`、`report.md`
- 终稿布局（PR #17 + PR #18 合并树渲染，4032×284 1:1）：`deliverables/final-layout/final-layout-night.png`、`final-layout-day.png`、`final-layout-annotated.png`

## 4. 逐项验证

| 项 | 命令 | 结果 |
| --- | --- | --- |
| 红线门禁（PR #18 分支与合并树） | `node scripts/check-redlines.mjs` | **11 PASS / 0 FAIL** |
| 视觉子门禁（PR #18 分支与合并树） | `node scripts/check-visual-gates.mjs` | **5 PASS / 0 FAIL**（新绿灯区 CR 9.75:1 ≥ 2.5:1） |
| 构建一致 | `node scripts/build.mjs` | **除时间戳外无差异**：仅 `data/{entries,files,index,manifest}.json` + `llms.txt` 各 1 行生成时间变化（5 files, 5 insertions, 5 deletions）；验证后 `git checkout -- data llms.txt` 还原 |
| 序列自测 | `INFO.lightSeq.selfTest()`（浏览器） | `maxDeltaAlpha=0.055556`、`deltaAlphaUnder40=true`、`amberSample.showNumber=false` |
| 环位实测（合并树 T1-cruise） | 对无信息层同帧 diff>2 | 夜 **[759,50,802,117]**（误差 0px） / 日 **[756,49,802,121]**（含轻投影，核心墨 diff>10 `[757,50,802,117]`）；右缘 802 ≤ 803；车道区 diff=0；模式标 `[441,143,567,203]` 未动 |
| 像素量测 | `python3 deliverables/traffic-light-rgy/tools/measure_rgy.py` | 三态可见、黄灯数字盒 0 亮像素、Δα 0.0556 ≤40、无硬切 |

## 5. 复算

```bash
# 1) 渲染 240 帧（需要本机 Chrome；输出到临时目录）
node deliverables/traffic-light-rgy/tools/capture_rgy.mjs /tmp/rgy_frames all
# 2) 量测（写 metrics.json）
python3 deliverables/traffic-light-rgy/tools/measure_rgy.py /tmp/rgy_frames deliverables/traffic-light-rgy/metrics.json
# 3) 页面直达
# render/surge-info.html?demo=light-rgy&form=T1-nav&skin=night&t=1.45
```

## 6. 未验 / 待裁

- **未接（不改标）**：真实车红绿灯信号仍无独立通道（仅演示序列/SIM 口径），未接实车数据；本轮未编造实车红/黄数据。
- 未验：实车灯色/倒计时信号、日间皮下的三态样张（演示页支持 `skin=day` 切换，本轮样张为夜间皮）、实车帧率/长稳。
- 待裁：演示序列是否并入正式 9 形态/时间轴（本轮仅新增 `?demo=light-rgy` 演示路径，未改冻结值/时间轴/正式 9 形态）。
