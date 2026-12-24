---
id: xianguang-1-77-24-dissection
title: 弦光 Xianguang 1.77.24 同车应用完整拆解（总览）
module: general
type: meta
tags: [弦光, Xianguang, 同车应用, 拆解, 总览, 星环屏, 歌词, 红绿灯, 动态DEX]
summary: 同车第三方应用弦光 1.77.24 的完整拆解入口：星环屏投送、华为地图红绿灯日志、仪表歌词、车辆信号、壁纸引擎与动态功能包 OTA，附版本差异与对阿维塔06的复用清单。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
files: [content/files/general/20261224/弦光1.77.24_完整拆解_20261224.md]
---

## 0. 一句话结论

弦光不是一个单纯的“动态壁纸 App”，而是把**华为/鸿蒙座舱的几个系统口子**串起来的一套高权限同车工具：

- **星环屏投送**：用 `DUMP` 权限临时关掉原厂 `displayPolicy`，把 `:star_ring` 进程的 Activity 投到 4032×284 星环屏；驻车时再切 `TYPE_APPLICATION_OVERLAY` 全屏浮层。
- **车辆信号与红绿灯**：通过反射 `/system/framework/cdc_framework.z.jar` 调用原厂 Manager，同时用 `READ_LOGS` 挖 VHAL、华为地图、仪表歌词、电源状态的日志。
- **中控壁纸引擎**：改华为安全设置 `com.huawei.dte.openecology.theme.wallpaperengine`，把自己的 `VideoWallpaperService` 绑成系统壁纸引擎。
- **歌词/音乐**：通知监听拿 MediaSession，再叠仪表日志 `MultiMedia` 和 QQ/网易云/汽水接口。
- **车外音效与锁车音效**：直接指定外放总线 `bus302_external_system` 和座舱音频总线播放。
- **在线更新**：不是普通热更新，而是“宿主 APK + 签名校验的 `InMemoryDexClassLoader` 动态功能包”。

对咱们阿维塔 06 项目最有价值的三个发现：

1. **星环屏上屏**：它用的是 `dumpsys hwIviManager displayPolicy disable` → `ActivityOptions.setLaunchDisplayId()` → 900ms 后 `enable`，不是咱们现在的 `am display move-stack`，值得实车对比测试。
2. **红绿灯**：它直接从华为地图 `com.huawei.maps.car.app` 的日志解析倒计时，字段、状态码、方向码和 11 秒过期规则都在源码里，可以直接对照我们的红绿灯读取问题。
3. **歌词**：用户之前说的“数据库里应该有”，大概率不是 SQLite，而是车机仪表服务 `com.huawei.ivi.hwmultidispctrlsvc` 打出的 `MultiMedia: restoreMultiMediaLyricItemData` 日志流，一行 JSON 直接带 `timestamp` 和当前/下一行歌词，比在线抓歌词简单得多。

## 拆解结果分册（按主题读取）

| 主题 | 稳定 ID | 内容 |
|---|---|---|
| 版本、签名与授权 | `xianguang-version-auth-signing` | APK feature 6 / 源码 feature 12 / 线上 feature 18 的关系，官方签名与本地测试签名，ADB 一键授权脚本与权限面 |
| 进程架构与在线更新 | `xianguang-architecture-ota` | 三进程、跨进程 Messenger/Provider、签名校验的 InMemoryDexClassLoader 功能包与整包更新 |
| 星环屏系统 | `xianguang-star-ring` | `dumpsys hwIviManager displayPolicy` 上屏、驻车全屏浮层、三档布局与接缝羽化、读数/充电动画、三档裁剪转码 |
| 红绿灯 | `xianguang-traffic-lights` | 华为地图 `HmsMapApp_*_NaviRequest` 日志解析、状态/方向码、TTL、绿灯起步提醒、徽标绘制 |
| 车辆信号与能耗 | `xianguang-vehicle-signals` | 反射 `cdc_framework.z.jar`、VHAL logcat、28 个 EnergySignals 字段、行程累计、锁车电源与氛围灯 |
| 音乐与歌词 | `xianguang-music-lyrics` | 播放器识别、四级歌词来源（含仪表 `MultiMedia:I` 日志）、LRC/YRC/KRC/QRC、5 种歌词动效、AudioSession 定位 |
| 音频与壁纸舞台 | `xianguang-audio-wallpaper` | 音频总线路由、车外喊话/K歌、锁车音效、在线音效、壁纸引擎绑定、壁纸库与 TERRAIN/RAIN 舞台 |
| 安全、许可与风险 | `xianguang-security-license` | 权限攻击面、导出组件、动态代码与隐私、GPL/非商用许可风险、固件依赖脆弱点 |
| 对阿维塔06的复用清单 | `xianguang-reuse-checklist` | P0/P1/P2 可落地项：displayPolicy 上屏、红绿灯日志、仪表歌词、SignalMap 补键、接缝算法、浮层搬树 |
| 全部 113 个类与命令速查 | `xianguang-class-index-commands` | 107 个业务类 + 6 个 update 类的职责表，ADB/logcat/dumpsys 速查 |

> 完整原始报告作为附件保存在 `content/files/general/20261224/弦光1.77.24_完整拆解_20261224.md`。  
> 第三方源码仅作本地研究，快照存放在私有仓 `18045282605/avatr06-surge` 的 `third_party/xianguang/feature-12-source/`，不随本公开资料库分发。
