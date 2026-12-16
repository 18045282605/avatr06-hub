---
id: hmi-nav-signal-contract
title: 远端屏导航信号接口契约 v0.1｜地图 App → 信息层 P3 v10.1
module: hmi
type: spec
tags: [HMI, 导航, 接口契约, 转向指引, 车道, 红绿灯, 导航状态, 超时降级, 调试通道, 远端屏]
summary: 本地地图 App 向阿维塔 06 远端屏信息层 P3 v10.1 推送导航信号的 v0.1 契约：四组数据（转向指引、车道与推荐车道、红绿灯、guideState 状态）的字段表、GCJ-02 与米/秒/毫秒单位、1500ms 超时退场路径（复用既有 T1→T0 迁移与 T2 淡出）、≥10Hz 频率、四帧示例、调试广播 action 与 TCP 127.0.0.1:47600 约定，附地图 App 自查清单、我们侧验收入口与取舍说明。v0.1 依据 2026-12-16 探针包核验，只修 5 处口径矛盾：`turn` 在 `navigating` 下允许整组 `null`、`turn.distanceM` 明确单位/取整/指向对象、`Y` 灯 `remainSec` 允许 `null` 并给判定与兜底、`colorCode=0/*` 降为保留值不参与判定、`seq` 明确为会话级并给重置条件；同时新增「已知缺口」，把 lanes 非空 0 帧、cruise 0 帧、navigating→idle 未出现、G 灯读数不动、endAt 全 null 归为数据侧未覆盖，与契约问题分开。
source: `fs-info-layer`（远端屏信息层 v10.1 四态/坐标/迁移/缺数）+ `hmi-baidu-guide-signals`（回调与码表实证）+ `hmi-traffic-light-render`（红绿灯归一化/字段/缺数 reason/独立车道）+ `hmi-nav-light-source`（统一契约硬规则/GCJ-02）
status: draft
created: 2026-12-16
updated: 2026-12-16
files: []
---

# 远端屏导航信号接口契约 v0.1｜地图 App → 信息层 P3 v10.1

## 0. 范围、口径与冻结值

- **角色**：本地地图 App 是生产者（只负责给信号），我们是消费者（只负责信息层渲染与转场）。本契约不规定地图 App 内部怎么取数、怎么算路、怎么画自己的界面。
- **目标消费者**：远端屏信息层 **P3 v10.1**。态与迁移以 `fs-info-layer` 为准；红绿灯字段码表、缺数 reason 与独立车道规则以 `hmi-traffic-light-render` 为准；单位与坐标硬规则沿用 `hmi-nav-light-source` §6。
- **一帧 = 一份全量快照**：四组数据（转向、车道、红绿灯、导航状态）在同一帧里完整给出，不做增量 diff；缺失用 `null` / `[]`，不许用 `0` 或上一帧残留冒充。
- **第一法则**：本契约里的超时、缺组、恢复都不得在屏上造成硬切；所有可见变化都走既有 P3 迁移或元素透明度淡入淡出。
- **v0.1 修订范围（相对 v0）**：只修 5 处口径矛盾——`turn` 可空、`turn.distanceM` 语义与取整、`Y` 灯 `remainSec` 可空、`colorCode=0/*` 保留值、`seq` 会话级与重置；另单列 §15「已知缺口」。线协议仍是 **v0**：端口 `47600`、8 个顶层字段、帧结构、`ttlMs` 与冻结值一律不变，接收端按 v0 实现即可，无需改代码。
- **修订依据**：2026-12-16 探针包核验（19 帧样例 + `stats.json` 声明 + 生产端源码复核，报告 `navsignal-v0-audit-20261216.md`）；逐条对照见 `docs/changes/20261214-nav-contract.md`。
- **冻结值不动**：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧，以及既有 P3 的时间轴与事件包络均不改。P3 v10.1 已取消原 BAY 让位窗（x≤300、y 60–200，v10 授权改动），本契约不把它改回，也不新增任何坐标约束。
- **关键约束回顾（只供理解，地图 App 不需要实现动画）**：
  - 信息层分 **T0 静默 / T1-nav 导航 / T1-cruise 巡航 / T2 歌词**；导航信号只驱动 T0↔T1 与 T1-nav↔T1-cruise，T2 下导航退驾驶侧。
  - T0↔T1 主角接力 **1840ms**；T1→T0 总时长 **1980ms**（导航组 300ms 退场 + 时间 1840ms 归中，起 140ms）；T1-nav↔T1-cruise 为 **200ms 纯透明度、位移 0**。
  - 硬切判据：相邻帧单元素位移 > 40px、单帧 Δα > 0.12、先空场再出新元素、转场中增删 z 层，任一即不合格。

---

## 1. 顶层信封与导航状态

### 1.1 顶层字段表

| 字段名 | 类型 | 单位 | 取值域 | 必填 | 刷新频率 |
| --- | --- | --- | --- | --- | --- |
| `v` | int | — | 固定 `0` | 是 | 每帧 |
| `ts` | int64 | ms（Unix epoch） | 13 位毫秒时间戳，如 `1765700000123` | 是 | 每帧；发送该帧时的生产者时钟 |
| `seq` | int64 | — | ≥ 0，整数；**会话级**（同一生产者进程内）逐帧 +1，不跨会话保证递增；进程重启从 `1` 重计且 `ts` 必须更大（见 §5.1） | 是 | 每帧 |
| `ttlMs` | int | ms | 固定 `1500`（接收端按 1500 硬限制，传更大值无效） | 是 | 每帧 |
| `guideState` | string | — | `idle` / `navigating` / `cruise` | 是 | 每帧携带；状态变化 ≤100ms 内发出新帧 |
| `turn` | object \| null | — | 见 §2；`navigating` 时应为非 null 对象，但映射失败 / 字段缺失允许整组 `null`；`cruise` / `idle` 时必须 `null` | 是（键必须存在，值可为 `null`） | 每帧携带（活跃 ≥10Hz） |
| `lanes` | array | — | 长度 0–5；见 §3；无数据必须 `[]` | 是 | 每帧携带（活跃 ≥10Hz） |
| `light` | object \| null | — | 见 §4；无灯 / 不可信必须 `null` | 是 | 每帧携带（活跃 ≥10Hz） |

> 字段名与既有 `fs-info-layer` §8 的接口项保持一致：状态字段叫 `guideState`，枚举沿用 `navigating` / `cruise`，并补上显式的 `idle`（见 §13 取舍 1）。**接收端保留既有兜底**：`guideState` 缺失或非法时按 `navigating` 渲染并在日志打 `guideState=unknown → fallback nav`，不猜 `cruise`；但生产端不得依赖兜底。
>
> 「必填」指**键必须存在**，不是「值必须非 null」。`turn` 在 `navigating` 下允许为 `null`，仅限转向类型映射失败或距离 / 路名缺失（见 §2）；接收端遇到 `turn: null` 只让导航卡整组淡出，不因此改判 `cruise`。`seq` 的「+1」只在同一会话内成立，跨进程重启允许回退（见 §5.1）。

### 1.2 导航状态 `guideState`

