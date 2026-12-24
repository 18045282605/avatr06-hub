---
id: remotevideoplayer-audio-gesture
title: remotevideoplayer 音频与手势：多音区 audioZoneSwitch、车外喊话、TTS 与 MediaPipe 握拳
module: music
type: reference
tags: [remotevideoplayer, CarAudioRouter, MultiZoneManager, OutsideTalkManager, HighBeamTalkService, 车外喊话, MediaPipe, 握拳手势]
summary: CarAudioRouter 反射 MultiZoneManager/MultiZonePolicyManager 做跨应用音区切换；OutsideTalkManager 用 16k 单声道 + 底部麦克风 + 啸叫抑制/噪声门做车外喊话；MediaPipe 握拳手势经 24 帧窗口触发音乐。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. `CarAudioRouter`

反射类：

- `com.huawei.hosauto.audio.audiozone.MultiZoneManager`
  - `getOutCarAudioZoneId()`
  - `getTargetAudioZoneByDisplayId(int)`
  - `getAudioZoneIdByPkg(String)`
- `com.huawei.hosauto.audio.audiopolicy.MultiZonePolicyManager`
  - `audioZoneSwitch(int fromZone, int toZone, String pkg, int uid)`

能力：

- `discoverZones()`：默认音区 0、车外喇叭、各屏幕音区、本包音区；
- `routeTo(zone)`：从当前音区切，失败从 0 切；
- `routePackageToZone(pkg, uid, zone)`：可替其他应用切音区（日志 `替 <pkg>(uid <uid>) 切到音区...`）；
- 初始化日志会打印 `音区API探测: switch=..., outCar=..., byDisplay=..., byPkg=...`。

## 2. `OutsideTalkManager`（车外喊话）

- 采集：`AudioRecord`，16,000 Hz、PCM 16-bit、单声道；优先选底部麦克风（`setPreferredDevice`）；
- 播放：`AudioTrack`，16,000 Hz、PCM 16-bit、单声道，`USAGE=1` / `CONTENT_TYPE=1`；
- 含 `HowlSuppressor`（啸叫抑制）与 `NoiseGate`（噪声门）；
- 先切车外音区再建 player；失败会回退默认音区并打日志；
- 日志会打印当前音区、输出设备、路由是否成功。

## 3. `HighBeamTalkService`

- 配置键 `highbeam_talk_enabled`，存 `RemoteVideoPlayerPrefs`；
- 广播：`com.example.remotevideoplayer.HIGHBEAM_TALK_START/STOP`；
- FGS type `0x80`（microphone）；
- 监看 `HighBeamWatcher`，高灯状态变化时调 `OutsideTalkManager` 启停车外喊话；
- `HighBeamWatcher`：反射 `LightManager` 订阅 + logcat 正则 `IsHighBeamOn` / `IS_HIGH_BEAM_ON` 兜底，2 秒轮询。

## 4. TTS 与媒体外放

- `SmartSceneActions` 使用 `com.huawei.hiai` 的 `TextToSpeech`，队列化 `ttsPending`、按音区 `ttsPendingZone` 播报；
- 支持动作：`speak_text`、`outside_talk`、`media_outside`（`MediaOutsideManager`）、`media_inside`、`media_pause`、`media_next`；
- `SystemMediaOutsideRouter` 负责系统媒体外放/回座舱；
- `CarAudioFocus` 在远端视频中处理音频焦点 duck。

## 5. 手势音乐

- `FrontCameraFistWatcher`：Camera2 前视/车内摄像头取帧，选合适分辨率；
- `FistGestureDetector`：MediaPipe `GestureRecognizer`，模型 `assets/gesture_recognizer.task`（7.99 MB），`RunningMode.LIVE_STREAM`，`numHands=2`，阈值 0.5（远距）/0.35（近距），目标 `Closed_Fist`；
- 24 帧滑动窗口 + 时间去抖；
- `FistMusicTriggerService`：FGS type `0x42`（camera + mediaPlayback），把手势映射成音乐动作；
- `SoundEffects` 手势条件 ID：`gesture_inside_fist`、`gesture_inside_palm`、`gesture_inside_point`、`gesture_outside_fist`、`gesture_outside_palm`、`gesture_outside_point`。

## 6. 音效体系

- `CarSoundEffectService`：每 250ms/1.5s/5s 轮询，结合 logcat 正则与 API 条件触发音效（详见 `remotevideoplayer-vehicle-signals-scenes`）；
- `SoundEffects`：管理主开关、音效开关、循环、区域（inside/outside）、阈值、手势映射；
- 内置 `assets/sounds/*.wav` 26 个；`SoundDownloadActivity` 打开 `suocheyinxiao.cn` 下载；
- 完整条件与动作由云端 `SfxApi` 提供，基础包用 `assets/sfx_trial.dex`。

## 7. 复用建议

- 多音区路由比单纯音频总线切换更完整，适合我们做“车外提示音/欢迎语/后排独立音区”；
- `OutsideTalkManager` 的 16k 单声道 + 底部麦克风 + 啸叫抑制/噪声门可直接作为车外喊话起点；
- 远光灯联动 + 握拳手势是低成本高感知的交互，可先做单点验证。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 车辆信号与场景：`remotevideoplayer-vehicle-signals-scenes`
- 复用清单：`remotevideoplayer-reuse-checklist`