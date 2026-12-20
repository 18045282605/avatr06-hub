# 阿维塔 06 · 3D 车模工程接口总表

> 盘点日期：2026-12-20
> 源码快照：`C:\Users\hjklu\carwork\caroverview`（本机 Windows，未编译、未上实车、未改代码）
> 应用：`com.avatar06.overview`（namespace `com.avatar06.composelab`，minSdk 31）
> 3D 页面真源：`app/src/main/assets/web/v2/car_full.html`（主页面）、`sr_handoff.js`、`sr_world/sr_world.html`
> 数据真源：`com.avatar06.signal.SignalEngine`（logcat 三路解析）→ `com.avatar06.composelab.VehBus`（Compose 适配层）
> 本文用途：给 sandbox AI / 后续开发一份以源码为准的接口底账，避免把技能里的通用口径当成这台车已经接通的接口。

## 0. 先看这 8 条硬规则

1. **本车没有 `car_service` / `CarPropertyManager`**。真实车辆数据只有三路 logcat：`VEHICLE_SIGNAL:I`、`vendor.huawei.hardware.automotive.vehicle@2.1-service:I`（VSS）、`Tuanjie:I`。由 `SignalEngine` 解析成一个 `Map<String,String>`，再由 `VehBus` 每 250ms 同步成 Compose State。
2. **读真信号的前提权限**：`android.permission.READ_LOGS`，装完要显式授予：
   `pm grant --user 12 com.avatar06.overview android.permission.READ_LOGS`
   不给也能起 App，但信号为空，只能退回演练/占位数据。
3. **原生 → 3D 页面**：`web.evaluateJavascript("window.car.xxx(...)")`。页面模型加载前下发的关键状态可先存到 `__gearPending` / `__speedPending` / `__lightPending` / `__settingPending`，页面 `onCarLoaded` 末尾会补放。
4. **3D 页面 → 原生**：WebView 只注册了 `window.CarHost` 三个方法：`onPick(zone)`、`onPartToggle(key, open)`、`onMusicLaunch()`。前端代码里还出现过 `CarHost.onPartSelect`、`CarHost.onMusicAction`、`AndroidBridge.onDriveStart`、`avatar:drive` 事件——这四项目前原生都**没有注册/没有接收**，对接时不要假设它们存在。
5. **所有写操作后读回**：用 `window.car.state()`（或 `interiorState()` / `crossFadeState()` / `camState()`）确认，不要相信自己那份乐观状态。`IslandHub.cmd()` 的标准做法就是「下发 JS → 延时 → 读回 `state()`」。
6. **缺数显示 `--`，不显示 0**。`-1` / `null` 表示未知；不要拿旧值或猜测值填 0。胎压 `0` 表示本次没拿到，不是 0 bar。
7. **3D 目前是只读展示 + 本地 3D 演示，不是车控**：挡位、车速、灯光模式、驾驶模式会从 UI/信号送进 3D；车门、尾门、前备箱、充电口、车漆、内饰是 3D 演示动作，不写实车。车窗/空调/座椅加热/中控锁目前只有本地 `remember` 状态（原码注释明确写了不联动 3D、不下发实车）。不要编「已经能控车」。
8. **绝不自动重启车机**；当前实车 ADB 离线。本表所有结论只来自源码静态盘查，未在车机上复核。

---

## 1. 分层、包名与入口

| 层 | 关键文件 | 暴露的接口 |
|---|---|---|
| WebView 页面 | `assets/web/v2/car_full.html` | `window.car.*`、`window.carRetry()`、`window.CarHost.*` 调用 |
| 3D 副页面 | `assets/web/v2/sr_handoff.js` / `sr_world/sr_world.html` | `window.srHandoff.*`、`window.srWorld.*` |
| WebView 宿主 | `composelab/engine/cards/CarStage.kt` | `CarStage` Composable 参数、`CarHost` JS 接口 |
| 主业务 | `composelab/OverviewActivity.kt`、`VehicleSettings.kt` | `SetBinding`、`SoundStageHost`、`IslandHub.cmd()`、`vsCamFor()`、`vsPickGroup()` |
| 车辆数据 | `signal/SignalEngine.java`、`composelab/VehBus.kt` | `SignalEngine` 方法、`VehBus` 字段/方法、`rawOf`/`ageOf` 等 |
| 辅助数据 | `composelab/CardData.kt`、`CardCfgStore.kt`、`MusicStub.kt` | `CarSource`、`CarSnapshot`、`CardBus`、卡片配置、调试音乐桩 |
| 跨进程/投屏 | `SrBus.kt`、`SrGuardService.kt`、`SrMaskReceiver.kt`、`SettingsLink.kt` | 静态回调、无障碍幕布、广播动作、设置页衔接 |

**包名 / 组件（AndroidManifest）**

- applicationId：`com.avatar06.overview`；namespace：`com.avatar06.composelab`；`minSdk=31`、`targetSdk=31`、`compileSdk=37`。
- `com.avatar06.composelab.OverviewActivity`：MAIN/LAUNCHER，`singleTask`，横屏。
- `com.avatar06.composelab.HomeActivity`：HOME 入口。
- `com.avatar06.composelab.CardPanelActivity`、`com.avatar06.hmi.ui.wire.WireActivity`、`com.avatar06.hmi.ui.debug.DebugActivity`、`com.avatar06.hmi.ui.mijia.MijiaActivity`。
- `com.avatar06.composelab.SrGuardService`：AccessibilityService，权限 `BIND_ACCESSIBILITY_SERVICE`。
- `com.avatar06.composelab.CardOverlayService`：悬浮卡服务。
- `com.avatar06.composelab.SrMaskReceiver`：manifest 导出广播接收器（动作见 §7.3）。

**WebView 加载方式**：`shouldInterceptRequest` 把 `http://car.local/...` 映射到 APK 内 `assets/web/...`；默认页面 `car.html`，正式总览显式传 `page=v2/car_full.html`。生产 URL 由 `OverviewActivity` 拼装，形如：

```text
http://car.local/v2/car_full.html?glass=1&tame=1&fov=21&zoom=0.77&elev=0.09&azim=4.15&spin=0&vo=0.13&page=v2/car_full.html&clock=1&pose=cold&a=...&e=...&r=...&v=...&x=...
```

**页面加载/桥就绪的约定**

- 模型 ready：轮询 `window.car.info().ready`（没有 ready 回调）；`CarStage` 的冷启海报最长等 45s 后强制淡出。
- JS 桥名：`CarHost`（`addJavascriptInterface`），JS 回调跑在 JavaBridge 线程，`CarStage` 内部 `web.post` 回主线程后再调用 Kotlin 回调。
- WebView 设置：`javaScriptEnabled=true`、`domStorageEnabled=true`、`allowFileAccess=true`、`LOAD_NO_CACHE`、`WebView.setWebContentsDebuggingEnabled(true)`。

---

## 2. URL 参数（`car_full.html`）

| 参数 | 取值 | 作用 |
|---|---|---|
| `page` | `v2/car_full.html` | 由宿主 `CarStage.newCarWeb` 选入口；缺省 `car.html`（旧 LOD 模型） |
| `glass` | `1` | 关掉页面自带影棚渐变，背景交给宿主 Compose |
| `tame` | `1` | 压环境强度/金属度，车漆回到原厂冷银灰 |
| `fov` / `zoom` / `elev` / `azim` / `spin` / `vo` | 数字 | 取景参数；`vo` 是视锥横向偏移（屏宽归一），`spin=0` 禁自转 |
| `clock` | `0` / `1` | 是否显示 S0 时钟（生产传 `clock=1`，页面脚本会处理） |
| `pose` + `a` + `e` + `r` + `v` + `x` | `pose=cold|front|setting` 等 | 冷启首帧机位（来自 `HmiCamera.coldStartQuery`），**首帧即目标位姿**，避免 ready 当帧跳机位引发渲染进程 SIGTRAP |
| `gear` | `P/R/N/D` | 预览用假档位，模型加载末尾补放 `setGear` |
| `spd` | 数字 | 预览用假车速（km/h） |
| `doors` | `0..3` | 初始车门开合档 |
| `stage` | `park/eco/comfort/sport/custom` | 预览背景染色 |
| `m` | `1..5` | 预览驾驶模式（1 运动/2 舒适/3 节能/4 自定义/5→comfort） |
| `lbl` | `1/0` | 部件标签总闸；`1` 解禁显示，`0` 隐藏 |
| `int` / `intfloor` | `1` | 验收开关：显示内饰包 / 内饰地板 |
| `setting` | `1` | 冷启直达设置页的兼容开关（会触发 `gotoSetting`） |
| `perf` | `1` | 左下角性能叠字 |
| `hz` / `sel` / `parts` / `tap` / `open` / `surf` | 调试用 | 验收钩子，量产不带 |

