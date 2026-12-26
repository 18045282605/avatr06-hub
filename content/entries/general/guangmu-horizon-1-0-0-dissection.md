---
id: guangmu-horizon-1-0-0-dissection
title: 光幕座舱（先锋版）v1.0.0 同车应用完整拆解（总览）
module: general
type: meta
tags: [光幕座舱, com.avatr.horizon, 同车应用, 拆解, 总览, 远端屏, 氛围灯, 车辆信号, logcat, ADB授权]
summary: 阿维塔06同车应用光幕座舱 v1.0.0 完整拆解入口：MultiDisplayManager 反射投屏 + 2032/2038 悬浮层、OEM 车辆 SDK 与氛围灯 Actuator、导航/歌词/频谱 logcat、14 套主题与 Wails 一键授权工具 7 条命令。
source: 光幕座舱（先锋版）v1.0.0 完整拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md]
---

## 0. 一句话结论

`com.avatr.horizon`（光幕座舱，versionName 1.0.0 / versionCode 1，minSdk 31 / target 35，自签 `CN=horizon`，仅 v2 签名，APK 23,365,967 B，SHA-256 `bb5f9defbab5c65bf2700ee213f7bd8293d72ceccca2e832c650e2b52946568c`）不是普通 HUD，而是**面向阿维塔 06 远端屏（4032×284）的双屏主题座舱 + 中控浮条 + 氛围灯/车辆联动工具**。与弦光、remotevideoplayer 相比，它的技术路线更依赖华为 OEM SDK：

- **远端屏投送**：反射 `com.huawei.hosauto.multidisplay.MultiDisplayManager.castActivityToClusterDisplayAsUser(Context, Intent, ActivityOptions, int userId)`，把 `com.huawei.cariclauncher.dashboard.ClusterActivity` 投到 cluster；userId 依次尝试 当前用户、12、11、10、0；失败兜底 `RemoteCastTriggerActivity`；AlarmManager 30s 看门狗（req 23063）。
- **顶层浮窗**：`ClusterActivity` 与 `RemoteOverlayWindowManager` 都优先 `TYPE_ACCESSIBILITY_OVERLAY(2032)`，次选 `TYPE_APPLICATION_OVERLAY(2038)`；flags `16778040`(穿透)/`16778024`(可触)；中控支持横条 1920×144 / 竖栏 384×888、贴边折叠、快捷栏、自动降透明、全屏避让。
- **车辆信号**：直接依赖 `VehicleControlService` + `VehicleCabinManager/Chassis/Body/DriveTrain/Extension` + `VehicleActuatorCallback/TlvBox`；读 50+ 信号、写 `Cabin_Lights_AtmosphereLamp_*` 氛围灯，另反射 `LightManager` 兜底。
- **logcat 数据**：`READ_LOGS` 后抓华为地图导航（TBT/红绿灯/车道/TMC/摄像头/服务区）、仪表歌词（`MultiMedia`/`MetaDataCallback`）、音频频谱（`audiocontrol.spectrum.data`/`asd_out_fwk`）、车门日志；叠加 `MultiDisplayDataManager(flag=272)`、`MusicCardManager`、标准 MediaSession。
- **氛围灯**：200ms 循环，优先级 刹车红 → 转向灯 350ms 闪 → 充电呼吸 → 音乐律动 → 静态/呼吸/流水；颜色源 主题渐变/自定义色号/5 套多色流水。
- **视觉**：14 套主题（极光/轨道/余烬/霓虹/翡翠/绯刃/绢流/折序/月蚀/星落圣夜/春禧/毁灭日/钢铁侠/丝之歌），6 套专属 Renderer，另有 Neo 3D 小机器人（GLSL `assets/neo/shell.vert|frag`）。
- **授权工具**：Windows PE / macOS universal 两个 Go + Wails v3.2.0 GUI，内置 ADB 37.0.3，一键 7 条命令；安装教程要求 OBD 解锁 ADB → USB 安装 → 一键授权 → 校验通知监听。

## 1. 拆解分册

