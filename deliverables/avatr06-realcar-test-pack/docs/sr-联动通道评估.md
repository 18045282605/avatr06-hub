# SR 联动通道评估

评估日期：2026-12-17  
评估对象：工程包 `avatr06-hmi/`（快照日期 2026-12-17）  
交付范围：只做查证与评估，不改源码、不出包、不 commit。

证据标记：

- `[代码]`：工程包源码/资源直接可见
- `[文档]`：工程包 `docs/` 内已有记录或裁决（二手证据，注明出处）
- `[实测]`：文档中记载的实车/模拟器实测（本任务未接实车，直接转引）
- `[推断]`：依据 Android API 或代码结构的判断，尚未在实车验证
- `[未实车]`：本次无法验证，需补上车探针

> 行号均指工程包内文件；工程包外文档（工作区卡片墙 README 等）单独注明。

---

## 0. 结论摘要

**一句话：原车 SR 接不了（没有可用的画面抓取/嵌入通道，也没有可读的 ADAS 目标列表）；当前能立即落地的是「无数据近似」的自建 SR 层；原厂画面路线只剩低频无障碍截屏可待实车验证，目标列表路线必须先探针找数据源。**

| 路线 | 可行性判断 | 现在已有什么 | 主要卡点 | 下一步 |
|---|---|---|---|---|
| **A. 原厂画面**（抓/嵌/镜像真 SR） | **不可行（实时嵌入/镜像）；仅低速截屏待验证** | `SrGuardService` 的无障碍 `takeScreenshot`（仅 `ACTION_FREEZE` 调试路径，未进交接主链） | 无 VirtualDisplay / MediaProjection / SurfaceControl；文档已把「华为 SR 感知画面抓取/嵌入（智驾域私有通道）」判死；截屏受系统限频、可能遇 FLAG_SECURE | 上车跑 SR-03/04/05：确认截屏能否拿到 SR、是否黑屏、最小间隔与延迟 |
| **B. 目标列表自绘**（车/人/锥桶/距离/方位） | **当前不可行（缺数据源）** | 无：工程内无 ADAS/目标信号、无 AIDL、无厂商 SDK；`sr_world` 也没有 `setTargets` 接口 | `car_service` 不存在；SignalEngine 三路 logcat 只覆盖车辆状态；唯一「目标」线索属于另一条高德/BYD 改包线，不是阿维塔 06 原厂 SR | 上车跑 SR-02/06/07：查 SR 包组件、logcat、VSS、Provider 是否存在目标级信号 |
| **C. 无数据近似**（程序化自建 SR） | **可行，且是唯一已有落地物的路线** | `sr_world.html` 程序化城市 + 10 辆模拟车流 + `?box=1` 模拟目标框；`sr_handoff.js` 全屏 iframe 交接 | 不是原厂 SR；主机当前没有把车速/路线/昼夜喂给 `srWorld`（接口存在但无调用点） | 上车跑 SR-08：验 WebView 3D 帧率、交接时序、冷启状态、`srWorld` 接口；明确对外口径为「自建 SR 层」 |

**对「原车 SR 能不能接」的明确回答：**

1. **接原厂画面：不能。** 工程内没有任何受支持的跨应用画面镜像/嵌入实现；文档实测结论是「SR 只能做自己的 SR 层，不能抓/嵌华为 ADS 感知」（`docs/_notes/总盘_实车权限_20261210.md` L128、L138）。
2. **接目标列表：目前不能。** 没有找到任何车/人/锥桶/距离/方位的信号契约或可读通道；需要先证明实车有可访问的数据源。
3. **能做的「联动」是视觉衔接与自建层：** 3D 桌面 → 遮挡/冻结帧 → 拉起地图或自建 SR；自建 SR 内目前无真实数据近似渲染。
4. **工程包里的 `sr_handoff` / `sr_world` 不是原厂 SR 的对接层：** 它们是「交接幕布 + 自建 SR 世界」，没有任何外部数据喂入。

---

## 1. 工程包核验

| 项 | 结果 |
|---|---|
| 下载地址 | `https://aka.doubaocdn.com/s/2BVYXIMtb5` |
| 文件大小 | 16,518,040 B（与预期一致） |
| SHA-256 | `b66282cfc5c2a89b735ac890c73e040299c9a9fd7173c5ee9e843e38f0e3621c`（与预期 `B66282CFC5C2A89B735AC890C73E040299C9A9FD7173C5EE9E843E38F0E3621C` 一致） |
| 解压顶层 | `avatr06-hmi/`（README 标注快照日期 2026-12-17） |
| 文件数 | 315 个文件；其中 `docs/` 210 个 |
| 结构 | `caroverview/`（Android 工程，Kotlin 宿主 + WebView HMI）、`docs/`、`web3d/`、`README.md` |
| 备注 | zip 内文件名混用 UTF-8 标志位与 GBK（中文名需按 cp936 解码后才是正确路径）；不含 APK / 构建产物 / 第三方原包 |

工程包内与 SR 直接相关的文件：

| 文件 | 行数 | 角色 |
|---|---|---|
| `caroverview/app/src/main/assets/web/v2/car_full.html` | 大文件 | 3D 车机页真源，L6898–6900 引入 `sr_handoff.js` |
| `caroverview/app/src/main/assets/web/v2/sr_handoff.js` | 357 | 遮挡交接控制器 + `sr_world` iframe 挂载 |
| `caroverview/app/src/main/assets/web/v2/sr_world/sr_world.html` | 1,506 | 自建 SR 巡航世界（程序化） |
| `caroverview/app/src/main/java/com/avatar06/composelab/SrBus.kt` | 64 | 进程内静态回调总线 |
| `caroverview/app/src/main/java/com/avatar06/composelab/SrGuardService.kt` | 502 | 无障碍服务：监听窗口 + 系统层幕布 + 手势 + 截屏冻结 |
| `caroverview/app/src/main/java/com/avatar06/composelab/SrMaskReceiver.kt` | 128 | 调试广播接收器（显式组件 + `--user 12`） |
| `caroverview/app/src/main/res/xml/sr_guard.xml` | 17 | 无障碍能力声明 |
| `caroverview/app/src/main/AndroidManifest.xml` | 135 | 权限、组件、Service/Receiver 声明 |

---

## 2. 四问查证

### 2.1 `sr_handoff` / `sr_world` 是谁在喂数据、消息协议是什么、有没有现成渲染入口

#### 2.1.1 结论

- **没有任何车辆/ADAS/原厂 SR 数据在喂它们。** `sr_handoff` 只做「车身轮廓 → 全屏纯色 → 挂 iframe → 撤幕」的视觉交接；`sr_world` 是纯程序化生成的演示世界（自己画路、楼、灯、模拟车流），不接真实目标。
- **没有消息协议。** 两个文件里都没有 `postMessage` / `message` 监听 / WebSocket / 数据广播；`sr_handoff` 通过同源 `iframe.contentWindow.srWorld` **直接调用 JS 对象方法**（`sr_handoff.js` L72、L82、L99、L106、L248–250）。Kotlin 侧通过 `WebView.evaluateJavascript()` 调用页面方法；页面状态由 Kotlin 每 500ms 轮询一次 `window.srHandoff.state()`（`OverviewActivity.kt` L621–639）。
- **有现成渲染入口：** `window.srHandoff`（`sr_handoff.js` L341–357）和 `window.srWorld`（`sr_world.html` L1414–1492）；`car_full.html` L6898–6900 已引入 `sr_handoff.js`。

#### 2.1.2 `sr_handoff.js`（SR 遮挡交接层）

| 项 | 内容 | 出处 |
|---|---|---|
| 定位 | 3D 座舱 ⇄ 全屏 SR 的遮挡交接；只把本屏收成纯色，交给全屏 SR，再擦掉 | `sr_handoff.js` L1–43 |
| iframe | `id=srWorld`，`src=./sr_world/sr_world.html`，全屏 `z-index:2147482000`，初始 `opacity:0`；空闲 2.5s 预挂（`WORLD_PRELOAD_MS=2500`），退 SR 后销毁、空闲再挂 | L66–125、L197、L316 |
| 跨帧取对象 | `frame.contentWindow.srWorld`（同源直接访问，不是 postMessage） | L72 |
| 生命周期接口 | `enter()`、`to()`、`back()`、`reveal()`、`theme()`、`world()`、`mask()`、`worldFrame()`、`state()`、`carBox()`、`timings()` | L341–357 |
| 状态机 | `'3d' | 'sr' | 'busy'`；`busy` 时 `enter()/to()/back()` 直接返回 false | L127–134、L230–232、L263–265、L301–303 |
| 时序常量 | `WIPE_MS=420`、`FADE_MS=180`、`REVEAL_AT_MS=900`、`HANDOFF_MS=765`、`WIPE_LEAD_MS=300`、`WATCHDOG_MS=3200` | L47–52 |
| 数据输入 | 只有 `theme('day'|'night')` 和 `mask(c)`；不接收车辆、目标、导航数据 | L334–357 |
| 资源预热 | `WARM_ASSETS = ['/v2/three.min.js','/v2/GLTFLoader.js','/v2/car.glb']`，用 `fetch(...,{cache:'force-cache'})` 预热字节（不是数据请求） | L69、L120–124 |
| 边界自述 | L37–43 明确写着：这层「能」让最后露出一块纯色；「不能」盖住跨 app 的 200–400ms；也「不该」在底下画车道线/自车/目标，真 SR 一出帧全部被置换 | L37–43 |

