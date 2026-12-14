---
id: hmi-baidu-guide-signals
title: 百度 mapautosdk 引导/导航灯/巡航灯接口清单（自绘地图数据接入）
module: hmi
type: reference
tags: [HMI, 百度改包, 导航, 红绿灯倒计时, 接口, 反解, 巡航, 自绘地图]
summary: 基于 bd_v6/dec_full smali 逐条核实：BMAGuidanceController 单例与两个监听器，导航引导、导航红绿灯、巡航红绿灯三类数据的回调签名、四层灯结构与字段表；标注已实证项与待车上探针确认项（巡航回调是否触发、距离单位、时间戳基准、坐标体系），附不改包探针命令。
source: 百度车机版 com.baidu.naviauto 22.2.1 / mapautosdk 反编译树 dec_full（宝宝机），smali 逐条核实；车上行为与单位/基准待探针确认
status: draft
created: 2026-12-14
updated: 2026-12-14
files: []
---

# 百度 mapautosdk 引导/导航灯/巡航灯接口清单

## 0. 结论速览

| 数据类 | 通道（监听器 → 回调） | smali 实证 | 车上行为 |
| --- | --- | --- | --- |
| 导航引导（转向/距离/路名/剩余/ETA/车道/限速） | `IGuideInfoListener`：`onUnifiedGuideInfoUpdate` / `onTurnInfoUpdated` / `onRemainInfoUpdated` / `onLaneInfoUpdated` / `onGuideSpeedLimitInfoUpdated` / `onRoadCrossEtaUpdate` | 回调与字段均在反编译树内核实 | 待探针 |
| 导航红绿灯 | `IGuideInfoListener.onTrafficLightInfoUpdated(BMATrafficLightInfo)` | 回调与四层结构核实 | 待探针 |
| 巡航红绿灯 | `ICruiseInfoListener.onTrafficLightInfoUpdated(BMATrafficLightInfo)` | 回调签名核实；**巡航态是否真回调未实证** | 待探针 |

> 口径：条目内「实测」= 反编译 smali 读到了类/方法/字段；「待探针」= 车上是否触发、单位、时间基准、坐标体系还没验，不能当已实测事实用。

## 1. 控制器与注册方法

`com.baidu.mapautosdk.autoapi.guide.BMAGuidanceController`

- `public static getInstance() : BMAGuidanceController` — 静态单例（LazyHolder），内部封装 `com.baidu.mapautosdk.c.x.c`。
- 注册方法（均返回 `com.baidu.mapautosdk.autoapi.common.error.BaseError`）：

| 方法 | 监听器 | 线程 |
| --- | --- | --- |
| `addGuideInfoListenerOnMainThread(IGuideInfoListener)` | 引导/导航灯 | 主线程 |
| `addGuideInfoListenerOnSubThread(IGuideInfoListener)` | 引导/导航灯 | 子线程 |
| `addCruiseInfoListenerOnMainThread(ICruiseInfoListener)` | 巡航灯/巡航限速 | 主线程 |
| `addCruiseInfoListenerOnSubThread(ICruiseInfoListener)` | 巡航灯/巡航限速 | 子线程 |

- 内部已有多处注册调用点（`classes.dex` / `classes4.dex` 内）。我方代理作为第二个监听器叠加；**是否支持多监听器叠加未在 smali 层实证**，挂上后需验两类回调是否都到达。

## 2. IGuideInfoListener（抽象方法实测 76 个）

自绘地图初期只接下表这几项，其余 60+ 回调（路口图、服务区、收费站、事件面板等）先不接。

