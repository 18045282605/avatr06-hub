# 批次单 · 20261219 · 2026-12-19 交接文档与渲染理念入库（render/b-20261219-handoff-ingest）

- 批次单日：2026-12-19
- 输入：两份 2026-12-19 交接文档（用户上传）
  - `阿维塔06车机HMI_交接文档_20261219.md`（389 行 / 40,156 B，sha256 `9f9bbed52f7355194393253a2f11546749a96cdc6d004d9eafe1cd398725f38c`）
  - `阿维塔06渲染层_设计理念与总结.md`（241 行 / 21,170 B，sha256 `37a0dc3d21621a5da03a378555eafe214a602b09610867bd9a2fe23c60fdc8a5`）
- 基线：hub `next@86f5f44`（78 条 / 92 附件 / 281 标签）；分支 `render/b-20261219-handoff-ingest`（PR 目标 `next`，不合 `main`）
- 约束：不碰 surge；不覆盖既有 entries 与冻结值；旧 1920×1080 坐标与旧红绿灯坐标不写入现役规格；冲突只列「待裁」。
- 说明：`PR #26`（`render/b-20261219-3d-mining`，3D 车模拆解）仍在跑且未合入，本分支从 `origin/next@86f5f44` 独立切出，不与 #26 叠加。

## 1. 新增/更新文件

| 路径 | 动作 | 规模 / 校验 |
|---|---|---|
| `content/files/hmi/20261219/阿维塔06车机HMI_交接文档_20261219.md` | 新增（原文，保留原文件名） | 389 行 / 40,156 B / sha256 `9f9bbed5…f38c` |
| `content/files/hmi/20261219/阿维塔06渲染层_设计理念与总结.md` | 新增（原文，保留原文件名） | 241 行 / 21,170 B / sha256 `37a0dc3d…c8a5` |
| `content/entries/hmi/hmi-handoff-20261219.md` | 新增 entry（`type: reference`，`ready`） | 137 行 / 13,970 B / sha256 `4a88c965…a3b2b`（纯 Markdown，≤200 行） |
| `content/entries/hmi/hmi-render-philosophy-20261219.md` | 新增 entry（`type: reference`，`ready`） | 120 行 / 15,248 B / sha256 `56f7c143…190f`（纯 Markdown，≤200 行） |
| `docs/changes/20261219-handoff-ingest.md` | 新增文档 | 本批次单 |
| `scripts/build.mjs` | 最小修复（2 处） | `git log` 加 `-c core.quotePath=false`，`localeCompare` 固定 `"en"`：让中文原文件名能命中提交时间且跨 LANG 排序一致（详见 §5） |
| `data/{entries.json,entries.jsonl,files.json,index.json,manifest.json}`、`llms.txt` | 重建生成物 | 仅由 `node scripts/build.mjs` 生成；80 条 / 94 附件 / 285 标签 |

未修改任何既有 entries；未改 `content/files/hmi/20261213/**`；未改 scripts、冻结值与 surge。

## 2. 去重结果

- 新增前检索 hub `next` 全部条目：无 `hmi-handoff-20261219`、无 `hmi-render-philosophy-20261219`，无同内容条目；`hmi-handoff-20261213` 是 12-13 的百度整窗 / skybar 交接包，主题不同，保留不动。
- 新增附件目录 `content/files/hmi/20261219/` 原不存在；两份原文按上传名原样存放（无空格、无转码），与 20261213 附件无重名、无哈希重复。
- 已存在条目覆盖的同一事实只做引用、不重复抄写：SR 300ms `#acb5de`（`hmi-sr-handoff`）、原厂 12 段转场（`hmi-oem-transition`）、首页 P/D 实测（`hmi-three-state`）、米家卡高 178.8dp（`hmi-mijia-panel`）、音乐页 1000ms 与 1020–1240ms punch（`music-page-1000ms`）、sr_world 85,364 B / mean 16.8ms（`hmi-sr-world-closeout`）、字体 Minikin 判死与 `createFromAsset` 未试（`hmi-font-pipeline`）、HDB 直装与包身份只认 SHA（`hmi-build-verify` / `hmi-version-matrix`）、相机 PRESETS/flyTo 与 S0 机位（`hmi-camera-system`）。
- 新条目 `files:` 各自只引用对应原文；构建后 `data/files.json` 的 `referenced_by` 均为各 1 条，无悬空引用。

