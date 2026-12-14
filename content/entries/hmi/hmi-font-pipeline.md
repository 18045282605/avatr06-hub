---
id: hmi-font-pipeline
title: 字体链路：可行路径与已判死路
module: hmi
type: spec
tags: [HMI, 字体, 时钟, 已判死]
summary: res/font 塞 woff2/ttf 会被 Minikin 拒载，圆胖体与 900 ultrabold 全部否掉；当前小钟仍是系统 condensed Bold 替代，assets + createFromAsset 这条链路尚未试过。
source: 字体实验记录 / 真机帧
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/hmi/20261213/vc366_s1.png]
---

# 字体链路：可行路径与已判死路

## 已判死

| 做法 | 结果 |
|---|---|
| `res/font` 打包 woff2 解出的 ttf（原始 22,464 B / 规范化后 19,016 B） | 被 Minikin 拒载，`NotFoundException`，运行时直接回落系统字 |
| 圆胖体 Baloo 2 / Fredoka / Nunito 900 | 观感不对，否 |
| 900 ultrabold + 描边模拟 | 描边把笔画糊成一团，否 |
| Compose 默认字体的数字钟 | 太细太规整，否 |

## 现状

- S1 左上小钟目前是 **sans-serif-condensed Bold** 替代，没有 1:1 复刻 Barlow Condensed ExtraBold。
- 字标 / 星环 / 时钟的统一目标是以 AVATR 官方海报的几何无衬线为基准（见「通用 · AVATR 品牌海报基准」）。
- 参考帧 `vc366_s1.png`：左上窄粗钟 `08:19`，与字标同一套笔画粗细。

## 还没试过的唯一一条

`assets/` 放字体文件 + `Typeface.createFromAsset()` 运行时加载。

- `assets/web/` 侧已有现成 woff2 可用（`barlowcond_800.woff2` 22,464 B、`archivo_black.woff2` 18,604 B、`anybody_x125_900.woff2` 12,956 B 等 10 个），WebView 里能正常渲染，说明字形本身没问题，卡的是 Android 原生 Typeface 那条通路。
- 若 `createFromAsset` 也被拒，就只剩「自绘 Path 描字形」和「按需渲染成位图缓存」两条，代价都明显变大。

## 结论

字体是**观感项里最贵的一项**：能走通就一次到位，走不通不要反复试字体文件，直接接受系统 condensed Bold 并把字号/字距调到位。
