---
id: remotevideoplayer-adb-hdb-install
title: remotevideoplayer 内置 adb 与 HDB 静默安装链：libadb.so、directinstallhdb5.dex 与第三方解锁标记
module: general
type: reference
tags: [remotevideoplayer, 内置adb, libadb, HDB, directinstallhdb5, 静默安装, AdbRescue, 第三方APK]
summary: remotevideoplayer 通过内置 libadb.so 连 127.0.0.1:5555，push 明文 HDB 密钥与内嵌 directinstallhdb5.dex，调 com.huawei.appinstaller.car 静默装 APK；隐藏手势 + third_party_unlock.flag 控制第三方安装许可。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. `AdbShell`

- 二进制：`nativeLibraryDir/libadb.so`（5,142,600 B，ELF PIE 可执行文件，非 JNI 库）；APK 设置 `extractNativeLibs=true`。
- `isAvailable()`：文件存在且 `canExecute()`。
- 默认超时 20,000 ms；封装 `version`、`devices -l`、`connect`、`disconnect`、`pair`、`shell`、`push`、`pull`、`kill-server` 等。
- 默认目标 `127.0.0.1:5555`。
- `connectAndWait()`：两轮 `connect`，每轮 5 次×400ms 轮询 `devices`；失败 `killServer()` 后重试。
- 报错提示：`adbd 没在 127.0.0.1:5555 上监听？先在 adb 控制台点「连接」，或插电脑跑一次 adb tcpip 5555`。

## 2. `SilentApkInstaller`

| 常量 | 值 |
|---|---|
| 默认端口 | `127.0.0.1:5555` |
| HDB 密钥 | `codex_hdb_key_20260816`（明文） |
| 安装器包 | `com.huawei.appinstaller.car` |
| 远端 DEX | `/data/local/tmp/directinstallhdb5.dex` |
| 远端 APK 前缀 | `/data/local/tmp/annie_install_` |
| 提交等待 | 12,000 ms |
| 版本轮询 | 30,000 ms |

流程：

1. 校验 adb 可用、APK 存在；
2. 解析 APK 包名/版本码，取当前 userId；
3. `adb push <apk> /data/local/tmp/annie_install_<ts>.apk`（timeout 240s）；
4. `releaseDex()` 把 Java 里硬编码的 Base64 字符串解成 `directinstallhdb5.dex`，`adb push` 到 `/data/local/tmp/directinstallhdb5.dex`（timeout 60s）；
5. 执行：

   ```text
   CLASSPATH=/data/local/tmp/directinstallhdb5.dex app_process /system/bin \
     DirectInstallHdb5 <apk> <currentUserId> com.huawei.appinstaller.car codex_hdb_key_20260816
   ```

6. 等约 12 秒，检查 `helper_rc=0` 与安装后版本；
7. 清理 DEX 和临时 APK。

这与外层 `avatr_app_v1.exe` 的 HDB 直装同源（同一个 DEX 名、安装器包、密钥）；说明该链路在阿维塔 06 上可用。

## 3. 隐藏 ADB 自救入口

`MainActivity` 隐藏手势（3 秒内）：

1. 点某控件 10 次；
2. 点另一控件 3 次；
3. 再点第一个控件 3 次。

解锁后写 `RemoteVideoPlayerPrefs` 的 `debug_adb_rescue_unlocked=true`，之后点一下直接进入 `AdbRescueActivity`。

`AdbRescueActivity` 能力：连接 `127.0.0.1:5555`、adb 版本/设备列表、shell、推包、`AvatrPermissionEnabler.runFullFlow()` 激活权限、读 VIN、安装 APK。

## 4. 第三方 APK 安装标记

`AdbRescueActivity` 的按钮「允许安装第三方 apk」调用 `MainActivity.setThirdPartyUnlock()`：

- 写/删 `files/third_party_unlock.flag`，内容 `third-party-apk-unlock\n<timestamp>\n`；
- `KeepAliveProvider.call("getUnlock")` / `getLicense` 把 `unlocked` 返回给电脑端安装器；
- 电脑端安装器据此决定“只允许装灵动屏”还是“允许安装任意第三方 APK”。

这补充了旧报告“exe 只是通用装车工具”的判断：车机端可以主动打开第三方 APK 许可。

## 5. 风险

- 明文 HDB 密钥 + 内嵌可执行 DEX，任何拿到 APK 的人都能复用；
- 默认监听 5555 时，本机其他应用若能用 adb 协议即可装包；
- 隐藏手势不是安全边界，只是 UI 隐藏；
- 自更新链路 `UpdateChecker` → `UpdateInstallReceiver` → `SilentApkInstaller` 可无人值守安装新包。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 权限协议：`remotevideoplayer-permission-protocol`
- 类索引与命令：`remotevideoplayer-class-index-commands`