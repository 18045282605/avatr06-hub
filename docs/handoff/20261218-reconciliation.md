# 交接包对账表 · 2026-12-18

- 对账对象：`avatr06-hub` / `avatr06-surge` 的 `docs/handoff-20261218`（hub `62a2ddc`、surge `9f76ba4`）中三份文件：`docs/handoff/20261218-to-team.md`、`20261218-notes-to-team.md`、`20261218-evidence-record.md`。
- 对账方法：两仓 `git fetch origin '+refs/heads/*:refs/remotes/origin/*' --prune --tags` 后，逐条用 `git show` / `git grep` 核对远端分支实际内容；不改 `main`、不改 `docs/handoff-20261218`。
- 判定口径：**采纳**＝仓库事实支持；**修正**＝仓库事实与交接包不符，以仓库为准；**待对方确认**＝仓库内无法证真/证伪，或需协调会话裁定。
- 结论见 §6。
- **对账期间远端更新（2026-12-18 20:11–20:14）**：`docs/handoff-20261218` 又前进 2 个提交（hub `62a2ddc`→`bb714bc`、surge `9f76ba4`→`4e288d8`，含 `f5d41e5 test: verify MCP connection` 与 hub 侧 `tmp-test.md` 杂物）。新提交把 12-18 精选证据入库 `docs/handoff/evidence-20261218/`（31 文件 / 1,667,709 B，带 `manifest.sha256`），`20261218-evidence-record.md` 升为 r4 版（以 A 级为主）。本表逐条仍按指定的 `@62a2ddc` 对账；受影响条目（#12/#13/#14、§3 问题 5、§6）已在原处加注「20:14 更新」。全量包 `r4-slim.tar.gz`（17MB / 279 项，sha256 `10aa709d…`）与 41MB 原始 logcat 仍未入库。

---

## 1. 逐条对账

### 1.1 基线、分支与 PR（`20261218-to-team.md` §1–§2）

| # | 交接包说法（章节 + 摘要） | 仓库实际（文件 / 行 / commit） | 判定 | 依据 |
|---|---|---|---|---|
| 1 | §1（L13–29）两仓 main 与各工作线 tip：hub `fbddf16`、`b17bdad`、`157f990`、`2cb0c2d`、`11e6a4d`、`66c4ea4`、`46e3ff8`；surge `da5edda`、`1def5cd`、`bab67d0`、`4459dec`、`65caf75`、`ef04d8d` | 全部与远端一致 | **采纳** | `git rev-parse origin/<br>` 逐条比对 |
| 2 | §1（L37–39）「本地未推」表：`trae/infolayer-live-blocks` hub 远端无、`feat/readonly-probe` hub 无、`feat/lean-ui` hub 无 | 三条均在 **surge** 远端：`trae/infolayer-live-blocks@b02bcc5`（`4178ca7` 是其祖先）、`feat/readonly-probe@5b899a2`、`feat/lean-ui@bab67d0`；hub 侧确实都没有 | **修正** | 把仓库名写错；「未推」不成立，`b02bcc5` 已在远端 |
| 3 | §1（L23）`feat/aplus-code-layer@46e3ff8` 已推 | 一致；但该分支自己的 `docs/changes/20261218-info-layer.md:4,17` 仍写「未 push」 | **采纳**（交接包）+ 已修正原文档 | 见 §4；修正提交 `d67a3d5` |
| 4 | §2.1（L51–52）PR#5 open / CI success；PR#1 open / draft / 0 check runs | 本地远端 head 与记录一致；PR 实时状态未通过 GitHub API 复核 | **待对方确认** | 本轮只读 git 引用，未核 PR API |
| 5 | §2.2（L56、L61）surge PR#1 不采用、建议关闭 | 与 `docs/plan/20261218-merge-order.md:54-55`（S6 合 `feat/linkage-sync`、S7 合 `feat/lean-linkage`）口径相反 | **待对方确认** | 两种处置互斥，需协调会话裁定 |
| 6 | §2.2（L57）hub PR#5 需先补 surge `linkSettings` 生产端 | `feat/lean-linkage` 已有 `linkSettings`：`single-apk/cluster/.../ClusterStateMapper.java:50`、`vehstate/VehState.java:103,303-304,613,1192`；但未见顶层 `switches` / `aligned` / `fields` 输出（与契约 §6 自标一致） | **修正** | 缺的是 `switches` 权威字段、分组 `fields`、`aligned`，不是 `linkSettings` 本身 |
| 7 | §2.2（L57）两仓契约文档待同步 | `chore/consolidation-v0` 两仓已有 v2.1 镜像，正文 `BODY-SHA256=2b32047e…30a9abc` 一致；`feat/lean-linkage` 分支本身无契约文档 | **修正** | 契约已在收口分支对齐，尚未合 main |
| 8 | §2.4（L68）`feat/aplus-code-layer` 无已知冲突 | `deliverables/d32-v16-ab/` 在 `feat/aplus-code-layer@46e3ff8` 存在；`merge-order.md:26` 记 H4 对 main/H1 冲突 0 | **采纳** | 分支实际目录 + 合并单 |

