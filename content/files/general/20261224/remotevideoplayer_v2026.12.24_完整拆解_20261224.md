# remotevideoplayer v2026.12.24 完整拆解报告

> 拆解对象：`remotevideoplayer_v2026.12.24.apk`（阿维塔 06 同车第三方远端屏应用）
> 拆解方式：APK 静态分析 + `jadx` 全量反编译 + `aapt2` Manifest 复核 + 已有 `拆解报告.md` 交叉核验；**未在实车上运行验证**。
> 交付日期：2026-12-24
> 范围说明：本报告重点拆解 APK 本体；外层 `avatr_app_v1.exe` 的 Go 打包结构沿用既有报告并明确标注，本轮没有重新切割 exe。

---

## 0. 一句话结论

`com.example.remotevideoplayer` 不是一个单纯“播放器”，而是一套面向阿维塔 06 远端屏的**高权限万能卡片 / 动态壁纸 / 场景联动 / 车外音效 / 云授权平台**。它有三条最关键的技术链路：

1. **远端屏直写**：用 `librvpsec.so` 在原生层构造远端屏的 `DisplayContext` / `WindowContext` 和 `WindowManager.LayoutParams`，主进程直接往 4032×284 远端屏 `addView` 挂载几十种卡片和壁纸浮窗；Activity 形态则用 `setLaunchDisplayId()` 投送。启动时还会反射 `com.huawei.hosauto.multidisplay.MultiDisplayManager`，通过 `IBinder.transact(1598311760, ...)` 发 `displayPolicy disable`。
2. **内置 ADB / HDB 静默安装链**：APK 内塞了可执行的 `libadb.so`，默认连 `127.0.0.1:5555`；内嵌 Base64 编码的 `directinstallhdb5.dex`，通过 `app_process` 调 `com.huawei.appinstaller.car` 静默安装 APK。另有隐藏手势打开 `AdbRescueActivity`（ADB 自救控制台），以及 `third_party_unlock.flag` 控制电脑端安装工具是否允许装第三方 APK。
3. **云授权 + 动态功能载荷**：`LicenseGate` 用 VIN + 设备指纹 + 原生签名到 `wp.vertidrama.com` 校验；`PayloadStore` 下载 AES-GCM 加密的 `core.enc`，`CoreLoader` 解密后用 `InMemoryDexClassLoader` 加载 `com.example.remotevideoplayer.core.CoreImpl`（API 版本 6）。歌词、MV、电视频道、宠物、音效等大量“核心功能”不在基础 APK 里，而是在动态载荷里。

对咱们阿维塔 06 项目最值得优先验证/复用的五件事：

| 优先级 | 发现 | 价值 |
|---|---|---|
| P0 | `disableClusterDisplayPolicy()` 反射 `MultiDisplayManager` 发 `displayPolicy disable`，**全文未找到 enable/恢复** | 与弦光 `dumpsys hwIviManager displayPolicy` 是同一套系统口子的另一种写法；但它是“只关不开”，必须实车确认持久性与恢复办法 |
| P0 | `librvpsec.so` 的 `RemoteScreen.context/params`：`createDisplayContext` + `createWindowContext` + 原生 `WindowManager.LayoutParams` | 直接印证我们“副屏浮窗必换 WM”的经验；可用于把浮窗/卡片直接挂远端屏 |
| P0 | `VehicleInfoReader` 的 Manager 反射清单（12 个 Manager、约 90 个 getter） | 可直接补我们的 `SignalMap`：轮胎、档位、车速、充电、SOH/SOC、座椅、灯光、制动、转向、悬架、车门锁等 |
| P1 | `AvatrPermissionEnabler` 的 `192.168.69.6:13400` 二进制协议与 VIN 读取 | 可用于研究 24 条 `ohos.permission.vehicle.*` 权限如何被激活，以及免依赖车辆 API 读 VIN |
| P1 | `WallpaperComponentSetter` 改 `com.huawei.dte.openecology.theme.wallpaperengine` + `service call wallpaper` | 把应用绑定为车机壁纸引擎的现成命令序列，可作为我们动态壁纸 / 待机画面的备选方案 |

---

## 1. APK 身份与校验

### 1.1 基础身份

| 项 | 值 |
|---|---|
| 文件名 | `remotevideoplayer_v2026.12.24.apk` |
| 大小 | 113,408,591 B（约 108.2 MiB） |
| SHA-256 | `6b196e33bebb6d0ca521ea3938fa0a08cb57921a064b8417fcb8c694acd33743` |
| 包名 | `com.example.remotevideoplayer` |
| versionName | `2026.12.24` |
| versionCode | `2026122413` |
| minSdk / targetSdk / compileSdk | 28 / 29 / 33 |
| ZIP 条目数 | 1,617 |
| 入口 Activity | `com.example.remotevideoplayer.MainActivity`（LAUNCHER，exported=true，singleTask） |
| 反编译工具 | `jadx`（`/home/user/work/galaxy_re/jadx/bin/jadx`） |

> 包名仍是 `com.example.*`，像是内部工程直接出的包；但 versionCode 带日期，且带完整签名校验 / 云授权 / 更新检查，说明已经是可分发形态。

### 1.2 签名与完整性校验

| 项 | 值 |
|---|---|
| 签名方案 | **仅 APK Signature Scheme v2 通过**；v1、v3 均未通过 |
| 证书 DN | `CN=RemotePlayer, O=RemotePlayer, C=CN` |
| 证书 SHA-256 | `d232d67013edf5ef671197b48334fa76b7e035049b8b39ab5d40d341b1bd8786` |
| 公钥 SHA-256 | `f14de5e636368ac5d3f9ed70013f84194bd4538441a597bac0c7dd9dab0c7f09` |
| 密钥算法 | RSA 2048 |
| 代码内固定值 | `IntegrityCheck.RELEASE_CERT_SHA256` 与上面的证书 SHA-256 **完全一致** |

`IntegrityCheck.isTrusted()` 在激活和拉取 `core.enc` 之前强制比对当前 APK 签名证书 SHA-256；不是这张 release 证书就拒绝激活 / 拉载荷，日志写“APK 签名不是官方 release 证书，拒绝激活/拉载荷”。因此**重打包换签名后，云授权与动态载荷都会失效**，除非同时改代码或改包。

### 1.3 APK 结构

| 部分 | 内容 | 大小 / 备注 |
|---|---|---|
| DEX | `classes.dex` / `classes2.dex` / `classes3.dex` | 8,852,304 / 7,467,372 / 2,139,992 B |
| 原生库 `lib/arm64-v8a/` | `libadb.so` | 5,142,600 B，**ELF PIE 可执行文件**，不是普通 JNI 库；SHA-256 `47ea035f...e4c12de` |
| 原生库 | `libmediapipe_tasks_vision_jni.so` | 14,027,656 B，MediaPipe 视觉 JNI |
| 原生库 | `librvpsec.so` | 7,952 B，极小；同时负责设备指纹签名 + 远端屏窗口上下文/布局参数 |
| 原生库 | `libscenejni.so` | 41,866,072 B，场景/粒子渲染引擎 |
| `assets` | `materials/` 497 项 36.38 MB；`sounds/` 26 项 12.49 MB；`pets/` 16 项 11.73 MB；`preset_wallpapers/` 3 项 11.21 MB；`gesture_recognizer.task` 7.99 MB；`shaders/` 130 项；`styles/` 40 项；`models/` 8 项 | 资源量很大，显示它把整套动态场景、宠物和音效素材都打进了基础包 |
| `assets` 代码 | `scripts/jsclasses/baseclasses.js`、`scripts/jsmodules/*.js`、`sfx_trial.dex`（24,636 B）、`wallpaper_setter.dex`（4,564 B）、`lyrics_t2s.txt` | 基础包带 JS 引擎类库与试用音效 DEX；`wallpaper_setter.dex` 是早期/兼容用设置器 |
| 其他 | `preset_wallpapers/3384272068/ARCANE`（10.79 MB）、`preview.gif` 等 | 内置预设壁纸 |

原生库校验值：

- `libadb.so`：`47ea035fa5ed57f6149a2b025bbbd4b21584c355c05d0400416804715e4c12de`
- `libmediapipe_tasks_vision_jni.so`：`e6610c6a2e8173c0a6a1fe045426649c4cc7d85793b5325c4ec3a4210a9471b6`
- `librvpsec.so`：`9525b5f1ad900dcecb823e32bdd11127340d99b90dd70662262a2efbd16274db`
- `libscenejni.so`：`908bf18eb4360f1f629eb132f425bb433ed7b96fef2570919a148f9154c013a9`

---

## 2. 与已有 `avatr_app_v1.exe` 报告的关系

已有 `拆解报告.md` 的结论（以下为**既有报告口径**，本轮未重跑 exe 切片）：

- 外层是 PE64、Go 编译的 131,338,264 B 安装器，标题「灵动屏公司 · APK 安装工具」v1.0.0.0；
- APK 以 `go:embed` 方式内嵌在 `.rdata`，zip 起始偏移 `0x44FD26` 到 `0x7077775`，约 113 MB；
- exe 负责 `adb tcpip 5555` → 推送 HDB 直装 DEX → `com.huawei.appinstaller.car` 安装内嵌 APK → 授予 `READ_LOGS` 等权限；
- 旧报告用 androguard DAD 统计到 1,197 个 Java 文件 / 93,781 行、137 个顶层类。

本轮独立复核后的口径：

