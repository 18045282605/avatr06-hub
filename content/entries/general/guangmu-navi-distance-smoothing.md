---
id: guangmu-navi-distance-smoothing
title: 光幕座舱 beta2 导航距离稳定化算法（ElasticDistance + DisplayDistanceFilter）可移植拆解
module: general
type: reference
tags: [光幕座舱, HorizonRemoteNaviOverlay, ElasticDistance, DisplayDistanceFilter, 导航距离, 防抖, 平滑, 阿维塔06, 微地图]
summary: 光幕座舱 beta2 在 HorizonRemoteNaviOverlay 中用两级算法稳定导航距离：ElasticDistance 按车速外推/回弹自适应，DisplayDistanceFilter 按近中远分档节流、量化、跳变确认与静止锁定；给出完整参数表、状态机与移植到自研 HMI 的建议。
source: 光幕座舱 v1.0.0-beta2 增量拆解 2026-12-28
status: ready
created: 2026-12-28
updated: 2026-12-28
files: [content/files/general/20261228/光幕座舱v1.0.0-beta2_增量拆解_20261228.md]
---

## 0. 适用问题

导航 / 微地图的剩余距离来自日志或 SDK，常见两个问题同时存在：

- 车速一变，距离每秒跳 10~50 m 或回弹；
- 驻车/刚起步时 99/100/101 来回抖；退出导航后旧数字残留。

光幕座舱 beta2 用 **预测层 `ElasticDistance` + 显示层 `DisplayDistanceFilter`** 解决；两层都纯 Kotlin/Java 数学，不依赖 OEM SDK，可直接移植到我们自研 HMI / SignalMap 的距离字段显示。

## 1. 输入与帧节拍

- 输入：`nextDistMeters`、`remainDistMeters`、`cameraDistMeters`、`violationCameraDistMeters`、`serviceAreaDistMeters`；各自 `rawAtRtMs`（字段更新时的 `elapsedRealtime`）；当前 `speedKmh`；`isStaticSnapshot`（预览/静态卡片）。
- 渲染帧：`dt = clamp((now - lastDrawRtMs)/1000, 0, 0.08)`；首帧或静态快照 `dt=0.016`。
- 每条距离独立维护一对 `ElasticDistance` + `DisplayDistanceFilter`（共 5 组）。

## 2. 第一级 ElasticDistance（预测 + 回弹修正）

字段：`lastRaw`、`lastRawRtMs`、`lastPredicted`、`regressOffset`、`gain=0.72`。

每次更新：

1. `raw <= 0` 或静态快照：直接令 `lastRaw/predicted=raw`，`regressOffset=0`，返回 `raw`。
2. 原始值发生变化时：
   - 车速 < 3 km/h 且变化 ≤ 12 m：只更新时间戳，**返回上一次预测值**（驻车防抖）。
   - 变化 ≤ 150 m：若 `lastPredicted - raw < -2`（预测偏小，即实际回弹/变远）→ `gain = clamp(gain*0.85, 0.35, 0.9)`，`regressOffset = max(lastPredicted - raw, -25)`（最多允许 -25 m 回拉）；若 `lastPredicted - raw > 4`（预测偏大）→ `gain = clamp(gain+0.04, 0.35, 0.9)`，`regressOffset=0`；否则 `regressOffset=0`。
   - 变化 > 150 m：视为跳变，`regressOffset=0`、`gain=0.72`，直接采用新值。
3. 每帧回弹衰减：车速 ≥3 且 `regressOffset < -0.1` 时，`regressOffset *= exp(-dt*2.5)`（时间常数约 0.4 s）。
4. 外推：`elapsed = clamp((now - rawAt)/1000, 0, 2s)`；超过 1.2 s 的部分按线性衰减（2 s 时约折半）；`predicted = raw - (speedKmh/3.6) * elapsed * gain`。
   - 超过 2 s 不再继续外推，避免长隧道路段/丢日志时数字跑飞。
   - `speed < 3` 时：若上一次预测与当前 raw 差距 ≤ 25 m 返回上一次预测；否则直接返回 `raw - 0 + regressOffset`。
5. 输出 `predicted` 给第二级，并保存为 `lastPredicted`。

> 效果：正常行驶时数字平滑递减（按车速外推补齐两帧更新间隙）；原始值回弹时被 `regressOffset` 最多拉回 25 m 并慢慢释放；驻车时锁住。

## 3. 第二级 DisplayDistanceFilter（量化 + 节流 + 吸附）

构造参数语义（源码顺序）：

`minIntervalNearMs, minIntervalMidMs, minIntervalFarMs, nearThresholdMeters, stepNearMeters, stepMidMeters, snapJumpMeters, stepFarMeters, hysteresisMeters, snapConfirmMs, lockWhenStationary`

### 3.1 beta2 实际参数

| 实例 | 近/中/远间隔 ms | near 阈值 m | 步进 近/中/远 m | 跳变阈值 m | 迟滞 m | 跳变确认 | 静止锁定 |
|---|---|---:|---:|---:|---:|---:|---|
| `nextDist` 下一动作 | 450 / 550 / 1000 | 100 | 1 / 1 / 1 | 150 | 0 | 0 | 否 |
| `remainDist` 剩余里程 | 1000 / 1000 / 1000 | 100 | 10 / 10 / 100 | 150 | 35 | 2500 ms | 是 |
| `cameraDist` 测速点 | 500 / 600 / 1000 | 100 | 5 / 10 / 1 | 120 | 0 | 0 | 否 |
| `violationCamDist` 违章点 | 500 / 600 / 1000 | 100 | 1 / 1 / 1 | 120 | 0 | 0 | 否 |
| `serviceAreaDist` 服务区 | 1000 / 1000 / 1000 | 100 | 10 / 50 / 1 | 500 | 0 | 0 | 否 |