### 1.2 真源位置与实车证据（`to-team.md` §3–§4、`evidence-record.md`）

| # | 交接包说法 | 仓库实际 | 判定 | 依据 |
|---|---|---|---|---|
| 9 | §3（L76）D-32 规格真源 `fs-info-layer.md` 在 hub `main@fbddf16` | main 停在 v15，无 D-32；D-32 在 `spec/d32-sr-overlay@2cb0c2d`（§4.10 L937–1112、§7 第 52 条 L1486、§11.7 L1623 起），`chore/consolidation-v0` 基于该提交 | **修正** | 真源路径对，分支写错 |
| 10 | §3（L79）`render/surge/info/config.js` 在 main 也有 | main 存在同名文件 | **采纳** | `git show origin/main:render/surge/info/config.js` |
| 11 | §3（L87）`deliverables/d32-v16-ab` 仓库中不存在 | hub `feat/aplus-code-layer@46e3ff8` 存在该目录全套（渲染源、样张、metrics） | **修正** | 只在 main 不存在，不是仓库不存在 |
| 12 | §4（L128）12-18 实车四证/原始件仓库内 0 件 | 截至 `62a2ddc` 两仓确实 0 件原始件；**20:14 更新**：新提交 `bb714bc` 已入库 `docs/handoff/evidence-20261218/` 31 个精选文件（1,667,709 B + `manifest.sha256`），显示/叠层/启动/性能/安全/信号/权限升 A 级；全量 `r4-slim.tar.gz` 17MB 与 41MB logcat 仍未入库 | **修正**（截至 62a2ddc 采纳，现已被新提交更新） | 依据 `bb714bc` / `4e288d8`；见 §3 问题 5 |
| 13 | `evidence-record.md:22` SR 像素 bbox（L>40）= `[220,0,803,277]` | 该值仅描述 SR 内容像素范围，不是接缝位置；r4 版 1.4 仍保留同值 | **采纳**（数值）+ 注 | 交接包 notes 把 803 误当接缝（见 §2.3） |
| 14 | `evidence-record.md:58,61` 安全层仅 display0、只测夜间 | 截至 `62a2ddc` 仓库无原始帧；**20:14 更新**：r4 版 §五 已将 R 档倒车影像（display1 恒纯黑、无新层）、转向灯弹层、ADAS 实例重建升为 A 级；开门/胎压/语音/电话仍 C（未触发），日间整屏叠层+SR 同跑仍 `[未验]` | **修正**（原 C 级已升 A） | `docs/handoff/evidence-20261218/s3-safety/conclusion.md`、`s4-sr/conclusion.md` |

### 1.3 契约、权限、冻结值与未决事项（`to-team.md` §5–§8）

