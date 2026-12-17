# 车道箭头 v25（风格化光标 A 负形缝/B 发丝线勾边 · v16 视觉条款对齐） · 行为与转向灯联动映射

## 1. 目录

- `cursor-A-t1cruise-full.png` / `cursor-B-t1cruise-full.png`：A/B 合成到真实 T1-cruise 实帧（含模式标、文字、发丝线）
- `cursor-A-leftcluster-3x.png` / `cursor-B-leftcluster-3x.png`：3× 左簇（模式标+绿灯+文字+车道+发丝线）
- `cursor-A-lane-3x.png` / `cursor-B-lane-3x.png`：3× 车道局部（标注尺寸/墨阶/规则）
- `lane-cursor-A-3s.mp4`：选定 A 版「常驻 + 亮起才动 + 一次 5→3 车道切换」3 秒样片
- `still-cursor-A-t*.png` / `*-closeup3x.png`：样片关键静帧（t=0.10 / 0.70 / 1.55 / 2.70）
- `glyph-candidates.md`：四条视觉硬规则、A/B 设计、选型理由与实测

## 2. 常驻与亮起规则

| 车道 | 常驻状态（始终可见） | 何时动画 |
| --- | --- | --- |
| 推荐/高亮直行车道 | 40 档非激活态不出现（高亮即亮起）；亮起尾 0.76→头 0.88 | 始终沿车道中线纯直线平移 + 28px 拖尾（自底边内凹接出，不越 y=172） |
| 推荐/高亮转向车道（左/右） | 亮起态（尾 0.76→头 0.88） | 始终原地 loading 扫光（封顶 0.92，被高亮即激活） |
| 非推荐转向车道（左/右） | 40 档装饰（A 填充 0.40 / B 1px 描边 0.40） | 仅当对应转向灯激活时亮起并原地 loading（亮起 α∈[0.76,0.92]） |
| 非推荐直行车道 | 40 档装饰（A 填充 0.40 / B 1px 描边 0.40） | 静止，不随转向灯变化；底边基线 y=172 |

- 推荐车道切换时：箭头/动画随新推荐车道转移；旧推荐道若无转向灯激活则回到 40 档静止；其余车道保持常驻静止。
- 转向 loading 为**原地**动画：箭头位置/bbox 逐帧不变，亮带沿箭头形状由尾向头循环（周期 1200ms）；不沿弯道位移。
- `REDUCED_MOTION`：loading 相位冻结在 0.50（静态分布，不随时间变化）。
- 墨阶：亮起光标最高 α∈[0.76,0.92]（A 填充 0.76→0.88，loading≤0.92；B 1px 描边 0.72→0.84 合成≤0.92，低填充 0.40）；非推荐常驻 40 档 α0.40；A 负形缝 1px 透明、B 1px 内描边，均无发光/外扩/阴影。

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

## 4. 负形缝光标 A 样片时间线（`lane-cursor-A-3s.mp4`）

- 0.00–0.60s：5 车道（推荐中道直行），转向灯关；5 车道常驻箭头，仅推荐直行主箭头平移，其余 4 道静止。
- 0.60–1.40s：左转向灯开；左转车道箭头开始原地 loading，推荐直行继续平移，其余保持静止。
- 1.40s：一次车道切换 5→3，推荐/高亮道变为中道左转；动画转到新推荐道（左转 loading），原直行道成为外侧静止箭头，外侧右转静止。
- 1.82–3.00s：3 车道稳定，中道推荐左转 loading，外侧左右箭头常驻静止。
