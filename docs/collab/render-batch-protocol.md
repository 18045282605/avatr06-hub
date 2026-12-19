# 渲染批次协作协议（创始人主控 · 团队跑渲染）

> **性质**：把 `docs/handoff/20261218-to-team.md` §6「协作机制」落到「创始人主控、团队跑渲染」这一具体场景的执行协议。
> **版本**：创始人裁决版（2026-12-19）。三条裁决原文、优先级与 §6 归属见 `docs/protocol/20261219-founder-rulings.md`；本协议已按裁决改为可执行口径，**与裁决冲突时以裁决为准**。除裁决明确作废/改写的条款外，§6 的批次制、契约同文、热点文件回灌条款保留。
> **§6 归属（2026-12-19）**：协作机制以 `next@3fa6b02` 的 §6 为准（`3fa6b02` 是当前 `next@62afddb` 的祖先，§6 正文未变、sha256 一致）；`docs/handoff-final-20261218@591f0cd` 里的 §6 是「权限」章节、属旧版，不再引用，避免两份并存。
> **本分支**：`docs/render-batch-protocol-founder`，从 `docs/render-batch-protocol@551a0f6` 切出，PR base=`next`；未动 `main`、未合并任何分支、未改代码。
> **本轮改动范围**：仅文档——更新 `docs/collab/render-batch-protocol.md`（本文件）、`docs/collab/render-batch-template.md`，新增 `docs/protocol/20261219-founder-rulings.md`；未改 `content/entries/**`、`data/**`、`llms.txt`。

---

## 0. 出处与核实

| 项 | 事实 | 核实方式 |
| --- | --- | --- |
| §6 正文出处 | hub `docs/handoff/20261218-to-team.md` §6「协作机制（接手方 + 当前方 共享执行）」；正文取自祖先 `3fa6b025a7ae8d51b1495886d1422be4ac42aac8`，当前 `next@62afddb` 上未变 | `git show origin/next:docs/handoff/20261218-to-team.md` + §6 段 `sha256sum` |
| §6 正文一致性 | 同一 §6 正文在 `3fa6b02`、`docs/handoff-20261218@10c4176`、`docs/consolidation-4981126@9025341` 与当前 `next@62afddb` 上 sha256 一致：`859cc5ddb0063ff0a371167e8609121be7fb8af3b29b3f3da0f2794e9021693f` | 逐分支取 §6 段 `sha256sum`（本轮实算） |
| 基线分支状态 | `docs/handoff-final-20261218@591f0cd` 的同文件 **§6 是「权限」，没有「协作机制」**，属旧版、不再引用（见上方 §6 归属）；其禁止双写清单在 §10.3（next 上为 §11.3） | `git show 591f0cd:... \| grep '^## '` |
| 整文件 sha256 | 基线 `5c0f7659893e359dd7368d98e762e042c956d1931a3ee77e747bf08b90fc5426`；next `c795256b58215a1f3ba3f9792724af1e68403f47492ce769f169bcfb0833755c` | 本轮实算 |
| 整合交接单 | `docs/handoff/20261218-team-consolidated.md`，sha256 `7cd11dd3c3ff929a08d36a7fcc2dc41210b41ff328236f90d925c9b24c38a644`；该文件**只在基线分支上，next 上没有** | `git show` + `git cat-file -e` |
| 冻结值 | 不在本协议复述；以 `to-team` §7（基线）/ §8（next）的表与 `content/entries/remote-screen/fs-info-layer.md` 正文为准 | 同上 |
| 本轮实跑门禁 | `node scripts/check-redlines.mjs` = **11 PASS / 0 FAIL**（6 条静态规则 + 5 条 v16 视觉机检；会起本地 HTTP + Chrome；脚本只读、不改文件） | 本轮实跑 |
| 生成物影响 | `scripts/build.mjs` 只读 `content/entries/**` 与 `content/files/**`；`check-redlines.mjs` 只扫 `content/entries/**`、`content/files/**`、`data/**`、`llms.txt`、`render/**`。新增 `docs/**` 文档**不触发**生成物变化 | 读脚本源码（`ENTRIES_DIR` / `FILES_DIR` / `walkFiles` 调用点） |

> **未核**：surge 侧仓库不在本沙箱，本协议所有 surge 相关表述均引自 hub 侧文档，标 `[未核]`。

---

## 1. 角色边界

