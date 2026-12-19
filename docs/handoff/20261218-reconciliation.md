# 交接包对账表 · 2026-12-18

- 对账对象（定稿）：`avatr06-hub` / `avatr06-surge` 的 `docs/handoff-20261218`（hub `4dcf460`、surge `da28f68`）中三份文件：`docs/handoff/20261218-to-team.md`、`20261218-notes-to-team.md`、`20261218-evidence-record.md`，以及证据目录 `docs/handoff/evidence-20261218/`。
- 底稿沿革：初版逐条对账基于 hub `62a2ddc` / surge `9f76ba4`，原 31 条保留在 §1（受影响行加「定稿」注记）；定稿增量核验见 §0.1–§0.2（原口径 `7985ab9d` / `c1ef41c2`），第六个 commit 增量见 §0.3（`4dcf460` / `da28f68`）。
- 对账方法：两仓 `git fetch origin '+refs/heads/*:refs/remotes/origin/*' --prune --tags` 后，逐条用 `git show` / `git grep` / `git archive` + `sha256sum` 核对远端分支实际内容；不改 `main`、不改 `docs/handoff-20261218`。
- 判定口径：**采纳**＝仓库事实支持；**修正**＝仓库事实与交接包不符，以仓库为准；**待对方确认**＝仓库内无法证真/证伪，或需协调会话裁定。
- 结论见 §6。

---

## 0. 定稿增量核验（hub `7985ab9d` / surge `c1ef41c2`）

### 0.1 证据目录 `docs/handoff/evidence-20261218/`

| 核验项 | 结果 | 依据 |
|---|---|---|
| 文件数 | **39 件**（含 `manifest.sha256`；清单条目 38） | `git archive 7985ab9 docs/handoff/evidence-20261218` 解包 `find -type f` |
| 字节数 | 实测 **1,873,098 B**（1.79 MiB）；`evidence-record.md:18,130` 写 1,689,494 B，差 183,604 B | `find -printf '%s'` 求和；文档口径与实测不一致（「1.69MB」来自文档，不是磁盘实测） |
| manifest 匹配 | **37/38 OK，1 件 FAIL**：`logcat-sample.txt` 清单期望 `f7e5a838…`，实际文件 `210b9f25…`（731,244 B，base64）；期望值恰等于 `base64 -d` 后 548,432 B 的 sha256 | `sha256sum -c manifest.sha256`；解码后 `sha256sum` 复算 |
| rawlogs 8 份 | 与 `s2-signals/*/conclusion.md` **8/8 同 blob**（逐对 `git rev-parse` 相等，例 01-turn `a2a46148…`、08-odo `a2c8bede…`），纯副本 | `git rev-parse origin/docs/handoff-20261218:<path>` |
| 有效新增 | **有效新增证据 31 件**（39 − 8 份副本 = 31，含 manifest；不含清单为 30 件） | 同上 |
| 两仓一致性 | 证据目录树（路径 + blob sha）两仓完全一致；三份主文档 blob sha 也逐字一致：`to-team` `8b69dc91…`、`notes` `ed443292…`、`evidence-record` `80304706…` | `diff <(git ls-tree -r ...)`；逐文件 `git rev-parse` |

**结论**：`manifest.sha256` 不是 38/38 全绿；`logcat-sample.txt` 一条需对方重算清单（或把清单口径改为解码前并注明）。其余可核；8 份 rawlogs 为纯副本，对外统一写「有效新增证据 31 件」。

### 0.2 定稿头相对 `62a2ddc` 的差异

- 提交数：hub 相对 main 共 **6** 个（`07d6af0` / `268879e` / `62a2ddc` / `f5d41e5` / `bb714bc` / `7985ab9`，其中 `f5d41e5` 是测试提交）；surge 相对 main **5** 个（`9d13dc6` / `77a55d1` / `9f76ba4` / `4e288d8` / `c1ef41c`）。按实质提交计两仓各 5 个。
- 相对 `62a2ddc`（hub）：**42 文件 = 新增 40 + 修改 2 + 删除 0**；surge 相对 `9f76ba4`：**41 = 新增 39 + 修改 2 + 删除 0**。
- 新增：`evidence-20261218/` 39 件（`bb714bc` 的 31 件 + `7985ab9` 的 8 份 rawlogs 副本）；**hub 另有 `tmp-test.md`（`f5d41e5`，内容 `test content`），定稿头仍在、未清掉**；surge 无此文件。
- 修改：`20261218-evidence-record.md`（r4 重写，+133/−53）、`20261218-to-team.md`（+1/−1，仅 §4.4 证据说明改「含 A=已入库」）；`20261218-notes-to-team.md` **零改动**（三组冲突原样保留）。
- 另：hub `chore/consolidation-v0` 在 20:17 到 `c7801a7`（联动基线冻结：surge PR#1 不关不合、hub PR#5 不合，等 r3 A1–A8 原始件），原 §3 问题 7 据此关闭。