`enter()` 的交接逻辑：先抬机位（`window.car.gotoHandoff(ms)`，默认 765ms），提前 300ms 开始盖幕，盖满后 `showWorld()` 置 iframe 可见并调用 `srWorld.enter()`，等 `srWorld.isReady()` 或 `ready` Promise 后 `reveal()`；如果等待超过 `WATCHDOG_MS` 就自动撤幕（L229–298）。这是**自建世界**的交接，不是把原厂 SR 接进来。

#### 2.1.3 `sr_world.html`（自建 SR 巡航世界）

| 项 | 内容 | 出处 |
|---|---|---|
| 自述 | 「不做感知。车道线、人行横道、停止线、路灯、楼窗全是程序化画出来的。」 | L30–41（L33 原句） |
| 场景 | 解析式闭合环线道路、程序化楼群、路灯、红绿灯、行道树、自车车模 `car.glb` | L81–98、L488–602、L627–669、L671–709、L800–822、L868–1149 |
| 车流 | `TRAFFIC_DEF` 硬编码 10 辆模拟车（同向 5、对向 5），位置/速度只是模拟；不是感知目标 | L715–724、L742–769 |
| 所谓「感知目标框」 | `?box=1` 打开 `LineSegments` 线框层，只围住上面那 10 辆 `TRAFFIC_DEF` 模拟车；默认关 | L771–798 |
| `window.srWorld` 接口 | `ready`、`isReady()`、`bgColor()`、`setTod(v,ms)`、`tod()`、`enter()`、`exit()`、`setSpeed(kph)`、`setRoute(lane,from,to)`、`maskColor()`、`stats()`、`proj()`、`dbg()`、`boot()`、`warm()`、`gmerge()`、`mgeo()`、`dlog()` | L1414–1492 |
| URL 参数 | `?tod=0..1`、`?cam=cruise|handoff`、`?v=60`、`?t=12`、`?pr=`、`?hud=1`、`?still=1`、`?box=1`、`?sr=0`、`?road=0` 等 | L35–51、L53–58、L250、L252、L1254–1255 |
| 数据输入 | 只有上述标量（昼夜/车速/推荐车道）；没有目标列表、车道拓扑、导航路径、红绿灯真实状态、光照传感器输入 | L1414–1492 |
| 请求/网络 | 无 WebSocket / 无业务接口；只加载本地 `three.min.js`、`GLTFLoader.js`、`car.glb`、阴影贴图 | L24、L868、L920 |

**关键：** `srWorld` 有 `setSpeed` / `setRoute` / `setTod`，但本工程包里**没有找到调用它们的代码**。`OverviewActivity.kt` L588 的 `setSpeed` 调的是 `window.car.setSpeed`（3D 车模页），不是 `srWorld`。`sr_handoff.js` 只调用 `srWorld.maskColor()/enter()/exit()/isReady()/ready`（L72–107、L247–257）。因此当前 `sr_world` 以默认 `v=60`、默认推荐车道 2、默认夜间态运行，连真实车速/档位都没有喂进去。

#### 2.1.4 Kotlin 侧：`SrBus` / `SrMaskReceiver` / `OverviewActivity`

| 组件 | 作用 | 关键事实 | 出处 |
|---|---|---|---|
| `SrBus` | 进程内静态回调中转 | 「进程内的极简中转」；持有 `onEnter/onReveal/onBack/onSettingIn/onSettingOut/onFreeze/onHandoff/onPreset/onBox`；Activity dispose 时 `clear()`；不是跨进程数据总线 | `SrBus.kt` L3–64 |
| `OverviewActivity` | 接线与 UI 状态 | 每 500ms 轮询 `window.srHandoff.state()`；把 `SrBus` 回调转为 `evaluateJavascript`；`onHandoff` 做 `car.gotoHandoff(800)` → 880ms 后 `PixelCopy` 抓**自己 window** → 发 `baidumap://map/cruise?src=avatar06` → `SrGuardService.showNow(bmp, HOLD_MS=4500, FADE_OUT_MS=400)` | `OverviewActivity.kt` L621–639、L683–790、L98–100、L730–777 |
| `SrMaskReceiver` | 调试广播接收器（manifest 注册，exported=true） | 动作：`SR_MASK_SHOW/HIDE/AUTO`、`SR_ENTER/REVEAL/BACK`、`SR_PRESET/BOX/FREEZE/HANDOFF`、`SETTING_ENTER/BACK`；必须显式 `-n` 且带 `--user 12`；无数据负载，只触发动作/参数 | `SrMaskReceiver.kt` L8–25、L27–128；`AndroidManifest.xml` L117–131 |
| `SrGuardService` | 无障碍窗口守卫 + 系统层幕布 | 监听 `TYPE_WINDOW_STATE_CHANGED`；当 `com.huawei.hibaic.adshmiic` 或 `com.huawei.maps.car.app` 到前台时自动上幕 `holdMs=300ms` 再撤；`TYPE_ACCESSIBILITY_OVERLAY` 纯色覆盖；`takeScreenshot` 冻结帧；`dispatchGesture` 点 Dock 齿轮 | `SrGuardService.kt` L20–50、L63–75、L282–314、L347–376、L453–481 |

**注意到的两个代码层错位（供上车核对）：**

1. `SrGuardService.SR_PKGS` 只监听两个华为包：`com.huawei.hibaic.adshmiic`、`com.huawei.maps.car.app`（L72–75），但 `OverviewActivity.onHandoff` 拉起的是百度巡航 `baidumap://map/cruise?src=avatar06`（L100、L754–759）。如果实车实际拉起的是 `com.baidu.naviauto`，那么 `SrGuardService` 的自动上幕不会因它触发（`SR_PKGS` 不含 `com.baidu.naviauto`）。需实车确认 SR 前台包到底是哪一个。
2. `SrBus.onFreeze` 的 `PixelCopy` 抓的是 **我们自己的 `hostAct.window`**（`OverviewActivity.kt` L703–719），不能抓原厂 SR 的画面；抓原厂/其他应用画面只有 `SrGuardService.freezeShot` 里的无障碍 `takeScreenshot`（见 2.3）。

---

### 2.2 SR 相关依赖：包名、Service、AIDL、权限、Surface/display 名字

#### 2.2.1 包名与入口（工程内可见）

| 包名 / 组件 | 出现位置 | 作用 / 状态 |
|---|---|---|
| `com.huawei.hibaic.adshmiic` | `SrGuardService.kt` L72–75 | SR 窗口监听目标包之一（华为 ADS 侧）；代码里只做 `pkg in SR_PKGS` 判断，未调用其任何组件 |
| `com.huawei.maps.car.app` | `SrGuardService.kt` L72–75 | SR 窗口监听目标包之二（华为地图/车机地图）；同样只做前台包判断 |
| `com.android.settings` | `SrGuardService.kt` L78、L462–466 | 设置页衔接：设置窗口出现后撤幕；非 SR |
| `baidumap://map/cruise?src=avatar06` | `OverviewActivity.kt` L98–100、L754–759 | `onHandoff` 用 `ACTION_VIEW` 拉起百度巡航；注释称「百度汽车版唯一入口 URI」 |
| `com.baidu.naviauto` | `docs/悬浮导航方案/悬浮导航实现方案.md` L60–64、L109；`docs/悬浮导航方案/code/FreeformLauncher.kt` L25–27；`docs/悬浮导航方案/code/ScreenReadService.kt` L29–31 | 百度车机版；文档里用于 freeform 悬浮导航试验，不是当前 `SrGuardService` 的 SR_PKGS |
| `com.autonavi.amapauto` / `com.autonavi.amapauto.MainMapActivity` | `docs/悬浮导航方案/接入说明.md` L104；`悬浮导航实现方案.md` L60、L109；`FreeformLauncher.kt` L22–23 | 高德车机版；文档记载真车高德 b6 已装（`总盘_实车权限_20261210.md` L143），但当前 app 源码未引用 |
| `io.dushu.casolite`（`darkv9_signed.apk`） | `docs/三线看板/inbox/sr.txt` L34–39、`docs/_root_docs/工程线回执_v1.md` L60–64 | 另一条「SR 线」改包产物（高德/SR 改包）；包名与当前阿维塔 06 的华为 SR 不是同一套，详见 2.4 |
| `com.byd.noa.drive.pilot.data.VehicleStruct` | `docs/三线看板/inbox/sr.txt` L11–23 | 另一条改包线中的类名（BYD NOA 数据）；不在当前工程源码中，不能当作本车可用通道的证据 |

