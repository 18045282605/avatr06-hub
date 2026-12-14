---
id: music-device-contract
title: 音乐模块对接约束（六条硬规则）
module: music
type: guide
tags: [音乐, 接口, MediaSession, 契约]
summary: 音乐线只做播放内核、只经 MediaSession 对外，桌面全屏页由 HMI 自绘；封面必须落本地文件，未知一律报 UNKNOWN 不许用 0 或残留值冒充，冷启出声 ≤800ms。
source: 交给音乐线_接口约束
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/music/20261213/music-line-interface-constraints.md]
---

# 音乐模块对接约束（六条硬规则）

一句话：**音乐线只做播放内核，桌面里的全屏音乐页我们自己画。** 已做的全屏页留着当视觉参考，框架不进包。

## 必做三件

1. 常驻 `MediaSession`
2. 本地封面缓存
3. 冷启出声 ≤800 ms

**不做**：自己的全屏 Activity、自己的桌面卡片、自己的转场动画 —— 这三样归 HMI，做了会撞车。

## 六条硬约束

1. **只走 MediaSession，不自造广播**
   - `setMetadata`：`title / artist / album / artUri / duration`
   - `setPlaybackState`：`state / position / speed / actions`
   - `setActive(true)` 必须调
   - 任何"发个自定义广播给桌面"的方案，不接。

2. **封面必须落本地文件**：给绝对路径或 `content://` URI。只在内存留 Bitmap 的，桌面读不到，等于没有。

3. **未知一律报 UNKNOWN**：读不到网络、没授权、解码失败 → 上报明确 code，桌面显示「—」。**禁止用 0、空串、上一首残留值冒充** —— 这条最容易变成"看着有歌其实没歌"。

4. **只开五个动作**：`play / pause / next / prev / seek`。不开自定义 Intent、不开 AIDL 私有接口。

5. **音频焦点要显式**：被导航播报打断时 Duck 或 Pause，并在 `playbackState` 里体现。静默停（界面还显示在播）算 bug。

6. **冷启 ≤800 ms 出声**：从点击到第一帧音频的时间差。我方转场是 1000 ms，声音不能晚于画面落位，否则观感是"点了没反应"。

## 交三件

| 件 | 内容 |
|---|---|
| 1 | MediaSession 字段对照表：字段 / 取值示例 / 未知时填什么 |
| 2 | 封面缓存目录结构 + 一条实取路径（真实文件，能 `ls` 到） |
| 3 | 冷启出声耗时一行：两个时间戳 + 差值 |

回执每轮第一行写段号，后面按「改了什么 / 证据 / 实测数字 / 异常与怀疑 / 没做成的事 / 下轮建议」六段写。

## 与 HMI 的咬合点

- 桌面读 `MediaController`，音乐页视觉全部在 WebView 里画，两条线唯一的接口就是 MediaSession。
- 音乐页相机参数与打断判据见「音乐 · 音乐页 1000ms 一镜参数表」与「音乐 · 飞行打断三档判据」。
