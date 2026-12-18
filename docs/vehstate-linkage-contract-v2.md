# VehState v2 · 双屏联动契约（2026-12-18）

本文件是远端信息层与主屏 `VehState` 的唯一规范源。与 `avatr06-surge` 仓镜像（`docs/双屏联动契约_VehState_v2.md`）必须**逐字节同 sha256**；任一字段、单位、阈值或时序改动，两仓同次提交同步，并在 PR 中给出 `sha256sum`。

## 1. 分层与边界

单一数据边界，禁止跨层直读：

```
snapshot → INFO.VehState.toSignal() → InfoSignalV1 → INFO.signal.normalize() → InfoFrame → INFO.runtime → INFO.main 绘制
```

- 仅 `render/surge/info/vehstate.js` 允许读取原始快照；纯函数、无副作用、不写 localStorage。
- `render/surge/info/signal.js` 只读 `InfoSignalV1`，禁止读取 `raw.vehState` / `raw.tiresKPa`。
- `render/surge/info/runtime.js` 只做时钟驱动状态机与包络，不读原始快照、不读墙钟（`Date.now()` / `performance.now()`）。
- `render/surge/info/main.js` 只消费运行态输出与 `InfoFrame`。
- 开关常量唯一源：`render/surge/info/config.js` 的 `RUNTIME.switches`。

## 2. 时钟域

- 唯一合法时钟域：`clockDomain = "elapsedRealtime"`（Android `SystemClock.elapsedRealtime()`）。
- 其它非空 `clockDomain` 或未提供校准参数 → `aligned:false`，所有换算时间戳为 `null`，`ageMs` 省略，`syncProgress=null`，唤醒退回本地上升沿。
- `toSignal(base, input, opts)` 选项：
  - `{ sameClockDomain: true }`：同域，`offsetMs = 0`；
  - `{ hostDomain: 'elapsedRealtime' }`：宿主同域，`offsetMs = 0`；
  - `{ rxLocalMs, nowMono? }`：首帧接收校准，`offsetMs = rxLocalMs - monoMs`，`local = remote + offsetMs`；`ageMs = max(0, nowMono - rxLocalMs)`。
- `ageMs` 仅在 `aligned && monoMs > 0 && nowMono 有限` 时输出，否则**省略**（不得默认 0）。
- 浏览器预览仅使用 `performance.now()` 同域钟；禁止与 `Date.now()` 混用。

## 3. VehState v2 快照 schema

包裹约定：

- 标量遥测统一 `{ v: T|null, ts: long(ms), stale: bool, ever: bool }`；`v2` 必须包裹；裸值仅作 `v1` / 测试夹具兼容。
- 分组为对象内嵌组级 `ts/stale/ever` + 子字段。
- `ever=false` / `stale=true` / 缺失 / `link!=ok` / `ageMs>1500` → 整组或整字段不下发。
- 严格校验：类型/范围非法直接丢弃，**不得钳 0**（典型：负 `speedKmh`、`speedKmh>400`）。

| 字段 | 类型/单位 | 语义 |
| --- | --- | --- |
| `v` | int | `2`（兼容 `1`）；其它值整包丢弃 |
| `seq` | int64 | 进程内单调序号，重启归 0 |
| `monoMs` | long ms | 最近一次构建快照的 `elapsedRealtime`，每次构建（含心跳）刷新，`>0` |
| `tsMs` | long ms | epoch 诊断时间，仅诊断 |
| `clockDomain` | string | `"elapsedRealtime"`；其它非空值 → `aligned:false` |
| `link` | `ok/degraded/lost` | 非 `ok` → 全部车况组不下发；`v2` 缺失视为非 `ok` |
| `readyInd` | 包裹 bool | READY |
| `gear` | 包裹 `P/R/N/D` | 其它值忽略 |
| `speedKmh` | 包裹 number km/h，0–400（0.1 分辨率） | 负值/非有限/超 400 丢弃 |
| `driveMode` | 包裹 int 1–5 | 1 运动 / 2 舒适 / 3 节能 / 4 智能 / 5 自定义 |
| `charging` | 包裹 bool | 缺失视为未充电 |
| `soc` | 包裹 number %，0–100 | 电量 |
| `doors` | group `{fl,fr,bl,br,trunk,frunk}` bool | 逐车门/尾门/前备箱 |
| `tiresKPa` | group `{fl,fr,rl,rr}` number kPa + 可选 `warn`（bool 或四键对象） | 胎压；告示牌阈值：低压 `<220 kPa`、压差 `>40 kPa`、`warn` 任一 true；显示 `(kPa/100).toFixed(1) bar` |
| `hvac` | group `{tempL,tempR °C, fan 0–5 int, auto, ac, ambient °C}` | 空调；无 HVAC 时余风降级 5 档 |
| `light` | group `{low, high, mode 0/1/3}` | 与红绿灯 `light` 隔离 |
| `navStartMono` | long ms | `≤0 → null`；离开 `navigating` 置 0 |
| `chargingChangedAt` | long ms | `≤0 → null`；去抖后 charging 布尔翻转时刻 |
| `wakeEpoch` | long ms | `≤0 → null`；`readyInd=true && doors.fl=false` 上升沿时刻；相等不重启 |
| `switches` | object 7 bool | `nav/cruise/lyrics/immersive/music-wing/voice/mode-tag`；缺失回默认，非 bool 单项忽略，不随 `link` 丢失 |
| `switchesPreviewActive` | bool | 设置页预演态 |
| `switchesPreview` | object\|null | 仅 `active && isObj` 时覆盖 `switches`，不落盘 |
| `navGuideState` | 可选 `navigating/cruise/idle` | 预留导航形态 |