- 本轮拆出的 APK 与旧报告中的内嵌 APK 身份一致（包名、版本、dex/native 尺寸、1,617 条目一致）；
- 本轮用 jadx 只反编译 `com.example.remotevideoplayer` 的包内代码：**160 个顶层 Java 文件 + `coreapi` 3 个 + `we` 3 个 = 166 个 Java 文件、84,870 行**；jadx 总进度 3,835 个类，84 个反编译错误（集中在第三方库，主包结构可读）；
- jadx 与 DAD 的文件数差异是**统计范围不同**（DAD 报告包含资源/生成代码/其他包或重复类；jadx 这里是主包源码），不影响主要结论；
- 旧报告里的 `RemoteScreen`、`AdbRescueActivity`、`SilentApkInstaller`、`AvatrPermissionEnabler`、`PayloadStore`、`SmartSceneEngine` 等类本轮均已实测/读码复核；
- 新增旧报告未展开的细节：`third_party_unlock.flag` 与电脑端安装器联动、`KeepAliveProvider` 导出接口、`displayPolicy` 只 disable 不 enable、`librvpsec.so` 的原生窗口上下文、`secret` 密钥盒与 AMap key、`core.enc` 动态载荷协议。

---

## 3. Manifest 与权限面

### 3.1 Application 级安全开关

| 属性 | 值 | 含义 |
|---|---|---|
| `usesCleartextTraffic` | `true` | 允许明文 HTTP；实际用到 `ip-api.com`、`whois.pconline.com.cn`、腾讯行情、CCTV、局域网 8080 上传等 |
| `allowBackup` | `true` | 允许系统备份应用数据 |
| `directBootAware` | `true` | 支持 Direct Boot（开机未解锁即运行部分组件） |
| `requestLegacyExternalStorage` | `true` | targetSdk 29 下沿用旧外部存储模型 |
| `extractNativeLibs` | `true` | 原生库解压到 `nativeLibraryDir`，`libadb.so` 因此可执行 |
| `debuggable` | 未见开启 | 非 debuggable 构建 |

### 3.2 权限（清单共 53 个唯一权限）

- **Android 权限 27 个**，重点高危项：
  `READ_LOGS`、`WRITE_SECURE_SETTINGS`、`SYSTEM_ALERT_WINDOW`、`REQUEST_INSTALL_PACKAGES`、`QUERY_ALL_PACKAGES`、`MANAGE_EXTERNAL_STORAGE`、`READ/WRITE_EXTERNAL_STORAGE`、`CAMERA`、`RECORD_AUDIO`、`SET_WALLPAPER`、`RECEIVE_BOOT_COMPLETED`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`、`RUN_ANY_IN_BACKGROUND`、`RUN_IN_BACKGROUND`、`WAKE_LOCK`、`ACCESS_FINE_LOCATION`、`ACCESS_COARSE_LOCATION`、`FOREGROUND_SERVICE`、`FOREGROUND_SERVICE_MEDIA_PLAYBACK`、`FOREGROUND_SERVICE_MICROPHONE`、`POST_NOTIFICATIONS`、`MODIFY_AUDIO_SETTINGS`。
- **鸿蒙/车机权限 26 个**：
  - `ohos.permission.multidisppower.MULTI_DISP_POWER`
  - `ohos.permission.multidisppower.SCREEN_STATE`
  - 24 条 `ohos.permission.vehicle.*`，覆盖：
    `ATMOSPHERELAMP_INFO`、`BATTERY_INFO`、`CAR_MOVING_INFO`、`CHASSIS_INFO`、`CLUSTER_SETTING_INFO`、`CONTROL_ATMOSPHERELAMP`、`CONTROL_BATTERY`、`CONTROL_DRIVER_SEAT`、`CONTROL_DRIVING_MODE`、`CONTROL_SEATS`、`DOORS_INFO`、`DRIVING_ASSIST_INFO`、`DRIVING_MODE_INFO`、`EXTERIOR_LIGHTS_INFO`、`FUELSYSTEM_INFO`、`HVAC_INFO`、`READ_VEHICLE_TRANSMISSION_INFO`、`SEAT_COMFORT_SETTING`、`SEATS_INFO`、`SPEED_INFO`、`TRANSMISSION_INFO`、`VEHICLE_INFO`、`VEHICLE_POWER`、`WINDSHIELD_INFO`。

这组权限几乎放开了“读车辆状态 + 写空调/座椅/氛围灯/驾驶模式 + 读写系统设置 + 看日志 + 装 APK”的全链路；也是它能在没有 root 的情况下做远端屏浮窗、车控联动和静默安装的基础。

### 3.3 组件清单

**Activity（9 个自定义）**

| 组件 | exported | 作用 |
|---|---|---|
| `MainActivity` | true（LAUNCHER，singleTask） | 主界面 / 设置 / 卡片墙 / 场景编排 / 授权 / ADB 自救入口 |
| `SoundDownloadActivity` | false | 下载音效站（`suocheyinxiao.cn`） |
| `PetWebsiteActivity` | false | 内嵌 WebView 打开 `codexpet.xyz` 宠物站并拦截下载 |
| `AdbRescueActivity` | false | 内置 adb 控制台、连接/配对、授权、切换第三方 APK 安装标记 |
| `RemoteVideoActivity` | false | 远端屏视频播放（MediaPlayer + SurfaceView） |
| `RemoteStockActivity` | false | 远端屏股票 K 线/分时卡片 |
| `RemoteImageActivity` | false | 远端屏图片显示/平移 |
| `RemoteCameraActivity` | false | 远端屏多路摄像头预览 |
| `RemoteWarmUpActivity` | false | 透明全屏“暖机”，等远端屏就绪后回调 |

**Service（10 个，含 2 个 AndroidX/DataTransport 支撑服务）**

| 组件 | 关键属性 | 作用 |
|---|---|---|
| `MusicNotificationService` | exported=true，directBootAware，权限 `BIND_NOTIFICATION_LISTENER_SERVICE` | 通知监听 / 媒体会话歌词来源 |
| `UploadService` | FGS type `0x1`（dataSync） | 本地 8080 上传服务（手机传视频到车机） |
| `VideoWallpaperService` | `:wallpaper` 独立进程，exported=true，`BIND_WALLPAPER` | 系统壁纸引擎 + 视频/场景/Web 壁纸 |
| `CarSoundEffectService` | FGS type `0x1` | 车况音效、智能场景轮询核心服务 |
| `FistMusicTriggerService` | FGS type `0x42`（camera + mediaPlayback） | 摄像头握拳手势触发音乐/场景 |
| `HighBeamTalkService` | FGS type `0x80`（microphone） | 远光灯联动车外喊话 |
| `AutoRunService` | directBootAware，FGS type `0x1` | 开机自启、10 秒巡检拉活 |
| `AutoRunJobService` | directBootAware，`BIND_JOB_SERVICE` | 持久化 JobScheduler 周期保活 |
| `TransportBackendDiscovery` / `JobInfoSchedulerService` | exported=false | Google DataTransport 支撑 |

**Receiver（6 个）**

| 组件 | 关键属性 | 作用 |
|---|---|---|
| `WallpaperStateReceiver` | exported=false | 壁纸状态同步 |
| `BootReceiver` | exported=true，directBootAware，priority=1000 | 监听 `LOCKED_BOOT_COMPLETED` / `BOOT_COMPLETED` / `USER_PRESENT` / `SCREEN_ON` / `ACTION_POWER_CONNECTED` 等，拉起 `AutoRunService` |
| `WakeWatchdogReceiver` | exported=false | Job 丢失时重排持久化任务 |
| `ChargeWallpaperHider` | exported=false | 充电相关壁纸显隐 |
| `UpdateInstallReceiver` | exported=false | 安装下载好的更新 APK |
| `AlarmManagerSchedulerBroadcastReceiver` | exported=false | DataTransport 支撑 |

**Provider（2 个）**

| 组件 | 关键属性 | 作用 |
|---|---|---|
| `KeepAliveProvider` | **exported=true，无权限保护**，authorities `com.example.remotevideoplayer.provider`，directBootAware | 保活 + 对外暴露 `dumpLog` / `dumpSceneLog` / `getLicense` / `getUnlock` / `startProc` |
| `androidx.startup.InitializationProvider` | exported=false | AndroidX Startup |

---

## 4. 进程与整体架构

### 4.1 进程/加载层次

1. **基础 APK（base）**：
   - 主进程：`MainActivity` + 各种浮窗、Activity、服务、接收器；
   - `:wallpaper` 进程：`VideoWallpaperService`（系统壁纸引擎）；
   - 原生层：`librvpsec.so`（远端屏上下文/参数 + 指纹签名）、`libscenejni.so`（WE 场景渲染）、`libmediapipe_tasks_vision_jni.so`（手势识别）、`libadb.so`（可执行 adb）。
2. **试用音效**：`assets/sfx_trial.dex` 用 `InMemoryDexClassLoader` 加载 `com.example.remotevideoplayer.SfxApiImpl`，无云载荷时提供基础音效。
3. **动态核心载荷**：`files/core/core.enc` 解密后加载 `com.example.remotevideoplayer.core.CoreImpl`（要求 `apiVersion() == 6`），提供歌词、MV、电视、宠物、音效、媒体卡等接口。没有载荷时 `CoreLoader` 返回 NOOP 实现（界面还能开，但很多内容为空）。
4. **保活网**：`BootReceiver`（directBootAware priority 1000）+ `AutoRunService` + `AutoRunJobService`（persisted 周期任务）+ `WakeWatchdogReceiver` + `KeepAliveProvider`（外部 `startProc` 可冷启动）。

### 4.2 主要模块关系

```
MainActivity
 ├─ 远端屏发现 / displayPolicy disable
 ├─ 远端屏浮窗（RemoteScreen.context + params + addView）
 │   ├─ 壁纸（Video / Web / WeNative / Image / Solid / WeScene）
 │   ├─ 歌词 / 时钟 / 仪表 / 胎压 / 续航
 │   ├─ 媒体卡 / MV / TV / 股票 / 美食 / 星座 / 新闻 / 宠物 / Web 卡
 │   └─ 前视/车内摄像头浮窗
 ├─ RemoteVideoActivity / RemoteStockActivity / RemoteImageActivity / RemoteCameraActivity
 ├─ LicenseGate → IntegrityCheck / DeviceFingerprint / PayloadStore / CoreLoader
 ├─ SmartSceneEngine ← CarSoundEffectService ← VehicleInfoReader + logcat + 手势 + 高灯
 ├─ CarAudioRouter / OutsideTalkManager / SystemMediaOutsideRouter
 ├─ AdbShell → SilentApkInstaller（HDB）/ WallpaperComponentSetter
 └─ 设置 / 授权 / 场景编辑 / ADB 自救控制台
