# 第四节 · 星河屏(SR)叠层/工况/性能取证结论

工具：HoleTest（com.avatr06.holetest，uid 1210156，TYPE_APPLICATION_OVERLAY，display1，4032×284，mBaseLayer=121000）。
配置纠正：改 mode/rect/alpha 必须向显式组件 `com.avatr06.holetest/.HoleControlReceiver` 发 action `com.avatr06.holetest.SET`；`SHOW`/`HIDE`/`STATUS` 只对应各自动作。mode=1 为 hole（rect 内挖透明，rect 外 #0A0A0A），mode=2 为全屏 solid #0A0A0A。测完已 HIDE + force-stop + appops SYSTEM_ALERT_WINDOW 还原 default。

## 1. display1 固定窗口结构（四工况验证）
- 日间 P 挡、日间 D 挡（真实 SR）、夜间 D 挡、360 环视、导航激活、ADAS/NCA 激活：display1 始终只有原厂 `AdsViewActivity`（mDisplayId=1，[0,0][1042,284]，mBaseLayer=21000）与 `RemoteScreenActivity`（[0,0][4032,284]）+ 系统手势条。
- 360 环视、导航、ADAS 均**不向 display1 新建独立窗口或 SF 层**：
  - 360：`com.huawei.hibaic.adshmiic/...FullScreenActivity` 只在 display0（t1217335，Window #16，[0,0][2560,1440]），SF `AsyncSurface_srParking#3129`、`AsyncSurface_srIpm#3127` 也只在 display0。
  - 导航：`com.huawei.maps.car.app/.activity.MainProxyActivity` 4 个窗口全部 mDisplayId=0（主窗 2560×1440，t1217310）；SF 中地图层全部 display0；display1 无 maps.car.app 层。
  - ADAS/NCA：无任何 ADAS/NCA 窗口；`AdsViewActivity` 实例重建（task t1217340、token df103e3、handl 75a322f），SR 层 BLAST 尾号 #3085→#3217；display0 为地图+音乐分屏（com.cloudisle.music 前置）。
- display1 右侧的非 SR 内容（车模宠物、歌词、时钟、能耗卡片、转弯导航卡）均由 `RemoteScreenActivity` 自绘，非独立窗口/层。导航卡片位于 x≈1045–1380，ADAS 激活时同样由宿主绘制。

## 2. 三态叠层度量（Δluma、接缝、文字对比度）
| 工况/目录 | baseline 全屏 mean luma | solid | hole | 孔内 hole vs baseline | 接缝 x=1042（Δluma jump 对 baseline） | 右侧宿主文字区 baseline 对比度 | solid/hole 右侧 |
|---|---|---|---|---|---|---|---|
| 日间 P 挡 `day/` | 200.1/255（Y=0.619） | 10.0 | 63.0 | 逐像素差 0.0 | baseline 233.86→233.86（0.0）；hole 233.86→10.0（jump 223.86，Δ 223.86，max 223.9） | WCAG p90/p1=13.45:1 | 全 #0A0A0A，1.0:1 |
| 日间 D 挡 `day-d/` | 195.4/255（Y=0.582） | 10.0 | 58.4 | mean 197.32 vs 197.31；均差 0.311，max 80.7（SR 动态） | baseline 234.51→233.86（0.64）；hole 234.51→10.0（jump 224.51，Δ 223.86，max 224.5） | 13.01:1 | 1.0:1 |
| 夜间 D 挡 `night-d/` | 22.2/255（Y=0.0373） | 10.0 | 16.1 | mean 33.61 vs 33.63；均差 0.295，max 154.3 | baseline 9.57→9.73（0.20）；hole 9.57→10.0（jump 0.43，**Δ 0.23**，max 0.4） | 20.92:1（背景中位 0 vs 亮字 p99.9=254；亮像素占比 7.2%） | 1.0:1 |
- 结论：hole 参数 `[0,0,1042,284]` 精准落在 SR 矩形；孔内画面与 baseline 一致。**日间**叠暗层会在 x=1042 形成 ~224/255 的硬边，同时把右侧宿主文字/卡片压成 10/255 单色、对比度降至 1:1；**夜间**因宿主底色本身≈9.6 与 #0A0A0A≈10 几乎同色，接缝 Δluma 仅 0.23（肉眼不可见），但右侧宿主同样全黑、对比度 1:1。
- SR 在 hole 下持续刷新：日间 D 挡 hole 两次抓帧（t0/t2，间隔 2s）平均差 0.346/255、>10 像素 1862 个；夜间 0.253/255、1358 个。说明挖孔未冻结 SR。
- SR 区域自身的文字/元素对比度（`metrics-sr-live.json`）：日间 D baseline 1.81:1、hole 1.81:1、solid 1.0；夜间 D baseline 4.07:1、hole 4.07:1、solid 1.0（solid 全 10）。
- 夜间 `metrics-night-D.json` 的 right_zone p90/p1=1.48 因 p1 取到背景 0 所致，不代表文字；夜间文字对比度以 `text-contrast-night.json` 的 20.92:1（背景中位 vs 亮字 p99.9）为准。

## 3. 叠层同跑性能（perf/）
- 层名 `SurfaceView[com.huawei.hibaic.adshmiic/com.huawei.mdwmdashboardcastimpl.view.AdsViewActivity](BLAST)#3085`（当时实例尾号 #3085；ADAS 激活后已变 #3217）。条件：HoleTest mode=1 rect `[0,0,1042,284]` 与 SR 同屏（窗口列表确认 Avatar06HoleTest + AdsViewActivity 同存）。
- 样本：`dumpsys SurfaceFlinger --latency` 轮询 ~0.65s/次，227 snapshots → 去重 4133 帧，观测跨度 **172.16s**；**因用户现场要求提前停止，未满原定 10 分钟**（12:09:03.464 起，约 12:11:55 停）。
- 结果：平均 **24.01 fps**；desired 帧间隔 p50 41.63ms / p95 45.31 / p99 48.07 / max 58.02；>1.5×中位 0 次、>2×中位 0 次、>100ms 0 次、>200ms 0 次；actual present 间隔 p50 33.49 / p90 50.01 / p95 50.09 / p99 66.67 / max 66.84ms；
  present−desired 延迟 p50 20.53 / p90 30.28 / p95 33.63 / p99 36.60 / max 39.66ms；相对 25ms 帧周期 >1.5× 的帧 1163/4133（28.14%，均量化落在 3 vsync），>2.5× 0 帧（无 2 帧以上连续掉帧）。desired−frameReady p50 −3.72ms（未迟到）。
- 说明：该数据是「叠层在屏」时 SR 层实际出帧，不是无叠层对照性能，也不是 10 分钟满样本。
