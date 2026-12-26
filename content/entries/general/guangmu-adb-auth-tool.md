---
id: guangmu-adb-auth-tool
title: 光幕座舱 ADB 一键授权工具（Windows/macOS）与 7 条授权命令
module: general
type: reference
tags: [光幕座舱, ADB授权, Wails, Go, READ_LOGS, SYSTEM_ALERT_WINDOW, RUN_IN_BACKGROUND, deviceidle, standby-bucket, allow_listener, RUN_ANY_IN_BACKGROUND]
summary: Windows PE 19MB / macOS universal 58MB 的 Go+Wails v3.2.0 一键授权工具，内置 ADB 37.0.3，执行 7 条 adb shell 命令将 com.avatr.horizon 设为日志/浮窗/后台/待机/通知监听全开。
source: 光幕座舱（先锋版）v1.0.0 完整拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md]
---

## 1. 工具形态

| 项 | Windows | macOS |
|---|---|---|
| 文件 | `光幕座舱ADB一键授权-Windows专用.exe` | `光幕座舱ADB一键授权软Mac专用.app/Contents/MacOS/avatr-adb-auth` |
| 大小 / SHA-256 | 19,060,224 B / `e8633a29728d19d4d362075aeeb061fda3c4b3f9704b7153ff688e416939c5cb` | 57,952,432 B / `d0a3f7b94a6aa5e3b3cea71d5027ee54f0660234e8f36e737f922d394ebdfc62` |
| 格式 | PE32+ x86-64 GUI | Mach-O universal（x86_64 + arm64） |
| 技术栈 | Go + Wails v3.2.0（前端内嵌 HTML/JS），内置官方 ADB 37.0.3 | 同 |

- 窗口标题 `光幕座舱 ADB 一键授权`；说明“光幕座舱 (com.avatr.horizon) 一键 ADB 授权工具（内置官方 ADB）”。
- Go 绑定 `main.AuthService`：`GetADBStatus / GetCommands / ListDevices / CheckPackageInstalled / RunOneClickAuth / RestartADBServer / ConnectWireless / DisconnectWireless / ServiceStartup`。
- 内部 `internal/adb.Manager`：`EnsureReady / RestartServer / ListDevices / IsPackageInstalled / RunAuth / ConnectWireless / DisconnectWireless / parseDevices / detectOutputError / configureCmd / runCmd`；内置二进制缺失时报“当前平台未内置 ADB 二进制文件”。
- 前端文案：`请先选择一台已连接的设备`、`命令执行超时 (`、`服务已重启`、`检测设备失败:`、`无线连接失败:`、`断开连接失败:`、`重启 ADB 服务失败:`、`请输入设备 IP:端口`。

## 1.5 官方仓库交叉验证（2026-12-26）

官方仓库 `https://gitee.com/cloudslook/avatr-horizon`（作者：塔界绝绝塔，抖音/小红书；MulanPSL-2.0；声明仅供学习、禁止商用）的 `docs/INSTALL.md` 提供的**手动 ADB 授权命令（备用）**与逆向结果逐条一致：

```bash
adb shell pm grant com.avatr.horizon android.permission.READ_LOGS
adb shell cmd notification allow_listener com.avatr.horizon/com.avatr.horizon.sdk.HorizonMediaListenerService
adb shell dumpsys deviceidle whitelist +com.avatr.horizon
adb shell cmd appops set com.avatr.horizon RUN_IN_BACKGROUND allow
adb shell cmd appops set com.avatr.horizon RUN_ANY_IN_BACKGROUND allow
adb shell cmd appops set com.avatr.horizon SYSTEM_ALERT_WINDOW allow
adb shell am set-standby-bucket com.avatr.horizon active
```

- 顺序与 UI 展示略有差异（官方备用顺序把 `allow_listener` 放第 2 条），但 7 条命令逐条相同，**完全确认逆向结果无误**。
- 官方说明「一键授权软件已经支持重启 app，一般无需手动重启」——印证我们在逆向中看到的授权后需杀后台重开的行为。
- 官方最新 release 为 `v1.0.0-beta2`（APK 名 `avatr-horizon-1-0-0-beta-2.apk`，zip 31.60MB，SHA-256 `fc4ca641...`），与本仓库拆解的「先锋版」（versionName 1.0.0 / versionCode 1，APK 23.4MB）不是同一构建；beta2 的 APK 二进制因 Gitee 需登录未下载，差异未比对。

## 2. 七条授权命令（按 UI 顺序）

| # | 标签 | 说明 | 命令 |
|---|---|---|---|
| 1 | 读取日志权限 (READ_LOGS) | 授权光幕座舱读取其他应用日志 | `adb shell pm grant com.avatr.horizon android.permission.READ_LOGS` |
| 2 | 悬浮窗权限 (SYSTEM_ALERT_WINDOW) | 允许光幕座舱显示悬浮窗 | `adb shell cmd appops set com.avatr.horizon SYSTEM_ALERT_WINDOW allow` |
| 3 | 允许后台运行 (RUN_IN_BACKGROUND) | 允许应用在后台持续运行 | `adb shell cmd appops set com.avatr.horizon RUN_IN_BACKGROUND allow` |
| 4 | 电池优化白名单 (deviceidle whitelist) | 加入系统电池优化白名单豁免 | `adb shell dumpsys deviceidle whitelist +com.avatr.horizon` |
| 5 | 活跃待机分组 (set-standby-bucket active) | 将应用待机分组设为活跃，减少系统限制 | `adb shell am set-standby-bucket com.avatr.horizon active` |
| 6 | 通知监听服务 (HorizonMediaListenerService) | 启用双重系统级绑定与歌词读取能力 | `adb shell cmd notification allow_listener com.avatr.horizon/com.avatr.horizon.sdk.HorizonMediaListenerService` |
| 7 | 允许任意后台运行 (RUN_ANY_IN_BACKGROUND) | 允许应用在任意后台状态下保持活跃 | `adb shell cmd appops set com.avatr.horizon RUN_ANY_IN_BACKGROUND allow` |

> 顺序按 Go 字符串表推断；UI 按返回的 `AuthCommands` 展示 7 步“已启用/未启用”，一键后显示完成步数（前端可见 `0 / 7`）。

## 3. 安装流程（教程原文要点）

1. OBD 线解锁车机 ADB（外部工具）。
2. USB ADB 安装 `avatr-horizon.apk`。
3. 按电脑系统运行对应一键授权，选择设备 → 一键授权 7 步。
4. 打开 App → 权限设置 → 检查“歌词通知监听”为已授权；若授权时 App 正在运行，杀后台重开。
5. 教程声明：仅供学习交流，禁止售卖和用于任何商业用途。

## 4. 额外能力

- 设备列表/选择、包安装检测（`com.avatr.horizon`）、重启 ADB 服务、无线 ADB 连接/断开（IP:端口）。
- 建议在 06 项目里把 7 条命令做成脚本/桌面工具的标准授权动作；`cmd notification allow_listener` 与 `READ_LOGS` 是关键，且需注意各 ROM 对 `cmd appops` 的限制。
