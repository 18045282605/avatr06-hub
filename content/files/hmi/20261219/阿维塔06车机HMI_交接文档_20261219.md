# 阿维塔 06 车机 HMI · 交接文档

> 版本：2026-12-19 ｜ 性质：项目上下文 + 设计理念 + 心得 + 目标，给接手团队的一本通
> 怎么读：第 1 章 10 分钟看完能接手；第 2–4 章是"我们为什么这么做"；第 5 章是目标与现状；第 6 章是操作手册；附录是速查。

---

## 0. 一句话

我们在把一台**阿维塔 06 的中控车机**改造成一块"以车为唯一主角"的 3D HMI：驻车看车、READY 后变娱乐封面、行车时一镜到底切到驾驶态；同时把原厂 SR、远端屏（天际屏 4032×284）、音乐、米家、天气都收进同一套视觉与交互语言里。所有结论、参数、裁决与素材沉淀在一个在线资料库（`https://37pi0j4nbv7ab3y0kpg.traesite.cn`）里，会话之间靠这个库共享记忆。

项目没有"某一天完工"的终点，它是一条**持续缩小不确定性**的工程线：能量的绝不算，能定的绝不反复讨论，否掉的方案连理由一起留档。

---

## 1. 上下文一页纸

### 1.1 车机事实（硬约束，别每次重测）

| 项 | 值 |
|---|---|
| 设备 | 阿维塔 06 中控，序列号 `R3258H241597`，product `ICHU3200E16-ADV` |
| 系统 | Android 12 / SDK 31，abi arm64-v8a，**无 root**，**无 car_service** |
| 活跃用户 | **12**（`pm / am / input / settings / appops` 全部要带 `--user 12`） |
| 主屏 | `control_panel`，2560×1440，density 426（≈2.6625×） |
| UI 逻辑画布 | 2474×1184 ≈ 929×445dp；行车安全区 y 48–369dp，仅 321dp 高（只装得下两行） |
| 3D 可用区 | x 1420–2540 / y 0–1000（1120×1000） |
| 副屏 | display 1，`cluster_panel`，4032×284 @320dpi（app 可用高 188） |
| 芯片 | 9610A（CPU 200k DMIPS；GPU 约 1.1–1.5 TFLOPS 推算，未实测） |
| 触控最小 | 88px（与标杆 90px 同量级） |
| 装包 | `adb install` 会被 `installpolicy=4` 拦死；唯一通道是 HDB 直装 |

### 1.2 三台机器和它们各自的东西

| 机器 | 角色 | 关键路径 |
|---|---|---|
| **宝宝机**（Windows，用户 hjklu） | 源码唯一真源 + 素材/裁决/回执 | 源码：`E:\车机工程\carwork\caroverview`；素材：`C:\Users\hjklu\carwork\`；历史会话：`C:\Users\hjklu\Doubao\chats\` |
| **云主机 vm**（Linux） | 资料库工程 + 设计真源 | `/home/user/hub`（hub 工程，本地 48 条）；`/home/user/Doubao/chats/38458230931325442/`（DESIGN.md 等） |
| **DESKTOP-HMMEEES**（Windows） | Trae IDE + 部署 CLI；旧 SR 探测物料 | `trae-deploy.exe` 在 `C:\Users\Administrator\.trae-cn\plugins\trae-remote-official\deployment\0.0.43\...`；旧物料在 `C:\Users\Administrator\carwork` |
| **真车机** | 验收现场 | 只能在 DESKTOP 类可连车机的机器上 adb 连（当前不在线） |

### 1.3 工程真源与它的样子

- App：`com.avatar06.overview`，入口 `OverviewActivity`；**Compose（UI 壳）+ WebView（three.js 3D 车模）** 两层。
- WebView 真源：`assets/web/v2/`，核心是 `car_full.html`（约 451 KB，**只有渲染线能写**）、`sr_handoff.js`、`sr_world/sr_world.html`、`mode_tints.json`、`theme.dark/light.json`、`fonts/`（10 个 woff2）、`three.module.js`、GLTF/KTX2 加载器。
- 3D 资产：车模 344,071 面 / 13.3 MB / 485 对象 / 43 张 KTX2 / 包围球半径 2.7442；内饰 66,264 面 / 1.67 MB / 9 节点 / 6 材质（两遍渲染 +7 draw call）。真源只引用 4 个资源：`car_full.glb`、`interior_v1.glb`、`E12_shadow_2k.png`、`M_E16_LOGO_BaseColor.png`。
- 当前在车版本：**vc367 / 2.31.78**，40,433,430 B，SHA256 前 8 `33e92b4e`，SHA1 前 8 `ed0ce887`。
- vc367 修的真 bug：`OverviewActivity.kt` 290–293，原判定挂在调试 extra `forceReady` 上，真机恒 false，踩 READY 后镜头压回 S0、不切 S1。改为 `externalReady = forceReady || VehBus.ready`。

### 1.4 版本谱系（备查）

| 版本 | 内部号 | SHA256 前 8 | SHA1 前 8 | 备注 |
|---|---|---|---|---|
| vc361 | 2.31.72 | `05E73D98` | — | 可用 |
| vc362 | 2.31.73 | `A4C39EA3` | — | 可用 |
| vc363 | 2.31.74 | `96E09919` | — | S1 字标去除 |
| vc364 | 2.31.75 | `5B0DAA9D` | — | **res/font ttf 崩，禁装** |
| vc365 | 2.31.76 | `7559E429` | `1289077F` | 字体回退版 |
| vc366 | 2.31.77 | `C03ED91B` | `293D9AD2` | S0/S1 定型帧采集版 |
| vc367 | 2.31.78 | `33e92b4e` | `ed0ce887` | **当前在车** |

### 1.5 资料库站点（共享记忆）

- 线上：`https://37pi0j4nbv7ab3y0kpg.traesite.cn`（Trae 站点 ID `37pi0j4nbv7ab3y0kpg`，static-web，所有人可见）。
- 现状（2026-12-19 核对）：**53 条 / 41 个附件 / 4 个模块 / 133 个标签**；模块分布 HMI 19、通用 15、远端屏 10、音乐 9。云端另有 Supabase 主副本 + `/admin.html` 编辑页与 `/api/v1/entries`、`/api/v1/files` 接口（Trae 会话维护）。
- 入口约定：`/llms.txt` → `/data/manifest.json` → `/data/index.json` → `/content/entries/<module>/<id>.md` → `/data/files.json`。
- 本地 vm 的 `/home/user/hub` 是 12-13 从线上镜像重建的工程（自写 `scripts/build.mjs`，`node scripts/build.mjs` 可出 `data/*.json` 与 `llms.txt`），目前 **48 条 / 37 附件**，落后线上那 6 条（见 1.6）。
- 附件目录约定：`content/files/<module>/<yyyyMMdd>/`，原文件名只把空格换短横线；不压缩不转码。
- id 前缀：远端屏 `fs-`、HMI `hmi-`、音乐 `music-`、通用 `gen-`（旧条目里有语义前缀如 `design-tokens`）。

