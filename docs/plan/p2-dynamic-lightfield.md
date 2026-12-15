# P2 动态光场 · 载体选型与帧时间测量方案

- 日期：2026-12-15
- 范围：只定**选型、测量、分档、落地步骤**；不写实现代码，不改渲染。
- 冻结值（全文不动）：4032×284、60fps、SURGE 34.20 s / 2052 帧、NOCTURNE 14.00 s / 840 帧、关键帧时间码。
- 上游：P1 静态上屏已验收——模拟器副屏 4032×284 / density 120 / displayId 4，FIT_XY 整屏；BAY（x≤300、y 60–200）内 ink 0.00%、白字对比度 18.37:1；结论「不需要改渲染」。本文所有方案以「P1 的两条判据必须能重跑」为硬约束。
- 仓库纪律：本文与 `docs/changes/20261215-p2-selection.md` 是本轮仅有的两个新增文件；`content/`、`data/`、`llms.txt` 未动，未跑 `scripts/build.mjs`，未 push。

---

## 0. 结论速览

| 问题 | 结论 |
| --- | --- |
| 载体 | **推荐 (c) 混合**：预渲染母版视频做光场底（硬解 + SurfaceView，沿用已验证的 overlay 硬贴 4032×284）+ 播放控制（启动选段 / 暂停继续 / 循环点自然衔接）+ 一层硬件加速调制层（全局色温·亮度·暗角，烘了让位蒙版）。**否决** (a)-原生 Canvas 与 (a)-WebView-Canvas 作为真车 60fps 载体。**备选**：(b′) 纯视频无调制层；(a) 实时渲染仅在「产品要求光场逐帧跟随真实信号」时启用，且必须先裁决 60fps 或改 GL。 |
| 帧时间门槛 | 预算 **16.67 ms**（60fps 冻结）。**叠加层工作耗时 p95 定档**：高 ≤ **10.0 ms** / 中 **10.0–14.0 ms** / 低 **14.0–16.0 ms** / > **16.0 ms** 越界。**呈现间隔判掉帧**：>16.7 ms 帧占比 ≤ **1%**、连续掉帧段（≥ **3 帧**）= **0**、≥ **50 ms** 帧 = **0**、循环点前后 3 帧无 ≥ **33.3 ms**。**不合格线**：p95 > 16.0 ms，或 >16.7 ms 占比 > **5%**，或出现 ≥50 ms 帧。 |
| 降级 | 先砍内容、不动 60fps 基线。运行时先砍叠加层（调制 60→10→5 Hz→关；信息层面积），不够再换资产档（去 bloom / 颗粒 / 第二遍地面镜像；再砍光流密度、光斑 12→6、速度线 30→15、闪电 10→5 **已豁免（2026-12-15，产品裁定，见 `fs-surge-film` §15.8）**、极光 1/4→1/8）。**30fps 不作废，作为条件降级保留**：只有实车实测确实压不住（p95 > 16.0 ms、或 >16.7 ms 帧占比 > 5%、或出现 ≥50 ms 帧）才允许启用，且必须单独评审一次并记录实车实测数据，不能默认切。**重要**：视频路线的帧时间基本与片源内容复杂度无关，「砍粒子」不救帧时间，只救合规与带宽——见 §4.3。 |
| 与既有 spec 的冲突 | ① `fs-surge-film` §15.4 降级第①条「60→30fps」**不作废**，按新口径处理：60fps 是基线、不是目标；30fps 作为条件降级保留，只有实车实测确实压不住（p95 > 16.0 ms、或 >16.7 ms 帧占比 > 5%、或出现 ≥50 ms 帧）才允许启用，且必须单独评审一次并记录实车实测数据，不能默认切。已回写 2026-12-15。② §15.3 B 档「GLSL 片元着色器（Android 13+ 可用 RuntimeShader）」在真机不可用——真机 sdk 31 = Android 12，RuntimeShader 需 API 33。待回写。 |

---

## 1. 依据

### 1.1 本轮实测（本机，只读，未改仓库）

| 项 | 实测 | 命令 |
| --- | --- | --- |
| 母版存在 | `content/files/remote-screen/20261214/surge-v6-master-4032x284.mp4`，7,875,462 B | `ls -la` |
| 母版规格 | h264 High **L4.2**、4032×284、yuv420p、bt709/tv、60/1 fps、**2052 帧**、**34.200 s**、视频 1.70 Mbps；附 AAC-LC 音轨 128 kb/s | `ffprobe -show_entries stream=...` |
| 母版可解码帧数 | 2052（与冻结值一致） | `ffmpeg -i <母版> -map 0:v -f framemd5 - \| grep -v '^#' \| wc -l` |
| 母版相邻重复帧 | **0 对**（片源本身无重复帧） | 同上 + `awk` 比相邻 md5 |
| 单帧可解 | f1334 → 4032×284 rgb24 PNG | `ffmpeg -vf "select=eq(n\,1334)" -vframes 1` |
| 光场源码体量 | `render/surge` 104K + `render/nocturne` 52K + `render/assets` 184K（未压缩） | `du -sh` |

L4.2 合法性核算：4032×284 = 252×18 = 4,536 MB/帧（≤ L4.2 的 8,704），×60 = 272,160 MB/s（≤ 522,240）；宽 4032 ≤ 4096。**解码负载约为 4K60（1,944,000 MB/s）的 14%**，这是视频路线「60fps 稳」的结构性依据。

### 1.2 库内已记录的事实（引用见 §7）

