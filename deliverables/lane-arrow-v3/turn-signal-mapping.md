# 车道箭头 v20 · 转向灯联动映射

## 1. 信号入口

### App（实际转向灯信号）
输入：`InfoSignalV1.turnSignal`（`render/surge/info/signal.js` `turnSignalOf()`）

| raw `turnSignal` | 归一化 `frame.data.turnSignal` | 左转车道 loading | 右转车道 loading |
| --- | --- | --- | --- |
| `{ left: true, right: false }` | `{ left: true, right: false }` | 开 | 关 |
| `{ left: false, right: true }` | `{ left: false, right: true }` | 关 | 开 |
| `{ left: true, right: true }` | `{ left: true, right: true }` | 开 | 开 |
| `{ left: false, right: false }` / `'off'` / `'none'` | `{ left: false, right: false }` | 关 | 关 |
| `'left'`（或 `'l'` / `'left_turn'` / `'turn_left'`） | `{ left: true, right: false }` | 开 | 关 |
| `'right'`（或 `'r'` / `'right_turn'` / `'turn_right'`） | `{ left: false, right: true }` | 关 | 开 |
| `'both'` / `'hazard'` / `'double'` | `{ left: true, right: true }` | 开 | 开 |
| 缺省 / `null` | `null`（转影片导航映射） | 见下 | 见下 |

### 影片（导航转向指令触发）
当 `frame.data.turnSignal` 为 `null` 时，`render/surge/info/main.js` `turnSignalFor(frame)` 读取 `frame.data.nav.turn`（字符串，或对象 `.type` / `.dir` / `.turn`）：

| `nav.turn` | 映射结果 | `source` |
| --- | --- | --- |
| `left` / `left_turn` / `turn_left` | `{ left: true, right: false }` | `nav` |
| `right` / `right_turn` / `turn_right` | `{ left: false, right: true }` | `nav` |
| `straight` / `uturn` / `null` / 缺省 | `{ left: false, right: false }` | `nav` |

**优先级**：App `turnSignal` 存在时（含显式关闭 `{left:false,right:false}` / `'off'`）覆盖 `nav.turn`；缺省/null 才回退 `nav.turn`。

## 2. 车道渲染映射（`render/surge/info/lane.js`）

| 车道 | 动画 | 转向灯关系 | 不透明度 |
| --- | --- | --- | --- |
| 直行车道（主/recommended） | 沿车道中线纯直线平移；拖尾 28px | 不依赖转向灯 | 箭头 0.68（0.60–0.75） |
| 左转车道（`dir='left'`，含推荐/非推荐） | 箭头钉在原地，沿箭头形状尾部→箭头 loading 扫光循环（1200ms） | `turnSignal.left===true` 时启动；关闭则静止 | 静止 0.60；loading 0.60–0.75 |
| 右转车道（`dir='right'`，含推荐/非推荐） | 同上（右转字形） | `turnSignal.right===true` 时启动；关闭则静止 | 静止 0.60；loading 0.60–0.75 |
| 非推荐直行车道 | 低亮度静止细线箭头（无小三角） | 不依赖转向灯 | 0.24（背景车道） |

补充：
- `REDUCED_MOTION`：转向 loading 相位冻结在 0.50（仍有静态扫光分布，不随时间变化）。
- 左右同时激活（双闪）：左右转向车道同时 loading。
- 转向灯开/关切换不做硬切：loading 扫光带在周期首尾淡入淡出（`fade=0.12` 周期），关闭后回到 0.60 静止基底。
- 样片 `lane-signal-3s.mp4` 时间线：0–0.75s 关 → 0.75–1.90s 左灯开（仅左车道 loading）→ 1.90–3.00s 右灯开（左关、仅右车道 loading）。