| # | 交接包说法 | 仓库实际 | 判定 | 依据 |
|---|---|---|---|---|
| 15 | §5（L142–143）hub 契约 88 行；surge 只在 `feat/linkage-sync@65caf75` 有中文名文件，`feat/lean-linkage` 无 | `consolidation-v0` 两仓已有 v2.1（hub 英文名 / surge 中文名，正文一致）；`feat/lean-linkage` 确实无 docs 契约 | **修正** | 见 `docs/changes/20261218-consolidation.md` §1.2；旧 88 行是 v2 |
| 16 | §5.3（L155）统一契约、两仓同文 | v2.1 已定「hub 为权威源、surge 为镜像」并写 `BODY-SHA256` 校验规则 | **采纳**（方向） | 文件名仍未统一（见 §3 问题 6） |
| 17 | §6（L173–175）AndroidManifest 查不到 HoleActivity / `SYSTEM_ALERT_WINDOW` | `feat/overlay-ui` 的 `overlay-proto/AndroidManifest.xml:3,5`：包 `com.avatar06.overlay`，已声明 `SYSTEM_ALERT_WINDOW`；组件是 `OverlayActivity` / `OverlayService`，无 HoleActivity | **修正** | 权限结论（需预置/白名单）仍属台账 C 级，原始证据未入库 |
| 18 | §7（L186 起）冻结值 4032×284 / 60fps / 34.20s·2052 帧 / 14.00s·840 帧 / 洞 `[0,0,1042,284]` | 与 `spec/d32-sr-overlay` §4.10.1、§7-52、§11.7 一致 | **采纳** | 规格原文 |
| 19 | §8.2（L210）`trae/infolayer-live-blocks` 远端无、待决定是否推 | surge 远端已有 `b02bcc5`（含 `4178ca7` 祖先） | **修正** | 问题已不存在，改为是否合入/采用 |
| 20 | §8.3（L211）原厂地图共存档：整屏覆盖还是内容从 x=1041 起 | `spec/d32-sr-overlay` §4.10.1 已写 D-26 地图槽在 D-32 下废止、强制 `MAP_LANE_MODE=off` | **待对方确认** | 与交接包未决项口径不一致，需确认是否仍要保留共存档 |
| 21 | §8.4–8.9（L212–217）A++ 与 A 选择、PR#5 时机、PR#1 去留、契约统一、lean-linkage 是否合 main、证据入库 | 均仍成立/未决；PR#1 与合并单冲突同 #5 | **部分采纳 / 待对方确认** | 见 §3 |
| 22 | §8.1 模式标判据、§8.3 共存档、日间色值等待裁 | 规格 §11.6 仍写 A 版「钉住不得重开」，与交接包 notes 的 B 版冲突 | **待对方确认** | 见 §2.1 |

### 1.4 构建、回滚与分工（`to-team.md` §9–§10）

| # | 交接包说法 | 仓库实际 | 判定 | 依据 |
|---|---|---|---|---|
| 23 | §9.1（L229–231）overlay 只有 `start-oncar.sh`，install/switch/restore 不存在 | `feat/overlay-ui@284f4c3` 四个脚本齐全：`overlay-proto/scripts/{install,start,switch,restore}-oncar.sh`，另有 `overlay-proto/docs/oncar-test-checklist.md` | **修正** | 交接包只查了 `feat/overlay-proto` |
| 24 | §9.2（L236）APK 不在仓库 | 仓库确无 `.apk`；`feat/overlay-ui` 的 `docs/changes/20261218-overlay-ui.md:6` 记录 `49541 B` / sha256 `410f9b7d…` | **采纳** | 二进制未入库；是否即实车验证包待确认 |
| 25 | §9.1（L232）`scripts/check-linkage.mjs` 35/35 PASS | 脚本在 `feat/linkage-sync@b17bdad`；契约 §6 记 35/35 | **采纳** | 文档记录，未在本轮复跑 |
| 26 | §10（L265 起）禁止双写文件与分工边界 | 与收口包规则一致；但 `chore/consolidation-v0` 另含 surge 契约镜像，需按 v2.1 同步规则管理 | **采纳** | 契约头部同步规则 |