生成规则（surge 侧）：`monoMs/seq` 每次构建（含心跳）必须刷新；`wakeEpoch` 仅在 `readyInd=true && doors.fl=false` 上升沿写；`navStartMono` 离开 `navigating` 置 0；`chargingChangedAt` 去抖后布尔翻转写。删除 `nav` 透传。

## 4. InfoSignalV1 扩展（适配层输出）

`INFO.VehState.toSignal(base, input, opts)` 先清空 `base` 的车况派生键（`gear/speedKmh/speed/ready/charging/soc/driveMode/mode/doors/door/tires/tirePressureWarn/hvac/cabin 派生项/vehicleLight/timestamps/ageMs/switches/switchesPreviewActive/vehState`），缺数/坏组删除而非继承。非法 JSON / `v∉{1,2}` → 原样返回 `base`。

| 字段 | 类型/单位 | 说明 |
| --- | --- | --- |
| `speedKmh` | number km/h ≥0 | 权威车速；`signal.normalize → frame.data.speed = speed`，负值拒绝而非钳 0 |
| `ready` | bool | 缺省不下发；`frame.data.ready` |
| `doors` / `door` | `{row1Left,row1Right,row2Left,row2Right,trunk,frunk}` | 映射 `doors.{fl,fr,bl,br,trunk,frunk}` |
| `tires` | `{fl,fr,rl,rr}` kPa | 统一信号入参；不得把 `raw.tiresKPa` 当信号入参 |
| `tirePressureWarn` | bool \| 四键 bool 对象 | 与 `tires` 同键 |
| `hvac` | `{fanKnown, fanLevel?, acOn}` | 恒输出权威对象；`hvacOf` 优先 `raw.hvac`，`fanKnown:false` 时忽略 `cabin` 兜底风量 |
| `cabin` | object | 保留非车况 `weather/range/aqi/outdoorC`；覆盖 `acTemp/outdoorC/fanLevel/acOn`；快照 hvac 坏/缺时清掉车况派生项 |
| `soc` | number % | 低电量告示牌 `soc<=20 && !charging` |
| `driveMode` / `mode` | int / string | 有 `driveMode` 时权威覆盖 `mode`，否则默认 `"舒适"` |
| `vehicleLight` | `{low,high,mode}` | 与红绿灯 `light` 隔离 |
| `switches` | 7 bool | 适配层强制 `lyrics=false → immersive=false` |
| `switchesPreviewActive` | bool | 透出到 `frame.data.switchesPreviewActive`（HUD 显示 `PREVIEW`，不进 4032 画布） |
| `timestamps` | `{navStartMono,chargingChangedAt,wakeEpoch,monoMs,clockDomain,aligned,offsetMs}` | 全部为本端单调钟 ms 或 null |
| `ageMs` | number ms | 仅 `aligned && monoMs>0 && nowMono` 有限时输出，否则省略 |
| `vehState` | object | 仅调试；`signal.js` 禁止读取 |

帧级派生：`frame.data.speed`、`ready`、`timestamps`、`vehicleLight`、`switchesPreviewActive`。

## 5. 运行态公式与状态迁移

### 5.1 公式（`INFO.runtime`）

