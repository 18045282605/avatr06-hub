---
id: hmi-version-matrix
title: 版本谱系与真机装机台账
module: hmi
type: reference
tags: [HMI, 版本, 装机, 台账]
summary: vc361 至 vc367 的包字节与 SHA 前 8 一览，含 vc364 字体崩溃禁装、vc366 S0 帧与 vc367 真机修复点，装机只认 SHA 不认 versionCode。
source: 工程线回执与设备记录
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/hmi/20261213/vc366_s0.png, content/files/hmi/20261213/vc366_s1.png]
---

# 版本谱系与真机装机台账

| 版本 | 内部号 | SHA256 前 8 | SHA1 前 8 | 备注 |
|---|---|---|---|---|
| vc361 | 2.31.72 | `05E73D98` | — | 可用 |
| vc362 | 2.31.73 | `A4C39EA3` | — | 可用 |
| vc363 | 2.31.74 | `96E09919` | — | S1 字标去除 |
| vc364 | 2.31.75 | `5B0DAA9D` | — | **res/font ttf 崩，禁装** |
| vc365 | 2.31.76 | `7559E429` | `1289077F` | 字体回退版 |
| vc366 | 2.31.77 | `C03ED91B` | `293D9AD2` | S0/S1 双帧定型帧采集版 |
| vc367 | 2.31.78 | `33e92b4e` | `ed0ce887` | **当前在车**，40,433,430 B |

## vc367 修的是什么

`OverviewActivity.kt` 290–293：

```kotlin
externalReady = forceReady || VehBus.ready
```

根因：原判定挂在调试 extra `forceReady` 上，真机上恒 `false`，导致踩 READY 后镜头压回 S0、不切 S1。改成或运算后真机一次过。

## 台账纪律

- 包身份用 SHA，不用 versionCode（§47）：同一 vc 可能是别条线出的包。
- 装前 `dumpsys package` 复读 versionCode + lastUpdateTime，与令牌记录不符立即停手。
- 装后把设备端 `base.apk` 拉回做 SHA256 全等 —— 这是标准动作。
- 打完包装完机 / 传完 CDN 后立即删本地 APK 与临时包，不囤历史版本。

## 相关张

- `vc366_s0.png`（正前低趴车 + 车后 A/R 大字标 + 星环竖排字符 + 倒影）
- `vc366_s1.png`（左上窄粗钟 08:19 + 大封面唱片环 + 夜航歌词条 + dock 卡）