| 回调签名 | 载荷结构 | 用途 | 状态 |
| --- | --- | --- | --- |
| `onUnifiedGuideInfoUpdate(BDUnifiedGuideInfo)` | `BDUnifiedGuideInfo` | 统一引导面板 | 实测 |
| `onTrafficLightInfoUpdated(BMATrafficLightInfo)` | `BMATrafficLightInfo` | 导航红绿灯 | 实测 |
| `onRawTrafficLightInfoUpdated(BMATrafficLightInfo)` | `BMATrafficLightInfo` | 原始红绿灯（备选通道） | 实测 |
| `onLaneInfoUpdated(I, LaneInfo)` | `LaneInfo` | 车道箭头 | 实测 |
| `onRemainInfoUpdated(RemainInfo)` | `RemainInfo` | 剩余里程/时间 | 实测 |
| `onGuideSpeedLimitInfoUpdated(BDGuideSpeedLimitInfo)` | `BDGuideSpeedLimitInfo` | 引导限速 | 实测 |
| `onTurnInfoUpdated(ArrayList)` | `ArrayList<TurnInfo>` | 转向列表（转向/距离/路名） | 实测 |
| `onRoadCrossEtaUpdate(BDRoadCrossETAData)` | `BDRoadCrossETAData` | 路口 ETA | 实测 |
| `onTrafficLightPilotInfoUpdate(I, TrafficLightPilotInfo)` | `TrafficLightPilotInfo` | 领航灯（备选） | 实测 |

### 2.1 BDUnifiedGuideInfo 载荷边界

- 直接可访问的只有 `getFollow() : BDUnifiedFollowInfo` 与 `getPanelType() : I`。
- `BDUnifiedFollowInfo` 字段：`followDistance:I`、`followDistanceUnit:String`、`followTurnKindType:I`。
- **路名、转向名不在 Unified 载荷里**：转向/路名从 `onTurnInfoUpdated` 的 `TurnInfo` 取，不要从 `BDUnifiedGuideInfo` 硬扒。
- 同族另有 `BDUnifiedNormalGuideInfo`（`currentRoadName`/`nextRoadName`/`displayDistance`/`distance`/`turnKind`/`position` 等）、`BDUnifiedFuzzyGuideInfo`、`BDUnifiedFollowInfo`，挂载后按实际下发的子对象读取。

## 3. ICruiseInfoListener（抽象方法实测 22 个）

| 回调签名 | 载荷结构 | 用途 | 状态 |
| --- | --- | --- | --- |
| `onTrafficLightInfoUpdated(BMATrafficLightInfo)` | `BMATrafficLightInfo` | **巡航红绿灯**（是否触发待探针） | 签名实测 |
| `onCruiseSpeedLimitUpdated(I, Z)` | — | 巡航限速 + 超速标志 | 实测 |
| `onCruiseSpeedLimitInfoUpdated(BDGuideSpeedLimitInfo)` | `BDGuideSpeedLimitInfo` | 巡航限速详情 | 实测 |
| `onCameraInfoUpdated(I, CameraInfo)` | `CameraInfo` | 测速/电子眼 | 实测 |
| `onLaneInfoUpdated(I, LaneInfo)` | `LaneInfo` | 巡航车道 | 实测 |
| `onTransCruiseNetModeUpdated(Z)` | — | 巡航联网模式 | 实测 |
| `onTrafficLightPilotInfoUpdate(I, TrafficLightPilotInfo)` | `TrafficLightPilotInfo` | 领航灯（备选） | 实测 |

其余为路况、区间测速、巡航状态类，自绘初期可不接。

## 4. 红绿灯四层结构与字段

### 4.1 层级链（字段名实测）

```
BMATrafficLightInfo.mTrafficLights : List<BDTrafficLightInfo>
└ BDTrafficLightInfo.mCrossLights : List<BDCrossLightInfo>
  └ BDCrossLightInfo.mDirectionLights : List<BDDirectionLightInfo>
    └ BDDirectionLightInfo.mPeriodLights : List<BDPeriodLightInfo>
```

### 4.2 方向层 BDDirectionLightInfo（字段实测）