## 3. 缺口矩阵（对照 hub next 条目与附件）

状态口径：**已有·正文** = 现役 entry 正文已写；**已有·仅附件** = 只在 `content/files/**` 全文里，entry 正文未提炼；**缺·本次补** = hub 缺失或仅在附件，本次新 entry 已提炼；**冲突·待裁** = 与现役条目/团队基线不一致，只记录不覆盖。

### 3.1 设计铁律（交接文档 §3）

| 项 | hub next 状态 | 证据/落点 | 本次处置 |
|---|---|---|---|
| 光有方向 / 换内容不换骨架 / 面积决定时间 / 慢到看不出 / 减法 | 已有·仅附件（DESIGN.md 有总纲；`design-aesthetic-criteria` 覆盖动效纪律与减法倾向） | `DESIGN.md` L272/278/290+；`design-aesthetic-criteria` §1.1/1.3/1.6 | 新增 handoff entry §3 提炼五条 |
| 12 条铁律整体 | 已有·仅附件（DESIGN.md L290–298 已含 12 条；`hmi-design-md` 只是索引） | `hmi-design-md` 正文未列铁律 | 新增 handoff entry §4 全量列出 |
| 主角 ≤55% / 留白 ≥45% | 缺·本次补（条目正文无数字；DESIGN.md 有） | `DESIGN.md` L290 | 写入 handoff entry §4；不改旧条目 |
| 强调色 <5% 同屏一个、禁绿 | 已有·正文（`design-aesthetic-criteria` §1.3 有 <5% 与禁绿；`design-tokens` 仍旧冲突） | 见 §4 冲突 7 | handoff entry 明示；冲突列待裁 |
| 白色分级 / 白化令牌 | 缺·本次补（仅 DESIGN.md L393–395/L1246；无条目正文） | `DESIGN.md` | 写入 handoff entry §4/§5 |
| 四档字号 44/28/20/14dp、字重 300/400/500 | 缺·本次补（条目 `type-scale` 是另一套且冲突；DESIGN.md L294 有） | 见 §4 冲突 7 | 写入 handoff entry §4/§5；`type-scale` 待裁 |
| 1px 白 12% 内高光 | 已有·正文（`design-aesthetic-criteria` §1.4） | — | 不重复展开，handoff entry 保留一句 |
| 基准 200ms / 镜头 420–900ms | 已有·正文（`design-aesthetic-criteria` §1.6；镜头时长与 DESIGN 420–900 一致） | — | handoff entry 保留 |
| 机位只有一张表 | 部分已有·正文（`hmi-camera-system` 写 PRESETS 唯一来源；无「页面不许自带默认值」原句） | `hmi-camera-system`；DESIGN.md L297 | handoff entry 收录原句 |
| 地面四层齐（反射+阴影+距离衰减+三倍频噪声） | 缺·本次补（仅 DESIGN.md L298/L1263 与渲染附件；无条目正文） | `DESIGN.md` | 写入 handoff entry §4；渲染细节入 render entry |
| 做完先量像素 | 已有·正文（`hmi-three-state`、`gen-ai-ops`、`fs-trae-workbench` 均要求实测；条目未用原句） | — | handoff entry 收录 |
| L\* 按实测值验收（1.7 系统偏差） | 缺·本次补（仅 DESIGN.md / 交接文档；无条目正文） | `DESIGN.md` L57–63 也强调先出帧再定数 | 写入 handoff entry §4 |
| 只有 UI 线打 gradle/改 versionCode；合体比 SHA | 部分已有·正文（`hmi-build-verify` 有包身份只认 SHA、versionCode 不作身份；`gen-engineering-manual` 真源唯一；无「只 UI 线打 gradle」原句） | `hmi-build-verify`、`hmi-version-matrix` | handoff entry §4 收录；不改旧条目 |
| 五档背景染色/半径 0.80:0.63/白化组件/胶囊/卡片/图标 | 部分已有·仅附件（DESIGN.md L1108+；`design-aesthetic-criteria` 有色彩纪律与圆角四档；条目无完整表） | `DESIGN.md` | 写入 handoff entry §5；旧 hex 已由 DESIGN 自己作废，不改旧条目 |
| 玻璃三档 / 边框光 / 动效曲线 | 缺·本次补（仅 DESIGN.md L442+；`design-aesthetic-criteria` 只有动效纪律） | `DESIGN.md` | 写入 handoff entry §5 |