#### 2.2.2 自有组件与能力

| 组件 / 能力 | 声明 / 实现 | 出处 |
|---|---|---|
| `SrGuardService` | `AccessibilityService`，`exported=true`，`android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE"`，`intent-filter` 为 `android.accessibilityservice.AccessibilityService`，`meta-data` 指向 `@xml/sr_guard` | `AndroidManifest.xml` L95–105 |
| 无障碍配置 | `typeWindowStateChanged`；`canRetrieveWindowContent="false"`；`canPerformGestures="true"`；`canTakeScreenshot="true"`；`notificationTimeout="50"` | `res/xml/sr_guard.xml` L1–17 |
| `CardOverlayService` | 普通 `Service`，`exported=true`，`stopWithTask=false`；原车桌面悬浮卡；与 SR 画面无关 | `AndroidManifest.xml` L110–113；`CardOverlayService.kt` L27–62 |
| `SrMaskReceiver` | `BroadcastReceiver`，`exported=true`；监听 12 个 `com.avatar06.overview.*` 调试 action（manifest 里列了 10 个 action） | `AndroidManifest.xml` L117–131；`SrMaskReceiver.kt` L113–128 |
| `OverviewActivity` / `HomeActivity` / `CardPanelActivity` | 主界面/桌面/卡片面板；`OverviewActivity` 加载 WebView 页面 | `AndroidManifest.xml` L32–64 |
| AIDL | **全工程 0 个 `.aidl` 文件**；未发现 `bindService` 到原厂服务；`app/libs/` 为空；`build.gradle.kts` 只有 AndroidX Compose/Activity/Lifecycle/Core 依赖 | 对工程包 `find` / grep + `app/build.gradle.kts` L72–79 |

#### 2.2.3 权限清单

**已声明（`AndroidManifest.xml` L9–24）：**

| 权限 | 声明 | 说明 |
|---|---|---|
| `android.permission.READ_LOGS` | `uses-permission` + `tools:ignore="ProtectedPermissions"` | 注释写明用于读 `VEHICLE_SIGNAL` 真车数据；属系统级权限，需 `pm grant --user 12 <包名> android.permission.READ_LOGS`；`SignalEngine` 三路 logcat 采集依赖它 |
| `android.permission.SYSTEM_ALERT_WINDOW` | `uses-permission` | 注释为 Plan B：无障碍浮层不可用时改用 `TYPE_APPLICATION_OVERLAY`；授权方式 `appops set ... SYSTEM_ALERT_WINDOW allow` |
| `android.permission.FOREGROUND_SERVICE` | `uses-permission` | 前台服务（当前 `CardOverlayService` 等使用） |
| `android.permission.INTERNET` | `uses-permission` | 米家云、页面等 |
| `android.permission.ACCESS_NETWORK_STATE` | `uses-permission` | 网络状态 |

**服务级权限 / 配置：**

- `SrGuardService`：`android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE"`（manifest L98）。
- 启用方式：`adb shell settings put secure enabled_accessibility_services com.avatar06.overview/com.avatar06.composelab.SrGuardService`（manifest 注释 L92–94）；实车 2026-12-10 记录 `accessibility_enabled=0`、`enabled_accessibility_services=null`（`总盘_实车权限_20261210.md` L75），且 `com.avatar06.overview` 当时未安装（L74、L151），SR 能力只曾在 MuMu 验证过（未实车）。

**未声明 / 未实现（但 SR 画面路线会关心的）：**

- `MediaProjection`（无清单权限，但需要 `MediaProjectionManager.createScreenCaptureIntent()` 用户同意；工程内未实现）
- `VirtualDisplay` / `ImageReader`（工程内未出现）
- `Presentation`（工程内未出现）
- `READ_FRAME_BUFFER` / `CAPTURE_VIDEO_OUTPUT` / `SurfaceControl`（无声明、无调用；通常需要系统/特权权限）
- `WRITE_SECURE_SETTINGS`（工程未声明；文档记录已有包可通过 `pm grant` 获得，新包未单独验证：`总盘_实车权限_20261210.md` L99、L112）

#### 2.2.4 Surface / display 名字

| 项 | 值 | 出处 |
|---|---|---|
| display 0 | `control_panel`，2560×1440，426 dpi，60 Hz | `总盘_实车权限_20261210.md` L70 |
| display 1 | `cluster_panel`，4032×284，320 dpi，60 Hz；app 区 4032×188；owner `com.huawei.cardispctrlsvc`（uid 10117） | 同上 L71、L78 |
| 副屏 owner 通道 | `com.huawei.cardispctrlsvc/.multidisp.thirdapp.ThirdAppService`，action `com.huawei.cardispctrlsvc.ACTION_CONNECT`，权限 `CARMULTIDISP_ACCESS`（normal）；文档还提到 `THIRD_APP_ACCESS` | 同上 L107、L174；`工程总设计师手册.md` L331–339 |
| `Presentation` 直投 | 普通 App 不可用（文档实测 `am start --display 1` error 102；`display 1` owner 为 cardisp，普通 App 无法布局） | `总盘_实车权限_20261210.md` L108–109；`工程总设计师手册.md` L335 |
| `TYPE_APPLICATION_OVERLAY` | 绑死创建时的 display 0，不能进副屏 | `工程总设计师手册.md` L336 |
| 原厂 SR 的 Surface 名 | **文档/源码里没有记录**；需用 `dumpsys SurfaceFlinger --list` 实车抓取 | `车机实测-探测清单.md` L128–129 给出方法 |

> 注意：`display 1` 是仪表/副屏 `cluster_panel`，不是中控 SR；SR 全屏形态在 `display 0`（`control_panel`）上。现有 `Presentation`/`ThirdAppService` 资料针对副屏，与「抓取中控 SR 画面」不是同一条路。

---

### 2.3 有没有直接读原厂 SR 画面的路径（VirtualDisplay / Presentation / MediaProjection / 截屏权限）

#### 2.3.1 候选路径逐项检查