§6 用的是「接手方 / 当前方」两个角色；本场景用「创始人 / 团队」。按 2026-12-19 裁决一：**批次分支/PR 由创始人一侧合并；接手方（团队）只提交分支或 PR，不直接合 `next`；`main` 只由我方（创始人）发布。**

| 角色 | 职责（创始人主控口径） | 不做 |
| --- | --- | --- |
| **创始人** | ① 定规格与验收口径；② 排批次优先级；③ 合并批次分支/PR 至 `next`（仅创始人一侧）；④ 发布（`next` → `main`，仅我方） | 不代跑渲染、不代写批次单 |
| **团队（接手方）** | ① 渲染执行（出片/样张/度量）；② 验收（自测 + 门禁 + 证据）；③ 实车包（可上车的产物与执行包）；④ 提交批次分支或 PR | 不直接合 `next`、不碰 `main`、不改规格真源、不改冻结值 |

**硬边界（团队侧）**

- **不直接合 `next`**、不推 `main`、不绕过 `next`（2026-12-19 裁决一；§6.2「接手方不直接推 main」）。
- 不手改 `data/**` 与 `llms.txt`；生成物只能由 `node scripts/build.mjs` 重建（整合交接单 §7）。
- 不手改 `content/entries/**`；规格改动一律改 `content/entries/**` 并走 PR 进 `next`（见 §6，2026-12-19 裁决三）。
- 不改冻结值；不改时间轴与事件包络来换观感。
- 不把模拟器/开发机结论写成实车结论；没实测的一律标 `[未验]`（整合交接单「实车证据现状」/ §7）。

---

## 2. 分支与命名

| 项 | 规则 | 出处 |
| --- | --- | --- |
| 批次分支名 | `render/b-YYYYMMDD-<topic>`（例：`render/b-20261219-<topic>`） | 本协议新增（§6 未规定批次分支命名） |
| 从哪切 | **`next`** | §6.1「接手方所有 PR base 设为 `next`」 |
| PR base | `next` | §6.1 |
| 合并权 | **批次分支/PR 由创始人一侧合并**；团队（接手方）只提交分支或 PR，**不直接合 `next`**；`main` 只由我方（创始人）发布 | 2026-12-19 裁决一 |
| 合并方式 | squash / rebase merge；**禁用 create merge commit** | §6.1 |
| 紧急修复 | `hotfix/*`，base=`main`，由创始人一侧合入后立即回灌 `next` | §6.5 + 2026-12-19 裁决一 |
| 文档分支 | 本协议分支 `docs/render-batch-protocol-founder` 从 `docs/render-batch-protocol@551a0f6` 切出，**PR base=`next`** | 2026-12-19 任务口径；C-6 已关闭 |

**现状核对（2026-12-19 `git ls-remote --heads origin` 实查）**

- hub 远端已有 `next` = `62afddb6fc3947867bd14888e8d0ce90c76f994b`（§6 引用其祖先 `3fa6b02`；§6 正文在 `next` 上未变）。
- 远端现有 `render/*`：`render/film-info-unify@66c4ea4`、`render/film-lanes@b4c3517`、`render/lane-arrow-v3@70afc62`；**无 `render/b-*`**，命名空间空闲。
- 基线文档 `20261218-reconciliation.md` §0.3 记「两仓远端均不存在 `next` 分支」——**与当前实查不符**（hub 已有），见 §11 冲突 C-5。

---

## 3. 输出位置

| 产物 | 位置 | 出处 / 约束 |
| --- | --- | --- |
| 批次单 | `docs/changes/YYYYMMDD-<泳道>.md` | §6.3 原文 |
| 批次单模板 | `docs/collab/render-batch-template.md` | 本协议新增 |
| 渲染产物（成片 / 样张 / 度量） | 沿用仓库现状 `deliverables/<批次或泳道>/` | **是否入库存在冲突**，见 §11 冲突 C-4 |
| 证据 | 随批次单给仓库相对路径；**实车证据与模拟器/开发机证据严格分开，不得混引** | 整合交接单「实车证据现状」 |
| 生成物 | `data/**`、`llms.txt`，**只由 `node scripts/build.mjs` 生成** | 整合交接单 §3.1 / §7 |