---

## 3. 原生 → 3D 页面：`window.car.*` 全量接口

> 调用方式：`web.evaluateJavascript("window.car.xxx(...)")`。页面里 `window.car` 是同步对象，除 `crossFade*`、`setInteriorVisible`、`preloadInterior`、`carRetry` 返回 Promise 外，其余方法同步返回。  
> 坐标/尺寸口径：`hitTest/pickDebug/rayTest/triPick` 的 x/y 是页面 `canvas.getBoundingClientRect()` 下的 CSS 像素；`bbox()` 返回归一化值与屏幕像素值两套。

### 3.1 加载、状态与读回

| 接口 | 签名 | 返回/语义 |
|---|---|---|
| `info` | `info()` | `{ready:boolean, clips:number, radius:number}`；冷启就绪轮询用 |
| `state` | `state()` | `{ready, gear, light, lightMode, doors, doorFL, doorFR, doorBL, doorBR, trunk, frunk, charge}`；`door*` 按 `dCur > 0.05` 判，`trunk/frunk/charge` 按动画进度 `>0.5` 判；**所有控车/开合件的标准读回口** |
| `gear` | `gear()` | 当前档位 `'P'/'R'/'N'/'D'` |
| `gearMacro` | `gearMacro()` | 当前档位对应的机位宏对象 `{a,e,z,f,v,x,s,r}`，无则 `null` |
| `stage` | `stage()` | 当前背景染色档名（`park/eco/comfort/sport/custom`） |
| `bgFadeK` | `bgFadeK()` | 背景淡入进度 `0..1`；-1 表示无淡入 |
| `tod` | `tod()` | `{hue, target}` 当前/目标时间色温 |
| `selected` | `selected()` | 当前选中的部件 key 或 `null` |
| `parts` | `parts()` | 已建立索引的部件 key 数组（`Object.keys(PART)`） |
| `partRatio` | `partRatio(k)` | 部件实际行程 `0..1`；门读 `dCur`，尾门/前备箱/充电口读动画 `time/duration` |
| `labels` | `labels()` | `{muted, nodeHits, chip:{display,opacity,text,rect}, bar:{display}}`，标签/胶囊状态 |
| `bbox` | `bbox(what?)` | 返回 `null` 或 `{cx,cy,w,h,L,T,R,B,VW,VH,px,py,fov,zoom,azim,elev}`；`what='car'` 跳过内饰包，`'int'` 只量内饰，缺省全体 |
| `interiorState` | `interiorState()` | `{loaded, err, visible, opacity, floor, floorVisible, meshes, tris, mats, light:{i,dir,dirI,f0,layer,passes}, junkHidden, longTris, tries, retryAt, fatal, degraded, failLeft, carFatal, wantsVisible, committedVisible, visDelay, visHolds, visCommits}` |
| `crossFadeState` | `crossFadeState()` | `{running,t,dir,enter,land,end,reverse,easing,shellOn,seats,visible,want,committed,delay,latched,holds,commits,delayMs}` |
| `chargeOrbitState` | `chargeOrbitState()` | `{on,active,deg,phi,r}` |
| `musicState` | `musicState()` | `{on,phase,kernelReady,t,swapped,punchK,carVisible,layerOpacity,cardOpacity,exposure,firstFrameAt,firstLayerAt,enterAt}` |
| `camState` | `camState()` | 飞行中：`{a,e,z,flying:true,seg,via,t,a1,e1,r0,r1,pnow,t0,total}`；静止：`{a,e,z,flying:false}` |
| `dbgLive` | `dbgLive()` | 实时机位：`{az,el,zoom,camR,aimTy,dCur:{doorFL,doorFR,doorBL,doorBR}}`；不要读陈旧的 `__camDbg` |
| `themeVals` | `themeVals()` | `{pending:true}` 或 `{name,skyTop,fogCol[3],fogA[2],vigA,poolG,glowA[3],baseMix,theta}` |
| `perf` | `perf()` | 渲染统计：`calls/main/int/sum/avgCalls/frames/tris/lines/dustRange/dustVerts/programs/brUpN/brHoldN/brUpFirst/brHoldFirst` |
| `perfReset` | `perfReset()` | 清零 `RSTAT.calls/frames`，返回 `true` |
| `syncSample` | `syncSample()` | 同帧取样 `{t,n,pac,cam:{a,e,z},mx:[16个矩阵数]}` |
| `driveHookFired` | `driveHookFired()` | 行驶钩子是否已在本次行程触发过 |
| `dumpScene` | `dumpScene()` | 列出 root 之外所有 visible mesh 的 `{name,type,mat,pos,size}`，排查交接位残影用 |
| `deg` | `deg(k, on)` | 降级开关：`k` 取 `'i'|'sh'|'refl'|'fog'`；`sh` 为空操作；返回 `{i,sh,refl,fog}` |
| `glow` | `glow(v)` | 地面光晕目标强度，`v` clamp 到 `0..1`；返回写入后的目标值 |
| `setT` | `setT(t, frame)` | 宿主每帧注入单一时钟；返回 `true` |
| `onFlyDone` | `onFlyDone(cb)` | 飞行结束回调；静止时 `setTimeout(cb,0)`；参数非函数返回 `false` |
| `refreshBg` | `refreshBg()` | 模型 ready 或主题/色温变化后强制刷新背景 uniform（别名 `applyStageTint`） |
| `stepTod` | `stepTod(dt)` | 主循环每帧调用，推进时间色温 |
| `stepBgFade` | `stepBgFade()` | 主循环每帧调用，推进背景染色淡入 |
| `stepDriveHook` | `stepDriveHook(dt)` | 主循环每帧调用；`D` 挡且 `speed>5` 持续 2s 触发一次预留钩子（原生未接） |
| `stepMusicLayer` | `stepMusicLayer(now?)` | 主循环推进音乐层；`now` 缺省用 `nowT()` |
| `touchAct` | — | 代码里有 `window.car.touchAct?.()` 的可选调用，但 `car_full.html` **并未把它挂到 `window.car`**；不要依赖 |
| `carRetry` | `window.carRetry()` | 全局函数（不在 `window.car` 下）：清 `failLeft` 重试内饰加载，返回 `Promise<boolean>` |

### 3.2 档位、车速、灯光、驾驶模式、充电

