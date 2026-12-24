---
id: xianguang-version-auth-signing
title: 弦光 1.77.24 版本关系、签名坑与 ADB 授权
module: general
type: reference
tags: [弦光, Xianguang, 版本, 签名, ADB, 授权, 权限]
summary: 弦光 APK 内置 feature 6、用户源码为 feature 12、线上通道已是 feature 18；官方发布签名与源码本地测试签名不同不能覆盖安装；附一键授权脚本实际授予的权限。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. 版本与交付物实情（容易踩坑）

| 载体 | 实际版本 | 关键事实 |
|---|---|---|
| APK `xianguang-1.77.24.apk` | 内嵌 **feature 6** | `versionCode 305`、`versionName 1.77.24`、`minSdk 26`、`targetSdk 34`；`classes.dex` 内有 `FeatureHostBuild.BUILT_IN_VERSION=6`，但内嵌了在线 feed 与官方公钥 |
| `xianguang-feature-12-source.zip` | **feature 12** | 107 个业务类 + 6 个更新类，共 27,262 行 Java；Manifest 写 `BUILT_IN_FEATURE_VERSION=12`；本地测试签名、`FEED=""`、在线更新关闭 |
| 线上 Gitee feed 当前版本 | **feature 18** | `xianguang-feature-305-latest.json` 返回 `version=18`，DEX 757,816 B；`1.77.24` 检查并应用更新后会升到 18，所以源码 12 不等于更新后车机上跑的代码 |
| `feature 18` 更新说明 | 能耗页调整 | 精简能耗行车页，移除本次行程、车机近程电耗和续航卡片；车辆行程统计新增本次和小计的平均电耗、综合油耗；行程记录显示时长、起止电量和当次车辆统计 |

包体档案：

- 包名：`local.codex.videowallpaper`
- APK：5,258,102 B，SHA-256 `cab952410da325c6d7ba1288ab7a5eaa8939f9821d366b646fd3bf4f9787ddd0`
- `classes.dex` 785,800 B，assets 63 个文件约 5.6 MB，**无任何 `.so`**；图形全部是 Java + OpenGL ES 3.0 / GLSL
- 签名：仅 APK Signature Scheme v3；证书 `CN=Codex Video Wallpaper`，证书 SHA-256 `69371a9800cb0e9debb6a061cc93d00ceefeb69073544363b07987f66bf5c576`
- 源码测试：`EnergyTripTest`、`ExteriorSpeechProcessorTest`、`LockPowerEventsTest`、`StarRingRouteLightsTest` + `lyrics-stage.test.cjs`，共 1,112 行

**签名坑**：官方 APK 使用发布证书，源码包 `build-apk.sh` 会新生成 `CN=Xianguang Local Test` 调试证书，并关闭在线功能更新。因此：

- 自己编的源码 12 包**不能覆盖安装**官方 APK，只能先卸载官方包或改包名共存；
- 官方 APK 检查更新时仍会走 Gitee 拉 feature 18，它只认官方 RSA 公钥，源码自编的功能包签名过不了校验。

官方功能通道：

```text
https://gitee.com/Lavines/xianguang-ota/raw/master/xianguang-feature-305-latest.json
https://gitee.com/Lavines/xianguang-ota/raw/master/xianguang-feature-18.dex
```

`FeatureHostBuild` 常量：`FEED` 为上述清单，`ID=305-7313aaa9ec79094292155aba`，`PACKAGE=local.codex.videowallpaper`，声明 14 个组件、2 个业务进程。

---

## 2. 安装包里的东西与 ADB 授权

压缩包结构：

- `Windows/`：ADB、`authorize-windows.cmd`、`authorize-device.sh`、`check-device.cmd`、`check-adb-permissions.cmd`、`check-wallpaper-bind.sh`
- `macOS/`：`弦光一键授权.app` 与同款 shell 脚本
- `Xianguang 1.77.24/`：APK、`使用说明.txt`、功能说明图

### 2.1 一键授权脚本实际做了什么

脚本先读当前用户、SDK、安装路径，再执行：

1. `pm grant --user $user`：`RECORD_AUDIO`、`READ_LOGS`、`DUMP`、`WRITE_SECURE_SETTINGS`；API 33+ 再加 `READ_MEDIA_IMAGES`、`READ_MEDIA_VIDEO`、`POST_NOTIFICATIONS`，32 及以下用 `READ_EXTERNAL_STORAGE`。
2. `cmd appops set … SYSTEM_ALERT_WINDOW allow`。
3. 若包声明了 `REQUEST_INSTALL_PACKAGES`，再放行 `REQUEST_INSTALL_PACKAGES`。
4. `cmd notification allow_listener local.codex.videowallpaper/local.codex.videowallpaper.MusicAccessService $user`。
5. `cmd deviceidle whitelist +local.codex.videowallpaper`。
6. 写华为壁纸引擎登记（已存在则跳过）：

```json
{"packageName":"local.codex.videowallpaper","className":"local.codex.videowallpaper.VideoWallpaperService"}
```

写入位置：`settings put secure com.huawei.dte.openecology.theme.wallpaperengine`。

7. SDK 31 + HUAWEI + 当前用户 + `com.android.shell` 有 `SET_WALLPAPER_COMPONENT` 时，直接调隐藏接口强制绑定：

```text
service call wallpaper 2 i32 1 s16 local.codex.videowallpaper \
  s16 local.codex.videowallpaper.VideoWallpaperService \
  s16 com.android.shell i32 $user
```

8. 未绑定时启动 App 请求绑定，再回桌面刷新，最多等 14 秒；最后回读权限、悬浮窗、安装权限、通知监听、电池白名单和 `dumpsys wallpaper` 的引擎状态。

### 2.2 权限面

Manifest 里除了常见权限，还声明了：

- 高危险 ADB 权限：`READ_LOGS`、`DUMP`、`WRITE_SECURE_SETTINGS`
- 系统级交互：`SYSTEM_ALERT_WINDOW`、`REQUEST_INSTALL_PACKAGES`、`UPDATE_PACKAGES_WITHOUT_USER_ACTION`、`MANAGE_EXTERNAL_STORAGE`、`QUERY_ALL_PACKAGES`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`
- 音频/媒体：`RECORD_AUDIO`、`MODIFY_AUDIO_ROUTING`、`MODIFY_AUDIO_SETTINGS`、`FOREGROUND_SERVICE_MICROPHONE`、`FOREGROUND_SERVICE_MEDIA_PLAYBACK`
- 约 30 个 `ohos.permission.vehicle.*`：变速箱、电池、燃油、车速、车身、驾驶模式、底盘、HMI、氛围灯、空调、外后视镜、冰箱、充电等（源码没有 `pm grant` 这些，依赖车机把它们作为普通/预装权限直接授予）

**能力评价**：这套授权组合起来接近“半个系统应用”。尤其 `DUMP + READ_LOGS + WRITE_SECURE_SETTINGS + 悬浮窗 + 通知监听 + 安装未知应用 + 麦克风` 同时给到一个第三方包，安全风险很高；如果只是临时装来研究，测试完建议收回这些权限或卸载。

## 关联

- 总览：`xianguang-1-77-24-dissection`
- 权限风险与许可：`xianguang-security-license`