**`deliverables/` 口径冲突（不自行裁定）**：next 的 `notes-to-team` §六 #7 写「`deliverables/` 下产物**不入库**、不作为真源」；但 next 上 `deliverables/**` 实有 **285 个文件已入库**（基线上为 3 个 .md）。整合交接单 §3.1 的措辞是「只作产物，不入真源、不作为规格依据」。三者口径不一致 → C-4。

---

## 4. 批次单必填字段

§6.3 规定的四项为**必填**，本协议不增不减其定义；渲染批次在此之上补充执行所需的字段（补充项标注「本协议补充」，不改变 §6.3 定义）。

**§6.3 必填（原文口径）**

1. 改了哪些文件（仓库相对路径 + 分支 + commit sha）
2. 验了什么（测试 / 门禁 / 实车，附结果或链接）
3. 没验什么（标 `[未验]`）
4. 有无破坏性变更（含接口签名 / 数据结构 / 冻结值改动）

**本协议补充（渲染批次执行必需）**

5. 输入 spec commit（批次所依据的规格 commit 全 sha + 分支）
6. 口径版本（验收判据 / 门禁脚本 / 契约的版本标识）
7. 输出清单与 sha256（每个产物一行：路径、字节数、sha256）
8. 验收结果（`PASS` / `FAIL` / `未验`，逐项，不合并成一句结论）
9. 证据路径（仓库相对路径 + 证据等级：实车 / 开发机 / 模拟器）
10. 待裁决项（写清问题、选项、阻塞影响，不预设答案）
11. 回滚点（批次分支 tip、`next` 合入前 sha、`main` 发布 sha）

字段级模板见 `docs/collab/render-batch-template.md`。

**交接完成判据（§6.3 原文）**：批次单随 PR 一起提交，**合入 `next` 即视为交接完成，不再逐条来回确认**。

---

## 5. 门禁（2026-12-19 创始人裁决）

**裁决口径**：当前批次准入**只卡** ② `check-redlines` + ④ 生成物一致 + 视觉验收；① `check-linkage`、③ 契约同文 CI 目前未就绪，单列「待补、补齐后自动纳入」。**这是明确当前可执行集合，不是放宽任何判据或阈值。**

> 编号映射：本协议/裁决新编号为 ① `check-linkage`、② `check-redlines`、③ 契约同文 CI、④ 生成物一致；§6.1 原编号为 ① 联动、② 红线、③ 构建产物一致性（APK / dist zip）、④ 契约同文，两者并非一一对应；完整映射见 `docs/protocol/20261219-founder-rulings.md`。

| # | 门禁 | 现状（hub `next`） | 当前批次准入 | 说明 |
| --- | --- | --- | --- | --- |
| ① | 联动 `check-linkage`：`scripts/check-linkage.mjs`（hub）或 surge 侧联动门禁脚本 | **未就绪**（`next` 的 `scripts/` 下无 `check-linkage.mjs`，只在 `feat/linkage-sync`；surge 侧待补） | 否 — 待补，补齐后自动纳入 | 脚本落到 `next` 后自动成为准入硬门禁 |
| ② | 红线 `check-redlines`：`scripts/check-redlines.mjs`（hub）或等价红线门禁 | **已就绪**（`next` 有脚本，`.github/workflows/ci.yml` 有 `Check project redlines` 步骤；6 条静态 + 5 条 v16 视觉机检，实跑 **11 PASS / 0 FAIL**） | **是（卡）** | 判据与阈值保持原样，不放宽；**成本/失败面**：会起本地 HTTP + headless Chrome（`check-visual-gates.mjs`），依赖浏览器可执行文件可启动；缺浏览器、启动失败或渲染超时即红灯 |
| ③ | 契约同文 CI（§6.1 原 ④）：两仓同名契约文件 sha256 一致（`scripts/check-contract-sync.mjs` / job `contract-sync`，见 §6.4） | **未就绪**（两仓均无 `check-contract-sync.mjs`、无 `contract-sync` job） | 否 — 待补，补齐后自动纳入 | 契约 CI 落到 `next` 后自动成为准入硬门禁；契约两仓同步义务保留（见 §6.4 / §7） |
| ④ | 生成物一致：`data/**`、`llms.txt` 由 `node scripts/build.mjs` 生成并与提交一致 | **已就绪**（`ci.yml` 的 `Build` + `Verify build output is committed` 硬校验；`check-redlines.mjs` 规则 4 同口径） | **是（卡）** | 不得手改 `data/**`、`llms.txt`；§6.1 原 ③ APK/zip 不在此行，见下方待补项 |
| — | 视觉验收：按当前批次验收判据逐项给出 `PASS` / `FAIL` / `未验` 与证据 | 随批次执行 | **是（卡）** | 实车 / 开发机 / 模拟器证据严格分开；不改冻结值 |