| 接口 | 签名 | 返回/语义 |
|---|---|---|
| `setGear` | `setGear(g)` | 去首字符大写，非法值按 `N`；同档重复下发直接忽略；模型未 ready 时存 `__gearPending`；换挡有 450ms 防抖、1000ms 机位飞行；P/R/N 背景锁 `park`，D 放出 `__stageWant`；**不切换大灯**（灯只跟 `setLightMode`）；手动动过镜头后 15s 内换挡不抢镜头 |
| `setSpeed` | `setSpeed(kmh)` | 非有限数或 `<=0` 一律存 0；驱动轮速、车底光环/气流颜色（慢绿/中蓝/快红）；返回归一化后的 `speedRaw` |
| `setLight` | `setLight(on)` | 等价 `setLightMode(on ? 0 : 3)`；返回模式值 |
| `setLightMode` | `setLightMode(m)` | `m` 取 `0 自动 / 1 近光 / 2 远光 / 3 关闭`；越界 clamp 到 0；控制大灯/前位置灯/尾灯与光束片，**不影响氛围灯**；`lightMode=3` 时关闭 |
| `lightMode` | `lightMode()` | 当前灯光模式 `0..3` |
| `setMode` | `setMode(m)` | `1 运动→sport`、`2 舒适→comfort`、`3 节能→eco`、`4 自定义→custom`，其余→`comfort`；只在 `gear==='D'` 时立即 `setStage(name,0)`，否则只记 `__stageWant`，背景仍锁 `park`；返回当前 `STAGE_NOW` |
| `setStage` | `setStage(name, ms)` | `name` 取 `park/eco/comfort/sport/custom`，未知回 `park`；`ms>0` 走背景淡入，否则立即；返回归一化名称 |
| `setCharging` | `setCharging(on)` | 开关地面内向汇聚充电环；不动机位；返回布尔值。进充电页配 `chargeOrbitStart()`，退出配 `chargeOrbitStop()` |
| `chargeOrbitStart` | `chargeOrbitStart()` | 充电页专用 5s 纯 Y 轴环绕（进页 800ms 后起）；其它页调用不生效；返回 `true` |
| `chargeOrbitStop` | `chargeOrbitStop()` | 立即停在当前角；返回 `true` |
| `spin` | `spin(on, speed?)` | 车辆自转开关；`speed` 可选，默认保留原值 |

### 3.3 开合件（门、窗、后视镜、尾门、前备箱、充电口、加油口）

| 接口 | 签名 | 返回/语义 |
|---|---|---|
| `setPart` | `setPart(key, v)` | `v` clamp 到 `0..1`；门写逻辑目标 `dTgt`（`dCur` 平滑跟），其余单段动画件写 `action.time = min(dur*v, dur-0.001)` 并 `mixer.update(0)`，不重新 `play()`（避免 LoopRepeat 回卷）；未知 key / 动作未加载返回 `false`，成功返回 `true` |
| `togglePart` | `togglePart(k)` | 仅 `OPENABLE={doorFL,doorFR,doorBL,doorBR,trunk,frunk,charge}` 有效；门进下一挡（0 关/1 微开/2 半开/3 全开）并回调 `CarHost.onPartToggle(key, s>0)`；尾门/前备箱/充电口在 0/1 间切换；不可开合返回 `null` |
| `setDoors` | `setDoors(v)` | 四门同挡：`true→2`，`false/null→0`，数字按整数；返回 `doorStage` |
| `toggleDoors` | `toggleDoors()` | `(doorStage+1)%4`；返回新挡位 |
| `doorStage` | `doorStage()` | 四门总挡 `0..3` |
| `doorOpen` | `doorOpen()` | `doorStage > 0` |
| `clearSelection` | `clearSelection()` | 清选中光斑/框/标签 |
| `selectPart` | `selectPart(k)` | 选中部件并高亮（`PART` 中不存在则 `false`）；成功后调用 `window.CarHost.onPartSelect(key)`（**宿主未注册，仅页面侧调用**） |

**14 个部件 key 与 3D 动作映射**

| key | 名称 | GLB 动作名（`MAP`） | 选中后机位（`PART_CAM`） | 可开合 |
|---|---|---|---|---|
| `doorFL` | 左前门 | `door_L_FAction` | `side` | 是（4 挡） |
| `doorFR` | 右前门 | `door_R_FAction` | `side` | 是（4 挡） |
| `doorBL` | 左后门 | `door_L_BAction` | `side` | 是（4 挡） |
| `doorBR` | 右后门 | `door_R_BAction` | `side` | 是（4 挡） |
| `winFL` / `winFR` / `winBL` / `winBR` | 四车窗 | `Window_L_FAction` / `Window_R_FAction` / `Window_L_BAction` / `Window_R_BAction` | `side` | 否（可 `setPart`） |
| `mirrorL` / `mirrorR` | 左右后视镜 | `RearviewMirror_LAction` / `RearviewMirror_RAction` | `side` | 否（可 `setPart`） |
| `trunk` | 尾门 | `ReardoorAction` | `tail` | 是（0/1） |
| `frunk` | 前备箱 | `FrontTrunkAction` | `head` | 是（0/1） |
| `charge` | 充电口盖 | `ChargingPortAction` | `side` | 是（0/1） |
| `oil` | 加油口 | `OilFillerAction` | `side` | 否（可 `setPart`） |

- 整车级动作必须排除：`CarRootAction`、`CarBodyAction`、`CarLodAction`、`LOD_car_lodAction`（会连带缩放/位移）。
- 点击拾取是「射线 + 屏幕矩形」兜底：射线命中归属件需在命中点 `PART[k].box.expandByScalar(0.08)` 内；车头/车尾区（车体局部 `x < -1.02` 或 `x > 1.22`）命中车门归属会被丢弃，`setPickZone(h,t)` 可改这两阈值（默认 `[-1.02, 1.22]`）。
- 屏幕分区/件分组：`head / side / doors / tail / top` 等字符串由 `onPick(zone)` 回传；`vsPickGroup()` 会映射到设置页分组。

### 3.4 车漆、材质与内饰

| 接口 | 签名 | 返回/语义 |
|---|---|---|
| `setPaint` | `setPaint(r,g,b)` | 直接按**线性色**写车漆材质；返回命中的材质数；调色板推荐 `setPaintName` |
| `setPaintName` | `setPaintName(id)` | `id ∈ {orig, pearl, silver, sand, blue, black}`；同时切金属度/粗糙度/清漆/环境强度并做过渡；返回状态字符串（`'ok'` 或过渡状态） |
| `paintList` | `paintList()` | `[{id,name,hex}]` 六种车漆 |
| `paintDbg` / `paintIso` | `paintDbg()` / `paintIso(mode)` | 车漆材质/克隆/程序计数调试；`paintIso('clone'|'shared')` 单件染红定位共享材质 |
| `cabinEmit` | `cabinEmit(v?)` | 手动写座舱旧自发光；缺省=开门档默认强度；返回实际 emissive 值 |
| `setNodeVisible` | `setNodeVisible(re, v?)` | 正则（忽略大小写）匹配节点名或材质名批量设 `visible`；`v` 缺省 `false` 隐藏；返回命中数，root 未建返回 `-1`，正则非法返回 `-2` |
| `setInteriorEmit` | `setInteriorEmit(level?)` | 座舱旧打光：匹配 `ZuoYi|YiBiaoTai|PiGe|ZhongKong|FangXiangPan`，`level` 缺省 `1.3`，`0` 还原；返回去重材质数 |
| `setInteriorVisible` | `setInteriorVisible(v?)` | `Promise<boolean>`；缺省 `true`；转场中只写意图，40% 时间轴提交；UI-only 立即；模型未载时触发 `loadInterior()` |
| `setInteriorOpacity` | `setInteriorOpacity(t?)` | 不传=读当前浓度；传值写浓度并返回当前值 |
| `setInteriorFloor` | `setInteriorFloor(b?)` | 内饰地板开关；返回布尔值 |
| `preloadInterior` | `preloadInterior()` | 预加载 `interior_v1.glb`，不显形；返回 Promise |
| `setInteriorLight` | `setInteriorLight(v?)` | 座舱半球光强度 `0..4`；不传=读当前值 |
| `setInteriorDir` | `setInteriorDir(v?)` | 座舱方向光强度 `0..4`；不传=读当前值 |
| `setSeatWorld` | `setSeatWorld(list)` | 写入 4 个 `[x,y,z]`（车模空间，顺序主驾/副驾/后排左/后排右）；返回实际接收数量 `0..4` |
| `projectSeat` | `projectSeat(i)` | `i=0..3`；返回 `{x,y,z,u,v,onScreen}`（x/y 为 canvas 像素，u/v 为 0..1）；无坐标返回 `null` |
| `projectSeats` | `projectSeats()` | 四项数组 |
| `crossFade` | `crossFade(enterMs, landMs, endMs, reverseMs, easingName)` | 也接受对象 `{enter,land,end,reverse,easing}`；返回 `Promise`，完成值 `1`；内部走 `crossFade(1, opts)` |
| `crossFadeBack` | `crossFadeBack(reverseMs?)` | 反向淡出回整车；返回 Promise，完成值 `0` |
| `crossFadeAt` | `crossFadeAt(t?)` | 验收定格到 `t`（默认 1），不进 rAF，不用于联运；返回 Promise<状态对象> |
| `setView` | `setView(a,e,z)` | 无过渡直接改相机 `azim/elev/zoom` 并刷新活跃时间 |

