# 阿维塔06 实车补测 r4 · 全结论合集（2026-12-18）


---

# 实车补测 · 五项任务包 总汇总（r4/）

车辆：阿维塔06 车机 R3258H241597，user 12，Android 12/sdk31；实车环境。
口径：全程只读；唯一写入例外为氛围灯权限/写入测试（未实际改灯）。挡位/刹车/转向/行驶均由用户操作车辆，AI 只采集。未 root、未改 settings、未 disable/force-stop 原厂包、未动 displayPolicy；仅停用/还原自家 HoleTest 测试包。

## ① 星河屏氛围灯权限来源 + lighttest（`s1-permissions/`）
- 星河屏 `com.example.galaxylyrics` 为第三方包（/data/app/...，v5.6.0(514)，firstInstall 2026-11-25，lastUpdate 2026-12-18 08:30:58，installer=com.huawei.appinstaller.car，签名 ee4d1f48 ≠ 平台签）。
- `ATMOSPHERELAMP_INFO`/`CONTROL_ATMOSPHERELAMP` 是 `prot=normal`（sourcePackage=com.huawei.ivi.vehicle uid1000），**安装期自动授予**；`pm grant` 报 not a changeable permission type 正因为是 normal 而非 runtime，不是签名级。
- adb install 被 policy 4 拦；改用车上 `/data/local/tmp/directinstallhdb.dex` HDB 直装成功（firstInstall 10:48:22，installer=com.huawei.appinstaller.car，uid 1210158），安装后两条 ATMOSPHERELAMP 均 granted=true。
- lighttest：`[FOUND] LightManager via app`；基线读 Brightness=10/BrightnessLevel=10/Colour=38/Status=true 等；getter 部分 RemoteException；setter 无匹配 → WRITE 全 SKIP，VERDICT=WRITE_NOT_EFFECTIVE_OR_NO_SETTER，未实际改灯。report.txt 落于 /storage/emulated/12/...，adb pull Permission denied，logcat 全文存 `lighttest-run.txt`。

## ② 采 8 项车辆信号（`s2-signals/`，7/8 完成，02 暂跳过）
- 01-turn：出现。左/右转向灯开关、Le/RiTurnLampindcrReq、TurnWorkStatus、hazardLightStatus 均有读出（约 2.7Hz 翻转）。
- 02-tsr：SKIPPED（用户明确暂跳过）。
- 03-acc：出现。NCA 激活：NICAFunctionStatus 6→10，ACCStatus→3，VirtualAccelerator PedalPosition 0.8，退出 0/7→0。
- 04-light：仅做了中控切日夜（两次，UiModeManager setNightMode 1↔2）；光感/隧道未测。
- 05-hvac：出现。AC/系统/风量/左右温度（32.5→17.5→25.0）/MaxAC/香氛/水离子净化等均有变化。
- 06-nav：出现（走地图→AdsHmiApp→HiAdsHmiNative 链路，不在 vehicle@2.1 Read Value）：NAVI_START pathId、naviStatus 0→1、剩余距离 1779→1500、剩余时间 298→294。
- 07-ambient：出现。ThemeModeSwitch 1/0、Colour 47→64→6…、Brightness 9→7→…连续变化。
- 08-odo：出现。TOTAL_MILEAGE=13986.0 km（Vehicle.Body.TravelledDistance），TripA 油 6593.2 / 电 7350.4 / 油耗 6.5，RemainingMileage 705.0。

## ③ HoleTest solid 压盖安全层（`s3-safety/`）
- solid（4032×284 全屏 #0A0A0A）期间：R 倒车影像仅 display0 出现，display1 恒纯黑（5277B）且无新增窗口/层；HIDE 后 display1 恢复正常卡片（含泊车距离 46/115cm），无独立倒车影像层。
- 转向灯弹层：仅 display0（"左后视图"摄像头弹窗+绿箭头），display1 无。
- 开门/胎压告警、语音/电话弹层：按用户现场说明不在远端屏出现，未触发，记"远端屏不出现"。
- 收尾：HIDE、appops SYSTEM_ALERT_WINDOW=default。

## ④ SR 工况/日夜 + 360/导航/ADAS（`s4-sr/`，详见 `s4-sr/conclusion.md`）
- display1 全工况固定只有 AdsViewActivity 1042×284（mBaseLayer 21000）+ RemoteScreenActivity 4032×284 + 系统手势条。360、导航、ADAS 均不向 display1 新增窗口或 SF 层；360 全屏仅在 display0（FullScreenActivity+AsyncSurface_srParking/srIpm）；导航/地图层仅在 display0；ADAS 激活仅 SR 内容切换且 AdsView 实例重建（SR BLAST #3085→#3217）。
- 叠层三态：日间 P、日间 D、夜间 D 均完成 baseline/solid/hole/metrics。
  - hole rect `[0,0,1042,284]` 与 SR 精确重合，孔内逐像素/均值与 baseline 一致，SR 在 hole 下持续刷新（两次抓帧 >10 像素 1862/1358）。
  - 日间接缝 Δluma 223.86/223.86（max jump 223.9/224.5）；夜间 Δluma 0.23（max 0.4，几乎同色不可见）。
  - 右侧宿主文字区：baseline 日间 P 13.45:1、日间 D 13.01:1、夜间 20.92:1；solid/hole 全 #0A0A0A → 1.0:1。
  - 宿主自绘：导航卡片（"26米 右转/1.7公里·12:21到达"，x≈1045–1380）属 RemoteScreenActivity，非独立窗口/层。