### 0.3 第六个 commit 增量（hub `4dcf460` / surge `da28f68`）

- 增量提交：hub `4dcf460`（父 `7985ab9`）、surge `da28f68`（父 `c1ef41c2`），标题同为 `docs(handoff): 补协作机制（next/main/批次制/契约同文/冲突）`；只改两份 md：`20261218-to-team.md`（+73/−27）、`20261218-notes-to-team.md`（+8/−6）。
- 提交数校正：hub `07d6af0..4dcf460` 为 **6** 个（含 `07d6af0` 共 7）；surge `9d13dc6..da28f68` 为 **5** 个（含 `9d13dc6` 共 6）。差额来自 hub 独有的 `f5d41e5 test: verify MCP connection`（带 `tmp-test.md`）；「两仓各 6 个」若按不含基线计，surge 少 1 个。
- 两仓逐字一致：`20261218-to-team.md` blob `25291cc8…`（sha256 `c795256b…`）、`20261218-notes-to-team.md` blob `d23ca951…`（sha256 `4917562e…`）两仓同 blob、同 sha256；`20261218-evidence-record.md` 仍为 `80304706…`（本轮未改）；hub `tmp-test.md` 仍在、surge 无。
- §6 原文要点（`20261218-to-team.md`）：
  - **四道门禁（§6.1，任一红灯 PR 不可合）**：① `scripts/check-linkage.mjs`（hub）或 surge 侧联动门禁脚本（待补）；② `scripts/check-redlines.mjs`（hub）或等价红线门禁；③ 构建产物一致性：CI 成功产出 APK / dist zip，SHA256 上传到 PR comments；④ 契约同文校验：两仓同名契约文件 sha256 一致（§6.4）。
  - **`next` 合入规则（§6.1–§6.2）**：接手方所有 PR base 设为 `next`，对 `next` 有合并权；`next` 允许 squash / rebase merge，**禁用 create merge commit**；`main` 只做发布口（仅接受 PR、禁 force push、状态检查全绿），当前方每天或每批一次把 `next` 快进或合并到 `main`，commit message `chore(release): merge next@<sha>`；接手方不直接推 main。
  - **hotfix 回灌条件（§6.5）**：紧急修复走 `hotfix/*`（base=main），合入 main 后**立即回灌 `next`**（merge main→next），避免 hotfix 与 next 分叉。
  - 其余：§6.3 批次 md `docs/changes/YYYYMMDD-<泳道>.md` 随 PR 提交，合入 next 即交接完成；§6.4 建议脚本 `scripts/check-contract-sync.mjs`、CI job `contract-sync`，改契约必须两仓同步 commit；§6.5 PR 第一行 `Exclusive-file: <path>` 单写声明。
- `next` 远端核查：**两仓远端均不存在 `next` 分支**（hub 109 个 heads、surge 74 个 heads 核对，`next` 404）；本轮未创建。
- 四道门禁齐备度：

| 门禁 | §6 要求 | 仓库现状 | 齐备 |
|---|---|---|---|
| ① 联动 | hub `scripts/check-linkage.mjs` / surge 侧待补 | 仅 hub `feat/linkage-sync@0da48f9` 有 `scripts/check-linkage.mjs`（本地实跑 35/35 PASS）；main/handoff/consolidation/qa/reconcile 均无；surge 侧无脚本 | **否** |
| ② 红线 | `scripts/check-redlines.mjs` / 等价 | hub 有，且 `.github/workflows/ci.yml` 的 `Check project redlines` 步骤会跑；surge 无红线脚本、无 `.github/workflows` | **hub 是 / surge 否** |
| ③ 产物 | CI 产出 APK / dist zip，SHA256 上传 PR comments | hub `ci.yml` 只构建 `data/`、`llms.txt`，校验生成物已提交并上传 `build-data` artifact；无 APK/dist zip、无 PR comments；surge 无 CI | **否** |
| ④ 契约同文 | 两仓同名契约文件 sha256 一致 + `contract-sync` job | 两仓均无 `check-contract-sync.mjs` / `contract-sync`；契约文件不在 main/handoff，只在 consolidation/linkage-sync；文件名不同（hub `docs/vehstate-linkage-contract-v2.md` / surge `docs/双屏联动契约_VehState_v2.md`），整文件 sha 不同（`a580c977…` vs `dec6fc42…`，仅 2 行文件头不同），正文 `BODY-SHA256=2b32047e…30a9abc` 一致 | **否（仅正文可手工核）** |