| 字段 | 类型 | 含义 | 备注 |
| --- | --- | --- | --- |
| `mLightDirection` | I | 方向码（见 4.5） | |
| `mRemainDist` | I | 到灯距离 | **单位待探针确认** |
| `mPos` | GeoPoint | 灯位坐标 | 坐标体系待确认，见 4.4 |
| `isCurCross` | Z | 是否当前路口 | 布尔字段，getter `isCurCross()` |
| `mTargetDirection` | Z | 是否目标方向 | |
| `mLightId` | String | 灯 ID | |
| `mAddDist` | I | 附加距离 | |
| `mCrossIndex` | I | 路口序号 | |
| `mPassCount` | I | 通行计数 | |
| `mPassCountStatus` | I | 通行计数状态 | |
| `mPassCountValid` | Z | 通行计数有效 | |
| `mShowFlow` | Z | 是否展示流向 | |
| `mShowIndex` | I | 展示序号 | 比较器按它排序 |
| `mTimestamp` | J | 时间戳 | 基准待确认 |
| `isHotLight` | Z | 热点灯 | |
| `linkID` / `linkIndex` / `pathID` / `segmentIndex` | J | 链路/路径/段索引 | 内部定位用 |

### 4.3 叶子层 BDPeriodLightInfo（字段实测）

| 字段 | 类型 | 含义 | 备注 |
| --- | --- | --- | --- |
| `mLightType` | I | 颜色码（见 4.5） | |
| `mRemainSec` | I | 剩余秒数 | |
| `mEndCountdownTime` | J | 绝对到期时间戳 | **毫秒/秒基准待探针确认** |
| `mShowCountDown` | Z | 是否展示倒数 | |
| `mPeriod` | I | 灯色周期 | |
| `mBlinkPeriod` | I | 闪烁周期 | |
| `mBlinkShowCountDown` | Z | 闪烁态是否倒数 | |
| `mBlinkText` | String | 闪烁文案 | |
| `mBackupText` | String | 兜底文案 | |

> `mEndCountdownTime` 若确认为绝对时间戳，前端用 `endAt - now` 做平滑倒数，不必跟着 1Hz 推送逐帧跳。

### 4.4 GeoPoint 坐标体系

`mPos:GeoPoint`，内部持多套体系的 `Point`：`gcjll`、`wgsll`、`bdll`、`bdmc`，另有 `defaultType:I`。序列化时取哪一套，需车上 dump 后定档；**推断**车机自绘拓扑可能用 gcj02，**未 dump 验证**；不要直接假设字段就是经纬度。

### 4.5 颜色码 / 方向码

`BMATrafficLightInfo` 两个静态字符串数组，getter 按索引取值，越界或负值回退 `"*"`。

**颜色码 `LIGHT_COLOR`（`colorName(I)`）**

| 索引 | 码 | 含义 |
| --- | --- | --- |
| 0 | `*` | 未知 / 无灯 |
| 1 | `R` | 红 |
| 2 | `Y` | 黄 |
| 3 | `G` | 绿 |
| 4 | `YB` | 黄闪 |

**方向码 `LIGHT_DIRECTION`（`dirName(I)`）**

| 索引 | 码 | 含义 |
| --- | --- | --- |
| 0 | `S` | 直行 |
| 1 | `L` | 左转 |
| 2 | `R` | 右转 |
| 3 | `U` | 掉头 |

> 方向码索引顺序由 smali 填充数组读出，装车前用 getter 复核一次；枚举类 `BMALightType` / `BDLightType` 实为注解接口，不是枚举。

## 5. 引导相关结构体字段（实测）

### 5.1 TurnInfo（`onTurnInfoUpdated(ArrayList)` 元素）

`turnKind:I`、`turnKindType:I`、`directionName:String`、`roadName:String`、`nextRoadName:String`、`distanceToNextTurn:I`、`remainDistance:I`、`remainTime:I`、`position:GeoPoint`、`isStraight:Z`、`isRightRudder:Z`、`showStraightIcon:Z`、`boardRemainDist:I`、`boardAddDist:I`、`boardStartDist:I`、`broadType:I`、`exitName:String`、`parkingFloor:String`、`gpLength:I`、`roadLevel:I`、`roadLength:I`。

### 5.2 RemainInfo（`onRemainInfoUpdated`）

`remainDistance:I`、`remainTime:I`、`wayList:ArrayList`、`auxRemainDist:[I`、`auxRemainTime:[I`、`auxLabelInfo:[String`、`auxTollInfo:[String`、`remainTrafficLight:[I`。

### 5.3 BDGuideSpeedLimitInfo（引导/巡航限速共用）

`linkSpeedLimit:I`、`pointSpeedLimit:I`、`overSpeed:Z`、`overSpeedStatus:I`。