- `speedField(v)` → `null`（缺失）或 `{speed, k, static, gain}`：`k=clamp01(v/120)`；`gain=0.25+0.75k`；`static = v <= 0.5`（`RUNTIME.speedField.staticKmh`）。
- `restState(clock)` → `null` 或 `{active, dimK, u}`：200ms 线性 `1 ↔ 0.28`；稳态保留 0.28；仅压副体（`time/timeBig/avatr/greeting` 不压）。
- `wakeState(clock)` → `null` 或 `{active, age, startAt, epoch, alpha:{wing,mode,time}}`：wing `0–280ms`、mode `360–620ms`、time `720–1000ms` 线性；`age>=1000` 完成。
- `laneTime(t, clock)` / `backgroundTime(t, clock)`：冻结用累计 `freezeAccumMs`，解冻连续；`backgroundTime` 在 L1 降级时优先返回 `bgFreezeT`。
- `syncState(clock)` → `{navStartMono, chargingChangedAt, wakeEpoch, navElapsed, chargingElapsed, wakeElapsed}`：时间戳 null → elapsed null；`elapsed=max(0, clock-ts)`。
- `syncProgress(kind, clock, durationMs?)` → `0–1` 或 `null`：`clamp01(elapsed/duration)`；`RUNTIME.sync.durations = {nav:660, charging:600, wake:1000}`。
- `getState().linkage` 含 `rest/lowSpeed/wake/field/sync`（另附 `switchFade`）。
- 合成：`effectiveAlpha(layer) = baseAlpha × dimK × wakeFactor(layer) × switchFade(layer)`；`dimK = min(alert?.dimK ?? 1, rest?.dimK ?? 1)`（静息仅作用于副体；告示牌优先但不叠乘）。

### 5.2 状态迁移

1. **无效/隐藏帧**：`frame.valid !== true` 或 `visibility.master === false` → `observe` 直接返回，不推进任何联动。
2. **快照失效**：`link!=='ok'` 或 `ageMs>1500` → 车况字段全部不下发、`timestamps` 全 null/`aligned:false`、保留 `ageMs` 使 `frame.source='stale'`；显式给出 `T1→T0` 660ms，主机必须消费 `frame.transition`，不得硬切。`rest` 200ms 退出、`lowSpeed` 已冻结保持、光场 300ms 回基线 1.0 后回 `null`。
3. **余风散场（1）**：`gear==='P' && doorOk`（缺门信号 `doorOk=true`）上升沿触发；无 HVAC → `fallbackStartLevel=5`；入触发先 140ms 从当前显示档位（或全暗）包络升到目标档位，再 5→4→3→2→1（140ms/档）→整簇 240ms 淡出；无风量档只整簇淡出；持续触发保终态；离开条件复位保留 `barMix/clusterAlpha` 快照，180ms 交叉淡回 idle 档位（不直接清状态）；P 档开门不报车门告示牌。
4. **静息（2）**：`((gear==='P' && speed!=null && speed<=0.5) || ready===false) && gear!=='R'`；200ms 进/出；告示牌期间以 `min` 为准且静息直接以 0.28 起步；`R+ready=false` 不叠加。
5. **低速降噪（3）**：`speed<3` 连续 1s 冻结；`>8` 恢复；3–8 滞回保持；speed 缺失已冻结保持、pending 清 `lowSince`；冻结 `laneTime` 与背景时间，文字不冻结。
6. **告示牌（4）**：胎压 > 车门/尾门（`gear!=='P'`，gear 缺失按非 P 保守显示）> 低电量（`soc<=20 && !charging`）；`key:sourceKey` 同 key 不重复；清空后再触发；显示 4s，140ms 淡入/淡出；stale/ever=false 忽略；胎压 kPa→bar 1 位；告示牌期间 `R/hint` 与告示牌 140ms 同步交叉淡变（`α×(1-env)`，不硬置 0）。
7. **唤醒（5）**：`idle→running→done→idle(条件解除)`；进入 wake 先 160ms 把当前 α 由 1 线性淡到 0，再接 wing `0–280` / mode `360–620` / time `720–1000` 点亮曲线；共享 `wakeEpoch` 仅 `aligned && >0` 使用（门开不取消、`ready=false` 取消）；本地上升沿需 `ready===true && 门已知关闭`；取消 200ms 线性回 1 不瞬跳；首帧满足 READY+门关且无已过共享 epoch 按上升沿触发。
8. **车速光场（6）**：speed 存在 → 增益 300ms 包络；`static<=0.5` 无漂移；动效相位独立累加（`fieldTime`）、光团位置有界周期；speed 缺失 300ms 回基线 1.0；离线无 speed → `field=null` 逐字节同旧基线。
9. **预演（7）**：`switchesPreviewActive && isObj(switchesPreview)` 覆盖生效值；非 bool 忽略；取消回持久值；完成才落盘；hub `localStorage` 写 0；`lyrics=false→immersive=false`；形态内可见性变化 140ms α 包络；`SWITCH_LAYERS.immersive` 覆盖全部被隐藏层，ambient 140ms 淡入；signal 驱动的形态变化（nav/cruise/immersive 开关、未校准或 0 时间戳的 nav/CHG）统一走本地 motion 迁移（nav 660ms / charging 600ms / 既有 pair），禁止直接切 targetForm。
10. **同拍（8）**：`navStartMono/chargingChangedAt` 为 0 即清 null；`wakeEpoch` 变化重启；共享时间戳对齐时 `T0→T1`（660ms）与 `*>CHG`（600ms，仅 `charging=true`）从 `syncProgress` 接续（首帧即中段/末段，不重播），否则退回本地迁移；逐帧差 `<1e-9`、起止帧差 0 仅在真同域下作为验收口径；稳定 T0 进 stale 时跳过 `T1→T0` 过渡，只按 rest/field/wake 包络清车况层，不回闪 T1 内容。