### 3.2 工程通则（交接文档 §3.4 / 手册）

| 项 | hub next 状态 | 证据/落点 | 本次处置 |
|---|---|---|---|
| 三条硬边界（真源唯一 / 哈希身份 / 不挂等真车） | 已有·正文（`gen-engineering-manual`） | 附件 `chief-engineer-manual.md` 全文 390 行 | 不重复搬运 |
| P1–P4（共享状态单一所有者 / 传标量不传坐标 / 刷新率是数据属性 / 变化藏在运动里） | 已有·正文（`gen-engineering-manual` 摘前四条；`chief-engineer-manual.md` 有全文） | — | handoff entry §6 汇总 P1–P12 表，保留前四条 |
| P5–P12（两条管线 / 降级三级 / 1px 边界 / 减法 / 性能退路 / 真值+噪声底 / 交付四件 / 不做也是裁决） | 已有·仅附件（`chief-engineer-manual.md` L101–195；`gen-engineering-manual` 正文只到 P4） | `gen-engineering-manual` 自述「只摘最常被违反的四条」 | **本次补**：handoff entry §6 提炼 P5–P12 |
| 裁决五问 | 缺·本次补（仅 `chief-engineer-manual.md` L209+；条目正文无） | — | 写入 handoff entry §7 |
| 禁令清单（视觉/交互/工程/音效页） | 缺·本次补（仅 `chief-engineer-manual.md` 与交接文档；无条目正文） | — | handoff entry §7 分类摘要 |
| 2474×1184 ≈ 929×445dp / 安全区 y48–369dp（321dp）/ 3D 区 x1420–2540 y0–1000 / 触控 88px | 缺·本次补（hub 全部 entries 正文均无 2474/321dp/1420/2540；仅 `chief-engineer-manual.md` L27/L257–259 有） | 附件 `chief-engineer-manual.md`；`hmi-build-verify` 只有 2560×1440/426 与副屏 | 写入 handoff entry §1；与现役基线一致，无冲突 |
| P1–P12 落点（内饰 layer 1、projectSeat 口径、四档刷新、35–45% 藏换层等） | 部分已有·仅附件（`verdict-rendering.md`、`chief-engineer-manual.md` 有细节；条目分散） | — | handoff entry §6 一句话落点 |

### 3.3 渲染基线（渲染文档）

