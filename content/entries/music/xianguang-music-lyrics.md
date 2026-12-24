---
id: xianguang-music-lyrics
title: 弦光音乐与歌词：通知监听、仪表 MultiMedia 日志与四级歌词来源
module: music
type: reference
tags: [弦光, Xianguang, 歌词, MusicAccessService, MediaSession, MultiMedia, LRC, QRC, Visualizer]
summary: 弦光用通知监听拿 MediaSession，再叠仪表 com.huawei.ivi.hwmultidispctrlsvc 的 MultiMedia:I restoreMultiMediaLyricItemData 日志与 QQ/网易云/汽水接口；支持 LRC/YRC/KRC/QRC、OpenCC 简繁与 5 种歌词动效。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 7. 音乐、通知监听与歌词

### 7.1 播放器识别

`MusicAccessService` 是 `NotificationListenerService`，接收所有应用通知并维护 `MediaSession`；`MusicRepository` 负责：

- 读取当前活跃的 MediaSession，监听 `PlaybackState`、`MediaMetadata`、`MediaSession` 事件；
- 播放器包名识别：
  - QQ 音乐车机：`com.tencent.qqmusiccar`
  - 网易云车机：`com.netease.cloudmusic.hwcar`
  - 汽水车机：`com.luna.music.car.yinwang`
- QQ 音乐车机版会丢 `METADATA_KEY_TITLE/ARTIST/ALBUM/DURATION`，所以用 `PlaybackState` 的 `EXTRA_METADATA` 与通知正文字段兜底提取；
- `PlaybackClock`：用 `PlaybackState` 的 position + updateTime + 播放倍率 + 本地单调时钟做平滑插值，暂停/seek/缓冲时校正；歌词高亮和倒计时都基于这个时钟，而不是直接用系统 `currentTimeMillis`。

### 7.2 歌词四级来源

**第 1 级：MediaSession 里自带**

从 `MediaMetadata` 的 extras 和通知 extras 中找键名：

- 原文：`lyrics`、`lyric`、`lrc`、`yrc`、`krc`、`qrc`，以及含 `lyric` 且含 `text/content/data` 的包名键；
- 翻译：`tlyric`、`*.tlyric`、`*_tlyric`，含 `translat` 且与 lyric/lrc 相关的键；
- 解析格式包括 LRC、YRC、KRC、QRC，以及纯文本。

**第 2 级：仪表日志（核心发现）**

`CarLyrics` 监听系统包 `com.huawei.ivi.hwmultidispctrlsvc`，只抓 `MultiMedia:I`：

```text
logcat -b main -v threadtime -v epoch -T 1 --uid=<uid[,uid]> -s MultiMedia:I
```

命中的日志行：

```text
<epoch秒.毫秒> <pid> <tid> I MultiMedia: restoreMultiMediaLyricItemData: {"timestamp":12345,"lyric":"当前行\n下一行"}
```

- `timestamp` 是当前歌曲播放位置（毫秒），`lyric` 用 `\n` 分隔，第一行是当前行，第二行是预览/下一行；
- 校验：`position 0..Integer.MAX_VALUE`，文本 ≤4096 字符；
- 当前行合法性：`start <= position+1.2s` 且 `position-start <= 30s`；如果歌曲身份未确认放宽到 10 秒；
- UID 处理：这个服务通常跑在 user 0，但也可能出现在座舱用户，所以把 `uid % 100000` 和原始 uid 同时传给 `--uid=`；
- 只在“当前选中的播放器是 QQ 音乐车机版，且没有拿到本地/在线词时间轴、且正在播放”时启用；日志异常每 5 秒重连；
- 拿到整行后与已有 LRC 按时间合并成 live lines；本地/在线歌词若已有逐字时间轴则优先保留，不被日志覆盖。

**对咱们的意义**：这条比 lrclib 在线查词更底层、更即时，且不依赖网络；只要阿维塔车机里同样运行 `com.huawei.ivi.hwmultidispctrlsvc`，QQ 音乐播放时执行一次 `adb logcat -s MultiMedia:I` 就能验证有没有这条 JSON。如果有，直接做我们的歌词源，几行代码就能拿到“当前行 + 下一行 + 毫秒位置”，不必等媒体元数据。

**第 3 级：车机播放器接口**

`PlayerLyrics` 按包名分派：