### 3.5 机位与镜头

| 接口 | 签名 | 返回/语义 |
|---|---|---|
| `flyTo` | `flyTo(a, e, z, ms, la, vov, vox, scl, rr)` | 球坐标飞行。`a` 方位角(rad)、`e` 仰角(rad)、`z` zoom、`ms` 时长、`la` 前视偏移、`vov` 纵向视锥、`vox` 横向视锥、`scl` 车缩放、`rr` 相机半径(米，给定时压过 z)；`ms<=0` 直接落位不渲染飞行；大角度自动走中继拱高。返回 `true` |
| `preset` | `preset(name, ms?)` | 按 `PRESETS` 飞；也支持调试串 `'a=…,e=…,z=…,r=…'`；`doors>0` 的机位先开门 300ms 再飞；外观机位自动复位四门；返回 `false` 表示无名机位 |
| `gotoHandoff` | `gotoHandoff(ms?, cb?)` | 抬到 SR 交接位 `handoff`（唯一入口），默认时长 `HANDOFF_MS`；可挂 `onFlyDone` 回调；返回 `false` 表示无 `handoff` |
| `enterHome` | `enterHome(ms?)` | 冷启就绪后从远场推近到 `front`，默认 800ms；返回 `true` |
| `gotoSetting` | `gotoSetting(ms?)` | 首页 → 设置机位 `setting` 并压掉部件标签；默认 `SETTING_MS`；返回 `true` |
| `gotoHome` | `gotoHome(ms?)` | 设置机位 → 按当前档位宏（`gearMacro`）或 `home` 回落；恢复标签显示；延迟 300ms 关门；返回 `true` |
| `loadModeTints` | `loadModeTints(url?)` | 读取 `mode_tints.json` 模式染色表（读不到静默回退内置表） |

**`PRESETS` 稳定名称（可传给 `preset` / `gotoHandoff` 用 `handoff`）**  
`home, head, side, doors, tail, paint, top, horizon, musicStart, music, cold, front, camChargeStage, camDoorFL, camDoorFR, camTrunk, camFrunk, camClimate(作废保留), camSeat(作废保留), camLight, camDoors, camSound, camStatus, camCharge, camMode, camCabin, handoff, setting, setMode, setDoors, setClimate`。  
设置页 `vsCamFor()` 实际使用：`camCabin / camMode / camLight / camDoors / camSeat(作废) / camClimate(作废) / camSound / camStatus / camCharge`。

### 3.6 点击拾取与验收调试

| 接口 | 签名 | 返回/语义 |
|---|---|---|
| `hitTest` | `hitTest(x,y)` | 该 CSS 像素点命中部件 key 或 `null` |
| `pickDebug` | `pickDebug(x,y)` | 返回逐层命中调试数组 `PICK_DBG`（名字/归属/距离/车体局部坐标） |
| `rayTest` | `rayTest(x,y)` | 射线前 8 个命中：`[[name,key,dist,transparent,opacity],...]` |
| `setPickZone` | `setPickZone(h,t)` | 改车头/车尾屏蔽阈，返回 `[h,t]` |
| `labelSuppress` | `labelSuppress(v?)` | 标签总闸；缺省 `true` 压掉、`false` 解禁；返回生效状态 |
| `triPick` | `triPick(x,y)` | 内饰包前 6 命中：`[{n,mat,t,d,p:[x,y,z]}]` 或 `null` |
| `triBox` | `triBox(name,t)` | 单三角屏幕框 `{name,t,idx,L,T,R,B,w,h,edge}` 或 `null`/错误码 |
| `triHide` | `triHide(name,t)` | 单三角面积归零（不改几何）；返回 `{name,t,n,orig,hidden}` 或错误 |
| `triShow` | `triShow()` | 恢复所有被 `triHide` 隐藏的三角，返回恢复数量 |

### 3.7 音乐页接口（`MUSIC-INC` 默认关）

| 接口 | 签名 | 返回/语义 |
|---|---|---|
| `enterMusic` | `enterMusic()` | 进音乐页；默认 `MUSIC.kernelReady=false`，走 300ms 遮罩后请求宿主 `CarHost.onMusicLaunch()`；`kernelReady=true` 才走内置 `musicLayer` |
| `exitMusic` | `exitMusic()` | 退音乐页 |
| `setMusicKernelReady` | `setMusicKernelReady(v?)` | 不传=读；传值切换并更新卡面副标题，返回布尔值 |
| `musicKernelReady` | `musicKernelReady()` | 当前值 |
| `musicCoverDone` | `musicCoverDone()` | 宿主无论拉起音乐 App 成功/失败都要调用，撤掉音乐启动遮罩；返回 `true` |
| `stepMusicLayer` | `stepMusicLayer(now?)` | 推进音乐层动画；由主循环调用 |

### 3.8 主题（`uTheme` 通道）

| 接口 | 签名 | 说明 |
|---|---|---|
| `applyTheme` | `applyTheme(obj)` | 可写 `skyTop, fogCol[3], fogA[2], vigA, poolG, glowA[3], baseMix, theta`；`THU` 未建时挂 `__themePending` 返回 `null`；成功返回 `themeVals()` |
| `themeVals` | `themeVals()` | 读回当前主题参数 |

> `?theme=dark|light` / `?themeJson=` 是通过 URL 注入 `applyTheme` 的调试路径（页面内置 `THEME_DARK/THEME_LIGHT`）。

---

## 4. 3D 页面 → 原生：`window.CarHost`（唯一 JS 桥）

| 方法 | 签名 | 原生状态 | 触发/语义 |
|---|---|---|---|
| `onPick` | `onPick(zone: String)` | **已注册**（`CarStage` → `onPick` → `OverviewActivity`） | 页面点击车体，`zone` 为分区字符串（`head/side/doors/tail/top` 或部件名）；`vsPickGroup()` 转设置页分组后打开设置页，不做车控 |
| `onPartToggle` | `onPartToggle(key: String, open: Boolean)` | **已注册** | 页面内直接开合门/尾门等；原生同步本地 `doorsOne/doorsAll`（门），并跳设置页分组；不写实车 |
| `onMusicLaunch` | `onMusicLaunch()` | **已注册** | `enterMusic()` 的 false 分支：300ms 遮罩后请宿主拉起系统音乐 App；宿主最后必须回 `window.car.musicCoverDone()` |
| `onPartSelect` | `onPartSelect(key: String|null)` | **未注册** | 前端 `selectPart()` 会尝试调用；若宿主需要监听，必须在 `CarStage` 的 bridge 对象加 `@JavascriptInterface fun onPartSelect(...)` |
| `onMusicAction` | `onMusicAction(act: String)` | **未注册** | 音乐层按钮 `play` 等会尝试调用；需宿主自行加桥 |
| `AndroidBridge.onDriveStart` | `onDriveStart(speed: Int)` | **未注册** | 前端 `stepDriveHook` 预留；`D` 挡 + 车速 >5 持续 2s 调用一次 |
| `window` 事件 `avatar:drive` | `CustomEvent('avatar:drive',{detail:{speed}})` | **无原生监听** | 同上，预留钩子 |

> 如果要把这些「前端已调用但宿主未注册」的桥补上，注意桥对象必须在 `CarStage` 创建 WebView 时 `addJavascriptInterface(bridge, "CarHost")`，并 `web.post { ... }` 切主线程；不要在前端直接改 URL/Activity。

---

