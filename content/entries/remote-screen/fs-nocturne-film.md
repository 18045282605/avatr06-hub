---
id: fs-nocturne-film
title: 夜曲 NOCTURNE｜远端屏情绪短片 v2（雨夜 → 光廊 → 破晓，一镜到底）
module: remote-screen
type: spec
tags: [远端屏, 情绪价值, NOCTURNE, 一镜到底, 雨夜, 光廊, 破晓, Saira, 概念短片]
summary: 远端屏情绪主方向第二版。程序化逐帧渲染的 14 秒、4032×284、60fps 一镜到底：雨夜一滴雨唤醒整条街 → READY 光弧 → 城市高架光廊与 86 → 破晓 06:12。取代浮光 LUMINA v1。
source: 用户方向确认（情绪展示台优先，流程与氛围由设计方定）+ 已授权灵感素材 006 + 本轮程序化渲染
files: [content/files/remote-screen/20261214/nocturne-master-4032x284.mp4, content/files/remote-screen/20261214/nocturne-preview-2016x142.mp4, content/files/remote-screen/20261214/nocturne-poster-4032x284.png, content/files/remote-screen/20261214/nocturne-contact-sheet.png, content/files/remote-screen/20261214/nocturne-type-specimen.png]
status: ready
created: 2026-12-14
updated: 2026-12-14
---

# 夜曲 NOCTURNE｜远端屏情绪短片 v2

> 主方向已由 [驭光 SURGE v3](fs-surge-film.md) 继承（2026-12-14）：氛围与母题沿用，横向卷动改为随车速的纵向光场，并按真机分区改为偏仪表形态。本条保留为过程稿。

## 1. 一句话

**把一整夜开成 14 秒。** 镜头从雨夜街道出发，只前进、不切镜，穿过城市高架的光廊，在破晓停下。远端屏是展示台，驾驶信息只是路过。

## 2. 叙事节拍

| 时间 | 画面 | 文字 | 情绪 |
| --- | --- | --- | --- |
| 0.00–0.70 | 黑场淡入，雨丝；一滴雨从画面中心落下 | — | 安静 |
| 0.70–2.35 | 雨滴触地：闪光 + 三道涟漪；发丝地平线自中心向两端射出脉冲，焦外灯光随脉冲逐个醒来 | — | 被唤醒 |
| 1.20–2.90 | 雨夜街道稳态，镜头缓推 | `AVATR 06` / `21:47` / 晚上好 · 雨夜 18°C | 私密、陪伴 |
| 2.90–5.25 | 镜头加速；顶部光弧自中心向两端画出，高光扫过；雨势减弱；光廊顶棚从右侧滑入 | `AVATR 06` / `READY` / 夜路有光 | 被迎接 |
| 5.90–9.40 | 城市高架光廊：顶棚灯带与灯杆按节奏掠过，路灯被速度拉成光带；湿地面映出数字倒影 | `86` km/h（0→86 滚动）+ 地平线量程 | 力量释放 |
| 9.40–10.60 | 顶棚尾端向左滑出，天色由夜转晨，路灯熄灭 | — | 释放 |
| 10.60–13.30 | 破晓：晨空渐变、晨雾、太阳与湿路粼光；镜头减速 | `P · AVATR 06` / `06:12` / 早安 · 晴 12°C | 从容、完整 |
| 13.35–14.00 | 淡出到黑，首尾黑场可循环 | — | 闭环 |

## 3. 视觉语言

- **配色**：夜 `#03050a → #10182a` + 琥珀 `#ffb45a` + 冷白；光廊顶棚 `#020306` + 冷白 `#e8f1ff`；晨 `#0e1630 → #1f2c58 → #4d4478 → #e98f72 → #ffc590`。UI 文字只用白色分级，零强调色。
- **光**：边缘带亮环的焦外圆盘；湿地面逐行错位镜像 + 纵向拖影；只让亮部溢出的光晕；胶片颗粒与暗角。
- **母题**：一条发丝地平线。开场是唤醒脉冲，行驶时是量程，副标出现时在副标处断开。
- **运动**：镜头只前进不切镜（世界带约 11700px）；文字由光擦入擦出（横向运动模糊 → 清晰）；光斑被速度拉长时是软边胶囊，不是椭圆。

## 4. 版式与字体

| 角色 | 字体与字阶 | 说明 |
| --- | --- | --- |
| 主角数字（时间） | Saira Variable wdth 125，116 / 500 | 宽体、方弧、平切 |
| READY | Saira wdth 125，62 / 500，字距 +.50em | — |
| 车速 | Saira wdth 125，150 / 600 | 两位等宽格，右对齐，滚动时不抖 |
| 微标签 | Saira wdth 125，20 / 400，字距 +.42em | `AVATR 06`、`P · AVATR 06` |
| 副标 | 中文 Noto Sans SC 300 + 拉丁 Saira，30 / 400，字距 +.20em | 骑在发丝地平线上，线在文字处断开 |