### 1.5 注意事项与证据记录（`notes-to-team.md`、`evidence-record.md`）

| # | 交接包说法 | 仓库实际 | 判定 | 依据 |
|---|---|---|---|---|
| 27 | `notes:28-29,109`（裁 1）接缝在 x=803、渐隐带 x900–940 | `spec/d32-sr-overlay` §4.10.1（L949）接缝 x=1042 首列纯色 + 40px 过渡；§4.10.3（L985 起）发丝线 x1042 起 40px 淡入；§7-52（L1486）、§11.7（L1626）同 | **修正** | 见 §2.3；803 是 SR 内容 bbox 右缘 |
| 28 | `notes:39,115`（裁 7）背景采用 B 放开版，最差对比 6.73:1 / 8.89:1 | 仓库无对应文件；`spec/d32-sr-overlay` §11.6（L1613–1621）写 A 版 13.69:1 / 10.19:1「不得重开」；§4.10.2 / §11.7 日间 v7 写 15.68 / 11.23 | **待对方确认** | 见 §2.1；三套数值并存 |
| 29 | `notes:46,65,68,85` 60fps；`notes:66` 24/60 混合未验 | `spec/d32-sr-overlay` §4.10.6 为 24fps 口径 + 条件性 60fps 双口径；`feat/overlay-ui` 24fps；`feat/lean-linkage@1def5cd` 叠层切 60fps | **待对方确认** | 见 §2.2 |
| 30 | `notes:46` 称 overlay-ui「洞/实心/隐藏三态 + move-stack 回退已在实车验过」 | `feat/overlay-ui` 的 `docs/changes/20261218-overlay-ui.md` §3 明列「display 1 挂载、result=102、move-stack 回退、5.1s 瞬态」均未实车，仅模拟器 | **待对方确认** | 实车三态可能来自旧 `holetest` 包，不是 `com.avatar06.overlay` |
| 31 | `notes:9-19` 口径红线、冻结值、只读/PR 规则 | 与仓库结构及收口包一致 | **采纳** | `content/entries/**` 唯一真源等 |

---

## 2. 三组冲突单列

### 2.1 日间亮度三套数值

| 套 | 数值（主文字 / 次级） | 出处 | 仓库状态 |
|---|---|---|---|
| ① 交接包「B 放开版」 | **6.73:1 / 8.89:1**（带内最大差 8 / 5） | `notes-to-team.md:39`、裁 7 `notes:115`；来源写「本地图像模型渲染 + 视觉验收」 | 仓库内**无对应文件/实测**，仅交接包文本 |
| ② 团队台账「B 版」/ 验收门槛 | **12.99:1 / 8.90:1**（另有发丝线暗度差 202.3、带外 0） | 协调会话台账（未入库）；仓库内同数值仅作**门槛**：`lab/day-bg-v2:docs/qa/day-bg-v2.md:25-27` 写 `≥12.99 / ≥8.90`，A 版实测 13.69 / 10.19 | 仓库内是门槛不是 B 版实测；B 版样张/实测未入库 |
| ③ 规格日间 v7（D-32） | **15.68:1 / 11.23:1**（模式标 13.33、绿灯标签 9.04、GO `#0A6F5C`、底 `#E8EAEE`、主 `#0A111E`、次 `#232F40`） | `spec/d32-sr-overlay:content/entries/remote-screen/fs-info-layer.md` §4.10.2（L972–983）、§11.7（L1623–1626）、§7-52（L1486）；`deliverables/sr-overlay-v2/D-32-day-A-triple-v6-states.md:16,29` | 已写进规格，但全部标「未实车/色值待校准」 |
| 附 | A 版大气弥散 13.69:1 / 10.19:1 | `spec/d32-sr-overlay` §11.6（L1613–1621）；`lab/day-bg-v2:docs/qa/day-bg-v2.md:25-27` | §11.6 写「钉住，不得重开」 |

