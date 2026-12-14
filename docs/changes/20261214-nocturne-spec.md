# 20261214 · nocturne-spec 回填记录

对象：`content/entries/remote-screen/nocturne-spec.md`（`status: draft` 保持）。
结论：上一版判「脚本、入口、输出目录、ffmpeg 都不在本库」的前提已过期 —— `render/` 与 `scripts/` 都在库里，母版也在库内。本轮把它从「整篇 TBD」改成「字段有值、判据可执行、只剩 6 条用户决策」。

## 1. 回填了哪些（每条都附依据）

| 原 TBD 字段 | 回填值 | 依据 |
| --- | --- | --- |
| 渲染入口 | `render/nocturne-film.html` | `capture-film.mjs:88`（`--page` 默认值）；`fs-nocturne-film.md:70` |
| 驱动脚本与全部参数 | `--probe` / `--all` / `--from 0` / `--to 14` / `--times 0..13` / `--out out/nocturne-frames` / `--page nocturne-film.html` / `--query 空` / `--fn __frame` / 环境变量 `EDGE_PATH` | `capture-film.mjs:17-22,82,88,95,97,100-105,110` |
| 浏览器 | Edge headless（`--headless=new`，`--hide-scrollbars`，`--disable-gpu`） | `capture-film.mjs:40-44` |
| 版本 | 主控记录 159.0.4402.55；本机无 Edge 无法复核 → 归入用户清单 | `capture-film.mjs:17`；§0.1 |
| viewport | 窗口 4032×400，但截图尺寸由 canvas 后备缓冲决定，与窗口高度无关 | `capture-film.mjs:43`；`nocturne-film.html:15`；`main.js:110` |
| deviceScaleFactor | 1 | `capture-film.mjs:42` |
| 截图方式 | 页面内 `canvas.toDataURL('image/png')` 经 CDP 取回（**不是** `Page.captureScreenshot`） | `main.js:110`；`capture-film.mjs:110-111` |
| 截图格式 | PNG 无损，无 JPEG 选项 | `main.js:110` |
| 命名规则 | `frame_%05d.png`（0-based，`frame_00000`–`frame_00839`）；`--times` 走 `still_<t>.png` | `capture-film.mjs:102,104-105` |
| 输出目录 | 默认 `out/nocturne-frames`（不入库） | `capture-film.mjs:97`；`.gitignore:2` |
| FPS / 时长 / 帧数 | 60fps / 14.00s / 840 帧 | `core.js:5`、`nocturne-film.html:16`、`capture-film.mjs:18`、`fs-nocturne-film.md:60`、母版 `mvhd`=14.000s / `nb_frames`=840 |
| 时间基准 | 0-based 帧号，`t=f/60` | `capture-film.mjs:102`；`main.js:101` |
| 字体文件 | `render/assets/fonts/saira-latin-standard-normal.woff2`（`-ext` 版未引用） | `core.js:83`；静态服务根 `capture-film.mjs:82` |
| 是否变量字体 | **是**：`fvar` 轴 `wght 100–900`、`wdth 50–125`，9 个命名实例，含 `gvar/HVAR/avar/STAT` | 本机解析 woff2 表目录并解压 `fvar` 实测；`core.js:84-85` 的 `weight:'100 900'`/`stretch:'125%'` 与轴范围对齐 |
| 字体加载完成判定 | `FontFace.load()`×2 → `document.fonts.add` → `document.fonts.load(CJK)`；失败即 `FAILED` + `exit 1` | `core.js:82-89`；`main.js:105-108`；`capture-film.mjs:89-93,127` |
| 是否允许 fallback | 拉丁：不允许（代码强制）；中文：允许系统栈，属用户决策 | `core.js:81-89` |
| 字体验证方法 | `INIT` 的 `wide600/norm600/wide300/cjk`，基线 81.1 / 66.6（比值 1.218） | `core.js:91-99`；`fs-nocturne-film.md:95` |
| 编码参数 | libx264 / preset slow / **crf 16**（预览 17）/ yuv420p / bt709 三标签 / `-colorspace` / `+faststart` / **`-an`** | `fs-nocturne-film.md:63,83-84`（§6 那条命令原样搬入，未改一字） |
| ffmpeg | 验收机 7.1.5（本机实测）；**编码机版本仍未知** | 本机 `ffmpeg -version`；归入用户清单 |
| 失败重试 | 无重试，单帧异常即整进程退出 | `capture-film.mjs:109-117,127` |
| 交付物命名/路径 | `nocturne-master-4032x284.mp4` / `nocturne-preview-2016x142.mp4` / `nocturne-poster-4032x284.png` / `nocturne-contact-sheet.png`，均在 `content/files/remote-screen/20261214/` | `fs-nocturne-film.md:9`；实测 7,857,782 B / 2,332,017 B |
| 是否需要音频 | 无（母版实测 0 条音轨） | `fs-nocturne-film.md:84`；ffprobe `-select_streams a` → 0 行 |

