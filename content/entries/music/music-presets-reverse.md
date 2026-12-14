---
id: music-presets-reverse
title: 卡片矩形反解 PRESETS.music
module: music
type: note
tags: [音乐, 相机, 反解, 机位]
summary: 从 470×41 的占位卡矩形反解音乐页机位：四角射线全脱靶，「取四交点均值」被否，改用角窗等效视场；最终 a −1.5708 / e 0.2182 / z 0.7489，只算一次并缓存。
source: 反解记录 §四十九①
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/music/20261213/reverse-presets-music.md]
---

# 卡片矩形反解 PRESETS.music

## 输入（全部实测）

| 项 | 值 |
|---|---|
| 占位卡矩形 | 470×41 @ (2072, 1381)，右下 (2542, 1422) |
| 屏 | 2560×1440，aspect 16/9 |
| fov | 21°（纵），URL `fov=21` |
| 相机位置式 | `p = target + d·(cos e·sin a, sin e, cos e·cos a)` |
| d 来源 | `camR ? camR : radius/sin(fov/2)·1.02·zoom·punchK`；S0 走 `camR=10.400` |
| target | (0, 0.732, 0) |
| 包围球 | 球心 = target，`R = 2.7442` |
| S0 机位 | a −1.570796 / e 0.2182 / d 10.400 / z 1 / VO 0 / VOV 0.084 |
| 视锥偏移 | `setViewOffset(w,h,w·VO,h·VOV,w,h)`，VO clamp [0, 0.35] |

相机世界坐标 **p = (−10.153, 2.983, 0.000)**，球心距 L = 10.400，球的角半径 `asin(R/L)` = **15.300°**。

## 反解四步

1. **屏点 → 相机系射线**（含视锥偏移，等价 three.js 透视矩阵）。设 u = x/2560、v = y/1440、t = near·tan(fov/2)/z、半高 hh = 2t、半宽 ww = (16/9)·hh、左界 l = −ww/2 + VO·ww、上界 tp = t − VOV·hh，则

\[
x_c = l + u\,w_w,\quad y_c = t_p - v\,h_h,\quad \vec r = \mathrm{normalize}(x_c\hat R + y_c\hat U + near\hat F)
\]

2. **射线与球求交**：`b = oc·r`、`c = |oc|² − R²`、`Δ = b² − c`；Δ < 0 即脱靶，脱靶距离 `√(L² − b²) − R`。
3. **交点方位角 / 仰角**：\(\alpha = \operatorname{atan2}(r_x, r_z)\)、\(\varepsilon = \arcsin(r_y)\)；四射线取方位角圆均值、仰角算术均值。
4. **卡片角窗 → zoom**：角窗是"这一块屏幕内容换成整幅"的等效视场。

## 判

四角四条射线**全部脱靶** —— 因为 470×41 的卡在落位帧里只占 29.3% 宽 / 56.0% 高，四角根本不在车模包围球上。"取四交点均值"的方案因此被否，改用**角窗等效视场**求 z。

## 最终三值（4 位）

```
a = -1.5708    e = 0.2182    z = 0.7489
```

## 缓存口径

`PRESETS.music` 是常量，反解只做一次并写死在表里，**禁每帧计算**（每帧算射线求交会直接把帧预算吃掉）。
