# 阿维塔 06 座舱 · 渲染层设计理念与总结

- 依据：真源 `car_full.html`（405,882 B，mtime 2026-12-17 21:26），配合知识库 `principle` / 渲染类 `fact`、`material`、`perf` 与 12-04 → 12-11 的调光调漆记录
- 适用：阿维塔 06 中控 2560×1440 3D 首页（WebView + three.js r160，单文件 `car_full.html`）
- 读法：第 1–2 节讲「为什么这样做」，第 3–4 节是「现在长什么样」，第 5–7 节是「哪里不要再踩」

---

## 0. 一句话

渲染层是一间**用代码搭出来的暗棚**：一台 34.4 万三角的整车 GLB，放进一个自写的渐变球幕环境里，打五盏分工明确的方向光，靠一台平面反射相机和一张预烘焙软阴影把它「按」在地上，背景用同一个环境函数画天也画地。目标观感不是游戏，也不是 CAD，而是**车媒暗棚官图**——车是画面里最亮的东西，有明确主光和暗侧，高光是「一条」而不是「一坨」。

---

## 1. 它是什么、边界在哪

| 项 | 现状 |
|---|---|
| 载体 | 单 HTML：`assets/web/v2/car_full.html`（约 7,000 行，无构建、无框架）；同级 `three.module.js` r160、`RoomEnvironment.js`、`mode_tints.json`、`sr_handoff.js` |
| 资产 | `car_full.glb`：344,071 三角 / 12.72 MB / 184 节点 / 136 网格 / 65 材质 / 43 贴图 / 219 primitive（KTX2 40 张），draw call ≈ 179–180 |
| 和宿主的契约 | 宿主只通过 URL query 传参数（机位、`pn=` 漆色、`fill=` / `side=` / `envt=` / `metal=` 等），页面不反向依赖宿主内部状态；机位唯一来源是 Kotlin `HmiCamera.Pose`，HTML 里的机位表只是同值副本 |
| 修改权 | 单一所有者：渲染线。并发线曾把真源从 451,438 B 改写到 405,882 B（12-17），交付前一律以 `Get-Item` 核字节数与 mtime |
| 不做什么 | 不换 Matrix Engine、不搬 MEFrost 资产、不开实时阴影、不引入全屏 Bloom（见第 5 节裁决） |

**为什么死守单文件 WebView**：改一行刷新即见，装机前就能在 headless 里出图比对；换引擎迭代从「秒级」掉到「分钟级」。代价是 400 KB 级单文件和补丁层叠——所以下面每一条设计都尽量落在「一个数 / 一个函数」上，方便回退。

---

## 2. 设计理念（十条）

### ① 光比是立体感唯一的来源，比任何材质参数都重要

- 车身要有「亮面」和「暗侧」的明确分界；三个方向同时照亮，眼睛看到的是一块均匀发亮的白，直接判「塑料玩具」。
- 主光 `key` 与轮廓光 `rim` 保持约 **3.4 : 1** 起（真车渲染图的光比是 1:4 ~ 1:8）。
- 暗侧靠**少给光**，不是不给光：半球光 `hemi` 是兜底，压到 0.10 金属漆会直接黑掉，所以回到 0.20。

### ② 调参顺序：先环境亮度 → 再金属度 → 最后曝光

- 环境是亮度分布的母亲，金属度是对它的放大器，曝光只是总闸。
- 顺序反了会在「压得住」和「有层次」之间无限来回：曝光拉高则高光回白，金属度拉高压掉颜色，只有环境对了，后两项才是收口。

### ③ 环境先连续，再谈形状

- 环境不是一堆光板，而是自写的**渐变球幕** `studioEnv()`：天顶 `#20262c` → 地平线 `#6a7176` → 地面 `#070a0d`，地平线一条高斯亮带 `#cdd7dc`。
- 用连续渐变抹平低模法线跳变；形状藏在三个部件里：顶部 3 根细长灯管（中间 `#d8e6f0` 宽 0.55、两侧 `#5f6c76`）、左侧细长柔光条 `#e8f3fb`（13×1.15）、右侧弱条 `#35414a`（13×0.85）、地面反弹圆 `#1c2125`。
- **用长条灯，不用光板、不用小亮球**：小球会被 PMREM 糊成水渍斑点，大柔光顶板会把整车打成半哑纸白（已否决）。
- PMREM 预过滤 σ 取 0.02（不是 0.05）：0.05 会把侧光条糊成一片，车身高光没有形状。