### 1.6 线上比本地多出来的 6 条（Trae 会话 12-13 之后补的，接手先读）

| id | 标题 | 为什么要读 |
|---|---|---|
| `hmi-handoff-20261213` | 阿维塔06 交接包 2026-12-13：百度整窗与 skybar 叠层 | 巡航路线 A/B 现状、skybar 桥方法表、像素常量、四条待取证 |
| `music-qqmusic-card-handoff` | QQ音乐 3.18 卡片接入交接包 | 改包线已判死，桥接 App 成品已出只差上车 |
| `fs-remote-renderer` | P 档长卡 4032×284 渲染器（HTML 1:1） | 远端屏 1:1 渲染常量与误差（卡边界 0px、圆角差 1.07px） |
| `fs-trae-workbench` | 远端屏推进工作台：Trae 三层闭环与写回协议 | L1 预览 / L2 执行 / L3 取证的闭环做法 |
| `gen-ai-ops` | 多会话协作手册：分工、提示词合同与开源素材 | 主控 + 渲染 + 素材 + 上车四线怎么分 |
| `gen-shared-memory` | 共享记忆协议：会话怎么读、怎么写、怎么交接 | 云端写入才算进入共享记忆；交接块模板 |

### 1.7 大事记（时间线）

| 时间 | 阶段 | 产出 |
|---|---|---|
| 12-04 | 起步 | 拿到车模 glTF 源（13.6 MB zip）、`car3d_full.html` 初版、在 MuMu 里跑通 3D 车模 |
| 12-05 | 上车探测 | 上车作战包、探测清单、原厂转场拆解；阿维塔座舱知识库 HTML（20 表 596 条→后续 35 表 1261 条） |
| 12-06 ~ 12-07 | 设计体系成型 | DESIGN.md（132 KB / 1818 行）、design_tokens.json、12 条工程通则、七线裁决文件、vc113 合体包、设置页六机位 |
| 12-08 | 视觉重做 | 排列四版、视觉重做、去卡片化、环境双档、背景地面深化、P→D 一镜到底预案 |
| 12-09 | 参数定档 | 音乐页 1000ms 三段式参数表、打断三档判据、反解 PRESETS.music、sr_world 结项、米家线首轮、学习线清算（53 份只留 1 条） |
| 12-10 ~ 12-12 | 首页改版 S0/S1 | vc361→vc366：S1 布局（环消散、时钟左移、车右置）、海报字体统一、大封面 + dock 条、米家/座舱标签去除 |
| 12-13 | 资料库整合 | 三机资产盘点写入 hub 站点；vc367 修"踩 READY 镜头不跟"；同日 Trae 会话接手部署，线上到 53 条 |
| 12-13 之后 | 巡航 / 音乐 / 远端屏 | 百度整窗投副屏 + skybar 叠层（路线 B 主线）、QQ 音乐桥接 App、远端屏 1:1 渲染器、多会话协作手册 |

---

## 2. 我们做了什么（成果盘点）

### 2.1 产品侧（车机上真正跑着的东西）

1. **三态首页**：S0（迎宾/驻车远景，车后 AVATR 字标 + 环）、S1（READY 后的"手机桌面"式娱乐态：左上小钟、大专辑封面、底部 dock 条里装米家卡与天气卡）、D 档驾驶态。
2. **一镜到底相机系统**：`PRESETS` 相对角机位表 + `flyTo` 从实时姿态起算（可打断）+ 中继位 O(N) + 整条折线一条缓动 + 落位 220 ms punch 回弹 + 静止微动。
3. **三态实测过线**：P 车宽 35.3%（判据 36.2±1%）、D 车宽 39.3%、D 车底 66.9%、D 车左缘↔左卡右缘 83px = 31.2dp（判据 ≥24dp）。
4. **原厂转场拆解**：12 段转场硬切 0、黑帧 0，唯一暗场 267 ms；页面切换是提亮不是压黑；车模入场 13× 缩放 + 8% 过冲。
5. **SR 遮挡转场**：`sr_handoff.js`；从车身轮廓外扩 300 ms 盖满，遮罩色雪地 `#acb5de`，盖满才 `onCover` 切 app；`handoffSnow` 退远俯视。
6. **sr_world 渲染器**：85,364 B，默认 `mgeo=3/mgp=1/po=1/pof=-1`，calls 134（上限 240），四组 60 s 帧时 mean 16.8 ms，p99 约 20–24 ms。
7. **米家模块**：`MijiaAuth / MijiaCloud / MijiaRepo / MijiaPanel / MijiaActivity` 六文件，vc154/vc155；主屏米家卡契约（3 场景键 + 设备摘要），卡高 178.8dp，离线全灰、演示标"演示"。
8. **音乐页**：1000 ms 三段式参数表 + 打断三档判据 + 卡片矩形反解 `PRESETS.music`（a −1.5708 / e 0.2182 / z 0.7489）；音乐内核对接约束六条硬规则。
9. **字体探索**：明确判死 res/font 打包 woff2/ttf（Minikin 拒载）、圆胖体、900 ultrabold 描边；现用 sans-serif-condensed Bold 替代；`assets + Typeface.createFromAsset` 是唯一未试路径。