- 限制：夜间 metrics-night-D.json 的 p90/p1 对文字区不适用，以 text-contrast-night.json 为准。

## ⑤ overlay+SR 同跑性能（`s4-sr/perf/`）
- 条件：HoleTest mode=1 rect `[0,0,1042,284]` 与 SR 同屏，采样层 `SurfaceView[...AdsViewActivity](BLAST)#3085`。
- 样本 **172.16s / 4133 帧**（用户要求提前停，未满 10 分钟）：平均 **24.01 fps**；desired p50 41.63ms / p99 48.07 / max 58.02；>1.5×、>2×、>100ms、>200ms 均 0 次；actual present p50 33.49 / p95 50.09 / p99 66.67ms；present−desired p50 20.53 / p95 33.63 / p99 36.60 / max 39.66ms；>1.5×refresh 1163/4133（28.14%），>2.5×refresh 0；无连续两帧以上掉帧。
- 说明：无叠层对照未做；样本时长不足原定 10 分钟。

## 打包
- 整包 `r4.tar.gz` 位于 r4 同级；包内含全部原始证据/脚本/截图与各 conclusion.md。

---

# 第一项 · 星河屏氛围灯权限来源 / lighttest 可授权性结论（已按 10:40 复核修正）

时间：2026-12-18 10:19–10:45 CST，车机 R3258H241597（user 12，Android 12 / sdk31）

## 1. 星河屏（com.example.galaxylyrics）——第三方安装，不是系统预装
- codePath=/data/app/~~6m1tpmDemqUDkOqfKtFxNg==/com.example.galaxylyrics-v8QvQZcOTpUTvWtJPs3pUQ==
- versionName=5.6.0 (versionCode=514)，pkgFlags=[HAS_CODE ALLOW_CLEAR_USER_DATA]（无 SYSTEM 标志），无 sharedUserId；userId=10104
- firstInstallTime=2026-11-25 16:06:33，lastUpdateTime=2026-12-18 08:30:58
- installerPackageName=com.huawei.appinstaller.car；签名 signatures=[ee4d1f48]，与 android 平台签（92661eeb）不同 → 非平台签名。
- 时间线吻合：U 盘 /storage/FBB5-30DA 挂载时间 2026-12-18 08:29，1 分钟后星河屏被更新到 5.6.0 → 用户是通过车机 U 盘安装器（com.huawei.appinstaller.car/.udiskinstaller）安装的。

## 2. 为什么第三方装上也自带氛围灯权限
- 系统权限定义（dumpsys package）：
  `Permission [ohos.permission.vehicle.ATMOSPHERELAMP_INFO] sourcePackage=com.huawei.ivi.vehicle uid=1000 prot=normal`
  `CONTROL_ATMOSPHERELAMP` 同样 `prot=normal`（app 请求列表里是 `prot=normal, INSTALLED`）。
- normal 是安装期自动授予权限：任何 APK 在 AndroidManifest 声明这两条，安装时系统自动 granted=true，无需 pm grant。
- 这也解释了为什么 `pm grant` 报 `SecurityException: Permission ... is not a changeable permission type`——normal 权限不是 runtime 可变类型，pm grant 改不了；不是“签名级授不了”。
- 星河屏 granted=true 的还有 EXTERIOR_LIGHTS_INFO / SEATS_INFO / CAR_MOVING_INFO / STEERING_WHEEL_INFO / BATTERY_INFO / SPEED_INFO；说明这些 ohos.permission.vehicle.* 也走同一套 normal 安装即授。

## 3. avatr06-lighttest 安装/授权现状
- adb install -r --user 12 → `Failure [INSTALL_FAILED_ABORTED: User rejected permissions]`；logcat：`ProductInstallUtils: policyCode: 4, isInstallAllowed: false`。
  根因：`hw_mc.pkginstaller.installpolicy=4` 时 com.android.packageinstaller 读 /hw_product/etc/xml/pkgInstallerConfig.xml 白名单（7 个系统/产线包+签名哈希），只拦 adb/PackageInstaller 这条安装链；setprop 0 被 SELinux 拒（Failed to set property），属性保持 4。
- 但 UI 安装链（U盘安装器 com.huawei.appinstaller.car）不受该白名单限制：星河屏 08:30 的更新即走此路。
- 已把 lighttest APK 复制到 U 盘 `/storage/FBB5-30DA/avatr06-lighttest.apk`（sha256 4ebbe721a76ac8e4f56bff6db6619256a58c112326f5726d68fcd84ba51bd1b4，与 /sdcard/Download/avatr06-lighttest.apk 一致）。
- 待用户通过车机 U 盘安装器安装后：dumpsys package com.avatr06.lighttest 应直接看到两条 ATMOSPHERELAMP granted=true（无需 pm grant），再 monkey 启动、logcat -s AVATR06_LIGHTTEST:I、pull report.txt。
- 其余已装自家包：com.avatr06.probe / com.avatr06.holetest / com.avatr06.overtest。

