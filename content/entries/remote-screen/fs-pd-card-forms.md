---
id: fs-pd-card-forms
title: 远端屏 P/D 档卡片形态（1208 版）
module: remote-screen
type: note
tags: [远端屏, 布局, 卡片, 档位]
summary: 远端屏在 P 档用三张长卡并排、D 档收成 v2 版信息条；P 档 4032×284 已实测：整条为单张满幅圆角卡（圆角 50、安全边距 0、无可见卡缝），内容区三段的左右边界与文字基线均落在 1px 内。
source: draw_remote 系列脚本产出 + 本次 4032×284 扫边实测
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/remote-screen/20261213/remote-screen-p-gear-v3-long-card.png, content/files/remote-screen/20261213/remote-screen-d-gear-v2.png, content/files/remote-screen/20261213/remote-screen-p-gear-v3-render-4032x284.png, content/files/remote-screen/20261213/remote-screen-p-gear-v3-diff-x16.png]
---

# 远端屏 P/D 档卡片形态（1208 版）

## 结论

三版都是脚本直绘，不进 App、不依赖 WebView：

- `draw_remote.py` → 1208 初版
- `draw_remote_v2.py` → v2 修正版
- `draw_v3.py` → P 档长卡 v3

P 档基线 `远端屏_P档_v3长卡.png` 实测为 **单张满幅圆角卡**：X 0..4031、Y 7..283，圆角 50 px，安全边距 0，顶部 7 px `#020202` 深色带。图上**没有三张卡的可见分界**，任何一行的列扫描都测不到卡缝，所以三张卡只能按 4032÷3 等比拆（卡宽 1344、卡间距 0），三段的左右边界用内容 ink 边界代替。

## 判据

P 档 4032×284 实测（左,上,右,下）：

| 段/元素 | 数值 |
| --- | --- |
| 内容区 1（车速+模式） | 136..836 |
| 内容区 2（时间+周/温） | 1465..2125 |
| 内容区 3（曲名+波形） | 2716..3587 |
| 车速环 | 136,102,216,182 |
| 86 / km/h | 252,119,351,196 / 368,172,455,198 |
| 09:41 | 1465,109,1841,192 |
| 周一 / 18°C | 2067,131,2116,153 / 2068,168,2125,190 |
| 曲名 / 副标题 | 2805,128,2962,165 / 2805,171,3036,195 |
| 波形（12 根） | 3385..3587，底边 194 |

文字基线（ink 底边）：86=196、km/h=198、09:41=192、周一=153、18°C=190、运动模式=153、D=189、曲名=165、副标题=195、波形=194。

渲染器 `fs-remote-renderer` 按同一组常量复现：卡边界误差 0 px、圆角差 1.07 px、元素边界与基线误差 ≤1 px；叠图最大偏差 245 只在文字边缘。

## 命令

```powershell
powershell scripts/scan.ps1 -Path content/files/remote-screen/20261213/remote-screen-p-gear-v3-long-card.png -Label BASE
powershell scripts/shot.ps1
powershell scripts/diff.ps1 -A content/files/remote-screen/20261213/remote-screen-p-gear-v3-long-card.png `
  -B out/pd-long-card.png -OutDiff out/diff_amplified.png
```

## 未闭

- 三张卡的分界在基线像素上不存在，卡宽/间距为等比假设，需要带缝的新基线才能真拆。
- D 档 v2 只留基线图，尚未做同样的 4032×284 扫边与渲染器。
- 与 App 内 Compose 坐标的换算未做。