### 2.2 工程侧（工具与脚本）

- 宝宝机 gradle 编译绕法（用物理路径 `E:\车机工程\carwork\caroverview` + `--no-daemon`，避开 C: junction 上 AGP 删中间文件失败）。
- HDB 直装：`CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 <apk> 12`，认 `commit-called`。
- 远端屏投送：`am start --display 1` 被 `DisplayControlPolicy` 拦成 result=102 → `am display move-stack <rootTaskId> 1` 绕过；浮窗必须换 display 1 的 WM 上下文并先起宿主让 uid 在场。
- 巡检/取证：CDP 取帧（abstract socket 随 WebView 主进程轮换，每次重查 `devtools_remote` pid 并重做 `adb forward`；页面内等待用 `setTimeout`，不嵌套 rAF Promise；`flyTo` 必须 ms>0；飞行期不发 evalJs）、SurfaceFlinger `--timestats` 看 present2present 直方图。

### 2.3 知识侧（资料库与文档）

- `DESIGN.md`（132 KB / 1818 行，设计真源）、`design_tokens.json`（39 KB）。
- 七本裁决档案：工程 1522 行、渲染 2487 行、UI 2138 行、远端屏 1743 行、镜头 1262 行、SR 1057 行、学习 1709 行；另有音乐、米家两本小裁决。
- 工程总设计师手册（390 行，三条硬边界 + 十二条通则 + 裁决五问 + 禁令清单）。
- 上车作战包 / 探测清单 / 验收记录 / 设备令牌 / 八线状态账本 / 待裁台账 / 回执（镜头线 v5.7 1873 行等）。
- 在线资料库 53 条 + 41 附件（含 `AVATR 官方海报`、`vc366 S0/S1 真机帧`、车模 glTF 源、`阿维塔座舱知识库.html`、`car_full.html`、`sr_handoff.js`、远端屏 P/D 档图、三态首页简图、裁决原件等）。
- 两个交接压缩包已挂在线上条目：`avatr06_handoff_20261213.zip`（99 文件，百度改包 + skybar 工程）与 `handoff_qqmusic_card_20261213.zip`（125 文件 / 37.65 MB，QQ 音乐桥接工程）。

---

## 3. 设计理念

> 这一章回答"为什么这个界面长这样"。DESIGN.md 里 1000 多行细则都在解释下面五句话。

### 3.1 总纲五条

1. **光要有方向。** 暗底 + 斜光 + 一个主角。光池不许径向对称（那是灯泡），主轴偏 25–35° 才是布光。深夜色底 `#06090d` 到地平线 `#0d131b` 的一条线性渐变就够，不需要天空盒。
2. **换内容，不换骨架。** 换车漆、换模式、换车模、换车型——相机与版式不动，只换那一个变量。资产按"接地线 + 车高"归一化，不用包围盒中心缩放。
3. **面积决定时间。** 屏幕占比大的层要给时间，小的不给。背景染色 600 ms（要慢于镜头）、车漆 0 ms、事件横条 200 ms——不同步是故意的。车不动只切模式 300 ms，车在动时 600 ms，两个数分别来自蔚来 ES9 与 FlymeAuto 的实测。
4. **慢到看不出在动。** 充电页 6°/s、P 挡自转 0.0008 rad/s、粒子呼吸 4.2 s 与 6.7 s 错开。"动得让你察觉不到它在动"——这是"高级"唯一可执行的定义。
5. **减法不是删，是让一个东西成立——而我们的那个东西永远是车。** 空场不靠加背景，靠留一条车顶弧压底；状态不靠加发光物，靠光池变形；事件不靠弹窗，靠一条横条。任何"凭空新增的第四件东西"（球、虚拟人、宠物、装饰图形）一进来，减法就白做了。

### 3.2 一页摘要：十二条铁律

1. **一个主角，其余都是配角。** 主角面积 ≤55%，留白 ≥45%。
2. **强调色面积 <5%，同屏只准一个。** 想要"更醒目"先加位置差或字重，再加亮度，最后才考虑色相。
3. **状态点、当前项、开关、分段一律白色分级，不用色相。** 全站禁绿（除告警语义）。低饱和高级绿只允许做环境色（光/线/数值），与白不透明度同处一个明度维度，不做大面积填充。
4. **背景可以整片染色，UI 强调色必须归零。** 一片光可以，一道光禁止；但"能说清是什么物体"的形体发光除外（判据从"有没有线"升级为"这条线是不是一个东西"）。
5. **字号只有四档 44 / 28 / 20 / 14dp，跨度 3.14 倍。** 一屏里没有 44 和 14 各一个，就是没层级。
6. **边框只有一条 1px 白 12% 内高光。** 无外描边、无投影、无分割线。
7. **全站一个基准时长 200 ms。** 镜头是唯一例外（420–900 ms）。背景色相：伴随镜头 600 ms / 车不动只切模式 300 ms；跨层切换（SR↔3D↔影像）允许硬切 200 ms。
8. **机位只有一张表，页面不许自带默认值。** 任何页面第一帧就应该是目标位姿。
9. **地面必须"反射 + 阴影 + 距离衰减 + 三倍频噪声"四层齐。** 只有黑阴影 = 车永远飘着；只有反射没噪声 = 一块塑料台面。
10. **做完先量像素，量不过就是没过。** 目测"感觉可以"不算验收。
11. **所有 L\* 按实测值验收，名义值只作参考**（渲染链有 1.7 个 L\* 的系统偏差）。
12. **只有 UI 线打 gradle、只有 UI 线改 versionCode。** 镜头与渲染只改源码；合体靠解包比 SHA256，不看时间戳。

### 3.3 视觉语言的可执行规则

