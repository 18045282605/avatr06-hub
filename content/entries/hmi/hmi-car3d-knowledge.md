---
id: hmi-car3d-knowledge
title: 3D 车模知识卡：来源、相机、灯光、材质、三态、性能与交互
module: hmi
type: reference
tags: [HMI, 3D资产, glTF, 相机, 材质, 光影, 三态, 交互, 性能]
summary: 从 20261213 快照提炼的 3D 车模全量知识：阿维塔 06 原厂提取模型（344,071 面、无许可文件）、fov21 三态与 PRESETS、影棚布光与六色车漆配方、自适应 DPR 与倒影预算，以及只改俯仰不改朝向、禁滚轮缩放的 ORB 交互。
source: 20261213 公开站镜像 / car_full.html / glTF 源包 README / 座舱知识库 / DESIGN.md / 镜头线裁决
status: ready
created: 2026-12-19
updated: 2026-12-19
files: [content/files/hmi/20261213/car_full.html, content/files/hmi/20261213/avatr06-car-model-gltf-source.zip, content/files/hmi/20261213/avatr06-cockpit-kb.html, content/files/hmi/20261213/DESIGN.md, content/files/general/20261213/verdict-camera.md]
---

# 3D 车模知识卡

| 项 | 口径 |
|---|---|
| 知识来源 | 2026-12-13 公开站镜像（`car_full.html` 451,438 B CRLF / 入库 443,977 B LF，内容逐字节一致）；冻结值未动 |
| 适用 | 远端屏/主屏车模后续采用；与既有 `hmi-car3d-assets`、`hmi-camera-system`、`hmi-three-state` 互补，不覆盖旧结论 |
| 配套 | 元素取舍见 `hmi-car3d-elements`；与 surge next 的逐项差异见 `docs/changes/20261219-3d-mining.md` |

## 1. 车型、模型来源与许可

- **车型**：阿维塔 06（内部代号 E16）。双色车身，黑顶材质 `M_E16_CheQi_black` 不参与换色。
- **来源**：源包 `README.txt` 写明「从车机 3D 桌面提取」，固件路径为
  `/version/special_cust/ICHU3200E16-ADV/all/cn/HwCarControl3DResources/agpengine/ModelSplit/carOnly/`。
- **源包构成**（`avatr06-car-model-gltf-source.zip`，14,267,414 B，sha256 `7beea093…f8b4e`）：
  - `carOnly/ETC1S_Bright.gltf` / `ETC1S_Dark.gltf`：完整 PBR 两套光照格式，几何共用 `ETC1S.bin`（12,000,552 B）与 43 张 `*.ktx2`；
  - `car_lod/car_lod_lod.gltf`：轻量 LOD，34,458 面 / 0 贴图 / 1.1 MB；
  - `E12_shadow_2k_png.png` 等贴图也在包内。
- **实际模型台账**（读 glTF JSON 实测，非口述）：
  - 完整版：184 节点 / 136 网格 / 219 图元 / **344,071 三角面** / 65 材质 / 43 贴图（KTX2）/ 56 动画；生成器 `glTF-Transform v4.1.1`，必需扩展 `KHR_texture_basisu`、`KHR_texture_transform`。
  - `car_lod`：157 节点 / 117 网格 / 190 图元 / 34,458 面 / 35 材质 / 0 贴图 / 24 动画；生成器 `Khronos glTF Blender I/O v3.6.28`。
- **许可结论（重要）**：
  - 源包**没有 LICENSE 文件**；两个 `.gltf` 的 `asset` 与节点 `extras` 均无 license / copyright 字段。
  - 性质是**原厂车机固件提取资产**，不是公开开源模型。当前口径只能定为：**仅个人自用 / 内部验证，不得对外分发或商用**；若要随 APK 对外发布，需创始人/法务确认授权（列入待裁）。