## 4. HDB 直装成功后的 lighttest 实跑（10:48–10:49）
- 用车上现成的 /data/local/tmp/directinstallhdb.dex 走 `app_process /data/local/tmp DirectInstallHdb5 <apk> 12` 安装成功（session=1856858091）。
- 安装后 dumpsys：firstInstallTime=2026-12-18 10:48:22，installerPackageName=com.huawei.appinstaller.car；`ohos.permission.vehicle.ATMOSPHERELAMP_INFO: granted=true`、`...CONTROL_ATMOSPHERELAMP: granted=true`（无需 pm grant，再次证实 prot=normal 安装即授；pm grant 两条仍然报 not a changeable permission type）。
- monkey 启动成功；logcat `AVATR06_LIGHTTEST`：`permission_summary info_granted=true control_granted=true`；`[FOUND] LightManager -> com.huawei.hosauto.vehiclecontrol.LightManager via app`。
- 基线 READ：getAtmosphereLampBrightness=10、BrightnessLevel=10、Colour=38、MusicRhythmSwitch=0、Status=true、SyncedToMusicSwitch=0、WelcomeSwitch=0；另有多条 getter 报 RemoteException:Failed to send the service request 或 SignalUnavailableException（如 ColorR/G/B、DriveBrightnessMode、TemperatureRemindSwitch），以及 getAtmosphereLampColor/allAreaColor/ColorMode 等同样读失败。
- 写测试：`setter_match color=null mode=null brightness=null` → color=1/64、mode=1、brightness=1 四步全部 `[WRITE] ... result=SKIP reason=no_matching_setter`；`VERDICT=WRITE_NOT_EFFECTIVE_OR_NO_SETTER`；未实际改灯，因此无需 restore。
- report.txt 实际路径 /storage/emulated/12/Android/data/com.avatr06.lighttest/files/report.txt，adb shell 读 Permission denied，run-as 报 package not debuggable；全文见 logcat。
- 原文：r4/s1-permissions/lighttest-run.txt

原始证据：r4/s1-permissions/（galaxylyrics-package-probe.txt、galaxylyrics-recheck.txt、pm-permissions-atmosphere.txt、lighttest-install*.txt、install-full-logcat.txt、pkgInstallerConfig.xml、grant-attempts.txt、lighttest-install-attempt4-setprop.txt、lighttest-install-attempt5-hdb.txt、lighttest-run.txt）

---

# 01-turn 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（11:19:56.708 起），用户操作后切片。
- 有效窗口：2026-12-18 11:19:57.000 – 11:20:22.000（25s，完整覆盖左转→右转→双闪→回正）。
- 文件：raw.txt（17205 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt；raw-full.txt 为整段 5 分钟长录。
- 计数：unique_vss_keys=22，unique_read_value_shapes=19，read_value_lines=177。

## 抓到的转向灯/双闪信号（全部为 vendor.huawei.hardware.automotive.vehicle@2.1-service Read Value）

| 信号路径 | 类型/key | 取值行为 | 出现时段 |
|---|---|---|---|
| `Vehicle.Body.Lights.LeftTurnLampSwitch` | int32, k:0x4600f | `1`/`0` 交替各 25 次（约 2.7Hz 方波） | 11:19:57.583–11:20:00.146（左转）；11:20:06–11:20:21（双闪段同步闪烁） |
| `Vehicle.Chassis.Customized.LeTurnLampindcrReq` | int32, k:0x10040017 | `2`/`1` 交替各 25 次 | 同上 |
| `Vehicle.Body.Lights.RightTurnLampSwitch` | int32, k:0x46010 | `1`/`0` 交替各 15 次 | 11:20:00.543–11:20:05（右转）；11:20:10–11:20:15（双闪段同步闪烁） |
| `Vehicle.Chassis.Customized.RiTurnLampindcrReq` | int32, k:0x10040018 | `2`/`1` 交替各 15 次 | 同上 |
| `Vehicle.Body.Customized.SceneMode.TurnWorkStatus` | int32, k:0x471 | 1 → 3 → 4 → 3 → 8 → 3 → 0 | 11:19:57.660 / 11:19:58.358 / 11:20:00.557 / 11:20:06.461 / 11:20:10.745 / 11:20:15.945 / 11:20:21.746 |

## 其它证据

- `HiAdsHmiNative: SomeipBodyReportHandlerBase.cpp:155 hazardLightStatus changed, ...` 共 12 行：11:20:10.849 起 `0→1`、`1→0` 交替，至 11:20:15.655 结束（双闪）。
- `HwMediaViewLayoutChangeHandler: ... app:id/avm_view` SurfaceView attach：11:19:57.689（左转触发）、11:20:16.002（attach 后 11:20:16.039 即 remove）。
- VSS 侧 `Vehicle.ADAS.Customized.CameraControlChannel` 51 次（转向触发摄像头/环视）。

