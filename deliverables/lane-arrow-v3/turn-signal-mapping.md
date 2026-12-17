# 车道箭头 v24（一体式导航光标 A/B · 尾0.58→头0.78） · 行为与转向灯联动映射

## 1. 目录

- `cursor-A-3x.png` / `cursor-B-3x.png`：两版一体式导航光标静帧（A 宽28 / B 宽24，3× 车道局部，含尺寸/不透明度标注）
- `lane-cursor-A-3s.mp4`：A 版「常驻 + 亮起才动 + 一次车道切换」3 秒样片
- `still-cursor-A-t*.png` / `*-closeup3x.png`：上述样片关键静帧（t=0.10 / 0.70 / 1.55 / 2.70）
- `glyph-candidates.md`：两版光标尺寸/几何/不透明度清单

## 2. 常驻与亮起规则

| 车道 | 常驻状态（始终可见） | 何时动画 |
| --- | --- | --- |
| 推荐/高亮直行车道 | 半透明一体式导航光标（主箭头 α=0.68） | 始终沿车道中线纯直线平移 + 28px 拖尾 |
| 推荐/高亮转向车道（左/右） | 半透明一体式导航光标（静态基底 α=0.68） | 始终原地 loading 扫光（0.68→0.75，被高亮即激活） |
| 非推荐转向车道（左/右） | 半透明一体式导航光标（静态 α=0.68） | 仅当对应转向灯激活时原地 loading 扫光（0.68→0.75） |
| 非推荐直行车道 | 半透明一体式导航光标（静态 α=0.68） | 静止，不随转向灯变化 |

- 推荐车道切换时：箭头/动画随新推荐车道转移；旧推荐道若无转向灯激活则回到 0.68 静止；其余车道保持常驻静止。
- 转向 loading 为**原地**动画：箭头位置/bbox 逐帧不变，亮带沿箭头形状由尾向头循环（周期 1200ms）；不沿弯道位移。
- `REDUCED_MOTION`：loading 相位冻结在 0.50（静态分布，不随时间变化）。
- 不透明度：所有光标填色为尾 α 0.58 → 头 α 0.78 竖向渐变（实心填充，无描边）；转向 loading 在渐变上叠加移动亮带 +0.10（封顶 0.90）。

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

## 4. 一体式导航光标 A 样片时间线（`lane-cursor-A-3s.mp4`）

- 0.00–0.60s：5 车道（推荐中道直行），转向灯关；5 车道常驻箭头，仅推荐直行主箭头平移，其余 4 道静止。
- 0.60–1.40s：左转向灯开；左转车道箭头开始原地 loading，推荐直行继续平移，其余保持静止。
- 1.40s：一次车道切换 5→3，推荐/高亮道变为中道左转；动画转到新推荐道（左转 loading），原直行道成为外侧静止箭头，外侧右转静止。
- 1.82–3.00s：3 车道稳定，中道推荐左转 loading，外侧左右箭头常驻静止。