| 路径 | 工程内是否有实现 | 可行性 / 说明 | 出处 |
|---|---|---|---|
| **无障碍截屏 `AccessibilityService.takeScreenshot`** | **有**：`SrGuardService.freezeShot()` 调用 `takeScreenshot(Display.DEFAULT_DISPLAY, ...)`，但只用于交接冻结帧 | **唯一已存在的全屏读取通道**。服务声明 `canTakeScreenshot=true`；API 30+；能抓当前 display 的合成画面（不依赖前台是谁）。限制：系统对调用有最小间隔限制（间隔过短会返回 `ERROR_TAKE_SCREENSHOT_INTERVAL_TIME_SHORT` 一类错误；常见值约 333ms，具体以实车为准），只适合低频抓帧/冻结/OCR，不是 60fps 镜像；若 SR 窗口设了 `FLAG_SECURE` 可能抓到黑屏；需要无障碍服务已启用 | `res/xml/sr_guard.xml` L12；`SrGuardService.kt` L130–145、L344–376 |
| `PixelCopy` | 有：`OverviewActivity` 抓 `hostAct.window`（自己窗口） | **只能抓本 App 的 window**，不能抓其他 App 的原厂 SR；当前用来做交接冻结帧 | `OverviewActivity.kt` L703–719、L745–775；`SrBus.kt` L31 |
| `TYPE_ACCESSIBILITY_OVERLAY` 幕布 | 有：`SrGuardService.showMask/showFreeze` | **只写不读**：盖纯色/冻结图，不能读取原厂 SR 内容 | `SrGuardService.kt` L282–314、L378–421 |
| **MediaProjection** | 无：工程内未出现 `MediaProjection` / `createScreenCaptureIntent` | 需要系统授权对话框（用户同意后有效），普通 App 通常每次会话要用户确认；车机是否允许/是否自动拒绝未知；即使拿到，也只是整屏录屏流，无法把它「嵌进原厂 SR 的 Surface」，只能做镜像/二次绘制 | 全工程 grep 无匹配；`[推断/系统 API]` |
| **VirtualDisplay** | 无 | VirtualDisplay 是输出虚拟屏，不是抓取已有图层；正常需要 MediaProjection 结果或系统特权权限；无法复制原厂 SR 的 Surface；工程内无相关代码/权限 | 全工程 grep 无匹配；`[推断/系统 API]` |
| **Presentation** | 无 | 面向副屏 display 1；文档实测普通 App 直投不可用（error 102，owner 为 cardisp）；即使可用也只是把 Activity 投到副屏，不是读取中控 SR | `总盘_实车权限_20261210.md` L108–109；`工程总设计师手册.md` L335 |
| **SurfaceControl / 跨进程图层抓取** | 无 | 需要 `CAPTURE_VIDEO_OUTPUT`、`READ_FRAME_BUFFER`、`INTERNAL_SYSTEM_WINDOW` 等系统/特权能力；工程未声明这些权限；文档已将「华为 SR 感知画面抓取/嵌入（智驾域私有通道）」列为已判死 | 全工程 grep；`总盘_实车权限_20261210.md` L128、L138 |
| **shell `screencap`** | 非 App 内 API | 实车有本地 ADB 5555（shell uid 2000），文档记录 shell 有 `screencap` 能力；可作为实车探针/取证，但不是普通 App 可实现的产品通道（需要 shell/ADB 或自adb 常驻） | `总盘_实车权限_20261210.md` L77、L100；`上车作战包.md` L15–18 |
| **无障碍节点读取（`uiautomator` / `rootInActiveWindow`）** | 否：当前 `canRetrieveWindowContent=false` | 可改为 true 做探针，但原厂 SR 若为 GL/SurfaceView 自绘，节点树很可能为空（文档已给出判据：节点极少且无文本 → 读屏路死） | `res/xml/sr_guard.xml` L4–12；`车机实测-探测清单.md` L67、L79–85；`悬浮导航方案/code/ScreenReadService.kt` 仅用于窗口 bounds，不是 SR 画面 |

#### 2.3.2 结论

- **实时读/嵌原厂 SR 画面：没有通道。** 工程里既没有 MediaProjection / VirtualDisplay / Capture 代码，也没有相应权限；文档实车结论明确写着「只能做自己的 SR 层」「不能抓/嵌华为 ADS 感知」「智驾域私有通道」已判死。
- **唯一现成的全屏读取实现是 `SrGuardService.freezeShot()` 的无障碍截屏**：它调用 `takeScreenshot(Display.DEFAULT_DISPLAY, ...)`（`SrGuardService.kt` L350），理论上可抓前台原厂 SR。但要注意两点：① 交接主链 `OverviewActivity.onHandoff` 并未走它——主链是 `PixelCopy` 抓自己的 window（L745–775），再 `SrGuardService.showNow(bmp, ...)`（L764）；② `freezeShot` 目前只由 `ACTION_FREEZE` 调试广播触发（`SrMaskReceiver.kt` L81–90 → `SrGuardService.freeze/freezeArm/freezeGo`）。也就是说：**`takeScreenshot` 路径已具备，但尚未针对「SR 前台时抓 SR」做过验证**，需用第 4 节 SR-04 实测。
- **能做的上限：** 若上车验证 `takeScreenshot` 在 SR 前台时能抓到非黑图，也只适合做「低频抓帧 / 冻结过渡 / OCR / 简单检测」，不适合作为 60fps 的 SR 承载层。若求实时同屏，必须放弃原厂 SR 嵌入，改用系统级镜像（无权限）或自建 SR。

---

### 2.4 有没有 ADAS 目标列表信号（车 / 人 / 锥桶 / 距离 / 方位）的线索

#### 2.4.1 工程内：没有

| 检查项 | 结果 | 出处 |
|---|---|---|
| 车辆信号采集 | `SignalEngine` 三路：`VEHICLE_SIGNAL:I`、`vendor.huawei.hardware.automotive.vehicle@2.1-service:I`（VSS/VHAL）、`Tuanjie:I`（驾驶模式）；解析的是「`[KEY]value`」「`Vehicle.*` path=... Read Value」等车辆状态，不含目标列表 | `SignalEngine.java` L12–23、L46–48、L147–205、L292–356 |
| `VehBus` 对外字段 | `pct/rangeTotal/rangeFuel/tempIn/tpFl..tpRr/speed/gear/driveMode/volt/curr/lock` 等；没有目标/障碍/车距/方位 | `VehBus.kt` L54–91、L236–275 |
| 卡片墙信号字典（工作区） | 已列出的实时/缓存信号覆盖车速、档位、SOC、续航、胎压、车门、车窗、灯光、座椅、温度、G 值、充电、里程等；没有 ADAS 目标 | 工作区 `_cardwall/README_接入说明.md` §4；`数据接口规格_v1.0_页面与卡片定义.md`（grep 无目标/障碍/锥桶/行人信号） |
| `car_service` | 文档实测 `dumpsys car_service` / `cmd car_service` 均 `Can't find service`；`CarPropertyManager` 一行都读不到 | `SignalEngine.java` L14；`总盘_实车权限_20261210.md` L68、L117 |
| AIDL / 厂商 SDK | 全工程 0 个 `.aidl`；无 `bindService`；`build.gradle.kts` 仅 AndroidX；`app/libs/` 为空 | 工程包 `find` / grep；`app/build.gradle.kts` L72–79 |
| `ExtendreevProvider` | 权限 `com.avatr.extendreev.ACCESS_PROVIDER`（normal）在卡片墙清单中；文档记录 shell 直接 `content query` 被 `SecurityException` 拒且 URI 不匹配，`cardwall` 持权限可读；文档未列出任何 ADAS 目标字段 | `总盘_实车权限_20261210.md` L88、L165；工作区 `_cardwall/README_接入说明.md` §2、§4；`_cardwall/数据接口规格_v1.0_页面与卡片定义.md` L125–128 |
| `sr_world` 目标接口 | 无 `setTargets` / `setObjects`；只有硬编码 `TRAFFIC_DEF` 和 `?box=1` 模拟框 | `sr_world.html` L715–724、L771–798、L1414–1492 |

#### 2.4.2 文档里唯一的「目标列表」线索：属于另一条改包线

`docs/三线看板/inbox/sr.txt` 与 `docs/_root_docs/裁决_SR.md` 记录了另一条「SR 线」的工作（2026-12-07）：

- `sr.txt` 第 7、11–31、45–53 行：
  - 类名 `com.byd.noa.drive.pilot.data.VehicleStruct`；`isRenderingSr()` 是布尔字段，语义「本次拿到了 ±10s 内可插值的位姿」；
  - 位置列表 `o.b` 只由 `f()` 追加，`MockSrFeeder` 原本误调 `o.b(pose)` 导致 `o.d()` 永远返回 null；改成 `o.f(pose)` 后；
  - 注入 `ObstacleInfoProxy` 后 `SRObjects.objects.size` 0 → 5（5 个 mock 目标进入高德对象列表）；
  - 交付 `darkv9_signed.apk`（282,105,197 B，SHA-256 `2450A47C...70FAED`），包名 `io.dushu.casolite` / `com.byd.automap.activity.MainActivity`（`工程线回执_v1.md` L60–64、L82）。
- `裁决_SR.md` 第 18–19、53、142、164、193 行：
  - 讨论 `assets/LaneConfig/LaneRoadPolygonStyleConfig.data`、TMC 样式、`libAutoDice.so` native 解析；
  - 目标是「改高德 SR 的配色/车道级路面」；真车测试对象是 `darkv3_signed.apk` / `amap_sr` 目录，不是阿维塔 06 的华为 ADS 包。

**判读：**

1. 这条线证明的是「**可以对高德车机版/某导航 App 改包，用 MockSrFeeder 把 mock 目标推进它的 SRObjects 列表**」，**不等于**「阿维塔 06 原厂华为 SR 的目标列表可读」，也不是本工程 `avatr06-hmi` 的依赖。
2. `总盘_实车权限_20261210.md` L143 明确写：`高德 / 百度 SR | 百度改包死；高德 b6 已装 | 不属于 3D 桌面主链；SR 线是我们自己的 overlay`。L128 把「华为 SR 感知画面抓取/嵌入（智驾域私有通道）」列为已判死；L138 写「SR 只能做自己的 SR 层」。
3. 原厂 SR 画面里确实有「周围车辆 3D 车模」（`原厂转场拆解-学习笔记.md` L13），说明 ADS 域内部有目标渲染；但**没有任何文档/源码证明这些目标以列表形式暴露给了普通 App**。要确认，必须做 2.4.3 的上车探针。
4. **来源混杂风险：** 工程包内 `sr.txt`/`裁决_SR.md` 出现 BYD NOA、`amap_sr`、`io.dushu.casolite`，与本项目其余文档的阿维塔 06（`R3258H241597` / 华为）不一致。本评估只把它们当作「历史上尝试过目标注入」的旁证，**不当作本车可用通道**。

