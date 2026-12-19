---
id: hmi-render-philosophy-20261219
title: 阿维塔06 渲染层设计理念与总结 2026-12-19：五灯暗棚、车漆、天地同源与性能退路
module: hmi
type: reference
tags: [HMI, 3D资产, 渲染, 材质, 光影, 性能]
summary: 2026-12-19 渲染层文档提炼：车媒暗棚官图目标、五盏方向光与 3.4:1 光比、studioEnv 渐变球幕 PMREM σ0.02、六色车漆、预烘软阴影、bgSky 天地同源、2048×1152 平面反射、DPR 2.15→1.85 与四件降级开关；含 12-17 真源 405,882 B 与五灯/单灯冲突待裁。
source: 2026-12-19 渲染文档《阿维塔06渲染层_设计理念与总结.md》（依据 car_full.html 405,882 B）
status: ready
created: 2026-12-19
updated: 2026-12-19
files: [content/files/hmi/20261219/阿维塔06渲染层_设计理念与总结.md]
---

# 阿维塔06 渲染层设计理念与总结 2026-12-19

附件原文：`content/files/hmi/20261219/阿维塔06渲染层_设计理念与总结.md`（241 行 / 21,170 B，sha256 `37a0dc3d…c8a5`）。原文依据真源 `car_full.html` **405,882 B（mtime 2026-12-17 21:26）**，适用中控 2560×1440 3D 首页（WebView + three.js r160）；本页为提炼，不替代原文，不覆盖现役条目。

## 0. 一句话与边界

渲染层是一间**代码搭的暗棚**：34.4 万三角整车 GLB 放进自写渐变球幕，打五盏分工明确的方向光，靠平面反射 + 预烘软阴影「按」在地上，背景同一环境函数画天也画地。目标不是游戏也不是 CAD，而是**车媒暗棚官图**：车是最亮的东西，有明确主光与暗侧，高光是「一条」不是「一坨」。

- 载体：单 HTML `assets/web/v2/car_full.html`（约 7,000 行，无构建无框架）；同级 `three.module.js` r160、`RoomEnvironment.js`、`mode_tints.json`、`sr_handoff.js`。
- 契约：宿主只通过 URL query 传参数（机位、`pn=` 漆色、`fill=`/`side=`/`envt=`/`metal=` 等）；机位唯一来源是 Kotlin `HmiCamera.Pose`，HTML 里的机位表只是同值副本。
- 修改权：单一所有者渲染线；并发线曾把真源从 451,438 B 改写到 405,882 B（12-17），改前必须记字节与 mtime。
- 不做：不换 Matrix Engine、不搬 MEFrost、不开实时阴影、不引入全屏 Bloom。死守单文件 WebView 的理由是迭代速度（改一行刷新即见，换引擎掉到分钟级）。

## 1. 十条设计理念