**执行口径**

- 当前可执行准入集合 = ② `check-redlines` + ④ 生成物一致 + 视觉验收；任一红灯，批次 PR 不可合。
- **② 的成本与失败面**：6 条静态规则 + 5 条 v16 视觉机检（`scripts/check-visual-gates.mjs` 会起本地 HTTP 服务与 headless Chrome/Chromium）；依赖浏览器存在且可启动，缺浏览器、启动失败、页面渲染/截图超时都会红灯；耗时明显高于纯静态检查。
- ①、③ 在就绪前**不阻塞**当前批次；批次单必须如实写「未齐备 / 未跑」，**不得**写成已过。
- §6.1 原 ③「CI 成功产出 APK / dist zip，SHA256 上传到 PR comments」**标待补、补齐后自动纳入**；补齐前不占当前批次准入集合，也不得写成已过。hub 渲染批次当前按 ④「生成物一致」执行。
- ①、③ 与 §6.1 原 ③ 在 `next` 上落地后**自动纳入**准入硬门禁，无需再改本协议。
- **不放宽任何判据或阈值**：②、④ 与视觉验收继续按既有判据执行。

---

## 6. 规格变更走 `content/entries/**` PR

| 规则 | 内容 | 出处 |
| --- | --- | --- |
| 唯一事实来源 | `content/entries/**` 是规格唯一真源；`deliverables/**` 不作为规格依据 | 整合交接单 §3.1 |
| 落点 | **规格改动一律改 `content/entries/**` 并走 PR 进 `next`**；`main` 只做发布 | 2026-12-19 裁决三 |
| 改动方式 | 只走 PR，不在批次分支里顺手改 | §6.5 单写原则 |
| 禁止双写 | `content/entries/remote-screen/fs-info-layer.md` 在禁止双写清单内 | next §11.3 / 基线 §10.3 |
| 生成物 | 改完 `content/entries/**` 必须跑 `node scripts/build.mjs` 重建并提交 `data/**`、`llms.txt`；CI 有「构建产物必须与提交一致」硬校验；**不得手改** `data/` 与 `llms.txt` | `ci.yml` + `check-redlines.mjs` 规则 4 + 2026-12-19 裁决三 |
| 冻结值 | 冻结值不改；规格 PR 里出现冻结值改动即视为破坏性变更，必须在批次单第 4 项声明 | to-team §7（基线）/ §8（next） |

**裁决（2026-12-19，裁决三）**：next §11.3 的「规格改动**必须在 hub main 上改**」**作废**。规格改动一律改 `content/entries/**` 并走 PR 进 `next`；`main` 只做发布；`data/` 与 `llms.txt` 仍只能由 `node scripts/build.mjs` 生成，不得手改。

---

## 7. 同一文件不双写

| 规则 | 内容 | 出处 |
| --- | --- | --- |
| 单写声明 | PR description **第一行**注明 `Exclusive-file: <path>`；多个文件逐一列出 | §6.5 |
| 动前检查 | `git log -1 --author=<对方> <path>` 看对方最近是否刚改过 | §6.5 |
| 冲突处理 | 双方都要动同一文件时，**先在 issue 里协调再动手** | §6.5 |
| 禁止双写清单 | 保持权威，见 next §11.3 / 基线 §10.3：契约文件、`content/entries/remote-screen/fs-info-layer.md`、`render/surge/info/config.js`、surge `overlay-proto/src/**` | §6.5 指向 §11.3 |

**裁决衔接（2026-12-19）**：禁止双写清单本身保留；其中「规格改动必须在 hub main 上改」已按裁决三作废，规格改动落点见 §6。

---

## 8. 热点文件 hotfix 回灌

| 步骤 | 动作 | 出处 |
| --- | --- | --- |
| 1 | 紧急修复走 `hotfix/*`，base = `main` | §6.5 |
| 2 | 合入 `main`（由创始人一侧执行） | §6.5 + 2026-12-19 裁决一 |
| 3 | **立即回灌 `next`**（merge `main` → `next`），避免 hotfix 与 `next` 分叉 | §6.5 |
| 4 | 回灌后，引用该 hotfix 的在跑批次必须在批次单里更新 base 说明 | 本协议补充 |

