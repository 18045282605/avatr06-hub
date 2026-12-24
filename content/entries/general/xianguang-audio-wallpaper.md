---
id: xianguang-audio-wallpaper
title: 弦光音频路由、车外喊话、锁车音效与壁纸视觉舞台
module: general
type: reference
tags: [弦光, Xianguang, 音频路由, 车外喊话, 锁车音效, WallpaperService, 壁纸引擎, TERRAIN, RAIN]
summary: 弦光按总线地址定向播放（bus302_external_system / bus0_media_out / input_bus_voice_recognition），用安全设置绑定华为壁纸引擎，并实现 TERRAIN/SONIC/RAIN 三套 GLES 舞台。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 8. 音频、车外喊话、锁车音效与外部音效

### 8.1 总线级音频路由

这套代码不靠 `AudioManager` 的高层“输出设备选择”，而是直接用 `AudioDeviceInfo.getAddress()` 找总线：

| 用途 | 总线地址 | 方式 |
|---|---|---|
| 车外音效 | `bus302_external_system` | `AudioTrack.setPreferredDevice()`，播前验证 `getRoutedDevice()` 的 address / `AudioDeviceInfo.TYPE_BUS` |
| 座舱外放（K 歌） | `bus0_media_out` | `AudioTrack.setPreferredDevice()` |
| 座舱麦克风 | `input_bus_voice_recognition` | `AudioRecord.setPreferredDevice()`，失败回退 `TYPE_BUILTIN_MIC` |

`ExternalSoundPlayer.findBusDevice` 还会反射 `AudioManager` 里隐藏的 `AudioDeviceAttributes`/`AudioPort` 构造路径做兜底。

### 8.2 车外喊话 / 无麦 K 歌

`ExternalTalkService`：

- 模式：`EXTERIOR`（车外喊话）与 `KARAOKE`（无麦 K 歌）；
- 车外：`AudioRecord(VOICE_COMMUNICATION)` 8 kHz 单声道 16bit，20ms 一帧；`ExteriorSpeechProcessor` 处理 → `AudioTrack` 到 `bus302_external_system`；
- K 歌：16 kHz、`PERFORMANCE_MODE_LOW_LATENCY`、输出到 `bus0_media_out`、优先 `input_bus_voice_recognition` 麦克风，音量可调；
- 播放前先写 15ms 静音轮询 `outputRouted()`，最多等 1.2 秒；路由不对直接失败，避免声音播到座舱；
- 系统效果：`AcousticEchoCanceler` 强制开；车外喊话再开 `NoiseSuppressor`，`AutomaticGainControl` 关闭（自己实现增益）；
- 输入路由校验：`AudioRecord.getRoutedDevice()` 必须是内置麦克风或 `input_bus_voice_recognition`；
- `ExternalTalkService` 在 `ACTION_SCREEN_OFF` 时停止，防止锁车后继续喊话；
- `ExteriorSpeechProcessor` DSP 细节：
  - 140 Hz 二阶高通去直流和低频嗡声；
  - 话音门限：语音保持 6 帧（120ms），门限 `max(135, 1.8*底噪)` / `max(220, 3.1*底噪)`；
  - 底噪自适应平滑 0.045/帧；
  - 最大增益 0.55，起音平滑 0.021、释放 0.045；
  - 输出峰值限制 14500，按峰值反算增益；
  - 反馈检测：25 帧（0.5s）检测到特定频率能量持续则增益压到 10%；
  - 最后再按用户音量百分比缩放，0% 直接静音。

### 8.3 锁车音效

- 可选项来自 `assets/lock_sounds`（内置 8 个左右 mp3/wav，如 `tuantuan`、`shinchan`、`netflix`、`mambo`、`yu7gt`、`delta`、`ahead`、`hellobike`）和 `assets/lock/voice_01..09.wav` 语音包；
- 用户还可导入自定义音效（上限 100 MB 源文件、解码 PCM 250 MB）；
- 触发逻辑见 6.6；播放走 `ExternalSoundPlayer` 的外放总线（锁车提示音）或 `RoutedSoundPlayer` 的座舱总线（部分场景）；
- 优先级防抖：直接轮询结果每 400ms 进一次，日志事件进二次确认；安装/更新后的旧日志不触发；有麦克风占用/通话时跳过自动播放。