1. **光比是立体感唯一来源**：主光 `key` : 轮廓光 `rim` 约 **3.4 : 1** 起（真车渲染 1:4–1:8）；三个方向同时照亮 = 塑料玩具。暗侧靠少给光不是不给光，`hemi` 压到 0.10 金属漆会黑，回 0.20。
2. **调参顺序**：先环境亮度 → 再金属度 → 最后曝光；反了会在「压得住」与「有层次」间无限来回。
3. **环境先连续再谈形状**：自写渐变球幕 `studioEnv()`：天顶 `#20262c` → 地平线 `#6a7176` → 地面 `#070a0d`，地平线高斯亮带 `#cdd7dc`；顶部 3 根细长灯管（中 `#d8e6f0` 宽 0.55，两侧 `#5f6c76`）、左柔光条 `#e8f3fb`(13×1.15)、右弱条 `#35414a`(13×0.85)、地面反弹圆 `#1c2125`；用长条灯不用光板/小球；PMREM σ **0.02**（不是 0.05）。
4. **方向感要克制**：球幕左右不对称约 **1.6 : 1**（`side = 1.06 + (−x/R)·0.36`），不是 3:1。
5. **车漆是清漆 + 反射，不是颜色题**：完整模型自带 clearcoat、NewFlakes 闪片法线、2048² MROA；只调标量，贴图链路原样保留。主漆 `M_E16_CheQi` 回读是 `MeshStandardMaterial`，标量基线 metal 0.55 / rough 0.32 / cc 1.0 / ccr 0.06 / envt 0.62；加载后由 `applyPaint()` 接管（默认珠光白）。`clearcoat` 绝不能为 0（three 按 >0 切 `USE_CLEARCOAT`，从有到无会重编 shader 掉帧）。亮色 `rim` 压 0.26 / 深色 0.55。换色改材质副本（`_paintCloneFor` 一原材质只 clone 一次），黑顶 `M_E16_CheQi_black` 不跟色；高光染色只动 `totalSpecular` 不动 diffuse，`onBeforeCompile` 唯一注入点。
6. **落地感交给预烘软阴影，不开实时 shadowMap**：低模阴影边缘按面片走会出锯齿硬边并朝主光外扩；`E12_shadow_2k.png`（750²，RGB 全黑、形状在 alpha）：`PlaneGeometry(9.4, 5.6)`、黑 `MeshBasicMaterial`、opacity 0.75、depthWrite false、repeat 2.3 / offset 0.283、y=0.006、renderOrder −2，随 `carScale` 缩放。地面要抬到 `#0A0E13` 级再压 alpha，黑压黑等于没画。
7. **天地同源**：默认 `?bg=2`，旧 `skyDome` 隐藏（仅 `?dome=1` 测量）；`bgSky` 整球程序化「黑房 + 两块柔光板」：基底 `vec3(0.0045,0.0052,0.0065)`、高光 `(1.00,0.97,0.92)·k^1.6·0.95` 与 `(0.72,0.84,1.00)·k^2.2·0.34`、天顶 `0.012/0.015/0.020`，`toneMapped:false` 手动精确 sRGB。地面只改配色：`uColor 0x08090A → uFog 0x0E1013`（远端=天空同值，地平线无缝），`uProf=0` 关近处压暗、`uGrain=0` 禁沥青噪点；主题系统会在 `addStudioGround` 后回写 uniform，`__bg2Fix` 每帧 rAF 压十来个标量兜底。
8. **地面是反光漆面不是镜子**：平面反射把相机关于 y=地面镜像，隐掉 `REFL.hide` 对象，渲进 `REFL.rt` **2048×1152**（12-11 从 1024×576 抬升）；近锐远糊 `fBlur = smoothstep(2.2, 11.0, dc)`，`bK = 0.32 + 0.68·fBlur`，锐层权重 `mix(0.78, 0.12, fBlur)·uWet`；叠 3 张 512² 程序化贴图（albedo 斑驳、细砂法线 fBm 四层、大尺度起伏）。湿感组 `uReflA 1.2 / uWet 1.0 / uRK 0 / uGain 1.4 / uPool 0.18 / uVigD 0.72`；背景已无斜光束/雾墙/地平线亮线（`uGk=0, uFW=0, uGW=0, uHalo=0`）。
9. **减法优先，重负载都留开关**：背景从 16 条斜光束 + 雾筒 + 地平线亮线 + 地面灯染砍到「一片光 + 一个地面」，draw call 179 反而更高级。四件降级开关默认全开：`?i=0` 内饰二遍 / `?sh=0`（空操作）/ `?refl=0` 反射 / `?fog=0` 雾墙；只做整块开关不插值。`pixelRatio` 从 `PR_RESTORE=min(2.6, dpr, 2.15)` 起步，低帧降到下限 1.85，恢复每轮 +0.2。9610A CPU 不弱（≈200k DMIPS），GPU 是唯一短板，2560×1440 持续 3D 是 GPU bound，开关须能从宿主一键触发。
10. **结论两个数字，交付物即证据**：同一 html 连跑两次建噪声底（均差 1.304、>8 占 1.92%、车身区均差 5.50）；改前/改后差 ≤ 噪声底才算无损；观感以 Read 出帧肉眼比对为准；改完必须出帧（`errs` 为 0；Shader 编译错不抛 pageerror，要抓 console）并记帧路径，没验证不算完成。