```

---

## 5. 远端屏系统（核心）

### 5.1 找屏逻辑

`MainActivity.enumerateDisplays()` 遍历 `DisplayManager.getDisplays()`，`looksLikeRemoteDisplay(display)` 条件：

- `displayId != 0`
- `getState() == Display.STATE_ON`（2）
- `isValid()`
- 物理宽度 `>= 3000`
- 物理高度在 `240 .. 901`
- 宽高比 `>= 8.0`

不满足时兜底取“第一个非默认屏”。4032×284 正好命中。

### 5.2 `displayPolicy disable`：只关不开

`MainActivity.disableClusterDisplayPolicy()`（约 9709 行，`setup` 中约 9745 行调用）的实现：

1. 反射 `com.huawei.hosauto.multidisplay.MultiDisplayManager`；
2. 读取单例字段 `MULTIDISPLAY_MANAGER_SINGLETON`，调用 `get()` 拿到 Manager；
3. 对 Manager 本身（需要它是 `IBinder`）构造 `Parcel`：
   - 写入 `/dev/null` 的文件描述符（`ParcelFileDescriptor.open("/dev/null", ...)`）；
   - 写入 `String[]{"displayPolicy", "disable"}`；
4. 调 `IBinder.transact(1598311760, data, reply, 0)`；
5. 成功则置静态标记 `sClusterPolicyOff = true`，日志 `displayPolicy disable ok`。

**关键异常点**：全包 grep 只有 `disableClusterDisplayPolicy` 和 `sClusterPolicyOff`，**没有找到 `enableClusterDisplayPolicy()` 或任何恢复 `displayPolicy` 的调用**。这可能是作者故意让策略保持关闭，也可能依赖系统重启/其他进程恢复；从代码行为看：

- App 启动时只要 `sClusterPolicyOff==false` 就会尝试发 `disable`；
- `sClusterPolicyOff` 只是进程内静态变量，进程杀掉后丢失；
- 如果 `MultiDisplayManager` 的状态在系统中持久，那么 App 崩溃/被强停后**可能留在 disable 状态**；如果只在当前 binder 服务会话生效，则重启恢复。**这一条必须实车验证**，不能直接照抄成正式方案。

与弦光对比：

| 方案 | 做法 | 恢复 | 备注 |
|---|---|---|---|
| 弦光 | `dumpsys hwIviManager displayPolicy disable` → `setLaunchDisplayId` → 900ms 后 `enable` | 有 `enable` | 依赖 `DUMP` 权限与 `hwIviManager` 命令 |
| remotevideoplayer | 反射 `MultiDisplayManager` 单例，`IBinder.transact(1598311760)` 发 `displayPolicy + "disable"` | **代码中未见** | 不依赖 shell；binder code 与固件版本强绑定 |
| 我们现有 | `am display move-stack <rootTaskId> 1` | 无需恢复 | 不依赖 App 权限，但时序重 |

建议：如果要在我们项目里验证，**不要只抄 disable**；先写一个“disable → 启动/加窗 → enable”的 try/finally + 定时兜底恢复，并先在实车确认 `displayPolicy` 当前状态与恢复命令确实生效。

### 5.3 原生 `RemoteScreen`：远端屏上下文与 WindowManager 参数

`RemoteScreen.java` 只有三个 native 方法，全部由 `librvpsec.so` 实现：

```java
static native Context nativeContext(Context context, Display display, int sdkInt);
static native WindowManager.LayoutParams nativeParams(int width, int height);
static native WindowManager.LayoutParams nativeParamsWithFlags(int width, int height, int flags);
```

`librvpsec.so` 的字符串与 JNI 导出：

- `Java_com_example_remotevideoplayer_RemoteScreen_nativeContext`
- `Java_com_example_remotevideoplayer_RemoteScreen_nativeParams`
- `Java_com_example_remotevideoplayer_RemoteScreen_nativeParamsWithFlags`
- `Java_com_example_remotevideoplayer_DeviceFingerprint_nativeSign`

`nativeContext` 内部调用了：

- `Context.createDisplayContext(Display)`
- `Context.createWindowContext(int type, Bundle options)`（API 30+ 路径）
- 以及 `WindowManager$LayoutParams` 的构造/字段赋值

Java 侧使用方式：

```java
Context ctx = RemoteScreen.context(this, remoteDisplay);
WindowManager wm = (WindowManager) ctx.getSystemService("window");
WindowManager.LayoutParams lp = RemoteScreen.params(displayMetrics.widthPixels,
                                                     displayMetrics.heightPixels);