### ④ 方向感要克制

- 球幕左右不对称只有约 **1.6 : 1**（`side = 1.06 + (-x/R) * 0.36`），不是 3:1。
- 金属漆的亮度几乎全部来自反射：环境一暗车就黑乎乎；方向感是让眼睛「找到光从哪来」，不是用来做死黑的。

### ⑤ 车漆是「清漆 + 反射」的游戏，不是颜色题

- 完整模型自带 clearcoat、NewFlakes 闪片法线、2048² MROA——**标量可调，贴图链路原样保留**，新建空材质会直接退回低模塑料味。
- 主漆 `M_E16_CheQi`（MeshStandardMaterial）：`metal 0.55 / rough 0.32 / clearcoat 1.0 / clearcoatRoughness 0.06 / envMapIntensity 0.62` 为基线；加载后由调色板 `applyPaint()` 接管（默认珠光白 `0xe3e3de`：`m 0.50 / r 0.32 / cc 1.0 / ccr 0.090 / env 0.62`）。
- `clearcoat` 绝不能给 0：three 的 `USE_CLEARCOAT` 宏按 `clearcoat > 0` 开关，从有到无会重编 shader、切色那一下掉帧。要「哑」就低 `cc` + 高 `ccr`。
- 亮色漆的 `rim` 自动压一半（浅色 0.26 / 深色 0.55）：冷青色轮廓光打在珠光白上会泛蓝。
- 换色改的是**材质副本**（`_paintCloneFor`，一原材质只 clone 一次并复用），并手动把 `onBeforeCompile` 带上，否则高光注入会丢；黑顶 `M_E16_CheQi_black` 不跟色（双色车）。
- 高光染色只动 `totalSpecular` 的色相，不动 diffuse（`addBottomAO` 里 `onBeforeCompile` 是唯一注入点，重复设会覆盖）。

### ⑥ 落地感交给预烘焙软阴影，不开实时 shadowMap

- 低模的阴影边缘按面片走，一开 shadowMap 就在车底劈出锯齿硬边，还朝主光外扩（「贴纸感」）。
- 用美术的 `E12_shadow_2k.png`（750²，RGB 全黑，形状全在 alpha 通道）：`PlaneGeometry(9.4, 5.6)`、黑 `MeshBasicMaterial`、`opacity 0.75`、`depthWrite false`、`repeat 2.3 / offset 0.283` 取中间实心区、`y = 0.006`、`renderOrder = -2`，钉在车心投影（世界原点 xz=0），随 `carScale` 同步缩放。
- 阴影配「亮地面」：地面抬到 `#0A0E13` 级别再压 alpha，黑压黑等于没画。

### ⑦ 天地一体化：一个环境函数，天和地同源

- 默认 `?bg=2`：旧 `skyDome` 隐藏（仅 `?dome=1` 测量用），渲染整球 `bgSky`——程序化「黑房 + 两块柔光板」，基底 `vec3(0.0045,0.0052,0.0065)`，高光 `vec3(1.00,0.97,0.92)*k^1.6*0.95` 与 `vec3(0.72,0.84,1.00)*k^2.2*0.34`，天顶再加 `0.012/0.015/0.020`；`toneMapped:false`，自己在片元里做精确 sRGB 编码（12.92 / 1.055·c^(1/2.4)−0.055），不叠 toneMapping。
- 地面不换材质，只改配色：`uColor 0x08090A` → `uFog 0x0E1013`，**远端 = 天空同值**，地平线没有缝，所以不需要亮线、雾带去遮；`uProf = 0` 关掉近处压暗（否则车脚下是黑洞），`uGrain = 0` 禁沥青噪点。
- 主题系统会在 `addStudioGround` 之后回写这些 uniform，所以 `__bg2Fix` 每帧 rAF 再压一遍（只写十来个标量，开销可忽略）。

### ⑧ 地面是「一块反光漆面」，不是镜子

- 平面反射：`updateReflection()` 把相机关于 y=地面 镜像，隐掉 `REFL.hide` 里的对象，渲进 `REFL.rt`（`2048×1152`，12-11 从 1024×576 抬升）。
- 地面 shader 按距离**近锐远糊**：`fBlur = smoothstep(2.2, 11.0, dc)`，步长系数 `bK = 0.32 + 0.68·fBlur`，锐层权重 `mix(0.78, 0.12, fBlur) · uWet`，叠加 3 张 512² 程序化贴图（albedo 斑驳、细砂法线 fBm 四层、大尺度起伏）避免「平面塑料」。
- 湿感组：`uReflA 1.2 / uWet 1.0 / uRK 0 / uGain 1.4 / uPool 0.18 / uVigD 0.72`。
- 天空不再有斜光束 / 雾墙 / 地平线亮线（`uGk=0, uFW=0, uGW=0, uHalo=0`）。

