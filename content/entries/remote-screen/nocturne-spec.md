---
id: nocturne-spec
title: NOCTURNE 规格冻结 / 验收表 / 抽帧计划 / 交付目录
module: remote-screen
type: spec
tags: [远端屏, NOCTURNE, 规格冻结, 验收, 交付, 一镜到底, 雨夜, 破晓]
summary: NOCTURNE 远端屏短片的规格冻结表、可执行验收表、关键帧抽帧计划与交付目录建议；已确认项落库，缺失项标 TBD 并附建议与影响，不替主控拍板。
source: 主控交接说明（本次任务输入）+ 本库现有文件与环境实测（只读）
status: draft
created: 2026-12-14
updated: 2026-12-14
---

# NOCTURNE 规格冻结 / 验收 / 交付

> 角色：规格冻结、验收表与交付文档负责人。本文档只读取现有文件、配置、脚本与主控交接信息，不修改源码/配置/字体/依赖/输出，不启动渲染，不占用主控输出目录。缺失信息标 `TBD`，写明为何需要确认、建议选项与影响，不自行拍板。
>
> 状态口径：`CONFIRMED` 已有文件/命令/主控明确说明；`INFERRED` 可由现有信息推断但未确认；`TBD` 无法确认，需主控或用户决定。

## 0. 证据来源索引

- 主控交接说明：NOCTURNE 命名、雨夜→破晓、14.2:1、4032×284、Saira 变量、Node 26 逐帧、ffmpeg。
- 环境实测（只读）：`node -v` → v26.15.0；`npm -v` → 11.21.3；Edge → 159.0.4402.55；`ffmpeg/ffprobe` → PATH 未找到。
- `content/files/general/20261213/verdict-remote-screen.md` §30.1：确认 4032×284 = 14.2:1，及 1px 线在 4032 宽下缩放/合成会消失的缺陷风险。
- `content/entries/remote-screen/fs-scene-immersive-b.md`：画布/内容带/对比度/带外纯黑等既有验收口径。
- `content/entries/remote-screen/fs-ritual-sequence.md`：一镜到底量化定义、禁绿禁金、无循环动效。
- `content/entries/remote-screen/fs-lumina-emotional-film.md`：前序概念片 10s/21:9/可循环（仅参考，不等同 NOCTURNE）。
- `content/entries/remote-screen/fs-remote-renderer.md` + `scripts/shot.ps1`：现有单帧截图链路（Edge headless、`--force-device-scale-factor=1`、`--window-size=4032,284`、`--hide-scrollbars`、4032×284 强校验）。
- `render/*.html`：现有页面为单帧关键帧（hash 驱动 `#boot|#p|#scene`），无 `@font-face`、无 `document.fonts` 等待、无逐帧时间轴。
- `render/assets/fonts/Saira-OFL-LICENSE.txt` 与 `saira-latin-standard-normal.woff2` / `saira-latin-ext-standard-normal.woff2`：Saira 已入库，OFL-1.1；入库文件为静态 latin 子集，文件名不含 `[wdth,wght]` 变量轴。

关键缺口：NOCTURNE 的逐帧驱动脚本、页面入口、输出目录、ffmpeg 均不在本库可见范围，属主控侧正在进行的工作，本文全部按 `TBD` 标注。

## 1. 规格冻结表

### 1.1 创意与内容

