# 06-nav 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（host_start 11:39:22.407），用户实操「设目的地→开始导航」后切片。
- 有效窗口：2026-12-18 11:41:20.000 – 11:41:45.000（25s，覆盖 NAVI_START、导航状态切换、引导卡与剩余距离刷新）。
- 文件：raw.txt（40176 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt / raw-full.txt（143129 行，11:39:21–11:42:18）。
- 计数：unique_vss_keys=48，read_value_lines=54，unique_read_value_shapes=34。

## 关键时序（导航链路，全在应用/系统层，不在 vehicle@2.1 Read Value）

| 时间 | 来源 | 事件 / 值 |
|---|---|---|
| 11:41:23.030 | HiAdsHmiNative `SpotCollectionManager.cpp:3101` | `received a navi state from Petal UI, inNavi: true, state: 1` |
| 11:41:23.834 | AdsHmiApp `PetalSDK_AbstractMapsService` | `handleNaviMessage: NAVI_START pathId=71902608298093` |
| 11:41:23.835 | AdsHmiApp `SdkPubToMdcManager` | `setNaviMode = 1, naviEndType = 0` |
| 11:41:23.839 | AdsHmiApp `MapService` | `current navi status: NAVIGATING` |
| 11:41:23.840 | AdsHmiApp `RenderServiceProxy` | `syncNaviStatus{"naviState":3}` |
| 11:41:23.841 | DTE `HwMapNavigationUtil` | `isNavigation=true` |
| 11:41:23.871 | AdsHmiApp `PetalSDK` | `NAVI_UPDATE_PATH_INFO pathId=71902608298093, routeType=ROUTE_TYPE_NORMAL, length=1495, segSize=10` |
| 11:41:23.911 | AdsHmiApp | `NAVI_UPDATE_PATH_INFO_ADS ... length=1495` |
| 11:41:23.919 | AdsHmiApp `PathAndNaviInfoEntity` | `sendNaviCameraMsg`：限速/摄像头提示（distance 90 / 943 等） |
| 11:41:24.090 | HmsMapApp `AdsDriveReport` | `addTripSummary: mIsNaving=true, sessionId=1797565284167, event=3, pathId=71902608298093` |
| 11:41:25.018 | HmsMapApp `NaviRequest` | `onUpdateTMCLightBar cardInfo:NaviGuideCardInfo_navi{maneuverID=3, nextDist=9, nextRoadName='康…'}` |
| 11:41:27.310 | HmsMapApp `NaviRequest` | `maneuverID=3, nextDist=131, nextRoadName='环球大道'` |
| 11:41:29.284 | HmsMapApp `AvpNaviController` | `totalDis: 1507, distInfo: HwNaviDistInfo{dist=1825, startDist=115, endDist=203}`；`maneuverID=103, nextDist=26, nextRoadName='右转'` |
| 11:41:30.424 | HmsMapApp `HiVoiceContentProvider` | `isNavigation:true` |
| 11:41:31.601 | HmsMapApp `AvpNaviController` | `updateTotalNaviInfo ... avpTimeRemain:20, avpDistRemain: 115` |

## 导航元数据（RemoteScreen MetaDataCallback / MetaDataUtils）

- 导航前持续：`naviStatus:0, remainingDistance:-1, remainingTime:-1`。
- 导航启动后：`naviStatus:1`，`remainingDistance` 1779→1500 / `remainingTime` 298→294，坐标 `44.60017897758964,129.59697247459675` → `44.60059,129.59836`（有位移）。

## 结论

- 06-nav：**出现**，但走的是地图/导航应用链路：`HmsMapApp`（NAVI_START / NaviGuideCardInfo / ETA）→ `AdsHmiApp`（syncNaviStatus naviState=3 / NAVIGATING / sendNaviMode=1）→ `HiAdsHmiNative`（inNavi:true）→ `DTE_HwMapNavigationUtil isNavigation=true` → `RemoteScreen MetaDataCallback`（naviStatus 0→1、remainingDistance/Time、经纬度）。
- `vehicle@2.1-service` 的 `Vehicle.*` Read Value 没有一条导航路径信号（只有 TBox GPS 传感器在 `Vehicle.TBox.GPS.*`）。
- 供我方卡片取导航数据：优先监听 `AdsHmiApp RenderServiceProxy syncNaviStatus` + `MetaDataCallback.naviStatus=1`，或直接接 PetalSDK 的 NAVI_START/NAVI_UPDATE_PATH_INFO。