## 5. 车辆信号与数据接口（`SignalEngine` / `VehBus`）

### 5.1 `SignalEngine`（`com.avatar06.signal.SignalEngine`）

**三路 logcat 真源**（可执行文件固定 `/system/bin/logcat`，不走 PATH）：

| 通道 | tag | 解析结果 key |
|---|---|---|
| VEHICLE_SIGNAL 主通道 | `VEHICLE_SIGNAL:I` | 增量 `[KEY]...value X to observers` → `KEY`；快照 `VehicleState{k=v,...}` → `VS.<k>`（跳过 `doorStates*`、`seatStates*`） |
| VSS / VHAL | `vendor.huawei.hardware.automotive.vehicle@2.1-service:I` | `path=Vehicle.Cabin.Xxx, Read Value: Y` → `VSS.Vehicle.Cabin.Xxx` |
| Tuanjie | `Tuanjie:I` | `DriveFeature => Change drive mode. mode -> N` → `dm.mode` |

**公共方法**

| 方法 | 返回 | 说明 |
|---|---|---|
| `new SignalEngine(Context)` | — | 恢复 SharedPreferences `signals` 里上次 Map；空则读 `assets/seed.txt`（每行 `key\t值`） |
| `start()` | `void` | 启动三路 logcat 流（可重复调，有 `running` 守卫） |
| `stop()` | `void` | 停止并销毁 logcat 进程 |
| `seed()` | `void` | 后台线程 `logcat -d -v time -s VEHICLE_SIGNAL:I`，把环形缓冲历史值捞成种子；**清过 logcat 缓冲就捞不到** |
| `save()` | `void` | 4 秒节流落盘到 SharedPreferences `signals`（key 为 `data`，`\n` 分行、`\t` 分列） |
| `values()` | `Map<String,String>` | 全量原始键值 |
| `get(key)` | `String?` | 单键原始字符串 |
| `seenCount()` | `int` | 累计解析到的有效值条数（`save()` 也会增） |
| `lastAnyMillis()` | `long` | 最近一次 `put` 的 `System.currentTimeMillis()` |
| `stampOf(key)` | `long` | 该 key 最近更新时间戳；0 表示资产/落盘垫底值 |
| `liveCount()` | `int` | 本次进程流式（live）见到的 key 数量 |
| `vssCount()` | `int` | VSS 解析计数 |
| `lastError()` | `String` | 最近错误短串 |
| `debug()` | `String` | `lines=… keys=… err=… | lastLine` |

**解析规则要点**

- `VEHICLE_SIGNAL` 行支持 `[KEY] value X to observers` 与 `[KEY]get value = 1!` 两种格式，会剥掉前导 `=` 和尾部 `!`。
- `VehicleState{...}` 快照中 `doorStates*`、`seatStates*` 位图串被显式跳过，不解析。
- VSS 值不会自动做单位换算，原样存字符串（如 `22.500000`）。
- 日志事件驱动，**空闲不会周期上报**；后台从别的 Activity 启动时若没根权限/权限被回收，`READ_LOGS` 失效会返回空。

### 5.2 `VehBus`（`com.avatar06.composelab.VehBus`）

`VehBus` 是 Compose 侧唯一适配层：每 250ms 把 `SignalEngine.values()` 同步进 `raw` + `stamp`，驱动 `mutableStateOf` 字段，UI 直接读。字段全部可空，`null` = 没拿到。

**字段**

| 字段 | 类型 | 来源 key | 换算/口径 |
|---|---|---|---|
| `pct` | `Int?` | `BATTERY_CAPACITY` | `toFloat().toInt()`，电量 % |
| `rangeTotal` | `Int?` | `BATTERY_TOTAL_REMAINING_RANGE` | km，整数 |
| `rangeFuel` | `Int?` | `BATTERY_FUEL_REMAINING_RANGE` | km，整数 |
| `rangeEv` | `Int?`（只读派生） | 综合−用油 | `max(rangeTotal - rangeFuel, 0)`；任一缺则 `null` |
| `tempIn` | `Float?` | `AMBIENCE_INSIDE_AMBIENT_TEMPERATURE` | 原值 `toFloat()`（代码未做 ÷10；若实车发的是 ×10 原值，显示前需核实） |
| `tpFl/tpFr/tpRl/tpRr` | `Float?` | `TIRES_TIRE_PRESSURE_ROW1_LEFT/RIGHT`、`ROW2_LEFT/RIGHT` | 原值 kPa ÷ 100 → bar |
| `speed` | `Int?` | `VehicleSpeedLiveData` | `toFloat().toInt()`，km/h |
| `gear` | `String?` | `TRANSMISSION_TRANSMISSION_GEAR`（1 P / 2 R / 3 N / 4 D；其它保留原串）或 `VS.gear`（取首字符大写） | 字符串 `P/R/N/D`；`VS.gear` 是落盘恢复/快照兼容 |
| `driveMode` | `Int?` | `dm.mode`（仅接受 1..5） | 1 运动 / 2 舒适 / 3 节能 / 4 智能 / 5 自定义 |
| `lock` | `String?` | `VS.centralLock` | `LOCKED` / `UNLOCKED`，转大写 |
| `volt` | `Float?` | `BATTERY_CHARGING_REAL_TIME_VOLTAGE` | 原值 |
| `curr` | `Float?` | `BATTERY_CHARGING_REAL_TIME_CURRENT_1000MS` | 原值 |
| `ready` | `Boolean`（只读） | — | 同步线程收到第一帧后置 `true` |
| `lineCount` / `keyCount` / `lastAt` / `lastErr` | 只读状态 | — | 自检卡/调试用 |

**方法**

| 方法 | 签名 | 语义 |
|---|---|---|
| `boot` | `boot(Context)` | 启动 `SignalEngine.seed()+start()`、起 `veh-sync` 线程；先读旧 `veh_sig` 快照垫底 |
| `stop` | `stop()` | 停三路 logcat |
| `save` | `save(Context)` | 保存 `veh_sig` 快照 |
| `rawOf` | `rawOf(key: String): String?` | 取任意原始信号字符串（含 `VS.*`、`VSS.*`、`dm.mode`） |
| `ageOf` | `ageOf(key: String): Long` | 距今毫秒；从未更新返回 `-1` |
| `fresh` | `fresh(key, maxAgeMs=120000): String?` | **注意：当前实现无论是否超时都返回 `raw[key]`**（`if (ageOf in 0..max) v else v`），要判新鲜请自己用 `ageOf(key)` |
| `boolOf` | `boolOf(key): Boolean?` | `true/1` → true，`false/0` → false，其余 null |
| `floatOf` / `intOf` | `floatOf(key)` / `intOf(key)` | 转浮点/取整；失败 null |
| `overrideGear` / `overrideSpeed` / `overrideMode` | 对应 setter | 调试覆盖；写进 `simGear/simSpeed/simMode`，非 null 时压过真信号，仅进程内存 |
| `clearOverride` | `clearOverride()` | 清除三根覆盖杆 |
| `simActive` | `Boolean`（只读） | 当前是否有任一覆盖 |

**实车对接注意事项**

- `READ_LOGS` 权限是硬门槛；未授权时 `SignalEngine` 的 proc 返回空，`ready` 长期 `false`。
- 首次启动/覆盖安装后，`seed()` 依赖 logcat 环形缓冲把历史值补出来；**装包前执行 `adb logcat -c` 会直接清掉这批种子**，导致首屏大量 `--`，直到各信号再次因事件上报。
- `SignalEngine` 的 SharedPreferences 是 `signals`，`VehBus` 兼容垫底是 `veh_sig`；落盘值时间戳为 `0`，只能当垫底，不能当实时。
- 这辆车没有 `car_service`，不要尝试 `CarPropertyManager`/`CarPropertyService`；`com.huawei.ivi.vehicle` 等系统包不等于对外 API。
- 夜间/白天、门/窗/空调/座椅等扩展信号：当前 `VehBus` 没有强类型字段；需要先实测确认 logcat 中有对应 key，再在 `SignalEngine`/`VehBus` 里显式解析，不能凭 VSS 枚举猜。