**冲突点**：交接包 notes 的 ① 与 §11.6 的 A 版裁决、与 ③ 的规格 v7、与台账 ② 四者不一致；且「B 放开版」在仓库里没有图、没有 metrics、没有落档文件。**影响面**：日间实现与验收门禁、§11.6 的「不得重开」是否已被新裁决覆盖、`lab/day-bg-v2` 样张能否作为真源。

### 2.2 叠层帧率 24 vs 60

| 方 | 口径 | 出处 |
|---|---|---|
| 规格（当前真源） | 叠层按 **24fps** 重算（41.667ms，α 淡变下限 350ms、Δα≤0.12、交叠 ≥2 帧）；**若叠层实测能 60fps** 走 60fps 基准列（≥140ms / ≤40px/帧 / ≥60ms）；同一时刻只许一套；冻结的 60fps 是 hub 成片口径 | `spec/d32-sr-overlay:content/entries/remote-screen/fs-info-layer.md` §4.10.6（L1048–1111）、§7-52（L1486）、§8 未闭项（L1534） |
| `feat/overlay-ui@284f4c3`（独立叠层包） | Choreographer **24fps** 固定栅格、`overlay_fps` 日志 `target=24fps`；验收单按 24fps | `feat/overlay-ui:docs/changes/20261218-overlay-ui.md:22,45-46,107`；`overlay-proto/docs/oncar-test-checklist.md:31` |
| `feat/lean-linkage@1def5cd`（single-apk） | 提交标题与 diff：「叠层切 **60fps**」，`OverlayView` `FRAME_NS=16666667` 常驻 60fps | commit `1def5cd` 标题及 `OverlayView.java` 改动；交接包 `notes:46,65,68,85` 也按 60fps 写 |
| 交接包 | P0-3 把「P/D 切换与 24fps/60fps 混合观感」标 `[未验]` | `notes-to-team.md:66` |

**冲突点**：两条叠层实现线（`overlay-ui` 24fps vs `lean-linkage` 60fps）口径不同；规格要求「实测叠层 fps 后再选口径」，但叠层自身 fps 未测（只测了 SR 层 24.01fps，样本 172.16s，未满 10 分钟、无叠层对照）。**影响面**：转场时长表、交叠/位移验收、实车测试单、性能长稳判据；选错会导致 24fps 版淡变过短破 Δα 红线或 60fps 版被按 24fps 验收。

### 2.3 接缝位置：x=803 / 渐隐 900–940 vs x=1042 / 40px 淡入

| 方 | 说法 | 出处 |
|---|---|---|
| 交接包 notes | 接缝落在 SR 内容右缘 **x=803**、不做在 x=1042；渐隐带 **x900–940**，940 后覆盖旧暗边；列为「已定裁决（不可逆）」裁 1 | `notes-to-team.md:28-29,109`，注明来源 `spec/d32-sr-overlay@2cb0c2d` + 实车口述 |
| 规格真源 | 接缝 **x=1042** 首列纯色，1–41px 线性过渡（**40px**）；模式标安全带距接缝 7px、落在 40px 带内；发丝线洞内 0px、叠层侧 **x1042 起 40px 线性淡入**（x1042 α0 → x1082 满值，容差 24–40px） | `spec/d32-sr-overlay:content/entries/remote-screen/fs-info-layer.md` §4.10.1（L949–950）、§4.10.3（L985 起）、§7-52（L1486）、§11.7（L1626） |
| 交接包 evidence | SR 像素 bbox（L>40）= `[220,0,803,277]` | `evidence-record.md:22` |
| 协调会话台账（2026-12-18 实车定方向） | 只留 SR 槽 `[0,0,1042,284]`；发丝线不压洞，只在 x≥1042、接缝前 24–40px 渐隐 | 与规格一致 |

**冲突点**：notes 的 x=803 / x900–940 与它自己引用的 `spec/d32-sr-overlay@2cb0c2d` 正文相反；803 恰好是 SR 内容像素 bbox 的右缘（`evidence-record.md:22`），疑似把内容右缘误当接缝。**影响面**：叠层绘制接缝/发丝线断点、模式标落位、实车像素验收（列 1042/1043 diff 判据）。