- 真机：`R3258H241597`，`ICHU3200E16-ADV`，**sdk 31**，主屏 2560×1440/426dpi，副屏 `cluster_panel` **4032×284@320**，活跃用户 **12**；SoC **9610A**（CPU 200k DMIPS，GPU 约 1.1–1.5 TFLOPS 为推算值，GPU 是公认短板）。
- 真机性能红线：**中位 26 ms/帧、janky 83.44%**（`design-aesthetic-criteria` §1.10、`fs-ritual-sequence` §2）。注意：库内未注明这条实测对应哪个窗口/应用，按「远端屏现有叠层」理解。
- 团队结论：4032×284 = **1,145,088 px/帧**，60fps = **68.7 M px/s**；「局部脏矩形是唯一可行形态。任何全屏滚动、全屏渐变、全屏噪声，等于每帧重填 1.15 M 像素，必炸」；每个动效必须报帧时间增量（n≥30 p50），**超过 2.0 ms 的不进**。
- 帧率口径：**只看 `dumpsys SurfaceFlinger --timestats` 的 `present2present` 直方图**（堆 33 ms = 软件节拍器锁帧；散在 50/66 ms = 算力不够）。`dumpsys gfxinfo` 是 UI 线程口径、不是 WebView 帧钟；`--latency` 在模拟器上不逐帧 latch，只取 `refreshNs` 判刷新基。**模拟器（x86 软渲染）帧率一律不作数**。
- 显示口径：远端屏按 **4032×284 整幅**显示（用户 2026-12-14 答复），4032×188 居中裁切分支作废。
- 投送打法：overlay **硬贴 4032×284**（`TYPE_APPLICATION_OVERLAY`），不用 `getDisplayMetrics`（会被削成 188），不走 Presentation / `--display 1`；`am start --display 1` 会被 `DisplayControlPolicy` 拦成 `result=102`；浮窗几何写死副屏像素坐标，不用主屏 dp 换算。
- 工程约束：新工程 = 卡片墙 `SignalEngine` + 新建远端屏叠层，**无 Gradle**，`build.ps1` 走 javac → d8 → aapt2 → zipalign → apksigner。
- 信号：**全部每秒一条**（车速、纵向加速度、档位三源、`dm.mode` 仅切换时一条）；**没有油门/电门深度**；页面侧插值，**爆表触发滞后约 1 秒**；日夜暂用近光灯 + 示廓灯代理。
- 装包：真机 `adb install` 被 `installpolicy=4` 拦死，只能 HDB 静默直装；车机只在 `DESKTOP-BS0281H` 可达；模拟器上 app 读不到 shell 写的 `VEHICLE_SIGNAL`（READ_LOGS 是 signature|privileged），需 broadcast 兜底。
- 截图：驾驶域截不了图，真机帧内容只能拍屏。

### 1.3 未核实 / 估算（不得当结论用）

| 项 | 状态 |
| --- | --- |
| 真机能否硬解 4032×284@60 并守住 60fps | **未验证——本文第一优先级风险**，见 §5 S4 |
| 副屏面板刷新率与 `supportedModes` | 未验证；若面板不是 60 Hz，60fps 冻结与面板冲突 |
| 首帧延迟（视频 / WebView） | 全部为估算（视频 100–300 ms、WebView 300–800 ms），无实测 |
| P1 的「ink 0.00% / 18.37:1」测量脚本 | 不在本仓（P1 交付物）；`scripts/ink.ps1` 只给 ink 像素计数与 bbox，百分比需自行换算 |
| `dumpsys SurfaceFlinger --timestats` 子命令与输出字段 | 随 ROM 变化，须先 `--help` / `-dump \| head` 核对，不假设字段名 |
| 本轮所有 adb 命令 | **未在本环境执行**（沙箱无 adb、无设备）；只验证了 ffprobe / ffmpeg / framemd5 三类离线命令 |

---

## 2. 载体选型

### 2.1 五维对比

| 维度 | (a) 原生 Canvas | (a) WebView-Canvas | (a) GL | (b) 预渲染视频 + 播放控制 | (c) 混合（推荐） |
| --- | --- | --- | --- | --- | --- |
| 首帧延迟 | 低。库内同类原生 View 口径：4032×188 冷启 shown-on 32 ms / resume 20 ms；光场还要加精灵与预积分表初始化，未测 | 高。WebView 冷启 + `loadFonts()` + `buildSprites()` + 预积分表（SDT=1/240，约 8,209 项）；估 300–800 ms，未测 | 中高。GL 上下文 + 着色器编译；未测 | 低。本地 assets 硬解，估 100–300 ms；母版首帧非黑场（首帧 mean luma 6.00），0.30 s 后发丝线展开 | 同 (b)，调制层与视频层同时创建 |
| 60fps 稳定性 | **差**。全屏逐帧重绘 | **更差**。同上，且多一层 WebView 合成 | 中。GPU 吃得下 1.145 M px/帧，但真机 Android 12 无 RuntimeShader，WebView WebGL 在 overlay 窗口未验证 | **好**。硬解负载 = 4K60 的 14%；未在真机验证 | **好**。视频层不变；调制层 10 Hz 一次合成 |
| 包体 | ≈340 KB（JS + 字体，未压缩） | 同左 | 同左 + 着色器 | 7,875,462 B + 播放器 0（系统 `MediaPlayer`；工程无 Gradle，不引入 ExoPlayer AAR） | 同 (b) + 让位蒙版位图（4032×284 单通道 ≈1.1 MB 未压缩，PNG 压缩后远小于此） |
| 可调性 | **即时**（皮肤、粒子数、密度） | 即时 | 即时 | 外观需重渲（`capture-film.mjs` 全量 2052 帧 + ffmpeg）；播放控制即时 | 外观需重渲；调制与播放控制即时 |
| 与信号联动的颗粒度 | 帧级 16.7 ms，**但信号源 1 Hz** → 有效 1 s + 0.12–0.2 s 低通，爆表滞后约 1 s | 同左 | 同左 | 段级（启动选段）+ 暂停/循环 | 段级 + 连续调制。**调制只能改全局量**（色温 / 整体强度 / 暗角），改不了光流密度、刻度高度、光幕、光流速度 |
| 落地风险 | 高：与真机 26 ms 中位红线正面冲突 | 高：同上 + WebView 合成开销 | 高：重写 `field.js` 为着色器，且 `RuntimeShader` 在真机不可用 | 低：母版已存在且已验收；只需验硬解 | 低：同 (b) + 一层 View |