| 项 | hub next 状态 | 证据/落点 | 本次处置 |
|---|---|---|---|
| 资产数量/资源引用/lightmap 判死 | 已有·正文（`hmi-car3d-assets`） | — | 不重复搬运；render entry 只引用 |
| 相机 fov21 / near0.05 / far200 / PRESETS / S0 机位 | 已有·正文（`hmi-camera-system`） | — | 不重复；仅列渲染文档的 R_COLD/R_MAIN/R_SET 与 V_FRONT/V_SIDE |
| 十条渲染理念（光比 3.4:1、调参顺序、渐变球幕、方向感 1.6:1、车漆清漆、预烘阴影、天地同源、反光漆面、减法+开关、两数证据） | 缺·本次补（条目正文无；附件 `verdict-rendering.md` 有零散记录，如 L1847 调参顺序与 3.4:1；`car_full.html` 有实现） | `verdict-rendering.md` L1847、`DESIGN.md` 零散；无统一 entry | **本次补**：render entry §1 |
| 五盏灯参数（key 1.18 / rim 0.52→0.26 浅·0.55 深 / hemi 0.20 / fill 0.55 / side 0.60）与 studioEnv 色值 / PMREM σ0.02 | 缺·本次补（hub entries 无 studioEnv/5 灯表；`verdict-rendering.md` 有 key:rim≈3.4:1 但无五灯当前值；PR #26 `hmi-car3d-knowledge` 未合入且基于 20261213 快照） | `car_full.html` 源码；交接包 20261213；`verdict-rendering.md` | 写入 render entry §3；**5 灯 vs 单灯冲突入待裁** |
| 车漆链路：主漆 Standard 基线、6 色表、rim 联动、黑顶不换、clone/onBeforeCompile、clearcoat 不为 0 | 部分已有·正文（`hmi-car3d-assets` 只写「见渲染线裁决存档」；无 6 色完整表；PR #26 未合） | `verdict-rendering.md` 多处；`car_full.html` | 写入 render entry §1/§3；与 PR #26 口径一致，待合入 |
| 预烘软阴影参数（9.4×5.6、y0.006、opacity0.75、repeat2.3、renderOrder−2） | 缺·本次补（`hmi-car3d-assets` 仅提贴图存在） | `car_full.html`；`verdict-rendering.md` | 写入 render entry §1/§3 |
| `?bg=2` 天地同源 bgSky 常量 / 地面 uColor/uFog/湿感组 / 平面反射 RT 2048×1152 | 缺·本次补（条目无 2048×1152 / bgSky；20261213 快照知识卡（PR #26）记录的是另一套 v6 背景） | `car_full.html`；渲染文档 | 写入 render entry §1/§3；与 PR #26 快照差异入待裁 |
| DPR 2.15→1.85（−0.30 / +0.2）、四件降级开关 `?i/?sh/?refl/?fog` | 缺·本次补（条目正文无；`hmi-performance` 是启动耗时与帧率采样） | `car_full.html`；`verdict-engineering.md` 有开关历史 | 写入 render entry §1/§3 |
| 已接受/已否决清单、操作纪律、噪声底 1.304、headless 出帧口径 | 缺·本次补（`verdict-rendering.md` 有零散；无条目正文汇总） | 渲染文档 §5–§7；`verdict-rendering.md` | 写入 render entry §5/§6 |
| 9610A 帧率未测、12-11 后未装机、光束是否回归、dirty 位未补 | 缺·本次补（`hmi-performance` 只覆盖启动/采样口径，不含这些未决项） | 渲染文档 §6 | 写入 render entry §6/§8 |

### 3.4 版本线与车机事实

| 项 | hub next 状态 | 证据/落点 | 本次处置 |
|---|---|---|---|
| 设备 R3258H241597 / Android12 / user12 / 无 root·无 car_service / HDB / 2560×1440·426 / 副屏 4032×284@320 | 已有·正文（`hmi-build-verify`、`hmi-version-matrix`、`hmi-handoff-20261213`） | — | 不重复展开，handoff entry §1 汇总 |
| UI 画布 2474×1184 = 929×445dp、安全区 321dp、3D 区 1420–2540 / y0–1000、触控 88px、9610A 200k DMIPS / GPU 1.1–1.5 TFLOPS 推算 | 缺·本次补（entries 正文全无；仅 `chief-engineer-manual.md` 有） | 见 §3.2 | 写入 handoff entry §1；与团队 12-20 基线数值一致 |
| vc361→vc367 谱系、vc364 禁装、vc367 修 `externalReady`、vc367 当前在车 40,433,430 B / `33e92b4e` | 已有·正文（`hmi-version-matrix`、`hmi-build-verify`） | — | handoff entry §8 复述并标注冲突 |
| **我方 vc172 / 2.31.72 版本线** | 缺·本次补（hub 只有 vc361→vc367，无 vc172；团队 12-20 基线在跑 vc172，surge next + PR #10/#11） | 团队基线 / surge PR #10/#11；与 hub vc367「当前在车」冲突 | 仅写入待裁，不覆盖 `hmi-version-matrix` |
| 四条待取证（ADS SR 包名/Activity、CarModelActivity 副屏层级、remotescreen disable-user、skybar 巡航真实数据） | 已有·正文（`hmi-handoff-20261213` 与 `hmi-sr-handoff` 已有同四条） | — | handoff entry §7 复述，指向原条目 |

## 4. 冲突清单（只列待裁，不覆盖旧规格）