- **可动节点**（均绕自身原点即铰链位置）：
  - 轮：`E16_QianLun_L/R`、`E16_HouLun_L/R`，绕 Z 轴；
  - 车门：`E16_QianMen_L/R`（∓62°）、`E16_HouMen_L/R`（∓47°），绕 Y 轴；门玻璃 `*ChuangHu*` 是独立件，开门时建议隐藏（等同降窗）；
  - 尾门 `E16_HouBeiXiangGai` 绕 Z 轴 +58°；充电口盖 `E16_YouXiangGai`、前储物箱 `E16_ChuWuXiang_EV`。
- **模型清理与归一化**（`car_full.html`）：
  - 模型单位不是米，按车长 4.85 m 缩放；现役归一化车高 `CANON_H = 1.4623`；
  - 删除反射探针球 `InSphere_*` / `OutSphere_*`、地面片 `HW_dimian_*`、`OutMaterial_plane`、隐藏原厂轮毂变体 `*Lun[BC]_*`；
  - 归一化后 `target = (0, 0.732, 0)`（源码 0.72，实测 0.732），包围球半径 `R = 2.7442`，保守盒 4.95 × 2.00 × 1.78 m。
- **现役打包（surge `car_full.glb`）**：344,071 面压到 12.72 MB（`car_full.glb`），40 张 KTX2；量化只允许 `NORMAL` / `TEXCOORD`，**`POSITION` 不能量化**（会破坏 83 个可动件/135 个 TRS 的原点与 1.2 m 偏移；`meshopt` 内部仍调 quantize，同样会踩）；首帧目标 < 3 s。
- **内饰包 `interior_v1.glb`**：1,666,944 B（1.59 MB）/ 9 节点 / 7 网格 / 66,264 面 / 6 材质 / 0 贴图；从同源模型按白名单抽出、沿用父链 TRS，无重归一化；默认全关，只有座舱/音效页显式打开，挂 layer 1，不参与整车倒影；白名单不含地板，座椅/中控底部悬空（已知）。

## 2. 相机与镜头参数

- **相机**：`PerspectiveCamera(qnum('fov', 28), 16/9, 0.05, 200)`；宿主实际通过 URL 固定 `fov=21`；远景交接位需要 `camera.far` 200，所以交接位缩车模而不是拉远相机。
- **位置公式**：`p = target + d·(cos e·sin a, sin e, cos e·cos a)`，`lookAt(target.x, target.y + aimTy, target.z)`。
- **距离**：`d = camR ? camR·punchK : radius / sin(fov/2) · 1.02 · zoom · punchK`；`camR` 有值时走米制球面，没值时走 zoom 相对倍率，两套几何不能混用。
- **视锥偏移**：`camera.setViewOffset(w, h, w·VO, h·VOV, w, h)`；`VO` 在 v8.4 被 clamp 到 **[-0.35, 0.35]**（S1 终点要把车往右推回画面中心），`VOV` 默认 0。
- **三态机位（live 口径 r11.3 / phi 77.5 / fov 21；旧 r7.3 / phi76 / fov28 已作废）**：

| 态 | theta | phi | r | 车宽实测 | 备注 |
|---|---|---|---|---|---|
| cold（未 ready） | 0° | 77.5 | 13.5 | 25.51% | 正面远场空场 |
| front（ready+P） | 12° | 77.5 | 11.3 | 36.21% | 3/4 前脸；`V_FRONT=0.084` |
| side（D） | 19° | 77.5 | 11.3 | 41.29% | 只绕 Y 轴；`V_SIDE=0.107`，车底 68.26% |