**注意**：§6.5 的回灌动作是 merge，与 §6.1「`next` 禁用 create merge commit」在字面上冲突 → C-8（未在 2026-12-19 三条裁决内，仍待明确），团队不自行解释。

---

## 9. 不碰 main

| 规则 | 内容 | 出处 |
| --- | --- | --- |
| 团队（接手方） | **不直接推 `main`**、不绕过 `next`、**不直接合 `next`**；只提交分支或 PR | §6.2 + 2026-12-19 裁决一 |
| main 定位 | 只做发布口：仅接受 PR、禁 force push、状态检查全绿 | §6.2 |
| 发布 | **`main` 只由我方（创始人一侧）发布**：把 `next` 快进或合并到 `main`，commit message `chore(release): merge next@<sha>` | §6.2 + 2026-12-19 裁决一 |
| 例外 | 仅 `hotfix/*`（base=`main`），且必须回灌 `next` | §6.5 |

**未核**：分支保护是否真的开启，基线文档记 `main` 分支保护 API 返回 403、未能复核，§6 的保护与门禁**仍属文本约定**。

---

## 10. 完整历史构建

| 规则 | 内容 | 依据 |
| --- | --- | --- |
| 必须完整历史 | 渲染批次分支与 CI 构建**必须带完整 git 历史**（`fetch-depth: 0`） | `ci.yml` 注释：「`files[].modified` 取自各附件的最后一次提交时间，需要完整历史」 |
| 原因 | `scripts/build.mjs` 用 `git log --format=@@%cI --name-only -- content/files` 取附件修改时间；检测到浅克隆（`git rev-parse --is-shallow-repository`）时**改走 `loadPreviousFilesModified()` 回退**，即沿用已提交的 `data/files.json` 里的 `modified` | 读 `build.mjs` 源码 |
| 后果 | 浅克隆下重建的 `data/files.json` 可能与完整历史口径不一致，触发 CI「构建产物必须与提交一致」红灯，或让门禁 ④ 判据失真 | 由上两条推出 |
| 本沙箱现状 | `git rev-parse --is-shallow-repository` = `true`（2026-12-19 实查） | 本轮实跑 |

**执行口径**：本地跑 `node scripts/build.mjs` 前先补全历史；本轮**未跑** build（会写 `data/**` 与 `llms.txt`，本任务禁止改动），故「浅克隆实际产出何种差异」标 `[未验]`。

---

## 11. 冲突与待裁决

> 2026-12-19 创始人已裁决 C-1、C-2、C-6、C-7，并明确 §6 归属（C-9 随之关闭）；C-3 按裁决二门禁口径执行，C-5 按实查关闭。**C-4、C-8 未被该轮裁决覆盖，仍待裁决。** 裁决原文与优先级见 `docs/protocol/20261219-founder-rulings.md`。

