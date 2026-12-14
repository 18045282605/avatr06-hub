---
id: hmi-build-verify
title: 编译打包与 HDB 直装验收口径
module: hmi
type: guide
tags: [HMI, 装机, HDB, 构建, 验收]
summary: 车机无 car_service、adb install 被 installpolicy 拦，唯一装机通道是 DirectInstallHdb5 喂 12 号用户；包身份只认 SHA，不认字节数，装前 dumpsys 复读、装后拉回 base.apk 比对。
source: 工程线回执 / 验包清单 / 真机实测
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/hmi/20261213/package-verification-checklist.md]
---

# 编译打包与 HDB 直装验收口径

## 环境事实（先钉死，别每次都试一遍）

- 真机 `R3258H241597`，product `ICHU3200E16-ADV`，sdk 31，abi arm64-v8a，主屏 2560×1440 / density 426，副屏 `cluster_panel` 4032×284@320。
- 活跃用户是 **12**。`pm` / `am` / `input` / `settings` / `appops` 全部要加 `--user 12`，不带就操作到 0 号用户（那是没人看的空壳）。
- **没有 car_service**，车辆信号只能走 `VehBus` 或读屏，别指望 CarPropertyManager。
- **没有 `adb install`**：`installpolicy=4` 会让 install 直接返回 ABORTED。

## 装包唯一通道

```bash
adb push directinstallhdb.dex /data/local/tmp/
adb push app-debug.apk /data/local/tmp/
adb shell "CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 /data/local/tmp/app-debug.apk 12"
```

四行回执里认 `params` / `installer` / `write-called` / `commit-called`。**成功标志是出现 `commit-called`**，前三行出现不代表装上了。

## 三条验包铁规

1. **包身份只认 SHA**。曾出现两个 APK 字节数完全相同（45,061,058）而 SHA 不同 —— 字节数从来不是身份。回执双记 SHA256 前 8 与 SHA1 前 8。
2. **versionCode 不作身份凭证**（§47）。同一 vc 可能是别条线出的包，必须对 asset 哈希。
3. **装前复读、装后拉回**。装前 `dumpsys package com.avatar06.overview` 复读 versionCode + lastUpdateTime，与设备令牌记录不符立即停手；装完把设备端 `base.apk` 拉回本地做 SHA256 全等比对，这是标准动作，不是可选项。

## 构建侧两个坑

- 宝宝机 `caroverview/sdk` 是 Mount Point，C: junction 下 AGP 删中间文件会失败。改用物理路径 `E:\车机工程\carwork\caroverview` 并加 `--no-daemon` 跑 gradle。
- 只编不装也是交付项：`-Pabi=arm64-v8a` 出包后只报字节 + SHA，不许顺手装到设备上占窗口。

## 三轮硬闸（每轮验收都要过）

| 闸 | 判据 |
|---|---|
| 屏 | `wm size` = 2560×1440、`wm density` = 426 |
| 帧 | 截图实测 2560×1440，不是被 letterbox 压过的 |
| 时 | `am start -W` 的 TotalTime 只是下限，真实首帧要录屏数 |

## 当前在车上的包

vc367 / `2.31.78`：40,433,430 B，SHA256 前 8 `33e92b4e`，SHA1 前 8 `ed0ce887`。修的是 `OverviewActivity.kt` 290–293 的 `externalReady = forceReady || VehBus.ready`。