- 门禁实跑（hub，git worktree 内非浅层复跑）：main `5 PASS / 0 FAIL`；qa 工具分支 `5 PASS / 0 FAIL`；linkage-sync `5 PASS / 0 FAIL` + `check-linkage` `35/35 PASS`；handoff-reconcile `5 PASS / 0 FAIL`；consolidation `8 PASS / 3 FAIL`（FAIL 规则 7 v16 发丝线 / 9 y≥210 无正文镜像 / 11 D-13·D-16 模式色，属已知项），另有 `check-visual-gates` `2 PASS / 3 FAIL`。surge 无门禁脚本（`build.ps1` 需 Windows/7z，未跑）。
- §6 文本待澄清：§6.1 写「`next` 允许的合并方式：squash / rebase merge；禁用 create merge commit」，notes §六 #2 却写「`next` 合入 main 走 squash/rebase merge，禁用 create merge commit」，§6.2 又写 `chore(release): merge next@<sha>`（形态像 merge commit）；需确认「禁用 merge commit」约束的是 PR→`next` 还是 `next`→main。
- `main` 分支保护 API 返回 403（`Resource not accessible by integration`），未能复核；当前 §6 的 `next`/main 保护与门禁仍属文本约定。
- 分支重定向结论（按 next 机制；冲突为 `git merge-tree` 实测）：

| 仓库 | 分支 @ sha | 目标 | rebase | 冲突预估 | 过的门禁 |
|---|---|---|---|---|---|
| hub | `chore/consolidation-v0@1516c40`（远端 tip `c7801a7`，多 1 个冻结裁决提交） | next | 否 | 对 main/handoff 0；与 hub `feat/linkage-sync` 7 文件（`fs-info-layer.md`、`data/entries.json`、`entries.jsonl`、`files.json`、`index.json`、`manifest.json`、`llms.txt`） | ② 8/3 FAIL（7/9/11）；①③④ 未齐 |
| hub | `docs/handoff-reconcile-20261218@e3eb0ad`（+ 本提交） | handoff | 否（合 `docs/handoff-20261218` 0 冲突） | 0 | ② 5/0 PASS；①③④ N/A 或未齐 |
| hub | `feat/qa-v040-acceptance-tool@dcd5e44` | next | 否（基于 main `fbddf16`，1 提交） | 0 | ② 5/0 PASS；①③④ 未齐 |
| hub | `feat/linkage-sync@0da48f9` | 保持（PR#5 冻结） | 解冻后再定 | 对 main 0；与 consolidation 7 文件 | ① 35/35 PASS、② 5/0 PASS；③④ 未齐；PR#5 CI `build & verify artifacts are committed` SUCCESS |
| surge | `chore/consolidation-v0@4c8ae1f` | next | 否（含 `feat/readonly-probe` 祖先，共 9 提交） | 对 main/handoff/permission/linkage 均 0 | 无 CI/门禁脚本；④ 正文手工同 hash |
| surge | `docs/permission-request-20261218@601c0a8` | handoff | 否（对 `da28f68` 0 冲突） | 0 | 纯文档；无 CI/门禁脚本 |
| surge | `feat/linkage-sync@eab98db` | 保持（PR#1 draft 冻结） | 否（冻结；解冻后 base 由 `feat/lean-ui` 改 next） | 对 main/consolidation 0（契约同 blob，旧 add/add 冲突已消失） | 无 CI（0 check runs）；④ 正文手工同 hash |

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
| 12 | §4（L128）12-18 实车四证/原始件仓库内 0 件 | **定稿已推翻**：`7985ab9d` / `c1ef41c2` 入库 `docs/handoff/evidence-20261218/` 39 文件（有效新增 31，见 §0.1），显示/叠层/启动/性能/安全/信号/权限 A 级；`to-team.md:131` 已改「含 A=已入库」。全量 `r4-slim.tar.gz`（17MB/279 项）与 41MB 原始 logcat 仍未入库；manifest 有 1 条 FAIL、文档字节数与实测差 183,604 B | **修正**（已入库） | 见 §0.1；`evidence-record.md:18,130` |
| 13 | `evidence-record.md:22` SR 像素 bbox（L>40）= `[220,0,803,277]` | 该值仅描述 SR 内容像素范围，不是接缝位置；r4 版 1.4 仍保留同值 | **采纳**（数值）+ 注 | 交接包 notes 把 803 误当接缝（见 §2.3） |
| 14 | `evidence-record.md:58,61` 安全层仅 display0、只测夜间 | **定稿 r4 §五（A 级）**：R 档倒车影像 display1 恒纯黑、转向灯弹层仅 display0、ADAS 实例重建（不新建 SF 层）；开门/胎压/语音/电话仍 C（未触发）；日间整屏叠层+SR 60fps 仍 `[未验]`（§9.2 L159） | **修正**（原 C 级已升 A） | `s3-safety/conclusion.md`、`s4-sr/conclusion.md`、`evidence-record.md:91-99` |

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
| 24 | §9.2（L236）APK 不在仓库 | `feat/overlay-ui` 的 `docs/changes/20261218-overlay-ui.md:6` 记录 `49541 B` / sha256 `410f9b7d…`；**2026-12-19 已按 `overlay-proto/build.sh` 重建并入库 surge `dist/sr-overlay-proto-debug.apk`**（49,541 B，重建 sha256 `b09467724588651ed73bdebcec93188d6affda17cce95adb944ff5a1bb5bc4fb`，未实机安装） | **已补（surge）** | 构建入口 `overlay-proto/build.sh`；未实机安装 |
| 25 | §9.1（L232）`scripts/check-linkage.mjs` 35/35 PASS | 脚本在 `feat/linkage-sync@b17bdad`；契约 §6 记 35/35 | **采纳** | 文档记录，未在本轮复跑 |
| 26 | §10（L265 起）禁止双写文件与分工边界 | 与收口包规则一致；但 `chore/consolidation-v0` 另含 surge 契约镜像，需按 v2.1 同步规则管理 | **采纳** | 契约头部同步规则 |