### 8.4 左侧快捷面板

`ExternalSoundOverlayService` 在主屏左缘挂 56×140 的把手（按 2560 宽设备做 0.75–1.8 比例缩放），点开 560 宽面板，快捷开关包括：

- 歌词开关、星环屏开关、全屏壁纸开关、TERRAIN 开关、保留微地图开关、车外喊话开关；
- 外部音效快捷播放清单、音量/模式入口；
- 内嵌“状态提示”与授权提示。

它同时负责：
- 托管星环读数窗口（6.6 中的三个指标）；
- 托管星环充电动画窗口；
- 在星环全屏浮层出现时 `raiseStarOverlays()` 把上面两类窗口一起提权；
- 监听 `ACTION_SCREEN_ON`/`ACTION_USER_PRESENT` 恢复悬浮把手与星环显示。

### 8.5 在线音效与其他

- 在线音效库：`https://admin.bwpow.com:4000/` 的 `car-sound?keyword=&page=&page_number=&sort=created_at|download|play`，返回 `code=200,data.list[]`，每项有 `name,url,size,download_num,play_num`；
- 只接受 `uploads/audio/...` 且扩展名在 mp3/wav/m4a/aac/ogg/flac 内的路径；
- 下载校验 Content-Length；WAV 先 Range 取前 8KB 读头部时长；
- 在线壁纸页把 `haowallpaper.com` 装进 WebView，用 `WebMessagePort` + `blob-download.js` 把页面里的 blob 分块（192KB）传回原生保存，最多 512MB，30 秒空闲超时；只信任配置的 HTTPS origin。

---

## 9. 壁纸引擎、桌面场景与视觉舞台

### 9.1 中控壁纸引擎绑定

华为座舱把“动态壁纸引擎”放在安全设置 `com.huawei.dte.openecology.theme.wallpaperengine` 里，值是一个 JSON：

```json
{"packageName":"local.codex.videowallpaper","className":"local.codex.videowallpaper.VideoWallpaperService"}
```

`DesktopEngine` 的完整流程：

1. `ensureRegistered()` 写设置（需要 `WRITE_SECURE_SETTINGS`；否则打日志失败）；
2. `DteTheme.setWallpaper()` 反射 `com.huawei.hmsauto.intelligence.appmanager.theme.ThemeManager` 的 `setWallpaper(ComponentName, SetCallback)`，用 Proxy 传一个空回调；
3. 最多等 5 秒 `VideoWallpaperService.isDesktopBound()`；
4. 失败时看 `WallpaperManager.getWallpaperInfo()` 是否已经指向自己；
5. 亮屏/解锁后 `restoreAfterWake` 延迟 2.5 秒，最多试 3 次重新 attach；
6. `DteTheme.recover()` 可调 `recoverWallpaperEngine()` 做原厂主题恢复。

`VideoWallpaperService`：

- 实现 `WallpaperService`，`directBootAware=true`；维护多个桌面 Engine，`setStageMode()` 会把星环当前舞台模式同步给所有 Engine；
- 每个 Engine 创建 `WallpaperPlayback`，按当前 `VideoWallpaperService.stageMode` 渲染：
  - `WALLPAPER`：视频/图片/场景；
  - `TERRAIN`：OpenGL 音域地形；
  - `RAIN`：雨夜车窗；
- 桌面模式下在屏幕 10%–76% 高度区域内左/右滑切换壁纸；点按（位移小于滑动阈值的 28%）触发 `TerrainMeteors` 的陨石/涟漪；
- 支持自定义“华为主题场景包”（`SceneWallpaper` 识别 `PKGV`/`PKGM` 包，读 `project.json` 单层图片 + 水波纹参数），用 GLES 渲染。

### 9.2 壁纸库与桌面代理

`VideoLibrary`：