wm.addView(root, lp);
```

`RemoteScreen.params(w,h,flags)` 的第三个参数在源码里能看到 `40`、`56` 等实参，恰好对应 `LayoutParams` 常见组合：`40 = 8 + 32`（`FLAG_NOT_FOCUSABLE | FLAG_NOT_TOUCH_MODAL`，卡片可触摸但拿不到焦点）；`56 = 8 + 16 + 32`（再叠加 `FLAG_NOT_TOUCHABLE`，完全不可触摸，适合纯壁纸/展示层）。真正的 LayoutParams 字段由 native 层填充，因此 Java 侧只控制宽高和部分 flags。已知它会配合：

- `SYSTEM_ALERT_WINDOW` 权限；
- `DisplayManager` 找到的远端屏 `Display`；
- 之前 `displayPolicy disable` 打开的远端屏窗口策略。

`MainActivity` 里大量窗口都是这套模式：`RemoteScreen.context` 拿新 `Context` + `RemoteScreen.params` 拿 `LayoutParams` + `WindowManager.addView`。`freshRemoteWm()` 会在远端屏变化后重新从 `RemoteScreen.context` 取 `WindowManager`，并用 `removeViewImmediate`/重新 `addView` 修复浮窗；`bringLyricsToFront()` 负责把歌词浮窗重新抬到最上层。

### 5.4 远端屏 Activity 投送

`MainActivity` 中多处：

```java
ActivityOptions opts = ActivityOptions.makeBasic();
opts.setLaunchDisplayId(remoteDisplay.getDisplayId());
startActivity(intent, opts.toBundle());
```

Intent flags 常量使用 `402718720`（`0x18000000` 附近组合，包含 `NEW_TASK` 等）。ADB 自救控制台另有：

```text
am start --display <displayId> -n <component>
```

`RemoteWarmUpActivity` 是一个透明全屏 Activity：`Theme.Translucent.NoTitleBar.Fullscreen`、窗口背景透明、`clearFlags(2)` 去掉 dim、`addFlags(16)` 设为不可触摸（`FLAG_NOT_TOUCHABLE`）；在 `onResume` 时执行 `onReady` 回调；收到 `com.example.remotevideoplayer.STOP_REMOTE` 广播后 `finish()`。作用是先让远端屏进入可交互/完成一帧，再开始加浮窗或启动正式页面。

### 5.5 远端屏上都显示了什么

从 `MainActivity` 的字段和 `addXxxWindow` 方法可见，远端屏浮窗覆盖了以下卡片/内容：

| 类别 | 典型窗口 / 类 | 说明 |
|---|---|---|
| 壁纸 | `weWallpaperRoot` / `weWallpaperWm`，标题 `VideoWallpaper`、`WebWallpaper`、`WeNativeWallpaper`、`ImageWallpaper`、`SolidWallpaper`、`WeSceneWallpaper` | 支持视频、Web HTML、原生场景包、图片、纯色、WE 场景；`weBackdropWm` 做背景层 |
| 时钟/仪表 | `dashboardWm`、`clockWm` | 时钟、仪表信息 |
| 胎压/续航 | `tireNarrowWm`、`mileageNarrowWm`、`mileageWm` | 窄条/完整两种布局 |
| 媒体 | `mediaCardWm`、`mediaConsoleWm`、`mvRemoteWm`、`mvConsoleWm`、`tvWm`、`tvConsoleWm` | 媒体卡、MV、电视，有远端屏与中控两套实例 |
| 歌词 | `lyricsWm`、`consoleLyricsWm`，`CoreLoader.createLyricsView()` | 远端屏/中控歌词，独立窗口，`bringLyricsToFront` 抬层 |
| 股票 | `stockWm` | 股票卡片/K 线 |
| 美食/星座/新闻 | `foodWm`、`horoscopeWm`、`newsWm` | 数据源见第 10 节 |
| 宠物 | `petCenterWm`、`petRemoteWm` | 宠物 spritesheet 动画 |
| Web 卡 | `webCardWm`、`weBackdropWm` | 内嵌 Web 卡片/背景 |
| 摄像头 | `camFrontFrame`/`camFrontWm`、`camIncarFrame`/`camIncarWm` | 前视/车内摄像头小窗 |
| 全屏 Activity | `RemoteVideoActivity`、`RemoteStockActivity`、`RemoteImageActivity`、`RemoteCameraActivity` | 独立 Activity 走 `setLaunchDisplayId` |

`MainActivity` 还有 `overlayRepairScheduled` / `freshRemoteWm()` 之类的浮窗修复逻辑，说明作者在实车上遇到过“远端屏窗口失效/掉层/WM 改变”的问题。

---

## 6. 内置 ADB 自救与 HDB 静默安装

### 6.1 `AdbShell`

- 二进制路径：`context.getApplicationInfo().nativeLibraryDir + "/libadb.so"`；
- `isAvailable()` 检查文件存在且 `canExecute()`；`extractNativeLibs=true` 保证 APK 安装时被解压到 `nativeLibraryDir`；
- 默认超时 20,000 ms；
- 封装命令：`version`、`devices -l`、`connect`、`disconnect`、`pair`、`shell`、`push`、`pull`、`kill-server` 等；
- 默认车机地址：`127.0.0.1:5555`；
- `connectAndWait()` 最多两轮 `connect`，每轮 5 次、间隔 400ms 轮询 `devices`；失败会 `killServer()` 后重试。

### 6.2 `SilentApkInstaller`

关键常量：

| 常量 | 值 |
|---|---|
| `DEFAULT_HOST_PORT` | `127.0.0.1:5555` |
| `HDB_KEY` | `codex_hdb_key_20260816`（明文） |
| `INSTALLER_PACKAGE` | `com.huawei.appinstaller.car` |
| `REMOTE_DEX` | `/data/local/tmp/directinstallhdb5.dex` |
| `REMOTE_APK_PREFIX` | `/data/local/tmp/annie_install_` |
| 等待安装提交 | 12,000 ms |
| 版本轮询 | 30,000 ms |

流程：

1. 校验内置 adb 可用、APK 文件存在；
2. 校验 APK 包名/版本/当前 userId；
3. `adb push <apk> /data/local/tmp/annie_install_<ts>.apk`（timeout 240s）；
4. 释放内嵌的 HDB 直装 DEX：`releaseDex()` 把硬编码在 Java 里的 Base64 字符串解成文件，再 `adb push` 到 `/data/local/tmp/directinstallhdb5.dex`（timeout 60s）；
5. 在设备上执行：

   ```text
   CLASSPATH=/data/local/tmp/directinstallhdb5.dex app_process /system/bin \
     DirectInstallHdb5 <apk> <currentUserId> com.huawei.appinstaller.car codex_hdb_key_20260816
   ```

6. 等约 12 秒，检查 helper 返回码 `helper_rc=0` 与安装后版本号；
7. 清理 `/data/local/tmp/directinstallhdb5.dex` 和临时 APK。

这条链路和电脑端安装工具（`avatr_app_v1.exe`）的 HDB 直装方式同源：同一个 DEX 名、同一个包名、同一个明文密钥。

### 6.3 隐藏 ADB 自救入口与第三方 APK 开关

- `MainActivity` 有隐藏手势解锁 `AdbRescueActivity`：在超时 3 秒内依次 **点某控件 10 次 → 点另一控件 3 次 → 再点第一个控件 3 次**；解锁后写入 `RemoteVideoPlayerPrefs` 的 `debug_adb_rescue_unlocked=true`，后续点一下即可直接进入 ADB 控制台。
- `AdbRescueActivity` 提供：连接 `127.0.0.1:5555`、adb 版本/设备列表、shell、推包、调用 `AvatrPermissionEnabler.runFullFlow()` 激活权限、读取 VIN、安装 APK 等。
- 界面按钮 **“允许安装第三方 apk”** 会在 `files/third_party_unlock.flag` 写/删标记文件；`KeepAliveProvider.call("getUnlock")` 向电脑端安装器返回该标记，从而实现：

  ```text
  电脑端安装器检查 KeepAliveProvider.getUnlock() → 仅允许装灵动屏 / 允许安装任意第三方 APK
  ```

  这解释了旧报告里“exe 只是装灵动屏”的判断需要补充：**用户可在车机端主动打开第三方 APK 安装许可**，电脑端工具再据此放行。

---

## 7. 权限激活协议（`192.168.69.6:13400`）

`AvatrPermissionEnabler` 通过 TCP 连接 `192.168.69.6:13400`（5 秒连接超时、5 秒读超时，重试 2 次，间隔 500ms）。

### 7.1 帧格式

- 请求帧头 8 字节：
  - 第 0–1 字节：`0x80 0x01`（发送方向/版本标记）
  - 第 2–3 字节：type（大端 16 位）
  - 第 4–7 字节：payload 长度（大端 32 位，上限 1,048,576）
- 响应帧：同样 8 字节头 + payload；
  - `type == 0x8001`（32769）：数据帧；payload 前 4 字节为保留/序列前缀，之后第 1 字节为响应状态码；
  - 状态码 `0x7F` 表示重试（且 payload[6] == 0x78 时继续等）；
  - `type == 0x8003`（32771）：关闭帧，直接失败。

### 7.2 交互序列

1. **激活**：发送固定 19 字节 `PACKET_ACTIVATE`：

   ```text
   02 FD 00 05 00 00 00 0B 0E 80 00 00 00 00 00 00 00 00 00
   ```

   成功条件：响应 `type == 6` 且 `payload[4] == 0x10`。

2. **系统配置**：发送 command `80`，payload `0x10 0x03`。
3. **安全验证**：发送 command `103`，payload `0x27 0x01`；响应至少 6 字节，取 payload[2..5] 四字节。
4. **服务授权**：对上面四字节做 `encTok()`（32 位位反转 + 固定 XOR/混合 + 原字节异或的混淆变换），发送 command `103`，payload `0x27 0x02 + encTok`；响应 `[1] == 2` 表示成功。
5. **读 VIN**：发送 command `98`，payload `0x22 0xF1 0x90`；响应 ≥20 字节时，VIN 为 offset 3 起 17 字节 ASCII，`bytes[20..21]` 为大端逻辑值。
6. **功能启用**（`runFullFlow` 末尾）：发送 command `113`，payload `0x31 0x01 0x03 0x0C`；响应 ≥5 字节且 `[4] == 0` 为成功。

`readVin()` 会完整重跑“激活 → 系统配置 → 安全验证 → 服务授权 → 读 VIN”，不依赖前面的授权状态缓存。这个协议正好对应 `ohos.permission.vehicle.*` 等高权限的激活/授权过程，值得在我们项目实车上做对照试验。

---

## 8. 壁纸引擎与远端视频/图片/摄像头

### 8.1 `VideoWallpaperService`（`:wallpaper` 进程）

- 继承 `WallpaperService`，`onCreate()` 先调用 `WallpaperBridge.ensureLoaded/requestState`；
- 通过广播与主进程同步：
  - `com.example.remotevideoplayer.WALLPAPER_STATE`
  - `...WALLPAPER_DIE`
  - `...WALLPAPER_THROTTLE`
  - `...WALLPAPER_SYNC_PROGRESS`
  - `...WALLPAPER_REQUEST_STATE`
- `WallpaperBridge` 用 SharedPreferences `RemoteVideoPlayerPrefs` 保存：
  - `wallpaper_video_path`、`wallpaper_scene_dir`、`wallpaper_native_pkg`、`wallpaper_web_html`、`wallpaper_image_path`
  - `wallpaper_keep_playing`、`wallpaper_touch_input`
  - `console_crop_center_day`、`console_crop_center_night`
- `VideoEngine` 支持多套播放器：
  - 视频：`MediaPlayer` + `SurfaceHolder`
  - 裁剪视频：`CropVideoPlayer`
  - 场景：`ScenePlayer`（走 `libscenejni` / WE 场景）
  - Web 壁纸：`WebWallpaperPlayer`
- 有自己的 watchdog、重试、节流（`throttled`）、`permanentFail` 状态；`onSurfaceDestroyed` 会保护/释放 Surface。

### 8.2 `WallpaperComponentSetter`：绑定系统壁纸引擎

使用内置 adb 执行两条命令：

1. 写华为安全设置：

   ```text
   adb -s <serial> shell settings --user <userId> put secure \
     com.huawei.dte.openecology.theme.wallpaperengine \
     '{"className":"<cls>","packageName":"<pkg>"}'
   ```

2. 通过 `service call wallpaper` 设置壁纸组件：

   ```text
   adb -s <serial> shell service call wallpaper 2 i32 1 s16 <pkg> s16 <cls> s16 com.android.shell i32 <userId>
   ```

3. 之后 5 次、每 700ms 执行 `dumpsys wallpaper`，检查是否出现：

   ```text
   mWallpaperComponent=ComponentInfo{<pkg>/<cls>}
   ```

这是“把本应用变成系统壁纸引擎”的现成命令序列；成功与否取决于系统签名/权限和 `settings` 键是否存在。它通过内置 adb 以 shell 身份执行，所以能写 `secure` 设置。

### 8.3 远端屏壁纸/视频的播放策略

- `MainActivity.addWeWallpaperWindow()` 在远端屏上直接 `addView` 一个 `FrameLayout`，标题按内容类型设置；`applyWeWallpaperWidthMode` 处理宽度模式（全屏 / 左右留地图区域）。
- 充电时可由 `ChargeWallpaperHider.shouldBeHidden()` 隐藏壁纸。
- `VideoWallpaperService` 同时面向系统壁纸（中控/桌面）和远端屏浮窗，二者通过同一套 `WallpaperBridge` 配置同步。

### 8.4 `RemoteVideoActivity`

- 使用 `MediaPlayer` + `SurfaceView`，读取远端屏真实分辨率（`getRealMetrics`）并做缩放；
- 宽度模式常量：`WIDTH_FULL = 0`、`WIDTH_TO_MAP_LEFT = 1`、`WIDTH_TO_MAP_RIGHT = 2`；
- 底部放大：`BOTTOM_BIG_SCALE = 1.13f`；
- 自动上下平移：`PAN_PERIOD_MS = 16000`、`SCROLL_PASS_MS = 16000`；
- 支持静音、播放列表、`CarAudioFocus` 音频焦点 duck、`SurfaceView` 尺寸变化处理；
- 通过 Intent extras 接收：`videoPaths`、`muted`、`autoPan`、`bottomBig`、`videoWidthMode`、`videoY`。

### 8.5 其他远端 Activity

| Activity | 要点 |
|---|---|
| `RemoteImageActivity` | ImageView 显示 + 16,000 ms 周期平移；按远端屏真实分辨率布局 |
| `RemoteCameraActivity` | 多路摄像头 `SurfaceView` 预览；单路最大宽度 1280、最小 320，重试 1 次，打开间隔 250ms；带标签 |
| `RemoteStockActivity` | 股票卡片 + 分时/K 线图；周期：分时、5 分、15 分、60 分、日 K、周 K、月 K；K 线最多 120 根；腾讯行情接口 |
| `RemoteWarmUpActivity` | 透明暖机，`onResume` 回调，`STOP_REMOTE` 广播结束 |

---

## 9. 车辆信号、场景联动与音频

### 9.1 `VehicleInfoReader`：纯反射读原厂 Manager

不直接依赖 `ohos.permission.vehicle.*` 编译期 API，而是反射 `com.huawei.hosauto.vehiclecontrol.*` 与 `com.huawei.hosauto.advancedmanager.*`，对每个 `Manager` 做方法名匹配调用。已确认涉及的 Manager：

| Manager | 读取方法（节选） |
|---|---|
| `TransmissionManager` | `getTransmissionGear` |
| `TiresManager` | `getTirePressure`、`getTireTemperature`、`getTpmsStatus`（四轮枚举 `ROW1_LEFT` / `ROW1_RIGHT` / `ROW2_LEFT` / `ROW2_RIGHT`） |
| `SpeedManager` | `getBodySpeed` |
| `BatteryManager` | `getStateOfEnergy`、`getRemainingMileage`、`getCltcRemainingRange`、`getWltcRemainingRange`、`getTotalRange`、`getTotalRemainingMileage`、`getChargingStatus`、`getDcChargingStatus`、`getChargingRealTimeVoltage/Current/Power`、`getChargingDcRemainTime`、`getChargingPortLidSwitch`、`getBatteryTemperature`、`getBatteryType`、`getMainLvBatteryVoltage`、`getPowerMode`、`getReadyIndicatorStatus`、`getHeating`、`getLowBatteryAlarm`、`getLowPowerReminder`、`getDischargingStatus` 等 |
| `FuelSystemManager` | `getFuelLevel`、`getFuelRemainingRange`、`getFuelCapFault`、`getFuelCapLockSwitch`、`getFuelFillerLidSwitch`、`getLowFuelLevelAlarm`、`getRangeExtenderRunningStatus`、`getRangeExtenderSpeed`、`getRangeExtenderHeatingSwitchStatus`、`getRangeExtenderFaultIndication`、`getMaxFuelConsumptionMode` 等 |
| `DrivingStatisticsManager` | `getTotalMileage`、`getCurrentTripElectricalDistance`、`getCurrentTripFuelDistance`、`getCurrentTripFuelConsumption`、`getCurrentTripPowerConsumption`、`getTripATimeLength`、`getTripBDistance` 等 |
| `SeatManager` | 座椅状态/高度/模式/通风/加热（`getCurrentHeight`、`getCurrentMode`、`getVentilating`、`getHeating` 等） |
| `LightManager` | 氛围灯状态/亮度/颜色/颜色模式、前雾灯、双闪、刹车灯、自动远光等 |
| `BrakeManager` | `getBrakePedalPosition`、`getEpbStatus` |
| `SteeringWheelManager` | `getRotationAngle` |
| `WheelManager` | `getWheelSpeed` |
| `SuspensionManager` | `getCurrentHeight`、`getCurrentMode` 等 |
| `DoorManager`（`advancedmanager`） | 中控锁/车门状态（`getCenterLockStatus`，配合 `SetCallback`） |
| 其他 | `VehicleExtensionManager`、`AmbienceMonitor`（座舱温度）等 |

特点：

- `HotSlot` 对档位、车速、座椅状态做 1 秒 TTL 缓存，减少跨进程调用；
- 有 `signal(manager, method)` / `signalError(manager, method)` 调试入口，可在界面逐个探测“本车机有没有这个接口 / 是否权限被拒 / 是否信号此刻无效”，很适合我们照着做 `SignalMap` 实车验证；
- `MileageData` 聚合总里程、本次行程电/油里程、总行程等。

### 9.2 `CarSoundEffectService`：日志 + API 混合轮询

`CarSoundEffectService` 每 250ms（快轮询）/1.5s（常规）/5s（空闲）轮询；读 logcat 的正则覆盖：

- 档位：`The gear changed, value is` / `TRANSMISSION_TRANSMISSION_GEAR]value`
- 充电枪：`BATTERY_AC_GUN_STATUS` / `BATTERY_DC_GUN_STATUS` / `AC GunStatus` / `DC GunStatus`
- 充电口盖：`ChargingPortLid` / `BATTERY_CHARGING_PORT_LID_SWITCH`
- 哨兵模式：`CVMSGuardCallback...level = 1`、`RemoteControlManager...sendAlarmEventMsg level = 2`、`SentryMode_app...openSentryModeDialog` / `SentryModeState eventLevel`
- 中控锁：`IsCenterLockOpen, Read Value:`
- 交流充电电流：`InputRealTimeACCurrent, Read Value:`
- 左右转向灯（`lastLeftTurnOnAt` / `lastRightTurnOnAt` / `TURN_PAIR_WINDOW_MS=1500`）

另有 14 条 API 诊断条件：

`HvacManager.getAcSwitchStatus`、`getFrontDefrosterStatus`、`getFragranceSwitch`；`WiperManager.getRunningStatus`；`LightManager.getFrontFogStatus`、`getHazardWarningLampStatus`、`getBrakeLampStatus`、`getHeadLampAutomaticMode`；`BatteryManager.getChargingStatus`、`getDcChargingStatus`、`getHeatingStatus`、`getDischargingStatus`；`AmbienceMonitor.getInsideAmbientTemperature`；`BatteryManager.getBatteryTemperature`。

判定常量：档位 `GEAR_P=1`、`GEAR_R=3`、`GEAR_D=4`；低速阈值 `LOW_SPEED_KMH=30`；冷却 `COOLDOWN_MS=250`；哨兵级别 2；充电枪 `GUN_CONNECT=1`。

### 9.3 `SmartSceneEngine` / `SmartSceneActions`

- 持久化：SharedPreferences `smart_scene`，键 `scene_master`、`scene_rules`；
- `SmartSceneEngine` 维护 `condNow`、`sceneAll`、`lastFire`、`holdActive`；
- 场景必须 **所有条件全满足**（`allSatisfied`）才触发；
- 有 `cooldownMs`（对一次性动作，至少 1,000ms）防抖；
- 动作分 `once` / `hold` 两种模式；`hold` 动作在条件失效时调用 `release` 收回；`releaseAll()` 在服务停止时清理；
- 支持的动作类型（`SmartScene` 常量 / `SmartSceneActions.runPerform`）：
  - `outside_talk`：车外喊话开始/停止
  - `media_outside`：媒体切到车外外放
  - `media_inside`：媒体切回座舱并播放
  - `media_pause` / `media_next`
  - `play_sound`：播放音效（来自核心载荷 / 试用 DEX）
  - `speak_text`：TTS 播报（`com.huawei.hiai`）
  - `lamp_switch` / `lamp_colour` / `lamp_brightness`：氛围灯控制
  - `seat_write`：座椅控制
  - `remote_card`：远端屏卡片显隐/发送 UI 指令
  - `open_app`：打开指定应用
- 条件目录由 `SfxApi.conditions()` 经 `SoundEffects.fillFrom()` 注入；因此具体条件 ID 取决于云端载荷版本，基础包只给出 `DIAG_CONDS` 等诊断集合。

### 9.4 音频路由与车外喊话

`CarAudioRouter` 反射：

- `com.huawei.hosauto.audio.audiozone.MultiZoneManager`
  - `getOutCarAudioZoneId()`
  - `getTargetAudioZoneByDisplayId(int)`
  - `getAudioZoneIdByPkg(String)`
- `com.huawei.hosauto.audio.audiopolicy.MultiZonePolicyManager`
  - `audioZoneSwitch(int fromZone, int toZone, String pkg, int uid)`

能力：

- `discoverZones()`：枚举“全车默认音区(0)”“车外喇叭”“各屏幕对应音区”“本包音区”；
- `getOwnZoneId()` / `getOutCarZoneId()`；
- `routeTo(zoneId)`：先尝试从当前音区切，失败再从默认音区切；
- `routePackageToZone(pkg, uid, zoneId)`：**可替其他应用切音区**，日志会打印 `替 <pkg>(uid <uid>) 切到音区...`。

`OutsideTalkManager`：

- 采集：`AudioRecord`，16,000 Hz、PCM 16-bit、单声道；优先选“底部麦克风”（`setPreferredDevice`）；
- 播放：`AudioTrack`，16,000 Hz、PCM 16-bit、单声道，`USAGE=1` / `CONTENT_TYPE=1`；
- 带 `HowlSuppressor`（啸叫抑制）与 `NoiseGate`（噪声门）；
- 先建立“车外音区”路由，再建立播放器；若音区切换失败可能回退到默认音区（日志会打印）。

`HighBeamWatcher` / `HighBeamTalkService`：

- `HighBeamWatcher` 反射 `LightManager` 的订阅接口，同时用 logcat 正则 `IsHighBeamOn` / `IS_HIGH_BEAM_ON` 兜底，2 秒轮询；
- `HighBeamTalkService` 开启后监控远光灯，远光变化时调用 `OutsideTalkManager` 开始/停止车外喊话；配置键 `highbeam_talk_enabled`，广播 `HIGHBEAM_TALK_START/STOP`。

### 9.5 手势与摄像头

- `FrontCameraFistWatcher`：Camera2 前视/车内摄像头，选择合适分辨率，持续取帧；
- `FistGestureDetector`：MediaPipe `GestureRecognizer`，模型 `assets/gesture_recognizer.task`，`RunningMode.LIVE_STREAM`，`numHands=2`，置信阈值 0.5（远距）/0.35（近距），目标手势 `Closed_Fist`；
- 24 帧滑动窗口 + 时间内判断，去抖；
- `FistMusicTriggerService` 前台服务类型 `camera + mediaPlayback`（0x42），根据手势触发播放/暂停/下一首等动作（具体映射来自音效/场景配置）；
- `SoundEffects` 中定义手势条件 ID：`gesture_inside_fist`、`gesture_inside_palm`、`gesture_inside_point`、`gesture_outside_fist`、`gesture_outside_palm`、`gesture_outside_point`。

---

## 10. 授权、云控与动态载荷

### 10.1 `LicenseGate`

| 项 | 值 |
|---|---|
| 校验接口 | `https://wp.vertidrama.com/license/check` |
| 购买页 | `https://wp.vertidrama.com/buy` |
| 查询参数 | `vin`、`serial`（可选）、`fp`、`sig` |
| 超时 | 8,000 ms |
| 返回字段 | `ok`、`serial`、`token`、`code`、`error` |
| 硬拒绝码 | `not_found`、`revoked`、`vin_mismatch`、`fp_mismatch` |
| 本地文件 | `files/.rvp_lic`（加密 blob）+ `license` SharedPreferences |
| 本地加密 | AES-GCM，key = `SHA-256("rvp-license-v1|" + android_id)` 取前 16 字节；随机 12 字节 IV 前置 |
| 激活前检查 | `IntegrityCheck.isTrusted()`、`VirtualDevice.isVirtual()`、VIN 非空 |

