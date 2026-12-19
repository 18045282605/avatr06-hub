# VehState v2 · 双屏联动契约（v2.1 收口版 · 2026-12-18）

| 项 | 值 |
| --- | --- |
| 版本 | **v2.1**（相对 v2：只改文件头与同步规则，**正文零改动**） |
| 权威源 | 本文件（hub `docs/vehstate-linkage-contract-v2.md`） |
| 镜像 | surge `docs/双屏联动契约_VehState_v2.md`（逐字同正文） |
| 基线提交 | hub `bf6f332`（2026-12-18 16:22） |
| 正文校验 | `BODY-SHA256` = `fa36587be4c19470921b2da2e052d1618c17c3434b8f8f67ae0b6050747806d9`（下方 `<!-- BODY-START -->` 之后到文末） |

**同步规则**

1. 只改 hub 侧 → 走 PR；合并后再把正文同步到 surge 镜像，同一轮内两侧 `BODY-SHA256` 必须相等。
2. 镜像侧禁止独立改正文；确需改，先在 hub 提 PR，再回灌。
3. 校验：`sed -n '/BODY-START/,$p' <file> | tail -n +2 | sha256sum`。
4. 文件头允许两侧仅「权威源 / 镜像」两行取值不同，其余必须一致。
5. 两侧 hash 不等即视为契约破裂：以 hub 为准，镜像侧整段覆盖重写，不得手工合并。

<!-- BODY-START -->

## 1. 边界与时钟域

- 单一写入口：主屏 `:app` 进程的 `VehState`（surge）；远端 `:cluster` 与 hub 信息层只读快照。
- 快照 JSON schema `v = 2`，AIDL `apiVersion = 2`（只读订阅，无车控写方法）。
- **时钟域**：`clockDomain = "elapsedRealtime"`。所有 `*Mono`、`chargingChangedAt`、`wakeEpoch`、`monoMs` 均为 `SystemClock.elapsedRealtime()`（Android 全进程同一单调时钟，跨进程无需校准）。
- 浏览器/WebView 预览：`INFO.VehState.toSignal(base, snapshot, opts)` 负责字段语义；宿主桥 `render/surge/info/host-bridge.js` 在**首帧**锁存 `offsetMs = rxLocalMs - snapshot.monoMs`，后续包/心跳一律复用该 offset、不重算，只有 `reset()` / 页面重载才清。`local = remote + offsetMs`；同域宿主传 `{ sameClockDomain: true }`（或 `hostDomain` 与 `clockDomain` 一致）offset 为 0。校准只在适配层发生，不改字段语义。
- **对齐门控**：`timestamps.aligned = 已锁存 offset && clockDomain 受支持`（当前仅支持 `elapsedRealtime`）；缺一即 `aligned=false`，此时共享时间戳 `navStartMono/chargingChangedAt/wakeEpoch` 一律置 `null`。runtime 忽略共享时间戳、只打一次 `shared timestamps ignored (aligned=false ...)` 日志，并走本地 `READY + 主驾门关` 边沿，避免 age 为负导致唤醒永久不可见。
- **新鲜度**：`monoMs` 只是快照构建时刻，心跳复用旧值，**不得用 monoMs 判新鲜**；新鲜度只看宿主 `lastRxLocalMs`（任何回调含心跳都刷新）与 `nowLocal` 的差值 `ageMs = nowLocal - lastRxLocalMs`。`ageMs > 1500ms` 判帧 stale：清空车辆字段（gear/speed/ready/charging/soc/doors/tires/hvac/cabin 车辆字段/timestamps/linkSettings/switches 等）并让 signal 走 `T1→T0` 过渡，不用旧值驱动动画。
- 缺数铁律：字段 `ever=false` / `stale=true` / `link!=ok` 一律不下发；`toSignal` 每次先清空 base 上 VehState 拥有的旧值（含 `mode/guideState/linkSettings/timestamps`），link down 时不再残留 `D/33` 或旧投影；远端按缺数整组不出或降级，不拿旧值驱动动画。
- **字段级 stale**：分组 `doors / windows / tiresKPa / hvac / light` 可带 `fields:{成员:{stale,ever,ts}}`。存在 `fields` 时消费端逐字段判定（成员 `stale=true`/`ever=false`/值缺失只丢该成员，不因兄弟缺失或组级 stale 丢整组）；`hvac.ac` 缺失不得让 `fan/tempL` 失效；`tiresKPa` 四轮独立；告示牌按单轮/单门新鲜度判定。无 `fields` 的旧快照退回组级 `stale/ever` 判定。