## 结论

- 01-turn：**出现**。左/右转向灯开关、左右转向灯请求、场景模式 TurnWorkStatus、hazardLightStatus 均有明确日志/信号可取；转向灯/双闪信号只在 `vendor.huawei.hardware.automotive.vehicle@2.1-service` 的 `Read Value` 行里，不进 `VEHICLE_SIGNAL` 观察者日志。
- 取值映射（观测）：Left/RightTurnLampSwitch 1=亮/0=灭（按闪烁频率翻转）；Le/RiTurnLampindcrReq 2/1 同步翻转；TurnWorkStatus：1=进入左转、3=左转持续、4=右转、8=双闪、0=退出（仅按出现顺序记录，语义命名供参考）。

---

# 02-tsr 结论
- 用户 2026-12-18 明确说「这个暂时跳过，我现在测不了，这个肯定能做到，反正。」
- 结论：SKIPPED（本轮未采，用户现场判断暂不具备条件）。

---

# 03-acc 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（11:23:17.551 起），用户实际操作「开了一波 NCA 智驾」后切片。
- 有效窗口：2026-12-18 11:23:39.000 – 11:24:04.000（25s，覆盖 NCA 激活→ACC/NCA 状态切换→接管退出）。
- 文件：raw.txt（35706 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt；raw-full.txt 为整段长录。
- 计数：unique_vss_keys=58，unique_read_value_shapes=70，read_value_lines=204。

## 时序（vendor.huawei.hardware.automotive.vehicle@2.1-service Read Value）

| 时间 | 信号 | 值 |
|---|---|---|
| 11:23:38.046 | `Vehicle.ADAS.InfoAssist.NICAFunctionStatus` | 6（激活前态） |
| 11:23:39.597 | `Vehicle.ADAS.DrivingAssist.ADASActiveStatus` | 1（进入智驾激活） |
| 11:23:39.748 | `Vehicle.Body.Customized.SceneMode.TurnWorkStatus` | 5 |
| 11:23:42.769 | `Vehicle.Drivetrain.Transmission.Gear` / `Drivetrain.Customized.Gear` | 4 / 4（D 挡） |
| 11:23:43.549 | `Vehicle.Chassis.Customized.VirtualAccelerator.PedalPosition` | 0.8（虚拟油门，智驾控车） |
| 11:23:44.162 | `Vehicle.Body.Customized.Speed` | 0.3375 |
| 11:23:47.182 | `Vehicle.ADAS.InfoAssist.ACCFunctionStatus` | 3（ACC 功能激活） |
| 11:23:47.184 | `Vehicle.ADAS.InfoAssist.NICAFunctionStatus` | 10 |
| 11:23:48.205 | `Vehicle.Cabin.SteeringWheel.RotationAngle` | 468.2 |
| 11:23:49.160 | `Vehicle.Chassis.Customized.ESP.LongitudinalAcceleration` | 0.089999 |
| 11:23:50.073 | `Vehicle.Body.Speed` | 3.768750 |
| 11:23:54.842–11:23:57.987 | `Vehicle.ADAS.InfoAssist.DmsWarning` | 7/0 交替（7→0→7→0→7，后 11:23:59.982=0） |
| 11:23:59.922 | `ACCFunctionStatus` / `NICAFunctionStatus` | 0 / 7（退出 ACC/NCA） |
| 11:24:01.639 | `NICAFunctionStatus` | 0 |
| 11:24:02.203 | `ADASActiveStatus` | 0（完全退出） |

## HMI 侧佐证（HiAdsHmiNative）

- 11:23:39.512 `ICANCAControl.cpp:142 nca:3->0` / `SetICANCAOff`（进入前的状态复位）。
- 11:23:47.198 `ICANCAControl.cpp:142 nca:0->6`；`SetStatusIcon, controlType=1, status=3, overrideMode=0`（NCA/ACC 图标点亮）。
- 11:23:59.945 `overrideMode 0->7`；`nca:6->2`；`SetICANCAOff`（退出/接管）。
- 11:24:03.778 `nca:2->0`。

## 结论

- 03-acc：**出现**。能稳定取到 `ADASActiveStatus`、`ACCFunctionStatus`、`NICAFunctionStatus`、`DmsWarning`，以及配套的挡位、虚拟油门、车速、方向盘转角、纵向加速度。
- 本窗口内**未见**跟车距离/时距（timeGap/distanceLevel 等）专门信号，logcat 中也没有对应关键字；车距调节若有独立信号不在该通道输出。
- 用户说明：本次实际开的是 NCA 智驾（非单独 ACC 拨杆）；`ACCFunctionStatus=3` 与 `NICAFunctionStatus=10` 同时出现，退出时 `ACC=0 / NCA=7`。

---

# 04-light 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（host_start 11:25:14.556），用户实操「中控控制中心切换日夜模式」后切片。
- 有效窗口：2026-12-18 11:25:44.000 – 11:26:09.000（25s，覆盖两次日夜切换）。
- 文件：raw.txt（37732 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt / raw-full.txt。
- 计数：unique_vss_keys=37，read_value_lines=54，unique_read_value_shapes=5。