### ⑨ 减法优先；每一个重负载都留开关

- 背景从「16 条斜光束 + 雾筒 + 地平线亮线 + 地面灯染」一路砍到「一片光 + 一个地面」，draw call 179 画面反而更高级（P8）。
- 四件降级开关（`DEG`，默认全开）：`?i=0` 内饰二遍 / `?sh=0`（空操作，阴影基线永久关）/ `?refl=0` 地面反射 / `?fog=0` 雾墙。只做整块开关，不插值。
- 分辨率自愈：`pixelRatio` 从 `PR_RESTORE = min(2.6, dpr, 2.15)` 起步；持续低帧时 `prCur = max(1.85, prCur − 0.30)`，恢复时每轮 +0.2 回到 `PR_RESTORE`。
- 没有灰度的优化没有退路（P9）：9610A 的 CPU 不弱（≈200k DMIPS），GPU 是唯一明确短板，2560×1440 持续 3D 是 GPU bound，所以开关必须能从外部宿主一键触发。

### ⑩ 结论要有两个数字，交付物即证据

- 同一份 `car_full.html` 连跑两次建噪声底：均差 1.304、>8 占 1.92%、车身区均差 5.50；改前/改后差 ≤ 噪声底才算「无损」。
- 亮度、立体感这类观感，**以 Read 出帧肉眼比对为准**，不靠全车身粗采样（会被背景 AVATR 大字和倒影稀释）。
- 改完必须出帧（`errs` 为 0；Shader 编译错不会抛 pageerror，要抓 console）并记录帧路径；没验证的不算完成。

---

## 3. 管线分层（自上而下）

```
宿主 WebView (URL query 参数)
  └─ car_full.html
       ├─ 渲染器  WebGLRenderer(antialias, alpha) / sRGBEncoding / ACESFilmic / exposure / pixelRatio 自适应
       ├─ 环境    PMREMGenerator.fromScene(studioEnv(), 0.02) → scene.environment
       ├─ 灯光    key / rim / hemi / fill / side（5 盏，按面分工）
       ├─ 车模    root → normalizeCar(car_full.glb)
       │            ├─ cleanFull  车漆标量基线（metal/rough/cc/ccr/envt）
       │            ├─ polish      轮毂/玻璃/高亮黑等 13 组材质覆写
       │            ├─ applyPaint  6 套调色板 + 换色动画 + rim 联动
       │            ├─ addBottomAO 底部压暗 + uRimTint 高光注入（onBeforeCompile）
       │            ├─ headLamps / applyLight  灯组语义
       │            ├─ interior    内饰两遍渲染（intOverlayPass，?i=0 关）
       │            └─ 动效：轮辐径向模糊(>40km/h) / 充电环 / 车身光尘 / 氛围微尘(默认关)
       ├─ 落地    E12_shadow_2k.png 平面软阴影
       ├─ 背景    bgSky 程序化整球（renderOrder −100, 手动 sRGB）
       ├─ 地面    shader 平面 + 3 张程序化贴图 + 平面反射 RT 2048×1152
       └─ 镜头    一镜到底 S0→S1 / flyTo / 三态机位（fov21, phi77.5）/ 音乐页换层曝光
```

### 3.1 渲染器

| 参数 | 值 |
|---|---|
| 构造 | `WebGLRenderer({ canvas, antialias: true, alpha: true })`，`setClearColor(0x000000, 0)` |
| 色彩 | `outputEncoding = sRGBEncoding`，`toneMapping = ACESFilmicToneMapping`，`toneMappingExposure = 0.92` → SATIN 档 `0.95` |
| 阴影 | `shadowMap.enabled = false`（type PCFSoftShadowMap 仅为占位）；`?sh` 保留为空操作 |
| 分辨率 | `PR_CAP = min(2.6, dpr)`，`PR_RESTORE = min(PR_CAP, 2.15)`，初始 2.15 |
| 特殊档 | 音乐页换层 `MUSIC.exposure 0.78`（`baseExposure` 记当前值，退出恢复） |

### 3.2 灯光组（SATIN 档，默认）

