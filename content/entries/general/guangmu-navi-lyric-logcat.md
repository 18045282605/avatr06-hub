---
id: guangmu-navi-lyric-logcat
title: 光幕座舱导航/红绿灯、歌词媒体与音频频谱的 logcat 接口
module: general
type: reference
tags: [光幕座舱, logcat, 红绿灯, 导航, TMC, 车道, 歌词, MultiMedia, MetaDataCallback, MultiDisplayDataManager, MusicCardManager, MediaSession, 音频频谱]
summary: 光幕座舱用 READ_LOGS 抓四条日志流：华为地图导航（hudManeuverId/distRemain/hudLanes/TrafficLightCountdown）、仪表歌词（MultiMedia/MetaDataCallback）、音频频谱（audiocontrol.spectrum.data/asd_out_fwk）、车门；叠加 MDSM flag=272 与 MediaSession 原生歌词，LrcSyncEngine 去重并估算行时长。
source: 光幕座舱（先锋版）v1.0.0 完整拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md]
---

## 1. 导航 / 红绿灯（LogcatNaviMonitor，2117 行）

命令：

```bash
logcat -b main -T 1 -v brief -e 'onUpdateNaviInfo curPathId|onUpdateTMCLightBar cardInfo:|hudManeuverId|distRemain:|setHwLightBarItem:|sendNaviRoadSpeedMsg|sendNaviCameraMsg|clearNaviFacilityArray|routeReminTime|hudLanes|onHideNaviLaneInfo|TrafficLightCountdown|NAVI_START|NAVI_END|exitNavi|fromMessage=stopNavi|setNaviMode = 0|setNaviMode = 1|getMapGuideState state: 0|quitNaviReset|quitRouteReset|HorizonNaviHb'
```

关键正则（完整表见报告 §8.2）：

| 正则要点 | 字段 |
|---|---|
| `hudManeuverId\s*=\s*(-?\d+)` / `updateHudData: hudManeuverId=(-?\d+)` | `hudManeuverId` |
| `maneuverID=(-?\d+)` / `nextManeuverID=(-?\d+)` / `nextDist=(-?\d+)` / `nextRoadName='([^']*)'` / `exit='([^']*)'` | 当前/下一动作、距离、路名、出口（2s 冷却） |
| `(?:dist|time|totalDis)=...` / `routeReminTime(\d+)` / `remainDistMeters`（浮点） | 剩余距离 3s 过期、时间、总里程 |
| `routeRemainLightCount=(-?\d+)` | 剩余红绿灯数 |
| `setHwLightBarItem: [...]` + `(-?\d+), length: (\d+)` | `tmcSegments` 拥堵带 |
| `"speed_":\s*(\d+)` | 限速 |
| JSON `{"distance_":..,"name_":..,"type_":..}` | 服务区（type：0 收费/2 服务区/3 停车区等） |
| JSON `"distance_"`/`"speed_"`/`"type_"` | 测速/违章摄像头 |
| `hudLanes\s*=\s*\[([^\]]*)\]` | 车道掩码（最多显示 12 条） |
| `"lightInfo":{"countDown":..,"dir":..,"status":..,"waitNum":..}(,"linkId":..)?` | 红绿灯 |

- 暖启动 30s；心跳 `HorizonNaviHb` 15s；看门狗 20s/20s/3s；退出防抖 7s；同 `linkId` 状态记忆 25s；权限重试 15s、重连 3s。
- **红绿灯状态**：深色 `1|2`→红 `#FF3B4E`；`3|6|8`→黄 `#FFB300`；其它（4/5）→绿 `#00E676`。浅色 `#E52238`/`#D98200`/`#00A854`。有效条件 `countDown>0 || waitNum>0` 且 `0≤status<7 || status==8`。
- **方向 `dir`**：`1=直行 2=左转 4=右转 8=掉头左 16=掉头右`；`SEC_STRINGS[200]`（`0s..199s`）、`WAIT_STRINGS[21]`（`等0轮..等20轮`）。
- 输出 `HorizonNaviState` 27 字段（TBT/ETA/车道/红绿灯/TMC/限速/摄像头/服务区/拥堵提示）。

## 2. 歌词与媒体

| 来源 | 接入方式 |
|---|---|
| MDSM 多屏元数据 | `MultiDisplayDataManager.init(ctx, cb)` → `subscribeMetaData(MetaDataCallback, flag=272)`；JSON 需同时含 `lyric` 与 `timestamp` |
| 华为音乐卡片 | `IntelligenceApiManager.getMusicCardManager()` → `MusicCardCallback.onMediaInfoChanged/onPlayStateChanged/onPlayStatusChanged/onLyricChanged/onRemoveInfo`；`PlayLyric` 反射 `getLyric/getLyrics/getCurLyric/getCurrentLyric/getLyricContent/getContent/getText/getLrc` |
| 标准 MediaSession | `NotificationListenerService` + `MediaSessionManager.getActiveSessions`；监听 playback/metadata/extras/sessionEvent；extras key 含 `lyric`/`lrc`（忽略大小写） |
| logcat | `logcat -b main -T 1 -v brief -s MultiMedia:I MetaDataCallback:I HorizonLyricHb:I *:S`；取行内 JSON 的 `lyric`、`timestamp`；来源 `MultiMedia`（restoreMultiMediaLyricItemData）/`MetaDataCallback`（updateMetaData） |

**LrcSyncEngine**：`STALE_LYRIC_GUARD_MS=8000`、`STALE_TIMESTAMP_GAP_MS=15000`；LRC 时间标签 / 歌手分隔 / 制作人员过滤 / 去括号正则；动态语速 `clamp(滚动时长×0.84,1200,6200)ms`，无时间戳 `clamp(字数×195+550,1300,5200)ms`；单行 clamp(1200,8000)；按 歌名+歌手+专辑 签名防串歌。

**天气**：`content://com.huawei.android.weather/weatherInfo` → `https://api.open-meteo.com/v1/forecast?latitude=..&longitude=..&current=temperature_2m,weather_code&timezone=auto` → LocationManager/Geocoder 兜底；15min 缓存。

## 3. 音频频谱（LogcatAudioSpectrumMonitor）

```bash
logcat -b main -T 1 -v brief -s auto_audio_hw:I asd_out_fwk:I HorizonSpecHb:I *:S
```

- `audiocontrol.spectrum.data=` 后 12 个 CSV dB（-140..0）；静音阈值 -78 / -98 dB；EMA 峰值保持 0.45 升 / 0.03 降。
- `asd_out_fwk` 行解析 `L = <db>`、`R = <db>`；-28..-1 映射，静音 -48，过期 2.2s，窗口 1.5s。
- 输出 `AudioSpectrumFrame` 供流光条与 HUD 律动。

## 4. 车门日志兜底（LogcatDoorMonitor）

命令 `logcat -T 1 -v brief -e '(?i)(onDoorStatusChanged|rearDoorStatus|setBackDoorStatus|setDoorStatus|Cabin_Door_IsOpen|DoorStatus)'`；暖启动 `-d -t 600`；`zone=4` 为尾门；位掩码解四门；`true/open/opening` 开。