| 字段名 | 类型 | 单位 | 取值域 | 必填 | 刷新频率 |
| --- | --- | --- | --- | --- | --- |
| `guideState` | string | — | `idle` / `navigating` / `cruise` | 是 | 每帧；变化即发（≤100ms） |

| 取值 | 语义 | 同帧约束 | P3 对应的画面 |
| --- | --- | --- | --- |
| `idle` | 无导航、无巡航；驻车 / 待机 / 未设目的地 | `turn = null`，`lanes = []`，`light = null` | T0 静默，导航整层不出；不发假卡片、假灯 |
| `navigating` | 路线导航中，有转向指令 | `turn` 应为非 null 对象；若转向类型映射失败 / 距离或路名缺失，允许整组 `turn: null`（导航卡整组淡出，不画半卡）；`lanes` 可为 `[]`；`light` 可为 `null` | T1-nav：导航卡（转向 + 距离 + 路名）+ 有车道则出车道示意 + 有灯则出灯环；有歌词时为 T2 驾驶侧 |
| `cruise` | 巡航中（无目的地 / 无转向指令） | `turn` 必须为 `null`；`lanes` 可为 `[]`；`light` 可为 `null` | T1-cruise：只出车道示意 + 灯环，不出卡内字段、不出微地图、不出距离；有歌词时为 T2 驾驶侧 |

- **状态不得由接收端推断**：`cruise` 与 `navigating` 只能由地图 App 的 `guideState` 给出；接收端不得按距离、车速、有没有下一步指令、车道数量去反推。地图 App 也不得用「turn 为 null」来代替 `guideState=cruise`。
- **状态去抖（地图 App 侧）**：`navigating` ↔ `cruise` / `idle` 的真实切换应稳定保持 ≥500ms 再发；GPS 抖动或短时丢定位不得造成 1s 内来回翻转。接收端若发现 3s 内状态翻转 >2 次，日志打 `state-flap` 并计数。

---

## 2. 转向指引 `turn`

`navigating` 时应为非 null；仅当转向类型映射失败、距离越界 / 取不到、路名为空时允许整组 `null`（见下）。`cruise` / `idle` 时必须为 `null`。

| 字段名 | 类型 | 单位 | 取值域 | 必填 | 刷新频率 |
| --- | --- | --- | --- | --- | --- |
| `turn.type` | string | — | `straight` / `left` / `right` / `uturn` | 是（`navigating` 时） | 随帧携带；变化即发（≤100ms） |
| `turn.distanceM` | int | 米（m） | 0–99999，四舍五入到整数米；指向下一个转向动作，不是最近路口、不是 `remainDistance`；不得为负 | 是（`navigating` 时；取不到则整组 `null`） | ≥10Hz（随帧） |
| `turn.roadName` | string | — | 1–32 个 Unicode 字符，不含换行 / 控制字符；非空 | 是（`navigating` 时） | 随帧携带；变化即发（≤100ms） |

口径：

- `turn.type` 是**本次转向动作**，与红绿灯方向码同一套四向语义（见 §7.3）；路口环岛、匝道分岔、轻微左 / 右等 v0 不支持的类型，由地图 App 映射到最接近的四向之一，**映射不了就整组 `turn: null`**，让导航卡整组不出，不许硬塞 `unknown` 或画错箭头。
- `turn.distanceM` 是**到下一个转向动作（next maneuver）的距离**。v0.1 锁定三条口径，不留解释空间：
  - **单位**：整数米（m），不做 km / cm / 浮点；负值非法。
  - **取整**：生产端换算成米后**四舍五入到最近整数米**（0.5 进位，round half up），只取整一次；接收端不得二次取整或加偏移。P3 上屏的 **5m 逐跳 + 160ms 慢升**属渲染量化，不属于本字段。
  - **指向对象**：本次将要执行的转向动作（该转向的路口停止线 / 匝道口），**不是「最近路口」**（直行经过的无关路口不算），**也不是「到目标道路的距离」**（如地图 App 的 `remainDistance`），两者不得混用。
- **已知偏差（71m vs 13m）**：实测同一时刻生产端 `distanceToNextTurn=71`，而地图 App 界面写「13 米进入天慧路」（`remainDistance=13`），差 58m。v0.1 判定：二者不是同一量，**`distanceM` 不得填 `remainDistance`**；但 71 是否真等于「到下一个转向动作」尚未定档，**实车同屏对照关闭前不得把 71 当已验收值**，验收按 §12.2 #5 挂起。若定档结论是「上屏须与 App 界面一致」，在 v0.2 改口径并同步验收判据，本版不临时改数。
- 未知距离不得传 `0`；三项中任一项取不到值，必须整组 `turn: null`，不画半张卡、不留空框。
- `turn.roadName` 是**导航卡路名行应显示的目标道路名**（转向后进入的那条路；即屏幕上「前方 · 右转」下面那一行）。它不是原始字段名映射，地图 App 用自身路名数据填这个展示语义即可；拿不到就整组 `null`，不要填 `未知`、`--` 或空串。
- 卡内三件（箭头、距离、路名）是同一组生命周期：一项缺失就整组 `turn: null`。

---

## 3. 车道数组与推荐车道 `lanes`

| 字段名 | 类型 | 单位 | 取值域 | 必填 | 刷新频率 |
| --- | --- | --- | --- | --- | --- |
| `lanes` | array | — | 长度 0–5；元素按**驾驶员视角从左到右**排列 | 是 | 每帧携带（活跃 ≥10Hz）；结构变化即发（≤100ms） |
| `lanes[].dir` | string | — | `straight` / `left` / `right` / `uturn` | 是（数组元素） | 随帧携带；变化即发（≤100ms） |
| `lanes[].recommended` | boolean | — | `true` / `false` | 是（数组元素） | 每帧携带（推荐变化 ≥10Hz 下发） |

口径：

- **数组顺序就是屏上从左到右的顺序**，不要按推荐度重排。`lanes: []` 表示无车道数据，P3 车道示意整组不出（灯环照常，且不降级成 T1-nav）；不许填假车道占位。
- v0 **每条车道只给一个方向**（单个 `dir`）。P3 既有车道单元是 68×100、箭头 44×64、每单元只画一个箭头；复合车道（如直行 + 右转）由地图 App 选一个对当前路线最关键的方向填入，v0 不做双箭头。
- **推荐车道**：数组非空时**至少一条** `recommended: true`；允许多条同时为 `true`（多车道推荐）。全为 `false` 视为非法，P3 车道组整组不出并计错误，不拿「全暗」冒充无推荐。
- 车道数量：0–5。P3 既有版式以 3–5 条居中于 1452（单元 68 / 间距 16 / 步进 84）；1–2 条也按居中排布，>5 条为非法，P3 车道组整组不出（不擅自截断）。
- 推荐车道亮（α 1.0）、非推荐车道压暗（α 0.30），沿用 `fs-info-layer` §4.2.2；该透明度由 P3 负责，地图 App 只给布尔值。

---

## 4. 红绿灯 `light`