### 3.2 量化规则 `quantize(predicted)`

- `predicted ≥ 100 km` 且 `stepFarMeters ≥ 100`：按 **1000 m** 取整（避免长距离显示到十米）。
- `≥ 1000 m`：按 `stepFarMeters` 取整。
- `≥ nearThresholdMeters(100)`：按 `stepMidMeters` 取整。
- `< 100`：按 `stepNearMeters` 取整。
- 取整使用 `Math.rint`（四舍六入五成双）。

### 3.3 更新状态机

1. `raw <= 0` 或静态快照：`displayed=raw`，清吸附状态。
2. 首次（`lastRaw<=0` 或 `displayed<=0`）：直接采用 `quantize(predicted)`。
3. 跨 1000 m 边界（`displayed>=1000` 与 `quantized>=1000` 不同）：`z2=true`，**跳过间隔限制立即更新**。
4. `|raw - displayed| > snapJumpMeters`：
   - 若 `snapConfirmMs > 0`：首次进入记 `pendingSnapSinceRtMs`；未满 2.5 s 先保持旧显示；满 2.5 s 后吸附到 `quantized`。
   - 否则立即吸附。
5. 未触发跳变：清 pending。
6. `lockWhenStationary && speed < 3`：直接返回旧显示（停车不跳）。
7. 向上变化时，若 `quantized > displayed` 且差值 ≤ `snapJumpMeters`：**先不更新**（防止向上跳一档）；等下一次间隔或更大量级变化。
8. 迟滞（仅 `hysteresisMeters>0`）：当 `quantized < displayed`、未跨 1000 边界、`displayed ≥ 1000`、`stepFar>1` 时，若 `predicted > displayed - stepFar*0.5 - hysteresis` 则保持旧值（剩余里程 1000 m 附近稳 35 m）。
9. 节流：根据当前 `displayed` 档位选择最小更新间隔（≥1000 用 far，≥100 用 mid，否则 near）；只有达到间隔（或跨 1000 边界）才写入 `displayed`。

## 4. 配套的布局平滑（同文件可一起借）

- `smoothedTextBlockW`、`smoothedLaneStripW`、`smoothedRecBarCenterX` + `recBarCenterVel`、`smoothedTmcProgress`：导航指令/车道/TMC 变化时按帧插值，HUD 内容宽度不瞬跳；`-1` 表示尚未初始化，首帧直接取目标。
- 多个 Presence 独立缓动：`tbtPresence`、`tlPresence`、`nextTlPresence`、`lanePresence`、`etaPresence`、`speedBadgePresence`、`violationBadgePresence`、`congestionPresence`、`serviceAreaPresence`、`exitPresence`、`nextManeuverPresence`、`imminentTurnBlend`、`themeTransitionProgress`；切换主题时颜色也做渐变而不是硬切。
- 缓存：`ManeuverBitmapKey`（转向箭头）与 `LaneMaskCacheKey`（车道遮罩）按 kind/scale/theme/dark 缓存 Bitmap；距离数字、单位、ETA、出口、限速、违章、服务区等按「文本+字号+主题」缓存测量宽度。
- 过期门控：`navi.isSessionFresh()`、`navi.isFresh()` 为 false 时所有项按隐藏处理，距离不显示旧值。

## 5. 移植建议（自研 HMI / SignalMap 微地图）

1. **先搬 `DisplayDistanceFilter`**，单独可用：默认参数按「下一动作 450/550/1000，剩余里程 1000/1000/1000 + 35m 迟滞 + 2.5s 吸附确认」。没有车速时传 `speedKmh=0`，并设 `lockWhenStationary=false`，否则会一直锁住不更新。
2. **有稳定车速源时再加 `ElasticDistance`**：车速来自 VSS/仪表/ABS 均可，只需要 km/h 标量；外推上限 2 s，防止日志丢失时数字跑飞。
3. **跨 1000 米边界必须立即更新**，并重置 `lastCommitRtMs`，否则 999→1000 会卡到下一个 1000 ms 周期。
4. **退出导航 / 不在导航会话**时不要保留预测器：调用 `reset()` 并隐藏全部距离；`lastRaw=Integer.MIN_VALUE`。
5. 若要更省代码，可把两个类合并成 ~200 行工具类，输入 `(raw, rawAt, speed, now, dt, static)`，输出显示米数；单测覆盖「驻车 99→101 不抖」「500m 秒跳 40m 后平滑」「999→1000」「1km 附近 35m 迟滞」「停车锁定」五组用例。

## 6. 来源与未验证项

- 源码：`com.avatr.horizon.ui.view.HorizonRemoteNaviOverlay` 内嵌类 `ElasticDistance` / `DisplayDistanceFilter`（beta2 APK，jadx 1.5.7）。
- 未实车验证；参数来自静态代码，实际车机 logcat 更新频率/车速字段单位需上车确认（代码里按 km/h 处理，`speed/3.6` 转 m/s）。