| # | 冲突项 | 各方口径 | 处置 |
|---|---|---|---|
| 1 | **五灯 vs 单主光** | 渲染文档 §3.2/§4 + 20261213 快照 + surge next `car_full.html`（`fill` 默认 0.55、`side` 默认 0.60，key 1.18/rim 0.52→浅 0.26·深 0.55/hemi 0.20，key:rim≈3.4:1）；团队 12-20 基线记录 surge PR #11「主屏调试面板+单主光+自由镜头」刚撤掉四盏只留 key（「只留一盏高级灯」）。用户曾明确接受 `fill 0.55` / `side 0.60`（渲染文档 §5） | 待创始人裁决；render entry 只忠实记录文档五灯口径，并标出 PR #11 单灯；不碰 surge PR #11，不覆盖任何条目 |
| 2 | **VO clamp** | `hmi-camera-system`：`VO` clamp `[0, 0.35]`；20261213 快照 v8.4 源码（PR #26 知识卡）：`[−0.35, 0.35]`（S1 终点需要负值）；交接文档只给 S0 `VO 0 / VOV 0.084`（两口径一致） | 待裁；本次两份新 entry 不复述冲突值，只在 handoff entry §8 指向；不改 `hmi-camera-system` |
| 3 | **落位 punch** | `hmi-camera-system`：落位后 220ms punch 只乘 d、峰值 1.012（但所附代码片段改的是 FOV，自相矛盾）；交接文档 §2 写「三态实测过线…落位 220ms punch 回弹」；20261213 快照与 surge next `car_full.html`：`stepFly` 落位写死 `mPunch=0; punchK=1`（明确不回弹），220ms/+1.2% 仅音乐页 1020–1240ms 保留（`music-page-1000ms` 也如此写） | 待裁；handoff entry §8 标注；不改旧条目，不按交接文档把落位 punch 写成事实 |
| 4 | **vc367 vs 我方 vc172 版本线** | `hmi-version-matrix` / `hmi-build-verify` / 交接文档：vc367 / 2.31.78 为「当前在车」（40,433,430 B，SHA256 `33e92b4e`）；团队 12-20 基线：我方在跑 vc172 / 2.31.72（surge next@5fe9845 + PR #10/#11）；且 vc361 内部号同为 2.31.72 | 待裁；身份只认 SHA，versionName 不能认身份；不覆盖 `hmi-version-matrix`，只在新 entry §8 标「文档口径」与冲突 |
| 5 | **真源版本分叉（405,882 / 443,977 / 407,242 B）** | 渲染文档依据 `car_full.html` 405,882 B（mtime 12-17 21:26，并发线从 451,438 B 改写）；`content/files/hmi/20261213/car_full.html` 为 451,438 B（CRLF）/ 443,977 B（LF）；surge next `car_full.html` 为 407,242 B（6,957 行）；405,882 + 1,360 B = 407,242 B（与 28 行 lean-linkage 补丁吻合，逐字节归属未验）。渲染文档描述 `?bg=2` bgSky + 五灯；20261213 快照（PR #26 知识卡）为 v6 整球背景 + 微雾 | 待裁：主屏/远端合并时逐块对账；本次 render entry 记录渲染文档口径并标差异，不覆盖 PR #26 知识卡 |
| 6 | **clearcoat 事实** | 渲染文档同时写「主漆 `M_E16_CheQi` 回读是 MeshStandardMaterial」与「clearcoat 绝不能为 0、cc 1.0」；Standard 无 clearcoat BRDF，仅黑顶 Physical 生效（与 PR #26 知识卡一致） | 保留标量现状；是否把主漆换 `MeshPhysicalMaterial` 待裁；render entry §7 已注明 |
| 7 | **旧通用条目与设计铁律冲突** | `design-tokens`：`brand/primary #C9A86A`（金）、`semantic/success #6FD6C9`（绿）、强调色单屏≤2；`type-scale`：56/32/24/20/16/14px、字重 600/700；交接文档铁律：禁绿禁金（告警除外）、强调色<5% 同屏一个、字号仅 44/28/20/14dp、字重仅 300/400/500 | `design-aesthetic-criteria` 已标「type-scale 待订正」，但旧条目仍现役；本次不改，列待裁，handoff entry 以交接文档铁律为准并注明旧条目待订正 |
| 8 | **五档背景色值** | 交接文档给 park `#0E1319/#080C11/#05070A` r0.80、eco `#0B2019`、comfort `#0C1C33`、sport `#4A0A08` r0.63 f1.6 v0.50、custom `#2A1A4D`；`DESIGN.md` L63 自己声明「同时作废 §8 五档表里的全部 hex，五档只提供色相，明度由骨架算」；20261213 快照 `STAGE_COL` 数值未逐项对账（未验） | 只记录交接文档口径，不写回 DESIGN/旧条目；数值是否一致列入未验/待裁 |
| 9 | **旧坐标与红绿灯** | 交接文档明确 1920×1080 是污染源（未给旧坐标）；旧红绿灯 D-32 坐标已作废 | 新 entry 只陈述「1920×1080 基准已作废」不写任何旧坐标；红绿灯维持现役可见 SR 右上角（环心 781 / 右缘 802），本次两份新 entry 不写旧 1012/1042 数值 |