| 名称 | 类型 | 颜色 | 强度 | 位置 | 职责 |
|---|---|---|---|---|---|
| `key` | Directional | `0xeaf2ff` | 1.18 | (−5, 7, 6) | 主光：车头朝 −x，光从 +z 侧铺亮侧前 |
| `rim` | Directional | `0xa8c9d4` | 初值 0.52，**`applyPaint` 改写**：浅色漆 0.26 / 深色漆 0.55 | (6, 3, −7) | 轮廓光，勾车尾与肩线 |
| `hemi` | Hemisphere | 天 `0xe6e9ed` / 地 `0x14100b` | 0.20 | — | 暗部兜底，不让暗侧死黑 |
| `fill` | Directional | `0xeef3f8` | `?fill=` 默认 0.55 | (−8, 3.5, 1) | 前脸 / 舱盖补光，正面亮起来、侧面不跟着白 |
| `side` | Directional | `0xeaf0f5` | `?side=` 默认 0.60 | (0, 2.5, −8.5) | 专补 −z 侧门板（`key` 的背光面） |

- 非 SATIN 档（`?satin=0`）回落：key `0xffead6` 1.22、rim 0.20、hemi 0.26、fill 0.20、side 0.15；环境换 `RoomEnvironment()` σ 0.04。
- 每盏灯都能通过 query 单独调/关（`?fill=0&side=0`），互不牵连——这是「补光按面分工」：哪面暗补哪面，不动全局曝光。

### 3.3 车漆链路

1. `cleanFull`：登记 `PAINT_MATS`（无条件），`?tame=1` 时给 `CheQi*` 设基线（`metal 0.55 / rough 0.32 / cc 1.0 / ccr 0.06 / envt 0.62`），暖米棕原厂底色换冷调金属灰；`peel` 恒为 `null`（橘皮已禁）。
2. `polish`：一组材质表覆写（轮毂 `0.85/0.26/1.6`、轮胎 `0/0.80`、大灯玻璃 `0/0.03/2.4`、车窗玻璃 `0.2/0.02/2.8/opacity 0.88`、高亮黑 `0.55/0.16/1.35`、黑塑料 `0.10/0.55` 等）；隐藏重叠的轮毂 B/C 档与 9 片迎宾投影白片。
3. `applyPaint`：6 套调色板

   | id | 名称 | 基色 | metal | rough | cc | ccr | rim | env |
   |---|---|---|---|---|---|---|---|---|
   | orig | 原厂色 | 原色 | 0.42 | 0.22 | 1.00 | 0.060 | 0.26 | 基线 |
   | **pearl** | **珠光白（默认）** | `0xe3e3de` | 0.50 | 0.32 | 1.00 | 0.090 | 0.26 | 基线 |
   | silver | 星银 | `0xa7aeb2` | 0.40 | 0.22 | 1.00 | 0.050 | 0.26 | 0.85 |
   | sand | 暖沙 | `0xb2946a` | 0.34 | 0.24 | 0.70 | 0.130 | 0.26 | 0.85 |
   | blue | 深海蓝 | `0x2d4356` | 0.26 | 0.24 | 1.00 | 0.070 | 0.55 | 0.55 |
   | black | 曜石黑 | `0x1c1f23` | 0.30 | 0.18 | 1.00 | 0.050 | 0.55 | 0.45 |

   非首帧换色走 `stepPaint` 渐变；`applyPaint` 同时按亮度档改 `rim`。
4. `addBottomAO`：按世界高度 + 法线朝向压暗底部（越低越暗、越朝下越暗），并在 `onBeforeCompile` 里注入 `uRimTint` 到 `totalSpecular`（只染高光，不动 diffuse）。

### 3.4 背景与地面（`?bg=2`，默认）

- `bgSky`：`SphereGeometry(skyR, 48, 24)`，`BackSide`、`depthWrite/depthTest false`、`toneMapped false`、`renderOrder -100`、`frustumCulled false`，跟随 `gy`；片元 `envColor(d)`（见 2·⑦），clamp 后手动精确 sRGB。
- 地面 shader：平面反射纹理 `REFL.rt` + 程序化 albedo/法线；近锐远糊；每帧 `__bg2Fix` 兜底十来个 uniform。
- 反射相机：`updateReflection()` 镜像相机、临隐藏 `REFL.hide` 列表（阴影、光尘、地面光池等不该出现在倒影里的对象），渲到 `REFL.rt 2048×1152`。

### 3.5 镜头与动效