| 字段 | 当前值 | 状态 | 证据来源 | 待确认人/影响 |
| --- | --- | --- | --- | --- |
| 项目名称 | NOCTURNE | CONFIRMED | 主控交接说明 | — |
| 核心叙事 | 从雨夜街道一镜滑到破晓 | CONFIRMED | 主控交接说明 | — |
| 起始画面 | 雨夜街道（起幅构图/机位未定） | TBD | 主控仅给氛围 | 主控定起幅，影响首帧验收与封面选择 |
| 结束画面 | 破晓（落幅构图/定格未定） | TBD | 主控仅给氛围 | 主控定落幅，影响末帧验收与是否循环 |
| 是否一镜到底 | 是 | CONFIRMED | 主控交接说明 + 库内一镜到底口径（fs-ritual-sequence/fs-lumina） | 无黑场、无 crossfade 的量化验收沿用库口径 |
| 文字信息数量与用途 | 少量漂浮信息，作叙事点缀（非驾驶读数） | INFERRED | 主控「少量漂浮信息」+「不做仪表盘风格」 | 主控列具体文案条目；影响文字溢出/闪烁验收项 |
| 禁止出现的视觉风格 | 不做仪表盘风格 | CONFIRMED | 主控交接说明 | — |
| 禁绿/禁金/禁循环动效是否适用 | 未定 | TBD | 库内 fs-ritual-sequence 有此铁律，但是否迁移到 NOCTURNE 未确认 | 主控确认；若迁移需进验收表颜色扫描项 |

### 1.2 画布与时间

