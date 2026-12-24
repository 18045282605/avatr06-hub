---
id: xianguang-reuse-checklist
title: 弦光拆解对阿维塔 06 项目的可复用清单（P0/P1/P2）
module: general
type: guide
tags: [弦光, Xianguang, 阿维塔06, 复用, 实车验证, displayPolicy, 红绿灯, SignalMap, 接缝]
summary: 按优先级列出可直接验证的复用项：先测 dumpsys hwIviManager displayPolicy 与华为地图红绿灯日志；再试仪表歌词与 SignalMap 补键；视觉借 16 段 smoothstep 接缝结构但坐标换成 965 体系。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 12. 对阿维塔 06 项目的可复用清单

按优先级给出，都是能直接落地验证的：

### P0：先验证这两个“系统口子”

1. **星环屏 displayPolicy 上屏**
   - 实车执行：`adb shell dumpsys hwIviManager displayPolicy`，确认命令存在与输出格式；
   - 如果输出类似 `Policy disable/enable`，可做一个只读测试：授予 DUMP 后由普通 App 调 `dumpsys hwIviManager displayPolicy disable`，`setLaunchDisplayId(星环屏 id)` 启一个空 Activity，900ms 后 `enable`；
   - 与现有 `am display move-stack` 对比：启动耗时、是否抢焦点、能否被系统自动拉回、异常退出时 policy 是否残留。

2. **华为地图红绿灯日志**
   - 实车开启华为地图导航，执行：`adb shell logcat -b main -v epoch --regex "routeRemainLightCount|onUpdateTrafficLightCountdown|startNavi: naviType=|stopNavi:"`；
   - 打开红绿灯路口验证是否出现 `HmsMapApp_*_NaviRequest.java` 行，以及 `list` 的 JSON 字段是否与源码一致；
   - 如果一致，可以直接把 `status`（2/3红、5绿、8黄）、`dir`（1左、2右、7掉头、8直行）、`countDown` 映射到我们已有的红绿灯图层，作为 ADS/导航信号之外的兜底。

### P1：歌词和信号

3. **仪表歌词日志**
   - 播放 QQ 音乐车机版，执行：`adb shell logcat -b main -v epoch -s MultiMedia:I | grep restoreMultiMediaLyricItemData`；
   - 若出现 `{"timestamp":..,"lyric":"当前\n下一行"}`，说明我们的车机也有这条“现成歌词数据库”，可直接替代 lrclib 在线抓词，延迟低、不依赖网络；
   - 配合 `NotificationListenerService` 的 MediaSession 拿歌名/歌手/时长，歌词覆盖率和实时性都会明显好于纯在线方案。

4. **SignalMap 补键**
   - 从 6.3 的表优先补齐：`Body.SceneMode.SentryStatus`、`Body.DrivingStatistics.CurrentTrip.Fuel.Consumption`、`Electric.Distance`、`Fuel.Distance`、`Chassis.Customized.EVCLTCRang`、`Drivetrain.FuelSystem.FuleRemainingMileage`、`Drivetrain.Customized.BatteryManagement.AvgEnergyConsumptionIn10km/25/50`、`ResiMilgIn50km`、`CurrentTripDistance`；
   - 同时把 `VehiclePropertyReader` 的反射路径（`cdc_framework.z.jar` → `com.huawei.hosauto.vehiclecontrol.*` / `hoscockpit.vehicleservice.control.*`）做成我们的 `LIVE` 源；这比只读 logcat 稳定。

### P2：视觉与交互借鉴

5. **接缝算法**
   - 借结构不借坐标：`WallpaperEdge` + `StarRingFeather` 的 16 段 smoothstep、`min(w/4, h*1.6)` 宽度、白天 `#E8EAEE` / 夜晚 `#080A0B` 过渡，可以直接用于我们的 965 接缝；只需把 `start` 设成我们的实际接缝坐标（不是 1042）。

6. **驻车全屏浮层**
   - 如果以后要在星环屏盖住原厂元素，复用 `createDisplayContext + createWindowContext(TYPE_APPLICATION_OVERLAY)` 和 `TextureVideoView` 的 `beginWindowMove/endWindowMove`，能避免搬窗口时黑屏/重播。

7. **歌词动效与排版**
   - `LyricCanvas` 的 5 种动效（尤其 `liuguang` 流光与 `glass`）和 `NebbiaLyricLayout` 的词组分块逻辑，可以作为我们做远端屏歌词的视觉参考；QRC 解码不要直接抄，许可有问题。

8. **Feature OTA 框架**
   - 若我们后面也要把“视觉层/信号层”做成可热更的 feature，`FeaturePackage` 的“签名清单 + SHA-256 DEX + 白名单 + 独立进程 + 原子回滚”是最值得抄的工程结构；但我们的场景更简单，未必需要上动态 DEX。

### 不建议照搬

- 不建议直接照抄 1042 坐标、把所有 `ohos.permission.vehicle.*` 和 `DUMP` 默认授予；
- 不建议复制 `QrcDecoder`（GPL-3.0）与 Sonic Topography（仅非商用学习）；
- 不建议在未验证 `dumpsys hwIviManager` 前把 displayPolicy 逻辑写进开机自启，万一固件没有该命令，900ms 窗口和日志会误导现场排查。

## 关联

- 总览：`xianguang-1-77-24-dissection`
- 星环屏实现：`xianguang-star-ring`
- 红绿灯实现：`xianguang-traffic-lights`
- 车辆信号表：`xianguang-vehicle-signals`