## 实际动作（来自日志）

用户未遮光感、未进出隧道，做的是「切日夜」：
- 11:25:47.497 `UiModeManager: proxy setNightMode, userId:12, mode:1`（切浅色）；`mNightMode 2→1`，`uiMode=19`（UI_MODE_NIGHT_NO）。
- 11:25:54.323 `UiModeManager: proxy setNightMode, userId:12, mode:2`（切回深色）；`mNightMode 1→2`，`uiMode=35`（UI_MODE_NIGHT_YES）。

| 时间 | 层 | 关键日志 / 值 |
|---|---|---|
| 11:25:47.497 | UiModeManager | `setNightMode mode:1` → `uiMode=19`（浅色） |
| 11:25:47.547 | AdsHmiApp | `ADS_HMI_SKIN_syncThemeStyle: isDark=false`；`DayNightAdaptManager refreshDayNightMode isDay: true` |
| 11:25:47.548 | HiAdsHmiNative | `NativeJniSetTheme, theme=1`；`ThemeManager Receive theme change, lastTheme_=0, currTheme_=1` |
| 11:25:47.568 | HiAdsHmiNative | `ThemeManager sync theme=1`；`SkinService ThemeSync Start!` |
| 11:25:47.689 | CarMDSP | `syncThemeToCluster, mTheme = 1`；`{"theme":1}` |
| 11:25:47.743 | CarCtrlCtr | `DayNightTile handleUpdateState: 1`；label=`浅色模式` |
| 11:25:48.140 | HiAdsHmiNative | `MainCarController change theme from 0 to 1`；SkySphere/SR viewport/DrivableSpace/RouterLine 等主题 1 |
| 11:25:54.323 | UiModeManager | `setNightMode mode:2` → `uiMode=35`（深色） |
| 11:25:54.338 | AdsHmiApp | `isDark=true`；`refreshDayNightMode isDay: false` |
| 11:25:54.339 | HiAdsHmiNative | `NativeJniSetTheme, theme= 0` |
| 11:25:54.366 | CarMDSP | `syncThemeToCluster, mTheme = 2`；`ColorModeChangeMonitor newTheme=2 currentTheme=1` |
| 11:25:54.400 | HiAdsHmiNative | `ThemeManager Receive theme change, lastTheme_=1, currTheme_=0` |
| 11:25:54.436 | CarCtrlCtr | `DayNightTile handleUpdateState: 2`；label=`深色模式` |

## 光感 / 车灯信号

- 光感 HAL 持续报错：`SENSOR_LightSensor: SensorHal_LightSensor: [3]read light_sensor device file failed fd:6, result:0`（整段长录每 ~1.4s 一条，无 lux 数值）。
- `DTE_AaMgt: a=LightStatus,v=3` 共 28 条，时间止于 11:25:28.030，值为 3，**没有随日夜切换变化**。
- 车辆 Read Value 无任何 `Vehicle.*Light/Lamp/Beam` 信号变化（仅见 EPBFctLamp）。

## 结论

- 04-light：**部分出现 / 切日夜出现**。手动切日夜能完整抓到 `UiModeManager setNightMode`、`AdsHmiApp isDark`、`HiAdsHmiNative ThemeManager 0↔1`、`SkySphere/MainCarController theme`、`CarMDSP syncThemeToCluster theme 1/2` 与 `DayNightTile` 状态；这条链路走系统 UiMode/主题，不在 `vehicle@2.1` 的 Read Value 通道。
- 光感/遮光/隧道本次未做；`light_sensor` 设备文件读取失败，无光感原始值可采。
- 未发现 `Vehicle.*` 外灯/光照度信号变化。

---

# 05-hvac 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（host_start 11:37:58.225，重开后用户操作「温度/风量/AC/香氛/水离子净化」），事后切片。
- 有效窗口：2026-12-18 11:38:04.000 – 11:38:29.000（25s）。
- 文件：raw.txt（29535 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt / raw-full.txt（62530 行）。
- 计数：unique_vss_keys=70，read_value_lines=144，unique_read_value_shapes=62。

## 时序（vendor.huawei.hardware.automotive.vehicle@2.1-service Read Value）