---

## 6. 原生业务/UI 接口

### 6.1 `CarStage` Composable（`composelab.engine.cards`）

```kotlin
internal fun CarStage(
    mod: Modifier = Modifier,
    query: String = CARD_QUERY,
    onStage: ((WebView) -> Unit)? = null,
    onPick: ((String) -> Unit)? = null,
    onPartToggle: ((String, Boolean) -> Unit)? = null,
    onMusicLaunch: (() -> Unit)? = null,
    poster: Int? = null
)
```

- `onStage`：WebView 创建后立刻回调，宿主保存 `web` 句柄用于 `evaluateJavascript`。
- `onPick(zone)`：页面点击车体分区；`onPartToggle(key, open)`：开合件切换；`onMusicLaunch()`：音乐拉壳请求。
- `poster`：冷启海报资源 id，`info().ready` 或 45s 超时后淡出；当前 `OverviewActivity` 未传（避免旧机位闪图）。

### 6.2 `OverviewActivity` 对 3D 的下发约定

- 档位：`LaunchedEffect(gear, stage)` → `window.car.setGear('$gear')`；未就绪写 `window.__gearPending`。
- 车速：`setSpeed($speed)`；未就绪写 `__speedPending`。
- 灯光：`setLightMode($lightMode)`；未就绪写 `__lightPending`。
- 驾驶模式：`modeStage` 换算 `1→1, 3→3, 5→4, 其余→2`（3D 侧无「智能」档，映射到舒适）→ `setMode($modeStage)`；未就绪写 `__modePending`。
- 充电页：进页 `setCharging(1)` + `chargeOrbitStart()`；离页 `setCharging(0)` + `chargeOrbitStop()`；充电口盖开关 `setPart('charge', 1/0)`；尾门/前备箱 `setPart('trunk'|'frunk', 1/0)`。
- 车门：面板总开合 `setDoors(bool)`；单门 `setPart('doorFL'... , 0.62/0)`；读回 `state()` 的 `door*` 布尔计数。
- 车漆：`setPaintName(id)`。
- 设置页机位：`preset(name, ms)`；进/出座舱音效页目前仍是旧过渡路径（`SOUND_ENTER_JS`/`SOUND_EXIT_JS`，注释明确「待 #29 交叉淡入控制器替换」）：`preset('camSound',780)` → 轮询 `info().ready` → `crossFade(200,780,980,300,'easeInOutCubic')`；退出 `crossFadeBack(300)`。
- 座舱页旧路径（同样标注待替换）：`setNodeVisible` 隐藏 `^E16_BlackTop`、`ChuangHu|BoLi|Glass`、`^E16_ZhuTi_geo`，`setInteriorEmit(1.3)`，`preset('camCabin',780)`；退出反向。
- 皇帝位探针：`SEAT_PROBE_JS` 调 `projectSeat(0..3)` 取 `[u,v,onScreen]`，Kotlin 侧乘 2560×1440 后再按 `x∈[1420,2540]` 判断可见。
- 命令回执：`IslandHub.cmd(web, js, doing, done, tone, delayMs, read)`：
  - 立即 `evaluateJavascript(js)`；若返回字面量 `"false"` 记「3D 未响应」；
  - 默认延时 520ms（门/尾门 1500ms）后执行 `STATE_JS = (window.car&&window.car.state)?JSON.stringify(window.car.state()):''`；
  - `read` 接收解析后的 `JSONObject` 返回副文案。
- 拾取分组：`vsPickGroup(hit)` 将 `door*/window*/mirror*` → `doors`，`seat*` → `cabin`，`light*/lamp*/headlight*` → `light`，`charge*` → `charge`，`wheel*/tire*` → `status`，`doors/side/tail/trunk/frunk` → `doors`，`head` → `light`，`top` → `cabin`，其余 `null`。
- 机位分组：`vsCamFor(key)` 映射见 §3.5；`cabin → camCabin`、`mode → camMode`、`light → camLight`、`doors → camDoors`、`sunroof → camDoors`、`ambient/sound → camSound`、`status → camStatus`、`charge → camCharge`；`seat/camera` 旧映射 `camSeat/camClimate` 保留但页面机位已作废。

### 6.3 `SetBinding`（VehicleSettings）

```kotlin
internal class SetBinding(
    val gear: String = "P", val speed: Int = 0,
    val pct: Int = -1, val range: Int = -1, val tempIn: Float = Float.NaN,
    val tp: List<Float?> = emptyList(), val lock: String? = null, val volt: Float? = null,
    val driveMode: Int = 2, val onMode: (Int) -> Unit = {},
    val lightMode: Int = 0, val onLight: (Int) -> Unit = {},
    val doorsAll: Boolean = false, val doorsOne: List<Boolean> = listOf(false,false,false,false),
    val onDoor: (Int, Boolean) -> Unit = { _, _ -> }, val onDoorsAll: (Boolean) -> Unit = {},
    val windows: List<Boolean> = listOf(false,false,false,false), val onWindow: (Int, Boolean) -> Unit = { _, _ -> },
    val acOn: Boolean = true, val onAcOn: (Boolean) -> Unit = {},
    val acTemp: Float = 22f, val onAcTemp: (Float) -> Unit = {},
    val acFan: Int = 3, val onAcFan: (Int) -> Unit = {},
    val seatHeat: Int = 0, val onSeatHeat: (Int) -> Unit = {},
    val paint: String = "pearl", val onPaint: (String) -> Unit = {}
)
```

> 设置页是**定制 UI**，不是原厂设置；车门/车窗/空调/座椅等只维护本地 state，原码注释：「目前只有界面与状态，不联动 3D，也不下发实车；数据层没有这些信号，宁可标演示也不假装读到真值」。唯一写入 3D 的是灯光、车漆、机位、座舱过渡。

### 6.4 `SoundStageHost`（音效页挂 3D 的唯一抽象）

```kotlin
internal interface SoundStageHost {
    fun setInteriorVisible(v: Boolean)
    fun setInteriorOpacity(t: Float)   // 0..1；200→980ms 曲线归 3D/镜头线，不接受 UI 线自排
    fun projectSeat(index: Int): Offset
}
```

- 当前实现 `SoundStageStatic` 是静态占位（四点固定 0.30/0.70 等），真正接 `crossFade`/`projectSeat` 尚未替换到调用点。

### 6.5 `CarSource` / `CarSnapshot` / `CardBus`（卡片数据层）

```kotlin
data class CarSnapshot(
    val pct: Int, val rangeKm: Int, val energy: Float, val temp: Int,
    val pressure: Float, val atMs: Long, val src: Src
) { val stale: Boolean get() = System.currentTimeMillis() - atMs > 90_000L }

enum class Src(val label: String, val badge: String) {
    Demo("演练", "演"), Screen("读屏", "读"), Manual("手动", "估"), Batt("车机电池", "车")
}

interface CarSource {
    val src: Src
    fun read(ctx: Context): CarSnapshot?
}
```

- `DemoSource`（演示）、`ScreenSource`（无障碍读屏正则）、`ManualSource`（手动+GPS 里程扣减）、`BatterySource`（车机电池广播）、`OdoMeter`（定位里程）。
- `CardBus`：`mode`、`snap`、`srcLabel/srcBadge`、`pct/energy/temp/range/pressure`（过滤 `stale`）、`boot/choose/pull` 等；`stale` 阈值 90s。
- 这套是卡片墙的旧数据口径，**不是 3D 实时信号主路径**；3D/总览的挡位/车速/驾驶模式直接读 `VehBus`。

### 6.6 其他辅助接口