### 2.2 为什么否决 (a)-Canvas / (a)-WebView-Canvas

按源码清点，`renderFrame(t)` 每帧的**上限**工作量（`render/surge/main.js:507-549`）：

- 全屏等价合成 **≥11 次**：`bg` clear → `drawSky`（4032×172）→ 极光 1/4 分辨率逐像素 + 全屏 `lighter` 放大 → 地平线光带（约 40% 屏）→ `m` clear → `drawImage(bg)` → 湿地面镜像 → bloom（降采样读全屏 + 全屏 `screen`）→ `drawImage(tx)` → 暗角两次全屏渐变 → 颗粒全屏 `overlay`。
- 湿地面：`drawGround` 两遍循环，每遍 GH = SBOT − hy = **64 行全宽 `drawImage`**（带 `imageSmoothingEnabled`），合计 **128 次全宽行 blit**（`field.js:415-439`）。
- 渐变对象：地平线光带 `N=336` 条 ×(1+3) ≈ **1,344** 个 `createLinearGradient`（`field.js:163`）；光流 5 层 × 约 544 列 × 上下两向 ≈ **1,088** 个（`field.js:251-297`）。
- 逐像素 JS：极光 1008×71 = **71,568 px/帧**，每 px 内含 3 条带的 `Math.exp` 与一次哈希噪声（`field.js:24-75`）。
- 另有 `shadowBlur`（闪电核心 26 px、量程端帽 16–34 px）、154 根刻度、1008 段发丝线。

这与库内两条硬结论直接冲突：真机中位 **26 ms/帧**（已有的、远比光场轻的叠层都跑不到 60），以及「全屏重绘必炸、局部脏矩形是唯一可行形态」。**在 9610A 上用 Canvas 实时渲染 4032×284 光场守 60fps，没有证据支持，不作为交付载体。**

### 2.3 为什么不是纯 (b)

纯视频把「信号联动」降级成「播哪一段」，光场强度与真实油门/加速度完全脱钩。§6 的驾驶模式表有 6 列（色温、整体强度、光流密度、刻度高度、极光光幕、光流速度），其中**只有色温与整体强度是全局量**，可以在视频之上用一层合成实时调制；其余 4 列是几何量，烘在片源里。混合方案把这两列救回来，代价是多一层合成。

### 2.4 推荐架构的最小组成与硬规则

**组成（四个边界，不写实现）**

1. **光场底**：`surge-v6-master-4032x284.mp4` 原样入包（冻结值一字不改）。系统 `MediaPlayer` + `SurfaceView`，硬解，窗口写死 4032×284 像素（不换算 dp、不用 `getDisplayMetrics`）。**不做软件解码**；不用 `TextureView`（需纹理上传，更贵）。P2 播放端**静音**（音轨是母版属性，播放端是否出声属产品决策，见 §6）。
2. **播放控制**：只允许三件事——① 启动时按当前车辆状态**选一次起始时间码**（此时画面尚未显示，不是硬切）；② 暂停 / 继续（只在 P 档静止时暂停，恢复从暂停帧继续）；③ 1.0× 恒速循环播放。
3. **调制层**：一层硬件加速的半透明 View，只改全局色温 / 亮度 / 暗角；**蒙版把 `yieldK`（BAY / BAR 让位）与系统带（y<48、y≥236）烘成 alpha 通道**，蒙版位图只生成一次，之后每帧只改全局 alpha / 颜色。更新频率按档位（60 / 10 / 5 Hz），**不触发光场重绘**。
4. **信号入口**：与 P3 共用一个信号快照结构（`speed / gear / mode / acc / ts` + 日夜代理），logcat + broadcast 双路，同 ts 或同值不重复刷帧。

**硬规则（第一法则：一镜到底，硬切即不合格）**

- **禁止 seek 到任意时间码**。运行期换段只能走「循环点 A/B 交叉」这一条演进路径，P2 不做。
- **禁止变速**。1.0× 恒速；变速会在 60fps 片源上制造重复帧/丢帧，等价于破坏 60fps 冻结。
- **禁止在段中间切段**。启动选段之后，段位只随循环自然推进。
- 循环点（34.20 → 0）已设计为不落黑场（首帧 mean luma 6.00、末帧 5.66），但首尾压暗量不同（`fade` 末 0.3 / 首 0.2），**循环点前后 3 帧必须实测**，见 §3.2。

### 2.5 备选与触发条件