- **PRESETS 其他关键机位**（全部相对 HOME）：
  - `horizon`：`a=HOME.a+0.56`、`e=-0.02`、`z=0.49`、`v=0.018`、`x=0`（正前低机位，车占画宽约 55.8%、车下留 22.6%）；
  - `head` / `side` / `doors` / `tail` / `paint` / `top`：`a` 偏移 −0.70 / +1.45 / +1.45 / +2.85 / −0.30 / +0.35；
  - `musicStart`：a −1.5708 / e 0.2182 / r 10.400 / VOV 0.084；`music`：同角 z 0.7489 / r 11.500；
  - 充电页：进页 800 ms 后自动起 5000 ms 纯 Y 轴环绕（首尾各静止 120 ms，中段 4760 ms 匀速 6°/s 转 30°，148°→178°，phi 70 / r 3.3，播完停在 178° 不回位；全工程仅此一处）；
  - 设置页七机位（`camLight` / `camDoors` / `camSound` / `camStatus` / `camCharge` / `camMode` / `camCabin`，旧 `camClimate` / `camSeat` 留档作废）：theta 相对 FRONT、`e=(90-phi)π/180`；`camCabin` 为 `a=π/2, e=1.15, z=1.02`（内饰包）；`setting` 为 `a=HOME.a, e=HOME.e, r=19.0, x=-0.24`；
  - 交接位 `handoff`：`a=HOME.a−0.10, e=0.09, z=HOME.z, s=0.0467, v=-0.138, x=-0.004`（占屏宽 2.19%，靠缩 root + 接地阴影，不是拉远相机）。
- **运动规则**：`flyTo` 从当前 `azim/elev/zoom` 起算可打断；`RELAY` + `relayOf` 在 |Δa|≥arc 或 |Δe|≥de 或 |Δz|≥dz 时抬中继拱，把 N×(N−1) 压成 O(N)；拱用 sin²（端点值与斜率均为 0），整条轨迹只用一条缓动；角度用 `wrapPi` 归一；手动操作后 `manualCam` 锁 15 s。DESIGN 里「phi 跳变 >35° 先抬 r 20%」在源码中未见对应实现，只作设计参考（未验）。
- **微动**：`stepMicro` 只动注视点，不动角度；`target.y = 0.72 + sin(t·0.7)·0.006`，`target.x = sin(t·0.43)·0.004`；飞行或拖拽时归零；静止超过 2.5 s 进入 idle 时冻结并复位，不做阶梯式位移。
- **回弹（现状：通用落位已取消，只有音乐页保留）**：
  - 通用 `stepPunch` 函数仍在（260 ms，`punchK = 1 − 0.008·sin(πp)`，向里收 0.8%），但 `stepFly` 落位明确写 `mPunch = 0; punchK = 1;`（注释：实测 0.8% 推近会被读成"又放大了一次"），所以**当前飞行落位不回弹**；
  - 音乐页专用 punch：进入音乐页后 1020→1240 ms（220 ms），`punchK = 1 + 0.012·sin²(πp)`（峰值 +1.2%），仍生效；
  - 两条都只乘距离 `d`，不动 fov / 角度。

## 3. 灯光方案

- **渲染管线**：three r160 ESM；`WebGLRenderer({antialias:true, alpha:true})`；`outputEncoding = sRGBEncoding`；`ACESFilmicToneMapping`，默认曝光 0.92，SATIN 档 0.95；不开实时 `shadowMap`（低模阴影按面片走会出锯齿硬边，落地感交给预烘阴影）。
- **环境光（影棚球幕）**：SATIN 默认用自建 `studioEnv()` 连续渐变球（`cTop 0x20262c`，`cHor 0x6a7176`，含顶部主条、两侧弱辅助条、侧柔光箱、地面反光等，中间主条亮、两侧降为弱辅助），经 `PMREMGenerator.fromScene(..., 0.02)` 预过滤；非 SATIN 退回 `RoomEnvironment`，sigma 0.04。`pmrem` 只喂 `scene.environment`，不在场景里留可见光源。
- **直射光（SATIN 默认档）**：