`light` 是**已经归一化好的当前路口、当前目标方向那一盏灯**；`null` 表示无灯 / 无可靠灯 / 多方向无法收敛，P3 灯环整组不出（不留空环、灰灯、`--`）。原始多层多方向结构（`mTrafficLights → mCrossLights → mDirectionLights → mPeriodLights`）的展开与选路由地图 App 完成；多候选无法收敛时发 `null`，不许掷骰子。

| 字段名 | 类型 | 单位 | 取值域 | 必填 | 刷新频率 |
| --- | --- | --- | --- | --- | --- |
| `light` | object \| null | — | 见下；无灯为 `null` | 是 | 每帧携带（活跃 ≥10Hz） |
| `light.id` | string \| null | — | 1–64 字符；同一盏灯跨帧稳定 | 否（建议给，用于去重 / 调试） | 随帧携带；变化即发 |
| `light.colorCode` | int | — | `1`–`4`；`0` 为保留值，v0.1 生产端不得发送（码表见 §4.1） | 是（`light` 非 null 时） | 随帧携带；变化即发（≤100ms） |
| `light.color` | string | — | `R` / `Y` / `G` / `YB`（`*` 为保留值，v0.1 不发送），必须与 `colorCode` 一一对应 | 是（`light` 非 null 时） | 随帧携带；变化即发（≤100ms） |
| `light.dirCode` | int | — | `0`–`3`（S / L / R / U，见 §7.3） | 是（`light` 非 null 时） | 随帧携带；变化即发（≤100ms） |
| `light.remainSec` | int \| null | 秒（s） | `0`–`999`，或 `null`；不得为负 | 条件：有倒计时时必须为非负整数；无倒计时必须 `null`（判定见 §4.1.1）；`YB` 必须 `null` | 数字变化 ≥1Hz（每秒一跳）；随帧重发（≥10Hz 快照） |
| `light.endAt` | int64 \| null | ms（Unix epoch） | 13 位毫秒时间戳或 `null`；仅当 `remainSec` 为非负整数时应与 `ts + remainSec×1000` 相差 ≤2000ms，`remainSec` 为 `null` 时必须为 `null` | 否 | 随帧携带；变化即发 |
| `light.distM` | int \| null | 米（m） | `0`–`99999` 或 `null`；不得为负 | 否 | ≥10Hz（随帧） |

### 4.1 灯色码表（沿用 `hmi-baidu-guide-signals` §4.5 / `hmi-traffic-light-render` §3.1，不重编号）

| `colorCode` | `color` | 含义 | P3 画面 |
| --- | --- | --- | --- |
| 0 | `*` | **保留值**：未知 / 无灯；v0.1 生产端不得发送 | 接收端仅作兼容：视同 `light: null`，灯环整组不出；不作为验收必现项 |
| 1 | `R` | 红 | 红环 + `remainSec` 数字 + `红灯` 标签 |
| 2 | `Y` | 黄 | 黄环 + `黄灯` 标签；`remainSec` 非 `null` 时出数字，为 `null` 时按 §4.2 只出环与标签 |
| 3 | `G` | 绿 | 绿环 + `remainSec` 数字 + `绿灯` 标签 |
| 4 | `YB` | 黄闪 | 黄环 1Hz 明暗（亮 500ms / 暗 500ms），**不出数字**（`remainSec` 必须 `null`） |

#### 4.1.1 `remainSec` 何时为 `null`（v0.1 新增）

| 条件 | `remainSec` | 依据 / 说明 |
| --- | --- | --- |
| `colorCode=4`（`YB` 黄闪） | 必须 `null` | 黄闪无读秒，P3 1Hz 明暗 |
| 该灯无倒计时周期（原始 `mShowCountDown==true` 的周期为空） | 必须 `null`，即使原始 `mRemainSec` 有值 | 实测生产端源码：无 `mShowCountDown==true` 时强制置 `null`；v0 正文与 README 未写，本版补入 |
| `colorCode=2`（`Y`）该灯无读秒 | 允许 `null` | 实测 Y 4/4 帧为 `null`，App 侧说明「该灯无倒计时」；若该灯确有读秒，仍发整数 |
| 原始读秒缺失 / 非整数 / 负数 / 大于 `999` | 归一为 `null`；不得截断成 `999`、不得写 `0` | `0` 只在真实倒计时为 `0` 时使用 |
| `light: null` | 整组不出，无该字段 | — |

接收端兜底（三条同时生效）：

- `remainSec: null` 且 `color/colorCode` 有效 → 只出环 + 灯色标签，**不出数字、不画剩余弧**，不拿上一帧数字续命。
- 不得按 `color` 反推「该灯应该有几个数字」：`Y` 既有带读秒的灯也有不带的灯，一律以 `remainSec` 为准。
- 生产端不得用 `0`、`999`、`endAt` 补位来表达「无读秒」；接收端遇 `remainSec: null` 也不据 `endAt` 外推（见 §4.2）。

### 4.2 数字与倒计时口径

- **数字只认 `remainSec`**：整数秒、每秒一跳、1s 边界变化时发新帧；P3 不插值补帧、不做小数抖动，也不用 `endAt` 在本地外推。`remainSec = 0` 是有效值（照常显示 `0`），不得用 `0` 表示未知；未知就是 `null`，`null` 时只出环与灯色标签、不出数字。
- **`endAt` 只做旁证**：v0 中 P3 **不使用 `endAt` 驱动显示或超时**（沿用 `hmi-traffic-light-render` §3.2 的 caps 纪律）；若提供，必须为 epoch 毫秒，且与 `remainSec` 一致（容差 ±2000ms）。不一致时接收端忽略该帧的 `endAt` 并记日志，不拒整帧、不改数字。`endAt` 与 `remainSec` 都为 `null` 时按「无倒计时」处理。
- **`distM` 只做记录**：v0 中 P3 不上屏、不参与选灯；若提供必须是整数米，未知传 `null`。不得用 `0` 表示未知。
- **无倒计时但灯色有效**：`light` 非 null、`color` 有效、`remainSec: null` → 只出环 + 灯色标签，不出数字、不画剩余弧（P3 当前口径）。
- **多路口 / 多方向**：地图 App 必须只推当前路口、当前目标方向这一盏；`isCurCross`、`mTargetDirection` 等原始布尔语义未实证时，按 `hmi-traffic-light-render` §2 的保守规则收敛不了就发 `null`，不拿错方向绿灯骗人。

---

## 5. 时间戳、序号与超时降级

### 5.1 时间戳与去重