| 维度 | 规则 |
|---|---|
| 中性四级 | `#06090d` 底 / `#0d131b` 面 / `#141c26` 抬 / `#1b2531` 顶；**没有灰色值**，所有"灰"都是白色透明度 100 / 78 / 52 / 30% |
| 语义色 | Signal `#3FD6A0`（仅无背景染色的页面）、Alert `#FF6A3C`（唯一事件色）、Route `#7fe3ff`、Ambient `#A07BFF`；启用五档背景染色时 Signal 归零 |
| 五档背景染色 | park `#0E1319/#080C11/#05070A` r0.80 · eco `#0B2019` · comfort `#0C1C33` · sport `#4A0A08` r0.63 f1.6 v0.50 · custom `#2A1A4D`；半径等比压到 0.80:0.63（系数 0.571） |
| 字体 | 中文 HarmonyOS Sans SC（以原车为准）；数字 `tabular-nums`；字重只用 300/400/500；不做负字距；英文大写副标题只允许出现在 READY 这类状态位 |
| 间距 | 只用 4 / 8 / 12 / 24 / 40 / 64 |
| 圆角 | 卡片 24 / 面板 16 / 缩略图 12 / 胶囊全圆——只有四档 |
| 白化令牌 | 开关：开轨道白 20%、开旋钮白 100%、关轨道白 8%、关旋钮白 45%；分段：容器底白 8%、选中段白 18% 零描边；当前项白 100% 2dp 竖条；状态点白 100% 4dp |
| 胶囊按钮 | 高 56dp / 全圆 / 内边距 24dp / 字 20dp 500；默认底白 8% 字白 78%；当前底白 14% 字白 100%；危险只改字色 `#FF6A3C` 不做红底 |
| 卡片 | 圆角 24 / 内边距 24dp / 底 `#0d131b` / 无外描边无投影 / 1px 内高光；**卡内最多 3 组信息** |
| 图标 | 24dp 栅格 / 线宽 1.5px / 端圆 / 单色白 52%；一屏最多 4 个 |
| 玻璃三档 | G0 关（行车态 / 动画中 / 3D 在跑，backdrop none）→ G1 半（驻车静止，底 `#0d131b` α0.86，不 blur）→ G2 满（驻车静止、单层、下方完全不动，12dp blur + 内高光，渲染一次缓存复用）；禁 blur 半径动画、禁叠两层 |
| 边框光 | 全站唯一允许的动态边框，同屏最多 1 条，与 3D 动画同帧禁用；旋转族 2600ms（走完一圈即停）、呼吸族 2300ms（充电中）；光段 = 周长×0.18、core 1.5dp、halo 6dp，靠内晕不靠亮核 |
| 动效 | 基准 200ms FastOutSlowIn；镜头 `cameraMs(Δθ)=(420+|Δθ|×1.2).coerceAtMost(900)`，cubic-bezier(.22,.61,.36,1)；禁呼吸灯、粒子、装饰动画、每场景单独镜头轨迹 |

### 3.4 工程通则 P1–P12（每条新坑必须挂到一条上）

| # | 通则 | 一句话落点 |
|---|---|---|
| P1 | 共享状态必须只有一个所有者 | 层、可见性、camera mask、门态、挡位视觉——谁改谁负责兜回，最好根本不给第二个所有者（内饰整体挂容器打 layer 1，内部不再按名字匹配） |
| P2 | 传标量，不传坐标 | 3D↔UI 只交换 `projectSeat` 的 u/v、`interiorState()` 的档位、事件；必须跨口径先声明基于整幅 2560 还是 3D 区 1420–2540，只转换一次 |
| P3 | 刷新率是数据的属性，不是 UI 的 | 四档：≥10Hz 直改（车速/挡位/转向角）、1Hz 200ms 补间（SOC/续航）、0.2Hz 400ms（胎压/能耗）、事件即推（门窗/锁/充电口盖）；到达时间只随事件更新；轮子按真实时间累加 |
| P4 | 变化必须藏在运动里 | 换层、换材质、换 UI、换蒙版排在镜头运动 35–45% 处；镜头没动就直接换（内饰可见性延迟到转场 40%） |
| P5 | 两条管线不许打架 | 该亮的（发光/光晕/接触阴影/车道线柔边）走 unshaded 手写壳；该有材质的（车漆/内饰）走 PBR；禁在"压得住"和"有层次"间来回扫参 |
| P6 | 降级三级，不许假装成功 | 可用 / 降级可用（必须标注，读不到显示 `--`，未知是 −1 不是 0）/ 不可用（不打扰）；`INT.loading` 缓存 rejected Promise 要加重试+清缓存重建 |
| P7 | 层级靠明度，边界靠 1px 内高光 | 四级明度定层级，`hsla(0,0%,100%,.12)` 1px inset 定边界；禁彩色描边、四层卡片并列、渐变遮罩、逐浮层调圆角 |
| P8 | 减法优先于加法 | 任何"再加一层"先回答砍什么；背景已从 16 条光束砍成一条渐变，draw call 179，反而更高级 |
| P9 | 没有灰度的性能优化没有退路 | 每个重负载有开关：内饰两遍→单遍、KTX2 4096→2048、倒影/粒子/接触阴影可关、副屏停更 |
| P10 | 结论要有两个数字：真值 + 噪声底 | 同一 html 连跑两次平均像素差 1.304；"改前 vs 改后"单次对比不可靠，先跑 base→base2；帧率只看 SurfaceFlinger timestats，MuMu 帧率一律不作数 |
| P11 | 交付物即证据 | 一条线交付四件：文件名 + 字节数 + SHA/版本号（`aapt2` 读，不看文件名）+ 机位参数 `a/e/z/vov/vox`；少一件退回不看图 |
| P12 | 「不做」也是裁决 | 每条否决写清：否掉什么 / 为什么 / 什么条件下可重开；不写理由半年后会被重提一遍 |

### 3.5 裁决五问（任何"完事了"先过这五问）