## 2. 新增字段（v2 相对 v1）

| 字段 | 类型 | 语义 |
| --- | --- | --- |
| `clockDomain` | string | 固定 `"elapsedRealtime"`；所有单调时间戳的时钟域声明 |
| `navStartMono` | long | 导航进入 `navigating` 的单调时刻（0=未进入/已退出）；主屏推舱与远端 T0→T1 共用同一 t0 |
| `chargingChangedAt` | long | `charging` 布尔**最近一次变化**的单调时刻（0=未知）；CHG 进出与主屏充电动画共用 t0 |
| `wakeEpoch` | long | 上电唤醒事件起始的单调时刻（READY=true 且主驾门关的上升沿；0=未触发）；远端唤醒编排按它对齐 |
| `switches` | object | 7 个远端开关的**当前生效值**（含设置页预演），键固定：`nav/cruise/lyrics/immersive/music-wing/voice/mode-tag` |
| `switchesPreviewActive` | bool | 是否处于设置页预演态 |
| `switchesPreview` | object\|null | 预演态的值；仅 `switchesPreviewActive=true` 时作为生效 `switches` 来源；不落盘 |
| `linkSettings`（兼容投影） | object | hub 适配层由生效 `switches` 派生投影：`nav/cruise/lyrics/immersive/musicWing/voice/modeTag`（camelCase）+ `dayNight/dayNightSource/mapLaneMode`；v1 仅有 `linkSettings` 时反向映射 7 开关，v2 以 `switches` 为权威；`!lyrics ⇒ immersive=false` 双层兜底；预演不变式 `switchesPreviewActive=false ⇔ switchesPreview=null` |
| `hvac.ac` | bool\|null | `HVAC_AC_SWITCH_STATUS`（v1 缺）；与 `hvac.fan` 组成空调缺数判断 |
| `navGuideState` | string | 可选：`navigating/cruise/idle`，当前仅预留（导航源接入后写入） |

既有 v1 字段保持不变：`seq/tsMs/monoMs/link/reason/stage/readyInd/gear/speedKmh/driveMode/charging/chargeVolt/chargeCurr/chargeLid/light/doors/windows/soc/rangeTotal/rangeFuel/rangeEv/tiresKPa/hvac/lock/turn`。

### 2.1 时间戳生成规则（surge VehState）

- `navStartMono`：`guideState` 从非 `navigating` 变为 `navigating` 时记 `SystemClock.elapsedRealtime()`；离开 `navigating` 置 0。
- `chargingChangedAt`：去抖后 `charging` 布尔值发生变化时记当前 `elapsedRealtime`（含调试 override）。
- `wakeEpoch`：`readyInd=true` 且 `doors.fl=false`（门信号已知关闭）的上升沿记 `elapsedRealtime`（含门由开→关、READY 由 false→true）；条件破坏后允许下次再触发。
- 快照每帧带 `monoMs = SystemClock.elapsedRealtime()` 作为最近一次构建时刻；心跳复用同一 JSON（monoMs 不更新，但任何回调刷新宿主 `lastRxLocalMs`）。

### 2.2 跨进程时钟对齐