字体文件：`render/assets/fonts/saira-latin-standard-normal.woff2`（SIL OFL-1.1，许可同目录）。通过 FontFace 的 `stretch: 125%` 锁定宽体轴。

## 5. 规格（回填 `nocturne-spec.md` 的 TBD）

| 项 | 冻结值 |
| --- | --- |
| 画幅 | 4032×284（14.197:1），不缩放、无留白 |
| 帧率 / 时长 / 帧数 | 60fps / 14.00s / 840 帧（`frame_00000`–`frame_00839`） |
| 渲染 | Edge headless + CDP，`canvas.toDataURL('image/png')`，deviceScaleFactor=1 |
| 确定性 | 所有随机量固定种子，`renderFrame(t)` 是 t 的纯函数 |
| 编码 | libx264 High，yuv420p，bt709，crf 16（母版）/ 17（预览），+faststart，无音轨 |
| 体积 | 母版 7.9MB、预览 2.2MB；母版受预览站单视频 10MB 上限约束（crf 13 的 12.1MB 超出，降为 crf 16） |
| 是否循环 | 是，首尾均为设计黑场 |
| 是否音频 | 无 |

## 6. 实现与重跑

- `render/nocturne-film.html`：入口。可拖时间轴，`?t=3.2` 定格，`#play` 循环播放。
- `render/nocturne/core.js`：常量、镜头、时间线、字体、文字精灵。
- `render/nocturne/world.js`：天空、焦外、路灯、光廊。
- `render/nocturne/ground.js`：湿地面、雨、涟漪、光弧、地平线、收尾。
- `render/nocturne/main.js`：合成。
- `render/nocturne-specimen.html`：字体样张。
- `render/capture-film.mjs`：逐帧截取。

重跑：

```powershell
node render/capture-film.mjs --all --out out/nocturne-frames
ffmpeg -framerate 60 -i out/nocturne-frames/frame_%05d.png `
  -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" `
  -c:v libx264 -preset slow -crf 16 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart -an nocturne-master-4032x284.mp4
```

## 7. 验收结果

| 编号（`nocturne-spec` §2） | 结果 |
| --- | --- |
| F-01 分辨率 | PASS，4032×284 |
| T-01 帧数 = 时长 × FPS | PASS，840 帧 / 14.00s / 60fps |
| T-02 无缺帧 | PASS，PNG 序列 00000–00839 连续 |
| T-04 / T-05 首末帧 | 设计黑场（淡入淡出），与「首帧不黑」口径不同，属循环取舍 |
| TY-01 字体真实加载 | PASS，探针：100px 下 `0` 宽 81.1（SairaWide）vs 66.6（SairaNorm），wdth 轴生效；Noto Sans SC 已加载 |
| TY-02 无 fallback | PASS，中文与拉丁均按指定字体渲染（抽帧目检） |
| V-07 避免仪表盘风格 | PASS，无刻度弧、无指针、无密集读数 |
| 编码目检 | 抽 2.2 / 7.6 / 12.2s 帧，无色带、无块状伪影、文字边缘清晰 |
| E-05 远端屏实机播放 | 未做 |
| E-03 逐像素 ΔE | 未做 |
| A-* 音频 | N/A，本片无音轨 |
| 部署预检 | PASS，母版 7,857,782 字节 ≤ 预览站单视频 10,485,760 字节上限 |

## 8. 与既有条目的关系

- 取代 `fs-lumina-emotional-film`（浮光 LUMINA v1），后者保留为过程稿。
- 灵感来自台账 006 `fs-inspiration-rain-night-glass`。
- `nocturne-spec.md` 的 TBD 由本条 §5 回填，该文档保留为过程稿。
- 工程 spec 的铁律（背景层 ≤2、禁 backdrop-filter、对比度 ≥10:1、字重 300–500）不适用于本概念片；工程化需要降级版，见台账 §4.5。
- **主控裁决（2026-12-14，审美验收口径）**，与 `design-aesthetic-criteria` §5 一致：
  - 「唯一 1px 内高光母题」与「禁粒子」对本片**不生效**：光弧、雨丝、涟漪、溅水、粼光等粒子与装饰性发光物**允许使用**，工程化时**不需要降级**。
  - 胶片颗粒、暗角、bloom 三层收尾**允许使用**。
  - **强调色**：允许出现，但只能一瞬（如模式切换的瞬间），必须贴合底色、不得割裂，**不可常驻**。本片现状为 UI 全冷白、琥珀只在场景中，符合该规则。

## 9. 已知边界

- 无音轨。
- 概念片，不是实车可运行的 UI。
- 微字（20px）在手机上不可读，需桌面或大屏观看。
- 视频首尾为黑场，缩略图需另配封面（`nocturne-poster-4032x284.png`）。