## 2. 管线分层

```
宿主 WebView (URL query 参数)
  └─ car_full.html
       ├─ 渲染器 WebGLRenderer(antialias, alpha) / sRGBEncoding / ACESFilmic / exposure / pixelRatio 自适应
       ├─ 环境   PMREMGenerator.fromScene(studioEnv(), 0.02) → scene.environment
       ├─ 灯光   key / rim / hemi / fill / side（5 盏，按面分工）
       ├─ 车模   root → normalizeCar(car_full.glb)
       │    ├─ cleanFull 车漆标量基线   ├─ polish 轮毂/玻璃/高亮黑等 13 组材质覆写
       │    ├─ applyPaint 6 套调色板+换色动画+rim 联动
       │    ├─ addBottomAO 底部压暗 + uRimTint 高光注入
       │    ├─ headLamps / applyLight   ├─ interior 内饰两遍（?i=0 关）
       │    └─ 动效：轮辐径向模糊(>40km/h) / 充电环 / 车身光尘 / 氛围微尘(默认关)
       ├─ 落地   E12_shadow_2k.png 平面软阴影
       ├─ 背景   bgSky 程序化整球（renderOrder −100, 手动 sRGB）
       ├─ 地面   shader 平面 + 3 张程序化贴图 + 平面反射 RT 2048×1152
       └─ 镜头   一镜到底 S0→S1 / flyTo / 三态机位（fov21, phi77.5）/ 音乐页换层曝光
```

## 3. 现行参数速查（2026-12-19 真源实测）

| 类别 | 参数 | 值 |
|---|---|---|
| 渲染器 | 构造 / 色彩 / 阴影 | `{canvas, antialias:true, alpha:true}`、clear `0x000000,0`；sRGBEncoding + ACESFilmic；`shadowMap.enabled=false`（PCFSoft 仅占位，`?sh` 空操作） |
| 曝光 | 默认 / SATIN / 音乐页 | 0.92 → SATIN 0.95；音乐页换层 `MUSIC.exposure 0.78`（退出恢复） |
| 分辨率 | 上限 / 起始 / 下限 / 回升 | `PR_CAP=min(2.6,dpr)` / 2.15 / 1.85（每次 −0.30）/ 每轮 +0.2 |
| 灯光（SATIN） | key / rim / hemi / fill / side | key `0xeaf2ff` 1.18 @(−5,7,6)；rim `0xa8c9d4` 0.52→浅 0.26/深 0.55 @(6,3,−7)；hemi 天 `0xe6e9ed`/地 `0x14100b` 0.20；fill `0xeef3f8` 0.55 @(−8,3.5,1)；side `0xeaf0f5` 0.60 @(0,2.5,−8.5) |
| 非 SATIN | 回落 | key `0xffead6` 1.22 / rim 0.20 / hemi 0.26 / fill 0.20 / side 0.15；环境 `RoomEnvironment()` σ0.04 |
| 车漆 | 默认珠光白 / cleanFull 基线 | pearl `0xe3e3de`: 0.50 / 0.32 / 1.00 / 0.090 / env 0.62；cleanFull: 0.55 / 0.32 / 1.00 / 0.060 / 0.62 |
| 接地阴影 | 平面 / 位置 / alpha / renderOrder | 9.4×5.6 / y=0.006 / 0.75 / −2 |
| 地面 | uColor / uFog / uPool / uReflA / uVigD / uWet / uRK / uGain | `0x08090A` / `0x0E1013` / 0.18 / 1.2 / 0.72 / 1.0 / 0 / 1.4 |
| 反射 | RT / 清晰度 | 2048×1152；`fBlur = smoothstep(2.2, 11.0, dc)`，bK 0.32→1.0 |
| 降级开关 | 四件 | `?i=0` 内饰二遍 / `?sh=0` 空操作 / `?refl=0` 地面反射 / `?fog=0` 雾墙 |