## 6. 边界状态与未验清单

### 边界状态

- 加载中：`visible=false` 或 `!frame.valid` → 无信息层墨、不推进任何联动。
- 空：字段缺失/`ever=false`/`stale=true` → 整组不出、不占位、不回退 base 演示值；余风无门信号仅 P 兼容、无 HVAC 用 5 档；静息缺 speed 且非 `ready=false` 不进入；唤醒缺 ready 或门未知不触发；光场无 speed 走旧基线。
- 错误：非 JSON / v 非法 / InfoSignalV1 不匹配 → 无墨，不新增错误 UI。
- 超时：`ageMs>1500` → 全部车况清空、`source=stale`、显式 `T1→T0` 660ms，主机必须消费 `frame.transition`。
- 未校准：`aligned=false` → 共享时间戳 null、`syncProgress=null`、本地边沿唤醒。
- 日/夜皮：两条皮共用倍率与包络；日间皮 7 条联动、速度光场**当前未验**（已补样片，数值待确认）。
- 冻结值：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗 `x≤300, y60–200`；离线成片逐字节不变；所有新效果条件解除后回基线，不残留。
- 平滑底线：任何 α/位移/亮度变化不得单帧跳变；取消/退出/切开关/超时均需包络（140/200/300ms 或既有迁移）。

### §6 未验（不得写成已验）

- 实车信号：挡位/车速/READY/门/胎压/空调/灯光/充电/导航时间戳真车数值与去抖延迟未实车核验。
- 真机双屏同帧：`:cluster` 与主屏同域进度逐帧 `<1e-9` 仅单进程/同域仿真验证，未真机双进程同帧取帧。
- WebView 实时预览：`surge-info.html` / `linkage-demo.js` 仅在桌面 Chrome 验证，未真机 WebView 验证。
- 日间皮：7 条联动已出渲染样片，速度光场日间数值与视觉未确认。
- 性能叠加：4032×284 每帧两次全画布径向渐变 + `toSignal` 对象拷贝的真机帧耗未测；桌面预览 20 帧均值仅信息性记录。
- surge 镜像：本契约与 surge 侧文字同 sha 同步要求已在流程约定，当前跨仓提交未自动校验。
- `check-linkage.mjs` 的 A 级覆盖离线确定性单进程时序；A1–A12 新增断言已补（25 条 A），仍未覆盖真机长稳与安全弹层叠压。

## 7. 取舍记录

1. `speed=0` 增益 0.25、无 speed 基线 1.0（离线成片不变）。
2. speed 由有到无 300ms 回基线，不拿旧值。
3. 超时整包清空车况。
4. R 档不静息、告示牌期间 R/hint 置 0。
5. `link!=ok` 仍应用 `switches`。
6. gear 未知时车门告示牌按非 P 显示。
7. 门信号未知不触发本地唤醒。
8. 未校准时间戳直接置 null。
9. 预览页预演标识放 HUD。
10. 不做 content 条目、不重建 `data/` / `llms.txt`。