`LicenseGate.activateAsync()`：先检查签名和虚拟设备，再要求 `vin` 非空；序列号至少 8 位；`check()` 返回 `ok` 后保存 `serial/vin/token/at`。`restoreByVinAsync()` 会在换机/重装后用 VIN 找回授权。

### 10.2 `DeviceFingerprint` 与 `librvpsec.so`

```
fp = SHA-256("rvp-fp-v1|" + android_id + "|" + Build.getSerial() + "|" +
             Build.BOARD + "|" + Build.BRAND + "|" + Build.DEVICE + "|" +
             Build.HARDWARE + "|" + Build.MANUFACTURER + "|" + Build.MODEL + "|" +
             Build.PRODUCT)
sig = libnative("rvpsec").nativeSign(fp)
```

`nativeSign` 在 `librvpsec.so` 内，Java 层读不到密钥；`sig` 随 `/license/check` 和 `/core/manifest` 一起发给服务器。设备指纹与签名绑定 VIN/设备，换机或改机型都会导致 `fp_mismatch`/`sig` 校验失败。

### 10.3 `PayloadStore` 与 `CoreLoader`

| 项 | 值 |
|---|---|
| 清单接口 | `https://wp.vertidrama.com/core/manifest?vin=&serial=&fp=&sig=` |
| 返回字段 | `ok`、`version`、`key`（Base64 32 字节）、`sha256`、`url` |
| 载荷路径 | `files/core/core.enc` |
| 检查间隔 | 21,600,000 ms（6 小时） |
| 下载校验 | 下载后比对 `sha256`，失败保留旧版本 |
| 写入方式 | `.tmp` + `fsync` + `rename` |
| 加载 | `CoreLoader.loadBytes()`：AES/GCM/NoPadding，前 12 字节 IV，key 来自 `PayloadStore.key()`；`InMemoryDexClassLoader` 加载 `com.example.remotevideoplayer.core.CoreImpl` |
| API 版本 | 必须 `coreApi.apiVersion() == 6`，否则拒绝加载 |