#### 2.4.3 若要确认目标列表，必须补的探针

- 服务/权限/组件：`service list`、`dumpsys package com.huawei.hibaic.adshmiic` / `com.huawei.maps.car.app`（找 exported service/provider/receiver、AIDL、权限级别）。
- 日志：`VEHICLE_SIGNAL`、`vendor.huawei.hardware.automotive.vehicle@2.1-service`、`Tuanjie` 之外，全量 logcat 搜 `Obstacle / SRObjects / 目标 / 锥桶 / 行人 / 车距 / 方位 / ADAS / NOA / AEB / LCC / ACC / Perception / Fusion / Radar / Lidar`。
- Provider：带 `com.avatr.extendreev.ACCESS_PROVIDER` 的探针/已装 `cardwall` 查 URI/列名，看是否有目标字段。
- 可见性验证：在实车有车/人/锥桶的场景（静止与行驶、ADAS 开启/关闭各一次）抓日志与截图对照，确认是「真实目标」而不是导航地图自绘/模拟数据。

---

## 3. 三条路线的可行性评估

### 3.1 路线 A：原厂画面

**定义：** 把原厂 SR（华为 ADS / 华为地图或当前实际 SR 包）的画面作为我们的输入或画面层——实时镜像、嵌入我们的 WebView/原生视图，或周期性截屏做 OCR/检测。

**结论：**

- **A1 实时镜像/嵌入：不可行（当前无通道）。**
  - 工程内没有 `MediaProjection`、`VirtualDisplay`、`ImageReader`、`SurfaceControl`、`Presentation` 的任何实现；
  - 没有 `READ_FRAME_BUFFER` / `CAPTURE_VIDEO_OUTPUT` / 系统签名等特权；
  - 文档实车审计已把「华为 SR 感知画面抓取/嵌入（智驾域私有通道）」判死；「SR 只能做自己的 SR 层」。
- **A2 无障碍截屏（低频抓帧/冻结）：代码已具备，待实车验证。**
  - `SrGuardService` 已声明 `canTakeScreenshot=true`，并实现 `takeScreenshot(Display.DEFAULT_DISPLAY, ...)`；
  - 当前只挂在 `ACTION_FREEZE` 调试路径（`freezeShot`），未进交接主链；没有针对「SR 在前台时抓 SR」的实测；
  - 受系统限频、可能黑屏（FLAG_SECURE）、延迟和分辨率成本限制；不能作为 60fps SR 画面源，最多做低频采样/过渡冻结/OCR 辅助。
- **A3 读屏节点（无障碍树）：大概率不可用。** 当前 `canRetrieveWindowContent=false`；原厂 SR 若为 GL/SurfaceView 自绘，节点树为空；需按既有判据探测（节点数/文本）。

**权限与前置：**

| 需要项 | 现状 | 说明 |
|---|---|---|
| 无障碍服务启用（`SrGuardService`，`canTakeScreenshot=true`） | manifest/xml 已具备；实车 2026-12-10 为关闭、且主包未安装 | 需 `settings put secure enabled_accessibility_services ...` 或用户手动开启；开启后需重启/重连验证持久化 |
| `TYPE_ACCESSIBILITY_OVERLAY` | 已实现 | 不需要 `SYSTEM_ALERT_WINDOW`；manifest 里 `SYSTEM_ALERT_WINDOW` 是 Plan B |
| `SYSTEM_ALERT_WINDOW`（Plan B） | 已声明 | 需 `appops set ... allow`；文档记录车机可设置（可逆） |
| `READ_LOGS` | 已声明 | 仅用于信号/logcat 取证，不是画面通道；需 `pm grant --user 12` |
| `MediaProjection` 用户授权 | **未实现** | 如走截屏镜像需新增探针：`createScreenCaptureIntent()` 系统弹窗/授权结果；车机是否放行未知 |
| `VirtualDisplay` / `Presentation` | **未实现** | `Presentation` 面向副屏且普通 App 被封；VirtualDisplay 需 MediaProjection 或特权 |
| `WRITE_SECURE_SETTINGS` | 未声明 | 仅探针/已有包记录可 `pm grant`；新包未验证 |

**验证项（对应第 4 节 SR-03/04/05/06）：**

1. SR 前台时 `dumpsys window` / `dumpsys SurfaceFlinger --list` 确认包名、Activity、图层名、是否 `SurfaceView`、是否全屏 2560×1440。
2. 启用 `SrGuardService` 后，SR 前台时触发 `SR_FREEZE --es phase shot`，看 `logcat -s SrGuard` 是否出现 `freeze 2560x1440 ...`，并目视/截屏确认冻结图是否等于 SR 画面。
3. 连续/间隔触发，记录最小成功间隔与错误码（是否限频）；记录端到端延迟。
4. 用 shell `screencap` 抓 SR 前台图，判断是否黑图（FLAG_SECURE）；用 `uiautomator dump` 数节点/搜文本，判断读屏是否可行。
5. 最小探针 APK 验证 `MediaProjection` 授权对话框是否出现/能否拿到帧；验证 `presentation` 到 display 1 是否仍是 error 102（已知结论再复核）。
6. 判定：若截屏黑图/失败/限频过重 → 原厂画面路线彻底关闭；若可用 → 仅保留低频截屏用途，不做实时嵌入承诺。

---

### 3.2 路线 B：目标列表自绘

**定义：** 从车辆/智驾域拿到目标列表（类型：车/人/锥桶等；距离、方位、速度、车道、TTC 等），在自建 3D 场景或自绘层里渲染。

**结论：当前不可行（缺数据源、缺接口）。**

- **数据源：** 工程内没有任何 ADAS 目标信号；无 AIDL / 无厂商 SDK / 无 `car_service`；`SignalEngine` 三路 logcat 仅覆盖车辆状态；文档唯一线索是另一条高德/BYD 改包线，不是本车。
- **渲染入口：** `sr_world` 没有 `setTargets` 接口；现有 `?box=1` 只是围绕 10 辆硬编码模拟车的线框；要自绘目标必须新增 JS 接口与目标层（本任务不写代码）。
- **即使找到目标源，仍需确认：** 坐标系（自车/世界）、刷新率、延迟、目标类型集合、可用场景（是否只在 ADAS 激活/行车时）、权限可持续性。
- **可行条件：** 如果 SR-07 探针能证明存在稳定可读的目标列表（例如 VSS 日志出现 `Vehicle.ADAS.*` 目标 path，或某个 normal 权限 Provider/service 可读，且频率/字段满足自绘需要），则路线 B 在工程上可做；否则应判死。

**权限（候选，取决于最终数据源）：**

| 来源 | 可能需要的权限 | 现状 |
|---|---|---|
| logcat（`VEHICLE_SIGNAL` / VSS / 其他 tag） | `READ_LOGS`（已声明；`pm grant --user 12`） | 已有通道，需 grep 是否有目标级日志 |
| VSS/VHAL 服务 | 通过 logcat 读，无需额外权限；直接 bind 需厂商服务权限（未知） | 文档只记录了车辆属性，无目标属性 |
| `ExtendreevProvider` | `com.avatr.extendreev.ACCESS_PROVIDER`（normal，声明即得） | 卡片墙已用；但 shell 查询被拒、URI 不匹配；无 ADAS 字段记录 |
| 厂商 ADAS/AIDL 服务 | 可能 `signature|privileged` 或厂商自定义 normal 权限 | 未发现任何 AIDL/服务名；需 `service list` + `dumpsys package` 探针 |
| 导航地图（高德/百度）路线/目标 | 依赖其私有接口/改包；百度改包已判死；高德 b6 改包线非本车主链 | 不作为原厂 SR 目标源 |

**验证项（对应第 4 节 SR-02/06/07）：** 见 2.4.3 与探测清单；核心判据是「是否有稳定可读、非模拟、非截图识别的目标列表」。在拿到证据前，不投入自绘接口。

---

### 3.3 路线 C：无数据近似

**定义：** 不依赖原厂 SR 画面或真实目标列表，用程序化场景/模拟车流（或简化自绘层）提供 SR 视觉形态；可利用现有车辆状态（车速/档位等）做参数，但目前接口未接。

**结论：可行，且是唯一已有落地物的路线；但要明确它不是「原厂 SR」。**