- 三态机位（fov 21 口径）：`R_COLD 13.5` / `R_MAIN 11.3` / `R_SET 17.6`，`V_FRONT 0.084` / `V_SIDE 0.107`；`S0` 冷启正面（azim 4.7124, elev −0.02, aimty 0.40, zoom 0.60）。
- 一镜到底 `s1Apply(p)` 一个 p 驱动时钟 / 镜头 / 光效；`__s1at(p)` 是纯函数，出帧与真机同一套数。
- 轮辐径向模糊 `buildWBlur` >40 km/h；`buildChargeRings` 充电汇聚环；`buildAmbientDust` 氛围微尘默认关（`?dust=1` 开，`?dusta=` 默认 0.20）；`buildBeams` 光束组在当前默认路径为注释状态（`// beams = buildBeams(box)`）。
- 内饰独立包 `intLoad/interior`：单次重试（`intLoadOnce`）、失败走 `intDegraded` 并明确标记，不许假装成功（P6）；窗户 `opacity 0.88` 让前挡能透出座椅轮廓。

---

## 4. 现行参数速查（2026-12-19 真源实测）

| 类别 | 参数 | 值 |
|---|---|---|
| 渲染器 | toneMapping / exposure / shadow | ACESFilmic / 0.95（默认 0.92）/ off |
| 光 | key / rim / hemi / fill / side | 1.18 / 0.52→0.26(白)/0.55(深) / 0.20 / 0.55 / 0.60 |
| 环境球幕 | cTop / cHor / cLow / cBand | `0x20262c` / `0x6a7176` / `0x070a0d` / `0xcdd7dc` |
| 环境球幕 | 对称性 / PMREM σ | 不对称 ≈1.6:1（1.06+(−x/R)·0.36）/ 0.02 |
| 车漆（默认珠光白） | metal / rough / cc / ccr / envMapIntensity | 0.50 / 0.32 / 1.00 / 0.090 / 0.62 |
| 车漆（cleanFull 基线） | 同上 | 0.55 / 0.32 / 1.00 / 0.060 / 0.62 |
| 接地阴影 | 平面 / 位置 / alpha / renderOrder | 9.4×5.6 / y=0.006 / 0.75 / −2 |
| 地面 | uColor / uFog / uPool / uReflA / uVigD / uWet / uRK / uGain | `0x08090A` / `0x0E1013` / 0.18 / 1.2 / 0.72 / 1.0 / 0 / 1.4 |
| 反射 | RT / 清晰度 | 2048×1152；fBlur smoothstep(2.2, 11.0)，bK 0.32→1.0 |
| 分辨率 | 起始 / 下限 / 回升 | 2.15 / 1.85（−0.30 一档）/ +0.2 一档 |
| 降级 | 四开关 | `?i=0` 内饰二遍 / `?sh=0` 空操作 / `?refl=0` 地面反射 / `?fog=0` 雾墙 |

---

## 5. 演化与裁决记录（为什么是现在这样）

**时间线**