### 1.5 注意事项与证据记录（`notes-to-team.md`、`evidence-record.md`）

| # | 交接包说法 | 仓库实际 | 判定 | 依据 |
|---|---|---|---|---|
| 27 | `notes:28-29,109`（裁 1）接缝在 x=803、渐隐带 x900–940 | 规格 §4.10.1（L949）接缝 x=1042 首列纯色 + 40px 过渡；**定稿证据坐实**：`s4-sr/conclusion.md:15,17-20` 表头「接缝 x=1042」，hole 列 0/1041=284、1042/1043=0，日间硬边 Δluma 223.86、夜间 0.23；`evidence-record.md:55` A 级 | **修正（已坐实）** | 见 §2.3；803 是 SR 内容 bbox 右缘 |
| 28 | `notes:39,115`（裁 7）背景采用 B 放开版，最差对比 6.73:1 / 8.89:1 | 仓库无对应文件；`spec/d32-sr-overlay` §11.6（L1613–1621）写 A 版 13.69:1 / 10.19:1「不得重开」；§4.10.2 / §11.7 日间 v7 写 15.68 / 11.23。**定稿证据**无这三套设计值实测，只有日间宿主文字 P 13.45:1 / D 13.01:1（`s4-sr/conclusion.md:17-18`、`evidence-record.md:56`） | **待对方确认** | 见 §2.1；三套数值仍并存 |
| 29 | `notes:46,65,68,85` 60fps；`notes:66` 24/60 混合未验 | `spec/d32-sr-overlay` §4.10.6 为 24fps 口径 + 条件性 60fps 双口径；`feat/overlay-ui` 24fps；`feat/lean-linkage@1def5cd` 叠层切 60fps。**定稿证据** `s4-sr/perf/perf-summary.json` `avg_fps=24.01` 测的是 **SR 层**（`s4-sr/conclusion.md:26-30`），非叠层；`notes:98` 坑 6 自述「SR 约 24fps，overlay 可 60fps」 | **待对方确认**（SR 24fps 已实测，叠层口径未裁） | 见 §2.2 |
| 30 | `notes:46` 称 overlay-ui「洞/实心/隐藏三态 + move-stack 回退已在实车验过」 | `feat/overlay-ui` 的 `docs/changes/20261218-overlay-ui.md` §3 明列「display 1 挂载、result=102、move-stack 回退、5.1s 瞬态」均未实车，仅模拟器；定稿 perf 条件仍写 `HoleTest mode=1`（`s4-sr/conclusion.md:26`），非 `com.avatar06.overlay` | **待对方确认** | 实车三态来自旧 `holetest` 包，不是 `com.avatar06.overlay` |
| 31 | `notes:9-19` 口径红线、冻结值、只读/PR 规则 | 与仓库结构及收口包一致 | **采纳** | `content/entries/**` 唯一真源等 |

---