## 2. 四处前提需要更正（上一版写错了）

1. **34.2s / 2052 帧不是 NOCTURNE 的**。本片是 14.00s / 840 帧，四处代码+文档+母版一致；34.2s/2052 是 SURGE v6（`fs-surge-film.md:165`，母版 34.200s/2052 帧）。按「不动 CONFIRMED 数值」的要求，本文按 840 填，SURGE 的数一个没碰。另外实测确认：即使 `--to 34.2` 重跑，`camAt` 把 t 夹到 14（`core.js:47`）、`fade` 在 t≥13.96 恒为 1（`core.js:74`+`ground.js:348-350`），f00840–f02051 会是 1212 张全黑重复帧 —— 统一到 2052 必须重剪重渲。
2. **`scripts/verify/pixel-diff.mjs` 不存在**。`scripts/` 只有 `build.mjs` + 12 个 `.ps1`，没有 `verify/` 子目录，也没有 ΔE 实现。ΔE 类只能退到 `scripts/diff.ps1` 的 RGB 绝对差（`MEAN_ABS`/`PIX_GT32`），且源 PNG 序列不在库内，E-03 本轮无执行条件。
3. **Saira 入库文件是变量字体，不是静态子集**。`fvar` 实测 `wght 100–900` + `wdth 50–125`。
4. **本机 ffmpeg 是有的（7.1.5）**，Node 是 22.23.4（渲染机 26.15.0）。上一版「PATH 未找到」不成立于本环境，元数据类验收因此可以直接跑。

## 3. 第 2 节：34 条全部改成可执行判据

结构：每条 = 工具 + 命令 + 看哪个字段 + 阈值。工具映射：

| 覆盖范围 | 用到的现成工具 | 判据落点 |
| --- | --- | --- |
| 分辨率/帧数/时间码/像素格式/体积/可解码 | `ffprobe`、`ffmpeg`（本机 7.1.5 可用） | F-01、T-01、T-06、E-01、E-02、E-04 |
| 黑帧/亮度突跳/过渡连续性 | `ffmpeg signalstats`、`blackdetect` | V-01、V-02、V-05、T-04、T-05、T-07 |
| 重复帧 | `ffmpeg framemd5` | T-03 |
| 文字 ink / 溢出 / 信息密度 | `scripts/ink.ps1`（`BBOX`）、`scripts/scan.ps1`（`GROUP`） | TY-03、TY-05、V-06 |
| 色带 / 边梯度 | `scripts/band.ps1`、`scripts/grad.ps1` | V-03 |
| 相邻帧差 / 元素跳变 | `scripts/diff.ps1`（`MEAN_ABS`、`PIX_GT64`） | V-04、T-05 循环衔接、E-03 |
| 四角/留白/边带 | `scripts/analyze.ps1`、`scripts/runs.ps1` | F-02 |
| 对比度 | `scripts/verify-blade.ps1` 的 `Contrast()`/p95/p50（区域写死，需改参数） | TY-04 |
| 主色/强调色 | `scripts/colors.ps1` | V-05 色相、V-07 |
| 实机 | 无 | E-05（标「需实机」） |

结果列实际状态：**15 PASS / 13 待测 / 6 N/A**。PASS 的 15 条是本轮用本机 ffprobe/ffmpeg 直读母版实测（F-01、F-03、T-01、T-03、T-04~T-07、V-01、V-02、V-05、V-08、E-01、E-02、E-04）。其中两条值得记：

- T-03：全片只有 f837/f838、f838/f839 两对相邻帧完全相同，都在设计黑场尾段 —— 阈值因此定为「≤2 对且必须落在 f00830–f00839」。
- V-08：f00420 的 y=178 行均值 87.04，邻行 62.05/60.41（1.42×），`luma>40` 占比 63.8% → 1px 发丝线在编码后确实存活，verdict §30.1 的「细线消失」风险在本片上不成立。

13 条待测的分布：F-02、T-02、TY-01~05、V-03、V-04、V-06、V-07、E-03、E-05 —— 缺的只有「PNG 序列」「PowerShell」「Edge」「实机」四样，判据本身已经可执行。

## 4. 第 3 节：抽帧计划换成固定帧号

基准 840 帧，换算 `round(pct×839)`：10%→f00084（1.400s）、25%→f00210（3.500s）、50%→f00420（7.000s）、75%→f00629（10.483s）、90%→f00755（12.583s）；首帧 f00000、末帧 f00839。