**六色车漆**（`applyPaint`，`rim` 列由亮度档决定）：

| id | 名称 | 基色 | metal | rough | cc | ccr | rim | env |
|---|---|---|---|---|---|---|---|---|
| orig | 原厂色 | 原色 | 0.42 | 0.22 | 1.00 | 0.060 | 0.26 | 基线 |
| pearl | 珠光白（默认） | `0xe3e3de` | 0.50 | 0.32 | 1.00 | 0.090 | 0.26 | 基线 |
| silver | 星银 | `0xa7aeb2` | 0.40 | 0.22 | 1.00 | 0.050 | 0.26 | 0.85 |
| sand | 暖沙 | `0xb2946a` | 0.34 | 0.24 | 0.70 | 0.130 | 0.26 | 0.85 |
| blue | 深海蓝 | `0x2d4356` | 0.26 | 0.24 | 1.00 | 0.070 | 0.55 | 0.55 |
| black | 曜石黑 | `0x1c1f23` | 0.30 | 0.18 | 1.00 | 0.050 | 0.55 | 0.45 |

**材质覆写（polish）要点**：轮毂 `0.85/0.26/1.6`、轮胎 `0/0.80`、大灯玻璃 `0/0.03/2.4`、车窗玻璃 `0.2/0.02/2.8/opacity 0.88`、高亮黑 `0.55/0.16/1.35`、黑塑料 `0.10/0.55`；隐藏重叠轮毂 B/C 档与 9 片迎宾投影白片。

## 4. 镜头与动效（渲染文档口径）

- 三态（fov21）：`R_COLD 13.5` / `R_MAIN 11.3` / `R_SET 17.6`；`V_FRONT 0.084` / `V_SIDE 0.107`；S0 冷启正面 `azim 4.7124, elev −0.02, aimty 0.40, zoom 0.60`。
- 一镜到底 `s1Apply(p)` 一个 p 驱动时钟/镜头/光效；`__s1at(p)` 纯函数，出帧与真机同一套数。
- 动效：轮辐径向模糊 `buildWBlur` >40 km/h；`buildChargeRings` 充电汇聚环；`buildAmbientDust` 氛围微尘默认关（`?dust=1` 开，`?dusta=` 默认 0.20）；光束组当前注释（`// beams = buildBeams(box)`）。
- 内饰：独立包 `intLoad/interior`，单次重试 `intLoadOnce`，失败走 `intDegraded` 并明确标记（P6）；车窗 opacity 0.88 让前挡透出座椅轮廓。

## 5. 演化、已接受与否决（勿重试）

- **时间线**：12-04~05 车漆低金属度半哑 + 渐变球幕 + 倒影近锐远糊；12-06 接地阴影启用、背景砍成一片光+一个地面（draw 179）；12-10 `?bg=2` 天地同源、橘皮被否决 `peel=null`；12-11 整体提亮（曝光 0.95、key 1.18、hemi 0.20、env 0.62）、HDRI 路线删除、前脸补光 `fill 0.55`、暗侧补光 `side 0.60`；丁达尔光束第二版 12-17 改写后已不在真源内；12-17 真源被并发线改写为 405,882 B（头部 writer 仍 12-09）。
- **用户已明确接受**：天地一体化、地平线柔和光带、背景大 AVATR 字标常驻、低饱和高级绿只作环境色、`fill 0.55`、`side 0.60`、素材瘦身不囤积。
- **已否决/走不通**：橘皮（`peel=null`；禁跑 `_p_paint1203.py`）、杂乱 HDRI / `monochrome_studio`（侧面偏白飘，`?env=` 与 hdr 目录已删）、大柔光顶板、白雾/蓝色水波/横向拉丝/辉光加强、实时 shadowMap、实体 additive 光束片、网上找车模/Matrix/MEFrost、量化 `POSITION`/meshopt（重写 83 个活动件 TRS，只许量化 NORMAL/TEXCOORD）。