| 灯 | 颜色 | 强度 | 位置 | 作用 |
|---|---|---|---|---|
| key | `0xeaf2ff` | 1.18 | (−5, 7, 6) | 主光，铺侧面 |
| rim | `0xa8c9d4` | 0.52（浅色漆压到 0.26，深色漆 0.55） | (6, 3, −7) | 轮廓光；key:rim ≈ 3.4:1 |
| hemi | `0xe6e9ed / 0x14100b` | 0.20 | — | 只兜底填暗部，不许压到 0（压到 0.10 时金属漆发黑） |
| fill | `0xeef3f8` | 0.55（`?fill=` 可调） | (−8, 3.5, 1) | 补前脸 |
| side | `0xeaf0f5` | 0.60（`?side=` 可调） | (0, 2.5, −8.5) | 补暗侧门板 |

- **落地阴影**：预烘焙 `E12_shadow_2k.png`（纯黑 + alpha，repeat 2.3）+ 四轮轮影；不使用实时阴影贴图。
- **平面倒影**：独立 `WebGLRenderTarget` **2048×1152**，车体沿 y=0 镜像后经 11 次采样竖向模糊，按 `reflKey` 条件更新；交接/换层用 `uRefl` 淡出，避免 344k 面每帧渲两遍。
- **车灯语义**（`applyLight`，档位不碰灯）：4 档 `0 自动 / 1 近光 / 2 远光 / 3 关闭`；大灯 `M_E16_DaDeng|WeiZhiDeng|Light`，尾灯 `ShaCheDeng`（暗红 0.75），转向/雾灯/反光板无信号一律灭，车内氛围灯 `FengWeiDeng` 常亮；模型出厂 `emissiveFactor` 全是 1，所以开关必须是显式写 0；灯组还带地面光条（beams opacity 0.92 / 远光 1.0）。
- **五档背景染色**（`STAGE_COL`，背景唯一取色来源）：`park` 中性无色、`eco`、`comfort`、`sport` 靠聚不靠亮（`fall 1.6`、`gr 0.63`）、`custom`；骨架统一为 `skyTop L*≈5.6 / skyMid 3.5 / ground 3.0`，色度 `C*≤8`；档位切换 600 ms 淡入且慢于镜头；旧 vc104 色值与 5 档旧 MODE_TINT 作废。日/夜主题由 `THEME_DARK` / `THEME_LIGHT` + 时段色相 ±6°（1500 ms）控制，浅色主题在旧代码里只是切换哨兵，不代表新日间皮基线。
- **背景结构（v6 重制）**：整球 `skyDome`（半径 150，64×32）+ 同源辉光/雾 `uMist/uHalo/uBgPaper` + 单中心径向光晕（中心钉在车顶上方 0.4 车高处世界坐标，四角暗角 0.35）+ 地面五层（albedo 斑驳 L0 / 细砂法线 L1 / 大尺度 L2 / 接缝带 L3 / 接触阴影 L4）；地面 roughness 禁止 <0.45，车身清晰倒影高度必须为 0。

## 4. 材质与车漆

- **主车漆材质事实**：主漆 `M_E16_CheQi` 在 r160 回读里是 `MeshStandardMaterial`（没有 clearcoat BRDF 分支），黑顶 `M_E16_CheQi_black` 才是 `MeshPhysicalMaterial`；代码里写的 `clearcoat / clearcoatRoughness` 对主漆是**无 BRDF 效果的数值**，当前观感主要靠 `metalness / roughness / envMapIntensity` 与 `studioEnv`。若要让主漆真正有清漆层，需把主漆换成 Physical 材质并复测，属待裁/优化项。
- **六色配方**（`PAINTS`，改副本不碰 GLB 共享材质；黑顶跳过；换色 520 ms smoothstep，飞行中排队）：

| id | 名称 | hex | metalness | roughness | clearcoat | ccr | envMapIntensity | 备注 |
|---|---|---|---|---|---|---|---|---|
| orig | 原厂色 | null（模型自带） | 0.42 | 0.22 | 1.00 | 0.060 | 默认 | 还原 origPaint |
| pearl | 珠光白 | `0xe3e3de` | 0.50 | 0.32 | 1.00 | 0.090 | 默认 | 半哑清漆 |
| silver | 星银 | `0xa7aeb2` | 0.40 | 0.22 | 1.00 | 0.050 | 0.85 | |
| sand | 暖沙 | `0xb2946a` | 0.34 | 0.24 | 0.70 | 0.130 | 0.85 | 哑光感的低清漆档 |
| blue | 深海蓝 | `0x2d4356` | 0.26 | 0.24 | 1.00 | 0.070 | 0.55 | 深色漆压 env，防整台变白镜 |
| black | 曜石黑 | `0x1c1f23` | 0.30 | 0.18 | 1.00 | 0.050 | 0.45 | 同上 |