| 备选 | 触发条件 | 代价 |
| --- | --- | --- |
| (b′) 纯视频、关掉调制层 | 调制层在真机上拿不到 GPU 合成，或调制引入掉帧 | 光场与信号完全脱钩，只剩节奏与信息层 |
| (a) 实时渲染（WebView-Canvas） | 产品要求光场强度逐帧跟随真实信号 | 真机大概率压不住 60fps 基线；届时 30fps 只能按条件降级启用（实车实测压不住 + 单独评审一次 + 记录实车实测数据），不能默认切 |
| (a) 实时渲染（GL） | 同上，且不接受降帧率 | 重写 `field.js` 为着色器；真机 Android 12 **无 RuntimeShader**，只能 WebView WebGL2 或原生 GLES；`fs-surge-film` §15.3 的 B 档按原文不可用 |

---

## 3. 帧时间测量方案

### 3.1 两个口径，必须分开

| 口径 | 是什么 | 怎么取 | 用途 |
| --- | --- | --- | --- |
| **工作耗时**（连续值） | 我方可调部分（调制层 + P3 信息层）每帧的 CPU 耗时 | 应用侧打点：`onDraw` / GL 提交前后 `System.nanoTime()`；WebView 路线用页内 `performance.now()` 包住 `renderFrame` | **定档**（余量） |
| **呈现间隔**（量化值） | SurfaceFlinger 实际呈现的帧间隔，vsync 量化后只能是 16.7 / 33.3 / 50 … ms | `dumpsys SurfaceFlinger --timestats` 的 `present2present` 直方图 | **判掉帧**（真相） |

> 团队铁律：帧率结论只认 timestats；`gfxinfo` 只作旁证；`--latency` 只取 `refreshNs` 判刷新基；模拟器帧率不作数。

### 3.2 指标与判掉帧规则

**必报指标（每轮测量都要出这张表）**

| 指标 | 口径 | 门槛 |
| --- | --- | --- |
| present2present 直方图主峰 | timestats | **16.7 ms**（堆 33.3 = 锁 30；散 50/66 = 算力不够） |
| >16.7 ms 帧占比 | 呈现间隔 ≥33.3 ms 的帧 / 总帧 | **≤1%** 合格；1–5% 观察；**>5% 不合格** |
| 最长连续掉帧段 | 连续 ≥**3 帧** 呈现间隔 ≥33.3 ms | **=0** 合格；≥0.5 s 不合格 |
| ≥50 ms 帧数 | 严重卡顿 | **=0** |
| 循环点前后 3 帧 | 34.20 → 0 的呈现间隔与帧亮度差 | 无 ≥33.3 ms；亮度差与母版一致（首 6.00 / 末 5.66） |
| 叠加层工作耗时 p50 / p95 / p99 / max | 应用侧打点 | p95 定档：**≤10.0 / 10.0–14.0 / 14.0–16.0 / >16.0 ms** |
| 采样覆盖 | 时长与状态 | **≥120 s**（≥3 个完整循环 = 102.6 s），覆盖起步 / 巡航 / 急加速 / 减速 / 驻车五态与 **≥2 次循环点** |
| 内存斜率 | 10 分钟连续循环的 PSS / Native | 斜率 ≈0（教训：每帧新建 Bitmap/Path/Shader 会把 Native 顶到 37 MB） |

**判掉帧的定义**：呈现间隔 ≥33.3 ms = 掉 1 帧；连续 ≥3 帧 = 掉帧段。掉帧不靠默认切 30fps 消化：60fps 是基线、不是目标；**30fps 不作废，作为条件降级保留**——只有实车实测确实压不住（p95 > 16.0 ms、或 >16.7 ms 帧占比 > 5%、或出现 ≥50 ms 帧）才允许启用，且必须单独评审一次并记录实车实测数据，不能默认切。

**归因顺序**（每次只改一处并复测）

1. 先分清片源 vs 设备：离线 framemd5（本轮实测母版 **0 对**相邻重复帧）→ 设备掉帧就是设备问题。
2. 再看直方图形状：堆 16.7 → 守住；堆 33.3 → 查面板 `supportedModes` 与解码输出帧率（**先查锁帧，不是先砍内容**）；散 50/66 → 算力不够，先砍叠加层，再换资产档。
3. 再看内存斜率与 GC；`dumpsys dropbox --print` 看系统侧记录。

### 3.3 模拟器套（Android SDK 模拟器 37.4.2 / android-32 automotive-playstore x86_64；P1 口径 4032×284 / density 120 / displayId 4）

> 模拟器只作**功能与趋势**，不作帧率结论。