转场/文字检查点不再写「自动检测」，直接由 `core.js:55-63` 的时间线常量×60 得出：impact 0.70→f00042、aOut 2.90→f00174、arcIn 3.00→f00180、numIn 5.90→f00354、numOut 9.40→f00564、dawnIn 10.60→f00636、dawnOut 13.30→f00798、fadeOut 13.35→f00801；文字出现对为 f00071/f00072（aIn 1.20）、f00221/f00222（bIn 3.70）、f00635/f00636（dawnIn 10.60）。

「亮度变化最大处」也不再按百分比：实测 argmax |ΔYAVG| = 2.42 落在 f00821→f00822（淡出段），已写死；另留 f00041/f00042（雨滴触地闪光）作非收尾段对照。

## 5. 第 5 节：收敛成 6 条用户决策

原本 7 条（含已能自证的 FPS/脚本/浏览器/字体文件）压成 6 条，每条一句话写清不定的后果：① 是否对齐 SURGE 的 34.2s/2052（不定的后果是全部帧号悬空、要重剪重渲）；② 中文副标字体来源（换机器字形就变，TY-02 对中文不成立）；③ 编码机 ffmpeg 版本 + 是否留 PNG（母版不能逐字节复现）；④ 远端屏播放环境/是否 188 裁切（E-05 无法验收，可能要另出片）；⑤ 封面选帧（首尾都是黑场，缩略图必须另配）；⑥ TY-04 取 10:1 还是 12:1（只能双写、无法给 PASS/FAIL）。

## 6. 还差哪些（都不在代码里）

| 缺口 | 为什么填不了 | 谁能填 |
| --- | --- | --- |
| 编码机 ffmpeg 版本/路径 | 本机 7.1.5 不是编码机那条 | 用户本机 `ffmpeg -version` 首行 |
| Edge 版本 | 本机 Linux 无 Edge | 渲染机 `msedge --version` |
| 远端屏播放环境 | 目标硬件/播放器/是否 188 裁切未知（`fs-surge-film.md:240` 同款未决） | 用户在实机 R3258H241597 上确认 |
| PNG 帧序列 | `out/` 被 `.gitignore:2` 忽略，库里没有 | 渲染机重跑 `capture-film.mjs --all` |
| ΔE2000 工具 | 库内无实现，`pixel-diff.mjs` 不存在 | 需另写脚本，或接受 `diff.ps1` 的 RGB 差近似 |
| 中文副标字体 | 库内无中文字体文件 | 用户决定是否把 Noto Sans SC 入库 |
| 封面帧 | 首尾都是设计黑场 | 用户选帧 |

## 7. 构建校验

- `node scripts/build.mjs` → **退出码 0**，输出「73 条内容，92 个附件（157037.76 KB），231 个标签」。
- 附件 92、标签 231 与本次改动前一致。
- **条目数：改前 73 → 改后 73（不变）；与任务里写的 74 差 1**。本工作区 `content/entries/**/*.md` 实际是 73 个文件，`data/entries.json` 的 `count` 也是 73，未发现被跳过的条目（frontmatter 均能解析，`nocturne-spec` 也在索引里）。74 的期望值可能来自另一个并行任务新增的条目 —— 本任务没有增删任何条目文件，故条目数不变这条成立，但基线是 73 不是 74，需协调会话确认。
- `content/files` 未改动（文件名、字节数、`files.json` 计数全部不变）。

## 8. status：维持 draft

- 规格侧够了（字段有值、34 条判据可执行、10 个检查点有帧号）。
- 但本库 `ready` 的口径是「内容冻结 + 验收通过」（`fs-surge-film.md` §11、`fs-nocturne-film.md` §7 都是全 PASS）。这里还有 13 条待测，且 NOCTURNE 已被 SURGE 取代为主方向（`fs-nocturne-film.md:17`「本条保留为过程稿」）。
- 升 ready 的条件：① 渲染机跑出 PNG 序列补齐 T-02/TY-*/V-03/04/06；② 补 Edge 与 ffmpeg 编码机版本；③ §5 至少 1–2 条有结论（第 1、4 条最关键）。

## 9. 未改动的冻结值

`fs-surge-film.md` 与 `fs-nocturne-film.md` 一字未改；两份文件里的 34.2s / 60fps / 2052 帧 / 840 帧 / 4032×284 / 14.197:1 / 关键帧时间码全部原样。`nocturne-spec.md` 内原有 CONFIRMED 项（4032×284、14.2:1、Node 26、不缩放、无滚动条、Saira OFL）也全部保留原值。