| 字段 | 当前值 | 状态 | 证据来源 | 待确认人/影响 |
| --- | --- | --- | --- | --- |
| 最终宽度 | 4032 px | CONFIRMED | 主控 + 所有 render/*.html 常量 + verdict §30.1 | — |
| 最终高度 | 284 px | CONFIRMED | 同上 | — |
| 精确宽高比 | 4032÷284 = 14.197:1，标称 14.2:1 | CONFIRMED | verdict-remote-screen.md §30.1 | 验收用精确值 4032×284，不用约分比 |
| FPS | 未定 | TBD | 主控未给；fs-motion-spec 的 30/60 是车机运行帧率，非渲染帧率 | 主控定；决定总帧数、文件量与运动顺滑度，建议 60 或 30 |
| 总时长 | 未定 | TBD | 主控未给；前序 LUMINA 概念片 10s 仅参考 | 主控定；10s 不可直接外推到 NOCTURNE |
| 总帧数 | 未定（= 时长 × FPS） | TBD | 由上两项派生 | 冻结 FPS+时长后立即算出，写死到重跑命令 |
| 时间基准 | 未定 | TBD | 主控未指定 | 建议帧号 0-based（f=0..N-1），影响 ffmpeg 时间戳、抽帧命名、缺帧检测 |
| 首帧定义 | 雨夜街道起幅 | TBD | 由起始画面派生 | 主控确认首帧内容，验收首帧不黑、不闪 |
| 末帧定义 | 破晓落幅 | TBD | 由结束画面派生 | 主控确认；若循环，末帧→首帧须无缝 |
| 是否需要循环播放 | 未定 | TBD | 主控未提；LUMINA 设计为可循环闭环 | 主控定；若循环，编码须测末首衔接无跳变/爆音 |

### 1.3 浏览器逐帧渲染

| 字段 | 当前值 | 状态 | 证据来源 | 待确认人/影响 |
| --- | --- | --- | --- | --- |
| Node.js 版本 | 26（实测 v26.15.0） | CONFIRMED | 主控声明 + `node -v` 实测 | 重跑命令固定用此版本 |
| 浏览器及版本 | 未定（本环境 Edge 159.0.4402.55 存在） | TBD | 现有库用 Edge headless 单帧；NOCTURNE 逐帧驱动脚本不在库内 | 主控确认浏览器（Edge/Chrome/Playwright 内置 Chromium）及版本；不同内核字形渲染有差异 |
| 页面入口 | 未定 | TBD | 现有 render/*.html 是单帧 hash 驱动，非逐帧时间轴 | 主控提供 NOCTURNE 的 html 路径；是页面入口真源 |
| viewport | 未定（建议 4032×284） | TBD | 现有 shot.ps1 用 `--window-size=4032,284`，但 Node 驱动的 setViewport 未确认 | 必须等于画布，否则缩放/留白 |
| deviceScaleFactor | 未定（建议 1） | TBD | 现有 shot.ps1 `--force-device-scale-factor=1` | 若 >1 截图尺寸翻倍，必须固定 1 |
| 截图尺寸 | 4032×284 | CONFIRMED | 目标值 + shot.ps1 强校验通过才输出 | — |
| 截图格式 | 未定（建议 PNG 无损） | TBD | 现有 shot.ps1 出 PNG | PNG 保证无损中间件；JPEG 会引入压缩损伤，不建议 |
| 色彩空间 | 未定（建议 sRGB） | TBD | Edge headless 默认 sRGB；未显式打标签 | 影响编码色彩标签一致性，避免偏色 |
| 字体加载完成判定 | 未定 | TBD | 现有 html 无 `document.fonts.ready` 等待 | 必须在截图前阻塞确认 Saira 已加载，否则 fallback 字形混入 |
| 每帧截图方式 | 未定 | TBD | 主控脚本不在库内 | 建议 CDP `Page.captureScreenshot` 单帧、不缩放；需主控确认 |
| 是否允许缩放 | 否 | CONFIRMED | fs-remote-renderer「不缩放」+ shot.ps1 device-scale-factor=1 + 尺寸强校验 | — |
| 是否允许滚动条/留白/透明边 | 否 | CONFIRMED | shot.ps1 `--hide-scrollbars`；html `overflow:hidden`；fs-scene-immersive-b 带外纯黑校验 | — |
| 帧文件命名规则 | 未定 | TBD | 主控未指定 | 建议 `f_%05d.png`（0-based 零填充），决定 ffmpeg `-framerate/-start_number` 与缺帧检测 |
| 输出目录 | 未定 | TBD | 不得占用主控正在使用的目录；现有库用 `out/` | 主控指定；本文档绝不写入 `out/` 或主控活跃目录 |
| 失败重试策略 | 未定 | TBD | 现有无 | 建议单帧失败重试 ≤3 并记录缺帧清单；影响缺帧验收 |

### 1.4 字体

| 字段 | 当前值 | 状态 | 证据来源 | 待确认人/影响 |
| --- | --- | --- | --- | --- |
| 字体名称 | Saira | CONFIRMED | 主控 + Saira-OFL-LICENSE.txt | — |
| 字体文件路径 | 现有 `render/assets/fonts/saira-latin-standard-normal.woff2` 等 | CONFIRMED（文件存在） | 库内文件 | NOCTURNE 实际加载哪个文件待主控指定 |
| 是否为变量字体 | Saira 家族含变量轴，但入库文件是静态子集 | INFERRED | OFL 许可证头提及 `Saira-Italic[wdth,wght].ttf`；但入库 woff2 文件名是 `standard-normal`（静态） | 主控确认用变量字体还是静态子集；决定字重/宽度轴能否连续变化 |
| 使用的字重/宽度/斜体轴 | 未定 | TBD | 主控未指定 | 主控定；影响文字视觉与可读性验收 |
| 字体授权与来源 | SIL OFL-1.1，Omnibus-Type/Saira | CONFIRMED | Saira-OFL-LICENSE.txt | 交付时随附许可（已入库） |
| 字体未加载时是否允许 fallback | 未定（建议不允许） | TBD | 现有 html 未声明 `@font-face`，会回落系统字——已知风险 | 必须冻结为「不允许」，否则字形不可控 |
| 如何验证字体实际生效 | 未定 | TBD | 现有无校验 | 建议渲染前 `document.fonts.check('… Saira')` 阻塞 + 渲染后关键帧字形度量/哈希对比；主控确认方法 |

### 1.5 编码与视频

| 字段 | 当前值 | 状态 | 证据来源 | 待确认人/影响 |
| --- | --- | --- | --- | --- |
| ffmpeg 版本 | 未定（本环境 PATH 未找到） | TBD | `where.exe ffmpeg/ffprobe` 无结果 | 主控提供 ffmpeg 路径与版本；Windows 下建议用绝对路径调用，不写 Machine 级 PATH（见注） |
| 视频编码器 | 未定 | TBD | 无 | 建议 libx264；最终以远端屏解码器支持为准 |
| 像素格式 | 未定（建议 yuv420p） | TBD | 无 | yuv420p 兼容性最好；主控确认目标硬件是否接受 |
| CRF 或码率 | 未定 | TBD | 无 | 影响画质与文件大小；需结合远端屏码率上限 |
| 色彩标签 | 未定（建议 bt.709 / sRGB） | TBD | 无 | 须与逐帧源色彩空间一致，避免偏色 |
| 是否保留无损中间文件 | 未定（建议保留 PNG 帧序列） | TBD | 无 | 保留可复现、可重编码；影响存储预算 |
| 是否需要音频 | 未定（主控未提；默认无） | TBD | 无；前序 LUMINA 片无声 | 主控确认；无音频则跳过音频验收全部项 |
| 音频编码/采样率/声道 | 未定 | TBD | 仅当有音频时生效 | — |
| 目标响度 | 未定 | TBD | 仅当有音频时生效 | — |
| 快速启动/流媒体兼容 | 未定（建议 +faststart） | TBD | 无 | 远端屏若本地播放可不必；若流媒体分发则需要 |
| 远端屏播放兼容性 | 未定 | TBD | 目标播放环境/解码器/容器限制未知 | 这是编码选择的关键输入，须主控提供目标硬件能力 |

> ffmpeg 路径注：本环境 `where.exe ffmpeg` 无结果。Windows 下应先定位 `ffmpeg.exe` 实际位置（解压目录可能二级嵌套），用绝对路径在脚本内调用；不要写 Machine 级 PATH（无管理员权限会抛 SecurityException），外部依赖抽象为可配置绝对路径变量（NODE_EXE / FFMPEG_EXE）。

### 1.6 交付物

| 字段 | 当前值 | 状态 | 证据来源 | 待确认人/影响 |
| --- | --- | --- | --- | --- |
| 最终视频文件名 | 未定（建议 nocturne-final.mp4） | TBD | 无 | 主控定 |
| 最终视频路径 | 未定 | TBD | 无 | 主控定，不与渲染输出目录冲突 |
| 关键帧或封面 | 未定（建议 nocturne-poster.png） | TBD | 无 | 主控选定封面帧 |
| 抽帧联系表 | 未定（建议 nocturne-contact-sheet.png） | TBD | 无 | 见第 3 节抽帧计划 |
| 原始逐帧文件是否保留 | 未定（建议保留） | TBD | 无 | 影响复现性与存储 |
| 渲染日志 | 未定（建议 render.log） | TBD | 无 | 须含每帧成功/失败、耗时、缺帧清单 |
| ffmpeg 日志 | 未定（建议 encode.log） | TBD | 无 | 须含完整命令行、编码器输出、ffprobe 结果 |
| 字体文件或授权说明 | Saira OFL-1.1 许可已入库 | CONFIRMED | Saira-OFL-LICENSE.txt | 交付时复制到 docs/font-license |
| README | 未定（待写） | TBD | 无 | 本规格与验收表可作为其主体 |
| 重跑命令 | 未定 | TBD | 主控脚本不在库内 | 主控提供；须固定 Node/浏览器/ffmpeg 版本 |
| 依赖版本清单 | Node 26.15.0 / npm 11.21.3 / Edge 159 已确认；自动化库与 ffmpeg 未知 | 部分 CONFIRMED / 部分 TBD | 环境实测 | 补全浏览器自动化库（puppeteer/playwright）及版本、ffmpeg 版本 |
| 验收报告 | 未定（第 2 节验收表执行后填结果） | TBD | 本文档 | QA 执行后产出 |

## 2. 验收表

`结果` 列待 QA 执行后填 PASS/FAIL；当前为「待测」。所有检查方法均只读，不修改主控产物。

### 2.1 画幅

| 编号 | 验收项 | 通过条件 | 检查方法 | 证据文件 | 结果 |
| --- | --- | --- | --- | --- | --- |
| F-01 | 视频分辨率精确等于冻结值 | ffprobe 输出 `width=4032 height=284` | `ffprobe -v error -select_streams v:0 -show_entries stream=width,height` | ffprobe.json | 待测 |
| F-02 | 无缩放/裁切/留白/滚动条 | 帧尺寸 = 4032×284，四边无透明/黑边（设计黑场除外），无滚动条像素 | 抽首/中/末帧用脚本扫边（参照 scan.ps1 思路） | keyframes/*.png | 待测 |
| F-03 | 实际宽高比正确 | 4032/284 ≈ 14.197，无变形 | 由 F-01 派生 + 视觉复核圆形/直线不变形 | — | 待测 |

### 2.2 帧与时间

| 编号 | 验收项 | 通过条件 | 检查方法 | 证据文件 | 结果 |
| --- | --- | --- | --- | --- | --- |
| T-01 | 实际帧数 = 时长 × FPS | `nb_frames == duration×fps`（容差依冻结基准） | `ffprobe -count_frames` 或数 PNG 序列 | render.log / ffprobe.json | 待测 |
| T-02 | 无缺帧 | PNG 序列帧号连续无断号（0-based） | 比对文件名清单与 `f_00000..f_N-1` | keyframes/ | 待测 |
| T-03 | 无重复帧 | 相邻帧哈希不全等（稳态重复除外，需主控定义允许区） | 相邻帧 SHA256 比对 | render.log | 待测 |
| T-04 | 首帧符合设计 | 雨夜街道起幅，非黑、非闪 | 抽 f_00000 人工复核 + 最小亮度>0（除设计黑场） | keyframes/f_00000.png | 待测 |
| T-05 | 末帧符合设计 | 破晓落幅 | 抽 f_N-1 人工复核 | keyframes/f_last.png | 待测 |
| T-06 | 时间码连续 | 无时间戳回退/跳变 | `ffprobe -show_entries frame=best_effort_timestamp` | ffprobe.json | 待测 |
| T-07 | 转场无黑场 | 雨夜→破晓区间无全黑帧（熄火/设计黑场除外） | 逐帧最小亮度扫描，阈值按主控定 | render.log | 待测 |

### 2.3 字体与文字

| 编号 | 验收项 | 通过条件 | 检查方法 | 证据文件 | 结果 |
| --- | --- | --- | --- | --- | --- |
| TY-01 | Saira 真实加载 | 渲染前 `document.fonts.check` 通过；渲染日志无字体错误 | 渲染日志 grep + 页面自检输出 | render.log | 待测 |
| TY-02 | 无 fallback 字体 | 字形度量与 Saira 基准一致，无系统字特征 | 关键帧字形哈希/度量对比基准 | keyframes/ | 待测 |
| TY-03 | 文字无溢出/裁切/贴边 | 文字 ink 包围盒在安全边内，不碰画布边 | 抽帧后 ink 边界扫描（参照 scan.ps1 BoxOf） | keyframes/ | 待测 |
| TY-04 | 文字满足远端屏可读性 | 对比度 ≥ 主控冻结阈值（库内既有 ≥10:1 口径） | 文字区域背景逐像素对比度扫描 | keyframes/ | 待测 |
| TY-05 | 无字体闪烁/延迟加载 | 文字出现帧前一帧无半成字形；首帧文字已就位 | 文字出现前后帧对比 | keyframes/ | 待测 |

### 2.4 画面

| 编号 | 验收项 | 通过条件 | 检查方法 | 证据文件 | 结果 |
| --- | --- | --- | --- | --- | --- |
| V-01 | 无黑帧 | 除设计黑场外，无帧全黑 | 逐帧平均亮度/最小亮度扫描 | render.log | 待测 |
| V-02 | 无异常闪烁 | 相邻帧亮度差分无突变（阈值按主控定） | 帧间亮度差分统计 | render.log | 待测 |
| V-03 | 无明显色带 | 渐变区域量化阶跃受控 | 渐变区直方图/相邻像素差分 | keyframes/ | 待测 |
| V-04 | 无元素跳变 | 转场前后元素位移连续，无瞬移 | 关键元素跨帧光流/包围盒追踪 | keyframes/ | 待测 |
| V-05 | 雨夜→破晓过渡连续 | 亮度/色相随时间单调平滑过渡，无反向跳变 | 全片亮度曲线 + 色相曲线 | render.log | 待测 |
| V-06 | 保持极简信息密度 | 同屏信息量符合主控定义，不堆满 | 人工复核 + ink 面积占比上限 | keyframes/ | 待测 |
| V-07 | 避免仪表盘风格 | 无刻度弧、无指针、无密集读数 | 人工复核 + 图形元素清单 | keyframes/ | 待测 |
| V-08 | 细线在 4032 宽下存活 | 1px 光带在缩放/合成后不消失 | 参照 verdict §30.1 缺陷，扫描细线行的 ink 连续性 | keyframes/ | 待测 |

### 2.5 编码

| 编号 | 验收项 | 通过条件 | 检查方法 | 证据文件 | 结果 |
| --- | --- | --- | --- | --- | --- |
| E-01 | 视频可正常解码 | ffprobe 无错，能在目标环境播放 | ffprobe + 目标播放器试播 | ffprobe.json | 待测 |
| E-02 | 像素格式符合冻结规格 | 与 1.5 节冻结值一致 | `ffprobe -show_entries stream=pix_fmt` | ffprobe.json | 待测 |
| E-03 | 色彩与逐帧源一致 | 视频抽帧与源 PNG 的色差 ΔE 在阈值内 | 抽帧与源 PNG 逐像素 ΔE | keyframes/ | 待测 |
| E-04 | 码率/文件大小合理 | 在主控预算内 | ffprobe bit_rate + 文件大小 | ffprobe.json | 待测 |
| E-05 | 远端屏目标环境可播放 | 在目标硬件/播放器上正常起播、无解码错误 | 目标环境实测 | 测试回执 | 待测 |

### 2.6 音频（仅当项目含音频时执行；当前默认无，全部 N/A 待主控确认）

| 编号 | 验收项 | 通过条件 | 检查方法 | 证据文件 | 结果 |
| --- | --- | --- | --- | --- | --- |
| A-01 | 音画同步 | 音频与画面偏差 ≤ 主控阈值 | ffprobe 时长比对 + 人工 | — | N/A 待测 |
| A-02 | 响度达标 | 符合目标响度（LUFS） | ffmpeg loudnorm 测量 | — | N/A 待测 |
| A-03 | 无削波 | true peak ≤ -1 dBTP | ffmpeg 测量 | — | N/A 待测 |
| A-04 | 首尾淡入淡出 | 符合主控曲线 | 波形首尾检查 | — | N/A 待测 |
| A-05 | 雨声→破晓过渡连续 | 声景过渡无突变 | 人工 + 波形 | — | N/A 待测 |
| A-06 | 无爆音/循环断点 | 循环点无缝 | 循环播放试听 | — | N/A 待测 |

## 3. 抽帧计划

`FPS` 与 `总时长` 未冻结，故帧号以占总帧数 N 的百分比表达，时间码以占总时长 D 的百分比表达；冻结后由 `帧号 = round(pct × (N-1))`、`时间码 = pct × D` 算出精确值。`实际证据文件` 列待抽帧后回填。

| 检查点 | 时间码 | 帧号 | 检查目的 | 预期画面 | 实际证据文件 |
| --- | --- | --- | --- | --- | --- |
| 首帧 | 0% | f_00000 | 起幅是否为雨夜街道；首帧不黑、文字已就位、无 fallback | 雨夜街道起幅 | 待测 |
| 10% | 10% D | round(0.10·(N-1)) | 早期氛围与漂浮信息是否建立；无信息过载 | 雨夜氛围 + 少量信息浮现 | 待测 |
| 25% | 25% D | round(0.25·(N-1)) | 雨夜中段；细线存活、无闪烁 | 雨夜稳态 | 待测 |
| 50% | 50% D | round(0.50·(N-1)) | 过渡中点；夜→晓亮度/色相随时间平滑，无反向跳变 | 夜→晓过渡中段 | 待测 |
| 75% | 75% D | round(0.75·(N-1)) | 破晓前段；信息密度仍极简 | 破晓前段 | 待测 |
| 90% | 90% D | round(0.90·(N-1)) | 收尾信息是否收束；无残留仪表盘元素 | 破晓后段 | 待测 |
| 末帧 | 100% | f_N-1 | 落幅为破晓；若循环，末帧→首帧衔接无缝 | 破晓落幅 | 待测 |
| 所有转场前后 | TBD（由主控时间轴定） | TBD | 转场无黑场、无元素瞬移、运动属性受控 | 转场两端帧 | 待测 |
| 文字出现前后 | TBD（自动检测文字 ink 首次出现帧） | TBD | 无字体闪烁/延迟加载；文字不溢出贴边 | 文字出现前 1 帧 + 出现帧 | 待测 |
| 亮度变化最大处 | TBD（自动检测帧间亮度差分峰值帧） | TBD | 验证最大亮度变化处无突变、无闪烁 | 差分峰值前后各 1 帧 | 待测 |

检测方法（仅供执行阶段，不在本轮运行）：文字出现帧由 ink 面积首次超阈值定位；亮度峰值由相邻帧平均亮度差分定位。两者都依赖 PNG 序列存在后才能算。

## 4. 交付目录建议

不创建、不移动任何文件，仅给出建议结构，待主控确认输出根目录后落地。避免与主控正在使用的渲染输出目录重叠。

```text
deliverables/
  nocturne-final.mp4
  nocturne-poster.png
  nocturne-contact-sheet.png
  QA/
    acceptance-report.md        ← 第 2 节验收表执行后的 PASS/FAIL 回填版
    keyframes/                  ← 第 3 节抽帧产物（首/10/25/50/75/90/末 + 转场/文字/亮度峰）
    ffprobe.json                ← 最终视频元数据
    render.log                  ← 逐帧渲染日志（含缺帧/重试）
    encode.log                  ← ffmpeg 完整命令行与输出
  docs/
    README.md                   ← 交付说明 + 重跑命令
    spec.md                     ← 第 1 节规格冻结表
    reproducibility.md          ← 依赖版本 + 重跑步骤 + 帧数对账
    font-license.md             ← Saira SIL OFL-1.1（已入库，复制过来）
  source-manifest/
    tool-versions.txt           ← Node 26.15.0 / npm / 浏览器 / ffmpeg 版本
    (package-lock.json)         ← 若使用 puppeteer/playwright，需有锁文件；当前库无 package.json
```

## 5. 冻结前需主控拍板的 TBD 清单（按阻塞度排序）

1. FPS 与总时长（决定总帧数，是整条时间轴的根）。
2. 逐帧驱动脚本、页面入口、输出目录（不在本库，是渲染与复现的真源）。
3. ffmpeg 路径与版本（PATH 未找到，编码验收无法开始；Windows 下用绝对路径）。
4. 浏览器及版本、deviceScaleFactor=1、截图格式=PNG（字形与尺寸一致性）。
5. Saira 用变量字体还是已入库的静态子集；是否允许 fallback（字形可控性）。
6. 是否循环、是否需要音频、远端屏目标播放环境（编码与音频验收的开关）。
7. 起幅/落幅的具体画面、转场点、文字条目（创意验收的通过条件）。

## 6. 本轮操作声明

- 已落库：本条目 `content/entries/remote-screen/nocturne-spec.md`，并运行 `node scripts/build.mjs` 重建 `data/` 与 `llms.txt` 索引。
- 未做：未修改源码/配置/字体/依赖；未启动渲染；未写入 `out/`、`render/` 或任何主控活跃输出目录；未创建交付目录树（第 4 节仅为建议）。
- 本条目 `status: draft`，待主控回填 TBD 并完成首版渲染验收后升 `ready`。