- `ts` 是生产者发送该帧时的 Unix epoch 毫秒（13 位整数）。**接收端超时判定以本机单调时钟的「收到时刻」为准**，不用 `ts` 直接做墙钟差，避免车机与地图 App 时钟漂移误判；`ts` 用于排序、关联与日志。若本机墙钟与 `ts` 差 >5000ms，日志打 `clock-skew`，但不阻止渲染、不影响超时。
- `seq` 是**会话级**序号，不是全局序号：同一生产者进程内每帧 +1、从 `1` 开始；进程重启（或等价的重建会话）后允许从 `1` 重计，此时 `ts` 必须大于上一会话最后一帧。跨会话不要求、也不保证递增。
- 接收端判定：`seq <= lastSeq` **且** `ts <= lastTs` 视为重复 / 乱序，丢弃；若 `seq` 回退但 `ts > lastTs`，判为新会话，重锁序号、日志打 `seq-reset`、按新包处理（不得因 `seq` 回退持续丢帧）。
- 统计口径：`seq_monotonic_violations` 只统计**同一会话内** `seq` 未严格 +1（漏号 / 重号 / 倒退）的次数；会话切换导致的回退不计入，另记 `seq_resets`。实测样例 `234→157`（`ts +309,290ms`）属重启回退，计入 `seq_resets`、不计 `seq_monotonic_violations`，故 `violations=0` 与回退并不矛盾。
- 任意一帧被接受（路径、格式合法）都刷新超时截止点：`deadline = rxMono + 1500ms`。`age > 1500ms` 即判定 `stale`（等于 1500ms 仍有效）。

### 5.2 超过 1.5s 未更新：如何退场

**总原则：1.5s 超时只触发「有顺序的退场」，绝不硬切、不黑场、不闪白、不先清空再补。** 退场复用 P3 v10.1 既有迁移表，不新造动画时间线：

| 当前画面 | 超过 1500ms 无新帧后的动作 | 时长 / 说明 |
| --- | --- | --- |
| **T1-nav / T1-cruise（无歌词）** | 进入既有 **T1→T0** 迁移：导航组（卡框 / 车道示意 / 灯环 + 标签）`translateX 0→+240`、α→0；微地图 / 灯环 α→0；时间从左侧缩放 + 位移归中至 2016 | 导航组 **300ms** 退净；微地图 / 灯环 240 / 260ms；时间 **1840ms** 起 140ms；总 **1980ms** |
| **T2（有歌词）** | 导航组（驾驶位卡框 / 车道示意 / 灯环）α→0，位移 0；歌词、下一句、音乐翼、右座舱翼一律不动，保持 T2 | **240ms** 元素淡出（沿用元素淡出档），不触发 T0 |
| **T0 / idle** | 无可见变化，仅日志记 `stale` | 0ms；不闪任何元素 |
| **独立红绿灯车道（既有 v1 light 契约）** | 1.5s 仅标记 `stale` 并冻结数字、不再采用新数据；到 **3s** 仍无新包才按既有 `hidden / stale` 退场 | **200ms 透明度收掉**；沿用 `hmi-traffic-light-render` §5，本契约不改写（见 §13 取舍 2） |

补充规则：

- **组级缺数（流未断）**：流仍在 ≥10Hz 更新，但某一组缺失时，只收该组，不触发整体超时：
  - `navigating` 下 `turn: null` → 导航卡整组淡出（240ms），车道 / 灯环不受影响；
  - `lanes: []` → 车道示意整组淡出（240ms），灯环照常，不降级成 T1-nav；
  - `light: null`（含未知 / 越界 / 多候选收敛失败，v0.1 一律归为 `null`，不发 `colorCode=0`）→ 灯环整组淡出（240ms），卡框 / 车道照常。
- **恢复（超时后退场期间或退场后新帧到达）**：不得从当前中间帧瞬移回 T1。若退场动画还在走，先让当前退场走完，再按既有入场路径重新进入（T2 导航组 300ms 淡入；T1 走 **T0→T1 1840ms**，卡框 340ms / 车道 570ms / 灯环 640ms / 微地图 680ms 入场）。全程仍受位移 ≤40px/帧、Δα ≤0.12、交叠窗 ≥60ms 约束。
- **禁止项**：超时后显示 `0`、`--`、`未知`、灰灯、空心跳圆环、骨架、保留上一帧数字续命；把传输超时当作用户结束导航写入状态日志（应区分 `signal-timeout` 与真实 `idle`）。
- **在途迁移不叠加新迁移**：若 T0→T1 的 1840ms 还没走完就超时，从当前帧实际值继续向 T0 收敛（沿用 L2 类「不取消在途迁移」的连续性纪律），不跳帧、不瞬移。

---

## 6. 坐标系、距离与时间单位

| 项 | 约定 |
| --- | --- |
| 坐标系 | v0 四组数据**不包含任何坐标字段**，P3 渲染也不消费坐标。地图 App 若在调试日志 / 未来扩展字段里携带经纬度，一律 **GCJ-02**（十进制度），不带 WGS-84 / BD-09；中国境内自检 lat 18–54、lon 73–135。原始 `GeoPoint` 若含 gcjll / wgsll / bdll / bdmc 多套点，由地图 App 取 / 转成 GCJ-02 后再输出 |
| 距离 | 统一 **米（m）**、整数（字段名带 `M` 后缀）；取值 0–99999；0 只在真实距离为 0 时使用，未知用 `null`（转向组则整组 `null`）；不得传 km、float、cm、dm。P3 显示转向距离时按 5m 逐跳量化，`light.distM` v0 不上屏 |
| 时间戳 | `ts`、`endAt` 用 **Unix epoch 毫秒**（13 位）；`ttlMs` 用毫秒；`remainSec` 用整数秒 |
| 字符串 | UTF-8；`turn.roadName` 不超过 32 个 Unicode 字符；禁止控制字符与换行；不得用空串、`--`、`未知` 占位 |
| 朝向 | 四向语义统一为：直行 `straight` / 左转 `left` / 右转 `right` / 掉头 `uturn`；红绿灯 `dirCode` 对应 0 / 1 / 2 / 3（S / L / R / U），见 §7.3 |

---

## 7. 方向码与灯色码对照（供联调，不重编号）

### 7.1 `turn.type` / `lanes[].dir`

| 语义 | 取值 |
| --- | --- |
| 直行 | `straight` |
| 左转 | `left` |
| 右转 | `right` |
| 掉头 | `uturn` |

### 7.2 红绿灯 `colorCode` / `color`

见 §4.1；校验规则：`colorCode` 与 `color` 必须一致（`1/R`、`2/Y`、`3/G`、`4/YB`），不一致按非法帧处理（该帧 `light` 视为 `null` 并计错误），不得只信其中一个。`0/*` 为保留值、生产端不发，接收端仅作兼容映射为 `light: null`。

### 7.3 红绿灯 `dirCode`（沿用 `hmi-baidu-guide-signals` §4.5）

| `dirCode` | 码 | 语义 | 对应 §7.1 |
| --- | --- | --- | --- |
| 0 | `S` | 直行 | `straight` |
| 1 | `L` | 左转 | `left` |
| 2 | `R` | 右转 | `right` |
| 3 | `U` | 掉头 | `uturn` |

---

## 8. 频率建议（≥10Hz）