- **12-04 ~ 12-05**：车漆金属感收口（高金属度镜面清漆 → 低金属度半哑清漆 + 反射撑亮度）；环境从「近黑盒 + 四块白板」换成程序化极简渐变球幕；倒影近锐远糊分层。
- **12-06**：接地阴影启用（`E12_shadow_2k.png` 一直在目录里没人引用）；背景砍成「一片光 + 一个地面」（P8，draw call 179）。
- **12-10**：`?bg=2` 天地同源（一个 `envColor` 画天也画地）；橘皮（`orangePeel`）被用户否决，`peel` 置恒 null。
- **12-11**：两轮整体提亮（曝光 0.95、key 1.18、hemi 0.20、envMapIntensity 0.62）；HDRI 尝试（Poly Haven `monochrome_studio_02` 1K，三档强度实测侧面偏白飘 → 删除 `web\hdr\` 与 `?env=` 整条链路）；前脸补光 `fill 0.55`（正面、侧面单独调，不连带）；暗侧补光 `side 0.60`（0.30→0.45→0.60 三档，门板灰度拉匀、正面不受影响）；丁达尔屏幕空间斜光束（第一版实体 additive 光片失败；第二版挂在 `bgSky` 片元上，默认 `raya 0.20`）——**注：12-17 改写后的真源里已不再包含 `uRayA / rayBand` 这段代码，光束目前不在生效版本内。**
- **12-17**：真源被并发线改写（451,438 B → 405,882 B），头部 `__writer` 注释仍停在 12-09。本文所有「现状」以改写后的文件为准。

**用户已明确接受**：天地一体化、地平线柔和光带；背景大 AVATR 字标常驻；低饱和高级绿只作环境色不做大面填充；前脸补光 `fill 0.55`；`side 0.60`；素材瘦身不囤积。

**已明确否决 / 走不通（勿重试）**

| 项 | 结论 |
|---|---|
| 橘皮 / 坑洼纹理 | 用户裁定弃用，`peel` 恒 null |
| 网上杂乱 HDRI、`monochrome_studio` | 侧面偏白飘；`?env=` 链路与 hdr 目录已删 |
| 大柔光顶板 / 杂乱反射 | 塑料感、纸白 |
| 大白雾 / 蓝色水波 / 横向拉丝 / 辉光加强 | 廉价、油腻 |
| 实时 shadowMap | 低模阴影边缘按面片走，锯齿硬边 + 方向外扩 |
| 实体 additive 光束片 | 放 +x 车尾侧被遮挡；加法粒子在中灰背景不可见 |
| 网上找车模 / Matrix Engine / MEFrost 资产 | 无匹配；许可与资产锁死；迭代速度掉级 |
| 量化 POSITION / meshopt | 会重写活动件 TRS（83 个活动件），只允许量化 NORMAL / TEXCOORD |
| `_p_paint1203.py` | 会把橘皮挂回 `clearcoatRoughnessMap`，禁执行 |

---

## 6. 已知边界与未决项

- **未装机验收**：12-11 之后的改动（`fill 0.55`、`side 0.60`、光束版）只在真源 + headless 出帧验证，未打 APK、未上 MuMu / 真机 RMX3551。
- **9610A 帧率未测**：GPU 是唯一明确短板，四件降级开关与 pixelRatio 自愈是退路；但「没有灰度的性能优化没有退路」（P9），后续补测 baseline。
- **光束是否回归未拍板**：`raya 0.20` 版在 12-17 真源中已消失，需确认是并发线覆盖还是有意移除；若要回归，代码口径见 12-11 记录（`bgSky` 片元两条左上斜射软条，冷白 `vec3(0.93,0.96,1.0)`，默认 0.20，`?ray=0` 关）。
- **待办（渲染相关）**：`car_full.html` 补 dirty 位调度（静止时仍 ~2 fps 空转且从不归零，缺的是 dirty 位不是性能）；中控屏 CanvasTexture 交互范式移植；`hmi/model.json` 资产契约；lightmap 预烘路线（需车机侧确认 `USE_LIGHTMAP` 宏与纯光烘图）；换漆是否复制共享材质（#125）；KTX2 / Basis 支持（#7）。
- **维护风险**：单文件 400 KB / 7,000 行，补丁堆叠、多线并发易互相覆盖；改前 `Get-Item` 核字节 / mtime、改后立即出帧留证据。

---

## 7. 给后来者的操作纪律

1. **改前先核真源**：`Get-Item car_full.html` 记字节数与 mtime；不匹配就说明被别的线改过，先看差异再动手。改前备份到 `_build\glbopt\`。
2. **只调 query，不改常量去试**：`?fill= / ?side= / ?metal= / ?envt= / ?pn=`（曝光没有 query 开关，`0.95` 写在源码里），对上了再把默认值写进源码。
3. **单面暗，用对应方向的补光**：正面暗 → `fill`；−z 侧暗 → `side`；不要拉全局曝光（会同时把已经对的面打回白）。
4. **车漆调参顺序**：环境亮度 → 金属度 → 曝光；`clearcoat` 永不为 0；不要碰 `NewFlakes` 的 `repeat / normalScale`。
5. **验证**：headless 出帧（`errs` 必须为 0），同一参数连跑两次建噪声底；改前/改后差 ≤ 噪声底才算无损；Read 出帧肉眼看，不靠全车身粗采样。
6. **出帧口径**：`node r183_fly.mjs <page> <out.png> '<extraQuery>&x=0' <port> <w> <h> <azim> <elev> <v> <x> <r>`；正面 `4.712389 0.0592 0.084 0 13.5`，侧前 `4.15 0.0908 0 −0.24 19.0`；帧落 `_shots\v59\s169\`，给手机端看前先 `FileBatchUpload` 换 URL。

---

*本文件由 2026-12-19 根据真源与知识库整理；真源再变更时以真源为准，并回来更新第 3、4 节。*