`CoreApi` 接口覆盖：`LyricsApi`、`LyricsCtlApi`、`MvApi`、`TvChannelsApi`、`PetCatalog`、`DvrApi`、`SfxApi`、`MediaCardPlayer`、`WebAudioFeed`、`SfxZoneRouter`、`LyricsSettingsApi` 等。没有载荷时：

- `CoreLoader.core()` 返回 null，状态为“无载荷（基础模式）”；
- 歌词/媒体卡/MV/TV/宠物等显示空或 NOOP；
- `trialSfx()` 仍可从 `assets/sfx_trial.dex` 加载试用音效。

`CoreLoader.devDexCandidates()` 在正式包返回空数组（开发 dex 加载被禁用）。`PayloadStore` 和 `CoreLoader` 都要求 `IntegrityCheck.isTrusted()`，因此改签名重打包会同时失去授权和核心载荷。

### 10.4 更新与安装上报

- `UpdateChecker.LATEST_URL = https://rvp-update.vertidrama.com/latest.json`，UA `RVP-Update/1.0`，支持 Range 断点续传下载；下载完成经 `UpdateInstallReceiver` 安装。
- `InstallSourceReport`：POST `https://wp.vertidrama.com/track/install`，JSON 上报安装来源。
- `MainActivity` 还有：
  - 样式服务器默认 `https://style.vertidrama.com`
  - WE 服务器默认 `https://wp.vertidrama.com`
  - `/my?vin=<vin>`：查询本车资源/项目
  - `/disable?vin=<vin>&id=<id>&reason=<reason>`：上报禁用资源
  - `/f?p=<path>`：下载场景/壁纸资源文件

---

## 11. 卡片、宠物、媒体与数据源

### 11.1 功能卡片

- **时钟/状态/仪表**：主界面/远端屏浮窗；
- **胎压/续航/里程**：`TireCard`、`MileageCard`、`tireNarrowWm`/`mileageNarrowWm`；
- **媒体卡/MV/TV**：由动态核心载荷 + `MediaCardPlayer` 实现；TV 频道来自 `TvChannelsApi`；
- **股票卡**：腾讯行情实时价格与 K 线；
- **新闻卡**：CCTV 新闻联播；
- **美食卡**：高德 POI + IP 定位；
- **星座卡**：`xzw.com`；
- **宠物**：`codexpet.xyz` 社区宠物；
- **Web 卡片**：可配置 URL / 本地 HTML；
- **歌词**：`MusicNotificationService`（通知监听拿 MediaSession）+ 动态核心载荷 `LyricsApi`；
- **摄像头**：前视/车内多路预览。

### 11.2 宠物模块

- `Pet` / `PetCatalog` 接口在基础包，具体实现可在动态载荷；
- `PetWebsiteActivity` 载入 `https://codexpet.xyz/zh/pets/`，注入 JS 隐藏站点头部/更新按钮/操作按钮，并把卡片点击改成直接跳 `https://codexpet.xyz/api/pets/<id>/download#<name>`；
- 下载的宠物落到 `files/pets`，支持 `spritesheet.webp`、`spritesheet` 等帧图；
- 素材包里自带 16 个宠物 spritesheet（`purple-crystal-xianji`、`princess-elephant`、`sunny-saur`、`lulu-capybara-2`、`samara-morgan`、`bellylaugh`、`doubao-4`、`xiaota3d` 等）。

### 11.3 音效与下载站

- 内置 `assets/sounds/*.wav` 26 个（中文提示音、转向/锁车/搞笑语音等）；
- `SoundDownloadActivity` 打开 `https://suocheyinxiao.cn/?lang=zh` 下载更多音效；
- `SoundEffects` 管理音效开关、循环、区域（inside/outside）、阈值、手势映射；
- 试用 DEX `sfx_trial.dex` 6 个类，基础包可通过它播基础音效；完整条件/动作来自云端 `SfxApi`。

### 11.4 手势音乐

- `FistMusicTriggerService` + `FrontCameraFistWatcher` + `FistGestureDetector`；
- 摄像头取帧 → MediaPipe 手势识别 → 24 帧稳定判定 → 触发音乐/场景；
- 可区分车内/车外手势条件（`gesture_inside_*` / `gesture_outside_*`），具体动作由场景配置。

---

## 12. 网络拓扑与硬编码端点（全量）