```bash
# E0 口径确认。禁写死 displayId：判据 = displayId != 0 && realWidth > 2000 && 宽高比 >= 3.5
adb devices -l
adb shell getprop ro.build.version.sdk                      # 期望 32
adb shell settings get global overlay_display_devices       # 先读现状，不要盲目重建
adb shell dumpsys display | grep -E "mDisplayId|uniqueId|realWidth|realHeight|refreshRate|supportedModes|FLAG_PRESENTATION"
# 若与 P1 口径不一致，按 P1 重建后先截一帧复核 BAY（重建会改 density，判据不可直接沿用）
adb shell settings put global overlay_display_devices "4032x284/120"

# E1 起播（包名 / Activity 以 P2 工程为准）
adb shell am start -W -n <pkg>/<activity>

# E2 信号注入（双路：logcat + broadcast；模拟器上 app 可能读不到 shell 写的 logcat）
adb shell log -t VEHICLE_SIGNAL '{"speed":50,"gear":4,"mode":2,"ts":1734220000}'
adb shell am broadcast -a <pkg>.SIGNAL --es json '{"speed":50,"gear":4,"mode":2,"ts":1734220000}'

# E3 帧时间（趋势）
adb shell dumpsys SurfaceFlinger --help | grep -i timestats     # 先核对子命令
adb shell dumpsys SurfaceFlinger --timestats -enable
adb shell dumpsys SurfaceFlinger --timestats -clear
#   → 连续播放 >=120 s（>=3 个完整循环，覆盖五态与 >=2 次循环点）
adb shell dumpsys SurfaceFlinger --timestats -dump > timestats-emu-$(date +%H%M%S).txt

# E4 旁证（不作帧率证据）
adb shell dumpsys gfxinfo <pkg> framestats > gfxinfo-emu.txt
adb shell dumpsys meminfo <pkg> | head -40

# E5 帧内容证据（模拟器可截副屏；采帧周期 <=0.2 s，避免 0.57 s 采 0.4 s 步进的混叠）
adb exec-out screencap -d <displayId> -p > frame-$(date +%H%M%S).png
```

### 3.4 真机套（R3258H241597 · sdk 31 · 9610A · display 1 `cluster_panel` 4032×284@320 · user 12）

> 只有这一套能出帧率结论。车机只在 `DESKTOP-BS0281H` 可达。

```bash
# R0 连接与口径
adb devices -l                                              # 期望 R3258H241597
adb -s R3258H241597 shell getprop ro.build.version.sdk      # 期望 31
adb -s R3258H241597 shell wm size
adb -s R3258H241597 shell wm density
adb -s R3258H241597 shell dumpsys display | grep -E "mDisplayId|uniqueId|realWidth|realHeight|refreshRate|supportedModes"
adb -s R3258H241597 shell dumpsys SurfaceFlinger --list | grep -i -E "cluster|remote|overlay"

# R1 装包：adb install 被 installpolicy=4 拦死 → 走 HDB 静默直装（工具链以现场为准）

# R2 授权与遮挡链（副屏被原厂占着）
adb -s R3258H241597 shell pm grant --user 12 <pkg> android.permission.READ_LOGS
adb -s R3258H241597 shell pm disable-user --user 12 com.avatr.ivi.remotescreen
adb -s R3258H241597 shell am force-stop com.avatr.ivi.galaxylyrics

# R3 帧时间（唯一可作结论的口径）
adb -s R3258H241597 shell dumpsys SurfaceFlinger --help | grep -i timestats
adb -s R3258H241597 shell dumpsys SurfaceFlinger --timestats -enable
adb -s R3258H241597 shell dumpsys SurfaceFlinger --timestats -clear
#   → 连续播放 >=120 s（>=3 个完整循环，覆盖五态与 >=2 次循环点）
adb -s R3258H241597 shell dumpsys SurfaceFlinger --timestats -dump > timestats-car-$(date +%H%M%S).txt

# R4 旁证
adb -s R3258H241597 shell dumpsys gfxinfo <pkg> framestats > gfxinfo-car.txt
adb -s R3258H241597 shell dumpsys meminfo <pkg> > meminfo-car.txt
adb -s R3258H241597 shell dumpsys dropbox --print | tail -50

# R5 恢复原厂（每次实验完必须跑）
adb -s R3258H241597 shell pm enable --user 12 com.avatr.ivi.remotescreen
adb -s R3258H241597 shell am start --user 12 --display 1 -n com.avatr.ivi.remotescreen/.RemoteScreenActivity
```

**真机取每帧耗时的两个补充手段**

- **应用侧必须输出的三行日志**（P2 交付要求，不在本轮实现）：① 首帧 `firstFrameMs`；② 每秒 `renderedFrames / droppedFrames`；③ 每次状态切换的 `apply → draw` 延迟（带 `at=` 时间戳）。没有这三行，视频层的「每帧耗时」只能靠 timestats 的量化间隔推断。
- **调试包角标**：测量包在系统带（y 0–48 或 y 236–284，原车不可覆盖区）叠一个帧号 / 时间码角标，**不进交付包**。驾驶域截不了图，靠相机拍屏就能把掉帧时刻对回时间码。

### 3.5 离线套（渲染机，片源与设备分离）

```bash
M=content/files/remote-screen/20261214/surge-v6-master-4032x284.mp4

# 规格六项（与 §9 冻结值逐项对）
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,profile,level,width,height,pix_fmt,r_frame_rate,nb_frames,duration,bit_rate,color_range,color_space \
  -of default=noprint_wrappers=1 "$M"

# 可解码帧数（期望 2052）与相邻重复帧（期望 0 对）——本轮已实测
ffmpeg -v error -i "$M" -map 0:v -f framemd5 - | grep -v '^#' | wc -l
ffmpeg -v error -i "$M" -map 0:v -f framemd5 - | grep -v '^#' \
  | awk -F, '{print $NF}' | awk 'NR>1 && $0==prev {c++} {prev=$0} END {print "dup_pairs=" c+0}'

# 解码帧 → 重跑 P1 的两条判据（视频路线必须重跑：yuv420p 色度抽样会改细线与彩色像素）
ffmpeg -v error -y -i "$M" -vf "select=eq(n\,1334)" -vframes 1 out/f1334.png
powershell scripts/ink.ps1 -Path out/f1334.png -X0 0 -Y0 60 -X1 300 -Y1 200
#   ink.ps1 给的是 ink 像素计数与 bbox（Lum > InkThresh），百分比自行换算：
#   ink% = ink / ((X1-X0+1) * (Y1-Y0+1))，BAY = 301 x 141 = 42,441 px
#   白字对比度用 scripts/verify-blade.ps1 的 Contrast()（区域写死，需改参数）

# 解码帧 vs PNG 参考逐帧 ΔE（阈值由验收方定；工具默认 de2000=2.0 标 suggested-unconfirmed，不得当验收结论）
node scripts/verify/pixel-diff.mjs --frames <PNG 目录> --video "$M" --threshold <验收方定>
```

