---
id: xianguang-traffic-lights
title: 弦光红绿灯读取：华为地图日志解析、绿灯起步提醒与徽标
module: hmi
type: reference
tags: [弦光, Xianguang, 红绿灯, 华为地图, logcat, HmsMapApp, 导航, 绿灯提醒]
summary: 弦光从华为地图 com.huawei.maps.car.app 的 HmsMapApp_*_NaviRequest 日志解析 routeRemainLightCount 与 onUpdateTrafficLightCountdown：状态 2/3红、5绿、8黄，方向 1左/2右/7掉头/8直行，倒计时 TTL 11 秒。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 5. 红绿灯与路线倒计时

这是整套代码里对咱们“读不到红绿灯”问题最直接有用的模块。

### 5.1 数据源：华为地图车机版日志

- 包名：`com.huawei.maps.car.app`
- 必须是系统应用（`FLAG_SYSTEM`），否则不读
- 算 UID：`ApplicationInfo.uid`；进程用 `--uid=<uid>` 过滤
- 日志命令：

```text
/system/bin/logcat -b main -v epoch \
  -T <当前时间-90秒的 epoch 秒.毫秒> \
  --uid=<华为地图uid> \
  --regex "routeRemainLightCount|onUpdateNaviInfo.*curPathId:|onUpdateTrafficLightCountdown: isAds=(true|false),|bdSendHwTrafficLightCountdownIsNull|startNavi: naviType=|stopNavi: currentPathId="
```

- 行格式正则要求：

```text
^\s*(\d{10})\.(\d{3})\s+\d+\s+\d+\s+I HmsMapApp_\w+_NaviRequest\.java:\d+:\s+\d+_(.*)$
```

即只认华为地图 `HmsMapApp_*_NaviRequest.java` 的 `I` 级日志。

### 5.2 三类事件

1. **剩余红绿灯数**

```text
onUpdateNaviInfo…cardInfo:NaviGuideCardInfo_navi{…routeRemainLightCount=3,…}
```

也从 `onUpdateTMCLightBar`、`onUpdateExitDirectionInfo`、`updateEtaInfo` 中抓同一字段。`routeRemainLightCount=-1` 视为无；有效 90 秒。

2. **实时倒计时**

```text
onUpdateTrafficLightCountdown: isAds=true, … ,list=[{"lightInfo":{"dir":8,"status":5,"countDown":24},"linkId":"…","pathId":12345}, …]
```

- 取 `list[0]` 作为主灯，只显示最近的这一组；
- `lightInfo` 字段：
  - `status`：`2/3 = 红灯`，`5 = 绿灯`，`8 = 黄灯`
  - `dir`：`1 = 左转`，`2 = 右转`，`7 = 掉头`，`8 = 直行`
  - `countDown`：1–999 秒
- `linkId` 为 `""`、`0`、`-1` 视为无有效信号 ID；`pathId` 用于和当前路线 ID 对齐；
- **TTL 只有 11 秒**：11 秒内没有新事件就清除，倒计时按事件时间插值递减（`seconds - (now - eventTime)/1000`）；
- 收到 `bdSendHwTrafficLightCountdownIsNull` 立即清灯。

3. **路线边界**

- `startNavi: naviType=…` / `stopNavi: currentPathId=…` → RESET，清空数量与灯；
- `onUpdateNaviInfo.*curPathId:<id>` 更新路线 ID；
- 如果新事件 `pathId` 与当前路线不一致、`pathId/linkId` 与旧灯不是同一个信号，旧灯立即清除，避免把上一个路口的倒计时留到下一个路口。

### 5.3 绿灯起步提醒（`StarRingGreenReminder`）

只在同时满足以下条件时闪：

- 同一路线 + 同一 `linkId` + 同一方向；
- 上一条是红，当前变为绿，事件时间晚于上一条；
- 绿灯事件距“上一红灯倒计时理论结束”在 -2s ~ +2.5s 内；
- 绿灯事件后 1.25s 内被收到；
- 车辆处在 Drive 档且已静止至少 2 秒，最近 1 秒内仍有速度采样，速度 `<= 0.1 km/h`；
- 绿灯之后必须有一个**新速度样本**（防止用旧速度误闪）。

闪烁：6 个 400ms 脉冲，共 2.4 秒；红变绿后会保留 `waitingOnRed()`，倒计时数字归零时先不隐藏，等地图下一条事件确认，再决定清灯。

### 5.4 徽标绘制（`StarRingTrafficBadges`）

- 固定 84 px 高、位于 `StarRingWallpaperLayout.NO_MAP.left` 与 `WITH_MAP.left` 之间（910 px 宽）；
- 药丸圆角 32，中心 y=45，右边界 22 px 内缩；
- 内容顺序：距离（可选）→ 灯色圆（半径 22，内含白箭头）→ 七段数码管倒计时 → 右侧“N 盏”剩余数；
- 日/夜反色：日间黑底白字，夜间白底黑字；
- 绿灯提醒时在绿色圆外额外画一圈描边并随 400ms 脉冲闪烁；
- 倒计时颜色：红 `#FF6665`（夜 `#BE2B32`）、黄 `#FFCB62`（夜 `#965704`）、绿 `#62E479`（夜 `#128037`）；
- 显示为 0 或解析失败时不显示灯；只有剩余数没有灯时也能单独显示“N 盏”。

**对咱们的启发**：如果我们的 `NavLightTap` 从 ADS/导航服务拿不到完整红绿灯，华为地图这条日志是最清晰的降级源；只要确认我们的车机也有 `com.huawei.maps.car.app`，就可以直接拿 `routeRemainLightCount`、`onUpdateTrafficLightCountdown` 两路数据，状态码和方向码现成。

## 关联

- 总览：`xianguang-1-77-24-dissection`
- 复用清单：`xianguang-reuse-checklist`
- 全部命令速查：`xianguang-class-index-commands`