| 地址 | 用途 | 出处 |
|---|---|---|
| `127.0.0.1:5555` | 内置 adb / HDB 静默安装 / 自更新 | `AdbShell`、`SilentApkInstaller`、`AdbRescueActivity` |
| `192.168.69.6:13400` | 权限激活二进制协议 / 读 VIN | `AvatrPermissionEnabler` |
| `192.168.69.6`、`192.168.69.21` | 车机/车端地址探测（ping/配置） | `MainActivity` |
| `https://wp.vertidrama.com` | 授权 `/license/check`、购买 `/buy`、载荷 `/core/manifest`、安装上报 `/track/install`、资源 `/my` `/disable` `/f?p=` | `LicenseGate`、`PayloadStore`、`InstallSourceReport`、`MainActivity` |
| `https://style.vertidrama.com` | 样式/主题服务器 | `MainActivity.DEFAULT_STYLE_SERVER_CLOUD` |
| `https://rvp-update.vertidrama.com/latest.json` | 应用更新检查 | `UpdateChecker` |
| `https://codexpet.xyz` | 宠物站与下载 | `PetWebsiteActivity` |
| `https://suocheyinxiao.cn` | 音效下载站 | `SoundDownloadActivity` |
| `https://restapi.amap.com/v3/geocode/regeo`、`/v3/place/text` | 高德逆地理/POI（key 运行时由 `SecretKeyBox` 解密） | `AmapFoodClient` / `CarCityLocator` |
| `http://ip-api.com/json/?lang=zh-CN`、`https://whois.pconline.com.cn/ipJson.jsp?json=true` | IP 定位兜底 | `IpCityClient` |
| `https://qt.gtimg.cn/q=`、`https://web.ifzq.gtimg.cn/appstock/app/fqkline/get`、`.../minute/query`、`.../kline/mkline` | 腾讯股票实时/分时/K 线 | `StockQuoteClient` |
| `https://vdn.apps.cntv.cn/api/getHttpVideoInfo.do?pid=`、`http://tv.cctv.com/lm/xwlb/index.shtml` | 央视新闻联播视频/栏目 | `HotNewsClient` / TV 相关 |
| `https://www.xzw.com/fortune/%s/` | 星座运势 | `HoroscopeClient` |
| `http://<本机局域网 IP>:8080` | 手机上传视频到车机（`Download/RemoteVideo`） | `UploadService` / `UploadServer` / `UploadNet` |

`SecretKeyBox`：

```text
AES/CBC/PKCS5Padding
key = "Rvp!2026Amap#Key"
iv  = "RemotePlayer#IV1"
ENC_AMAP = "6cTjBi1agR93rnnh6IPVLbR0cWE9bcWrR4+kOOgkmtqz4DA+vBcr9sTBWejOVXug"
```

`amapKey()` 运行时解密后填入高德接口 URL。这是静态硬编码密钥，反编译即可还原；如果复用其代码，应换成自己的 key 并改为服务端下发/动态签名。

---

## 13. 关键文件与持久化位置

| 路径 / 键 | 说明 |
|---|---|
| `SharedPreferences: RemoteVideoPlayerPrefs` | 壁纸路径/开关、`console_crop_center_day/night`、`debug_adb_rescue_unlocked`、高灯喊话开关等 |
| `SharedPreferences: license` | `blob`（AES-GCM 加密授权） |
| `files/.rvp_lic` | 加密的 license blob 文件 |
| `SharedPreferences: core_payload` | `version`、`key`（Base64 32 字节）、`sha256`、`checked_at`、`app_vc` |
| `files/core/core.enc` | 加密动态核心载荷（AES-GCM，12B IV） |
| `SharedPreferences: smart_scene` | `scene_master`、`scene_rules` |
| `files/third_party_unlock.flag` | 第三方 APK 安装许可标记（`third-party-apk-unlock\n<ts>\n`） |
| `Download/RemoteVideo/` | 手机上传视频的落地目录 |
| `files/pets/` | 本地/上传宠物资源 |
| `files/scene_dbg.log` | 场景调试日志（`KeepAliveProvider.dumpSceneLog` 可读） |
| `AutoRunService` 调试日志 | `KeepAliveProvider.dumpLog` 可读 |

---

## 14. 安全与风险清单

1. **`displayPolicy` 只关不开**：`disableClusterDisplayPolicy()` 发出后没有恢复调用，异常退出/强停可能让系统停留在 disable 状态；binder code `1598311760` 与系统版本强耦合，OTA 后可能失效或反噬。必须在实车确认恢复路径，不能直接当正式上屏方案。
2. **导出 Provider 无权限保护**：`KeepAliveProvider` 的 `dumpLog`、`dumpSceneLog`、`getLicense`、`getUnlock`、`startProc` 任何应用都可 `content call`；可读取调试日志、授权状态和第三方解锁标记，并可冷启动主进程。`startProc` 的 `reason` 会写入日志。
3. **ADB / HDB 提权链**：`libadb.so` + 明文 `HDB_KEY` + 内嵌 DEX + `com.huawei.appinstaller.car`，一旦本机 adbd 5555 打开，应用即可静默装 APK；这既是它的“自救/自更新”能力，也是明显的攻击面。密钥与 DEX 均明文可提取。
4. **动态代码执行**：`core.enc` 从云端下载、解密后 `InMemoryDexClassLoader` 直接执行，运行在拥有 `WRITE_SECURE_SETTINGS` / `READ_LOGS` / 车辆权限的进程里；虽然 `IntegrityCheck` 绑定签名、载荷有 SHA-256，但服务端或密钥一旦失守影响极大。
5. **明文密钥**：`SecretKeyBox` 的 AES key/IV 硬编码；高德 key 可还原；`HDB_KEY` 明文；`http://` 的 IP 定位、行情、央视、局域网 8080 没有 TLS。
6. **权限过大**：53 个权限覆盖系统设置、日志、安装、存储、摄像头、麦克风、定位、24 条车辆权限、2 条多屏电源权限。普通用户安装时应视为“高权限系统工具”，不是普通播放器。
7. **导出组件**：`MainActivity`、`MusicNotificationService`、`VideoWallpaperService`、`BootReceiver`、`KeepAliveProvider` 均 exported；虽然有系统绑定权限的组件（wallpaper/notification）问题不大，但 `KeepAliveProvider` 和 `BootReceiver` 缺少应用级保护。
8. **保活策略激进**：`BootReceiver` priority 1000 + directBootAware、`AutoRunService` 10 秒巡检、`AutoRunJobService` 持久化周期任务、`KeepAliveProvider` 冷启动、`WakeWatchdogReceiver` 重排 Job；会带来常驻耗电与系统稳定性风险。
9. **第三方素材版权**：`assets/sounds` 内有中文语音包（“支付宝到账”等）、宠物 spritesheet、预设壁纸，来源和授权不明；只适合本地研究，不建议直接再分发。
10. **签名锁死**：只能由原 release 证书签名才能通过 `IntegrityCheck` 激活/拉载荷；换签名重打包后只能运行基础模式（如果改掉校验则属于二次修改）。

---

## 15. 对阿维塔 06 项目的复用清单

### P0（优先验证 / 高价值）

1. **`displayPolicy` 互补方案**
   - 弦光是 `dumpsys hwIviManager displayPolicy disable → 900ms → enable`；本应用是反射 `MultiDisplayManager` 单例 + `IBinder.transact(1598311760)` 发 `displayPolicy disable`。
   - 建议实车先验证：`MultiDisplayManager` 单例字段/`get()` 方法是否存在；binder code 是否与当前固件一致；disable 后是否真的能加窗；**恢复是否必须发 `enable`、如何判断恢复成功**。
   - 我们现有 `am display move-stack` 是更稳的兜底；如果做 App 内自启动，建议采用“临时 disable → 加窗/启动 → finally enable + 超时看门狗 + 开机校验”的组合，不复制它的“只关不开”。

2. **远端屏窗口上下文**
   - 直接复用 `createDisplayContext(display)` + `createWindowContext(type, null)`（API 30+）+ 正确的 `WindowManager.LayoutParams`；本应用把这些封装进 `librvpsec.so`，我们不一定需要 native，可在 Java/Kotlin 里实现同等逻辑。
   - 关键点与我们既有经验一致：**必须换远端屏的 WindowManager**；远端屏变化后重新取 context/WM 并重挂窗口（对应它的 `freshRemoteWm` / `overlayRepairScheduled`）。
   - `RemoteWarmUpActivity` 的“透明暖机等 onResume”可以借鉴，用来避免远端屏还没 ready 就加窗失败。

3. **车辆信号 Manager 清单**
   - 把 `VehicleInfoReader` 的 12 个 Manager / ~90 个 getter 逐个对照 `SignalMap`，优先补：
     - 续航：`getCltcRemainingRange`、`getWltcRemainingRange`、`getTotalRemainingMileage`
     - 充电：`getChargingStatus`、`getDcChargingStatus`、`getChargingRealTimeVoltage/Current/Power`、`getChargingDcRemainTime`、`getChargingPortLidSwitch`
     - 胎压：`getTirePressure`、`getTireTemperature`、`getTpmsStatus`
     - 车身：档位、车速、中控锁、EPB、制动踏板、方向盘转角、轮速
     - 灯光/空调：氛围灯、雾灯、双闪、刹车灯、自动远光、AC、前除霜、香氛
   - 用它的 `signal(manager, method)` / `signalError()` 调试思路做我们自己的 SignalMap 诊断页：直接显示“没有接口 / 权限被拒 / 信号此刻无效”，比读日志更快。

4. **HDB 静默安装 / ADB 自救**
   - `libadb.so` + `directinstallhdb5.dex` + `codex_hdb_key_20260816` 与我们/电脑端安装工具同源，说明这条链路在阿维塔 06 上可用；
   - 若要给我们的 App 加“自更新/自安装”，可复用 `CLASSPATH=... app_process ... DirectInstallHdb5 <apk> <userId> com.huawei.appinstaller.car <key>`；
   - 但应把 `HDB_KEY` 放服务端/配置，不要打进公开仓库；同时避免长期监听 5555。

5. **权限激活协议**
   - `192.168.69.6:13400` 的 `activate → cmd80 → cmd103(安全验证) → cmd103(token) → cmd98(VIN) → cmd113(功能启用)` 是完整序列；
   - 可以直接用于我们项目实车验证：是否能打开 24 条 `ohos.permission.vehicle.*`、是否可免车辆 API 读 VIN；
   - 注意 IP/端口/命令字可能随车型/固件变化，需以实车为准，且不要在不了解 `cmd113` 后果时贸然执行。