> `out/` 已被 `.gitignore` 忽略，测量产物不污染仓库。

### 3.6 本轮验证状态

| 命令族 | 状态 |
| --- | --- |
| `ffprobe` / `ffmpeg -f framemd5` / `ffmpeg select` 抽帧 | **本机已执行**，结果见 §1.1 |
| `scripts/ink.ps1` / `scripts/verify-blade.ps1` / `pixel-diff.mjs` | 未执行（需 PowerShell / 参考 PNG 序列）；用法已核对 |
| 全部 `adb` 命令 | **未执行**（沙箱无 adb、无设备）；命令形态按库内已验证打法编写，子命令须先 `--help` 核对 |

---

## 4. 分档与降级

### 4.1 门槛（60fps 是基线、不是目标；30fps 为条件降级，须单独评审）

| 门槛 | 对象 | 数值 |
| --- | --- | --- |
| **A · 呈现间隔**（判掉帧，全链路） | 视频层 + 叠加层合成后的实际呈现 | 主峰 16.7 ms；>16.7 ms 占比 ≤1%；连续掉帧段（≥3 帧）=0；≥50 ms 帧 =0；循环点前后 3 帧无 ≥33.3 ms。不合格线：占比 >5% 或出现 ≥50 ms 帧或连续掉帧 ≥0.5 s |
| **B · 叠加层工作耗时 p95**（定运行时档） | 调制层 + P3 信息层（我方可调部分） | 高 ≤10.0 ms；中 10.0–14.0 ms；低 14.0–16.0 ms；>16.0 ms 越界 |
| **C · 资产档**（离线重渲） | 光场片源内容 | 只在 A 不达标且定位到片源带宽/合成，或合规要求时动；选档规则见 §4.3 |

**预算分配**：总预算 16.67 ms/帧。视频解码与合成是固定成本（硬件），测出来是多少就是多少；可调的是叠加层的 CPU 耗时与层数。

### 4.2 每档砍什么

**运行时档（在线，不重渲）——这才是救帧时间的旋钮**

| 档 | 触发（叠加层 p95） | 调制层 | 信息层（P3） |
| --- | --- | --- | --- |
| 高 | ≤10.0 ms（余量 ≥40%） | 60 Hz 连续插值 | 全量 |
| 中 | 10.0–14.0 ms（余量 16–40%） | 10 Hz | 脏矩形 ≤10% 屏面积（≤114,508 px） |
| 低 | 14.0–16.0 ms（余量 4–16%） | 5 Hz | 只留模式标 + 档位 |
| 越界 | >16.0 ms | 关 | 只留模式标；仍越界 → 判本机不可上屏，退 P1 静态帧 |

**资产档（离线重渲，砍光场内容）——按源码常量定位**

- **高**：不砍，母版原样（1.70 Mbps / 7,875,462 B），与 §11 已验收母版逐字节一致。
- **中**（在「高」之上砍四项）：
  - ① 关 bloom：`SK.bloom` → 0（`core.js:52`）
  - ② 关颗粒：`SK.grain` → 0（`core.js:52`）
  - ③ 湿地面第二遍镜像（tx 层）去掉，只留 bg 镜像（`field.js:432-437`）
  - ④ 闪电核心 `shadowBlur 26` → 0（`field.js:354`）
  - 备注：暗角 `SK.vig` 一并置 0，可再省两次全屏渐变。
- **低**（在「中」之上再砍七项）：
  - ⑤ 光流密度 `dens` ×0.5（`field.js:263`）
  - ⑥ 三角光斑 12 → 6 枚，每枚拖影 n ≤7 → ≤3（`field.js:106-136`）
  - ⑦ 速度线 30 → 15（`field.js:384-394`）
  - ⑧ 闪电 10 → 5 道，**且 ≤2 次/秒**（`field.js:300-329`）**已豁免（2026-12-15，产品裁定，见 `fs-surge-film` §15.8）**
  - ⑨ 极光 `AU_S` 4 → 8（1/8 分辨率）并降到 15 Hz 更新（`field.js:15`）
  - ⑩ 地平线光带分条 `N=336` → 168，24 px 一条（`field.js:163`）
  - ⑪ 发丝线 `SL=4` → 8；量程 `SL=6` → 12；READY 涟漪 `N=160` → 80（`field.js:470,502,568`）
  - 备注：分条宽度必须是整数像素且互不重叠（返修 1 的教训：`sw + 0.5` 会在 `lighter` 下每 12 px 叠出亮缝），24 px 满足。

**砍的纪律**