| 场景 | 发送频率 | 说明 |
| --- | --- | --- |
| `navigating` / `cruise` | **≥10Hz，推荐 10Hz（100ms 一帧）**，允许区间 10–20Hz | 每帧都是全量快照；语义变化必须 ≤100ms 内体现（可在下一 100ms 帧体现；若变化刚错过节拍，立即补发一帧）。单帧间隔 P95 ≤150ms、最大 ≤500ms，绝不允许 >1500ms（否则触发超时退场） |
| `idle` | **1Hz 心跳**（建议 1000ms，最大间隔 ≤1500ms） | 空载也要发心跳，让接收端区分「空闲」与「断流」；`idle` 帧仍带 `v/ts/seq/ttlMs/guideState=idle/turn=null/lanes=[]/light=null` |
| 任意状态变化 | 立即发一帧（≤100ms） | 状态切换、灯色跳变、转向变化不等待下一次节拍 |
| 上限 | 推荐 ≤20Hz，硬上限 50Hz | 超过硬上限接收端日志告警并按需抽样；不得在一行 NDJSON 里塞多帧 |

- 为什么 ≥10Hz：距离需要连续收敛，推荐车道与灯色要在 100ms 内跟上路口变化；P3 60fps 的转场由 P3 自己插值，不依赖地图 App 给 60Hz。
- 带宽量级：单帧典型 0.5–1KB，10Hz ≈ 5–10KB/s，loopback / 进程内通道无压力。

---

## 9. 示例 JSON

以下四帧均为**合法完整快照**（文档里为可读性换行；走 TCP NDJSON 时必须压成单行 + `\n`）。

### 9.1 导航中（`navigating`：右转 266m、3 车道推荐 2/3、绿灯 9s）

```json
{
  "v": 0,
  "ts": 1765700000123,
  "seq": 8421,
  "ttlMs": 1500,
  "guideState": "navigating",
  "turn": {
    "type": "right",
    "distanceM": 266,
    "roadName": "星澜路"
  },
  "lanes": [
    { "dir": "straight", "recommended": false },
    { "dir": "straight", "recommended": true },
    { "dir": "right", "recommended": true }
  ],
  "light": {
    "id": "L8821",
    "colorCode": 3,
    "color": "G",
    "dirCode": 2,
    "remainSec": 9,
    "endAt": 1765700009123,
    "distM": 210
  }
}
```

### 9.2 巡航中（`cruise`：无转向卡、3 车道推荐中间、绿灯 6s）

```json
{
  "v": 0,
  "ts": 1765700000223,
  "seq": 8422,
  "ttlMs": 1500,
  "guideState": "cruise",
  "turn": null,
  "lanes": [
    { "dir": "straight", "recommended": false },
    { "dir": "straight", "recommended": true },
    { "dir": "straight", "recommended": false }
  ],
  "light": {
    "id": "L8821",
    "colorCode": 3,
    "color": "G",
    "dirCode": 0,
    "remainSec": 6,
    "endAt": 1765700006223,
    "distM": 180
  }
}
```

### 9.3 红灯倒计时（`navigating`：左转 180m、红灯 23s）

```json
{
  "v": 0,
  "ts": 1765700001323,
  "seq": 8431,
  "ttlMs": 1500,
  "guideState": "navigating",
  "turn": {
    "type": "left",
    "distanceM": 180,
    "roadName": "星澜路"
  },
  "lanes": [
    { "dir": "left", "recommended": true },
    { "dir": "straight", "recommended": false },
    { "dir": "straight", "recommended": false }
  ],
  "light": {
    "id": "L8821",
    "colorCode": 1,
    "color": "R",
    "dirCode": 1,
    "remainSec": 23,
    "endAt": 1765700024323,
    "distM": 96
  }
}
```

### 9.4 补充：idle 心跳帧（1Hz，空组用 `null` / `[]`）

```json
{
  "v": 0,
  "ts": 1765700002000,
  "seq": 8440,
  "ttlMs": 1500,
  "guideState": "idle",
  "turn": null,
  "lanes": [],
  "light": null
}
```

> 反例（不要发）：`turn: { "type": "unknown", "distanceM": 0, "roadName": "" }`、`lanes: [{ "dir": "straight", "recommended": false }]`（无推荐）、`light: { "colorCode": 1, "color": "G", ... }`（码色不一致）、`remainSec: 0` 冒充未知、`endAt` 用 10 位秒、`distanceM` 用 km。

---

## 10. 调试通道建议

生产链路不变（沿用 `hmi-baidu-guide-signals` §6 / `hmi-traffic-light-render` §1）：路线 A 走进程内 `@JavascriptInterface`，路线 B 走 abstract LocalSocket，载荷都是本契约 JSON。**下面两条只用于联调 / 注入 / 录制，不替代生产通道。**

### 10.1 本地广播（最快手工注入）

| 项 | 约定 |
| --- | --- |
| action | `com.avatr06.hub.action.NAV_SIGNAL_V0` |
| 目标包 | 显式 `setPackage("com.avatr06.hub")`（adb 加 `-p com.avatr06.hub`），不发明文全局广播 |
| extra | `json`：完整单帧 JSON 字符串（与 §9 同结构） |
| 接收端 | 仅 debug 构建动态注册；生产包不注册、不监听 |
| 限制 | 仅限调试 / 低频率试帧；Android 8+ 后台广播限制与无背压问题，不作为生产推送通道 |

```bash
adb shell am broadcast -a com.avatr06.hub.action.NAV_SIGNAL_V0 -p com.avatr06.hub --es json '{"v":0,"ts":1765700002000,"seq":8440,"ttlMs":1500,"guideState":"idle","turn":null,"lanes":[],"light":null}'
```

### 10.2 本地 TCP（推荐用于地图 App 联调与录包）

| 项 | 约定 |
| --- | --- |
| 地址 | `127.0.0.1:47600`（只绑 loopback，禁止 `0.0.0.0`） |
| 端口号约定 | **`port = 47600 + 契约版本号`**：v0 → **47600**，v1 → 47601；47600–47699 预留给本契约调试，避开 5555（adb）、16416 / 7555 / 5556 / 16384（MuMu 实例）、8000 / 8080 |
| 角色 | **我们侧（接收端）监听**；地图 App 作为客户端连接；同一时刻只保留一个活跃生产者，新连接替换旧连接（旧连接关闭） |
| 帧格式 | **NDJSON**：UTF-8 无 BOM，一行一个完整 JSON 帧，`\n` 结尾；禁止一行多帧、禁止 pretty-print 多行、禁止 BOM；单行 ≤16KB |
| 连接行为 | 连接断开后 500ms–2000ms 重连；重连后只发**最新一帧快照**，不补发历史帧；无应用层 ACK（v0） |
| 错误处理 | 非法行丢弃并计数，日志 tag `NAV_SIGNAL_V0`；不因单行坏数据断开连接 |
| 主机侧注入 | 如从 PC 注入：`adb forward tcp:47600 tcp:47600` 后用 `nc 127.0.0.1 47600` 逐行喂 §9 单行 JSON |

### 10.3 日志 tag

接收端统一 tag **`NAV_SIGNAL_V0`**，至少打印：连接 / 断开、坏帧计数、`seq-reset`、`clock-skew`、`stale`（含超时毫秒）、`state-flap`。地图 App 侧调试日志建议同名 tag 或前缀 `NAV_SIGNAL_V0/`，便于同屏抓取。

---