- 两套 Gallery：`DESKTOP` 与 `STAR_RING`；每套按 UUID 目录存 `media`、`thumbnail`、`metadata.json`；
- 去重靠 `sourceFingerprint`；
- 桌面图导入：大于 1920 缩到 1920；视频保存在本地；支持“跟随日/夜自动切换”的两套壁纸；
- 星环壁纸导入见 4.7；默认夜晚/白天各选一个 `starId`；
- `WallpaperAgent` 是可选外部代理：授权后把 32 字节 key（Base64URL 43 字符）和端口 49152–65535 存进 SharedPreferences，通过 `127.0.0.1:<port>` 的原始 TCP 发 key，读 1 字节（1=成功）触发 PC 端执行真实壁纸切换；`AgentAuthorizationProvider` 只允许 adb shell 调用。

### 9.3 三种视觉舞台

| 模式 | 入口 | 核心类 | 技术摘要 |
|---|---|---|---|
| 壁纸 | 星环视频壁纸/桌面壁纸 | `VideoLibrary`、`TextureVideoView`、`LoopingVideo`、`WallpaperPlayback`、`SceneWallpaperRenderer` | 硬件解码到 SurfaceTexture；桌面可叠加场景水波；星环三档裁剪 + 羽化 |
| 音域回响 TERRAIN | 星环/桌面“音域回响” | `TerrainRenderer`、`TerrainSurface`、`TerrainAnimation`、`TerrainGrid`、`TerrainPalette`、`TerrainAppearance`、`TerrainMeteors`、`SonicAudio`、`SonicRenderer`、`SonicSettings` | GLES30 地形网格随音频起伏；20 颗陨石 + 200 粒子 + 10 组涟漪；支持封面主色、主题循环、手动调色；`Sonic` 是 02 版预设（30fps、默认尺寸 150%、offset -23） |
| 雨夜车窗 RAIN | 星环/桌面“雨夜车窗” | `RainStageRenderer`、`RainStageSettings`、`RainLyricMask`、`RainLyricTiming`、`RainStrokeFont`、`NebbiaLyricLayout` | 三遍 GLES（城市背景、玻璃雨滴、墨迹笔画）；按播放时钟把歌词笔画当作“擦开雾气”的蒙版；支持单行/雾/雨/玻璃/手动墨色等设置；`RainStrokeFont` 读随包的笔画中线字库 |

其他视觉：

- `KamehamehaRenderer`：龟派气功式充电动画，SOC/100 驱动光束进度；
- `EnergyChargeAnimation` / `ChargeAnimationView`：上述 GL 渲染器的 View 包装与降级；
- `DesktopWebViewport`：桌面场景里的 WebView 区域坐标换算；
- `LoopingVideo`：MediaPlayer 循环播放与首帧黑帧规避；
- `TextureVideoView`：可跨窗口搬移且保持 SurfaceTexture 的播放 View。

### 9.4 设置 UI

`PreviewActivity` 是一个单页滚动设置台（`CarSettingsTheme`），分成多个卡片区：

- 中控壁纸 / 星环壁纸：图库、导入、裁剪、日/夜绑定、删除；
- 歌词与音乐：来源、行数、字体、颜色、背景自适应、动效、翻译；
- 视觉舞台：TERRAIN/SONIC/RAIN 参数、封面取色、循环主题、星环尺寸/offset；
- 星环读数：三个指标的位置（4px 步进）、字号/颜色/粗细/阴影、启用开关；
- 车外音效 / 锁车音效 / 充电自动动画；
- 能耗：行车/充电/哨兵/电池四页，历史记录回放，CSV/JSON 导出，标称续航设置；
- 权限与诊断：悬浮窗/通知/电池白名单/壁纸引擎状态、一键复制 ADB 命令、执行命令的日志回显；
- 功能更新：检查/准备/重启与回滚（仅官方构建）。

`SettingsPermissions` 负责申请运行时权限（通知、麦克风、媒体读取）并引导去设置页开悬浮窗、通知监听、电池白名单；`SettingsEnergy` 等是各分区渲染器。

## 关联

- 总览：`xianguang-1-77-24-dissection`
- 音频会话定位与频谱：`xianguang-music-lyrics`
- 全部类清单：`xianguang-class-index-commands`