## 2. 冲突与补充核验（三组冲突 + BAY / v17 两处补充）

### 2.1 日间亮度三套数值

| 套 | 数值（主文字 / 次级） | 出处 | 仓库状态 |
|---|---|---|---|
| ① 交接包「B 放开版」 | **6.73:1 / 8.89:1**（带内最大差 8 / 5） | `notes-to-team.md:39`、裁 7 `notes:115`；来源写「本地图像模型渲染 + 视觉验收」 | 仓库内**无对应文件/实测**，仅交接包文本 |
| ② 团队台账「B 版」/ 验收门槛 | **12.99:1 / 8.90:1**（另有发丝线暗度差 202.3、带外 0） | 协调会话台账（未入库）；仓库内同数值仅作**门槛**：`lab/day-bg-v2:docs/qa/day-bg-v2.md:25-27` 写 `≥12.99 / ≥8.90`，A 版实测 13.69 / 10.19 | 仓库内是门槛不是 B 版实测；B 版样张/实测未入库 |
| ③ 规格日间 v7（D-32） | **15.68:1 / 11.23:1**（模式标 13.33、绿灯标签 9.04、GO `#0A6F5C`、底 `#E8EAEE`、主 `#0A111E`、次 `#232F40`） | `spec/d32-sr-overlay:content/entries/remote-screen/fs-info-layer.md` §4.10.2（L972–983）、§11.7（L1623–1626）、§7-52（L1486）；`deliverables/sr-overlay-v2/D-32-day-A-triple-v6-states.md:16,29` | 已写进规格，但全部标「未实车/色值待校准」 |
| 附 | A 版大气弥散 13.69:1 / 10.19:1 | `spec/d32-sr-overlay` §11.6（L1613–1621）；`lab/day-bg-v2:docs/qa/day-bg-v2.md:25-27` | §11.6 写「钉住，不得重开」 |

**定稿证据复核**：证据目录内无 6.73/8.89、12.99/8.90、15.68/11.23 任何一套的实测；只有日间宿主文字对比 P 13.45:1 / D 13.01:1（`s4-sr/conclusion.md:17-18`，`evidence-record.md:56`）与日间接缝 Δluma 223.86（`s4-sr/conclusion.md:17-18`，`evidence-record.md:55`），属实车宿主区度量，不是日间皮设计对比 → **仍待裁决**。

**冲突点**：交接包 notes 的 ① 与 §11.6 的 A 版裁决、与 ③ 的规格 v7、与台账 ② 四者不一致；且「B 放开版」在仓库里没有图、没有 metrics、没有落档文件。**影响面**：日间实现与验收门禁、§11.6 的「不得重开」是否已被新裁决覆盖、`lab/day-bg-v2` 样张能否作为真源。

### 2.2 叠层帧率 24 vs 60

| 方 | 口径 | 出处 |
|---|---|---|
| 规格（当前真源） | 叠层按 **24fps** 重算（41.667ms，α 淡变下限 350ms、Δα≤0.12、交叠 ≥2 帧）；**若叠层实测能 60fps** 走 60fps 基准列（≥140ms / ≤40px/帧 / ≥60ms）；同一时刻只许一套；冻结的 60fps 是 hub 成片口径 | `spec/d32-sr-overlay:content/entries/remote-screen/fs-info-layer.md` §4.10.6（L1048–1111）、§7-52（L1486）、§8 未闭项（L1534） |
| `feat/overlay-ui@284f4c3`（独立叠层包） | Choreographer **24fps** 固定栅格、`overlay_fps` 日志 `target=24fps`；验收单按 24fps | `feat/overlay-ui:docs/changes/20261218-overlay-ui.md:22,45-46,107`；`overlay-proto/docs/oncar-test-checklist.md:31` |
| `feat/lean-linkage@1def5cd`（single-apk） | 提交标题与 diff：「叠层切 **60fps**」，`OverlayView` `FRAME_NS=16666667` 常驻 60fps | commit `1def5cd` 标题及 `OverlayView.java` 改动；交接包 `notes:46,65,68,85` 也按 60fps 写 |
| 交接包 | P0-3 把「P/D 切换与 24fps/60fps 混合观感」标 `[未验]` | `notes-to-team.md:66` |

**定稿证据复核**：`s4-sr/perf/perf-summary.json` `avg_fps=24.01`、desired p50 41.63ms；`s4-sr/conclusion.md:26-30` 明写测的是 **SR 层** `AdsViewActivity`（HoleTest mode=1 同屏，172.16s，无叠层对照）→ **SR 24fps 已实测；叠层自身 24 vs 60 仍待裁决**。`notes:98` 坑 6 自述「SR 约 24fps，overlay 可 60fps」也未给 overlay 实测。