## 11. 地图 App 侧自查清单

**协议与信封**

- [ ] 每帧是单个 JSON 对象，含 `v=0`、`ts`（13 位 epoch ms）、`seq`（会话内逐帧 +1）、`ttlMs=1500`、`guideState`、`turn`、`lanes`、`light` 八个顶层字段，缺一不可。
- [ ] 每帧是全量快照，不做差量；字段缺失一律 `null` / `[]`，没有 `0`、`""`、`--`、`未知` 占位。
- [ ] `timestamp` 取发送瞬间的 `System.currentTimeMillis()`（或等价 epoch ms），不是启动毫秒 / 开机时钟 / 10 位秒。
- [ ] `seq` 在**同一会话内**逐帧 +1，不跳回；进程重启后从 `1` 重计且 `ts` 必须更大（会话级，不要求跨重启递增）。

**导航状态**

- [ ] `guideState` 只取 `idle` / `navigating` / `cruise`，绝不以 `turn:null` 代替 `cruise`，也不让接收端靠距离 / 车速推断。
- [ ] `idle` 时 `turn=null, lanes=[], light=null`；`cruise` 时 `turn=null`；`navigating` 时 `turn` 应为非空对象，仅映射失败 / 距离或路名缺失时整组 `null`（不画半卡，也不改判 `cruise`）。
- [ ] 状态切换做了去抖（真实变化稳定 ≥500ms），GPS 抖动不产生 1s 内来回翻转。

**转向指引**

- [ ] `turn.type` 只取 `straight` / `left` / `right` / `uturn`；不支持的转向映射后仍无法表达时整组发 `null`，不发 `unknown`。
- [ ] `turn.distanceM` 是到**下一个转向动作**的整数米、0–99999、四舍五入到 1m；不是最近路口、不是 `remainDistance`；不是 km / 浮点 / 厘米；未知不传 `0`，取不到整组 `null`。
- [ ] `turn.roadName` 是屏幕应显示的目标道路名，非空、≤32 字符、无换行。
- [ ] 三项中任一项拿不到值 → 整组 `turn: null`（不画半张卡）。

**车道**

- [ ] `lanes` 按驾驶员视角从左到右排列，长度 0–5；无数据发 `[]`，不造假车道。
- [ ] 每条车道 `dir` 只取四向之一；复合车道已按当前路线选主方向（v0 不支持双箭头）。
- [ ] 非空 `lanes` 至少有一条 `recommended: true`；`recommended` 是布尔值不是数字 / 字符串。
- [ ] 车道数 >5 的情况已处理为不发非法数组（或按 0–5 输出，不硬塞）。

**红绿灯**

- [ ] `light` 是当前路口、当前目标方向那一盏；无灯 / 不可信 / 多方向收敛不了发 `null`，不猜。
- [ ] `colorCode` 与 `color` 严格按 §4.1 对应；**只发 1–4**（1/R、2/Y、3/G、4/YB），`0/*` 为保留值不发送，未知 / 越界一律 `light: null`，不出现码色错配。
- [ ] `dirCode` 取 0–3（S/L/R/U）；不把 `turn.type` 字符串塞进 `dirCode`。
- [ ] `remainSec` 为整数秒 0–999 或 `null`；`0` 仅在真实为 0 时发送；`YB` 恒 `null`；无倒计时周期（`mShowCountDown` 无 `true`）必须 `null`；不得以 `0` / `999` 冒充未知（判定与兜底见 §4.1.1）。
- [ ] 若提供 `endAt`：13 位 epoch ms，且与 `ts + remainSec×1000` 差 ≤2000ms；不提供就 `null`。
- [ ] 若提供 `distM`：整数米 0–99999；不把 `distM` 当公里或秒。
- [ ] 无倒计时（`remainSec: null`）时仍保留有效 `color/colorCode/dirCode`，让 P3 只出环与标签。

**频率与超时**

- [ ] `navigating` / `cruise` 持续 **≥10Hz**（推荐 10Hz），任意语义变化 ≤100ms 内发出；单帧间隔最大 ≤500ms。
- [ ] `idle` 以 1Hz 心跳发送，最大间隔 ≤1500ms。
- [ ] 断流 / 退出时直接停止推送（让接收端按 1500ms 退场），不连续补发旧帧、不把旧帧改成当前时间戳续命。
- [ ] 地图 App 恢复后只发最新快照；不补发断流期间积压的旧帧。

**单位、坐标与通道**

- [ ] 所有距离为米、所有时间戳为毫秒、`remainSec` 为秒。
- [ ] 调试日志里若含经纬度为 GCJ-02；无 WGS-84 / BD-09 混入。
- [ ] 联调 TCP 只连 `127.0.0.1:47600`（v0），NDJSON 单行 `\n` 结尾，UTF-8，无 BOM，单行 ≤16KB；断线 0.5–2s 重连。
- [ ] 广播仅在 debug 构建 / 联调使用 action `com.avatr06.hub.action.NAV_SIGNAL_V0` 且显式指定包 `com.avatr06.hub`。

---

## 12. 我们侧验收入口

### 12.1 入口与提测包

- **实时联调入口**：我们侧接收端监听 `127.0.0.1:47600`（v0）；地图 App 连接后直接按 §9 结构推流。录到的原始帧由我们落盘到设备路径 `/data/local/tmp/avatr06/nav-signal-v0/<case>.ndjson`。
- **离线提测包目录**：`nav-signal-v0-<YYYYMMDD>/`，至少包含 4 个 NDJSON + 1 个 `meta.json`（每行一帧、无 pretty-print）：

| 文件 | 内容要求 |
| --- | --- |
| `01-nav.ndjson` | `navigating` 连续 ≥30s：至少覆盖一次转向切换、3–5 车道推荐变化、至少一个路口灯色 / 倒计时 |
| `02-cruise.ndjson` | `cruise` 连续 ≥30s：`turn` 恒为 `null`，有车道 / 灯则带出；无数据允许空组 |
| `03-red-light.ndjson` | 红灯倒计时（或黄灯 / 绿灯）完整读秒 ≥15s，覆盖 `remainSec` 递减到 0 或灯色切换 |
| `04-timeout.ndjson` | `navigating` 推送 ≥5s → 停止推流 >2s（测 1500ms 退场）→ 恢复推流 ≥5s（测恢复）；另可附 idle 心跳段 |

`meta.json`（最小字段）：

```json
{
  "contract": "nav-signal/v0",
  "app": "本地地图 App 名称",
  "appVersion": "x.y.z",
  "device": "车机/模拟器标识",
  "route": "测试路段说明",
  "coordinateSystem": "GCJ-02",
  "capturedAt": "2026-12-16T10:00:00+08:00",
  "source": "real-device | mock-gps | simulator",
  "notes": "已知偏差或未覆盖项"
}
```

### 12.2 验收判据（我们侧逐项过）

