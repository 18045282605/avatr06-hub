# 批次单 · 20261219 · 影片 T1-nav 导航标签避让灯环（A-01，render/b-20261219-film-t1nav-label）

- 批次单日：2026-12-19
- 输入 spec commit：`82f97cac848958808644ed6917586dd4c551c2a1`（`next`）
- 分支：`render/b-20261219-film-t1nav-label`（PR 目标 `next`；不碰 `main`）
- 冻结值核对：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗 x≤300、y60–200 均未动；未改 `content/entries/**`、`data/**`、`llms.txt`；未动预览路径、红绿灯环 781/802、模式标接缝 1042 / y172·y71、时间轴与门禁阈值。
- 依据：终版 QA 异常 A-01（20261219 终版 QA 报告）——影片 T1-nav 稳态 navLabel「前方 · 右转」`[703,83,824,102]` 与灯环 `[759,50,802,117]` 重叠 26px（bbox `[784,87,796,102]`）。

## 改动什么·为什么

1. **影片路径（仅此一处渲染改动）**：`render/surge/main.js`
   - `ops()` 基础 `pos.arrowX`：`594 → 428`（`cardX+24`，与预览 T1-nav 相对位一致）。
   - `nav.js` 既有公式 `newLabelX = max(oldLabelX=cardX+140=544, arrowX+88+20)`：`428+88+20=536 < 544`，故影片 T1-nav 的 navLabel 锚点由 `702` 回到 `544`（bbox `[545,83,666,102]`），标签右缘 666 距环左缘 759 有 92px；与 T2 的 label 位置一致。
   - 注释同步（15.70s / 19.60s 边界由 544↔702 改为统一锚点 544）；未改 `render/surge/info/**`（预览页不加载 `render/surge/main.js`，预览零改动）。
2. **门禁断言同步 + 新增断言（阈值不变）**：`scripts/check-visual-gates.mjs`
   - `filmNavBoundaryExpr`：转向箭头参考坐标由写死 594 改为从 `filmInfoState` 动态取 `pos.arrowX`；标签锚点断言统一为 544；箭头/标签/灯环检测区适配新位；输出 `labelA/arrowA/anchor/overlapPx/ringOverlapPx`。
   - `checkNavBoundary`：15.70s / 19.60s 两段边界逐帧断言改为统一锚点 544（15.70 起点 label α=1/箭头=0、0–140ms 箭头不可见、140–280ms 同步淡入、16.00 收敛 α=1/1；19.60 起点 label/箭头 α=1/1、19.75 起淡出为 0）；保留位移 ≤40px/帧、单层 Δα ≤0.12/帧、标签/箭头重叠 0px，并新增标签/灯环重叠 0px 逐帧断言。
   - `filmNavOverlapExpr`：新增灯环墨隔离（`skipped` tx 环区 `x740–820 / y30–140`，该区 T1-nav/T2 仅灯环/「绿灯」标签）与 `ringOverlap`；rule 4 对 T1-nav t=17.00s、T2 t=13.00s 各新增一条「导航标签不压灯环」断言（标签墨与灯环/「绿灯」标签墨重叠 0px），规则数仍为 5（`check-visual-gates` 仍 5 PASS）。
   - 原有 7 区静置 CR ≥2.5、歌手触发窗口 ≥10:1、标签/箭头重叠 0 等阈值与判据未改。

## 产出（路径 / 大小 / sha256）

| 产物 | 大小 bytes | sha256 |
| --- | --- | --- |
| `render/surge/main.js` | 29,466 | `e460441d30e62f8bda26bf4575878dc11586bcdd7650f101d00beb71d56d29c3` |
| `scripts/check-visual-gates.mjs` | 47,254 | `4f1cba7b69939861fc0deb9a12b4231f732d92431e5bc85e0b12fbe5eb9fa6eb` |
| `deliverables/film-t1nav-label-ring/before-after-t1nav-t17.png` | 528,191 | `817cd08c15b4e17161155da15dba75a4dbdef68ce84efd7a5d225adc781a2c3e` |
| `deliverables/film-t1nav-label-ring/measurements.json` | 3,464 | `534338b991832fd90165758f4f9333127d84d730dc1fa8fc6e440001fc628b70` |
| `deliverables/film-t1nav-label-ring/t17-night.png` | 712,702 | `9cd73267ccfb830d88dbced0339e2e93ae46176bc314db8ab30da22a4353a960` |
| `deliverables/film-t1nav-label-ring/t17-day.png` | 1,247,765 | `a4223aa7d7a9a6d7d7b467778c601aa72dfbbacf07b5284db6c0926fbd95f26f` |