1. 它解的是六个痛点里的哪一个？（内饰浮黑 / 高光砸 160 / Promise 缓存不恢复 / 400ms 轮询 / 门窗态不同步 / 车是死的）——解不了的是装饰，不是工程。
2. 它动了哪个全局共享状态？兜回去了吗？（P1）
3. 它的降级态长什么样？（P6）
4. 它的证据是哪四件？（P11）
5. 它让下一次迭代更快还是更慢？——权重最高的一问。

### 3.6 禁令清单（已经否掉，别再提）

- **视觉**：六卡高密度 · 七张成套图 · 四层卡片并列 · 贯穿全屏光带 · 彩色描边 · 拟人 IP · 撕边几何/彩虹渐变 · 全屏视频壁纸 · 多场景主题体系 · 首页把车拿掉 · 空间化卡片随场景漂浮 · 首页可见主题切换器 · 戏剧光/微距特写 · AI 玻璃球 · 3D 空间文字 · 待机时钟整页 · 底部三色点条 · 车模左移 · 香槟铜 · 橙色表达运动 · 纯黑虚空背景 · 开关整条填白 · 分段控件描边
- **交互**：设置树 · 门窗页四个 toggle · 55° 俯角 · 连续 360° 环绕 · 倾斜车身 · 座舱页硬切镜头 · 设计层装饰动画 · SR 用颜色分风险等级 · SR 画天空/云/月亮
- **工程**：换 Matrix Engine · 搬 MEFrost 资产 · 逆向车控协议（改走无障碍点原车 dock） · 接华为私有音频接口 · 内置 Rhine 播放器 · 照抄 Qt 版代码 · 伪装定位注入 · 改百度 22.2.1.64（已加固） · Filament 渲染车模 · 飞书推送（指令台只落本地 HTML）
- **音效页**：全屏三段无左栏 · 车模进音效页 · 染色页与音效页禁用绿色与一切彩色

---

## 4. 做了这么久的心得（真话版）

### 4.1 关于"怎么判断做对了"

- **先量再判，目测不算数。** 我们吃过太多"看着挺高级"的最后被像素表推翻。车宽 35.3% vs 判据 36.2±1%、圆角差 1.07px、车左缘↔卡右缘 83px=31.2dp——这些数字比任何形容词都有说服力。
- **一个结论要两个数字：真值 + 噪声底。** 同一份 html 连跑两次平均像素差 1.304、>8 差占 1.92%；"改前 vs 改后"如果差值落在噪声底内就不算变。没建立噪声底就下"通过"结论，下一次改动一定会翻案。
- **验收要能复现。** 同一组常量连续两次截图 SHA256 一致（远端屏渲染器 `0AA7EFC0…`）；版本只认 SHA，不认 versionCode、不认字节数、不认文件名（见过两个 APK 字节数完全相同 45,061,058 而 SHA 不同；也见过 `7.7.0_256.apk` 里其实是 `7.6.5`）。
- **模拟器有边界。** MuMu 是 x86 软渲染 + letterbox 压扁，帧率一律不作数；它只能验逻辑、验交互、验布局，不能下运镜/3D/帧率结论。真帧率只看 `dumpsys SurfaceFlinger --timestats` 的 present2present 直方图。

### 4.2 关于"为什么会踩坑"

- **绝大多数坑不是"缺功能"，是"多了一层"或"口径错了"。** 背景从 16 条斜光束 + 雾筒 + 地平线亮线 + 地面灯砍成一条线性渐变后画面反而高级（P8）；`1920×1080` 是污染源，谁先读它谁算错；`projectSeat` 出的是整幅 2560 的 NDC，拿去当 1420–2540 的热区就整体偏左 400–500px（P2）。
- **同一个坑会换马甲出现四次。** `cull_mask / layer / visible` 这族坑知识库里出现四次才有人发现是一件事——所以要把 1200 多条压成 12 条通则，新坑必须挂到某条通则上，挂不上说明通则不够或那不是坑。
- **降级做不好比不做更糟。** `INT.loading` 缓存了 rejected Promise，一次网络抖动 = 一次永久黑屏，且日志全正常最难归因；`AudioEffect` 挂 session 0 时 `setBandLevel` 返 SUCCESS 但声音一点没变——"假装成功"是最贵的 bug。
- **参数扫描是最后手段。** 渲染线为内饰浮黑扫了五轮光照参数，最后发现第一嫌疑是"切层时序"——`setInteriorVisible(true)` 立即生效导致内饰"啪"出现；把可见性延迟到转场 40% 比继续调光照便宜得多。先怀疑时序/所有权/口径，再怀疑参数。
- **在同一堵墙前要认得出来。** 字体试了 res/font 塞 woff2→ttf（Minikin 拒载 NotFoundException）、圆胖体 Baloo/Fredoka/Nunito、900 ultrabold + 描边、Compose 默认字钟——全否。剩下 `assets + Typeface.createFromAsset` 唯一一条路未试；再不通就接受 sans-serif-condensed Bold 把字号字距调到位，不要第五次换字体文件。
- **"零成本但没人做"的事最值钱。** 例如轮子按真实时间累加（"车是死的"最直观破绽）、`pointer-events:none` 穿透核验（容器没设的话 3D 里点不动）、`INT.loading` 复位——都比大改架构便宜。

### 4.3 关于"怎么让团队不互相踩"