| # | 冲突 | 状态 / 裁决（2026-12-19） |
| --- | --- | --- |
| **C-1** | 角色映射与 `next` 合并权 | **已裁决（裁决一）**：批次分支/PR 由创始人一侧合并；接手方（团队）只提交分支或 PR，不直接合 `next`；`main` 只由我方发布。 |
| **C-2** | 门禁未齐备是否放行 | **已裁决（裁决二）**：当前批次准入只卡 ② `check-redlines` + ④ 生成物一致 + 视觉验收；① `check-linkage`、③ 契约同文 CI 未就绪，单列「待补、补齐后自动纳入」；明确的是当前可执行集合，不放宽任何判据或阈值。 |
| **C-3** | §6.1 原门禁 ③「产物（APK / dist zip）」未定义 | **按裁决二口径执行**：APK / dist zip **标待补、补齐后自动纳入**；补齐前不占当前批次准入集合，hub 渲染批次按 ④「生成物一致」（`data/**`、`llms.txt` 与 `node scripts/build.mjs` 产出及提交一致）执行。 |
| **C-4** | `deliverables/` 是否入库 | **仍待裁决**。团队暂按「产物放 `deliverables/<批次>/`、不作为规格依据」执行，是否入库待定。 |
| **C-5** | `next` 存在性与文档不符 | **已按实查关闭**：hub 远端 `next` 存在（本轮复核 tip `62afddb`；§6 引用其祖先 `3fa6b02`，§6 正文在两者间未变）；surge 侧 `[未核]`。 |
| **C-6** | 文档分支是否也要 base=`next` | **已对齐**：本协议分支 `docs/render-batch-protocol-founder` 从 `docs/render-batch-protocol@551a0f6` 切出，**PR base=`next`**。 |
| **C-7** | 规格改动的落点 | **已裁决（裁决三）**：next §11.3「必须在 hub main 上改」**作废**；规格改动一律改 `content/entries/**` 并走 PR 进 `next`；`main` 只做发布；`data/` 与 `llms.txt` 仍只能由 `node scripts/build.mjs` 生成，不得手改。 |
| **C-8** | merge commit 口径 | **仍待裁决**（未在 2026-12-19 三条裁决内）；§6.5 回灌 merge 与 §6.1「禁用 create merge commit」的适用范围待创始人明确，团队不自行解释。 |
| **C-9** | `notes-to-team` §六 两版冲突 | **按 §6 归属裁决关闭**：协作机制以 `next@3fa6b02` 的 §6 为准（`3fa6b02` 是当前 `next@62afddb` 的祖先，§6 正文未变）；`docs/handoff-final-20261218@591f0cd` 的 §6 是「权限」章节、属旧版，不再引用，避免两份并存；基线冲突条款以 next 版为准。 |

---

## 12. 最小示例（空壳，不含实测数据）

```
# 批次分支
render/b-20261219-<topic>            # 从 next 切，PR base = next

# 批次单（§6.3 位置）
docs/changes/20261219-<泳道>.md      # 用 docs/collab/render-batch-template.md 填写

# 产物（是否入库待裁决 C-4）
deliverables/<批次>/<产物文件名>

# PR description 第一行（§6.5）
Exclusive-file: <path>

# 合并：仅创始人一侧合并 PR 到 next；团队不直接合 next、不碰 main
```

字段级空壳示例见 `docs/collab/render-batch-template.md` §3。

---

## 13. 本协议的验证与未验

**已核**

- §6 正文在祖先 `3fa6b02` 与当前 `next@62afddb` 上 sha256 一致（文本未变）；§6 归属以 `next@3fa6b02` 的 §6 为准，`docs/handoff-final-20261218@591f0cd` 的 §6 为旧版「权限」、不再引用。
- hub 远端 `next` 当前 tip 为 `62afddb`（`3fa6b02` 是其祖先，§6 文本自该祖先未变）；远端 `render/*` 现有三条、无 `render/b-*`；`deliverables/**` 已入库 285 个文件。
- `next` 上门禁齐备度：② 红线已就绪（6 条静态 + 5 条 v16 视觉机检，会起本地 HTTP + Chrome，依赖浏览器可启动）；④ 生成物一致已就绪（`ci.yml` 的 `Build` + `Verify build output is committed`）；① `check-linkage`、③ 契约同文 CI、§6.1 原 ③ APK/zip 未就绪，均标「待补、补齐后自动纳入」。
- 本分支 `docs/render-batch-protocol-founder` 从 `551a0f6` 切出并已同步 `next@62afddb`，对 `next` 的 diff 仅 3 份 docs，PR base=`next`。
- 本分支 `node scripts/check-redlines.mjs` = **11 PASS / 0 FAIL**（6 条静态 + 5 条 v16 视觉机检；会起本地 HTTP + headless Chrome；只读、不改文件）。
- `build.mjs` / `check-redlines.mjs` 的扫描范围不含 `docs/**`，新增/修改本目录文档不触发生成物变化。
- 本沙箱为浅克隆（`is-shallow-repository = true`）。

**未验**

- 未跑 `node scripts/build.mjs`（会写 `data/**` 与 `llms.txt`，本任务禁止）；浅克隆下生成物差异 `[未验]`。
- 未跑 ① `check-linkage`、③ 契约同文 CI（脚本/CI 在 `next` 上不存在）。
- 视觉验收不在本轮纯文档改动范围，未验。
- surge 侧全部事实 `[未核]`（本沙箱无 surge 仓库）。
- `main` / `next` 分支保护实际状态 `[未核]`（基线文档记 API 403）。
- 未做任何合并、未推 `main`、未改冻结值。
