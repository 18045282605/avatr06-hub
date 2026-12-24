---
id: remotevideoplayer-license-payload
title: remotevideoplayer 授权与动态载荷：VIN/指纹/签名校验、core.enc AES-GCM 与 InMemoryDexClassLoader
module: general
type: reference
tags: [remotevideoplayer, LicenseGate, IntegrityCheck, DeviceFingerprint, PayloadStore, CoreLoader, core.enc, 云授权, 动态DEX]
summary: LicenseGate 以 VIN + 设备指纹 + librvpsec.nativeSign 到 wp.vertidrama.com 校验并保存 AES-GCM 授权；PayloadStore 下载 core.enc，CoreLoader 用 AES-GCM 解密后 InMemoryDexClassLoader 加载 CoreImpl（API 6）。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. 授权（`LicenseGate`）

| 项 | 值 |
|---|---|
| 校验 | `https://wp.vertidrama.com/license/check` |
| 购买 | `https://wp.vertidrama.com/buy` |
| 参数 | `vin`、`serial`（可选）、`fp`、`sig` |
| 超时 | 8,000 ms |
| 响应 | `ok`、`serial`、`token`、`code`、`error` |
| 硬拒绝 | `not_found`、`revoked`、`vin_mismatch`、`fp_mismatch` |
| 本地存储 | `files/.rvp_lic` + `license` SharedPreferences |
| 本地加密 | AES-GCM；key = `SHA-256("rvp-license-v1|" + android_id)` 前 16 字节；随机 12 字节 IV 前置 |

激活前检查：`IntegrityCheck.isTrusted()` → `VirtualDevice.isVirtual()`（拒绝模拟器）→ VIN 非空 → serial ≥8 位 → 云端 check。`restoreByVinAsync()` 可凭 VIN 找回本机授权。

## 2. 完整性（`IntegrityCheck`）

- 固定 `RELEASE_CERT_SHA256 = d232d67013edf5ef671197b48334fa76b7e035049b8b39ab5d40d341b1bd8786`；
- 与 APK 证书 SHA-256 完全一致；
- 激活和拉载荷前都校验，签名不符直接拒绝并打日志“APK 签名不是官方 release 证书，拒绝激活/拉载荷”。

## 3. 设备指纹（`DeviceFingerprint` + `librvpsec.so`）

```text
fp = SHA-256("rvp-fp-v1|" + android_id + "|" + Build.getSerial() + "|" +
             Build.BOARD + "|" + Build.BRAND + "|" + Build.DEVICE + "|" +
             Build.HARDWARE + "|" + Build.MANUFACTURER + "|" + Build.MODEL + "|" +
             Build.PRODUCT)
sig = nativeSign(fp)   // librvpsec.so
```

`nativeSign` 为 JNI 导出 `Java_com_example_remotevideoplayer_DeviceFingerprint_nativeSign`，密钥不在 Java 层。

## 4. 动态载荷（`PayloadStore` + `CoreLoader`）

| 项 | 值 |
|---|---|
| 清单 | `https://wp.vertidrama.com/core/manifest?vin=&serial=&fp=&sig=` |
| 字段 | `ok`、`version`、`key`（Base64 32 字节）、`sha256`、`url` |
| 本地路径 | `files/core/core.enc` |
| 检查间隔 | 6 小时（21,600,000 ms） |
| 写入 | 下载校验 SHA-256 → `.tmp` → `fsync` → `rename` |
| 解密 | AES/GCM/NoPadding：前 12 字节 IV，key 为 `Base64.decode(key)` 的 32 字节 |
| 加载 | `InMemoryDexClassLoader` 加载 `com.example.remotevideoplayer.core.CoreImpl` |
| API 校验 | `coreApi.apiVersion() == 6` |

`CoreApi` 接口：`LyricsApi`、`LyricsCtlApi`、`MvApi`、`TvChannelsApi`、`PetCatalog`、`DvrApi`、`SfxApi`、`MediaCardPlayer`、`WebAudioFeed`、`SfxZoneRouter`、`LyricsSettingsApi`。

**基础模式**：无 `core.enc` 时 `CoreLoader.core()` 返回 null，歌词/MV/TV/宠物/媒体卡等走 NOOP；`trialSfx()` 仍会加载 `assets/sfx_trial.dex` 的 `SfxApiImpl` 提供试用音效。`devDexCandidates()` 在正式包返回空数组（开发 dex 加载关闭）。

## 5. 密钥盒（`SecretKeyBox`）

```text
AES/CBC/PKCS5Padding
key = "Rvp!2026Amap#Key"
iv  = "RemotePlayer#IV1"
ENC_AMAP = "6cTjBi1agR93rnnh6IPVLbR0cWE9bcWrR4+kOOgkmtqz4DA+vBcr9sTBWejOVXug"
```

`amapKey()` 运行时解密得到高德 API key。静态硬编码，可还原；复用时应换 key 并改为服务端下发。

## 6. 更新与上报

- 更新：`https://rvp-update.vertidrama.com/latest.json`，UA `RVP-Update/1.0`，支持 Range 续传；`UpdateInstallReceiver` 安装。
- 安装上报：POST `https://wp.vertidrama.com/track/install`（JSON）。
- 资源/设备接口：`https://style.vertidrama.com`、`/my?vin=`、`/disable?vin=&id=&reason=`、`/f?p=`。

## 7. 安全启示

- 签名锁死 + VIN/设备指纹绑定 + 原生签名，防重打包能力强；
- 但云端动态 DEX 运行在高权限进程，服务端/密钥失守影响极大；
- 若要抄这套架构，需要补：密钥管理系统、载荷签名/防降级、更细的权限隔离、离线降级策略。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 清单与权限：`remotevideoplayer-manifest-security`
- 复用清单：`remotevideoplayer-reuse-checklist`