### 5.4 BDRoadCrossETAData（`onRoadCrossEtaUpdate`）

`lightId:String`、`duration:I`、`durationTime:J`、`crossEtaDataList:List`、`stopCarSource:Z`。

### 5.5 LaneInfo / LaneItem（`onLaneInfoUpdated`）

- `LaneInfo`：`itemList:ArrayList<LaneItem>`、`position:GeoPoint`、`remainDistance:I`、`addDist:I`、`isRightRudder:Z`。
- `LaneItem`：`directionList:ArrayList`、`laneTypeInfo:LaneTypeInfo`、`laneVariationType:I`、`styleId:I`。

## 6. 接入设想（改包线）

1. **动态代理**：在百度进程内用 `Proxy.newProxyInstance` 挂两个监听器；`InvocationHandler` 只认上表列出的方法名，其余直接返回 `null`，免手写 76 / 22 个空方法。
2. **通道**：回调序列化后走 abstract LocalSocket 推自家 HMI；不用广播（绕 Android 8.0 后台广播限制，一条连接持续推）。
3. **挂载点**：`SlashActivity` 冷启路径（sr8 已在此注入）或更前的 `Application.onCreate`。
4. **dex 约束**：只动 `classes.dex` 的 smali；`smali_classes2` 原样保留——v6 节拍器补丁在 `classes2.dex` 偏移 6,768,866，重建 classes2 会丢补丁。接口虽定义在 classes2，smali 汇编跨 dex 引用可行。
5. **新类产物**：javac 对着自写 stub 编一遍 → d8 → baksmali 转 smali 进 `classes.dex`，省手写 smali。
6. **数据纪律**：无数据发 `idle` + 空数组，不用 `0` 或上一帧残留冒充（沿用音乐桥口径）。

### 6.1 建议契约（JSON）

```json
{
  "ts": 1765700000123,
  "seq": 8421,
  "mode": "guide",
  "guide": {
    "turn": 12,
    "turnDist": 180,
    "roadName": "xx路",
    "remainDist": 12300,
    "remainTime": 960,
    "eta": 1765700960,
    "speedLimit": 80,
    "lanes": [{ "dir": 1, "valid": true }]
  },
  "lights": [
    { "id": "L8821", "dist": 210, "dir": 2, "cur": true, "color": "red", "remain": 23, "endAt": 1765700024456 }
  ]
}
```

`mode` 取 `guide | cruise | idle`；`lights` 为空时整块隐藏，不留空框。

## 7. 风险与待探针项（本条 status=draft 的原因）

1. **巡航灯是否回调**：巡航态 `onTrafficLightInfoUpdated` 到底触不触发、`mRemainDist` 单位是否米，不改包先 logcat 验。
2. **后台回调持续性**：自绘地图意味着百度不出图；按现状**假设**数据只在它导航/巡航态才有，**待验证**。退后台后回调是否持续未验；若不持续，则把百度留前台（1×1 或不可见 display），别指望后台喂数据。
3. **城市覆盖**：巡航红绿灯依赖联网与城市覆盖，不是所有路都有；没灯时 UI 整块消失。
4. **多监听器叠加**：内部已注册监听，我方代理挂上后回调是否双到达，挂载点实测确认。
5. **单位与基准**：`mRemainDist` 单位、`mEndCountdownTime` 毫秒/秒与绝对/相对、`GeoPoint` 坐标体系，均需车上 dump 后定档。
6. **双源校验（可选，前置条件未成立）**：同一路口与 `com.mojoxing.light` 秒数比对，差 ≤1 才算可信。前置条件是先确认 mojoxing 能稳定读到秒——它「读秒至今没被观测到」（见 `fs-surge-film` §15.9），对照源成立前不执行此项、也不作为判据。

## 8. 第一步探针命令（不改包）

连接口径见 `hmi-adb-debug`（`adb devices` / `adb connect <车机IP>:5555`）。

**前置说明（先看这条，否则整段探针空跑）**：Java 回调默认不写 logcat，直接「grep 回调方法名」抓不到东西。必须先定位百度导航进程真实使用的 log tag，再用 `-s` 抓；拿不到 tag 就退到 §6 的代理自打日志（tag 用自家的 `PXPROBE`）。

