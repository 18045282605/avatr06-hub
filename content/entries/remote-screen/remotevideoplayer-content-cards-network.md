---
id: remotevideoplayer-content-cards-network
title: remotevideoplayer 内容卡片、宠物、上传服务与全部网络端点
module: remote-screen
type: reference
tags: [remotevideoplayer, 卡片, 股票, 新闻, 高德, 宠物, codexpet, UploadService, 网络端点]
summary: 应用包含时钟/胎压/续航/媒体/MV/TV/股票/新闻/美食/星座/歌词/宠物/Web 卡等远端内容，并内置 8080 局域网上传服务；硬编码端点覆盖 wp/style/update.vertidrama.com、codexpet.xyz、高德、腾讯行情、CCTV、xzw 等。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. 远端内容/卡片形态

| 类别 | 实现/数据源 |
|---|---|
| 时钟/仪表 | 主界面/远端浮窗 `clockWm`、`dashboardWm` |
| 胎压/续航/里程 | `TireCard`、`MileageCard`，窄条 `tireNarrowWm`/`mileageNarrowWm` |
| 媒体卡/MV/TV | `MediaCardPlayer` + 云载荷 `MvApi`/`TvChannelsApi`；TV 有远端与中控两套 |
| 歌词 | `MusicNotificationService`（通知监听/MediaSession）+ 云载荷 `LyricsApi` |
| 股票 | 腾讯行情实时 + 分时/K 线，`RemoteStockActivity` |
| 新闻 | CCTV 新闻联播视频/栏目 |
| 美食 | 高德 POI + IP 定位 |
| 星座 | `xzw.com` 运势页 |
| 宠物 | `codexpet.xyz` 社区下载 + 本地 spritesheet |
| Web 卡 | 可配置 URL/本地 HTML，`webCardWm` |
| 摄像头 | 前视/车内多路预览，`RemoteCameraActivity`/`camFrontWm`/`camIncarWm` |

## 2. 宠物模块

- `Pet`/`PetCatalog` 接口在基础包，实现在动态载荷；
- `PetWebsiteActivity` 加载 `https://codexpet.xyz/zh/pets/`，注入 JS：
  - 隐藏 `.site-header`、`.changelog-fab`、`.visual-card-actions`；
  - 把宠物卡点击改为直跳 `https://codexpet.xyz/api/pets/<id>/download#<name>`；
  - 每 800ms 重新扫描 DOM；
- 下载宠物落 `files/pets/`，支持 `spritesheet.webp` 等；
- 内置 16 个宠物 spritesheet：`purple-crystal-xianji`、`princess-elephant`、`sunny-saur`、`lulu-capybara-2`、`samara-morgan`、`bellylaugh`、`doubao-4`、`xiaota3d` 等。

## 3. 上传服务

- `UploadService`（FGS `0x1`）启动 `UploadServer`（由动态 core 实现），默认端口 8080；
- `UploadNet.localIpAddress()` 枚举非 loopback、up 状态、IPv4 站点本地地址，兜底 `127.0.0.1`；
- 上传目录：`Environment.getExternalStoragePublicDirectory(DIRECTORY_DOWNLOADS)/RemoteVideo`；
- 成功/失败发 `com.example.remotevideoplayer.VIDEO_LIST_CHANGED` 广播；
- 通知栏显示 `http://<ip>:8080` 供手机上传。

## 4. 硬编码网络端点

| 地址 | 用途 |
|---|---|
| `127.0.0.1:5555` | 内置 adb / HDB 安装 |
| `192.168.69.6:13400` | 权限激活协议 |
| `192.168.69.6`、`192.168.69.21` | 车机/车端探测 |
| `https://wp.vertidrama.com` | `/license/check`、`/buy`、`/core/manifest`、`/track/install`、`/my?vin=`、`/disable?vin=&id=&reason=`、`/f?p=` |
| `https://style.vertidrama.com` | 样式/主题服务器 |
| `https://rvp-update.vertidrama.com/latest.json` | 更新检查（UA `RVP-Update/1.0`） |
| `https://codexpet.xyz` | 宠物站 |
| `https://suocheyinxiao.cn` | 音效下载站 |
| `https://restapi.amap.com/v3/geocode/regeo`、`/v3/place/text` | 高德逆地理/POI（key 由 `SecretKeyBox` 解密） |
| `http://ip-api.com/json/?lang=zh-CN`、`https://whois.pconline.com.cn/ipJson.jsp?json=true` | IP 定位 |
| `https://qt.gtimg.cn/q=`、`https://web.ifzq.gtimg.cn/appstock/app/fqkline/get`、`/minute/query`、`/kline/mkline` | 腾讯股票 |
| `https://vdn.apps.cntv.cn/api/getHttpVideoInfo.do?pid=`、`http://tv.cctv.com/lm/xwlb/index.shtml` | CCTV 新闻联播 |
| `https://www.xzw.com/fortune/%s/` | 星座运势 |
| `http://<本机 IP>:8080` | 手机上传视频 |

`SecretKeyBox`：AES/CBC/PKCS5，key `Rvp!2026Amap#Key`，iv `RemotePlayer#IV1`，`ENC_AMAP = 6cTjBi1agR93rnnh6IPVLbR0cWE9bcWrR4+kOOgkmtqz4DA+vBcr9sTBWejOVXug`。

## 5. Assets 构成（约 57 MB）

- `materials/` 497 项 36.38 MB（粒子、烟雾、水、魔法等纹理）
- `sounds/` 26 项 12.49 MB（中文语音提示、搞笑音效）
- `pets/` 16 项 11.73 MB（宠物 spritesheet）
- `preset_wallpapers/` 3 项 11.21 MB（ARCANE 10.79 MB + preview.gif）
- `gesture_recognizer.task` 7.99 MB（MediaPipe）
- `shaders/` 130 项、`styles/` 40 项、`models/` 8 项、`scripts/` 4 项
- 说明：显示它把整套场景/宠物/音效素材打进基础包，核心交互（歌词/MV/TV/宠物目录）则在动态载荷。

## 6. 风险与边界

- `http://` 端点无 TLS；`usesCleartextTraffic=true`；
- 高德 key 静态可还原；宠物/音效素材版权不明，只适合本地研究；
- `UploadService` 监听 8080 的鉴权/覆盖策略在动态 core 内，本轮未拿到 core.enc，需实车/抓包验证。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 壁纸与远端媒体：`remotevideoplayer-wallpaper-video`
- 授权与载荷：`remotevideoplayer-license-payload`