# ④ ADAS 激活状态（NCA/领航辅助中）窗口与层取证

时间：2026-12-18 12:22（车机夜间模式，用户开启智驾，屏幕显示"领航辅助中"）

## 采集文件
- `d0.png`（1211087B）：display0 左侧地图（3米右转，1.7公里·6分钟·12:28到达，车速11km/h）+ 右侧音乐 App 分屏；地图左侧 SR 渲染区显示车辆、车道、行车轨迹与"领航辅助中"
- `d1.png`（617863B）：display1 远端屏
- `window-windows.txt`、`SF-list.txt`、`activities.txt`

## 结论
- **ADAS/NCA 激活未在 display1 新增任何独立窗口或 SurfaceFlinger 层；SR 智驾渲染仍全部由原有 `AdsViewActivity` 承担。**
- display1 窗口清单（全部，共 6 个）：
  - #35 `com.huawei.hibaic.adshmiic/com.huawei.mdwmdashboardcastimpl.view.AdsViewActivity`：`mDisplayId=1`，Requested 1042×284，`mFrame=[0,0][1042,284]`，mBaseLayer=21000，visible=true；**本次为新实例**：task t1217340（原 t1217334）、window token `ActivityRecord{df103e3...}`、窗口句柄 `75a322f`。
  - #36 `com.avatr.ivi.remotescreen/.RemoteScreenActivity`：`mDisplayId=1`，Requested 4032×284，`mFrame=[0,0][4032,284]`，visible=true（未变）。
  - #33/#34 系统手势条 `GestureNavRight-1`/`GestureNavLeft-1`；另有不可见 #31 `galaxylyrics` 壁纸窗口、#32 GestureNavAnim。无任何 ADAS/NCA 包窗口。
- SurfaceFlinger：display1 的 SR 层仍只有一组 AdsViewActivity 层，尾号随本实例重建**从 #3085 变为 #3217**：
  `SurfaceView[com.huawei.hibaic.adshmiic/com.huawei.mdwmdashboardcastimpl.view.AdsViewActivity](BLAST)#3217`（配套 #3212–#3218）。无独立 ADAS/NOA/地图显示层在 display1。
- display1 左 0..1042 的 SR 内容明显切换为智驾可视化：环境车辆、车道、巡航/限速标识（MAX 25、当前 25、3 半距）、红绿灯倒计时 3、自车蓝色光环、底部"领航辅助中"；中段 x≈1045–1380 仍为 RemoteScreenActivity 自绘的转弯导航卡（"0米 右转 / 1.7公里·12:27到达"），再往右是车模宠物/歌词/时钟/能耗卡片。
- 与导航态 d1 相比：SR 区域 0..1042 平均像素差 15.56/255、均值 35.7→33.3/255；宿主区 1042..4032 平均差 2.15/255。
- display0：地图 `com.huawei.maps.car.app MainProxyActivity` 仍只在 display0（#19–#22，仅 #22 visible=true，前三个 invisible），与 `com.cloudisle.music` 分屏（#17 divider visible）；SF 中地图层与音乐层重建（新尾号 #3243–#3247 等）。