```bash
# 0) 定位 log tag：跑一段导航，边跑边看百度进程在打什么
adb logcat -c
adb shell pidof com.baidu.naviauto        # 没有 pidof 就用 ps -A | grep baidu
adb logcat -v time | grep -iE "navi|baidu|mapauto|traffic|guide" | head -80
```

从输出里抄下真实的 tag，替换下面命令里的 `<TAG>`。

> 平台：以上是 POSIX 语法。库里其它复现命令是 PowerShell；Windows 下用 git-bash 跑，或把管道换成 `Select-String`，例如 `adb logcat -v time | Select-String -Pattern "navi|baidu|mapauto"`，保持与既有脚本同一风格。

```bash
# 1) 抓回调日志（tag 换成第 0 步实测值）
adb logcat -c
# 跑一段真实导航，再跑一段无目的地巡航，然后再看
adb logcat -v time -s <TAG>
```

回调类与调用点在反编译树内定位（全树搜，覆盖 `classes.dex` / `classes2.dex` / `classes4.dex`，与 §1 的注册点分布一致）：

```bash
# 在 dec_full 根目录下按方法名找注册调用点
grep -rn "addGuideInfoListenerOnMainThread\|addCruiseInfoListenerOnMainThread" .
# 找接口定义与回调实现；接口目录是 listener（此处原文拼写有误，已订正）
grep -rn "onTrafficLightInfoUpdated" .
ls smali_classes2/com/baidu/mapautosdk/autoapi/guide/listener/
```

**取字段值（判据要读值，光靠日志拿不到）**：在 §6 的代理 `InvocationHandler` 里把回调参数反射打成一行日志，tag 用自家的 `PXPROBE`，不依赖百度自己有没有打印：

```java
static String dump(Object o) {
  StringBuilder sb = new StringBuilder(o.getClass().getSimpleName()).append('{');
  for (java.lang.reflect.Field f : o.getClass().getDeclaredFields()) {
    f.setAccessible(true);
    try { sb.append(f.getName()).append('=').append(f.get(o)).append(' '); } catch (Exception ignored) {}
  }
  return sb.append('}').toString();
}
// 回调入口：Log.i("PXPROBE", dump(info));
```

抓取：`adb logcat -s PXPROBE`。

**判据**

- 导航态 `adb logcat -s PXPROBE` 出现 `onTrafficLightInfoUpdated` / `onUnifiedGuideInfoUpdate` → 导航灯与引导通道成立。
- 巡航态（无目的地巡航）出现 `onTrafficLightInfoUpdated` → 巡航灯成立；完全不出现 → 巡航灯走 `com.mojoxing.light` 备选。
- 单位：dump 里的 `mRemainDist` 与路牌 / 地图剩余距离对照；差 1000 倍量级说明是厘米或毫米，不是米。
- 基准：dump 里同时打 `mEndCountdownTime` 与 `System.currentTimeMillis()`；差值 10³ 量级为秒、10¹² 量级为毫秒，再看是绝对还是相对。
- 双源校验为可选项：先确认 mojoxing 能读到秒（见 §7.6），再比同一路口、同一秒的差值 ≤1。

## 9. 备选路线

- **正规集成百度地图汽车版 SDK**：就是这套 `mapautosdk`，接口一致、不改包、升级不跟版本；需授权 key，商用要谈。
- **巡航灯补 `com.mojoxing.light`**：已改过包，色 + 秒现成；导航线走百度，先跑通一半。

## 10. 与既有条目衔接

- `hmi-adb-debug`：日志抓取、`dumpsys activity/window` 口径。
- `hmi-handoff-20261213`：百度整窗投屏与 skybar 叠层既有打法。
- 路线裁决（不回退）：路线 A 原厂 ADS 巡航底图 + 我方叠红绿灯/车道指引；路线 B 覆盖原厂 ADS、百度整窗投副屏。车道线/红绿灯归百度原生图层，WebView 不自绘主层只兜底，禁止两层叠影；分屏（双实例、地图与抽屉拆两屏）搁置。