- **已有基础：**
  - `sr_world.html`：程序化道路/楼群/路灯/红绿灯/行道树 + 自车车模 `car.glb` + 10 辆模拟车流；支持昼夜 `setTod`、车速 `setSpeed`、推荐车道 `setRoute`、`?box=1` 线框、`?still=1` 冻结、`?cam=handoff|cruise` 等。
  - `sr_handoff.js`：全屏 iframe 接管、车身轮廓扩散盖幕、与 3D 交接（`enter/to/back/reveal`）。
  - `SrGuardService`：跨应用窗口监听 + 系统层幕布 + 冻结帧（用于视觉衔接，不提供数据）。
  - 车辆状态真源：`SignalEngine` 已能从 logcat 读到车速/档位/SOC/续航/胎压/空调/门窗等；`OverviewActivity` 已把车速推给 `window.car`（3D 页），但**尚未推给 `window.srHandoff.world()` / `srWorld`**。
- **限制：**
  - 不是原厂 SR，不含原厂车道级导航/真实目标/红绿灯相位/真实道路几何；docs 中也明确 SR 线只能做自己的 overlay。
  - 当前 `sr_world` 默认 60 km/h、固定路线、模拟车流；如果在车机上要「像 SR」，需要主机接入 `setSpeed`（已有 `VehBus.speed` 可用）、`setRoute`（需导航车道/路线源，当前没有）、`setTod`（需光照/日夜源，当前没有）；这些属于后续实现，不在本次评估/不写代码。
  - 冷启状态风险：`docs/三线看板/inbox/ui.txt` L1813 记录 MuMu 上冷启后页面常落到 `srHandoff.state()='sr'`（归属未确认，疑似页面状态残留）；上 real car 需验证。
- **权限：** 无新增系统权限；只需现有 WebView/Compose 与现有权限；不依赖原厂 SR 包或无障碍（无障碍仅用于遮挡交接增强，可选）。
- **验证项（对应第 4 节 SR-08）：** WebView/Three.js 在车机 GPU 上的帧率与发热、交接时序与黑帧、昼夜切换、`srWorld.setSpeed/setRoute/setTod` 调用链、冷启状态、与 `SrGuardService` 自动上幕的配合。文档记载 `MuMu` 上已出帧验证过（`镜头线回执_v5.7.md` L709–738 等），但**车机实跑未验证**（主包 12-10 未装）。

---

## 4. SR 相关上车探针清单（增补到 oncar_probe）

> 目的：把「原厂画面能不能读」「目标列表有没有」从猜测变成实车数据。  
> 原则：只读优先；会改状态的步骤（开无障碍、装探针、申请 MediaProjection）单独标注、可逆。  
> 产物：沿用 `_shots\probe\<时间戳>\report.md` + 原始 dump/log/截图；每条记录命令、原始输出文件、判读、时间。

### 4.0 前置检查（沿用现有探测清单第 1 节并补充）

| 编号 | 检查项 | 命令 / 方法 | 判读 |
|---|---|---|---|
| SR-P0 | 车机身份、活跃用户、构建 | `adb shell "getprop ro.serialno; getprop ro.build.version.sdk; getprop ro.build.type; id; am get-current-user"` | 记录实际值；确认仍是 `--user 12`、shell uid 2000、无 root |
| SR-P1 | 当前 App 安装/权限/无障碍状态 | `adb shell "pm list packages --user 12 | grep avatar06"`；`adb shell "settings get secure enabled_accessibility_services; settings get secure accessibility_enabled"`；`adb shell "appops get com.avatar06.overview SYSTEM_ALERT_WINDOW"` | 2026-12-10 记录：`overview` 未装、无障碍关闭（`总盘` L74–75、L151）；若仍未装，先记录，不把 MuMu 结果当真车证据 |
| SR-P2 | 主/副屏与 owner | `adb shell "dumpsys display | grep -E 'DisplayDeviceInfo|mDisplayId|name|owner'"`；`adb shell "dumpsys window displays | head -120"` | 确认 display 0 `control_panel` 2560×1440、display 1 `cluster_panel` 4032×284 / app 4032×188 / owner cardisp |

### 4.1 SR-01：原厂 SR 的包名、Activity、窗口形态

**动作：**

1. 车机进入地图普通态，抓一次：
   ```bash
   adb shell "dumpsys activity activities | grep -E 'ResumedActivity|mResumedActivity|topResumedActivity'"
   adb shell "dumpsys window windows | grep -E 'mCurrentFocus|mFocusedApp|Window #'"
   ```
2. 切到全屏 SR（人为操作），重复抓取，并额外抓：
   ```bash
   adb shell "dumpsys activity top | head -80"
   adb shell "dumpsys window windows > /sdcard/sr_win.txt"
   adb shell "dumpsys activity | grep -E 'huawei|adshmiic|maps|baidu|autonavi'"
   ```
3. 记录 SR 实际前台包与 Activity 名、窗口大小/是否全屏、是否与地图态同一个 Activity。

**判读：**

- 记录 SR 包名；与 `SrGuardService.SR_PKGS`（`com.huawei.hibaic.adshmiic`、`com.huawei.maps.car.app`）比对。
- 若实际是 `com.baidu.naviauto` / `com.autonavi.amapauto`，说明 `SR_PKGS` 监听名单需核对（代码目前只含华为包，见 2.1.4）。
- 若 SR 与地图态是同一 Activity：说明进程内换视图，可只靠页面/覆盖幕布；若不同 Activity/包：跨应用遮挡是必需。  
  （沿用 `车机实测-探测清单.md` 第 2 项判据。）

### 4.2 SR-02：SR 包组件、AIDL、权限与可访问接口

**动作：**

```bash
adb shell "pm list packages --user 12 | grep -Ei 'huawei|ads|map|petal|baidu|autonavi|cardisp|nav'"
adb shell "dumpsys package com.huawei.hibaic.adshmiic > /sdcard/pkg_adshmiic.txt"
adb shell "dumpsys package com.huawei.maps.car.app > /sdcard/pkg_maps.txt"
adb shell "service list > /sdcard/services.txt"
adb shell "service list | grep -Ei 'adas|noa|pilot|percep|object|obstacle|sr|vehicle|car|map|nav|fusion'"
```
在导出的 `pkg_*.txt` / `services.txt` 中查：

- `Activity`、`Service`、`Provider`、`Receiver` 的 `exported` 与 `permission`；
- `.aidl` / binder 名称、`CARMULTIDISP`、`hwcarcontrol`、`HW_SIGNATURE_OR_SYSTEM`、`KEEP_ALIVE` 等；
- 是否出现与感知/目标/障碍相关的服务名。

**判读：**

- 有 `exported=true` 且权限为 normal 的 SR/感知 Service/Provider → 记录为候选通道，另开最小探针验证；
- 全部 `exported=false` 或 `signature|privileged` → 普通 App 无法对接，路线 B 数据源基本判死；
- 无相关服务 → 记录「未发现」，不要编造 AIDL 名称。

### 4.3 SR-03：Surface / 图层 / 安全标志 / 分辨率

**动作（SR 全屏态）：**

```bash
adb shell "dumpsys SurfaceFlinger --list > /sdcard/sf_list.txt"
adb shell "dumpsys SurfaceFlinger --list | grep -Ei 'huawei|adshmiic|maps|baidu|autonavi|sr|surfaceview'"
adb shell "dumpsys window windows | grep -A18 -Ei 'adshmiic|maps|huawei|baidu|autonavi'"
adb shell "screencap -p /sdcard/sr_probe.png" && adb pull /sdcard/sr_probe.png
```

**判读：**

- `SurfaceFlinger --list` 中记录 SR 图层名；有 `SurfaceView[...]` 倾向应用自绘 GL；只有 `pkg/Activity#0` 倾向 hwui（沿用 `车机实测-探测清单.md` L128–129）。
- 记录窗口是否 2560×1440 全屏、是否带 `FLAG_SECURE`（`dumpsys window` 中 `fl=...` 或 `SECURE` 字样）。
- 用 `sr_probe.png` 看是否正常出图/黑图/空白；若 shell `screencap` 都黑，说明 SR 窗口禁止截屏（或系统截屏限制），无障碍 `takeScreenshot` 也大概率黑，原厂画面路线可直接降级判断。

### 4.4 SR-04：无障碍截屏通道实测（工程已有代码）

**前置：** `com.avatar06.overview` 已安装；无障碍服务已启用：