- **配方教训**：暗棚里 metalness 0.90 + 近黑基色 + 深色球幕会把颜色吃光；金属度落在 0.4~0.75，亮度交给 clearcoat / 环境；`clearcoat` 不要写 0（three 的 `USE_CLEARCOAT` 按 >0 决定，0 会触发 shader 重编译掉帧）。
- **其他材质 LOOK 表**（实测调过）：

| 材质 | 关键参数 |
|---|---|
| 轮毂 `M_E16_LunGu*` | metal 0.85 / rough 0.26 / env 1.6（SPORT ×1.10） |
| 轮毂金属 `M_E16_LunGuJinShu` | metal 1.0 / rough 0.12 / env 1.3 |
| 轮胎 `M_E16_LunTai*` | metal 0 / rough 0.80 |
| 玻璃 `M_E16_BoLi` | metal 0 / rough 0.03 / env 2.4 |
| 车窗 `M_E16_CheChuangBoLi` | metal 0.2 / rough 0.02 / env 2.8 / opacity 0.88（再透会看到空腔破面） |
| 胶条 `M_E16_JiaoTiao` | metal 0.05 / rough 0.75 |
| 高亮黑 `M_E16_GaoLiangHei` | metal 0.55 / rough 0.16 / env 1.35 |
| 黑色塑料 `M_E16_HeiSeSuLiao` | metal 0.10 / rough 0.55 |

- **车身材质后处理**：`addBottomAO` 与 `CAR_BAND`（光泽带）共用唯一 `onBeforeCompile` 注入到主漆上——车底按世界高度/法线压暗（替代 AO 贴图、不加面），肩线光泽带用对象空间参数（`uBy 0.99 / uBh 0.16 / uBz 0.88 / uBE 0.80`）驱动，不铺地面、不加透明片；高光沾环境色通过同一 hook 里的 `totalSpecular *= uRimTint` 实现（只乘高光项，不动 diffuse）。
- **橘皮**：`orangePeel()` 函数仍在源码里，但 12-10 用户裁定弃用，`peel` 恒为 null；surge 12-11 真源已把函数删除。
- **参考区间（座舱知识库 material 表，仅当评估参考，不是现役配方）**：素色漆建议 metalness 0.55–0.70、roughness 0.35–0.45、clearcoat 0.8–1.0、ccr 0.12–0.18；金属漆 metal 0.70–0.85、rough 0.28–0.36、ccr 0.06–0.10；珠光/变色龙另加 iridescence。现役以 `PAINTS` 与 `LOOK` 为准，不要拿知识库建议值覆盖。
- **贴图/资源事实**：`car_full.html` 只引用 4 个外部资源：`car_full.glb`、`interior_v1.glb`、`E12_shadow_2k.png`、`M_E16_LOGO_BaseColor.png`；atlas 0 次；光照贴图路线已判废（详见 `hmi-car3d-assets`）。

## 5. 三态与档位联动

- 首页三态：cold（未 ready，正面远场 r13.5）→ front（ready+P，3/4 前脸 r11.3，theta 12°）→ side（D，侧向 r11.3，theta 19°）；冷启→P 同时推近 + 12° 偏转，不是只改 r；车宽收窄只改 theta，r 会带崩 front，phi 不改车宽。
- 档位宏 P/R/N/D 与相机绑定，450 ms 去抖；手动操作后 15 s 锁；`hudSetting` 进入设置页时收起 S0 底（hudTop / hudSpine / brkL / brkR / dialS0 / readyS1），并压掉部件标签。
- `ORB` 只绑定 `?pose=front` 自动唤醒；首页三态、设置页、充电环绕、音乐页各自走 PRESETS + flyTo 同一张表，不另起相机。
- 三态实测验收值见 `hmi-three-state`；当前合计：P 车宽 35.3%（904 px）、D 车宽 39.3%（1006 px）、D 车底 66.9%、车左缘↔左卡 83 px = 31.2 dp。

