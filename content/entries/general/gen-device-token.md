---
id: gen-device-token
title: 设备令牌与 MuMu 争用排程
module: general
type: reference
tags: [通用, 设备, 排程, MuMu]
summary: MuMu 的 16416/7555/5556/16384 四个端口指向同一实例（android_id ae4050f9），不存在真正独占设备；取证前必须在设备令牌文件领令牌，两条线同抢会互杀进程。
source: 设备令牌_16416.md
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/general/20261213/device-token-16416.md]
---

# 设备令牌与 MuMu 争用排程

## 事实

- MuMu 的 `16416 / 7555 / 5556 / 16384` 指向**同一个实例**，`android_id = ae4050f9`。以为分了四个设备分给四条线，实际是一个。
- 症状：`Killing 7475:com.avatar06.overview (adj 0) ... from pid 7666`，随后 uid 2000 把 HomeActivity 拉起。两条线同时装包/强停，互相把对方的前台杀掉。

## 令牌制

- 取证前先在 `设备令牌_16416.md` 领令牌，写明用途与预计占用时长。
- 工程线在跑就排它后面，不许抢窗口拍图（曾只抢到 14 秒窗口，图全废）。
- 装包前 `dumpsys package` 复读 versionCode + lastUpdateTime，与令牌记录不符立即停手。

## MuMu 其它已知

- x86 MuMu 能跑百度车机版 arm64 包，前提是**首次启动同意免责声明**。
- MuMu 视口会被 letterbox 压扁，`Override 2560×1440` 不生效 —— 所有"看起来比例不对"的截图先怀疑这条，别急着改布局。
- MuMu 里装了 `com.baidu.naviauto`，探测时别当成 ADS。

## 排程原则

一条线占设备时，另几条只做不占设备的事（改代码、算参数、写文档）。占设备的活必须串行，不许"我就跑一下"。