- `CardCfgStore`：SharedPreferences `caroverview.cardcfg`，key `cfg`，格式 `key,on,size,col;...`；`Item(key, on, size, col)`，`size 0=198×121 / 1=198×190 / 2=277×190`，`col 0=左/1=右`；`raw/load/save/encode/wOf/hOf`；默认键 `clock,music,ac,energy,mijia,mode`；老配置迁移自动加 `mijia`。
- `MusicStub`（debug only）：`start(ctx):Boolean`（release 直接 false）、`stop()`、`controller(ctx):MediaController?`；3 首假歌，提供 play/pause/next/prev/seek。
- `SrBus` 静态回调：`onEnter`、`onReveal`、`onBack`、`onSettingIn`、`onSettingOut`、`onFreeze(ms)`、`onHandoff`、`onPreset(name)`、`onBox`；`requestFreeze(ms)`、`requestHandoff()`、`clear()`。只允许持有当前活着 Activity 的回调，Activity 离开必须清。
- `SettingsLink`：`enter():Boolean`（无障碍服务没起返回 false，不许退化 `startActivity`）、`exitIfReturning()`、`forceExit()`；常量 `IN_MS=765`、`MASK_LEAD_MS=420`、`OUT_MS=766`、`EXIT_REVEAL_MS=280`。

### 6.7 `srHandoff` 与 `srWorld`

**`window.srHandoff`**

| 方法 | 说明 |
|---|---|
| `enter(opt)` | 两段式 SR 入场：先 `car.gotoHandoff(ms)` 抬机位，同时提前起幕；`opt.ms` 默认 `HANDOFF_MS`；状态 `3d→busy→sr` |
| `to(opt)` | 只盖底；盖满后显示 `sr_world` iframe、调 `srWorld.enter()`，世界 ready 后自动 `reveal()`；`opt.onCover/done` 可选 |
| `back(opt)` | 反向退出：上幕、销毁 srWorld iframe、用 `gearMacro().flyTo(...s=1)` 回当前档位机位/或 `gotoHome` |
| `reveal()` | 撤幕；早于 `REVEAL_AT_MS` 会排到 deadline 后再撤 |
| `theme(t?)` | 读/设幕布主题 `day/night` |
| `world()` | 返回 iframe 内 `srWorld` 对象（可能为 `null`） |
| `mask(c)` | 显式设幕布底色；传 `null/undefined` 恢复跟随世界雾色 |
| `worldFrame()` | 返回 srWorld iframe 元素或 null |
| `state()` | 当前状态字符串 `3d / busy / sr` |
| `carBox()` | 透传 `window.car.bbox()`，无则旧常量框 |
| `timings()` | `{wipe,fade,revealAt,handoff}` 毫秒常量 |

**`window.srWorld`（iframe 内）**

| 方法 | 说明 |
|---|---|
| `ready` | Promise，模型/世界加载完 resolve |
| `isReady()` | 布尔 |
| `bgColor()` / `maskColor()` | 当前雾色 sRGB 十六进制字符串 |
| `setTod(v, ms?)` | 时间色 `0..1`，默认过渡 1200ms |
| `tod()` | 当前 tod |
| `enter()` / `exit()` | 自建世界淡入/淡出（由 srHandoff 调） |
| `setSpeed(kph)` | 世界车速（内部 ÷3.6 转 m/s） |
| `setRoute(lane, from, to)` | 推荐车道 `1..4`（0 关），`from/to` 沿环线米数 |
| `stats()` | `{fps,calls,tod,s}` |
| `proj(off, dist)` | 路面点投影到屏幕像素 `[x,y]` |
| `dbg()` | 剔除/draw 预算统计 |
| `boot()` / `warm()` / `gmerge()` / `mgeo()` / `dlog()` | 启动/预热/合并/几何/记账调试 |

---

## 7. 车机操作/调试入口

### 7.1 Activity 启动/调试 extra

```bash
adb shell am start --user 12 -n com.avatar06.overview/com.avatar06.composelab.OverviewActivity \
  --es gear D --es speed 60 --es mode 1
adb shell am start --user 12 -n com.avatar06.overview/com.avatar06.hmi.ui.debug.DebugActivity
```

- `OverviewActivity` 识别的调试 extra：`gear`（字符串，如 `--es gear D`）、`speed`（字符串整数，如 `--es speed 60`）、`mode`（字符串整数 1..5，如 `--es mode 1`）、`openSettings`(bool)、`settingsDetailL/settingsDetailR`、`hs`(int hotzone shift dp)、`musicstub`(bool)、`skin`、`shell`(bool)、`bigmusic`(bool)、`sr="1"`、`perf="1"`、`hz`。
- `stayCold`、`forceReady`、`musicstub` 等也由 `OverviewActivity` 读取。
- `DebugActivity` 入口在车辆设置页右上「调试」，也可 adb 直开；通过 `VehBus.overrideGear/overrideSpeed/overrideMode` 注入台架值，离开页面覆盖仍生效，点「恢复真信号」才 `clearOverride()`，退出 App 进程即失效。

### 7.2 显式广播（`SrMaskReceiver`，必须带 `--user 12` 与 `-n`，不能省）

```bash
adb shell am broadcast --user 12 \
  -n com.avatar06.overview/com.avatar06.composelab.SrMaskReceiver \
  -a com.avatar06.overview.SR_MASK_SHOW --es theme day
```

| Action | extra | 作用 |
|---|---|---|
| `com.avatar06.overview.SR_MASK_SHOW` | `theme=day|night` 或 `color` int | 系统幕布显色 |
| `...SR_MASK_HIDE` | — | 撤幕 |
| `...SR_AUTO` | `on=on|off`、`theme`、`hold` int | 自动接管配置 |
| `...SR_ENTER` / `SR_REVEAL` / `SR_BACK` | — | 调 `SrBus.onEnter/onReveal/onBack`（页面交接态） |
| `...SR_PRESET` | `name` 默认 `handoff` | 调 `SrBus.onPreset` |
| `...SR_BOX` | — | 调 `SrBus.onBox` |
| `...SR_FREEZE` | `ms` long、`phase=shot|arm|go|px` | 冻结帧测试 |
| `...SR_HANDOFF` | — | 触发整条交接链 `SrBus.requestHandoff()` |
| `...SETTING_ENTER` / `SETTING_BACK` | — | `SettingsLink.enter()` / `forceExit()` |

> 这台车机对 shell 的隐式广播不投递给运行时接收器，manifest 隐式也会被拦；**必须 `-n` 显式组件**。

### 7.3 无障碍服务

```bash
adb shell settings put secure enabled_accessibility_services \
  com.avatar06.overview/com.avatar06.composelab.SrGuardService
adb shell appops set com.avatar06.overview SYSTEM_ALERT_WINDOW allow
```

- `SrGuardService` 常量：`ACTION_SHOW/HIDE/AUTO/SETTING` 同 `SrMaskReceiver`；`DAY=0xFFC6CDD9`、`NIGHT=0xFF1B212D`、`FADE_MS=180`、`DOCK_X=574f`、`DOCK_Y=1376f`、`HOLD_MS=4500`、`FADE_OUT_MS=400`。
- 公共静态方法：`alive()`、`show(color)`、`hide()`、`freeze(ms,fade)`、`freezeArm()`、`storeFreeze(...)`、`showNow(...)`、`freezeGo(...)`、`enterSetting(x,y)`、`coverSettingExit()`、`configure(auto,theme,hold)`、`stateText()`、`autoOn()`。
- SR 遮罩 `showNow`/`freeze` 依赖 PixelCopy 截当前窗口；`SettingsLink.enter()` 用无障碍 `dispatchGesture` 点原厂 Dock 齿轮，shell `input tap` 点不到 Dock。

---

## 8. 对接清单（给 sandbox AI / 下一棒照做）