- 文字精灵、封面、模式标等预渲染资源**不动**（§15.3 共同约束：不逐帧 blur、不逐帧排版）。
- 砍完必须重跑 §4.4 的判据；任何一档都不许动 4032×284 / 60fps / 34.20 s / 2052 帧 / 关键帧时间码。
- **⑧ 是合规项不是性能项**：片中闪电约 2.9 次/秒，实装要求 ≤2 次/秒（§15.8）。**现有母版不满足**，上屏前必须三选一：重渲闪电（要重跑 §11 的亮度突跳 36 处、孤立差分尖峰 5 处等验收）、爆表态段不上屏、或产品豁免。这是 P2 的待裁决项，见 §6。**已于 2026-12-15 裁定：产品豁免，保持 2.9 次/秒，见 `fs-surge-film` §15.8；此处"三选一"不再适用**

### 4.3 一个反直觉但必须说清的结论

**视频路线的帧时间基本与片源内容复杂度无关。** 解码与合成都按层尺寸（4032×284）计费，不按粒子数计费。所以：

- 「砍粒子 / 砍模糊层 / 砍光斑」**不救帧时间**，它救的是：① 合规（闪烁频率）；② 极端情况下的解码与合成带宽（若真机硬解 4032×284@60 本身吃紧，降码率与复杂度是唯一能试的旋钮，高档 1.70 Mbps，低档可压到 1 Mbps 以下）；③ 观感取舍。
- **真正救帧时间的是运行时档**：调制频率、信息层面积、层数。
- 选资产档的规则：A 合格 → 高；A 落在观察区（1–5%）且定位到片源带宽/合成 → 中；仍不合格 → 低；低仍不合格 → **不上屏**，退 P1 静态帧并上报 SoC 结论。
- 运行时高温 / 低功耗降级在 (c) 下的对应动作是**暂停光场**（退静态帧）+ 降调制频率，**不是砍粒子**——这是选 (c) 的代价，写在这里以免 P3/P4 误以为有运行时粒子旋钮。

### 4.4 每档必须重跑的判据

| 判据 | 口径 | 来自 |
| --- | --- | --- |
| BAY 内 ink | x≤300、y 60–200 内 ink 0.00% | P1 |
| 白字对比度 | 18.37:1 口径 | P1 |
| 冻结值 | 4032×284 / 60fps / 34.20 s / 2052 帧 / 关键帧时间码 | `fs-surge-film` §9 |
| 调制层让位 | 调制层必须套 `yieldK` 蒙版，否则会染到 BAY 内的 26% 极光，**直接破坏 P1 的 ink 判据** | `core.js:41-46` |
| 循环点 | 前后 3 帧无 ≥33.3 ms；首末帧 mean luma 6.00 / 5.66 | §11、§16 返修 4 |

---

## 5. P2 → P3 最小步骤序列

| 步 | 做什么 | 验证什么 | 判据 / 产出 |
| --- | --- | --- | --- |
| **S0** 离线 | 母版可用性复核（只读） | 规格六项与 §9 冻结值逐项一致；可解码 2052 帧；相邻重复帧 0 对 | **本轮已完成**（§1.1）。产出：一份 ffprobe + framemd5 记录 |
| **S1** 离线 | 解码帧重跑 P1 判据 | yuv420p 色度抽样后 BAY ink 是否仍 0.00%、白字对比度是否仍达 18.37:1 口径 | 产出：f0 / f780 / f1334 / f2051 四帧的 ink% 与对比度表；回落幅度由验收方定 |
| **S2** 模拟器 | 播放链路打通：副屏枚举、overlay 铺满 4032×284、硬解、循环、信号双路注入 | 连续播完 ≥2 个完整循环（68.4 s）无中断；循环点前后 3 帧呈现间隔正常；截帧与解码帧一致 | 功能判过即可；**帧率只记趋势不作结论** |
| **S3** 模拟器 | 调制层 + 播放控制：启动选段、暂停/继续、调制频率 | 暂停前后是同一时间码（无跳变）；调制 alpha 变化连续（每帧变化 ≤1/60）；调制层不破坏 BAY 判据 | 产出：三个状态的截帧对照 |
| **S4** 真机 | **可解码性探针**（本文第一优先级风险） | timestats 直方图：主峰 16.7 ms、>16.7 ms 占比 ≤1%、无 ≥50 ms 帧、循环点前后 3 帧无 ≥33.3 ms；面板 `supportedModes` 是否 60 Hz | 主峰堆在 33.3 ms → 先查锁帧与面板，**不是先砍内容**；散在 50/66 ms → 进 S5 |
| **S5** 真机 | 定档：按 A / B / C 三个门槛选运行时档与资产档，重出包复测 | 选定档位下 S4 三条判据全过；该档重跑 S1 的两条 P1 判据 | 产出：档位结论 + 一轮 timestats 原始文件 |
| **S6** 真机 | 长跑与内存：10 分钟连续循环 | PSS / Native 斜率 ≈0；≥50 ms 帧数不随时间增长；`dropbox` 无异常 | 产出：首窗 / 末窗 PSS 与全程 Δ |
| **S7** 交接 P3 | 定稿信号快照结构（`speed / gear / mode / acc / ts` + 日夜代理）与信息层接口 | P3 信息层接入后 S4 的三条判据不变；信息层只走脏矩形，不动光场底与播放控制 | 产出：接口约定 + 一轮复测 |

**门禁**：S4 不过，不进 S5/S6/S7，直接上报「真机不可上屏」并退 P1 静态帧方案。S1 不过（解码后 BAY ink 或对比度掉出 P1 口径），先查出片参数（crf / 色度抽样），不靠改渲染解决。

---

## 6. 遗留风险与待裁决