## 6. 性能预算

- **代码内自适应（`car_full.html`）**：
  - DPR 上限 `PR_CAP = min(2.6, devicePixelRatio)`，常态/恢复 `PR_RESTORE = min(PR_CAP, 2.15)`，下限 1.85，每次降 0.30、每次升 0.20；
  - 每 1 s 统计：连续 2 s <44 fps 降 DPR；≥54 fps 连续 3 次或稳定 10 s 回升；<30 fps 连续 3 s 光尘减半、6 s 全关；
  - 静止降帧到 3 fps 级；`DIRTY` 脏标记跳过重绘；倒影按 `reflKey` 重算、换层淡出；全工程 344,071 面 / 渲染约 275,715 面 / ~180 draw calls；
  - 性能取证口 `#perf`（`?perf=1`）显示 `fps / 面数 / draw / refl / pr / drops`。
- **20261213 快照实测/目标**：首帧 <3 s；car_full.glb 12.72 MB；40 张 KTX2；`interior_v1.glb` 1.59 MB / 66,264 面；3D 桌面演示 GPU 占用约 35%。
- **座舱知识库性能基线（通用参考，非本项目实机）**：8295 跑 3D Launcher 30 fps / GPU 26–28%；8155 30 fps / GPU 55–56%；MTK 8668 GPU 55%；RK3588（UE）30–35%；持续旋转 P90 帧时间 ≤16.7 ms；空闲允许 3–5 fps 但要做 30 min 热稳定性；20 MB GLB 冷启首帧 <3 s；APK 建议 <20 MB。
- **未验**：以上代码常量来自源码，未在实车/车机 WebView 复测实际 FPS、显存、温升与首帧；3D WebView 在 TCG 曾崩，车模画面仍未验（见团队口径）。

## 7. 交互（旋转 / 缩放）实现

- **ORB 交互层**（§59.4，挂在 FIN 之上，自有域，不写全局 pointerDrag 钳制）：
  - 只做**俯仰**：`elev` 由竖直拖拽改，`0.0062 rad/px`；`elev` 限 `[0.034906585, 1.134464014]`（约 2°–65°）；
  - **朝向固定**：`azim = ORB.A = 3.874631`，`zoom = 1`，不随拖拽改；
  - **距离随俯仰线性联动**：`e` 从展开 `0.052360`（r 11.3）到收拢 `1.134464`（r 13.5），`camR = r(e)`，可逆；
  - **缩放禁用**：`wheel` 一律 `preventDefault()` 并计数 `wheelN`，滚轮不允许改 zoom / camR；无捏合缩放逻辑；
  - **回弹**：5 s 无操作，700 ms easeOutCubic 回 collapsed；拖拽中不打断；`pointerup` 重置计时；
  - **唤醒**：仅 `POSE_REQ === 'front'` 时 `ORB.auto = true`，首次触屏才 `orbEnable(true)`，未触屏保持宿主姿态；宿主可调 `window.__orbitEnable(v)` 显式开关；调试口 `__orbitDbg()` / `__orbitSweep(e)`。