**冲突点**：两条叠层实现线（`overlay-ui` 24fps vs `lean-linkage` 60fps）口径不同；规格要求「实测叠层 fps 后再选口径」，但叠层自身 fps 未测（只测了 SR 层 24.01fps，样本 172.16s，未满 10 分钟、无叠层对照）。**影响面**：转场时长表、交叠/位移验收、实车测试单、性能长稳判据；选错会导致 24fps 版淡变过短破 Δα 红线或 60fps 版被按 24fps 验收。

### 2.3 接缝位置：x=803 / 渐隐 900–940 vs x=1042 / 40px 淡入

| 方 | 说法 | 出处 |
|---|---|---|
| 交接包 notes | 接缝落在 SR 内容右缘 **x=803**、不做在 x=1042；渐隐带 **x900–940**，940 后覆盖旧暗边；列为「已定裁决（不可逆）」裁 1 | `notes-to-team.md:28-29,109`，注明来源 `spec/d32-sr-overlay@2cb0c2d` + 实车口述 |
| 规格真源 | 接缝 **x=1042** 首列纯色，1–41px 线性过渡（**40px**）；模式标安全带距接缝 7px、落在 40px 带内；发丝线洞内 0px、叠层侧 **x1042 起 40px 线性淡入**（x1042 α0 → x1082 满值，容差 24–40px） | `spec/d32-sr-overlay:content/entries/remote-screen/fs-info-layer.md` §4.10.1（L949–950）、§4.10.3（L985 起）、§7-52（L1486）、§11.7（L1626） |
| 交接包 evidence | SR 像素 bbox（L>40）= `[220,0,803,277]` | `evidence-record.md:22` |
| 协调会话台账（2026-12-18 实车定方向） | 只留 SR 槽 `[0,0,1042,284]`；发丝线不压洞，只在 x≥1042、接缝前 24–40px 渐隐 | 与规格一致 |

**定稿证据复核（已解决）**：`s4-sr/conclusion.md:15,17-20` 表头即「接缝 x=1042（Δluma jump 对 baseline）」；hole 差集列 0/1041=284、列 1042/1043=0；日间 P/D 在 x=1042 硬边 Δluma 223.86 / max 224.5、夜间 0.23；`evidence-record.md:55` A 级 → **接缝位置 x=1042 已坐实，notes 的 x=803 / x900–940 被推翻**。40px 淡入本身未单独实测（实车是 HoleTest 硬边），需按规格实现后再验。

**冲突点**：notes 的 x=803 / x900–940 与它自己引用的 `spec/d32-sr-overlay@2cb0c2d` 正文相反；803 恰好是 SR 内容像素 bbox 的右缘（`evidence-record.md:22`），疑似把内容右缘误当接缝。**影响面**：叠层绘制接缝/发丝线断点、模式标落位、实车像素验收（列 1042/1043 diff 判据）。

### 2.4 BAY 口径：x≤300 / y60–200 vs 取消后车速区 57–243 / 87–184

| 方 | 口径 | 出处 |
|---|---|---|
| 旧 BAY 让位窗（已废） | x ≤ 300、y 60–200 零墨禁区 | 仅作历史；`spec/d32-sr-overlay:content/entries/remote-screen/fs-info-layer.md:73`（旧 v8 清单仍列「让位窗」）、`:119` 划删除线「v10 取消」 |
| 现行（v10 起） | **BAY 取消**，`const BAY = null`；改为**车速覆盖区 X 57–243、y 87–184**（数字 y87–154 + km/h 169–184；一位数 X120–180、三位数按居中外推 57–243，X ±20 容差）；左端安全边放开到 0；BAR x40–404、y≥218 保留 | `fs-info-layer.md:57,112,114,119-121,183`；`.audit/20261215-v10-bay.md:9,41-42`（删除 BAY 常量，判据改车速覆盖区） |

**判定**：**已解决（以规格 v10 后口径为准）**：BAY x≤300 / y60–200 不再是零墨禁区或冻结值，约束改为车速覆盖区 X 57–243 / y 87–184；`fs-info-layer.md:73` 仍把它列在「不动」清单里是旧文残留。定稿 notes 未提 BAY，证据目录无 BAY 实测。

### 2.5 两个 v17 变体：`render/film-info-unify` vs `feat/linkage-sync`

两分支的 `content/entries/remote-screen/fs-info-layer.md` 标题都写「v17」，但 blob 不同：