```bash
adb shell "settings put secure enabled_accessibility_services com.avatar06.overview/com.avatar06.composelab.SrGuardService"
adb shell "settings put secure accessibility_enabled 1"
adb shell "settings get secure enabled_accessibility_services"
adb shell "dumpsys accessibility | grep -i SrGuard"   # 确认 system 已绑定
```
（若 shell 写 secure settings 被拒或设置不生效，记录是否 OEM 限制；可改用用户手动开启无障碍开关，记录权限是否持久化。）

**动作（SR 前台时）：**

```bash
adb logcat -c
adb shell "am broadcast --user 12 -n com.avatar06.overview/com.avatar06.composelab.SrMaskReceiver -a com.avatar06.overview.SR_FREEZE --es phase shot"
adb logcat -d -s SrGuard:V SrMaskRx:V SrBus:V | tail -80
```

- 观察 `SrGuard` 日志：成功应出现 `freeze 2560x1440 hold=4500 fade=400`（来源 `SrGuardService.kt` L420）及 `freeze` 相关行；失败为 `freeze fail <errorCode>`（L373）或 `freeze throw`（L375）。
- 重复以上命令（先间隔 1s，再逐步缩短到 500ms / 400ms / 350ms，各 5 次），记录成功/失败错误码与最短成功间隔；同时手机录屏或拍照记录幕布是否显示 SR 画面（`showFreeze` 用 `TYPE_ACCESSIBILITY_OVERLAY` 铺全屏，会盖在 SR 上 4.5s 后淡出）。
- 再用 `adb shell "am broadcast --user 12 -n com.avatar06.overview/com.avatar06.composelab.SrMaskReceiver -a com.avatar06.overview.SR_FREEZE --es phase px"` 只作对照（`PixelCopy` 抓自己 window，预期在 SR 前台时抓不到 SR，仅抓到我们窗口/空）。
- 记录：成功/黑图/失败码、耗时、是否限频、是否出现 `ERROR_TAKE_SCREENSHOT_INTERVAL_TIME_SHORT` 等。

**判读：**

- 成功且拿到 SR 画面 → 原厂画面路线仅保留「低频冻结/采样」可用，评估帧率是否足够做 OCR/简单状态；
- 返回 `ERROR_TAKE_SCREENSHOT_NO_ACCESSIBILITY_ACCESS` → 无障碍未生效；
- 黑图 → 可能 FLAG_SECURE 或 compositor 限制，原厂画面路线降级为不可用；
- 间隔过短失败 → 记录最小间隔，明确不能做实时镜像。

### 4.5 SR-05：MediaProjection / VirtualDisplay / Presentation 可行性（需最小探针 APK，本次不写代码）

**动作（另建独立探针，不改主工程）：**

1. 在探针里调用 `MediaProjectionManager.createScreenCaptureIntent()`，在 SR 前台时启动，观察是否弹出系统授权对话框、点允许/拒绝后的 `onActivityResult`；若授权成功，启动 `MediaProjection` + `ImageReader`（或 `VirtualDisplay`）抓 1 帧，记录分辨率、帧率、延迟、是否黑图。
2. 尝试构造 `Presentation` 到 `DisplayManager.getDisplays()` 的 display 1（`cluster_panel`），记录是否仍为 `am start --display 1` error 102 / 是否被 owner 拦截。
3. 记录 `dumpsys display` 中 display 列表与 owner；不要修改系统 owner/权限。

**判读：**

- 授权被系统直接拒绝/无对话框 → MediaProjection 路线死；
- 授权成功但只能整屏镜像、无法嵌入原 SR Surface → 不能作为「接原厂 SR」交付，只能做外部镜像/录制；
- Presentation 到副屏若失败，维持文档结论「普通 App 直投死，仅 owner 通道（ThirdAppService）例外，且面向副屏而非中控 SR」。

### 4.6 SR-06：读屏节点与文本（uiautomator / 无障碍树）

**动作（SR 全屏态）：**

```bash
adb shell "uiautomator dump /sdcard/sr_ui.xml" && adb pull /sdcard/sr_ui.xml
```
统计节点数；在 XML 中检索：`红|绿|秒|倒计时|目标|车|人|锥桶|锥形|距离|米|方位|ADAS|NOA` 等。

**判读：**

- 节点数极少 / 命中 0 → SR 为 GL/SurfaceView 自绘，读屏路线死；红绿灯/目标都不能靠节点树获取；
- 有文本/节点 → 记录文本、bounds、包名；评估是否能稳定解析（以及刷新频率）；
- 注意现有 `sr_guard.xml` 的 `canRetrieveWindowContent=false`；若要 App 内读节点需改配置（本次不改代码），先以 `uiautomator` 作为可行性探针。

### 4.7 SR-07：ADAS 目标列表信号探测（最关键的是证明「有没有」）

**动作（在有车/人/锥桶的路段，静止与行驶各一次；ADAS 开/关各一次）：**

```bash
adb logcat -c
# 等待 10~20s 并保持目标在 SR 可见范围
adb logcat -b all -d -v time > /sdcard/sr_logcat_all.txt
adb logcat -b all -d -v time | grep -iE "Obstacle|SRObjects|ObstacleInfo|Perception|Fusion|Radar|Lidar|Target|Pedestrian|Cone|ADAS|NOA|AEB|LCC|ACC|目标|障碍|锥桶|锥形|行人|车距|方位" | head -300
```
另外分别抓三路已知日志中的目标级线索：

```bash
adb logcat -d -v time -s VEHICLE_SIGNAL:I | grep -iE "ADAS|NOA|AEB|LCC|ACC|Object|Obstacle|Target|Dist|Bearing|目标|锥|行人"
adb logcat -d -v time -s vendor.huawei.hardware.automotive.vehicle@2.1-service:I | grep -iE "Vehicle\.(ADAS|Perception|Object|Obstacle|Sensor|AutomatedDriving|DriverAssistance)"
adb logcat -d -v time -s Tuanjie:I | tail -50
```

并查服务与 Provider：

```bash
adb shell "service list | grep -Ei 'adas|noa|pilot|percep|object|obstacle|sr|vehicle|fusion|radar|lidar|map|nav'"
adb shell "dumpsys activity broadcasts > /sdcard/sr_broadcasts.txt"   # 回主机再 grep 关键词
```
`ExtendreevProvider`：shell 直接查会被拒（`总盘` L165），需用持有 `com.avatr.extendreev.ACCESS_PROVIDER` 的已装 `cardwall` 或另建探针查 URI/列名，确认是否存在目标级字段；记录具体 URI 与返回列。

**判读：**

- 若 logcat/VSS/Provider/service 均无目标级字段，且读屏节点为空 → **目标列表路线判死**，不要投入 `setTargets` 实现；
- 若发现某路日志/服务有目标列表：记录字段（类型/距离/方位/速度/车道/TTC/置信度）、刷新率（Hz）、延迟、坐标系、是否只在 ADAS 激活时出现、是否受权限限制；再评估自绘可行性；
- 注意区分「导航地图自身车流/模拟目标」与「真实感知目标」：用遮挡/移走目标后日志是否同步变化来验证因果。

### 4.8 SR-08：自建 SR（路线 C）与交接链路验证

**动作：**

1. 记录 `com.avatar06.overview` 版本/是否安装；启动应用进入 3D 页，观察冷启是否落到 SR（记录 `window.srHandoff.state()`；若可连 CDP 或加日志则记录）。
2. 通过现有调试/入口触发：
   - `SR_ENTER` / `SR_HANDOFF` / `SR_BACK`（`SrMaskReceiver.kt` L118–124）；
   - 或在页面里确认 `window.srHandoff`、`window.srWorld` 可用（`srWorld.ready`、`isReady()`、`maskColor()`、`setSpeed(80)`、`setRoute(1,40,118)`、`setTod(0,500)`、`stats()`）。
3. 在真车测：
   - 自建 SR 进入/退出耗时、是否黑帧、是否卡顿；
   - `sr_world` 在车机 GPU/WebView 上的帧率（按项目既有口径用 `dumpsys SurfaceFlinger --timestats` 的 `present2present`，不用 MuMu 数字代替真车）；
   - 手动分别调用 `srWorld.setSpeed/setRoute/setTod`，确认接口生效（当前主机无调用点，需验证页面能力本身）；
   - 让原厂 SR 到前台（`com.huawei.hibaic.adshmiic` / `com.huawei.maps.car.app`），确认 `SrGuardService` 日志 `window=...`、`auto-cover on -> ...`、`auto-reveal after 300ms` 是否按预期；若拉起的是百度包，确认当前不触发自动上幕（见 2.1.4）。
4. 验证 `SrGuardService` 无障碍开关重启后是否保留；不保留则记录为已知缺陷。

**判读：**