- **画布通用指针**（非 ORB 域，整车看车）：
  - 鼠标/触摸拖拽改方位：`azim -= dx·0.007`，`elev = clamp(elev + dy·0.004, −0.08, 0.75)`；触摸与鼠标互斥；
  - 无滚轮缩放、无 pinch；自动旋转 `spin` 默认 0.05 rad/s（URL `spin` 改，0 关闭），手动操作后暂停；`manualCam` 15 s；
  - 点击判定：位移 <12 px 且时长 <480 ms 才算点击；先 raycast，再按部件世界盒投影矩形兜底；13 个部件（`PART`），7 个可开合（门/尾门/前备箱/充电口等），门开度 4 档 `[0, 0.32, 0.66, 1.0]`；
  - 选中态：`chipEl` 胶囊跟随/显示（2.2 s 自动收），`partsBarEl` 13 件入口条默认隐藏、仅 `?parts=1` 显示；`?pick=0` 关闭整页触摸拾取。
- **交接位缩放**：`handoff` 不拉远相机（far 200 会裁车），改为 `root.scale = 0.0467` + 同步接地阴影/轮影等 `tied` 件，背景逐像素不变。
- **与 surge next 的交互差异**：ORB、通用拖拽、拾取、`wheel` 禁缩放、`stepPunch` 260 ms/0.8% 在两边**完全一致**；差异集中在 `VO` clamp（快照 `[-0.35,0.35]` vs surge `[0,0.35]`）与 S1 相机/时钟终点（快照 `S1CAM z0.740 tx0.34 vo-0.127`，`S1CLK 158→92.4`；surge `z0.770 tx-0.95`，`S1CLK 255.6→117.15`）。

## 8. 与当前 surge next（`5fe98459`）只读对比摘要

- 基线：`20261213` 快照 7,461 行 / 443,977 B（LF）；surge `next` 6,957 行 / 407,242 B；diff 为 −701 / +197 行。
- surge 的 `car_full.html` 基础版本早于快照，后续只摘了 lean-linkage 28 行增量（commit `074060a6`，驻车锁 / smart / pending 补放）；因此**快照有、surge 无**的主要是：S1 一镜到底整套（NEO_WM 字标、NEO_DIAL 星盘、SPINE 竖排字符、s1Col、READY、时钟飞行）、背景 v6 重制（整球 skyDome + 同源辉光/雾 + 新光池参数）、`hudSetting`、`setAim`、`VO` 负下限、S1 相机新参数；**surge 有、快照无**的是：H2 驻车锁（`__stageParkLock`）、H8 灯光待放（`__lightOnPending`）、`__modePending`、smart 档背景色。
- 逐项灯光/相机/控制逻辑差异与完整被删清单见 `docs/changes/20261219-3d-mining.md`。

## 9. 未验与待裁

- **许可待裁**：源包无 LICENSE，属原厂固件提取；对外分发/商用需确认。
- **未验**：未跑 WebView 实际画面（灯光/材质/倒影观感未肉眼复核）、未在实机测性能/热稳定/首帧；`interior_v1.glb` 无地板导致的悬空已知未修。
- **口径冲突，勿覆盖现役真源**：
  1. 既有 `hmi-camera-system` 写「`VO` clamp [0,0.35]」与快照 v8.4 `[-0.35,0.35]` 不一致；其「落位 220 ms punch 只乘 d、峰值 1.012」与源码不符——快照/ surge 的飞行落位已明确不回弹（`mPunch=0; punchK=1`），220 ms/+1.2% 只在音乐页路径保留；其代码示例还混用了 FOV 回弹。已列待裁，未改旧条目。
  2. 座舱知识库里的 `camera`（12 条）与 `material`（10 条）是早期通用建议值，和现役 `PRESETS` / `PAINTS` 不同，不得当规格覆盖。
  3. 包内 3D 页面不涉及红绿灯坐标；红绿灯现役真源仍按团队冻结口径（环心 781 / 右缘 802，旧 1012/1042/1153/1104 作废），本卡不引用旧坐标。
  4. 快照 `THEME_LIGHT` 为全 null 哨兵，不代表日间皮基线；日间/夜间切换口径待主屏任务统一。
  5. 快照主线（S1/背景 v6）与 surge next（驻车锁/smart/pending）分叉，主屏车模若要合并，必须逐项裁决，不能整文件覆盖。