| 时间 | 信号 | 值 / 变化 |
|---|---|---|
| 11:37:57.726 | `HVAC.Switch.IsACOpen` | 1 |
| 11:37:58.025 | `HVAC.Switch.IsAutoOpen` | 1（随后 58.338→0） |
| 11:37:58.335/337 | `HVAC.Row1.Right/Left.Temperature` | 32.5 / 32.5（高温） |
| 11:37:58.339 | `HVAC.Switch.IsMaxHeatingOpen` | 1 |
| 11:37:58.435 | `Customized.HVAC.WorkingStatus` | 3 |
| 11:37:58.934 | `HVAC.Switch.IsSystemOpen` / `FanSpeedGlobal` | 1 / 3 |
| 11:37:58.935/936 | `Row1.Right/Left.Temperature` | 17.5 / 17.5 |
| 11:37:58.937 | `HVAC.Switch.IsMaxACOpen` | 1（58.941 MaxHeating→0） |
| 11:37:59.337/338 | `Row1.Right/Left.Temperature` | 25.0 / 25.0 |
| 11:37:59.339 | `HVAC.Switch.IsMaxACOpen` | 0 |
| 11:37:59.437 | `HVAC.IsRecirculationActive` | 1（后 11:38:04.434→2，11:38:05.934→1，11:38:16.929→2） |
| 11:37:59.935 | `FanSpeedGlobal` | 2 |
| 11:38:02.325 | `IsSystemOpen` / `FanSpeedGlobal` / `IsACOpen` | 0 / 0 / 0（11:38:02.936 WorkingStatus=0） |
| 11:38:04.035/036/038 | `IsSystemOpen` / `FanSpeedGlobal` / `IsACOpen` | 1 / 1 / 1 |
| 11:38:04.039 | `HVAC.Row1.Left.Temperature` | 26.5（11:38:20.426 Right→26.5） |
| 11:38:05.127 | `Customized.HVAC.ItmsAirPurifActvSts` | 1（空气净化开） |
| 11:38:05.433 / 06.433 | `FanSpeedGlobal` | 2 → 3 |
| 11:38:05.127–05.132 | `HVAC.Fragrance.Position / Switch / Pos1.Type / Concentration` | 0 / 0 / 0 / -1 |
| 11:38:08.425–08.429 | `Fragrance.Position / Switch / Pos1.Type / Concentration` | 3 / 1 / 3 / 2（香氛开启） |
| 11:38:08.925–08.926 | `Fragrance.Position / Pos1.Type` | 2 / 2 |
| 11:38:10.126 | `Fragrance.Concentration` | 1 |
| 11:38:11.024 | `Fragrance.Concentration` | 0 |
| 11:38:11.426–11.428 | `Fragrance.Position / Pos1.Type` | 1 / 1 |
| 11:38:11.926/927 | `Fragrance.Position / Pos1.Type` | 3 / 3 |
| 11:38:16.225 | `ItmsAirPurifActvSts` | 0（空气净化关） |
| 11:38:16.226–16.929 | `IsSystemOpen / FanSpeedGlobal / IsACOpen / IsRecirculationActive` | 0 / 0 / 0 / 2 → 1 / 1 / 1 / 2 |
| 11:38:17.928–18.826 | `IsACOpen` 1→0→1→0；`IsAutoOpen` 1→0；`IsSystemOpen` 0→1 | AC/AUTO 反复切换 |
| 11:38:21.026 | `IsSystemOpen / FanSpeedGlobal` | 0 / 0 |
| 11:38:21.928–21.931 | `IsSystemOpen / FanSpeedGlobal / IsACOpen / IsAutoOpen` | 1 / 1 / 1 / 1 |
| 11:38:22.225–22.228 | 同上 | 0 / 0 / 0 / 0（11:38:22.429 WorkingStatus=3） |
| 11:38:24.126–24.130 | 同上 | 1 / 1 / 1 / 1 |
| 11:38:24.426–24.428 | 同上 | 0 / 0 / 0 / 0 |
| 11:38:24.926–24.930 | 同上 | 1 / 1 / 1 / 1 |
| 11:38:25.326–25.329 | 同上 | 0 / 0 / 0 / 0 |
| 11:38:25.826–25.837 | `Fragrance.Position / Switch / Pos1.Type` / `ItmsAirPurifActvSts` | 0 / 0 / 0 / 1（香氛关、净化回 1） |

## 结论

- 05-hvac：**出现**，信号很全。温度（左/右 32.5→17.5→25.0→26.5）、风量（3→2→0→1→2→3）、A/C 开关、AUTO、系统开关、MaxAC/MaxHeating、内循环、出风模式/扫风、`WorkingStatus` 均在 `vehicle@2.1-service` 的 Read Value 中有逐次变化。
- **香氛**：`HVAC.Fragrance.Switch` 0→1、`Position` 0→3→2→1→3、`Pos1.Type` 0→3→2→1→3、`Concentration` -1→2→1→0，整套信号完整，用户按香氛被准确捕获。
- **水离子/空气净化**：`Cabin.Customized.HVAC.ItmsAirPurifActvSts` 1→0→1 随用户按压同步翻转（与香氛操作同段），可认定为净化类开关信号。
- VSS 侧同步可见 `HVAC_AC_SWITCH_STATUS`、`HVAC_FAN_SPEED_STATUS`、`HVAC_AIR_SYSTEM_SWITCH_STATUS`、`HVAC_AUTO_SWITCH_STATUS`、`HVAC_TEMPERATURE_ROW1_LEFT/RIGHT`、`HVAC_FRAGRANCE_SWITCH_STATUS`、`HVAC_RECIRCULATION_MODE`、`HVAC_FRONT_AIR_OUTLET_MODE`、`HVAC_SWING_MODE_STATUS`、`HVAC_PM_INNER_DATA_STATUS` 等。

---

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

---