---

## 3. 需要对方回答（10 条）

| # | 问题 | 背景 | 影响面 |
|---|---|---|---|
| 1 | 日间皮最终以哪套数值为准：6.73/8.89（notes B 放开版）、12.99/8.90（台账 B 版/门槛）、还是 15.68/11.23（规格 v7）？ | 三套并存，且 B 放开版在仓库无样张/metrics；§11.6 又写 A 版 13.69/10.19 不得重开 | 日间实现、门禁阈值、验收签字 |
| 2 | §11.6「A 版钉住、不得重开」是否已被 B 版裁决取代？取代后规格正文（§11.6/§4.10.2/§11.7）由谁改、何时改？ | 交接包 notes 裁 7 与规格正文直接冲突 | 规格真源合法性；接手方能否改 content/entries |
| 3 | 叠层帧率口径定 24 还是 60？以 `overlay-ui` 还是 `lean-linkage` 的实现为基线？是否已有叠层自身实测 fps？ | 两条实现线分别 24fps / 60fps；规格要求实测后再选口径，当前只有 SR 层 24.01fps | 转场时长表、验收单、性能长稳 |
| 4 | 接缝/发丝线确认以 x=1042 + 40px 淡入为准？notes 的 x=803 / x900–940 是否笔误（是否把 SR 像素 bbox 右缘 803 当接缝）？ | notes 裁 1 与其引用规格相反；实车像素差集 bbox 支持 x=1042 | 叠层几何、模式标安全带、像素验收 |
| 5 | 20:14 入库的 31 个精选文件是否足够作验收基线？全量 `r4-slim.tar.gz`（17MB / 279 项）与 41MB 原始 logcat 何时入库？ | 精选集已入库（`bb714bc` / `4e288d8`，带 `manifest.sha256`）；全量包与 41MB logcat 仍在用户本机；团队台账另称「三包已核」 | 证据可追溯性、SR 槽/安全层/信号结论能否升 A 级引用 |
| 6 | surge `single-apk` 契约实现进度：`switches`、`switchesPreview`、分组 `fields`、`aligned` 谁补、何时补？`navStartMono` 无源怎么处理？文件名是否统一？ | `lean-linkage` 仅有 `linkSettings`；契约 §6 自标未实现；两仓文件名一英一中 | hub PR#5 合并条件、两仓契约同步 |
| 7 | surge PR#1（`feat/linkage-sync@65caf75`）关闭还是按 merge-order S6 合入？`lean-linkage` 与 `linkage-sync` 15 文件冲突以谁为准？ | 交接包 §2.2 建议关闭；merge-order S6/S7 要顺序合并 | surge 合并顺序与分支清理 |
| 8 | overlay 构建/回滚以 `feat/overlay-ui` 的 4 个脚本为准？实车验证包是否就是 `sr-overlay-proto-debug.apk`（49,541 B，sha256 `410f9b7d…`）？ | 交接包只看到 `feat/overlay-proto` 的 1 个脚本；APK 未入库 | 实车复现、回滚与验收 |
| 9 | r3 补测单与信号单修正后是否直接执行？信号单 §9 氛围灯最小写测试、§10 星河屏权限来源是否已获用户授权？ | r3 单原包名 `com.avatr06.holetest` 已改 `com.avatar06.overlay`；信号单实际 10 节，含唯一获授权的写车控测试 | 下一轮实车排期与红线授权 |
| 10 | 合并主分支的责任与节奏：交接包说「main 由当前团队合、接手方不碰 main」，接手后由谁合 H1–H12 / S1–S9？H1 带入的 3 条既有门禁 FAIL 接受还是先修？ | 交接包 §10 与收口包 `20261218-team-request.md` §10 都写当前团队合 main；合并单 H1 门禁 8 PASS/3 FAIL | 合并排期、CI 形态、责任边界 |

---

## 4. 已确认过时项修正

