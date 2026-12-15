# 20261215 · shot-audit 修正车速块区域并新增 P1 遮挡报告

## 工具改了什么

| 文件 | 改动 |
| --- | --- |
| `scripts/verify/shot-audit.mjs` | `speed` 默认区域由 `0,48,1042,236` 改为真正的让位窗 BAY `0,60,300,200`；新增独立指标 `left-instrument`（`0,48,1042,236`），类型为 `reference`，只给数值，不参与 PASS/FAIL。`left-bottom` 改为实际 BAR `40,218,404,236`（`gate`），旧大框 `0,200,600,236` 改名 `left-bottom-wide`（`reference`）。区域统一用 `kind: gate / reference`，报告与 JSON 分开标注，`gate` 才计入失败项与总表。 |
| `scripts/verify/README-shot-audit.md` | 同步区域表、类型、用途、出处与复现示例；写明 `speed` = BAY 让位判据、`left-bottom` = BAR 让位判据、`left-instrument` / `left-bottom-wide` = 参考指标。 |
| `docs/qa/p1-occlusion.md` | 新增 P1 遮挡核对报告（夜间版）；左下条按实际 BAR 口径更新，旧 0.009% 标为 `left-bottom-wide` 参考。 |
| `docs/qa/p1-day-occlusion.md` | 新增 P1 日间版遮挡核对报告；日间 BAY 76.968% FAIL，给出 46.8% 黑幕建议。 |
| `docs/changes/20261215-shot-audit-bay-region.md` | 本文件。 |

## 区域出处

`speed` 的 BAY 定义来自 `content/entries/remote-screen/fs-surge-film.md` **§2「前提：真机分区与原车不可覆盖三处」第 37 行**：让位窗 `BAY` `X≤300, y60–200`；车速数字一位数 `X 120–180, y87–154`，三位数外推 `X 57–243`。

核对原文后：让位窗定义在 **§2「前提：真机分区与原车不可覆盖三处」第 37 行**；`§4` 是「视觉语言」，不是让位窗定义。README 与 QA 报告均已按 §2 第 37 行引用。

## 重跑 P1 海报

命令：

```bash
node scripts/verify/shot-audit.mjs \
  --input content/files/remote-screen/20261214/surge-v6-poster-4032x284.png \
  --out out/p1-left-bottom-contract/surge-v6-poster
```

结果：

| 区域 | 类型 | 矩形 | ink 占比 | max luma | 结论 |
| --- | --- | --- | ---: | ---: | --- |
| 车速块 BAY | gate | 0,60,300,200 | **0.000%** | 20.29 | PASS |
| 左侧仪表区（参考） | reference | 0,48,1042,236 | **37.937%** | 191.56 | 参考 |
| 左下条 | gate | 0,200,600,236 | 0.009% | 25.57 | FAIL（2 px） |
| 顶部系统带 | gate | 0,0,4031,47 | 0.000% | 6.72 | PASS |
| 底部系统带 | gate | 0,237,4031,283 | 0.000% | 5.00 | PASS |

与上一轮一致：`speed` 从 37.9% 误报变为 **0.00%**，`left-instrument` 保持 **37.94%**（精确 37.937%）。工具整体仍因海报自带上下黑边 36/39 与左下条 2 px 退出 1；按实际 BAR `40,218,404,236` 覆盖后 `reserved=ok`，四个 gate 均为 0%。

## 约束

未改 `content/`、`data/`、`llms.txt`，未跑 build，未 commit、未 push。测试产物在 `out/`。
