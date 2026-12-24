---
id: remotevideoplayer-2026-12-24-dissection
title: remotevideoplayer v2026.12.24 同车应用完整拆解（总览）
module: general
type: meta
tags: [remotevideoplayer, 同车应用, 拆解, 总览, 远端屏, 内置ADB, 云授权, 动态载荷]
summary: 阿维塔06同车第三方应用 remotevideoplayer v2026.12.24 的完整拆解入口：远端屏直写与 displayPolicy disable、内置 adb/HDB 静默安装、车辆 Manager 反射、云授权与 core.enc 动态载荷。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
files: [content/files/general/20261224/remotevideoplayer_v2026.12.24_完整拆解_20261224.md]
---

## 0. 一句话结论

`com.example.remotevideoplayer` 不是普通播放器，而是面向阿维塔 06 远端屏的**高权限万能卡片 / 动态壁纸 / 场景联动 / 车外音效 / 云授权平台**。核心发现：

- **远端屏直写**：`librvpsec.so` 原生构造 `DisplayContext` / `WindowContext` + `WindowManager.LayoutParams`，主进程直接往远端屏 `addView` 挂载卡片和壁纸浮窗；Activity 用 `setLaunchDisplayId()` 投送。
- **内置 ADB / HDB 静默安装**：`libadb.so`（5.1 MB 可执行 ELF）+ 明文 `codex_hdb_key_20260816` + 内嵌 Base64 的 `directinstallhdb5.dex`，通过 `app_process` 调 `com.huawei.appinstaller.car` 装 APK。
- **只关不开的 displayPolicy**：反射 `com.huawei.hosauto.multidisplay.MultiDisplayManager` 单例，`IBinder.transact(1598311760, ...)` 发 `{"displayPolicy","disable"}`；全包未找到 enable/恢复调用。
- **云授权 + 动态载荷**：`LicenseGate` 用 VIN + 设备指纹 + `librvpsec.nativeSign` 校验；`core.enc` 是 AES-GCM 加密 DEX，由 `InMemoryDexClassLoader` 加载 `com.example.remotevideoplayer.core.CoreImpl`（API 6）。

## 1. 身份

| 项 | 值 |
|---|---|
| 包名 / 版本 | `com.example.remotevideoplayer` / `2026.12.24`（versionCode `2026122413`） |
| 大小 / SHA-256 | 113,408,591 B / `6b196e33bebb6d0ca521ea3938fa0a08cb57921a064b8417fcb8c694acd33743` |
| SDK | min 28 / target 29 / compile 33 |
| 签名 | 仅 v2；`CN=RemotePlayer, O=RemotePlayer, C=CN`；证书 SHA-256 `d232d67013edf5ef671197b48334fa76b7e035049b8b39ab5d40d341b1bd8786` |
| 入口 | `MainActivity`（LAUNCHER，exported=true，singleTask） |
| 反编译 | jadx：顶层 160 文件 + `coreapi` 3 + `we` 3 = 166 Java / 84,870 行；`MainActivity` 32,434 行 |
| 外层 exe | 既有报告称 Go PE64 131,338,264 B，go:embed 内嵌本 APK（本轮未重切 exe） |

## 2. 拆解分册

| 主题 | 稳定 ID | 内容 |
|---|---|---|
| 远端屏直写与 displayPolicy | `remotevideoplayer-remote-screen-projection` | 找屏条件、`MultiDisplayManager` binder disable（无 enable）、`librvpsec` 原生窗口、Activity 投送、浮窗清单 |
| Manifest 与组件安全面 | `remotevideoplayer-manifest-security` | 53 权限分类、9 Activity/10 Service/6 Receiver/2 Provider、导出 `KeepAliveProvider` 风险 |
| 内置 adb 与 HDB 安装 | `remotevideoplayer-adb-hdb-install` | `libadb.so`、`SilentApkInstaller`、`directinstallhdb5.dex`、隐藏手势、第三方 APK 解锁标记 |
| 权限激活协议 | `remotevideoplayer-permission-protocol` | `192.168.69.6:13400` 二进制帧、激活/配置/安全/授权/VIN 全序列 |
| 车辆信号与智能场景 | `remotevideoplayer-vehicle-signals-scenes` | 12 个车辆 Manager、约 90 个 getter、logcat 正则、场景 hold/once/冷却、高灯联动 |
| 壁纸与远端媒体 | `remotevideoplayer-wallpaper-video` | 系统壁纸引擎设置、`WallpaperBridge`、`VideoWallpaperService`、远端视频/图片/股票/摄像头 |
| 授权与动态载荷 | `remotevideoplayer-license-payload` | VIN/指纹/签名、`core.enc` AES-GCM + `InMemoryDexClassLoader`、更新检查、密钥盒 |
| 音频与手势 | `remotevideoplayer-audio-gesture` | 多音区 `audioZoneSwitch`、车外喊话、TTS、MediaPipe 握拳手势 |
| 卡片内容与网络拓扑 | `remotevideoplayer-content-cards-network` | 卡片/宠物/股票/新闻/美食/星座/TV/上传服务、全部硬编码端点、assets 构成 |
| 对我们的复用清单 | `remotevideoplayer-reuse-checklist` | P0/P1/P2：displayPolicy 验证、远端屏 WM、车辆信号补键、HDB、权限协议 |
| 类索引与命令 | `remotevideoplayer-class-index-commands` | 关键类表、ADB/logcat/`content call` 速查、prefs/文件位置 |

> 完整原始报告作为附件：`content/files/general/20261224/remotevideoplayer_v2026.12.24_完整拆解_20261224.md`。  
> 反编译源码快照仅存私有仓 `18045282605/avatr06-surge` 的 `third_party/remotevideoplayer/`，不随公开仓分发。

## 3. 最值得注意的风险

1. `displayPolicy` 只发 disable，没有恢复逻辑；进程被杀后是否停在 disable 状态必须实车验证，不能照抄。
2. `KeepAliveProvider` 无权限 exported：任何应用可 `content call` 读授权/解锁状态、调试日志、冷启动主进程。
3. 明文 `HDB_KEY` + 内嵌 HDB DEX + 默认 `127.0.0.1:5555`，构成应用内静默安装链。
4. 云端动态 DEX 在拥有 `WRITE_SECURE_SETTINGS`、`READ_LOGS`、24 条车辆权限的进程内执行。
5. `SecretKeyBox` 的 AES key/IV 硬编码，可解密高德 key；`usesCleartextTraffic=true`。

## 关联

- 远端屏：`remotevideoplayer-remote-screen-projection`
- 复用清单：`remotevideoplayer-reuse-checklist`
- 安装链：`remotevideoplayer-adb-hdb-install`