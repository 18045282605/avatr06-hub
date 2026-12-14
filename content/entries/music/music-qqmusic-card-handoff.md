---
id: music-qqmusic-card-handoff
title: QQ音乐 3.18 卡片接入交接包：改包线判死，桥接线待上车
module: music
type: reference
tags: [音乐, 卡片, QQ音乐, 交接包, 签名]
summary: 五层约束下的卡片接入工程：重签名改包被 carmediaui 签名白名单判死，官方包加桥接 App 已出成品，只差一次上车验收；附服务端取证与 85 条知识库。
source: 2026-12-13 QQ 音乐卡片工程交接包
status: ready
created: 2026-12-13
updated: 2026-12-13
files:
  - content/files/music/20261213/handoff_qqmusic_card_20261213.zip
---

# QQ音乐 3.18 卡片接入

附件：`content/files/music/20261213/handoff_qqmusic_card_20261213.zip`（125 个文件，37.65 MB）。

这是**后续要改的项目**，不是已完成项。改包线已判死，桥接线等车机在线验证。

## 五层约束（互相冲突才难）

1. Dock「融合智能」媒体卡要显示 QQ 音乐，并且能暂停、切歌、拖进度。
2. 车上必须是 3.18 新版界面，老包界面不要。
3. 云屿 CloudIsle 随速调音要保留。
4. 每日推荐、听书要正常加载。
5. 不许 root。

冲突点：让卡片认你和让内容侧认你，要的是同一个东西——腾讯签名，但两处判定逻辑完全不同。

## 两道门

| 门 | 谁在查 | 查什么 |
| --- | --- | --- |
| 第一道 | DTE `MediaControlConfigManager` | 媒体包名有没有权限 |
| 第二道 | carmediaui `AppWhiteConfigManager` | 车上那个包的签名是否在腾讯官方白名单 |

## 路线 A：改包（判死）

- 已做到：3.18 官方包注入 `classes7.dex` / `classes8.dex`，新界面保留、云屿调音生效；补齐腾讯删掉的华为 DTE 集成；日志过第一道门，`notifyMediaInfoInner` 与 `updateMusicCardMap` 全通。
- 死在第二道门：`CarMediaUI: AppWhiteConfigManager com.tencent.qqmusiccar is fake`。判定在 `o8/b.smali`，取 `GET_SIGNING_CERTIFICATES` 比对官方证书，不等即 fake；`isSysApp` 与 `debug` 两个豁免口都走不通；白名单走受 signature 保护的 ecologicalProvider。
- 结论：**非 root 下，重签名改包永远上不了卡片，这是安全边界不是代码问题。** 不要重试。

## 路线 B：官方包 + 桥接 App（成品已出）

思路：敲门的人和签名的人不必是同一个 App。

- 车上装官方 3.18，签名合法，过第二道门，界面与调音原生。
- 另装普通 App `com.cloudisle.cardbridge`，用通知使用权读官方 QQ 的 MediaSession。
- 反射调 `IntelligenceApiManager.notifyMediaInfo` / `notifyPlayState`，载荷 `bundleName` 写 `com.tencent.qqmusiccar`。
- 第一道门按载荷包名判定不查签名，第二道门查的是车上官方 QQ 的签名，两道全过。
- 服务端已定点：`notifyMediaInfo` / `notifyPlayState` **不校验调用方 uid 与所报包名的对应关系**，uid 只用来算 userId（=12）；唯一门槛是 `checkMediaVoicePermission` 的纯字符串比对。

产物 `03_桥接方案/build/cardbridge.apk`，24,973 字节，SHA-256 `00ad4ba2593d926b…`。

## 上车第一件事与判据

```text
cd 05_部署与验收
powershell -ExecutionPolicy Bypass -File .\install_cardbridge.ps1
```

脚本会推送、HDB 直装到 user 12、授通知使用权、拉起、清日志、提示播一首歌、抓四条判据。

| 日志 | 含义 | 下一步 |
| --- | --- | --- |
| `has permission` + `notifyMediaInfoInner` | 卡片链路打通 | 调接管时序 |
| `no permission` | 云控名单里没有 QQ | 换车或换策略再试 |
| 抛 `SecurityException` | Binder 层另有权限 | 核 `IIntelligenceApiService$Stub.onTransact` |

这一条验完，项目方向就定了。

## 三个尾巴

| 问题 | 现状 |
| --- | --- |
| 每日推荐、听书转圈 | 已定因：换签名后内容侧降级，仅重签也空白；可疑点 `libostar.so` 的签名读取 |
| 沉浸歌词导致状态栏与 Dock 发黑 | 未收尾，`tune_src/Immersive.java` 三档与 QQ 栏色互抢 |
| 改过导航栏后闪屏 | 未收尾，怀疑 `setNavigationBarContrastEnforced` 与反复设透明色互触发 |

后两个只存在于改包线；走桥接线官方包不动代码，这两个 bug 自动消失。

## 大件与工具链

- 三个关键 APK 不进包，直链与 SHA-256 在 `离线大件索引.md`：`v19.apk`、`old30157.apk`、`qq318_official.apk`。
- 编译在云主机（无 javac 用 ECJ，无 smali.jar 用 smali-2.5.2）；装车唯一通道是 HDB 直装。
- `patch.keystore`（口令 `android`，alias `patch`）已被 carmediaui 判 fake，只用来签普通 App，不要再去签 QQ。

## 知识库

`10_知识库/` 有 SQLite 全量 1.3MB、卡片线 85 条逻辑导出、`kb.py`。`sealed` 表 21 条是整车其他线的判死清单；卡片线自己的判死清单在 `01_根因定论.md` 第六节，那份才是「别重试」目录。

## 指派

- 主控：本项目整体挂起，等车机在线；离线轮次不排。
- 渲染线：不改这个工程，避免和远端屏渲染器混在一起。
- 素材线：不碰，签名与授权素材不宜公开扩散。