## 5. 构建与生成物校验

- `node scripts/build.mjs`：**成功**；基线 78 条 / 92 附件 / 281 标签 → **80 条 / 94 附件 / 285 标签**；重建 `data/{entries.json,entries.jsonl,files.json,index.json,manifest.json}` 与 `llms.txt`。
- `data/files.json`：新增两条 20261219 附件记录，`size_bytes` / `sha256` 与源文件一致，`referenced_by` 分别为 `hmi-handoff-20261219`、`hmi-render-philosophy-20261219`；url 保留原文件名。
- 条目约束：两篇分别 137 / 120 行（≤200），正文纯 Markdown（无 HTML 标签），frontmatter 字段完整，`id` 唯一，标签均在现有词表。
- `node scripts/check-redlines.mjs`（在 build 完成后单独运行）：**11 PASS / 0 FAIL**。
- **首次 CI 失败与修复（run 50508927235）**：本 PR 首次推送后 `build & verify artifacts are committed` 失败，差异仅在 `data/files.json` 的两条中文附件：
  1. `git log --name-only` 默认把中文路径引号化（`"content/files/.../\351\230..."`），`collectGitCommitTimes` 查不到 → `modified` 退化成文件 mtime（本地 16:03:57 vs CI 检出 16:07:16）；
  2. `localeCompare` 随 `LANG` 变化（zh_CN 拼音把「车机」排前，CI en-US 把「渲染层」排前）。
  修复：`scripts/build.mjs` 的 git 调用加 `-c core.quotePath=false`，排序固定 `localeCompare(..., "en")`（已核对与基线 92 个 ASCII 附件排序完全一致）；重建后两条中文附件 `modified` 均为提交时间 `2026-12-19T16:06:31.000Z`，`LC_ALL=C` 与 `zh_CN.UTF-8` 两次构建的 `data/*.json` + `llms.txt` 哈希完全一致。
- CI 生成物一致性模拟：以 `SOURCE_DATE_EPOCH=$(git log -1 --format=%ct)` 重建，`git diff -I'"generated_at"' -I'生成时间' --exit-code -- . ':(exclude)data/manifest.json'` 退出码 0（仅 `generated_at` 时间戳变化）。
- 冻结值与隔离：未改 4032×284 / 60fps / SURGE / NOCTURNE / 让位窗；未改既有 entries；未碰 surge 与 PR #26 分支。

## 6. 未验项

- 两份文档为对方线 2026-12-19 记录，本轮未做真车/WebView/截图复核；其中的版本号、字节、SHA、四条待取证、vc367 实车行为均沿用原文，未独立复测。
- 渲染文档依据的 405,882 B `car_full.html` 不在本 hub 附件中，无法逐字节验证其与 surge next 407,242 B 的归属；只做了关键常量（fill/side 0.55/0.60、车漆基线、RT 2048×1152、PR_RESTORE 2.15、studioEnv 色值）在 surge next 文件中的存在性核对。
- 五灯 vs 单主光、VO clamp、落位 punch、vc367 vs vc172、405,882 vs 443,977 vs 407,242、旧 `design-tokens`/`type-scale` 冲突均未裁决，留待创始人。
- 五档背景色值与 20261213 快照 `STAGE_COL` 未逐项对账；2474×1184 / 321dp / 3D 区数值来自 `chief-engineer-manual.md` 与交接文档两份同源材料，未做真机 `wm size` 复测。

## 7. 分支与 PR

- 分支：`render/b-20261219-handoff-ingest`，基于 hub `next@86f5f44`。
- PR：https://github.com/18045282605/avatr06-hub/pull/27（目标 `next`，不合 `main`）。