- 主屏与 `:cluster` 同机：都直接用本进程 `SystemClock.elapsedRealtime()` 与快照里的单调时间戳相减，天然同域（同一开机时钟）。
- hub/Web 侧：宿主桥首帧锁存偏移后，将时间戳换算到浏览器单调时钟域；`INFO.runtime.syncState(clock)` 输出 `navElapsed/chargingElapsed/wakeElapsed`，`INFO.runtime.syncProgress(kind, clock, duration)` 给出与主屏同一帧的线性进度。aligned=false 时这些共享值全部为 `null`。
- 验收判据：同一源时刻下，主屏与远端进度逐帧差 `<1e-9`，起始/完成帧差 0（见 `scripts/check-linkage.mjs` 8-A2）。

## 3. 远端 7 条映射（hub 信息层）

| # | 联动 | 输入（VehState / InfoSignalV1） | 输出 / 参数 |
| --- | --- | --- | --- |
| 1 | 余风散场接实车 | `gear=P` + `doors.fl` 开（门信号缺省仍按 P 兼容）；无 HVAC 时走降级版 | 风量柱 5→1（140ms/档）→ 整簇 240ms 淡出；`RUNTIME.afterbreeze.fallbackStartLevel=5` |
| 2 | 驻车/等灯静息 | `(gear=P && speedKmh<=0.5)` 或 `readyInd=false` | 副体（车道/卡/灯环/模式标/右翼/歌词等）压到 0.28 保留，主角时间/AVATR/问候不动；`RUNTIME.rest` |
| 3 | 低速动效降噪 | `speedKmh<3` 持续 1s → 冻结；`>8` 恢复；3–8 滞回 | 冻结车道 `t` 与背景光场时间；`RUNTIME.lowSpeed`；恢复时把冻结时长累加进相位偏移 `heldMs`，`laneTime` 连续不跳相位 |
| 4 | 告示牌接实车 | `tiresKPa.*` > `doors.{fl,fr,bl,br,trunk}` > `soc` | 短句告示牌 4s（胎压/车门/尾门/电量）；P 档开门归 1 余风不报；stale 忽略 |
| 5 | 上电唤醒（单屏版） | `readyInd=true` + `doors.fl=false` 上升沿（或 `wakeEpoch`） | 右翼(0–280ms) → 模式标(360–620ms) → 时间(720–1000ms) 依次线性点亮 |
| 6 | 车速驱动光场 | `speedKmh` 0–120 连续映射 | `k=speed/120`，光场增益 0.25→1.0；`speed=0` 静止无漂移；仅存在 speed 时启用，离线成片不变 |
| 7 | 设置即预演 | `switches` / `switchesPreviewActive` / `switchesPreview` | 7 开关即时改 `signal.switches`；取消后恢复持久值；hub 侧不落盘（localStorage 0 写入）；预演不变式 `previewActive=false ⇔ preview=null` |

补充约束（2026-12-18 本轮）：
- **压暗优先级**：告示牌 > 余风 > 静息 > 唤醒；各压暗源按绝对上限 `Math.min(v, cap)` 夹紧，绝不连乘；R/静息叠加仍为 0.28（不得叠到 0.078）。
- **唤醒中途条件破坏**：不瞬回 `α=1`，进入 `releaseMs=240ms` 从当前各层 α 平滑回升，结束后再退出；`reset()` 清释放态。
- **speed=null**：低速冻结态必须退出并结算 `heldMs`（偏移固定、不随 clock 增长），车道/光场相位连续；离线成片无 speed 时不启用速度光场，速度光场仍归 `RUNTIME.speedField`。
- **宿主桥**：`render/surge/info/host-bridge.js` 接收 `{snapshotJson, nowLocal, hostDomain}`（或等价入参），按帧喂 `toSignal`，维护首帧 offset/心跳/stale/清字段；预览页 `render/surge-info.html` 提供可切换模拟快照流四态：加载/空/断链/未校准。
- **预览宿主（仅 surge-info.html，不影响 surge-film.html 与 `__frame(t)`）**：打开自动 `__init()` 并显示 36 项自检 PASS/FAIL 面板；`全幅母版 / 实车叠层` 切换默认全幅母版，实车叠层把信息层裁到 x≥1042，洞 `[0,0,1042,284]` 用 `#0a0a0a` 暗底占位，发丝线从 x=1042 起 32px α 0→0.12 渐入，车速光场/刻度/斑块洞内差分 0；切换宿主状态时重置 runtime，断链清空 base 导航距离/绿灯/时间/座舱数据。