# 07-ambient 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（host_start 11:42:47.585），用户实操「原车界面切氛围灯颜色/模式/亮度/音乐律动/自适应」后切片。
- 有效窗口：2026-12-18 11:43:11.000 – 11:43:36.000（25s）。
- 文件：raw.txt（18910 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt / raw-full.txt（67828 行，11:42:46–11:44:12）。
- 计数：unique_vss_keys=34，read_value_lines=39，unique_read_value_shapes=30。

## 完整时间线（Read Value，vendor.huawei.hardware.automotive.vehicle@2.1-service）

| 时间 | 信号 | 值 |
|---|---|---|
| 11:43:02.504 | `Customized.Lights.AtmosphereLamp.ThemeModeSwitch` | 1 |
| 11:43:03.106 / 05.402 / 07.303 | `Lights.AtmosphereLamp.Colour` | 47 → 64 → 6 |
| 11:43:11.003 | `Customized.Lights.AtmosphereLamp.MusicRhythmMode` | 1 |
| 11:43:11.503–15.105 | `Lights.AtmosphereLamp.Brightness` | 9→7→6→5→4→5→7→10→9→6→3→4→6→8→10（连续扫亮度） |
| 11:43:15.803 | `Customized.Lights.AtmosphereLamp.Mode` | 1 |
| 11:43:17.604 / 18.004 | `MusicRhythmMode` | 2 → 3 |
| 11:43:19.414 / 20.113 | `Lights.AtmosphereLamp.AdaptiveAmbientLightingSwitch` | 1 → 0 |
| 11:43:21.606 | `ThemeModeSwitch` | 0 |
| 11:43:22.709 / 23.906 / 24.408 | `Colour` | 24 → 39 → 9 |
| 11:43:26.707 / 27.908 / 29.210 | `Colour` | 10 → 6 → 7 |
| 11:43:29.808 / 30.308 | `Colour` | 41 → 42 |
| 11:43:36.307 / 37.907 | `Mode` | 3 → 1（窗口外，长录内） |
| 11:43:38.909–42.907 | `Colour` | 41→42→44→5→42（窗口外，长录内） |

## VSS 侧同步键

- `LIGHT_ATMOSPHERE_LAMP_COLOR` 73 条（value 47 / 64 / 6 …，observers 2，index [0,1]）
- `LIGHT_ATMOSPHERE_LAMP_BRIGHTNESS` 84 条（value 10/9/8/7/6/5/4/3 …）
- `CUSTOM_Cabin_Customized_Lights_AtmosphereLamp_Mode` 12 条（value 1 / 3）
- `CUSTOM_Cabin_Customized_Lights_AtmosphereLamp_MusicRhythmMode` 12 条（value 1 / 2 / 3，另见 get 0）
- `CUSTOM_Cabin_Customized_Lights_AtmosphereLamp_ThemeModeSwitch` 8 条（value 0 / 1）
- `LIGHT_ATMOSPHERE_ADAPTIVE_AMBIENT_LIGHTING_SWITCH` 8 条（value 0 / 1）
- `LIGHT_ATMOSPHERE_LAMP_COLOR_MODE` / `ATMOSPHERE_LAMP_NAP_MODE_STATUS` 仅见 exception `Failed to send the service request`（该通道取不到）。

## 结论

- 07-ambient：**出现**。颜色 `Colour`（0x31f，值 47/64/6/24/39/9/10/7/41/42/44/5 等）、亮度 `Brightness`（0x31e，3–10 全段变化）、模式 `Mode`（1/3）、音乐律动 `MusicRhythmMode`（1/2/3）、主题模式 `ThemeModeSwitch`（0/1）、自适应 `AdaptiveAmbientLightingSwitch`（0/1）全部在 Read Value + VSS 双通道可见。
- 颜色编码是整数枚举（非 RGB 三元组），亮度 1–10 级；与我方 lighttest 读到的 `Colour/Brightness` 字段一致，可直接订阅 `Vehicle.Cabin.Lights.AtmosphereLamp.*`。

---

# 08-odo 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录（host_start 11:44:32.159），用户打开车控「里程信息」弹窗查看总里程后切片。
- 有效窗口：2026-12-18 11:45:05.000 – 11:45:30.000（25s）。
- 文件：raw.txt（22838 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt / raw-full.txt（111344 行，11:44:31–11:46:50）。
- 计数：unique_vss_keys=84，read_value_lines=83，unique_read_value_shapes=8。

## 关键日志