| # | 验收项 | 判据 | 方法 |
| --- | --- | --- | --- |
| 1 | 格式与完整性 | 100% 行可解析；8 个顶层字段齐全；码色 / 枚举 / 单位合法；无非法占位 | 逐行 JSON 校验 + 字段检查 |
| 2 | 频率 | `navigating` / `cruise` 实测 ≥10Hz，P95 间隔 ≤150ms，最大 ≤500ms；`idle` 心跳间隔 ≤1500ms | 按 `ts` 与本机收到时刻双算 |
| 3 | 序号与时序 | 同一会话内 `seq` 逐帧 +1；重复 / 乱序包不引发画面回跳；会话重启（`seq` 回退且 `ts` 更大）有 `seq-reset` 日志，计入 `seq_resets`；`seq_monotonic_violations` 只统计会话内断点 | 抓包回放 + 会话切分复算 |
| 4 | 状态合法 | `idle` / `navigating` / `cruise` 约束全部满足；不出现本地推断；状态去抖通过 | 字段检查 + 日志 |
| 5 | 数据正确 | 转向类型 / 路名、车道数与顺序、推荐车道、灯色 / 方向 / 倒计时与地图 App 界面或路侧实景一致（倒计时差 ≤1s）；`distanceM` 与 App 同刻转向距离差 ≤10m（若界面给的是 `remainDistance`，只作旁证、不作判据）；`remainSec: null` 与界面「无读秒」一致 | 同屏录屏对照 + 同刻帧抓取 |
| 6 | 1500ms 超时退场 | 断流 >1500ms 触发退场；T1 走既有 T1→T0 总 1980ms，T2 导航组 240ms 淡出且歌词不动；独立红绿灯车道按 3s / 200ms；全程无硬切 | 60fps 抽帧：相邻帧位移 ≤40px、Δα ≤0.12、有交叠窗、z 层不变 |
| 7 | 恢复 | 断流后新帧到达不从中间帧瞬移；退场走完后按 T0→T1 1840ms 或 T2 300ms 淡入重新进入 | 60fps 回放 |
| 8 | 缺组行为 | `turn:null` / `lanes:[]` / `light:null` 只收对应组，无占位框、无灰灯、无 `--`、无假数据，不降级成 T1-nav | 定向注入四组缺失帧 |
| 9 | 视觉与冻结值 | 卡框 / 车道 / 灯环落在 P3 v10.1 既有坐标与轨道；4032×284、60fps、时间轴与事件包络未被改动；字号 / 语义色不新增 | 静帧 + 逐帧核对 |
| 10 | 构建 | 仓库条目入库后 `node scripts/build.mjs` 通过，站点索引与 `llms.txt` 正常重生成 | 本地构建（仅我们侧入库时） |

> #5 的 `distanceM` 同屏差值判据当前**未通过**：实测 71m vs 界面 13m（差 58m），在实车同屏定档前按 §15.2 挂起，不得据此判验收通过。

**不通过即打回**：任一硬切（位移 >40px/帧、Δα >0.12、空场后弹出）、任一组用 `0` / 假数据占位、`guideState` 缺失导致误判、断流 1.5s 后无退场动作或直接消失、倒计时与实景 / App 差 >1s。

---

## 13. 取舍说明（与既有规格冲突时的裁决依据）

> 原则：冲突以现有规格为准；新契约只定义地图 App → 我们的上游信号层，不推翻既有 P3 v10.1 与红绿灯 v1 载荷。

1. **状态字段名与枚举用 `guideState` + `idle / navigating / cruise`，而不是用户口语的 `nav`**。既有 `fs-info-layer` §3/§8 已锁 `guideState` 字段名与 `cruise` / `navigating` 枚举，且要求取不到时 fallback nav；本契约沿用字段名与 `navigating` 拼写，只补显式 `idle`。代价：地图 App 不能写 `"nav"`；收益：接收端无需改既有接口契约。
2. **超时 1.5s 与红绿灯独立车道 3s 并存，分层处理**。用户要求 1500ms 退场，而 `hmi-traffic-light-render` §5 明确独立红绿灯车道超过 3s 才 `hidden / stale`（200ms 淡出）。裁决：本契约的 1500ms 是**统一信号帧 TTL**，超时触发 P3 信息层按既有 T1→T0（1980ms）或 T2 导航组淡出（240ms）退场；**独立红绿灯 v1 契约保持 3s 阈值与 200ms 淡出不动**，1.5s 只标记 stale 并冻结。影响：P3 统一层不会出现「灯环 1.5s 先于整层消失」的悬空元素，既有红绿灯 v1 验收不被推翻。
3. **转向类型只用四向字符串，v0 不支持复合转向**。既有百度 `turnKind` / `turnKindType` 与四向码的映射尚未实证（`hmi-traffic-light-render` §7.10），且 P3 只有单箭头位；v0 锁定 `straight / left / right / uturn`，映射不了就 `turn: null` 让卡片整组不出。代价：环岛 / 匝道 / 复合转向 v0 无卡；收益：不画错箭头、不动现有字号与箭头资产。
4. **车道每条只给一个 `dir` + `recommended`，不沿用「`directionList` 多方向 + `valid`」占位**。P3 既有单元 68×100、箭头 44×64，只画单箭头；v0 用 `dir`（四向之一）+ `recommended`（布尔）直接对应「推荐亮 1.0 / 非推荐 0.30」。代价：复合车道信息被折叠为一个主方向；收益：不发明双箭头版式，不新增字号 / 尺寸档。多条推荐允许，全不推荐视为非法并整组不出。
5. **红绿灯只传归一化后的单灯 `light`，不传原始四层数组 / `isCurCross` / `mCrossIndex`**。选路口与选方向是地图 App 的归一化职责（按 `hmi-traffic-light-render` §2 的保守规则），收敛不了发 `null`。`colorCode / color / dirCode / remainSec` 完全沿用既有码表与字段名，不另造 `phase` / `direction` 字符串；避免与既有契约 v1 双轨。
6. **倒计时只认 `remainSec`，不用 `endAt` 本地外推**。`hmi-nav-light-source` §6 曾写「`endAt - now` 本地外推」，但更具体、更晚的 `hmi-traffic-light-render` §3.2 明确在基准探针确认前禁用 `endAt`、数字逐秒跳不插值；按「冲突以现有规格为准」，v0 采用后者：`remainSec` 1s 逐跳，`endAt` 仅作可选旁证且与 `remainSec` 容差 ±2000ms 校验，P3 v0 不消费。代价：丢一帧时数字不会本地平滑外推，靠 ≥10Hz 持续快照补上；收益：不出现比真实读秒快 / 慢一拍的假数字。
7. **距离统一米、坐标统一 GCJ-02，但 v0 上屏不消费 `distM` / 不消费坐标**。`hmi-nav-light-source` §6 硬规则是米与 GCJ-02；`hmi-traffic-light-render` 因探针未完成保留 `distRaw/endAtRaw` 的 `caps=false`。v0 在**生产侧**把单位归一为整数米 / epoch ms，接收侧仍遵守既有 caps 纪律：`light.distM`、`light.endAt` 只记录不上屏、不驱动倒计时；四组字段本身不需要经纬度，故 v0 不设坐标字段，仅规定调试 / 未来扩展若带坐标必须 GCJ-02。
8. **`turn.roadName` 按展示语义定义，而不是照抄某个原始字段**。`hmi-baidu-guide-signals` §5.1 只实证了 `roadName` / `nextRoadName` 字段存在，未实证哪个对应卡面路名行；v0 直接约定「导航卡路名行应显示的目标道路名」，把选字段责任留给最清楚地图语义的地图 App，避免我们猜错路名。
9. **调试通道广播 / TCP 只作联调，生产通道不动**。`hmi-baidu-guide-signals` §6 明确不用广播做生产（Android 8 后台广播限制、无背压），走 abstract LocalSocket；本契约保留生产路线 A（JavascriptInterface）/ 路线 B（LocalSocket），新增本地广播 action `com.avatr06.hub.action.NAV_SIGNAL_V0` 与 loopback TCP `127.0.0.1:47600`（`47600+版本`，避开 adb 5555 与 MuMu 端口）仅用于联调 / 注入 / 录包。广播只在 debug 构建动态注册。
10. **版本号独立为 v0，不复用红绿灯载荷的 `v: 1`**。`hmi-traffic-light-render` §6.1 的 `v:1` 是「归一化器 → 渲染层」的下游红绿灯载荷；本契约是「地图 App → 归一化器」的上游全量信号，两者分层、独立演进，接收端做 v0→渲染载荷的映射。影响：不要拿本契约直接替换现有红绿灯 v1 载荷，也不要求现有渲染层读 v0 字段。
11. **超时恢复采用「走完当前退场再重新入场」，不在退场中间反向瞬移**。既有 P3 第一法则要求无硬切、不跳帧；若超时退场中途新帧到达就立刻切回 T1，会在中间帧产生大位移 / 透明度跳变。v0 选择等当前退场完成，再走既有 T0→T1 1840ms（或 T2 300ms 淡入）。代价：短时抖动后恢复要等退场 + 入场，视觉上慢约 1–2s；收益：严格守住「硬切即不合格」。
12. **`idle` 用 1Hz 心跳而不是持续 10Hz 空载**。用户要求频率建议 ≥10Hz，那是对有业务数据的 `navigating` / `cruise`；`idle` 无任何视觉负载，1Hz 心跳（≤1500ms）既足以区分「空闲」与「断流」，又不浪费带宽与唤醒。任何状态变化仍要求 ≤100ms 立即发帧。