## 4. 主屏 3 条映射（surge）

| # | 联动 | 输入 | 主屏动作 |
| --- | --- | --- | --- |
| 8 | 近光镜像 | `LIGHT_LOW_BEAM_STATUS` → `light.low` | `true→setLightMode(1)`；`false→setLightMode(3)`；未知保持 `0`（自动） |
| 9 | 逐车门镜像 | `DOOR_*` → `doors.{fl,fr,bl,br,trunk,frunk}` | `setPart('doorFL'/'doorFR'/'doorBL'/'doorBR'/'trunk'/'frunk', open?1:0)` |
| 10 | 充电联动 | `charging`（`chargingChangedAt` 对齐） | `setCharging(true)+chargeOrbitStart()`；远端同帧进 CHG 静默；退出时 `setCharging(false)+chargeOrbitStop()` |

## 5. 设置即预演（7 开关）

- 7 key：`nav / cruise / lyrics / immersive / music-wing / voice / mode-tag`。
- 主屏设置页打开时：`beginPreview()` 记录进入前持久值；每次拨动 `setPreview(key, on)` 立刻写入 `VehState` 快照 `switchesPreview`（并置 `switchesPreviewActive=true`），不写 SharedPreferences。
- 取消/返回：`cancelPreview()` 清空预演，`switches` 回到持久值（远端反向淡回）。
- 完成：`confirmPreview()` 才写 SharedPreferences（`infolayer_switches`），清预演并保持生效值。
- 跨进程：主进程写 `VehState` → AIDL 回调推 `:cluster`；hub/WebView 从同一快照 `switches` 读取。
- 语义自洽：`lyrics=false` 时 `immersive` 强制 false（沿用既有规则）。

## 6. 验证与未验

- hub：`node scripts/check-linkage.mjs`（35/35 PASS：原 19 项保持 PASS；9–15 为首帧锁存/心跳/字段级 stale/压暗/开关/四态；16 预览自动初始化与 36 项自检面板、17 断链清值、18 唤醒 releasing 中途续接、19 告示条件消失后走既有 140ms 线性淡出（不新写曲线，逐帧 Δα≤40、无单帧硬切）、20 宿主切换无残留、21 实车叠层预览洞内暗底/0 墨与发丝线渐入）。
- hub 构建：`scripts/build.mjs` 的 `manifest.updated` 由条目 frontmatter 最大 `updated` 日期派生，不同 `SOURCE_DATE_EPOCH` 跨日生成值一致，CI 仅忽略 `generated_at` 仍通过。
- hub 回归：`check-ideas-p0.mjs` 20/20、`check-ideas-p1.mjs` 22/22、`check-lane-arrow-v3.mjs` 25/25、`check-redlines.mjs` 5/5。
- 预览：`render/surge-info.html` 本地静态服务可访问，宿主桥模拟流四态（加载/空/断链/未校准）可切换。
- surge 侧已实现/部分验证：快照输出 `switches` 权威字段与 `linkSettings` 投影、分组 `fields` 元数据；`VehBus`/`ClusterStateCache` 按 `fields` 逐字段消费（单字段缺失不拖垮整组、单胎缺失不整卡降级），`assembleDebug --offline` 构建通过；`navStartMono` 仍无导航源（恒 0，标未接，不编数据）、overlay 宿主未挂载；**实车信号/门/灯/充电枪、真机双进程同帧与 WebView 实时预览未实车/真机验证**。