| 文件 | `render/film-info-unify` | `feat/linkage-sync` | 差异 |
|---|---|---|---|
| `content/entries/remote-screen/fs-info-layer.md` | `c1fbac10…`（止于 v17） | `53fe5596…`（+6 行） | linkage-sync 多出 §7 第 49 条（灵感 P0 四条，v18）与第 52–56 条（灵感 P1 五条，v19），来自 `6a5bc73` / `07f3a04` / `331d110`；标题与 summary 仍写 v17 |
| `render/surge-info.html` | `ee6628cf…` | `d70dc9d3…` | linkage-sync 加宿主桥模拟流、叠层预览、自测面板，并多引 `runtime.js` / `host-bridge.js` / `vehstate.js` |
| `render/surge/info/config.js` / `main.js` | `7e475c5e…` / `1160df69…` | `327e29bb…` / `0c2cb51a…` | 均不同 |
| `render/surge/info/{runtime,host-bridge,vehstate}.js` | 不存在 | 存在（`4f558fda…` / `50d38d2e…` / `d0d075fd…`） | 仅 linkage-sync |
| `render/surge/core.js` | `c64fb947…` | `c64fb947…` | 相同 |

**判定**：**仍待裁决**（哪条作为信息层/渲染基线）；不能把两分支的 v17 当同一文件，`content/entries/**` 合入前必须二选一并重建 `data/` / `llms.txt`。

---

## 3. 需要对方回答（定稿收敛为 6 条）

| # | 问题 | 背景 | 影响面 |
|---|---|---|---|
> 已关闭：原问题 4（接缝 x=1042 已由证据坐实，只剩 40px 淡入实现后复验，并入 Q4）、原问题 7（PR#1/PR#5 已由 `c7801a7` 冻结为「不关不合」，等 r3 A1–A8）。以下 6 条为最小集。

| # | 问题 | 背景 | 影响面 |
|---|---|---|---|
| 1 | 日间皮最终数值选哪套：6.73/8.89（notes B 放开版）、12.99/8.90（台账 B 版）、还是 15.68/11.23（规格 v7）？§11.6「A 版 13.69/10.19 钉住不得重开」是否被取代、规格由谁改？ | 三套并存；定稿证据无设计值实测，只有日间宿主文字 13.45:1 / 13.01:1（`s4-sr/conclusion.md:17-18`）；notes 裁 7 与 §11.6 冲突 | 日间实现、门禁阈值、验收签字、规格真源合法性 |
| 2 | 叠层帧率口径定 24 还是 60？实现基线用 `overlay-ui`（24fps）还是 `lean-linkage`（60fps）？叠层自身 fps 谁补测？ | 定稿 `perf-summary.json` 的 24.01fps 测的是 SR 层；`notes:98` 称 overlay 可 60fps；规格 §4.10.6 要求实测叠层后选口径 | 转场时长表、验收单、性能长稳 |
| 3 | 证据包三处：`logcat-sample.txt` manifest FAIL（期望值是解码后 hash）怎么修？hub `tmp-test.md` 是否删？全量 `r4-slim.tar.gz`（17MB/279 项）与 41MB 原始 logcat 何时补？ | §0.1/§0.2：manifest 37/38、文档字节数 1,689,494 与实测 1,873,098 差 183,604 B；`tmp-test.md` 在定稿头未清 | 证据可复核、CI 校验、A 级引用范围 |
| 4 | 两个 v17 变体以谁为基线：`render/film-info-unify` 还是 `feat/linkage-sync`（多 v18/v19、surge-info.html/runtime/host-bridge/vehstate）？BAY 按 v10 取消、改用车速区 57–243/87–184 是否确认无异议？ | §2.4/§2.5；notes 仍写 x=803 接缝（已被证据推翻），`fs-info-layer.md:73` 仍列旧 BAY | `content/entries/**` 真源、`data/`/`llms.txt` 重建、接缝 40px 淡入复验 |
| 5 | surge 契约字段 `switches` / 分组 `fields` / `aligned` 谁补、何时补？`navStartMono` 无源怎么处理、文件名是否统一？接手后 main 由谁合、H1 3 条既有门禁 FAIL 接受还是先修？ | `lean-linkage` 只有 `linkSettings`，契约 §6 自标未实现；PR#1/PR#5 已冻结（`c7801a7`），但 H1 与契约落地不冻结 | hub PR#5 解冻条件、两仓契约同步、合并排期 |
| 6 | overlay 实车验证包是否就是 `feat/overlay-ui` 4 脚本 + APK（49,541 B，原记录 `410f9b7d…`；2026-12-19 重建入库 sha256 `b0946772…`，未实机安装）？r3 补测单/信号单（含 §9 写测试）是否执行？权限方案 A/B/C 与 appop 预置路径？ | 定稿 perf 仍是 `HoleTest` 包；notes 称 overlay-ui 实车三态与分支文档矛盾；权限稿未复跑 | 下一轮实车排期、权限对接、回滚 |