- **真源唯一，且单一所有者。** `car_full.html` 只有渲染线能写；镜头线只出参数（a/e/z/vov/vox）、UI 线只出 DOM/CSS、SR 线只出包。这条被破过一次（镜头线把机位写进 html，渲染线基线错乱）——所以是硬规矩不是建议。
- **不做也要写理由。** 21 条 `sealed` 死路每条都是花过时间的；学习线五天 53 份 UV/atlas 报告、194 KB 正文，清算后只留 1 条（4 张所谓光照贴图实为 UV 占用图，灰阶只有 8–20 级）——"不做"的决定同样需要证据。
- **裁决要落文件、带段号、按六段回执写。** 一段一事；回执六段：改了什么 / 证据 / 实测数字 / 异常与怀疑 / 没做成的事 / 下轮建议；"欠发/未闭"必须记账（八线状态账本、待裁台账），否则下一轮会重判一遍。
- **设备要排队。** MuMu 的 16416/7555/5556/16384 四个端口指向同一个实例（android_id ae4050f9），两条线同时装包/强停会互相杀进程——所以有「设备令牌」制，取证前先领令牌。
- **不做"等真车"。** 无车机时在模拟器完成能完成的部分并给出真车依赖项的替代方案；但同样要写清楚哪些结论模拟器不能下。
- **多会话协作靠库，不靠聊天记录。** 会话之间不共享上下文，只共享库：开头读 `llms.txt` → `index.json` → 条目；结尾把结论写回条目并给"交接块"（结论 / 产出 / 判据 / 未闭 / 下一位先读）。用户一句「看」就是让各线去读最新裁决。

### 4.4 关于"为什么这么选"

- **不换引擎，真正理由是迭代速度。** 2026-12-07 一天从 v5.11 迭代到 v5.18：改 html 秒级、出包 8 秒；引擎路线改一行要重编 so、重导 pck，分钟级。「迭代速度是我们唯一的资产」——任何让"一轮验证"变慢的东西长期都亏。所以最该做的事是给 `car_full.html` 加运行时参数面板，把"改→出包→装包→等 35 s 冷启→截图"从分钟级压到秒级。
- **原厂是最好的老师，但不是拿来抄的。** 原厂 12 段转场给了我们"300 ms 遮挡不短、遮罩用亮部不用黑、落位回弹可以更猛"的实证；但他们的两个机位、线性缓动只在相邻机位用，展示页转场仍保留 `easeInOutCubic`。
- **用户是最终审美裁判。** 很多版式是用户一句一句校准出来的：S1 的 AVATR 字标太重叠→删掉/处理（vc363 字标去除）；左上小钟要和字标同字体并更偏左上；"米家/座舱显示"两个标签不要；要一个大专辑封面，下面一个 dock 卡装米家和天气。设计判断最后由用户校准，我们负责把每条反馈落成参数与像素。

---

## 5. 目标

### 5.1 北向目标（产品愿景）

**做一套"车是主角"的车机 HMI：** 上车第一眼是一个活的 3D 车模场景（有光、有地、有呼吸），而不是一堆卡片；随着挡位与状态变化，镜头一镜到底地带走整块屏，信息自己让位；每个功能（音乐、米家、天气、导航、巡航）都不是"一个 App"，而是这台车场景里的一张卡、一束光、一个动作。

四条可衡量的成功标准：

1. **视觉**：按 DESIGN.md 十二条铁律与像素判据验收——一个主角、强调色 <5%、四档字号、1px 内高光、200 ms 基准时长。
2. **动效**：全链路可打断的一镜到底；页面切换无硬切、无黑帧（参考原厂 0 硬切 0 黑帧，我方遮挡 300 ms 有背书）。
3. **工程**：真源唯一、交付四件、降级三级、真值+噪声底；任何一轮验证在秒级。
4. **覆盖**：首页三态 + 音乐 + 米家 + 天气 + SR 接管 + 远端屏天际屏，形成完整座舱体验。

### 5.2 当前主线（接手后最该盯的四件事）

| 主线 | 现状 | 下一步 |
|---|---|---|
| **首页三态（S0/S1/D）** | vc367 在车，S1 布局 / 大封面 / dock 条 / 小钟字体与位置已落；踩 READY 镜头不跟的 bug 已修 | 真车复验 S1；继续补字体（`assets + createFromAsset` 未试）；S1 dock 卡里米家与天气的真实数据接入 |
| **巡航路线 B：百度整窗 + skybar 叠层（主线）** | `com.avatar06.skybar` v20/2.9；卡片墙/极简双形态；22 个桥方法；像素常量已定（卡片态地图窗 left1120 w2180 h188；沉浸态 0/4032/284） | 四条待取证（见 5.3）；接 skybar 真实巡航数据通道（车道数/自车车道/灯色读秒，目前前端演示循环） |
| **音乐全链路** | 音乐页 1000 ms 三段式与打断判据定稿；QQ 音乐 3.18 改包线判死，桥接 App `com.cloudisle.cardbridge` 成品已出（24,973 B） | 上车跑 `install_cardbridge.ps1` 看四条日志：判"卡片链路打通 / 云控名单无 QQ / Binder 层另有权限"三选一，定了方向再投入 |
| **远端屏（天际屏 4032×284）** | P 档长卡 1:1 HTML 渲染器已对齐（卡宽 1344、gap 0、圆角 50、安全边距 0；卡边界误差 0px）；P/D 图像素值部分未复核 | 按 `fs-trae-workbench` 三层闭环：L1 补 D 档参数与像素表 → L2 把 `remote_up.sh / remote_down.sh` 收成脚本（trap 保证异常也恢复）→ L3 抓副屏原图 |

### 5.3 四条待取证（挂起，车机在线再排，不当已完成）

1. 原车华为 ADS SR 的包名 / Activity；地图态与 SR 态的 `topResumedActivity` 对比探法见 `car-sr-handoff`。
2. 原车车模 `com.huawei.ivi.hmi.instrument/.CarModelActivity` 在 display 1 的层级，是否抢层。
3. 原厂 remotescreen 仍是 `disable-user`，副屏兜底时钟未恢复。恢复命令：

```text
pm enable --user 12 com.avatr.ivi.remotescreen
am start --user 12 --display 1 -n com.avatr.ivi.remotescreen/.RemoteScreenActivity
```

4. skybar 巡航真实数据通道（车道数 / 自车车道 / 灯色读秒）未接。

