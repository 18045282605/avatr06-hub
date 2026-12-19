# 红绿灯三态演示（green → amber → red → green）· RGY-781

- 分支：`feat/traffic-light-rgy-781`（取代已关闭的 #18；base = `next@44adfd6`）
- 环位基线：A++ v3 可见 SR 右上角——可见 SR bbox `[220,0,803,277]`，环心 `(781,72)`、r20、轨 3.6px、弧 4.0px、24° 缺口 / 336° 弧域、数字 25/500、标签 20/400；夜墨 `[759,50,802,117]`，右缘 802 ≤ 803。
- 只移植 #18 最终状态的 RGY 演示：`render/surge/info/light-seq.js`、`signal.js`（amber 不出数字）、`main.js`（`?demo=light-rgy` 接线与逐层淡变）、`surge-info.html`（按钮与脚本）；`ring.js`/`config.js`/`sprites.js` 复用新 `next` 现有 781/72 几何，不带旧环位历史。
- 真实车红绿灯信号仍无独立通道，保留「未接」标注；不编造实车数据。

## 序列（4.00s @60fps = 240 帧）

- 0.00–0.80 绿稳态；0.80–1.10 绿→黄；1.10–1.80 黄稳态；1.80–2.10 黄→红；2.10–2.80 红稳态；2.80–3.10 红→绿；3.10–4.00 绿稳态。
- 300ms 线性交叉淡变（18 帧）；逐帧 Δα max = 0.055556（5.556% / 14.17/255）≤ 40；硬切帧 0。
- 静帧时间码：绿 f24/0.400s、黄 f87/1.450s、红 f147/2.450s、绿（回到）f213/3.550s。

## 实测（`metrics.json`，由 `tools/measure_rgy.py` 从 240 帧量测）

| 状态 | 帧/时间 | 环彩色像素 | 环色相中位 | 色相误差 | 标签彩色像素 | 数字亮像素 |
| --- | --- | --- | --- | --- | --- | --- |
| 绿 | f24 / 0.400s | 214 | 163.7° | 0.3° | 240 | 92 |
| 黄 | f87 / 1.450s | 213 | 37.9° | 0.1° | 265 | **0**（max luma 6.9） |
| 红 | f147 / 2.450s | 211 | 5.5° | 0.0° | 199 | 81 |
| 绿（回到） | f213 / 3.550s | 214 | 163.4° | 0.0° | 245 | 93 |

- 三色均可见；黄灯 `remainSec=4` 非空但 `showNumber=false`，数字盒 `[773..789]×[63..82]` 亮像素 0。
- 环区（711..851 × 40..130）逐帧像素平均绝对变化 max = 0.421（f49），无单帧硬切。
- `INFO.lightSeq.selfTest()`：`maxDeltaAlpha=0.055556`、`deltaAlphaUnder40=true`、`amberSample.showNumber=false`。

## 交付物

- `stills/`：`green_f0024_t0.400s.png`、`amber_f0087_t1.450s.png`、`red_f0147_t2.450s.png`、`green_return_f0213_t3.550s.png`
- `transitions/`：三段过渡各 5 帧（f48/52/57/61/66、f108/112/117/121/126、f168/172/177/181/186）
- `crops/`：7 张 3× 环区裁切（180×120 → 540×360）
- `contact-sheet.png`（2400×1680）、`metrics.json`、`evidence/lightseq-selftest.json`
- `traffic-light-rgy_4032x284_60fps_4s.mp4`（4032×284 / 60fps / 240 帧 / 4.000s）
- `traffic-light-rgy_ring-crop_720x480_60fps_4s.mp4`（环区 `[689,30,869,150]` 4× 裁切 / 720×480 / 60fps / 240 帧）
- `deliverables/final-layout/final-layout-night.png`、`final-layout-day.png`、`final-layout-annotated.png`（4032×284 1:1；夜墨 `[759,50,802,117]`，日墨右缘 802）

## 验证

- `node scripts/check-redlines.mjs`：11 PASS / 0 FAIL
- `node scripts/check-visual-gates.mjs`：5 PASS / 0 FAIL
- `render/surge-info.html?demo=light-rgy&form=T1-nav&skin=night&t=1.45` 页面自测通过（checks 全 true）

## 未验

- 实车红绿灯灯色/倒计时信号未接；演示序列不接入实车数据。
- 日间皮下三态样张未出；实车帧率/长稳/显示挂载未验。
- 演示序列是否并入正式 9 形态/正式时间轴待裁。