## 6. 已知边界、未决与操作纪律

- **未验**：12-11 后改动（`fill 0.55`、`side 0.60`、光束版）只在真源 + headless 出帧验证，未打 APK、未上 MuMu/真机；9610A 实测帧率未测；光束是否回归未拍板（12-17 真源已消失）；dirty 位调度未补（静止仍 ~2 fps 空转）；`hmi/model.json` 资产契约与 lightmap 预烘路线待确认。
- **操作纪律**：改前 `Get-Item car_full.html` 记字节/mtime，不匹配先看差异再动手并备份到 `_build\glbopt\`；试参只调 query（`?fill= / ?side= / ?metal= / ?envt= / ?pn=`，曝光无 query，0.95 写源码），对上再写默认值；单面暗用对应方向补光，不拉全局曝光；车漆顺序 环境→金属度→曝光；headless 出帧 `errs=0`，同参跑两次建噪声底，改前后差 ≤ 噪声底才算无损，Read 出帧肉眼比对。
- **出帧口径**：`node r183_fly.mjs <page> <out.png> '<extraQuery>&x=0' <port> <w> <h> <azim> <elev> <v> <x> <r>`；正面 `4.712389 0.0592 0.084 0 13.5`，侧前 `4.15 0.0908 0 −0.24 19.0`。

## 7. 冲突与待裁（不覆盖现役口径）

- **五灯 vs 单主光**：本文档与 20261213 快照、surge next `car_full.html` 均为五灯（key/rim/hemi/fill/side=1.18/0.52→0.26·0.55/0.20/0.55/0.60，key:rim≈3.4:1）；团队 12-20 基线记录 surge PR #11「主屏调试面板+单主光+自由镜头」刚撤掉四盏只留 key（「只留一盏高级灯」）。两者只能留一个口径，待创始人裁决；本条目只忠实记录渲染文档，不覆盖 PR #11。
- **真源版本**：本文档依据 405,882 B（12-17）；`content/files/hmi/20261213/car_full.html` 为 451,438 B（CRLF）/ 443,977 B（LF），`surge next@5fe9845` 为 407,242 B（6,957 行）；405,882 + 1,360 B = 407,242 B，与 28 行 lean-linkage 补丁高度吻合（逐字节归属未验）。20261213 快照的 S1/背景 v6 与本文档的 `?bg=2` 描述不同，合并需逐块裁决。
- **clearcoat 事实**：本文档同时写「主漆 `M_E16_CheQi` 是 MeshStandardMaterial」与「clearcoat 绝不能为 0、标量 cc 1.0」；Standard 材质无 clearcoat BRDF（仅黑顶 Physical 生效），是否换 Physical 属待裁，现有标量照旧保留。
- **旧条目差异**：`design-tokens` / `type-scale` 的通用色值与字号字重（含品牌金/绿、600/700 字重）与交接文档铁律冲突，`design-aesthetic-criteria` 已标记待订正；本轮不改旧条目。
- **红绿灯/旧坐标**：本文档无红绿灯与 1920×1080 坐标；现役仍按 781/802 口径，旧坐标不写入本条目。

## 8. 验证与未验

- 本条目为 2026-12-19 渲染层文档的提炼；原文 241 行原样存附件（sha256 `37a0dc3d…c8a5`）。
- 已核对：文档所列关键数值（5 灯默认值 0.55/0.60、车漆基线 0.55/0.32/0.62、RT 2048×1152、PR_RESTORE 2.15、studioEnv 色值）在 surge next `car_full.html` 中能对应到同名常量；未做浏览器/实车渲染复测与像素验收。
- 未验：9610A 帧率、12-11 后改动的真机观感、光束是否回归、五灯最终取舍、405,882 B 与 407,242 B 的逐字节归属。