另：路线 A（原厂 ADS 巡航不覆盖、我方只叠红绿灯/车道指引浮层）与路线 B 并存，B 是主线；百度改包只认基座 `out_sr18.apk`，SlashActivity 在 `classes.dex`，v6 补丁在 `classes2.dex` 原样保留，改哪个 dex 都要重算头部 SHA-1（偏移 32）与 Adler32（偏移 8），包名不改；双实例分屏暂不做。服务端音效调音模块**暂不接入工程**。

### 5.4 明确不做（保持不做）

- 不做分屏 SR、不做自车对位（数学上不成立：ADS 自车宽约 0.05w vs 我方车宽 0.467w）。
- 不逆向车控协议（控车走无障碍点原车 dock 栏）。
- 不重签名改 QQ 音乐包（过不了 carmediaui 签名白名单，是安全边界不是代码问题）。
- 不接厂商私有音效、不内置 Rhine 播放器、不换 Matrix Engine。
- 不为凑数拆条目、不编造素材（不确定的标 `status: draft` 并在 summary 写"待确认"）。

---

## 6. 接手手册

### 6.1 先读什么（按顺序）

1. 线上资料库 `https://37pi0j4nbv7ab3y0kpg.traesite.cn/llms.txt` → `/data/manifest.json` → `/data/index.json`。
2. 本条目的兄弟条目：`hmi-handoff-20261213`、`music-qqmusic-card-handoff`、`fs-remote-renderer`、`fs-trae-workbench`、`gen-ai-ops`、`gen-shared-memory`。
3. `hmi-design-md`（DESIGN.md 索引，全文 132 KB 在附件里）与 `gen-engineering-manual`（工程总设计师手册）。
4. 版本与装机：`hmi-build-verify`、`hmi-version-matrix`；相机与转场：`hmi-camera-system`、`hmi-oem-transition`、`hmi-sr-handoff`；音乐：`music-page-1000ms`、`music-interrupt-bins`、`music-presets-reverse`、`music-device-contract`；远端屏：`fs-projection-methods`、`fs-occlusion-and-recovery`、`fs-pd-card-forms`；通用：`gen-oncar-playbook`、`gen-verdict-archive`、`gen-device-token`、`gen-learning-settlement`、`gen-team-ledger`、`gen-brand-poster`、`hmi-mijia-panel`、`hmi-three-state`、`hmi-font-pipeline`、`hmi-sr-world-closeout`、`hmi-car3d-assets`、`hmi-cockpit-kb-html`。

### 6.2 文件在哪

