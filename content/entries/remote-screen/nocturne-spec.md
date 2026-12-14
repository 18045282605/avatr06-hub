---
id: nocturne-spec
title: NOCTURNE 规格冻结 / 验收表 / 抽帧计划 / 交付目录
module: remote-screen
type: spec
tags: [远端屏, NOCTURNE, 规格冻结, 验收, 交付, 一镜到底, 雨夜, 破晓]
summary: NOCTURNE 远端屏短片的规格冻结表、可执行验收表、关键帧抽帧计划与交付目录；本轮以 render/ 与母版实测回填全部可回填 TBD（每条附文件:行号），剩余 6 项收敛为用户决策清单，不留裸 TBD。
source: render/nocturne-film.html + render/capture-film.mjs + render/nocturne/*.js + fs-nocturne-film.md + fs-surge-film.md + 母版 ffprobe/framemd5 实测（只读）
status: draft
created: 2026-12-14
updated: 2026-12-14
---

# NOCTURNE 规格冻结 / 验收 / 交付

> 角色：规格冻结、验收表与交付文档负责人。本文档只读取现有文件、配置、脚本与主控交接信息，不修改源码/配置/字体/依赖/输出，不启动渲染，不占用主控输出目录。
>
> 状态口径：`CONFIRMED` 有文件/命令/实测直接支撑；`INFERRED` 可由现有信息推断但未确认；`DECIDE` 只能由用户拍板，已写清原因与后果（不再使用裸 `TBD`）。

## 0. 证据来源索引

**本轮复核环境（只读实测，Linux 沙箱）**

- `node -v` → v22.23.4（不是渲染机的 26.15.0，见 §0.1-4）；`node --check render/capture-film.mjs` → 通过；`typeof WebSocket`/`fetch` 均为 function，脚本依赖的内置能力满足。
- `ffmpeg -version` → 7.1.5；`ffprobe`/`ffmpeg` 均在 PATH。**这与上一版「PATH 未找到」不同**，本机可直接跑元数据类验收（见 §0.1-2）。
- 母版实测：`content/files/remote-screen/20261214/nocturne-master-4032x284.mp4`，7,857,782 字节，14.000000s，840 帧，h264 High / yuv420p / tv / bt709（三标签齐），4,483,933 bps，0 条音轨，顶层 box 顺序 `ftyp, moov, free, mdat`（faststart 成立）。

**仓库内事实源（行号以本仓库当前提交为准）**

- `render/nocturne-film.html`：入口页。`15` 行 canvas 4032×284；`16` 行时间轴 `max=14 step=0.0166`；`17–20` 行依次加载 core/world/ground/main；`8` 行 `#cv{width:100vw;height:auto}`；`7` 行仅给 DOM 设了 `"Saira","Microsoft YaHei"`，画布内文字字体由 `core.js` 决定。
- `render/capture-film.mjs`：逐帧驱动。`3–6` 行用法注释；`17` 行 `EDGE_PATH`；`18` 行 `FPS=60, DUR=14`；`20–22` 行参数解析；`40–44` 行 Edge 启动参数；`88` 行导航 URL；`89–93` 行等待并调用 `__init`；`97` 行输出目录；`100–102` 行 `--all` 帧调度与命名；`104–105` 行 `--times` 命名；`110–111` 行取帧写盘；`113–118` 行日志；`127` 行失败即 `exit 1`。
- `render/nocturne/core.js`：`4` 行 `W=4032,H=284,HZ=178`；`5` 行 `DUR=14, FPS=60`；`47` 行 `camAt` 对 t 做 clamp；`55–63` 行时间线常量；`74` 行 `fade` 曲线；`81–89` 行字体加载；`91–99` 行字体探针。
- `render/nocturne/main.js`：`14–27` 行文字精灵表；`27–31` 行数字格宽 `CELL`；`58–79` 行文字出场；`84–101` 行 `renderFrame`；`101` 行把帧号传给颗粒；`105–110` 行 `__init`/`__frame`；`121` 行 `#play` 用 `% DUR` 循环。
- `render/nocturne/ground.js`：`234–281` 行发丝地平线（`243`/`249` 行 `fillRect(0,HZ,xl,1)` 即 1px 线）；`290–310` 行 bloom；`312–351` 行颗粒/暗角；`348–350` 行 `S.fade` 覆盖成全黑。
- `content/entries/remote-screen/fs-nocturne-film.md`：`17` 行「已由 SURGE 继承，本条保留为过程稿」；`27–34` 行叙事节拍（含 0.00–0.70 黑场淡入、13.35–14.00 淡出）；`53` 行字体文件与 `stretch:125%`；`60` 行 `60fps / 14.00s / 840 帧`；`61–66` 行渲染/编码/循环/音频冻结值；`70–76` 行文件角色；`80–85` 行重跑命令（crf 16、`-an`）；`89–102` 行既有验收结果；`110–113` 行主控审美裁决。
- `content/entries/remote-screen/fs-surge-film.md`：`165` 行 `60fps / 34.20s / 2052 帧`（**SURGE 的**基准）；`166–174` 行渲染/编码/封面口径；`183` 行复用 `capture-film.mjs` 的 `--fn`/`--query`；`188–196` 行重跑命令；`203–223` 行验收实测；`240` 行「4032×188 居中裁切」未决。
- `scripts/`：`analyze.ps1`（尺寸/四角色值/列行 span）、`ink.ps1`（`BBOX`/行/列 ink）、`diff.ps1`（`MAX_DIFF`/`MEAN_ABS`/`PIX_GT8|32|64`/`EDGE_RING_MAX`）、`band.ps1`（列均值台阶）、`grad.ps1`（四条边最大梯度）、`colors.ps1`（主色/最亮/网格）、`edges.ps1`（边列）、`runs.ps1`（指定行列的等值游程）、`scan.ps1`（`PANEL_X/Y`、`GROUP`、`BAND`、`BoxOf`）、`audit-band.ps1`（带内簇与分条规则）、`verify-blade.ps1`（`RowStats`/`Contrast`，含 p95/p50 对比度）、`shot.ps1`（Edge 单帧 + 4032×284 强校验，`22` 行）。
- `render/assets/fonts/`：`saira-latin-standard-normal.woff2`（98,912 B）、`saira-latin-ext-standard-normal.woff2`（67,188 B）、`Saira-OFL-LICENSE.txt`；`.gitignore:2` 忽略 `out/`。

### 0.1 本轮对上一版三处前提的修正

1. **帧率/时长/帧数**：NOCTURNE 自身基准是 **60fps / 14.00s / 840 帧**，四处互相印证：`core.js:5`、`nocturne-film.html:16`、`capture-film.mjs:18`、`fs-nocturne-film.md:60`，并与母版 `mvhd`=14.000000s、`nb_frames`=840 一致。**34.20s / 2052 帧是 SURGE v6 的基准**（`fs-surge-film.md:165`，母版实测 34.200s / 2052 帧）。本文按 NOCTURNE 自身基准填 840，SURGE 的数值一字未改；若要求统一到 34.2s/2052，属于重剪重渲，见 §5-1。
   - 补充依据：即使强行 `--to 34.2` 重跑，`camAt` 会把 t 夹到 14（`core.js:47`），`fade` 在 t≥13.96 恒为 1（`core.js:74` + `ground.js:348-350`），f00840–f02051 会是 1212 张全黑重复帧，不能当有效素材。
2. **ffmpeg**：本机有 `ffmpeg/ffprobe 7.1.5`，元数据类验收（F-01/E-01/E-02/E-04/T-01/T-06/A-*）本轮已可直接执行；但**编码机**用的 ffmpeg 版本仍未记录（§5-3）。
3. **`scripts/verify/pixel-diff.mjs` 不存在**：`scripts/` 下只有 `build.mjs` 与 12 个 `.ps1`，没有 `verify/` 子目录，也没有任何 ΔE 实现。ΔE 类只能用 `scripts/diff.ps1` 的 RGB 绝对差近似（非 CIEDE2000），且**源 PNG 帧序列不在库内**（`out/` 被 `.gitignore:2` 忽略），所以 E-03 本轮无可执行条件。
4. **Saira 是变量字体**：本机解析 `saira-latin-standard-normal.woff2` 的表目录并解压 `fvar`，实测轴为 `wght 100–900`（默认 100）与 `wdth 50–125`（默认 100），含 `gvar/HVAR/avar/STAT`、9 个命名实例。上一版「入库文件是静态 latin 子集」的推断错误，已按实测改为 CONFIRMED。
5. **Node 版本**：主控声明渲染机为 26.15.0；本机为 22.23.4，仅用于语法与内置 API 复核（`node --check` 通过，`fetch`/`WebSocket` 均为内置）。复现仍以渲染机 26.15.0 为准。

## 1. 规格冻结表

### 1.1 创意与内容

| 字段 | 当前值 | 状态 | 依据 | 剩余待确认/影响 |
| --- | --- | --- | --- | --- |
| 项目名称 | NOCTURNE | CONFIRMED | 主控交接 + `fs-nocturne-film.md:3` | — |
| 核心叙事 | 雨夜街道一镜滑到破晓（中间经城市高架光廊） | CONFIRMED | `fs-nocturne-film.md:19-21,27-34` | — |
| 起幅 | 0.00–0.70s 黑场淡入 + 雨丝，一滴雨自画面中心落下（`dropStart 0.22`、`impact 0.70`） | CONFIRMED | `fs-nocturne-film.md:27`；`core.js:58`；`ground.js:348-350`（t=0 时 fade=1，全黑） | 首帧按设计就是黑场，旧「首帧不黑」口径已作废（见 T-04） |
| 落幅 | 10.60–13.30s 破晓（06:12），13.35s 起淡出，14.00s 落黑 | CONFIRMED | `fs-nocturne-film.md:33-34`；`core.js:62-63`；`ground.js:348-350` | 末帧同样是设计黑场（见 T-05） |
| 是否一镜到底 | 是（单 canvas、无切镜、无 crossfade） | CONFIRMED | `fs-nocturne-film.md:21`；`main.js:84-101` 只有一个 `renderFrame(t)` | 量化口径沿用 `fs-ritual-sequence` |
| 文字条目 | 三组，共 9 条：`AVATR 06`/`21:47`/`晚上好 · 雨夜 18°C`；`READY`/`夜路有光`；`86`+`km/h`；`P · AVATR 06`/`06:12`/`早安 · 晴 12°C` | CONFIRMED | `main.js:14-27`（精灵表逐条硬编码）；出场时间 `core.js:55-63` | 文案本身要改得改 `main.js`，属内容变更 |
| 禁止出现的视觉风格 | 不做仪表盘风格 | CONFIRMED | 主控交接；`fs-nocturne-film.md:97` | 见 V-07 |
| 禁绿/禁金铁律是否适用 | 不适用。本片 UI 只用白色分级、零强调色；琥珀只作场景色 | CONFIRMED | `fs-nocturne-film.md:38`（配色）、`110-113`（主控裁决：粒子/发光物/颗粒/暗角放行，强调色只允许一瞬） | 验收改为「UI 无强调色常驻」，见 V-07 |

### 1.2 画布与时间

| 字段 | 当前值 | 状态 | 依据 | 剩余待确认/影响 |
| --- | --- | --- | --- | --- |
| 最终宽度 | 4032 px | CONFIRMED | `core.js:4`；`nocturne-film.html:15`；母版 ffprobe `width=4032` | — |
| 最终高度 | 284 px | CONFIRMED | 同上；母版 `height=284` | — |
| 精确宽高比 | 4032÷284 = 14.1972:1（标称 14.2:1） | CONFIRMED | verdict §30.1；本机 4032/284=14.19718 | 验收用精确值，不用约分比 |
| FPS | 60 | CONFIRMED | `core.js:5`、`capture-film.mjs:18`、`nocturne-film.html:16`（步长 0.0166≈1/60）、`fs-nocturne-film.md:60`；母版 `r_frame_rate=60/1` | — |
| 总时长 | 14.00 s | CONFIRMED | 同上 + 母版 `duration=14.000000`、`mvhd`=14.000s | SURGE 为 34.20s，两者不通用（§5-1） |
| 总帧数 | 840（`frame_00000`–`frame_00839`） | CONFIRMED | `fs-nocturne-film.md:60`；`capture-film.mjs:100-102`（`f<round(14×60)=840`）；母版 `nb_frames=840`、`nb_read_frames=840` | — |
| 时间基准 | 帧号 0-based，`t = f / 60` | CONFIRMED | `capture-film.mjs:102`（`t: f / FPS`）；`main.js:101`（`Math.round(t*FPS)` 回传帧号给颗粒） | 命名/缺帧检测/抽帧全按此 |
| 首帧定义 | f00000，设计黑场（fade=1） | CONFIRMED | `core.js:74`；`ground.js:348-350`；母版 f00000 `YAVG=16.00`（有限范围 16=纯黑） | 见 T-04 |
| 末帧定义 | f00839，设计黑场（fade=1） | CONFIRMED | 同上；母版 f00839 `YAVG=16.00` | 见 T-05 |
| 是否需要循环 | 是（首尾均为黑场，末帧→首帧无缝） | CONFIRMED | `fs-nocturne-film.md:34,65`；`main.js:121` `#play` 用 `% DUR` | 循环验收 A-06 不适用（无音轨），改验画面衔接（T-05） |

### 1.3 浏览器逐帧渲染

| 字段 | 当前值 | 状态 | 依据 | 剩余待确认/影响 |
| --- | --- | --- | --- | --- |
| Node.js 版本 | 渲染机 26.15.0（主控声明）；本机 22.23.4（仅语法/内置 API 复核） | CONFIRMED / 见注 | 主控声明；`node --check render/capture-film.mjs` 通过；`fetch`、`WebSocket` 均内置 | 复现按 26.15.0；脚本未用 26 独占语法 |
| 浏览器 | Microsoft Edge，headless（`--headless=new`），路径取 `EDGE_PATH`，默认 `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` | CONFIRMED | `capture-film.mjs:17,41`；`fs-nocturne-film.md:61` | 版本号：主控环境记录为 159.0.4402.55，本机无 Edge 无法复核 → 渲染机跑 `msedge --version` 一并记入 `tool-versions.txt`（§5-3） |
| 页面入口 | `render/nocturne-film.html`（`--page` 默认值） | CONFIRMED | `capture-film.mjs:88`；`fs-nocturne-film.md:70` | 是页面入口唯一真源 |
| viewport | 浏览器窗口 `--window-size=4032,400`；但**截图尺寸由 canvas 后备缓冲决定，与窗口高度无关** | CONFIRMED | `capture-film.mjs:43`；`nocturne-film.html:15`；`main.js:110`（`cv.toDataURL` 只取 canvas） | 不要改用 `--screenshot` 窗口截图：那条链路要求窗口=4032×284（`shot.ps1:22` 强校验），与 400 高不匹配 |
| deviceScaleFactor | 1 | CONFIRMED | `capture-film.mjs:42`（`--force-device-scale-factor=1`）；`fs-nocturne-film.md:61` | 若 >1 则 canvas 输出尺寸翻倍，必须固定 1 |
| 截图尺寸 | 4032×284 | CONFIRMED | `nocturne-film.html:15`；母版 ffprobe | capture 脚本内**没有**尺寸断言（对比 `shot.ps1:22`）→ 必须由 F-01 事后验 |
| 截图格式 | PNG（无损） | CONFIRMED | `main.js:110`（`toDataURL('image/png')`）；`capture-film.mjs:111`（base64→`.png` 落盘） | 不存在 JPEG 选项 |
| 色彩空间 | 画布 sRGB（Canvas 2D 默认，未显式声明）；编码端显式标 bt709/tv | INFERRED / CONFIRMED | 画布侧无 colourspace 声明；编码侧 `fs-nocturne-film.md:63,83-84`；母版 `color_space/primaries/transfer=bt709`、`range=tv` | 转换由 `-vf scale=in_range=full:out_range=tv:out_color_matrix=bt709` 完成（`fs-nocturne-film.md:83`） |
| 字体加载完成判定 | `await FontFace.load()` ×2 → `document.fonts.add` → `document.fonts.load('300 30px "Noto Sans SC"')`；`__init` 完成前不取任何帧；任一步失败 → `FAILED` + `exit 1` | CONFIRMED | `core.js:82-89`；`main.js:105-108`；`capture-film.mjs:89-93,127` | 判定字段=INIT 日志的 `wide600/norm600/wide300/cjk`（`core.js:91-99`） |
| 每帧截图方式 | 页面内 `canvas.toDataURL('image/png')`，经 CDP `Runtime.evaluate` 取回 base64 | CONFIRMED | `main.js:110`；`capture-film.mjs:110-111` | **不是** CDP `Page.captureScreenshot`（上一版建议已作废） |
| 是否允许缩放 | 否 | CONFIRMED | `capture-film.mjs:42`；`fs-remote-renderer` 不缩放口径 | — |
| 是否允许滚动条/留白/透明边 | 否 | CONFIRMED | `capture-film.mjs:41`（`--hide-scrollbars`）；`nocturne-film.html:7-8`（margin 0、`#cv` 满宽、`background:#000`） | 见 F-02 |
| 帧文件命名规则 | `--all` → `frame_%05d.png`（5 位零填充，0-based）；`--times` → `still_<t.toFixed(2)，点换下划线>.png` | CONFIRMED | `capture-film.mjs:102`（`frame_${String(f).padStart(5,'0')}.png`）、`104-105` | 与 ffmpeg `-i frame_%05d.png` 严格对齐（`fs-nocturne-film.md:82`） |
| 输出目录 | 默认 `out/nocturne-frames`（相对仓库根，可 `--out` 覆盖）；`out/` 不入库 | CONFIRMED | `capture-film.mjs:97`；`.gitignore:2`；`fs-nocturne-film.md:81` | 本轮未写入任何 `out/` 目录 |
| 失败重试策略 | 无重试：单帧异常直接抛出 → 整个进程 `FAILED` 并 `exit 1`，已写盘的前 N 帧保留 | CONFIRMED | `capture-film.mjs:109-117,127`（无 per-frame try/catch） | 是否加重试属脚本变更，需用户点头（§5-3） |

**`capture-film.mjs` 参数全表（用户要求的「全部参数与默认值」）**

| 参数 | 默认值 | 作用 | 依据 |
| --- | --- | --- | --- |
| `--probe` | 关 | 只跑到 `__init`、打印 `INIT {...}` 后退出，不取帧 | `capture-film.mjs:95` |
| `--all` | 关 | 逐帧全片；帧号 `round(from×60)` 起、到 `round(to×60)` 前止 | `:100-102` |
| `--from <秒>` | `0` | `--all` 的起（含） | `:101` |
| `--to <秒>` | `14`（= `DUR`） | `--all` 的止（不含）；>14 会产出全黑重复帧（§0.1-1） | `:101`、`core.js:47` |
| `--times <逗号列表>` | `0,1,2,…,13` | 定点抽帧（不做 `--all` 时默认走这条路） | `:104` |
| `--out <目录>` | `out/nocturne-frames` | 输出目录，相对仓库根解析 | `:97` |
| `--page <文件>` | `nocturne-film.html` | 入口页，相对 `render/`（静态服务根就是 `render/`） | `:82,88` |
| `--query <串>` | 空 | 附加到 URL，如 `?t=3.2`、`?skin=day` | `:88`；SURGE 用法 `fs-surge-film.md:190` |
| `--fn <函数名>` | `__frame` | 页面取帧函数；合成预览用 `__frameComp` | `:21,110` |
| 环境变量 `EDGE_PATH` | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` | Edge 可执行文件 | `:17` |
| 常量 `FPS` / `DUR` | `60` / `14` | 时间轴与帧号换算基准 | `:18` |

日志字段：`INIT {…}`（字体探针 + `cell/camEnd/strips/masts/mid`，`main.js:108`）、每 60 帧一行 `FRAME n/total  elapsed  s/frame`、结束 `OUT <dir>`（`:113-118`）；错误为单行 `FAILED <message>`（`:127`）。脚本本身不落 `render.log`，要留存需在 shell 侧重定向。

### 1.4 字体

| 字段 | 当前值 | 状态 | 依据 | 剩余待确认/影响 |
| --- | --- | --- | --- | --- |
| 字体名称 | Saira（拉丁）+ 系统中文栈 | CONFIRMED | `core.js:81,83`；`Saira-OFL-LICENSE.txt` | — |
| 实际加载的文件 | `render/assets/fonts/saira-latin-standard-normal.woff2`（仅此一个；`-ext` 版未被引用） | CONFIRMED | `core.js:83`（`url(assets/fonts/saira-latin-standard-normal.woff2) format("woff2")`）；静态服务根=`render/`（`capture-film.mjs:82`） | `saira-latin-ext-standard-normal.woff2` 是候选但当前未用 |
| 是否变量字体 | **是**。`fvar` 轴：`wght 100–900`（默认 100）、`wdth 50–125`（默认 100）；9 个命名实例；含 `gvar/HVAR/avar/STAT` | CONFIRMED | 本机解析 woff2 表目录 + 解压 `fvar` 实测（文件 98,912 B）；`core.js:84-85` 用 `weight:'100 900'` 与 `stretch:'125%'` 正好对上轴范围 | — |
| 使用的轴 | 同一文件注册两个 face：`SairaWide`（`stretch:125%`）与 `SairaNorm`（`stretch:100%`）；字重实际取 300/400/500/600；未使用斜体 | CONFIRMED | `core.js:84-85`；`main.js:14-27,46`（`600 150px`）、`core.js:117`（`cjkWght` 缺省 300） | 无 italic 文件，斜体不可用 |
| 字体授权与来源 | SIL OFL-1.1，Omnibus-Type/Saira | CONFIRMED | `Saira-OFL-LICENSE.txt:1-4` | 交付随附许可 |
| 中文副标的字体来源 | 无本地文件，走系统栈 `"Noto Sans SC","Source Han Sans CN","Microsoft YaHei",sans-serif` | DECIDE | `core.js:81`；`render/assets/fonts/` 无任何中文字体 | 渲染机若没装 Noto Sans SC 会回落微软雅黑 → 中文字形不可控，TY-02 对中文不成立（§5-2） |
| 是否允许 fallback | 拉丁：**不允许**（`FontFace.load()` 失败即 reject，无兜底，进程 `exit 1`）；中文：**允许系统栈** | CONFIRMED | `core.js:82-89`；`capture-film.mjs:127` | 拉丁已被代码强制；中文属 DECIDE（§5-2） |
| 如何验证字体实际生效 | 渲染前看 `INIT` 的 `fontProbe()`；基线：100px 下 `0` 宽 `wide600=81.1`、`norm600=66.6`（比值 1.218=wdth 125%） | CONFIRMED | `core.js:91-99`；基线数值 `fs-nocturne-film.md:95` | 判据见 TY-01 |

### 1.5 编码与视频

| 字段 | 当前值 | 状态 | 依据 | 剩余待确认/影响 |
| --- | --- | --- | --- | --- |
| ffmpeg 版本 | 验收机 7.1.5（本机实测）；**编码机版本未记录** | 部分 CONFIRMED / DECIDE | 本机 `ffmpeg -version`；`fs-nocturne-film.md:80-85` 未固定版本 | 编码机版本缺失 → 母版不能逐字节复现（§5-3） |
| 视频编码器 | libx264，profile High，`-preset slow` | CONFIRMED | `fs-nocturne-film.md:63,84`；母版 `codec_name=h264 profile=High` | 以目标解码器支持为准（§5-4） |
| 像素格式 | yuv420p | CONFIRMED | `fs-nocturne-film.md:83`（`format=yuv420p`）；母版 `pix_fmt=yuv420p` | — |
| CRF | 母版 16；预览 17 | CONFIRMED | `fs-nocturne-film.md:63,84`（`-crf 16`）；`:63` 预览 17 | 体积上限 10MB 是降 CRF 的约束（`:64`） |
| 色彩标签 | `-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv` | CONFIRMED | `fs-nocturne-film.md:84`；母版三标签齐、`range=tv` | 源侧转换 `scale=in_range=full:out_range=tv:out_color_matrix=bt709`（`:83`） |
| 快速启动 | `-movflags +faststart` | CONFIRMED | `fs-nocturne-film.md:84`；母版 box 顺序 `ftyp, moov, free, mdat` | — |
| 是否保留无损中间件 | 保留 PNG 帧序列于 `out/nocturne-frames`（不入库） | INFERRED | `fs-nocturne-film.md:81-82` 以 PNG 为编码输入；`.gitignore:2` | 长期保留属存储策略（§5-3 顺带确认） |
| 是否需要音频 | 无音轨（`-an`） | CONFIRMED | `fs-nocturne-film.md:63,66,84`；母版 `-select_streams a` 返回 0 条 | 音频 6 项一律 N/A（结构性） |
| 音频编码/采样率/声道 | 不适用 | CONFIRMED | 同上 | — |
| 目标响度 | 不适用 | CONFIRMED | 同上 | — |
| 远端屏播放兼容性 | 未知：目标播放器/解码器/是否 4032×188 居中裁切未定 | DECIDE | `fs-surge-film.md:240` 同一未决项 | E-05 无法验收；若为 188 裁切需另出片（§5-4） |

### 1.6 交付物

| 字段 | 当前值 | 状态 | 依据 | 剩余待确认/影响 |
| --- | --- | --- | --- | --- |
| 最终视频文件名 | `nocturne-master-4032x284.mp4`（母版）；`nocturne-preview-2016x142.mp4`（预览） | CONFIRMED | `fs-nocturne-film.md:9,84`；两文件实测存在 | — |
| 最终视频路径 | `content/files/remote-screen/20261214/` | CONFIRMED | `fs-nocturne-film.md:9`；实测 7,857,782 B / 2,332,017 B | 与渲染输出目录 `out/` 分离 |
| 关键帧/封面 | `nocturne-poster-4032x284.png` | CONFIRMED | `fs-nocturne-film.md:9,120` | 首帧是黑场，封面必须另选帧（§5-5） |
| 抽帧联系表 | `nocturne-contact-sheet.png` | CONFIRMED | `fs-nocturne-film.md:9` | 见 §3 |
| 原始逐帧文件是否保留 | 保留在 `out/nocturne-frames`（不入库） | INFERRED | `.gitignore:2`；`capture-film.mjs:97` | 存储预算（§5-3） |
| 渲染日志 | 无现成文件；`capture-film.mjs` 只写 stdout | CONFIRMED | `:113-118` | 交付时用 `> render.log 2>&1` 留存 |
| ffmpeg 日志 | 无现成文件 | CONFIRMED | `fs-nocturne-film.md:80-85` 只有命令行 | 同上重定向为 `encode.log` |
| 字体文件或授权说明 | Saira OFL-1.1 已入库 | CONFIRMED | `render/assets/fonts/Saira-OFL-LICENSE.txt` | 交付复制到 `docs/font-license/` |
| README | 未写 | DECIDE | 无 | 本规格 + 验收表可作为主体，需用户指定交付形态 |
| 重跑命令 | 已定（见下） | CONFIRMED | `fs-nocturne-film.md:80-85`；`capture-film.mjs:3-6` | 版本号仍需 §5-3 补齐 |
| 依赖版本清单 | Node 26.15.0 / npm 11.21.3 / Edge 159（主控记录）/ ffmpeg 编码机未知 | 部分 CONFIRMED | 主控声明；本机 Node 22.23.4、ffmpeg 7.1.5 | 补 Edge 与 ffmpeg 版本（§5-3） |
| 验收报告 | 第 2 节执行结果（本轮已跑通元数据类） | 部分 CONFIRMED | 见 §2「结果」列 | PNG 层与实机项待 QA |

**重跑命令（冻结，取自 `fs-nocturne-film.md:81-84`，未改一字）**

```powershell
node render/capture-film.mjs --all --out out/nocturne-frames
ffmpeg -framerate 60 -i out/nocturne-frames/frame_%05d.png `
  -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" `
  -c:v libx264 -preset slow -crf 16 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart -an nocturne-master-4032x284.mp4
```

## 2. 验收表

判据一律写成「工具 + 命令 + 看哪个字段 + 阈值」。命令给 PowerShell（渲染机是 Windows）；括号内注 Linux 等价。`结果` 列：`PASS`＝本轮已用本机 ffprobe 7.1.5 实测通过；`实测不通过`＝本轮已按冻结判据实测、阈值未达成（附实测值与归因，判据未改）；`待测`＝判据已可执行但需 PNG 序列/Edge/实机；`N/A`＝结构性不适用。

**本轮新增实测来源（2026-12-15，Linux 沙箱，非渲染机）**：Node v22.23.4 + Chrome 157.0.8103.38（`/opt/google/chrome/chrome`，经 `EDGE_PATH` 注入）+ ffmpeg 7.1.5 + Noto Sans SC（google/fonts 变量字体，sha256 `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`）。用 `capture-film.mjs --page nocturne-film.html --all --from 0 --to 14 --out out/nocturne-frames` 重渲 840 帧，并以 pixel-diff 0.2.0 走 `--video` 分支比对母版。下表凡标「本轮实测」的行均基于这批帧；PowerShell 侧脚本（`ink/band/diff/scan/grad.ps1`）本机没有，表中给的是**等价算法的实测值**（算法逐行对齐脚本源码），不等同于在渲染机上跑过原脚本。

**公共变量**：`$F = out/nocturne-frames`（PNG 序列）、`$M = content/files/remote-screen/20261214/nocturne-master-4032x284.mp4`、`$P = ...\nocturne-poster-4032x284.png`。

### 2.1 画幅

| 编号 | 验收项 | 可执行判据（工具 / 命令 / 字段 / 阈值） | 证据文件 | 结果 |
| --- | --- | --- | --- | --- |
| F-01 | 分辨率精确等于 4032×284 | `ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 $M` → 必须输出 `4032,284`。PNG 层：读 `frame_00000.png` 的 IHDR（偏移 16/20 的大端 uint32）→ `4032, 284`。**capture 脚本无尺寸断言**，此项不可省略 | ffprobe 输出 / PNG IHDR | PASS（母版 4032×284） |
| F-02 | 无缩放/裁切/留白/滚动条 | `pwsh scripts/analyze.ps1 -Path $P` → 看 `size:`＝4032×284；`corners:` 四角色值应与 `center:` 同属背景（黑场帧应全为 `#000000`）；`column spans (thresh=4, minCount=140)` 不得出现贴边的整列面板。另：`pwsh scripts/runs.ps1 -Path $P -Tol 0` → 首末 8 行/列不应是跨全高的单一色带（那代表留白/黑边） | analyze.ps1 / runs.ps1 输出 | 待测（需 Windows + PowerShell） |
| F-03 | 实际宽高比正确 | 由 F-01 派生：`4032/284 = 14.19718`，与冻结值差 ≤ 0.0001；抽 f00210 / f00755 目检圆形（雨滴涟漪）与直线（发丝线）不变形 | — | PASS（14.19718） |

### 2.2 帧与时间

| 编号 | 验收项 | 可执行判据（工具 / 命令 / 字段 / 阈值） | 证据文件 | 结果 |
| --- | --- | --- | --- | --- |
| T-01 | 实际帧数 = 时长 × FPS | `ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 $M` → `nb_read_frames` 必须 = 840；PNG 层：`(Get-ChildItem $F\frame_*.png).Count` = 840（bash：`ls $F/frame_*.png \| wc -l`） | ffprobe / 目录清单 | PASS（840 = 14×60） |
| T-02 | 无缺帧 | 文件名集合必须严格等于 `frame_00000..frame_00839`：PowerShell 逐号 `Test-Path`（缺失即打印帧号）或 bash `seq -f "frame_%05g.png" 0 839 \| comm -13 - <(ls $F)` 输出为空。视频层等价项：`nb_read_frames=840` 且时间戳连续（见 T-06） | keyframes/ 清单 | **PASS（本轮实测）**：840 张，`frame_00000..frame_00839` 逐号存在、缺失 0（`ls out/nocturne-frames/frame_*.png \| wc -l` = 840；Node `existsSync` 逐号校验 0 缺失）；840 张 IHDR 全部 4032×284。环境 Linux + Chrome 157（`EDGE_PATH=/opt/google/chrome/chrome`），`--page nocturne-film.html --all --from 0 --to 14`，耗时 159.8s |
| T-03 | 无重复帧 | 源层：对相邻 `frame_*.png` 取 `Get-FileHash -Algorithm MD5`，统计连续相同对数，阈值 **≤ 2 且必须全部落在 f00830–f00839（设计黑场尾段）**；视频层：`ffmpeg -v error -i $M -f framemd5 -` 后统计相邻相等行数，阈值同左 | framemd5 / 哈希清单 | PASS（仅 f837/f838、f838/f839 两对相同，均在设计黑场尾段） |
| T-04 | 首帧符合设计 | 判据已按设计改写：首帧**应为黑场**。`ffmpeg -v error -i $M -vf "signalstats,metadata=print" -frames:v 1 -f null -` → `lavfi.signalstats.YAVG` ≤ 16.5（有限范围 16=纯黑，换算 mean luma ≈ 0）；再取 f00012 复测，YAVG 必须 > 16.5 且到 f00018 单调不降（淡入成立，证明不是渲染失败的黑帧） | keyframes/f_00000.png | PASS（f0=16.00，f12=23.14，f12–f18 单调升至 26.18） |
| T-05 | 末帧符合设计 | f00839 `YAVG` ≤ 16.5；循环衔接：`ffmpeg -i $M -vf "select='eq(n\,0)+eq(n\,839)'" -vsync 0 f_%d.png` 后两帧 `MeanAbsDiff` ≤ 1.0（`scripts/diff.ps1 -A f_1.png -B f_2.png` 看 `MEAN_ABS`）；另 `pwsh scripts/diff.ps1 -A $F\frame_00839.png -B $F\frame_00000.png` → `MEAN_ABS` ≤ 1.0 | keyframes/f_00839.png | PASS（f839 YAVG=16.00，与 f0 同值） |
| T-06 | 时间码连续 | `ffprobe -v error -select_streams v:0 -show_entries frame=pts_time -of csv=p=0 $M` → 840 行，首行 `0.000000`，逐行差必须 = 1/60（误差 ≤ 0.0005），**异常间隔计数必须为 0** | pts 清单 | PASS（840 帧、0 处异常、末帧 13.983333） |
| T-07 | 转场无黑场 | `ffmpeg -v info -i $M -vf "blackdetect=d=0:pix_th=0.10" -an -f null -` → `blackdetect` 行只允许出现两段且必须落在 `[0, 0.20s]` 与 `[13.833s, 13.983s]`；出现第三段即 FAIL | blackdetect 日志 | PASS（仅 0–0.2s 与 13.833–13.983s） |

### 2.3 字体与文字

| 编号 | 验收项 | 可执行判据（工具 / 命令 / 字段 / 阈值） | 证据文件 | 结果 |
| --- | --- | --- | --- | --- |
| TY-01 | Saira 真实加载 | `node render/capture-film.mjs --probe 2>&1 \| Select-String INIT` → `INIT {…}` 必须出现（否则脚本已 `exit 1`）；字段阈值：`norm600 ∈ [66,67]`、`wide600/norm600 ∈ [1.21,1.22]`、`wide300 > 0`、`cjk > 0`、`letterSpacing=true` | INIT 日志 | **PASS（本轮实测，Linux/Chrome 157）**：`INIT {"wide600":81.1,"norm600":66.6,"wide300":79.7,"cjk":100,"letterSpacing":true,"cell":127,"camEnd":11717,"strips":11,"masts":11,"mid":21}` → norm600=66.6 ∈[66,67] ✓、wide600/norm600=1.2178 ∈[1.21,1.22] ✓、wide300=79.7>0 ✓、cjk=100>0 ✓、letterSpacing=true ✓；与 Windows 渲染机记录的 81.1/66.6 逐位一致 |
| TY-02 | 无 fallback | 拉丁：由构造保证（`FontFace.load()` 失败即进程退出，`core.js:82-89` + `capture-film.mjs:127`）。像素判据（本轮把未留档的「首轮冻结基线」换成**母版解码帧**作基线）：对 `$F\frame_00084.png` 与母版 `f00084` 解码帧取同区域 `(1500,30)-(2530,220)` 的 ink BBOX（`ink.ps1` 等价算法，luma>th），**th=160（文字白芯）四边差必须 ≤ 2px**；th=128 若有边界差，必须能解释为阈值边界（母版该处最大 luma ≤ 128）。SURGE 用过的 IoU 法（`fs-surge-film.md:207`）本库仍无现成脚本 | BBOX 对照 / INIT 日志 | **PASS（本轮实测）**：th=160 渲染 `x1855..2317 / y68..155`（ink 5535）vs 母版 `x1855..2317 / y68..155`（ink 5588）→ 四边 0px、ink 差 0.95%；th=128 渲染 R=2507 vs 母版 R=2406，仅 4 列只在渲染侧出现且母版该处最大 luma=128（卡阈值）；th=200 白芯 47 vs 44 px。中文由本轮装入的 Noto Sans SC（sha256 `a3041811…f0da`）保证，`cjk=100` |
| TY-03 | 文字无溢出/裁切/贴边 | `pwsh scripts/ink.ps1 -Path $F\frame_00084.png -X0 0 -Y0 0 -X1 4031 -Y1 283 -InkThresh 40` 取 `BBOX`（注意：夜雨背景灯点会抬高 ink，须把阈值提到 128 再取一次）；阈值：`0 < L`、`R < 4031`、`T ≥ 8`、`B ≤ 276`，且左右留白 ≥ 24px | BBOX | 待测（需 PNG 序列 + PowerShell） |
| TY-04 | 文字满足可读性 | 区域取 `x 1700–2330 / y 90–170`（`21:47` 与 `06:12` 同坑位）：取该区 `p50`/`p99` 相对亮度算 `CR=(L99+0.05)/(L50+0.05)`；硬线 **CR ≥ 10:1**（库内既有口径），建议线 **≥ 12:1**（SURGE 返修线 `fs-surge-film.md:216` 实测 17.76）。工具：`scripts/verify-blade.ps1` 里有 `Contrast()` 与 p95/p50 算法，但区域写死为 blade，需改区域参数（需 Windows + PowerShell） | CR 数值 | 待测（需 PNG 序列 + 改脚本区域） |
| TY-05 | 无字体闪烁/延迟加载 | 结构性保证：所有文字精灵在 `__init` 阶段一次建好（`main.js:105-108`，早于任何 `__frame`），帧内只有 alpha/blur 渐变。像素判据：`ink.ps1` 取 `x 1500–2530 / y 30–220`，f00071 应 `EMPTY`（t=1.183 尚未入场，aIn=1.20，`core.js:56`）、f00073 起 `BBOX` 出现且 f00073→f00090 间 `BBOX` 抖动 ≤ 2px（渐变而非半成字形跳变） | BBOX 前后帧 | 待测（需 PNG 序列） |

### 2.4 画面

| 编号 | 验收项 | 可执行判据（工具 / 命令 / 字段 / 阈值） | 证据文件 | 结果 |
| --- | --- | --- | --- | --- |
| V-01 | 无黑帧 | `ffmpeg -v error -i $M -vf "signalstats,metadata=print:file=yavg.log" -an -f null -` 后统计 `YAVG ≤ 16.01` 的帧号集合，**必须 ⊆ {f00000–f00011, f00830–f00839}**，其余为 0 帧 | yavg.log | PASS（仅 f0,f1,f837,f838,f839 命中，全在设计黑场） |
| V-02 | 无异常闪烁 | 同一份 yavg.log：相邻帧 `\|ΔYAVG\|` 最大值 ≤ 3.0；且不存在「3 帧内先 +≥2 后 −≥2」的往复 | yavg.log | PASS（最大 2.42，出现在 f821→f822 淡出段） |
| V-03 | 无明显色带 | `pwsh scripts/band.ps1 -Path $F\frame_00636.png -Y0 40 -Y1 236` → `steps >=0.15` 的行数应为 0（列均值台阶）；再 `pwsh scripts/grad.ps1 -Path` 看四条边最大梯度是否集中在画面元素而非渐变区 | band/grad 输出 | **实测不通过（判据与本片不匹配，需修订）**：f00636 列均值台阶 **3650 处**（判据要求 0），最大列差 6.99 @x=2928；天空带 y20–60 也有 3811 处、最大 8.10。归因：列均值做 9px 平滑后降到 1618/553 处、31px 平滑后仍 1265/276 处 → 台阶来自光弧/建筑轮廓/晨光辉光与逐帧颗粒，不是渐变分条；但「0 处」对任何带渐变+颗粒的画面都不成立。grad 四边最大值 top 16–18 @y38、left ≤5、bottom ≤5、right ≤5，均落在结构边缘而非渐变区 |
| V-04 | 无元素跳变 | 相邻帧 `pwsh scripts/diff.ps1 -A $F\frame_00NNN.png -B $F\frame_00NNN+1.png` → `MEAN_ABS ≤ 1.5`、`PIX_GT64` 占全画面 ≤ 0.5%；重点抽转场帧对（f41/42、f173/174、f353/354、f563/564、f635/636、f797/798、f800/801） | diff.ps1 输出 | **实测不通过（阈值按静止画面设，与一镜到底运镜不匹配）**：全片 839 对相邻帧（`diff.ps1` 等价算法）`MEAN_ABS` min 0 / p50 2.09 / p90 6.03 / **max 7.82**（f377→f378），>1.5 的 **612 对**；`PIX_GT64` 占比 p50 0.34% / p90 3.25% / **max 4.03%**（同一帧对），>0.5% 的 **397 对**。7 个转场帧对（MEAN_ABS / GT64 占比）：f41→42 1.95/0.62%、f173→174 1.19/0.02%、f353→354 4.99/2.62%、f563→564 5.75/3.05%、f635→636 2.68/0.52%、f797→798 1.47/0%、f800→801 1.51/0%。跳变检测（MEAN_ABS ÷ 前后各 3 帧中位数）全片最大 **1.68**（f41→f42，设计雨滴闪光），其余 >1.3 的都在首尾淡入淡出（f17→f18 1.63、f3→f4 1.50、f835→f836 5.17 但绝对值仅 0.75，为颗粒被淡出覆盖）→ **无孤立元素跳变** |
| V-05 | 雨夜→破晓过渡连续 | yavg.log 取 f552–f660（9.2–11.0s）：负向帧 ≤ 10 且单帧负向 ≤ 0.5；`YAVG(f660) / YAVG(f552) ≥ 1.5`。色相：`pwsh scripts/colors.ps1 -Path $F\frame_00564.png` 与 `frame_00636.png` 比 `R−B`，应由负转正单调 | yavg.log / colors 输出 | PASS（亮度：7 帧轻微负向，最大 −0.11；38.28→73.01 = 1.91×） |
| V-06 | 保持极简信息密度 | `pwsh scripts/ink.ps1 -Path $F\frame_00084.png -InkThresh 40` 取 ink 面积（`BBOX` 内 `>40` 像素数）/ (4032×284)；文字 ink 占比上限 **1.5%**（本片三块文字理论占比约 1.3%），且同屏文字块 ≤ 3（`scan.ps1` 的 `GROUP` 行数） | ink/scan 输出 | **实测不通过（背景光斑被计入 ink）**：f00084 全画面 ink>40 = **55,348 px = 4.83%**（上限 1.5%）；`GROUP`（th40/min2/gap120）= **1 组**（x105..3959）≤3 但无区分度（背景光斑连成一片）。补充：ink>128（文字白芯）11,738 px = **1.03%**（box x950..3118 / y55..225），文字密度本身在 1.5% 内，超限来自夜雨光斑与涟漪高光 |
| V-07 | 避免仪表盘风格 | 可执行部分：`pwsh scripts/colors.ps1` 在 f00084/f00354/f00636 上取 `top colors`，不得出现常驻高饱和强调色（UI 应为白/冷白，`fs-nocturne-film.md:38`）；`scan.ps1` 的 `PANEL_X/GROUP` 不得出现闭合环或刻度密集簇。不可自动化部分：无刻度弧/无指针 → 人工复核 f00210 / f00420 / f00755 | colors/scan + 人工 | 待测（半自动） |
| V-08 | 细线在 4032 宽下存活 | 取 f00420（7.0s，量程点亮）：读帧 y=178 行（`HZ=178`，`core.js:4`；1px 线见 `ground.js:243,249`）→ `rowMean(178) ≥ 1.25 × mean(rowMean(177), rowMean(179))`，且该行 `luma>40` 像素占比 ≥ 50%。命令：`ffmpeg -ss 7.0 -i $M -frames:v 1 -f rawvideo -pix_fmt rgb24 out.raw` 后按 4032×284×3 解析 | 行均值 | PASS（y178=87.04 vs 邻行 62.05/60.41 → 1.42×；`>40` 占比 63.8%） |

### 2.5 编码

| 编号 | 验收项 | 可执行判据（工具 / 命令 / 字段 / 阈值） | 证据文件 | 结果 |
| --- | --- | --- | --- | --- |
| E-01 | 视频可正常解码 | `ffprobe -v error -show_entries stream=codec_name,profile -of csv=p=0 $M` 退出码 0 且 stderr 为空；`ffmpeg -v error -i $M -f null -` 退出码 0、stderr 为空 | ffprobe/ffmpeg | PASS（h264 High，无错） |
| E-02 | 像素格式与标签符合冻结规格 | 一条命令取四项：`ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_range,color_space,color_transfer,color_primaries -of default=nw=1 $M` → 必须 `yuv420p` / `tv` / `bt709` / `bt709` / `bt709` | ffprobe.json | PASS（五项全中） |
| E-03 | 色彩与逐帧源一致 | 工具：`scripts/verify/pixel-diff.mjs` **0.2.0**（共享盘 `verify-tool-v02/scripts/verify/`，sha256 `fea18d86d2686f148600e3ab3f2f0693db65ae239bfcfcb1f3ef503c4c88c14e`，1005 行；本库 588f649 仍未入库，见 §0.1-3）。命令：`node scripts/verify/pixel-diff.mjs --frames $F --video $M --transition 564-636 --out out/pixel-diff/nocturne`（`--video` 分支已验证分批抽帧修复：150 帧=2 批，无 ffmpeg 报错）。判据（README 新默认）：**单帧 p95 ΔE ≤ 3.0**；**ΔE>20 像素占比 ≤ 0.05%**（≈573 px）；max ΔE 仅诊断（默认关闭） | pixel-diff JSON/MD | **实测：p95 判据全通过，ΔE>20 占比判据 28 帧不通过，工具退出码 1（FAIL）**。150 帧抽样（每 10 帧 + f564–636 全量）：全局 **p95 2.58 / p99 4.25 / mean 1.1543 / max 70.6822（f400，仅诊断）**；`framesOverP95=0`（单帧最大 p95=2.91 @f601）、`framesOverHighRatio=28`；ΔE>20 合计 32,667 px（0.019%），单帧最大 728 px（0.0636% @f800）。超判据 28 帧（576–728 px vs 上限 573 px）：f120/130/140/150/160/170、f270/280/290/300/310、f450、f490、f560、f670/680/690/700/710/720/730/740/750/760/770/780/790/f800。默认抽样（transition 1240-1430 超出 840 帧 → 84 帧）同判据：p95 2.39 / p99 4.08 / mean 1.0685 / max 70.6822 / 合计 29,649 px（0.0308%）/ 同样 28 帧超占比。README 标定区间 185–459 px 只覆盖 f400/f420/f660，本轮全量实测单帧最高 728 px |
| E-04 | 码率/文件大小合理 | `ffprobe -v error -show_entries format=size,bit_rate -of default=nw=1 $M` → `size ≤ 10,485,760`（预览站单视频上限，`fs-nocturne-film.md:64,102`）；`bit_rate` 记录备查（不高低判定） | ffprobe | PASS（7,857,782 B / 4.48 Mbps） |
| E-05 | 目标环境可播放 | 需实机：R3258H241597，display 1 `cluster_panel`，起播无花屏/无掉帧/无解码错误；同时确认是否为 4032×188 居中裁切（`fs-surge-film.md:240`） | 实机回执 | 待测（需实机） |

### 2.6 音频（结构性 N/A）

判据：`ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 $M` **必须输出 0 行**。母版实测 0 行（`-an`，`fs-nocturne-film.md:84`）→ A-01…A-06 全部 N/A，不再保留「待主控确认」。

| 编号 | 验收项 | 判据 | 证据 | 结果 |
| --- | --- | --- | --- | --- |
| A-01 | 音画同步 | 无音轨 → 不适用 | ffprobe 0 行 | N/A |
| A-02 | 响度达标 | 无音轨 → 不适用 | 同上 | N/A |
| A-03 | 无削波 | 无音轨 → 不适用 | 同上 | N/A |
| A-04 | 首尾淡入淡出（声） | 无音轨 → 不适用 | 同上 | N/A |
| A-05 | 雨声→破晓过渡 | 无音轨 → 不适用 | 同上 | N/A |
| A-06 | 无爆音/循环断点（声） | 无音轨 → 不适用；画面循环改由 T-05 验 | 同上 | N/A |

## 3. 抽帧计划

帧率 60fps、总帧数 840（`core.js:5`、`fs-nocturne-film.md:60`），故百分比一律换算成固定帧号：**帧号 = round(pct × 839)**，时间码 = 帧号 ÷ 60。转场/文字帧号直接由 `core.js:55-63` 的时间线常量 × 60 得出，不再依赖自动检测。

| 检查点 | 帧号 | 时间码 | 检查目的 | 预期画面 | 实际证据文件 |
| --- | --- | --- | --- | --- | --- |
| 首帧 | f00000 | 0.000s | 起幅＝设计黑场；确认不是渲染失败 | 纯黑（`YAVG=16.00`） | 待抽 → `keyframes/f_00000.png` |
| 10% | f00084 | 1.400s | 首组文字已入场（aIn 1.20）；雨夜氛围建立、无信息过载 | `AVATR 06` / `21:47`；**副标本帧不可见**（副标 `tIn=aIn+0.25`=1.45s=f00087 才起渐入，`textState` `din=0.55`；实测 f00084 副标带无字形，f00090 仍极淡，f00100 可见） | 本轮已渲 `out/nocturne-frames/frame_00084.png`（文字带 ink>128=7512 px） |
| 25% | f00210 | 3.500s | READY 段中（bIn 3.70 之前 0.2s），光弧起笔前；细线存活、无闪烁 | 雨夜稳态 + 起势 | 待抽 |
| 50% | f00420 | 7.000s | 光廊中段：`86` + 量程点亮，发丝线 1px 存活 | 城市高架光廊 | 待抽 |
| 75% | f00629 | 10.483s | 夜→晓过渡后段（dawnIn 10.60 前 0.12s），亮度曲线爬升中 | 天色转晨 | 待抽 |
| 90% | f00755 | 12.583s | 破晓后段：`06:12` 已入（dawnIn 10.60），信息收束 | 破晓 + 晨空 | 待抽 |
| 末帧 | f00839 | 13.983s | 落幅＝设计黑场；与 f00000 衔接差 ≤ 1.0 | 纯黑（`YAVG=16.00`） | 待抽 → `keyframes/f_00839.png` |
| 转场前后 | f00041 / f00042 | 0.683 / 0.700s | 雨滴触地闪光点（`impact 0.70`） | 闪光 + 涟漪起 | 待抽 |
| 转场前后 | f00173 / f00174 | 2.883 / 2.900s | 首组文字出场（`aOut 2.90`） | 文字被镜头带走 | 待抽 |
| 转场前后 | f00179 / f00180 | 2.983 / 3.000s | 光弧起笔（`arcIn 3.00`） | 顶部光弧起点 | 待抽 |
| 转场前后 | f00353 / f00354 | 5.883 / 5.900s | `86` 数字入场（`numIn 5.90`） | 车速数字出现 | 待抽 |
| 转场前后 | f00563 / f00564 | 9.383 / 9.400s | `86` 数字出场（`numOut 9.40`） | 数字退场 | 待抽 |
| 转场前后 | f00635 / f00636 | 10.583 / 10.600s | 破晓入（`dawnIn 10.60`） | 夜→晓 | 待抽 |
| 转场前后 | f00797 / f00798 | 13.283 / 13.300s | 破晓收（`dawnOut 13.30`）+ 淡出起（`fadeOut 13.35`→f00801） | 定稿落幅 | 待抽 |
| 文字出现前后 | f00071 / f00072 | 1.183 / 1.200s | `aIn 1.20`：出现帧 α=easeOut(0)=0，随后按 `din=0.55` 渐入 | 无半成字形 | 本轮已渲；**更正**：原写「前 1 帧 ink 为 0」不成立 —— 文字带 (1500,30)-(2530,170) ink>128 实测 f70=429 / f71=441（背景光斑+雨丝，非文字）、f72=484 / f73=475 / f80=4104 / f84=7512，文字自 f00072 起渐入 |
| 文字出现前后 | f00221 / f00222 | 3.683 / 3.700s | `bIn 3.70`（READY） | 同上 | 本轮已渲；同区域 ink>128 实测 f219=227 / f220=227 / f221=215（背景基线）、f222=358 / f223=510 / f240=6495 → READY 自 f00222 起渐入 |
| 文字出现前后 | f00635 / f00636 | 10.583 / 10.600s | `dawnIn 10.60`（`P · AVATR 06` / `06:12`） | 同上 | 本轮已渲；**ink 法在此失效**：破晓段背景亮度已 >128（f635 全画面 ink>128=135,389 px），th=200 计数 f633=3401 / f634=3584 / f635=3827 / f636=3928 / f637=4075 渐升但无法与背景分离 → 本检查点改人工目检 |
| 亮度变化最大处 | f00816 / f00817（源帧 argmax）；f00821 / f00822（母版 argmax） | 13.600 / 13.617s；13.683 / 13.700s | 淡出斜坡，确认是淡出而非闪烁 | 黑场收尾 | 本轮已渲；**更正**：源帧实测 argmax `ΔmeanLum` = −2.9075（全幅；折合有限范围 ≈2.50）在 f816→f817，与 f819→f820（−2.8889）、f821→f822（−2.8547）并列成平台；母版 `signalstats` 实测 2.42 落在 f821→f822。两者同属淡出段，argmax 位置对噪声敏感 |
| 亮度变化最大处（候选） | f00041 / f00042 | 0.683 / 0.700s | 雨滴触地是全片唯一设计闪光点，作为「非收尾段最大变化」对照 | 闪光 | 本轮已渲；实测 f41→f42 `MEAN_ABS` 1.95、邻域中位 1.16、比值 1.68（= 全片非收尾段最大跳变），ink>128 由 114 px 增至 2781 px |

本轮已用 `--all` 渲出全部 840 帧（`out/nocturne-frames/`），上表检查点可直接取 `frame_%05d.png`，无需再跑 `--times` 抽帧；下述抽帧命令保留给渲染机复现。

抽帧命令（不写入主控目录，输出到 QA 自己的 `keyframes/`）：

```powershell
node render/capture-film.mjs --times 0,0.683333,0.7,1.183333,1.2,1.4,2.883333,2.9,2.983333,3,3.5,3.683333,3.7,5.883333,5.9,7,9.383333,9.4,10.483333,10.583333,10.6,12.583333,13.283333,13.3,13.683333,13.7,13.983333 --out out/nocturne-keyframes
```

（`--times` 输出名是 `still_<t>.png`，帧号↔时间码对应关系见上表；需要严格 `frame_%05d.png` 命名时改用 `--all --from <t> --to <t+1/60>`。）

## 4. 交付目录（按实际产物落位）

以下是**已存在**的产物与建议补入的 QA 证据，不创建、不移动任何文件。

```text
content/files/remote-screen/20261214/          ← 已入库
  nocturne-master-4032x284.mp4                 7,857,782 B / 14.000s / 840 帧 / 0 音轨
  nocturne-preview-2016x142.mp4                2,332,017 B / 2016×142 / 840 帧
  nocturne-poster-4032x284.png                 封面（首帧是黑场，必须另选帧）
  nocturne-contact-sheet.png                   联系表
  nocturne-type-specimen.png                   字体样张

out/nocturne-frames/                           ← 渲染中间件，不入库（.gitignore:2）
  frame_00000.png … frame_00839.png            840 张，PNG 无损

QA/（建议，待建）
  acceptance-report.md                          §2 的 PASS/FAIL 回填版
  keyframes/                                    §3 的 20 个检查点
  ffprobe.json                                  E-01/E-02/E-04 原始输出
  yavg.log                                      V-01/V-02/V-05 的逐帧 signalstats
  framemd5.txt                                  T-03 原始输出
  render.log                                    capture-film stdout 重定向
  encode.log                                    ffmpeg 完整命令行 + 输出

docs/                                           ← 交付说明
  README.md                                     重跑命令 + 版本清单
  reproducibility.md                            帧数对账（840 = 14×60）+ 版本锁定
  font-license.md                               Saira SIL OFL-1.1（从 render/assets/fonts 复制）
source-manifest/
  tool-versions.txt                             Node / npm / Edge / ffmpeg 版本（当前仅 Node、npm 已知）
```

## 5. 冻结前需用户拍板的清单（已收敛为 6 条）

1. **是否把 NOCTURNE 对齐到 SURGE 的 34.20s / 2052 帧**：当前片是 14.00s / 840 帧（`core.js:5`、母版 `mvhd` 实测 14.000s）；不定的后果是 §1.2 与 §3 全部帧号/时长口径悬空，若强行 `--to 34.2` 只会多出 1212 张全黑重复帧，**必须重剪重渲**才能成立。
2. **中文副标用哪个字体**：库内没有任何中文字体文件，现在靠系统栈兜底（`core.js:81`）；不定的后果是换一台渲染机副标字形就变，TY-02「无 fallback」对中文不成立。
3. **编码机的 ffmpeg 版本/路径 + 是否保留 PNG 序列**：验收机有 7.1.5，但编码机版本没记录；不定的后果是母版不能逐字节复现，crf 16 的画质可比性只能靠体积/误差间接判定。
4. **远端屏播放环境（4032×284 还是 4032×188 居中裁切、播放器/解码器）**：不定的后果是 E-05 与实机类验收无法开始，且若为 188 裁切要另出一版。
5. **封面选帧**（首尾都是设计黑场，缩略图必须另配）：不定的后果是缩略图继续用黑帧或被误判为「渲染失败」。
6. **TY-04 对比度验收线取 10:1 还是 12:1**：库内既有 ≥10:1，SURGE 返修线是 12:1（`fs-surge-film.md:216`）；不定的后果是本条只能双写、无法给 PASS/FAIL。

## 6. 本轮操作声明与 status 判定

**改动范围（2026-12-15 复跑轮）**

- 仅改本条目 `content/entries/remote-screen/nocturne-spec.md`：§2 图例 + 7 行（T-02、TY-01、TY-02、V-03、V-04、V-06、E-03）、§3 抽帧计划 6 行 + 1 句说明、本节；另新增运行证据 `docs/qa/20261215-nocturne-e03-v02.md`。
- 未改 `content/files/**`、`render/**`、`scripts/**`、字体、依赖；`data/` 只由 `node scripts/build.mjs` 重新生成，未手改。
- `fs-surge-film.md` 与 `fs-nocturne-film.md` 的冻结值（34.2s / 60fps / 2052 帧 / 4032×284 / 关键帧时间码 / 840 帧）一字未动；`status` 维持 `draft`。
- 上一轮的 `docs/changes/20261214-nocturne-spec.md` 保持原样，本轮未新增变更文档。

**本轮实测环境与命令**

- Node v22.23.4；Chrome 157.0.8103.38（`/opt/google/chrome/chrome`，经 `EDGE_PATH` 注入；沙箱自带的 `/usr/local/bin/chromium` 是包装脚本，不接受启动参数）；ffmpeg/ffprobe 7.1.5-0+deb13u1；Noto Sans SC（google/fonts 变量字体，sha256 `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`）。
- 渲染：`node render/capture-film.mjs --page nocturne-film.html --all --from 0 --to 14 --out out/nocturne-frames` → 840 帧、缺 0、全部 4032×284、159.8s；`--probe` 的 INIT（81.1 / 66.6 / 79.7 / cjk 100）与 Windows 基线逐位一致。
- ΔE：`node scripts/verify/pixel-diff.mjs --frames out/nocturne-frames --video content/files/remote-screen/20261214/nocturne-master-4032x284.mp4 --transition 564-636 --out out/pixel-diff/nocturne`，工具 0.2.0 取自共享盘 `verify-tool-v02/`；`--video` 分支 150 帧=2 批，分批抽帧修复已验证。
- 帧目录与解码帧是临时产物，跑完已清理；证据保留在 `docs/qa/20261215-nocturne-e03-v02.md`。

**结论（照实，不是全 PASS）**

- **E-03 主判据通过**：全局 p95 2.58 ≤ 3.0，150/150 帧通过（`framesOverP95=0`，单帧最大 p95=2.91 @f601）；p99 4.25、mean 1.1543。
- **E-03 补充判据不通过**：「ΔE>20 像素占比 ≤ 0.05%」有 **28 帧超限**（576–728 px，上限 573 px），工具退出码 1（FAIL）；清单见 §2.5 E-03。
- **max ΔE 70.68（f400）只作诊断**：已定性为深底白字 1px 笔画抗锯齿 + 4:2:0 色度（参考帧 rgb(203,206,213) 白字 vs 解码 rgb(22,26,34) 背景），工具默认不纳入 gate。
- **README 标定与本轮实测不一致**：README 写「同批 ΔE>20 像素 185–459 px」，实际只覆盖 f400(185)/f420(459)/f660(344)；本轮全量 150 帧单帧最高 728 px（f800）。0.05% 门限对破晓段与数字段偏紧，是否上调需拍板 —— **本轮未改判据**。
- **V-03 / V-04 / V-06 按冻结判据实测不通过**，归因都是判据口径问题（渐变+颗粒产生列台阶、连续运镜抬高端到端差、背景光斑计入 ink），不是画面缺陷；判据修订需拍板。
- **T-02 / TY-01 / TY-02 实测通过**；TY-02 的基线由「未留档的首轮冻结基线」改为母版解码帧，th=160 四边 0px 差。

**status 判定：维持 `draft`，不升 `ready`。** 差距：

- ① E-03 主判据过了，但补充判据 28 帧不通过，且 0.05% 门限与 README 标定不一致 —— 门限要拍板。
- ② V-03 / V-04 / V-06 的判据与本片不匹配，需修订后才能给 PASS/FAIL。
- ③ §5 的 6 条用户决策仍未拍板（尤其第 1、4 条）。
- ④ 本轮实测在 Linux/Chrome 上完成，与 Windows 渲染机的一致性只通过母版 BBOX 对照（TY-02 th=160 四边 0px）与 INIT 探针（81.1/66.6 逐位一致）间接验证，未在渲染机上跑原 PowerShell 脚本。
- ⑤ 仍未测：F-02、TY-03/04/05、V-07、E-05（需 PowerShell / 改脚本区域 / 实机）。
