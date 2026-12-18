# VehState v2 · 双屏联动契约（2026-12-18）

本文件与 `avatr06-surge/docs/双屏联动契约_VehState_v2.md` 同文字；任何字段改动必须两仓同步。

## 1. 边界与时钟域

- 单一写入口：主屏 `:app` 进程的 `VehState`（surge）；远端 `:cluster` 与 hub 信息层只读快照。
- 快照 JSON schema `v = 2`，AIDL `apiVersion = 2`（只读订阅，无车控写方法）。
- **时钟域**：`clockDomain = "elapsedRealtime"`。所有 `*Mono`、`chargingChangedAt`、`wakeEpoch`、`monoMs` 均为 `SystemClock.elapsedRealtime()`（Android 全进程同一单调时钟，跨进程无需校准）。
- 浏览器/WebView 预览：`INFO.VehState.toSignal(base, snapshot, { rxLocalMs })` 以首帧 `rxLocalMs - snapshot.monoMs` 校准偏移 `offsetMs`，`local = remote + offsetMs`；同域宿主传 `{ sameClockDomain: true }`（或 `hostDomain` 一致）偏移为 0。校准只在适配层发生，不改字段语义。
- **对齐门控**：共享时间戳只有 `timestamps.aligned === true` 才允许参与编排；未校准（浏览器直收远端 mono）时 runtime 忽略 `wakeEpoch/navStartMono/chargingChangedAt`、写 `shared timestamps ignored (aligned=false ...)` 日志，并走本地 `READY + 门关` 边沿，避免 age 为负导致唤醒永久不可见。
- 缺数铁律：字段 `ever=false` / `stale=true` / `link!=ok` 一律不下发；`toSignal` 每次先清空 base 上 VehState 拥有的旧值（gear/speed/ready/charging/soc/doors/tires/hvac/cabin 车辆字段/timestamps/switches 等），link down 时不再残留 `D/33`；远端按缺数整组不出或降级，不拿旧值驱动动画。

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
| `linkSettings`（v1 兼容） | object | 架构师 v1 快照的 `linkSettings`：hub 适配层读取 `nav/cruise/lyrics/immersive/musicWing/voice/modeTag` 映射为 7 开关（camelCase→kebab），v2 优先 `switches` |
| `hvac.ac` | bool\|null | `HVAC_AC_SWITCH_STATUS`（v1 缺）；与 `hvac.fan` 组成空调缺数判断 |
| `navGuideState` | string | 可选：`navigating/cruise/idle`，当前仅预留（导航源接入后写入） |

既有 v1 字段保持不变：`seq/tsMs/monoMs/link/reason/stage/readyInd/gear/speedKmh/driveMode/charging/chargeVolt/chargeCurr/chargeLid/light/doors/windows/soc/rangeTotal/rangeFuel/rangeEv/tiresKPa/hvac/lock/turn`。

### 2.1 时间戳生成规则（surge VehState）

- `navStartMono`：`guideState` 从非 `navigating` 变为 `navigating` 时记 `SystemClock.elapsedRealtime()`；离开 `navigating` 置 0。
- `chargingChangedAt`：去抖后 `charging` 布尔值发生变化时记当前 `elapsedRealtime`（含调试 override）。
- `wakeEpoch`：`readyInd=true` 且 `doors.fl=false`（门信号已知关闭）的上升沿记 `elapsedRealtime`（含门由开→关、READY 由 false→true）；条件破坏后允许下次再触发。
- 快照每帧带 `monoMs = SystemClock.elapsedRealtime()` 作为最近一次构建时刻；心跳复用同一 JSON。

### 2.2 跨进程时钟对齐

- 主屏与 `:cluster` 同机：都直接用本进程 `SystemClock.elapsedRealtime()` 与快照里的单调时间戳相减，天然同域（同一开机时钟）。
- hub/Web 侧：按 §1 校准偏移后，将时间戳换算到浏览器单调时钟域；`INFO.runtime.syncState(clock)` 输出 `navElapsed/chargingElapsed/wakeElapsed`，`INFO.runtime.syncProgress(kind, clock, duration)` 给出与主屏同一帧的线性进度。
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
| 7 | 设置即预演 | `switches` / `switchesPreviewActive` / `switchesPreview` | 7 开关即时改 `signal.switches`；取消后恢复持久值；hub 侧不落盘（localStorage 0 写入） |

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

- hub：`node scripts/check-linkage.mjs --out deliverables/linkage --json deliverables/linkage/gate-linkage.json`（19/19 PASS；样片截图见 `deliverables/linkage/`：新增 3-A3 恢复连续 / 4-A2 link down 清空 / 5-A2 aligned 门控 / 7-A2 v1 linkSettings / 8-A2 真快照流双屏）。
- hub 构建：`scripts/build.mjs` 的 `manifest.updated` 改为由条目 frontmatter 最大 `updated` 日期派生，不同 `SOURCE_DATE_EPOCH` 跨日生成值一致，CI 仅忽略 `generated_at` 仍通过。
- hub 回归：`check-ideas-p0.mjs` 20/20、`check-ideas-p1.mjs` 22/22、`check-lane-arrow-v3.mjs` 25/25、`check-redlines.mjs` 5/5。
- surge：静态契约与编译验证见 surge 侧交付说明；**实车信号/门/灯/充电枪、真机双进程同帧与 WebView 实时预览未实车/真机验证**，已如实标注。
