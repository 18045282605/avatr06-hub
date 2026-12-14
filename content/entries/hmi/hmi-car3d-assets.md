---
id: hmi-car3d-assets
title: 3D 车模资产与材质贴图清单
module: hmi
type: asset
tags: [HMI, 3D资产, glTF, 材质]
summary: 车模以 car_full.glb 为主资产、interior_v1.glb 作内饰，材质只引用两张贴图；atlas 在真源里出现 0 次，光照贴图路线已判不可用。
source: glTF 源包 / car_full.html 资源引用
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/hmi/20261213/avatr06-car-model-gltf-source.zip]
---

# 3D 车模资产与材质贴图清单

## 真源实际引用的资源

`car_full.html` 里 `atlas` 出现 **0 次**，全篇只引用 4 个资源：

| 资源 | 用途 |
|---|---|
| `../model/car_full.glb` | 车体主资产 |
| `../model/interior_v1.glb` | 内饰（低模时代没有，设置页机位因此判过不合格） |
| `../model/tex/E12_shadow_2k.png` | 2K 接地阴影 |
| `../model/tex/M_E16_LOGO_BaseColor.png` | LOGO 基色 |

包围球半径 `R = 2.7442`，球心等于相机 `target`（0, 0.732, 0），保守盒 4.95 × 2.00 × 1.78 m。

## 光照贴图路线已判死

学习线产出过 4 张 `§83_lightmap_*_2048_linear.png` 与 3.2 MB 顶点 UV remap 表，逐张量直方图：

| 文件 | min | max | 均值 | 非零灰阶 |
|---|---|---|---|---|
| boli | 0 | 69 | 0.0760 | 20 |
| chechuangboli | 0 | 69 | 0.0869 | 20 |
| chepai | 0 | 66 | 0.1483 | 17 |
| jiaotiao | 0 | 57 | 0.0233 | 8 |

动态范围只有 8–20 个灰阶、最高 69/255 —— 这是 **UV 占用/覆盖图，不是光照图**，接进任何材质都不会产生明暗层次。所以不是"最后一步没接进包"，而是产物物理含义与观感无关。

## 资产接入规矩

- 大文件走 assets 首启复制 + 版本化原子替换，不要每次启动从 assets 直读。
- GLB 压缩与 LOD 与包体预算绑在一起看：包已到 40 MB 量级，再加资产要先算余量。
- 材质参数（车漆六种配方、清漆、橘皮噪声、环境贴图强度）见渲染线裁决存档。