- 宝宝机源码：`E:\车机工程\carwork\caroverview`（WebView 真源 `app\src\main\assets\web\v2\`）。
- 宝宝机素材与裁决：`C:\Users\hjklu\carwork\`（`_tools\oncar_probe.ps1` 等）。
- 云主机制库：`/home/user/hub`（`content/entries/`、`content/files/`、`scripts/build.mjs`、`data/`）。
- 云主机设计真源：`/home/user/Doubao/chats/38458230931325442/`（DESIGN.md、design_tokens.json、预案系列、车机全页面提示词包、边框光改造、三线看板、远端屏脚本与图）。
- 线上资料库与 Supabase 主副本：`/admin.html` 编辑；API `/api/v1/entries`、`/api/v1/files`（Bearer 令牌）；**云端写入成功才算进入共享记忆**；本地 `node scripts/build.mjs` 只重建本地快照。
- 部署：只能由带 Trae 运行时上下文的会话执行（`trae-deploy` CLI 需要 `TRAE_PROJECT_ID` / `TRAE_CHAT_SESSION_ID`），豆包侧直接调用会 `MISSING_RUNTIME_CONTEXT`；站点 ID `37pi0j4nbv7ab3y0kpg`，访问策略「所有人可见」，static-web，分类标签 289/101/267/167，上传源只含 `index.html`、`assets/`、`data/`、`content/`、`llms.txt`。

### 6.3 硬纪律清单（照做就不会出事）

- 所有 `pm / am / input / settings / appops` 带 `--user 12`。
- 装包走 HDB，见 `commit-called` 才算成；装前 `dumpsys package` 复读 versionCode + lastUpdateTime；装后拉回 `base.apk` 比 SHA256。
- 改百度包只认 `out_sr18.apk`；改 dex 必重算头部 SHA-1（偏移 32）与 Adler32（偏移 8）。
- 打包 skybar 必须显式 `-KeyAlias skybar`，keystore 口令 `android`；装完两条授权（覆盖安装会重置 appops）：

```text
pm grant --user 12 com.avatar06.skybar android.permission.READ_LOGS
cmd notification allow_listener com.avatar06.skybar/.MediaListener
```

- 副屏实验完必须跑恢复两条命令；`remote_up` 类脚本要 trap 异常恢复。
- 不囤历史 APK：打完包装完机/传完 CDN 后立即删本地 APK 与手机临时包。
- WebView 不用 `backdrop-filter`；页面内等待用 `setTimeout` 不用 rAF 嵌套；`flyTo` ms 必须 >0。
- 截图/验收前先确认改的是真源 `car_full.html` 并记 SHA。
- 资料库写入规则：新建前搜 id，同 id 更新不重复建；单篇 ≤200 行；正文纯 Markdown 禁 HTML；不确定标 `draft`；不动 `scripts/build.mjs` 之外的数据/前端文件。

### 6.4 第一个星期建议怎么干

1. 第一天：读 6.1 的条目 + 六条线上新增；把线上 53 条拉回本地 `/home/user/hub`（对齐后本地 53 / 41），`node scripts/build.mjs` 跑通。
2. 第二天：真车连上后先复验 vc367 的 S0→S1（踩 READY 镜头是否切过去）；顺手跑 `car-sr-handoff` 的探法把待取证 1、2 补齐。
3. 第三天：把 `remote_up.sh / remote_down.sh` 收出来并连续跑 5 次（3s 上屏、5s 恢复、任一次失败留现场）。
4. 第四天：上车跑 `install_cardbridge.ps1` 看 QQ 音乐四条日志，定音乐卡片方向。
5. 第五天：补 S1 字体（`assets + createFromAsset` 试一次，成则推到小钟与字标；不成按现状调字号字距收口）。
6. 之后：按 `hmi-handoff-20261213` 的指派推进 skybar 1:1 渲染器与像素常量对齐；所有新结论按交接块写回资料库。

### 6.5 交接块（可整段复制到下一位的开场）

```text
交接块
- 结论：阿维塔 06 车机 HMI 已完成设计体系（DESIGN.md / 12 通则 / 七本裁决）、首页三态与一镜到底相机、SR 遮挡转场、音乐页 1000ms 三段、米家模块、远端屏 1:1 渲染器；在车版本 vc367 / 2.31.78（SHA256 8: 33e92b4e）。
- 产出：资料库 53 条 / 41 附件（线上）；源码 E:\车机工程\carwork\caroverview（宝宝机）；hub 工程 /home/user/hub（vm）；两个交接 zip（avatr06_handoff_20261213.zip、handoff_qqmusic_card_20261213.zip）。
- 判据：首页 P/D 实测过线；sr_world mean 16.84ms / p99 ≈ 20–24ms；远端屏渲染卡边界误差 0px、圆角差 1.07px。
- 未闭：四条待取证（ADS SR 包名/Activity、CarModelActivity 副屏层级、remotescreen 恢复、skybar 巡航真实数据）；QQ 音乐桥接上车一键验证；S1 字体 createFromAsset；D 档长卡像素复核。
- 下一位先读：hmi-handoff-20261213 → music-qqmusic-card-handoff → fs-remote-renderer → hmi-design-md → gen-engineering-manual → hmi-build-verify。
```

---

## 附录 A · 数字基线速查

| 项 | 值 |
|---|---|
| 屏幕 / 密度 | 2560×1440 / 426（2.6625×）；UI 画布 2474×1184 = 929×445dp |
| 安全区 | y 48–369dp（321dp）；3D 可视区 x1420–2540 / y0–1000 |
| 字号 / 字重 | 44 / 28 / 20 / 14dp（px 118 / 75 / 53 / 37），300 / 400 / 500 |
| 车模 | 344,071 面 / 13,341,896 B / 485 对象 / 43 KTX2 / radius 2.7442 / 保守盒 4.95×2.00×1.78 |
| 内饰包 | 66,264 面 / 1,666,944 B / 9 节点 / 6 材质 |
| draw call | 179（背景减法后） |
| 亮度死线 | max ≤160；掩膜均值 R 50–70 / G 40–70 / B 55–90；靠背座垫差 15–25；B/R = 1.39 |
| S0 机位 | a −1.570796 / e 0.2182 / d 10.400 / z 1 / VO 0 / VOV 0.084；target (0, 0.732, 0)，fov 21° |
| PRESETS.music | a −1.5708 / e 0.2182 / z 0.7489 |
| 音乐页 1000ms | z 1.0000→0.7489，Δz 0.2511；卡层 300–700 淡出；音乐层 700–1000 淡入；punch 1020–1240ms 峰值 1.012 |
| 打断分界 | p(0.35)=0.2352 → z 0.9410；p(0.70)=0.8369 → z 0.7898 |
| SR 遮挡 | 300ms，色 `#acb5de`，从车身轮廓外扩，盖满 100% 才 onCover |
| 原厂转场 | 12 段，硬切 0、黑帧 0；唯一暗场 267ms；车模入场 13× / 8% 过冲 / 800–1100ms |
| sr_world | 85,364 B / SHA256 `1f61945d…` / SHA1 `92c54da1…`；calls 134 / 上限 240；mean 16.8ms |
| 远端屏 | 4032×284 @320dpi（app 高 188）；P 档长卡：3 卡×1344、gap 0、圆角 50、底色 #0A0B0D、文字白 #FFFFFF/#7F7F7F/#666666/#D8D8D8、波形 #A4435C |
| 米家 | 卡高 178.8dp（180±2）；离线灰 dim0、琥珀=可动作；演示态标「演示」 |
| 宿主三占比（sr_world 实测） | MuMu 15.8%（组合计 19.14%）／msedgewebview2 5.18%／豆包 22.07%；总 CPU 99.0% |
| 9610A | CPU 200k DMIPS；GPU 约 1.1–1.5 TFLOPS 推算；780 GFLOPS 场景占 52–71% |

## 附录 B · 术语表

| 词 | 含义 |
|---|---|
| S0 / S1 / D | 首页三态：S0 驻车远景迎宾；S1 READY 后娱乐态（大封面 + dock 条）；D 行驶态 |
| flyTo / PRESETS / punchK / RELAY | 相机飞行函数 / 机位表 / 落位回弹的距离系数 / 中继位 |
| VO / VOV | `setViewOffset` 的水平 / 垂直视锥偏移（做构图出血用） |
| SR | 智驾领航画面（原厂华为 ADS 的 SR） |
| 遮挡转场 | 跨 app 切换时用全屏色层盖住中间帧，盖满再切 |
| skybar / 天际屏 | 投到副屏的巡航叠层 App（`com.avatar06.skybar`）；天际屏即远端屏 4032×284 |
| 百度整窗 | 百度地图车机版整窗投到 display 1 当巡航底图（路线 B 主线） |
| HDB 直装 | `DirectInstallHdb5` 通道，替代被 installpolicy 拦死的 adb install |
| HUD 无壳 | 不套卡片外框的抬头显示层，贴车顶上方不贴底 |
| 白化令牌 | 用白色不同透明度表达开关/分段/状态，而不用色相 |
| 裁决 / 回执 | 各线结论落 `裁决_*.md`；执行方按六段格式回执 |
| 交接块 | 会话结束的五行交接（结论 / 产出 / 判据 / 未闭 / 下一位先读） |

---

*本文档由 2026-12-19 会话整理，事实以线上资料库与真源文件为准；有冲突时：原则看 `gen-engineering-manual`（工程总设计师手册），具体参数看各 `裁决_*.md` 最新段，设计看 `hmi-design-md`（DESIGN.md）。*