- 通过：自建 SR 可在车机运行、交接无明显黑帧、接口可调用；可作为「SR 联动」的可交付形态，但口径必须写成「自建 SR 层（无数据近似）」。
- 不通过：记录卡点（性能/冷启落 SR/无障碍掉线/原厂包不匹配），不宣称已接原厂 SR。

### 4.9 SR-09：权限、持久化与降级链

| 编号 | 检查项 | 命令 | 判读 |
|---|---|---|---|
| SR-09a | 无障碍持久化 | 开启后重启车机/重启应用，`settings get secure enabled_accessibility_services` + `dumpsys accessibility` | 掉线 → `takeScreenshot`/`dispatchGesture` 不可用，只保留 Plan B overlay/自建页 |
| SR-09b | `SYSTEM_ALERT_WINDOW` Plan B | `adb shell appops get com.avatar06.overview SYSTEM_ALERT_WINDOW`；尝试 `appops set ... allow`（可逆） | 非 allow → 原车悬浮窗走无障碍浮层；若 OEM 禁 a11y 浮层，记录无解 |
| SR-09c | `READ_LOGS` | `adb shell dumpsys package com.avatar06.overview | grep READ_LOGS` 或 `pm grant --user 12 ...` | 未授予 → SignalEngine 无真车数据，自建层只能默认参数 |
| SR-09d | 原厂包前台监听日志 | `adb logcat -s SrGuard` 在 SR 进出时抓 | 记录实际 `window=包/类`；对照 `SR_PKGS` 与 `CRUISE_URI` 是否对得上 |

### 4.10 探针结果记录模板（追加到 `report.md`）

建议在现有 `report.md` 增加一节：

```
## X. SR 联动通道

- SR 实际包/Activity：
- SR 与地图是否同 Activity：
- SR 图层名 / 是否 SurfaceView / 分辨率 / FLAG_SECURE：
- shell screencap：成功 / 黑图 / 失败
- 无障碍 takeScreenshot：成功 / 黑图 / 错误码 / 最小间隔 / 延迟
- uiautomator：节点总数 / 关键词命中数
- MediaProjection：有弹窗 / 无 / 拒绝 / 抓帧结果
- 目标信号：发现的服务/日志/字段 / 无
- 自建 SR：fps / 交接耗时 / 黑帧 / srWorld 接口 / 冷启 state
- 结论：A/B/C 哪条路成立或判死
```

---

## 5. 建议与未决

### 5.1 建议

1. **不要按「接原厂 SR」立项做实时画面/目标列表。** 现有证据不支持：无画面镜像权限/接口，无 ADAS 目标信号，文档已把华为 SR 抓取/嵌入判死。
2. **把「SR 联动」拆成两个可交付口径：**
   - **视觉衔接（已具备）：** 3D ↔ 原厂/自建 SR 的遮挡、冻结帧、启动 Intent、窗口监听；这部分已有 `sr_handoff.js` + `SrGuardService` + `OverviewActivity`，只差实车核对包名/入口与权限。
   - **自建 SR 层（路线 C，可落地）：** `sr_world` 程序化世界 + 可选接入已有车速/档位（`VehBus`）与未来导航路线；对外明确不是原厂 SR。
3. **先上车做 SR-01～SR-08。** 优先级：
   - P0：SR-01（包/Activity/窗口）、SR-03/04（截图是否黑、能否抓到 SR、限频）、SR-06（节点树是否为空）、SR-07（目标信号有无）。
   - P1：SR-02（组件/权限）、SR-08（自建 SR 真车性能与交接）、SR-09（权限持久化）。
   - P2：SR-05（MediaProjection 探针；若 SR-03/04 已证明黑图/受限可跳过）。
4. **代码层待核对的小项（不属于本次改动）：**
   - `SrGuardService.SR_PKGS`（华为两包）与 `OverviewActivity.CRUISE_URI`（百度巡航）是否指向同一实际 SR 入口；
   - `srWorld.setSpeed/setRoute/setTod` 尚无主机调用点；
   - `docs/三线看板/inbox/ui.txt` L1813 记录的冷启落入 `srHandoff.state()='sr'` 未确认；
   - 实车截至 2026-12-10 未安装 `com.avatar06.overview`，无障碍为关（`总盘` L74–75、L151），所有 SR 结论需在装包后重取。

### 5.2 未决 / 需用户/实车回答

1. 实车全屏 SR 的前台包到底是 `com.huawei.hibaic.adshmiic`、`com.huawei.maps.car.app`，还是 `com.baidu.naviauto` / `com.autonavi.amapauto`？（决定 `SR_PKGS`、入口、截图对象）
2. SR 窗口是否 `FLAG_SECURE`？（决定无障碍截屏/MediaProjection 是否直接判死）
3. 实车是否有任何可读的 ADAS 目标列表（日志 / VSS / Provider / 服务）？（决定路线 B 生死）
4. 车机是否允许普通 App 弹 MediaProjection 授权框、是否允许 `takeScreenshot`？（决定路线 A 是否只剩低频冻结）
5. `docs/三线看板/inbox/sr.txt`、`裁决_SR.md` 的 `amap_sr` / `darkv9` / `io.dushu.casolite` / `com.byd.noa` 是否属于另一辆车/另一项目？若是，应从本项目 SR 证据链中剔除，仅留作历史参考。

---

## 附：关键证据索引

| 结论 | 出处（工程包内相对路径 + 行号） |
|---|---|
| `car_full.html` 引入 `sr_handoff.js` | `caroverview/app/src/main/assets/web/v2/car_full.html` L6898–6900 |
| `sr_handoff` 是遮挡交接，不是数据层 | `caroverview/app/src/main/assets/web/v2/sr_handoff.js` L1–43、L341–357 |
| `sr_world` iframe 同源直接取 `contentWindow.srWorld`，无 postMessage | `sr_handoff.js` L66–90、L72；全文无 `postMessage` |
| `sr_world` 自述不做感知、全程序化 | `sr_world.html` L30–41（L33） |
| 模拟车流 10 辆 / `?box=1` 只框模拟车 | `sr_world.html` L715–724、L771–798 |
| `srWorld` 接口（无 setTargets） | `sr_world.html` L1414–1492 |
| `SrBus` 进程内静态回调 | `SrBus.kt` L3–64 |
| Kotlin 轮询 `srHandoff.state()` / 回调接线 | `OverviewActivity.kt` L621–639、L683–790 |
| `onHandoff` 抓自己 window + 发 `baidumap://map/cruise` | `OverviewActivity.kt` L98–100、L730–777 |
| `SR_PKGS` 两个华为包 / `SETTINGS_PKG` | `SrGuardService.kt` L72–78 |
| 无障碍能力：`canTakeScreenshot=true`、`canRetrieveWindowContent=false` | `res/xml/sr_guard.xml` L1–17 |
| 无障碍截屏实现 | `SrGuardService.kt` L347–376 |
| 权限清单 | `AndroidManifest.xml` L9–24 |
| 无 AIDL / 仅 AndroidX 依赖 | 工程包 `find` / grep；`app/build.gradle.kts` L72–79 |
| 实车 display / owner / 无障碍关闭 / 主包未装 / ADB 5555 | `docs/_notes/总盘_实车权限_20261210.md` L70–77、L74–75、L151 |
| 华为 SR 画面抓取/嵌入判死；SR 只能做自己的层 | `总盘_实车权限_20261210.md` L128、L138 |
| `Presentation` / 副屏 owner 通道 | `总盘_实车权限_20261210.md` L107–109；`docs/_root_docs/工程总设计师手册.md` L331–339 |
| 信号字典（无 ADAS 目标） | 工作区 `_cardwall/README_接入说明.md` §4；`VehBus.kt` L54–91、L236–275；`SignalEngine.java` L12–23、L46–48 |
| `car_service` 不存在 | `SignalEngine.java` L14；`总盘_实车权限_20261210.md` L68、L117 |
| 高德/BYD 改包线（旁证，非本车） | `docs/三线看板/inbox/sr.txt` L1–68；`docs/_root_docs/裁决_SR.md` L18–19、L142、L164；`docs/_root_docs/工程线回执_v1.md` L60–64 |
| 原厂 SR 画面含周围车辆 3D 车模（但无数据接口） | `docs/_root_docs/原厂转场拆解-学习笔记.md` L13 |
| 既有探针方法与判据 | `docs/_root_docs/车机实测-探测清单.md` L60–70、L128–129 |
| 悬浮导航方案（高德/百度包名、freeform、无障碍） | `docs/悬浮导航方案/悬浮导航实现方案.md` L20–39、L60–64；`code/FreeformLauncher.kt` L21–27；`code/ScreenReadService.kt` L28–31 |