| 项 | 原文档 / 位置 | 修正内容 | 提交 |
|---|---|---|---|
| aplus changes「未 push」 | hub `feat/aplus-code-layer:docs/changes/20261218-info-layer.md:4,17` | 改为「远端已推 `46e3ff8`（2026-12-18 15:45）」；去掉「未 push」 | `d67a3d5`（`feat/aplus-code-layer`） |
| merge-order 两个 tip | hub `chore/consolidation-v0:docs/plan/20261218-merge-order.md:27,34,41` | H5 `bf6f332`→`b17bdad`；H12 `a361b27`→`157f990`；H12 基线同步改为 `b17bdad`；顶部加对账更新行 | `1516c40`（`chore/consolidation-v0`） |
| r3 测试单包名 | surge `chore/consolidation-v0:probe/第三轮-SR在场补测单.md` | `com.avatr06.holetest`→`com.avatar06.overlay`，`.HoleActivity`→`.OverlayActivity`；头部注明当前实装 `feat/overlay-ui@284f4c3`、日志 tag `SrOverlayProto`、旧 `--ei left/top/right/bottom` 新包不读 | `4c8ae1f`（surge `chore/consolidation-v0`） |
| 信号单 8 项 vs 10 节 | surge `chore/consolidation-v0:probe/信号挖掘单.md:3,5,132` | 改为「10 项（第 1–8 节 8 类信号 + 第 9 节氛围灯最小写测试 + 第 10 节星河屏权限来源）」，回传口径同步 | `4c8ae1f`（同上） |

> 说明：以上四份文件不在 `docs/handoff-20261218` 分支（该分支基于 main，不含收口包与 probe 文档），因此按各自原分支做最小修正并推送；未改 main，未改 `docs/handoff-20261218`。本对账表自身在 hub `docs/handoff-reconcile-20261218` 分支。

---

## 5. 对账后仍建议接手前补读

- `docs/plan/20261218-merge-order.md`（已刷新 tip 的合并顺序草案）
- `docs/branches/20261218-branch-inventory.md`（分支存废，只列不删）
- `docs/vehstate-linkage-contract-v2.md` / surge `docs/双屏联动契约_VehState_v2.md`（v2.1，正文 hash 一致）
- `spec/d32-sr-overlay:content/entries/remote-screen/fs-info-layer.md` §4.10 / §7-52 / §11.7
- surge `feat/overlay-ui`：`overlay-proto/docs/oncar-test-checklist.md` + 4 个脚本 + `docs/changes/20261218-overlay-ui.md`
- surge `docs/permission-request-20261218:docs/permissions/20261218-permission-request.md`
- surge `chore/consolidation-v0:probe/`（r3 补测单、信号挖掘单、`evidence/README.md`、`evidence/pending-oncar-20261218.md`）

---

## 6. 结论

**这份交接包（`@62a2ddc`）不能直接作为接手基线**：事实核对约六成可用（分支 tip、冻结值、证据缺口、分工红线基本准确），但存在 4 类硬伤——① 把 surge 分支误记到 hub 名下并标「未推」；② 只查 `feat/overlay-proto` 漏掉 `feat/overlay-ui` 的 4 个脚本与测试单；③ 契约/真源分支写成 main 或旧提交，漏掉 `chore/consolidation-v0` 的 v2.1 与 D-32 真源；④ notes 的接缝 x=803、日间 B 版 6.73/8.89、overlay 实车三态与规格/实现直接冲突。**20:14 新提交（`bb714bc`/`4e288d8`）已把精选证据入库、证据等级升至 A，但没改 notes 的三组冲突，且夹带 `tmp-test.md` 杂物。** 目前仍缺：**全量 `r4-slim.tar.gz` 与 41MB logcat、日间皮唯一数值裁决、叠层帧率与实现基线裁决、surge 契约字段（switches/aligned/fields）落地、PR#1/PR#5 合并口径与 main 合并责任人**。建议以本对账表 §1–§3 修正、并补看 `bb714bc` 后再作为接手基线；§3 十条回答齐后即可开工。