---

## 14. 与既有条目的关系

- `fs-info-layer`（v10.1）：四态定义、T0↔T1 / T1-nav↔T1-cruise 迁移时长、坐标与字号、缺数整层不出、`guideState` 接口项；本文只定义上游信号，不改其坐标、迁移与冻结值。
- `hmi-baidu-guide-signals`：回调 / 字段 / 四层结构 / 颜色码 / 方向码实证；本文码表与原始字段语义来自该条目。
- `hmi-traffic-light-render`：红绿灯归一化选路、`hidden` reason 表、3s stale / 200ms 淡出、caps 纪律；本文保持其 v1 载荷与独立车道规则不变，只规定地图 App 侧输入。
- `hmi-nav-light-source`：统一契约硬规则（`idle` + 空数组、未知传 null、GCJ-02、米 / 秒）；本文在其基础上补齐四组字段表、1.5s 退场、调试通道与验收清单。

---

## 15. 已知缺口（v0.1 核验，2026-12-16）

> 本节只记录**数据侧没覆盖到**与**尚未关闭的验收项**，不改任何契约条款。契约层面的 5 处矛盾已在正文修完（对照见 §16 与 `docs/changes/20261214-nav-contract.md`）；下列缺口属「探针包没录到 / 没采到」，既不能据此判定契约错误，也不能据此判定已验收。

### 15.1 数据侧未覆盖（不是契约问题）

| # | 实测 | 影响 | 关闭条件 |
| --- | --- | --- | --- |
| D1 | `lanes` 非空帧数 **0**（19 帧样例全 `[]`；94,216 帧统计 `lanes_nonempty_frames=0`；`onLaneInfoUpdated` 全程未触发） | 车道顺序、`recommended`、>5 丢弃、复合车道折叠均未验 | 补一段真实多车道路口录制（≥30s，含 3–5 车道与推荐变化） |
| D2 | `cruise` 帧数 **0**（样例与统计均为 0；`isCruise()` 恒 false） | `cruise` 下 `turn=null`、巡航班灯 / 车道通道未验 | 补巡航录制（≥30s），并实车确认 cruise 判据 |
| D3 | `navigating→idle` 迁移**未出现**（样例只有 `idle→navigating`，间隔 19 分钟） | 500ms 去抖、切换时延、结束导航的退场未验 | 补「导航中→结束导航」连续录制 |
| D4 | `G` 灯读数**不动**（4 帧约 302ms 恒 `106`；`R` 恒 `2`） | `remainSec` 1Hz 递减、到 0、灯色切换均未验 | 补 ≥15s 连续读秒录制（`03-red-light.ndjson`） |
| D5 | `endAt` **全为 `null`**（16/16 灯帧；生产端硬编码 `null`） | `endAt` 非空及与 `ts+remainSec×1000` 的 ±2000ms 关系无样本 | v0 不消费；将来若启用需改包后另验 |

其余同批未覆盖（同属数据侧）：`turn.type` 仅见 `uturn`，`turn:null` 分支与 `roadName` 截断 / 清洗未触发；`dirCode` 仅见 0；`colorCode=0/*` 从未出现（v0.1 已降为保留值）；`remainSec=0` / 大于 `999` 未出现；`distM` 边界未验；1500ms 超时退场与恢复无录制；`stats.json` 的 p95 / max 与全量分布未独立复算（原始 94,216 帧未随包提供）。

### 15.2 待定档（语义 / 实车）

- `turn.distanceM`：71m vs App 界面 13m（见 §2），需实车同屏定档；未定档前按 §12.2 #5 挂起。
- `isLightCruise` 能否作为 `cruise` 的兜底判据（README 称仅打日志，源码实际参与判定）；实车巡航未验前不得仅凭该标志报 `cruise`。
- `Y` 灯是否始终无读秒（样例 4/4 无），需更多灯型覆盖。
- `RIGHT_BACK` 映射到 `uturn` 的语义是否成立。

---

## 16. 修订记录

| 版本 | 日期 | 改动 | 依据 |
| --- | --- | --- | --- |
| v0 | 2026-12-16 | 首版（信封 / 四组字段 / 超时退场 / 调试通道 / 验收） | — |
| v0.1 | 2026-12-16 | 5 处口径修订：① `turn` 在 `navigating` 下允许整组 `null`；② `distanceM` 明确单位、四舍五入与「下一个转向动作」指向；③ `Y` 灯 `remainSec` 允许 `null` 并给判定与兜底（§4.1.1）；④ `colorCode=0/*` 降为保留值、不参与判定；⑤ `seq` 明确会话级与重置条件。另新增 §15「已知缺口」 | 2026-12-16 探针包核验（`navsignal-v0-audit-20261216.md`）；逐条对照 `docs/changes/20261214-nav-contract.md` |