| 主题 | 稳定 ID | 内容 |
|---|---|---|
| 远端屏投送与中控悬浮窗 | `guangmu-remote-display-overlay` | 投送反射与 userId、ClusterActivity 挂载、Overlay 2032/2038、几何/避让/看门狗、浮条参数 |
| 车辆信号、遥测与氛围灯 | `guangmu-vehicle-signals-ambient` | OEM Manager 清单、50+ 信号/zone/映射、订阅机制、Actuator/TLV、氛围灯优先级与色源 |
| 导航/歌词/频谱 logcat | `guangmu-navi-lyric-logcat` | 4 条 logcat 命令与正则、红绿灯状态/方向/颜色、车道/TMC、四路歌词源、LrcSyncEngine、频谱 EMA |
| 主题、视觉与数据探针 | `guangmu-themes-ui` | 14 主题表、Renderer 映射、开场时长/条件、控制台 7 页、ThemeField/RemoteNaviItem、NEO、42 项探针 |
| 保活、权限、Manifest | `guangmu-keepalive-probe` | 67 权限、11 广播、前后台/无障碍/Job/Alarm 组合、BootReceiver、全部 Prefs key |
| ADB 一键授权工具 | `guangmu-adb-auth-tool` | Wails 应用结构、内置 ADB、7 条命令与 UI 文案、无线连接、安装验收 |
| 对我们的复用清单 | `guangmu-reuse-checklist` | P0/P1/P2：投屏、2032 浮层、导航正则、氛围灯写入、7 条授权、保活、主题体系 |
| 类索引与命令 | `guangmu-class-index-commands` | 181 业务类清单（按包）、logcat/ADB/dumpsys 速查、Prefs 全表 |

> 完整原始报告：[光幕座舱先锋版 v1.0.0 完整拆解](content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md)（约 50 KB，含完整信号表、正则表、类清单、探针 42 项）。  
> 解包/反编译工作副本仅在 `/workspace/work/guangmu/`（jadx、apktool、auth-extract）；不随公开仓分发。

## 2. 官方仓库（2026-12-26 已核对）

- 仓库：`https://gitee.com/cloudslook/avatr-horizon`（master，3 次提交，MulanPSL-2.0）
- 作者：塔界绝绝塔（抖音 / 小红书）；声明「仅供学习交流，禁止售卖和用于任何商业用途」
- 结构：`docs/INSTALL.md`（安装教程+手动 ADB 命令）、`releases/v1.0.0-beta2/`（APK 包 + RELEASE_NOTES）、`tools/adb-auth/`（Windows/Mac 授权工具 zip）
- 最新 release：`v1.0.0-beta2`，APK 名 `avatr-horizon-1-0-0-beta-2.apk`；本拆解对象「先锋版」为更早的 `versionCode 1` 构建（APK 23.4MB vs beta2 zip 31.6MB）
- **已交叉验证**：官方 `INSTALL.md` 的 7 条手动授权命令与逆向结果逐条一致（见 `guangmu-adb-auth-tool` 分册）
- 大文件（APK/授权工具 zip）Gitee 需登录下载，beta2 二进制差异未比对；RELEASE_NOTES 目前为模板（「可在此补充」）

## 3. 交付物与身份速查

| 项 | 值 |
|---|---|
| APK | `avatr-horizon.apk` 23,365,967 B；915 条目；classes.dex 10,165,228 + classes2.dex 890,116；无 `.so`；assets 7 文件（3 字体 + neo 2 着色器 + baseline prof/profm） |
| 签名 | 仅 v2；`CN=horizon` 自签，serial `0x1`，证书 SHA-256 `fb06647ce4541faa0730f5c38b73f3d38981dca46e3ae0128801aa8a4cb9958a` |
| Windows 授权工具 | 19,060,224 B，SHA-256 `e8633a29728d19d4d362075aeeb061fda3c4b3f9704b7153ff688e416939c5cb` |
| macOS 授权工具 | 57,952,432 B（universal），SHA-256 `d0a3f7b94a6aa5e3b3cea71d5027ee54f0660234e8f36e737f922d394ebdfc62` |
| 代码量 | 237 Java 文件：顶层 182（业务 181 + R），内部 55；`HorizonTelemetryRepository` 约 1,700 行、`HosAutoVehicleBridge` 约 4,000 行、`HorizonRemoteNaviOverlay` 5,964 行、`RemoteOverlayWindowManager` 3,476 行 |

## 4. 最需要注意的 5 个风险

1. 自签证书 + 大量系统/车辆权限，ROM 是否按 `HW_SIGNATURE_OR_SYSTEM` 放行未实车验证。
2. `ClusterActivity` 借 `com.huawei.cariclauncher.dashboard` 包名，原厂升级/校验可能失效。
3. 2032 依赖用户开无障碍；-system 收紧时退化 2038 会被原厂浮窗压住。
4. logcat 正则全部硬编码，rom tag 变化即整模块降级。
5. 未发现更新/上报；唯一外网是 `api.open-meteo.com` 天气；但 `MultiDisplayDataManager`/`MusicCardManager` 为私有 OEM 接口，版本敏感。