| 播放器 | 接口 | 说明 |
|---|---|---|
| QQ 音乐车机 | `https://u.y.qq.com/cgi-bin/musicu.fcg`；辅助 `https://c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg` | `qrc=1` 取 QRC；QRC 解不开/无逐字时用普通 lyric；按歌曲 MID 搜详情；优先逐字（word timing）结果，再比对标题/歌手/专辑/时长（±2.2s） |
| 网易云车机 | `https://music.163.com/`：`api/song/detail/`、`api/search/get`、`api/song/lyric?lv=-1&tv=-1&yv=-1` | 优先 `yrc`，回退 `lrc`；带 `tlyric` 翻译 |
| 汽水车机 | `https://beta-luna.douyin.com/luna/h5/seo_track?device_platform=web&track_id=<id>` | 读 `seo_track.track` 与 `lyric.content`，可带 `translations`；UA 为 `Xianguang/1.76.10 (star-ring lyrics)` |

缓存：`LruCache<String, PlayerLyrics.Result>` 最多 12 首；`LyricTrack.cacheKey()` 用包名、mediaId、标题、歌手、专辑、取整时长组成，避免同名翻唱串词。歌名/歌手比较会做 NFKC、去零宽空格、大小写不敏感，并把歌手按 `/、,，&＆` 拆开做包含匹配。

**第 4 级：纯文本降级**

只有纯文本时按行/时间戳均分或由 `TimedLyrics` 生成近似时间轴，仍可逐行高亮，但没有逐字动效。

### 7.3 歌词格式与处理

`TimedLyrics` 统一输出：

- `Line { startMs, endMs, text, words[] }`
- `Word { text, startMs, endMs }`
- `hasWordTiming()`
- `indexAt(position)`、`withTranslation()`、`simplified(chinese, title)`

支持：

- LRC：一行多时间戳 `[00:12.34][00:18.00]歌词`、1/2/3 位小数秒、乱序行排序、增强格式（`<mm:ss.xx>` 词时间）、纯文本兜底；
- YRC（网易云）：`[start,duration](wordStart,wordDur,0)字` 逐字格式；
- KRC（酷狗）、QRC（QQ）：`[start,dur]` 或 `[start,dur,0]` 逐字；QRC 由 `QrcDecoder` 做 3DES + 自定义 S-box + zlib 解压；
- 翻译合并：按时间轴对齐；
- 简体转换：OpenCC 资源（`assets/lyrics/opencc`）在本地转换，不联网；
- 多行归一：`NebbiaLyricLayout` 处理词组分组、强调、错落排版，最多 7 个 block，支持中英混排、RTL、星环小高度布局。

### 7.4 渲染

`MusicOverlayView` + `LyricCanvas`：

- 一个独立全屏 View，绘制在星环壁纸之上；
- 5 种动效：`float`（漂浮）、`smooth`、`glass`（玻璃高光）、`glitch`（故障+镜头绑定抖动）、`liuguang`（流光）；
- 当前行逐字高亮、下一行预览、翻译行、行间淡入淡出、随播放暂停冻结；
- 背景自适应模式：从壁纸/封面取色，自动调文字描边/阴影/模糊遮罩（日间/夜间分开）；
- 支持分屏：TERRAIN 舞台时歌词占右半，地形占左半；
- `LyricBeatMonitor`：需要节拍时才打开 `Visualizer`；
- 典型 60fps 刷新，帧间隔约 17ms；暂停后缓慢降帧，不做后台空转。

### 7.5 音频会话定位与频谱

`PlaybackSession` 解决“系统允许多个媒体，但 `Visualizer` 要指定 sessionId”的问题：

- 执行 `dumpsys audio`，扫描 `AudioPlaybackConfigurations` 中的 `AudioPlaybackConfiguration` 行；
- 找 `state:started` 且 `usage=USAGE_MEDIA` 的配置，提取 `sessionId:`；
- 5 秒缓存，避免每帧跑 shell；
- 如果 4 秒内拿不到有效 session 或指定 app 标记为受保护，降级用 `Visualizer(0)` 设备混音；降级 60 秒内不再反复尝试；
- `LyricBeatMonitor` 用 `Visualizer` 的 FFT/波形回调生成 `MusicSpectrum.Frame`：8 个频带、kick/snare 事件、beatAt、整体强度；再通过 `SET_MUSIC_FRAME` 发给 `:star_ring`；
- `WorkshopAudio` 另算一套 FFT/onset，`SonicAudio` 算 14 个频带（SUB/BASS/…/DENSITY/ENERGY）与鼓点/流星触发，驱动 TERRAIN/SONIC 的起伏与陨石。

## 关联

- 总览：`xianguang-1-77-24-dissection`
- 复用清单：`xianguang-reuse-checklist`
- 全部命令速查：`xianguang-class-index-commands`
