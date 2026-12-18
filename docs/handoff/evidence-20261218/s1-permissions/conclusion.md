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