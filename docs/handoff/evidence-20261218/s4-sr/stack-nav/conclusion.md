# ④ 导航激活状态（display1 窗口/层取证）

时间：2026-12-18 12:15（车机夜间模式、D 挡静止，高德/华为导航已激活：主界面 "26米 右转 / 1.7公里 12:21到达"）

## 采集文件
- `d0.png`（436679B）：display0 导航主界面
- `d1.png`（643444B）：display1 远端屏
- `window-windows.txt`、`SF-list.txt`、`activities.txt`

## 结论
- **导航运行在 display0，未向 display1 投任何独立窗口或 SurfaceFlinger 层。**
  - `com.huawei.maps.car.app/.activity.MainProxyActivity`（t1217310，display0 Resumed）共 4 个可见窗口：#18/#19/#20/#21，均 `mDisplayId=0`，主窗 Requested 2560×1440。
  - SurfaceFlinger 中新增的 `SurfaceView[...MainProxyActivity](BLAST)#3169` 等 9 个地图层均属于 display0 地图任务；display1 上无 `maps.car.app` 同层。
- **display1 窗口清单与 360 环视时一致**：
  - #35 `com.huawei.hibaic.adshmiic/...AdsViewActivity`：`mDisplayId=1`，`mFrame=[0,0][1042,284]`，mBaseLayer=21000，visible=true（SR 层名仍为 `SurfaceView[...AdsViewActivity](BLAST)#3085`）
  - #36 `com.avatr.ivi.remotescreen/.RemoteScreenActivity`：`mDisplayId=1`，`mFrame=[0,0][4032,284]`，visible=true
  - #33/#34 `GestureNavRight-1`/`GestureNavLeft-1`（系统手势条 32×188，常驻）
- **导航转弯卡片（"26米 右转 / 1.7公里 · 12:21到达"）出现在 display1 上**，位置约 x≈1045–1380，但**不是独立窗口/层**：该区域由 `RemoteScreenActivity`（原厂仪表宿主）自绘，与车模宠物/歌词同为非 SR 部分；SR 的 `AdsViewActivity` 窗口仍固定 0..1042×284。
- 对夜间 baseline-d1 的比较见 `diff-night.py` 输出（SR 区域 0..1042 平均像素差、导航卡区域 1042..1550 变化）。