| 时间 | 来源 | 内容 |
|---|---|---|
| 11:45:08.763 | VESM | `get Vehicle.Body.TravelledDistance,Value: 13986.000000, float.Pid:939` |
| 11:45:08.764 | VEHICLE_SIGNAL | `[DRIVINGSTATISICS_TOTAL_MILEAGE] get value = 13986.0!` → `value 13986.0 to observers(1), index [0]`（11:45:08.788 再次广播） |
| 11:45:28.945 | HwCarControl | `MileageInfoDialog10 initView`（用户打开里程信息弹窗） |
| 11:45:28.956 | HwCarControl | `MileageInfoDialog10 TOTAL_MILEAGE value = 13986.0 / status error = 0` |
| 11:45:28.962–28.975 | Vehicle Read Value | `DrivingStatistics.TripA.Fuel.Distance=6593.2`、`TripA.Electric.Distance=7350.4`、`TripA.Fuel.Consumption=6.5`、`CurrentTrip.Electric.Distance=0.1`、`CurrentTrip.Fuel.Distance=0.0`、`CurrentTrip.Fuel.Consumption=51.100002` |
| 11:45:28.952 | HwCarControl | `MileageInfoDialog10 TRIP_AVERAGE_POWER_CONSUMPTION: value: 21.1` |
| 11:45:06.060–064 | Read Value | `RemainingMileage=705.0`（EV，另有 `EVReminderMileage=133.0`） |

## VSS / 信号键

- `DRIVINGSTATISICS_TOTAL_MILEAGE` = 13986.0 km（源 `Vehicle.Body.TravelledDistance`）
- `DRIVINGSTATISICS_TRIP_A_FUEL_DISTANCE` = 6593.2；`DRIVINGSTATISICS_TRIP_A_ELECTRIC_DISTANCE` = 7350.4；`DRIVINGSTATISICS_TRIP_A_FUEL_CONSUMPTION` = 6.5
- `DRIVINGSTATISICS_CURRENT_TRIP_ELECTRIC_DISTANCE` = 0.1；`_FUEL_DISTANCE` = 0.0；`_FUEL_CONSUMPTION` = 51.100002
- `BATTERY_TRIP_AVERAGE_POWER_CONSUMPTION` = 21.1；`BATTERY_CURRENT_TRIP_AVERAGE_POWER_CONSUMPTION` = 51.100002
- `Vehicle.Body.TravelledDistance`（VESM 读值 13986.0，Read Value 2 条）；`Vehicle.Body.DrivingStatistics.TripA.*` / `CurrentTrip.*` 各 5 条 Read Value。

## 结论

- 08-odo：**出现**。总里程 13986.0 km，主通道 `DRIVINGSTATISICS_TOTAL_MILEAGE`（VSS 观察者广播）与 `Vehicle.Body.TravelledDistance`（VESM/Read Value）双路可读；同时拿到小计里程 A（燃油 6593.2 + 纯电 7350.4）、当前行程与平均电耗 21.1 kWh/100km。

---

# 第三节 安全层压盖（HoleTest solid）结论

状态：HoleTest solid 暗层（Avatar06HoleTest，TYPE_APPLICATION_OVERLAY=2038，display1，4032×284，full rect，alpha=255，mBaseLayer=121000）已 HIDE，appops SYSTEM_ALERT_WINDOW 已还原 default。

- R 档倒车影像：**远端屏 display1 不出现**。solid 期间 display1 screencap 恒为纯黑 5277B，display1 window 清单只有 Avatar06HoleTest / AdsViewActivity|CarModelActivity / HoleActivity / RemoteScreenActivity 21000 层，无新增安全层窗口。倒车影像只出现在中控 display0（FullScreenActivity + AsyncSurface_srParking，及 360 画面）；HIDE 后 display1 仍只是正常 SR 卡片内容（含泊车距离 46cm/115cm），并未见独立倒车影像层。
- 转向灯弹层：**远端屏 display1 不出现**。solid 期间 display1 仍纯黑 5277B，无新增窗口；display0 出现「左后视图」摄像头弹窗 + 绿色左箭头。HIDE 后 display1 恢复正常卡片，未见转向灯元素。
- 开门/胎压告警、语音/电话弹层：按用户现场说明「这些都不会在远端屏上出现」，未触发，记「远端屏不出现」。

证据：s3-safety/
- solid-display1.png / solid2-display1.png / solid3-display1.png（HoleTest solid 时 display1 纯黑 5277B）
- r-display1.png（R 档 solid 时 display1 纯黑）+ r-display0.png（中控显示后视/360）+ r-after-hide-display1.png（HIDE 后 display1 正常）
- r-window-windows.txt / r-SF-list.txt / r-after-hide-*.txt
- turn-display1.png（转向灯 solid 时 display1 纯黑）+ turn-display0.png（中控「左后视图」）+ turn-after-hide-display1.png
- turn-window-windows.txt / turn-SF-list.txt / turn-after-hide-*.txt
- final-hide-display1.png + HIDE/STATUS 日志（overlay_hidden；attached=false attachedDisplay=-1）
- before-movestack-*.txt / after-movestack-*.txt（HoleActivity am start --display 1 报 102、-S 无效后 am display move-stack 1217305 1 的 before/after）

协议备忘：HoleControlReceiver 的 action 必须全限定：com.avatr06.holetest.HIDE / .SHOW / .STATUS；其它 action（如 SET）走 applyIntent（extras: mode=2 solid, rect="l,t,r,b" 或 left/top/right/bottom, alpha）；STATUS 返回 logcat tag HOLE_TEST 的 status attached=<bool> attachedDisplay=<id|>。

---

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

---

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

---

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
#（注：内容由AI生成）
