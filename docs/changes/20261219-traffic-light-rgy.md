# 批次单 · 20261219 · 红绿灯三态演示（RGY-781；取代 #18）

- 批次单日：2026-12-19
- 基线：`next@44adfd6`（含 #19 的 781/802 几何与 #17 日间皮）
- 分支：`feat/traffic-light-rgy-781`（PR 到 `next`；不携带 #18 的旧环位历史）
- 取代：hub #18（已关闭；历史含旧环位，由本 PR 取代）
- 冻结值核对：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧未动；未改 `main`、`content/entries/**`、`data/**`、`llms.txt`。

## 改动

1. 新增 `render/surge/info/light-seq.js`：green→amber→red→green 4.00s/240 帧演示序列，300ms 交叉淡变，三态共用 remainSec=4/totalSec=9，黄灯 `showNumber=false`（D-21）。
2. `render/surge/info/signal.js`：`vis.lightNumber` 排除 amber。
3. `render/surge/info/main.js`：`?demo=light-rgy`、`__setDemo`、HUD 标注、页面按钮逐帧动画；环绘制按 `opts.lightSeq.layers` 逐层交叉淡变，继续使用新 next 的 781/72 / r20 / `profile:'d32'` 几何与 x≤803 裁切，保留 #17 的 `hideLane`。
4. `render/surge-info.html`：新增「红绿灯三态演示」按钮与 `light-seq.js` 引入。
5. 重新生成 `deliverables/final-layout/`（夜/日/标注）与 `deliverables/traffic-light-rgy/`（stills/transitions/crops/contact-sheet/MP4/metrics/report/selftest）。

## 未携带

- 不包含 `7118d93` / `9af1593` 的旧环位坐标（1000/1104/1012）与旧环几何（r36/cy172）。
- `ring.js` / `config.js` / `sprites.js` / `scripts/check-visual-gates.mjs` 沿用新 next 的 781/802 版本，无需改动。

## 验收

- `node scripts/check-redlines.mjs`：11 PASS / 0 FAIL
- `node scripts/check-visual-gates.mjs`：5 PASS / 0 FAIL
- `measure_rgy.py`：6 项 checks 全 true（三色可见、黄灯数字为空、红绿数字存在、交叉淡变 ≥140ms、Δα ≤40、无硬切）。

## 未验

- 实车红绿灯信号未接；日间三态样张未出；实车帧率/长稳/显示挂载未验。