### P1（可复用 / 中等价值）

6. **壁纸引擎绑定命令**
   - `WallpaperComponentSetter` 的 `settings put secure com.huawei.dte.openecology.theme.wallpaperengine '{"className":...,"packageName":...}'` + `service call wallpaper 2 ...` + `dumpsys wallpaper` 校验，可作为我们给中控/远端屏做动态壁纸的方案模板。
   - 前提：系统允许 shell 写该 secure 设置、`service call wallpaper` 事务号与参数与当前固件一致；需实车测试。

7. **多音区音频路由**
   - `CarAudioRouter` 的 `audioZoneSwitch(from,to,pkg,uid)` + `getOutCarAudioZoneId()` + `getTargetAudioZoneByDisplayId()` 比我们目前只按音频总线切更完整；
   - `OutsideTalkManager` 的 16k 单声道、底部麦克风选择、啸叫抑制、噪声门可直接借鉴；
   - `HighBeamWatcher`（API 订阅 + logcat 兜底）可用于远光灯联动、车外欢迎语等。

8. **日志正则键**
   - 档位、充电枪/口盖、哨兵模式、中控锁、交流电流、转向灯的 logcat 正则，可直接填到我们的 VHAL/logcat 探测表里，与我们的 `SignalMap` 状态规则（BUFFER/MISS/LIVE）对齐。

9. **保活与自启**
   - `BootReceiver` + `AutoRunService` + `AutoRunJobService` + `WakeWatchdogReceiver` + `KeepAliveProvider` 是一套完整（但激进）的保活组合；如果我们做远端屏常驻，可只取“开机广播 + 持久化 Job + 看门狗重排”，不建议照搬导出 Provider 和 10 秒轮询。

### P2（按需 / 谨慎）

10. **动态载荷架构**
    - `core.enc`（AES-GCM + Base64 key + SHA-256）+ `InMemoryDexClassLoader` + `apiVersion` 校验，可作为我们“宿主 APK + 功能包”的参考；
    - 但要补上更好的密钥管理、签名校验、防降级和分发权限控制。

11. **云授权 / VIN 绑定**
    - `LicenseGate` + `DeviceFingerprint.nativeSign` + `IntegrityCheck` 的模型比较完整；如果我们的工具要做付费/限制分发，可参考其“VIN + 设备指纹 + 签名 + 云端硬拒绝码”的设计，但要注意隐私合规与离线降级。

12. **卡片/内容形态**
    - 股票 K 线、CCTV 新闻、高德美食、星座、宠物、歌词、MV、TV、摄像头小窗等，可作为远端屏“内容形态库”参考；代码层面优先自己实现，不要直接复制未授权素材。

---

## 16. 类索引与命令速查

### 16.1 核心类速查

| 主题 | 关键类 |
|---|---|
| 入口/主界面 | `MainActivity`（32,434 行）、`RemoteWarmUpActivity` |
| 远端屏/窗口 | `RemoteScreen`、`librvpsec.so`、`MainActivity`（`disableClusterDisplayPolicy`、`freshRemoteWm`、`add*Window`） |
| 远端 Activity | `RemoteVideoActivity`、`RemoteImageActivity`、`RemoteStockActivity`、`RemoteCameraActivity` |
| 壁纸 | `VideoWallpaperService`、`WallpaperBridge`、`WallpaperComponentSetter`、`WeSceneLoader`、`SceneRenderer`、`libscenejni.so` |
| 内置 ADB / 安装 | `AdbShell`、`SilentApkInstaller`、`AdbRescueActivity`、`libadb.so` |
| 权限激活 | `AvatrPermissionEnabler` |
| 授权/云控 | `LicenseGate`、`DeviceFingerprint`、`IntegrityCheck`、`PayloadStore`、`CoreLoader`、`CoreApi`、`UpdateChecker`、`InstallSourceReport` |
| 动态载荷接口 | `LyricsApi`、`LyricsCtlApi`、`MvApi`、`TvChannelsApi`、`PetCatalog`、`DvrApi`、`SfxApi`、`MediaCardPlayer`、`WebAudioFeed` |
| 车辆信号 | `VehicleInfoReader`、`VehicleSeatController`、`VehicleLampController`、`HighBeamWatcher`、`DriverSeatWatcher`、`VehicleVin` |
| 场景/音效 | `SmartSceneEngine`、`SmartScene`、`SmartSceneActions`、`CarSoundEffectService`、`SoundEffects`、`SoundDownloadActivity` |
| 音频 | `CarAudioRouter`、`OutsideTalkManager`、`SystemMediaOutsideRouter`、`CarAudioFocus`、`HighBeamTalkService` |
| 手势 | `FistGestureDetector`、`FrontCameraFistWatcher`、`FistMusicTriggerService` |
| 宠物/内容 | `Pet`、`PetCatalog`、`PetWebsiteActivity`、`StockQuoteClient`、`HotNewsClient`、`HoroscopeClient`、`AmapFoodClient`、`IpCityClient` |
| 保活 | `BootReceiver`、`AutoRunService`、`AutoRunJobService`、`WakeWatchdogReceiver`、`KeepAliveProvider` |
| 上传 | `UploadService`、`UploadServer`、`UploadNet` |

### 16.2 ADB / logcat / dumpsys 速查

```bash
# 查应用与权限
adb shell dumpsys package com.example.remotevideoplayer | grep -E 'versionName|granted=true'

# 看远端屏尺寸/ID
adb shell dumpsys display | grep -E 'DisplayDeviceInfo|mDisplayId|real'

# 看壁纸组件
adb shell dumpsys wallpaper | grep mWallpaperComponent

# 读壁纸引擎设置
adb shell settings get secure com.huawei.dte.openecology.theme.wallpaperengine

# 看关键日志
adb logcat -s VehicleInfo SmartSceneEngine SmartSceneAct CarSoundFx CarAudioRouter \
  WallpaperComponentSetter VideoWallpaper RemoteVideoAct RemoteStockAct FistGesture HighBeamTalk

# 直接调用导出 Provider（无权限保护）
adb shell content call --uri content://com.example.remotevideoplayer.provider --method getLicense
adb shell content call --uri content://com.example.remotevideoplayer.provider --method getUnlock
adb shell content call --uri content://com.example.remotevideoplayer.provider --method dumpLog
adb shell content call --uri content://com.example.remotevideoplayer.provider --method startProc --arg test

# 用系统 am 往远端屏拉 Activity（需要先有可用的 displayPolicy 或 move-stack 方式）
adb shell am start --display <displayId> -n com.example.remotevideoplayer/.RemoteVideoActivity \
  --es videoPaths /sdcard/Download/RemoteVideo/demo.mp4

# 检查内置 adb 是否可用（APK 安装后）
adb shell run-as com.example.remotevideoplayer ls -l lib/arm64-v8a/libadb.so
```

> 最后一条 `run-as` 仅在 debuggable 或 shell 有权限时可用；更直接的方式是看应用日志 `AdbShell` / `RescueAdbConnect`。

### 16.3 关键日志 TAG

- `AdbShell`、`SilentInstall`、`RescueAdbConnect`
- `VehicleInfo`、`HighBeamWatch`、`FistCamera`、`FistGesture`
- `SmartScene`、`SmartSceneEngine`、`SmartSceneAct`、`CarSoundFx`
- `CarAudioRouter`、`OutsideTalk`、`HighBeamTalk`
- `WallpaperComponentSetter`、`VideoWallpaper`
- `LicenseGate`、`Integrity`、`DeviceFingerprint`、`PayloadStore`、`CoreLoader`
- `RemoteVideoAct`、`RemoteStockAct`、`RemoteImageAct`、`RemoteCameraAct`

---

## 17. 结论与边界

- 这个应用的最大价值不在 UI 卡片，而在**它把阿维塔 06 远端屏的“找屏 → 关策略 → 建远端屏 WindowManager/Context → 加浮窗 / 投 Activity → 系统壁纸引擎 → 内置 adb 静默安装 → 云授权动态载荷”整条链路跑通了**，相当于一份可直接对照的实车验证笔记。
- 最大的风险是 **`displayPolicy` 只 disable 无 enable**、**导出 Provider 无保护**、**明文 HDB 密钥 + 内嵌静默安装 DEX**、**云端动态代码**；这些只适合我们本地研究和兼容性验证，不应原样进入正式产品。
- 本报告基于静态分析，所有“实车是否生效 / 固件是否支持 / 服务器是否仍在线”都需在阿维塔 06 上复核；尤其是 `MultiDisplayManager` 的 binder 事务、`service call wallpaper` 的事务号、权限协议命令字、Manager 方法名，都可能随车机 OTA 变化。

---

### 附：交付物

| 文件 | 说明 |
|---|---|
| 本报告 | `remotevideoplayer_v2026.12.24_完整拆解_20261224.md` |
| 原始 APK | 用户上传的 `remotevideoplayer_v2026.12.24.apk`（113,408,591 B） |
| 已有报告 | 旧 `拆解报告.md`（外层 exe + 旧 DAD 统计） |
| 清单文本 | `AndroidManifest_readable.txt`（UTF-16，aapt2 解码） |
| 反编译源码 | 私有仓 `18045282605/avatr06-surge` → `third_party/remotevideoplayer/jadx-src/`（包内 166 个 Java + Manifest + 报告；仅内部研究，不公开再分发） |
| 公开资料库 | `18045282605/avatr06-hub` → `content/entries/*/remotevideoplayer-*.md` 与完整报告附件 |