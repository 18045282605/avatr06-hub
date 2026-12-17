# 车道箭头 v27（32×44 追光流光箭头 · A 单道追光 / B 双向流光） · 行为与转向灯联动映射

## 1. 目录

- `chase-single-t1cruise-full.png` / `chase-bi-t1cruise-full.png`：A 单道追光 / B 双向流光合成到真实 T1-cruise 实帧（1× 全幅，含模式标、文字、发丝线）
- `chase-single-leftcluster-3x.png` / `chase-bi-leftcluster-3x.png`：3× 左簇（模式标+绿灯+文字+车道+发丝线）
- `chase-single-lane-3x.png` / `chase-bi-lane-3x.png`：3× 车道局部（标注几何/追光/墨阶）
- `lane-chase-single-3s.mp4`：选定 A 版「常驻 + 亮起追光 + 5→3」3 秒样片
- `still-chase-single-t*.png` / `*-closeup3x.png`：A 版 1× 全幅静帧（t=0.10 / 0.40 / 0.95 / 1.30 / 1.60 / 2.70）及 3× 局部
- `glyph-candidates.md`：四硬规则、32×44 几何、追光参数、两版对照与选型实测

## 2. 常驻与追光规则

| 车道 | 未亮起（常驻） | 亮起（推荐/高亮或转向灯激活） |
| --- | --- | --- |
| 推荐/高亮直行车道 | — | 沿中线 0.8px/帧平移 + 追光沿中轴尾→头；基础 α0.76、亮头峰值≤0.92 + 28px 拖尾（基线 y172 截止） |
| 推荐/高亮转向车道 | — | 原地追光（不位移）+ 钉在转向车道内，指向左/右；基础 α0.76、峰值≤0.92 |
| 非推荐转向车道 | 整枚 α0.40 静止，不跑光 | 对应转向灯激活时 180ms 淡入亮起并原地追光；熄灭 180ms 淡出回 0.40 |
| 非推荐直行车道 | 整枚 α0.40 静止 | 不随转向灯变化；底边基线 y=172 |

- 追光：约 6px 亮头 + 18px 渐隐尾；A 单道 tail→head 周期 1000ms；B 双向（尾进头出→头再进尾）整周期 1200ms；循环首尾像素差 0（无缝）；`REDUCED_MOTION` 冻结相位。
- 1px 负形缝沿中轴自底穿到头（y10），上下端 0.5px 圆角收口；仅亮度梯度，无发光/外扩/阴影。

## 3. 转向灯信号映射

### App（实际转向灯信号）
输入：`SignalRawV1.turnSignal`（`render/surge/info/signal.js` `turnSignalOf()`）

| raw `turnSignal` | 归一化 `frame.data.turnSignal` | 左转车道 loading | 右转车道 loading |
| --- | --- | --- | --- |
| `{ left: true, right: false }` | `{ left: true, right: false }` | 开 | 关 |
| `{ left: false, right: true }` | `{ left: false, right: true }` | 关 | 开 |
| `{ left: true, right: true }` | `{ left: true, right: true }` | 开 | 开 |
| `{ left: false, right: false }` / `'off'` / `'none'` | `{ left: false, right: false }` | 关 | 关 |
| `'left'`（`'l'` / `'left_turn'` / `'turn_left'`） | `{ left: true, right: false }` | 开 | 关 |
| `'right'`（`'r'` / `'right_turn'` / `'turn_right'`） | `{ left: false, right: true }` | 关 | 开 |
| `'both'` / `'hazard'` / `'double'` | `{ left: true, right: true }` | 开 | 开 |
| 缺省 / `null` | `null`（回退影片导航映射） | 见下 | 见下 |

### 影片（导航转向指令触发）
当 `frame.data.turnSignal` 为 `null` 时，`render/surge/info/main.js` `turnSignalFor(frame)` 读取 `frame.data.nav.turn`（字符串，或对象 `.type` / `.dir` / `.turn`）：

| `nav.turn` | 映射结果 | `source` |
| --- | --- | --- |
| `left` / `left_turn` / `turn_left` | `{ left: true, right: false }` | `nav` |
| `right` / `right_turn` / `turn_right` | `{ left: false, right: true }` | `nav` |
| `straight` / `uturn` / `null` / 缺省 | `{ left: false, right: false }` | `nav` |

**优先级**：App `turnSignal` 存在时（含显式关闭 `{left:false,right:false}` / `'off'`）覆盖 `nav.turn`；缺省/null 才回退 `nav.turn`。

## 4. 单道追光 A 样片时间线（`lane-chase-single-3s.mp4`；含 180ms 淡入/淡出与追光）

- 0.00–0.55s：5 车道常驻（非推荐 40 档），推荐直行平移 + 追光；
- 0.55–1.20s：左灯亮，左转箭头 180ms 淡入并原地追光；1.20s 左灯灭，180ms 淡出回 40 档；
- 1.40s：5→3 车道切换，推荐道变中道左转，追光随推荐道转移；
- 1.82–3.00s：3 车道稳定，中道左转亮起追光，外侧静止在 40 档。
- 1× 静帧时刻：0.10（初始）、0.40（追光中段）、0.95（亮起追光）、1.30（淡出中）、1.60（切换后）、2.70（稳态）。