---

## 4. 已确认过时项修正

| 项 | 原文档 / 位置 | 修正内容 | 提交 |
|---|---|---|---|
| aplus changes「未 push」 | hub `feat/aplus-code-layer:docs/changes/20261218-info-layer.md:4,17` | 改为「远端已推 `46e3ff8`（2026-12-18 15:45）」；去掉「未 push」 | `d67a3d5`（`feat/aplus-code-layer`） |
| merge-order 两个 tip | hub `chore/consolidation-v0:docs/plan/20261218-merge-order.md:27,34,41` | H5 `bf6f332`→`b17bdad`；H12 `a361b27`→`157f990`；H12 基线同步改为 `b17bdad`；顶部加对账更新行 | `1516c40`（`chore/consolidation-v0`） |
| r3 测试单包名 | surge `chore/consolidation-v0:probe/第三轮-SR在场补测单.md` | `com.avatr06.holetest`→`com.avatar06.overlay`，`.HoleActivity`→`.OverlayActivity`；头部注明当前实装 `feat/overlay-ui@284f4c3`、日志 tag `SrOverlayProto`、旧 `--ei left/top/right/bottom` 新包不读 | `4c8ae1f`（surge `chore/consolidation-v0`） |
| 信号单 8 项 vs 10 节 | surge `chore/consolidation-v0:probe/信号挖掘单.md:3,5,132` | 改为「10 项（第 1–8 节 8 类信号 + 第 9 节氛围灯最小写测试 + 第 10 节星河屏权限来源）」，回传口径同步 | `4c8ae1f`（同上） |

> 说明：以上四份文件不在 `docs/handoff-20261218` 分支（该分支基于 main，不含收口包与 probe 文档），因此按各自原分支做最小修正并推送；未改 main，未改 `docs/handoff-20261218`。本对账表自身在 hub `docs/handoff-reconcile-20261218` 分支。另：hub `chore/consolidation-v0` 已到 `c7801a7`（含 `1516c40`，新增联动基线冻结：PR#1 不关不合、PR#5 不合，等 r3 A1–A8）。

---

## 5. 对账后仍建议接手前补读

- `docs/plan/20261218-merge-order.md`（已刷新 tip；顶部有 `c7801a7` 冻结裁决）
- `docs/branches/20261218-branch-inventory.md`（分支存废，只列不删）
- `docs/handoff/evidence-20261218/`（定稿 39 件，有效新增 31；先看 `00-总汇总.md`、`s4-sr/conclusion.md`、`s4-sr/perf/perf-summary.json`、`s2-signals/*/conclusion.md`）
- `docs/vehstate-linkage-contract-v2.md` / surge `docs/双屏联动契约_VehState_v2.md`（v2.1，正文 hash 一致）
- `spec/d32-sr-overlay:content/entries/remote-screen/fs-info-layer.md` §4.10 / §7-52 / §11.7
- surge `feat/overlay-ui`：`overlay-proto/docs/oncar-test-checklist.md` + 4 个脚本 + `docs/changes/20261218-overlay-ui.md`
- surge `docs/permission-request-20261218:docs/permissions/20261218-permission-request.md`
- surge `chore/consolidation-v0:probe/`（r3 补测单、信号挖掘单、`evidence/README.md`、`evidence/pending-oncar-20261218.md`）

---

## 6. 结论

**定稿（hub `7985ab9d` / surge `c1ef41c2`）可作为接手基线（有条件）**：三份主文档两仓同 blob，证据已入库 39 件（有效新增 31 件，A 级为主），接缝 x=1042 与 BAY 口径已由证据/规格坐实；但需先按本对账表 §1 修正，并只差 4 条裁决——**① 日间皮唯一数值（含 §11.6 是否重开）；② 叠层 24/60 与实现基线（`overlay-ui` vs `lean-linkage`）；③ v17 变体基线（`film-info-unify` vs `linkage-sync`）；④ 契约字段 `switches`/`aligned`/`fields` 补齐与 main 合并责任（PR#1/PR#5 已由 `c7801a7` 冻结至 r3 原始件）**；另需对方修 `logcat-sample.txt` manifest 一条、删 hub `tmp-test.md`、补全量 `r4-slim.tar.gz` 与 41MB logcat。