| 想接的能力 | 用哪个接口 | 备注 |
|---|---|---|
| 档位 → 3D | `window.car.setGear('P|R|N|D')` | 先读 `VehBus.gear`；未知传 null 不要硬造；不要重复周期猛推（同档忽略，但镜头会被 450ms 防抖吃掉） |
| 车速 → 3D | `window.car.setSpeed(kmh)` | `VehBus.speed` 为 null 时传 0 只用于展示，需按缺数降级策略标注；速度影响轮速/光环 |
| 灯光开关/近光 → 3D | `window.car.setLightMode(0..3)` | 实车 `LIGHT_LOW_BEAM_STATUS` 若要走，先实测确认有该 key；不要假设 `VehBus` 已解析它 |
| 驾驶模式 → 3D 背景 | `window.car.setMode(1..4)` | 3D 侧没有「智能」；`5 智能` → 传 2 舒适，`5 自定义` → 4 |
| 车门/尾门/前备箱/充电口展示 | `setPart(key, 0|1)` 或 `setDoors()/togglePart()` | 只动 3D 演示，不写实车；读回 `state()` 的布尔值 |
| 充电场景 | `setCharging(1)+chargeOrbitStart()`；退出 `setCharging(0)+chargeOrbitStop()` | 机位 `preset('camChargeStage')` 由页面/宿主按场景调用 |
| 车漆展示 | `setPaintName('orig|pearl|silver|sand|blue|black')` | 默认 `pearl` |
| 座舱/音效页过渡 | `crossFade(...)` / `crossFadeBack()` / `projectSeat()` / `crossFadeState()` | 进页前先确认 `info().ready`；`setInteriorVisible` 在转场中只记意图，40% 提交 |
| 读任意实车原始信号 | `VehBus.rawOf(key)` + `VehBus.ageOf(key)` | 不要用 `fresh()` 判新鲜（当前实现不筛 age）；`ageOf==-1` 是没实时见过 |
| 判断信号是否真的活着 | `SignalEngine.liveCount()`、`values()`、`lastAnyMillis()` | 不能把 SharedPreferences 落盘旧值当实时；`READ_LOGS` 失效为空 |
| 新增信号解析 | 改 `SignalEngine.parse/parseVss/parseDm` → `VehBus.applyField` | 先实车 logcat 取证确认 key；不要凭技能里的 VSS 枚举猜；改完重装 + `pm grant READ_LOGS` |
| 监听 3D 点按/开合 | `CarStage(onPick=..., onPartToggle=...)` 或补 `CarHost.onPartSelect` | 目前 `onPartSelect` 未注册 |
| 音乐卡拉壳 | `CarHost.onMusicLaunch` + `window.car.musicCoverDone()` | 宿主成功/失败都必须回调 `musicCoverDone` |

### 8.1 已知缺口与不要踩的坑

1. **前端已调用但宿主未实现**：`CarHost.onPartSelect`、`CarHost.onMusicAction`、`AndroidBridge.onDriveStart`、`window` 的 `avatar:drive` 事件、`window.car.touchAct`（被 `HmiCamera` 条件调用但未挂载）。补齐时改 `CarStage`/`OverviewActivity`，不要改沙盒外文件。
2. **正在替换的旧过渡路径**：`OverviewActivity` 的 `CABIN_ENTER_JS/CABIN_EXIT_JS` 和 `SOUND_ENTER_JS/SOUND_EXIT_JS` 仍是旧 `setInteriorEmit`/三层剥除 + `crossFade` 拼接，原码注释写「待 #29 双模型交叉控制器落地后整体替换」。新对接应走 `crossFade/crossFadeBack/interiorState/crossFadeState`。
3. **`fresh()` 名不副实**：`VehBus.fresh()` 当前两分支都返回 `v`；判新鲜用 `ageOf()`（或临时修正实现后再用）。
4. **`setGear` 与 `setLightMode` 解耦**：换挡不动灯，灯只跟灯光开关；不要把「挂 D 亮大灯」写进上层，否则实车逻辑假。
5. **`setMode` 只改背景色，不改镜头**；驾驶模式微动镜头由 `HmiCamera.modeNudgeJs` 另发 `flyTo`。首页 `modeNudge` 与 `setMode` 是两路。
6. **`ms=0` 的飞机会短路不渲染帧**：`flyTo` 的 `ms<=0` 分支只写相机变量、`touchAct`，不会触发新的渲染帧；要截屏/出帧验收必须用 `ms>0`（例如 320/600ms），等落位后 `screencap`/`toDataURL`。
7. **`start`/`stop` 作用域**：`VehBus.boot()` 只在 `OverviewActivity` 启动时调一次（进程单例）；别在子页面重复 `SignalEngine` 实例，否则多路 logcat 重复读。
8. **`onPick` 只开设置分组**：`vsPickGroup` 拿到的分区/件名只用来 `settingsOpen=true; pickGroup=g`，不做任何车控。不要传成写命令。
9. **`srHandoff` 与 `srWorld` 是远端屏/SR 交接线**：与 3D 车模共用同一 WebView 页面，但 `srWorld` 的 `setSpeed/setRoute/setTod` 只驱动 SR 世界，不驱动 3D 车模；两条状态别混。
10. **`VehState v2` 双屏联动契约是另一份文档**：见 `docs/vehstate-linkage-contract-v2.md`（surge 侧），不要把它当成 `caroverview` 的 `VehBus` 接口表。

---

## 9. 本次盘点证据（源码文件 SHA256）

| 文件（相对工程根） | 字节 | SHA256 |
|---|---:|---|
| `app/src/main/assets/web/v2/car_full.html` | 405882 | `d3da867dc4e43f5da04af4692ad0372989d885aa7700962e53fbb9078e8a0d23` |
| `app/src/main/assets/web/v2/sr_handoff.js` | 16851 | `c66a20cb79eb924335973812c9e0237ae070feb7118e17c6c984bed55e99121c` |
| `app/src/main/assets/web/v2/sr_world/sr_world.html` | 85364 | `1f61945dcbcefe790d3eb65aae95b2533b72f893d7c3ce083ffa3f18cc78b0f3` |
| `app/src/main/java/com/avatar06/signal/SignalEngine.java` | 14097 | `048190c58b52ab007922d7bcd544650b1654abcb9324fa570bab98e9649b08cd` |
| `app/src/main/java/com/avatar06/composelab/VehBus.kt` | 12668 | `5a9a77dd918715bcd857298a5fd8edaa776328e028024b79be3077edb2d4a017` |
| `app/src/main/java/com/avatar06/composelab/engine/cards/CarStage.kt` | 11091 | `62982a043995a370a261f3e9d328ca60395a6dc6f26330dcb2249c98f36c9dc5` |
| `app/src/main/java/com/avatar06/composelab/OverviewActivity.kt` | 140264 | `d0eee6aa4d14c2a03c27d337c18f4c770453144df64f8ffa9b06278d7ed7866c` |
| `app/src/main/java/com/avatar06/composelab/VehicleSettings.kt` | 155651 | `f1a399266c4db10d522699259c07d93e7ad751f0b70ebbdf653b5688e051dfe6` |
| `app/src/main/java/com/avatar06/composelab/CardData.kt` | 18301 | `396d9c685e038ffe8e32cc50950f9bf8289c609d779a7572c3eb8455b8011150` |
| `app/src/main/java/com/avatar06/composelab/SrBus.kt` | 2109 | `5ada3753c5efbc18c90d02f4c145adb3f17235ab1130b46781d1db981d23db1d` |
| `app/src/main/java/com/avatar06/composelab/SrGuardService.kt` | 22964 | `191fa889874d9da60f013a40cac763d37532f138bc3a553a4e783ccc4daae298` |
| `app/src/main/java/com/avatar06/composelab/SrMaskReceiver.kt` | 5672 | `4b708ba72f4a0e7684ec861b595f42afd44d2560ae15a09834cbb6a1a52d043c` |
| `app/src/main/java/com/avatar06/composelab/SettingsLink.kt` | 4435 | `06f8be2823b143ff89ef843e20ffd550919c9104127cef1da3319827a33f6c96` |
| `app/src/main/java/com/avatar06/composelab/CardCfgStore.kt` | 2946 | `d421afa5545c8e51584b127c9f60fffefa99e7d599ba680bcdd11f77c8415fa5` |

**盘点边界**：只读本机源码，未连车机、未跑 Gradle 构建、未验证实车信号实时性。涉及实车是否真的有某个 key、值缩放、是否可写，以实车 logcat 现场取证为准。