## 验收结果

- **影片 T1-nav t=17.000s（night/day 信息层 tx 相同）**：
  - 标签 bbox `[545,83,666,102]`（tx `[544,83,666,102]`，左缘 1px AA）；箭头墨 `[444,85,509,159]`（tx `[443,85,509,159]`）；灯环 `[759,50,802,117]`；微标 `[1002,54,1041,73]`；导航距离 `[846,111,1017,152]`。
  - 重叠：标签/箭头 **0px**、标签/灯环 **0px**、箭头/灯环 0px、微标/导航距离 0px；空档：箭头-标签 35px、标签-环 92px、环-导航距离 43px、微标/距离 y gap 37px。
- **不变式**：T2 t=12.0 / 13.0 的 tx 修复前后逐像素相同（T2 不带箭头，行为不变）；T1-nav t=17.0 的微标、导航距离 tx 逐像素相同；灯环几何保持 `[759,50,802,117]`（右缘 802 ≤803，环心 781,72）；预览 9 形态未重渲染但代码零改动。
- **边界逐帧**：15.70s T2→T1-nav 20 帧：最大位移 **0.0px/帧**、最大 Δα 标签 **0.1190** / 箭头 **0.1190**（≤0.12）、可见重叠 标签/箭头 **0px**、标签/灯环 **0px**；锚点全程 **544**（`15.683s[544,α=1.000;arrow=0] → 15.700[544,α=1.000;arrow=0] → 15.750[544,α=0.643;arrow=0] → 15.850[544,α=0.071;arrow=0.071] → 15.900[544,α=0.429;arrow=0.429] → 15.983[544,α=1.000;arrow=1.000]`）。
- **边界逐帧**：19.60s T1-nav→T1-cruise 13 帧：最大位移 **0.0px/帧**、最大 Δα 标签 **0.1190** / 箭头 **0.1190**、可见重叠 标签/箭头 **0px**、标签/灯环 **0px**；锚点全程 **544**（`19.583[544,α=1.000;arrow=1.000] → 19.600[544,α=1.000;arrow=1.000] → 19.633[544,α=0.762;arrow=0.762] → 19.667[544,α=0.524;arrow=0.524] → 19.700[544,α=0.286;arrow=0.286] → 19.750[无;arrow=0.000]`）。
- `node scripts/check-redlines.mjs`：**11 PASS / 0 FAIL**。
- `node scripts/check-visual-gates.mjs`：**5 PASS / 0 FAIL**（含新增两条「导航标签不压灯环」断言)。
- `node scripts/build.mjs`：**仅时间戳变化**（`data/{entries,files,index,manifest}.json` + `llms.txt` 共 5 文件各 1 行），已还原不提交。

## 未验 / 待补

- 未实机验证；未涉及 APK / surge 仓库 / 3D / 联动开关 / 预览页（本轮未重出预览全形态图，代码未动）。
- 未逐帧扫描 15.70–19.60s 全段，仅按门禁采样窗逐帧验证 15.70s 前后 20 帧与 19.60s 前后 13 帧 + 稳态 17.00s。
- **规格回写待裁**：`content/entries/remote-screen/fs-info-layer.md` 仍记载「影片 fixed arrowX=594（卡框 +190，避模式标）」（§4.2.1 表与 §45）；按本批次「不动 content/entries、build 仅时间戳」约束未改规格，需另开规格 PR 或在协调会话拍板后回写为 428 / label 544。