| # | 风险 / 待裁决 | 影响 | 谁定 |
| --- | --- | --- | --- |
| 1 | **真机硬解 4032×284@60 未验证**；副屏面板刷新率与 `supportedModes` 未确认 | 整条 (c) 路线的前提。若面板非 60 Hz，60fps 冻结与面板冲突 | S4 实测 |
| 2 | 闪电约 2.9 次/秒 > 实装 ≤2 次/秒（§15.8）**已豁免（2026-12-15，产品裁定，见 `fs-surge-film` §15.8）** | 现母版不满足；重渲要重跑 §11 相关验收，或爆表态不上屏，或豁免。严重度降一级（按豁免口径）。 | 产品 |
| 3 | 信号全部 1 Hz、**没有油门深度**、爆表滞后约 1 秒 | (c) 不改善这一点；光场强度与真实油门只能近似 | 产品（是否接受） |
| 4 | (c) 运行期没有「砍粒子」旋钮 | 高温 / 低功耗只能暂停光场或降调制频率 | 架构（已记录） |
| 5 | `fs-surge-film` §15.4 降级第①条「60→30fps」 | **不作废**。60fps 是基线、不是目标；30fps 作为条件降级保留，只有实车实测确实压不住（p95 > 16.0 ms、或 >16.7 ms 帧占比 > 5%、或出现 ≥50 ms 帧）才允许启用，且必须单独评审一次并记录实车实测数据，不能默认切。**已回写 2026-12-15**（`fs-surge-film` §15.4 ①） | 单独评审（附实车实测数据） |
| 6 | §15.3 B 档 RuntimeShader 需 Android 13+，真机 sdk 31 不可用 | 备选 GL 路线只能走 WebView WebGL2 或原生 GLES | 架构（已记录） |
| 7 | 让位窗 ±20 单位不确定度仍未用真机截图复核（§13） | BAY / BAR 框可能偏 | 真机一张 4032×284 原图 |
| 8 | 母版含 AAC 音轨，P2 播放端是否出声未定 | 与车机音频通道可能冲突；本方案默认静音 | 产品 |
| 9 | 驾驶域截不了图 | 真机帧内容只能拍屏 + 调试包角标 | 已给方案 |
| 10 | 概念片是情绪表达，不是仪表读数（§13） | 视频里的车速与真实车速不同步，须由 P3 信息层与原车承担准确读数 | 产品（口径确认） |

---

## 7. 引用位置

| 事实 | 位置 |
| --- | --- |
| 每帧工作量清点（renderFrame 顺序） | `render/surge/main.js:507-549` |
| 极光 1/4 分辨率逐像素 | `render/surge/field.js:15,24-75` |
| 三角光斑 12 枚 / 拖影 n≤7 | `render/surge/field.js:106-136` |
| 地平线光带 N=336 分条 | `render/surge/field.js:163` |
| 光流 5 层 | `render/surge/field.js:251-297` |
| 闪电 10 道 / shadowBlur 26 | `render/surge/field.js:300-329,354` |
| 速度线 30 | `render/surge/field.js:384-394` |
| 湿地面两遍镜像 GH=64 | `render/surge/field.js:415-439` |
| 发丝线 SL=4 / 量程 SL=6 / READY 涟漪 N=160 | `render/surge/field.js:470,502,568` |
| bloom s=14 / 颗粒 / 暗角 | `render/surge/field.js:612-632,634-676` |
| 让位窗 BAY / BAR / yieldK / HAIR_X0 | `render/surge/core.js:41-46` |
| 皮肤倍率 SK | `render/surge/core.js:49-52` |
| 采集链路参数 | `render/capture-film.mjs:17-22,88,100-105` |
| 冻结值、验收结果、实装方案 | `content/entries/remote-screen/fs-surge-film.md` §9 / §11 / §15 |
| 技术路线 A/B 档、性能预算与降级 | 同上 §15.3（280 行起）/ §15.4（286 行起） |
| 信号口径、模拟器链路、装包与投送 | 同上 §15.9（326 行起） |
| 闪烁频率 ≤2 次/秒（已豁免，见 §15.8） | 同上 §15.8 |
| 真机性能红线 26 ms / janky 83.44% | `content/entries/general/design-aesthetic-criteria.md:99`；`content/entries/remote-screen/fs-ritual-sequence.md:39` |
| 1.145 M px/帧、局部脏矩形、帧时间增量 ≤2.0 ms | `content/files/general/20261213/verdict-remote-screen.md:817,864,871` |
| 帧率只看 timestats present2present；模拟器不作数 | `content/files/general/20261213/chief-engineer-manual.md:177`；`content/files/general/20261213/verdict-engineering.md:254` |
| 装包只能 HDB 静默直装 | `content/files/general/20261213/chief-engineer-manual.md:32` |
| 真机序列号 / sdk 31 / 副屏 4032×284@320 / user 12 | `content/entries/general/gen-oncar-playbook.md:24` |
| 副屏投送三条路、遮挡链、恢复原厂 | `content/entries/remote-screen/fs-projection-methods.md:18,30-57` |
| 显示口径 4032×284 整幅、188 分支作废 | `content/entries/remote-screen/fs-surge-film.md` §13 |
| ink / 对比度工具 | `scripts/ink.ps1`（BBOX + ink 计数）、`scripts/verify-blade.ps1`（`Contrast()`，区域写死） |
| 逐像素 ΔE 工具与阈值状态 | `scripts/verify/README.md` |
