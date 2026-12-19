# 渲染批次协作协议（创始人主控 · 团队跑渲染）

> ## 状态：草案（2026-12-19）
>
> - **本版为草案**：权威协作口径以**创始人 PR 到 `next` 的版本**为准；创始人 PR 合入后，本文件与 `docs/collab/render-batch-template.md` 即以该版为准，避免两个版本并存。
> - **§6 权威出处**：`next@3fa6b025a7ae8d51b1495886d1422be4ac42aac8` 的 `docs/handoff/20261218-to-team.md` §6「协作机制」。`docs/handoff-final-20261218@591f0cd` 里的 §6（权限）为**旧版，本草案不再引用**。
> - **已定三条（创始人裁定，2026-12-19）**
>   1. **合并权归创始人**：团队只提分支 / PR，**不直接合 `next`**；`main` 只由创始人发布。
>   2. **批次准入**暂卡 ② redlines + ④ 生成物一致 + 视觉验收；① ③ 标「**待补，补上自动纳入**」。
>   3. **规格**只改 `content/entries/**` 并 PR 进 `next`；`main` 只发布；`data/` 与 `llms.txt` 仍只由 `node scripts/build.mjs` 生成。
> - **冲突状态**：上一提交 `551a0f6` 列出的 9 处冲突中，**C-1 / C-2 / C-3 / C-7 / C-9 已由上述三条解决或作废**；**C-4**（`deliverables/` 是否入库）、**C-6**（文档分支基线）、**C-8**（merge commit 口径）**仍待创始人 PR 明确**。本状态块优先于正文 §11 的对应条目。
> - **口径提示（不自行裁定）**：已定第 2 条的「④ 生成物一致」与 §6.1 原文编号（③ 构建产物一致性 / ④ 契约同文）不一致；本草案照录创始人裁定，**不自行对齐编号**，待创始人 PR 明确。

> **性质**：把 `docs/handoff/20261218-to-team.md` §6「协作机制」落到「创始人主控、团队跑渲染」这一具体场景的执行协议。
> **不改 §6**：本协议**不修改、不重定义** §6 的任何条款；凡与 §6 或其他既有文档冲突处，一律进 §11「冲突与待裁决」，由创始人裁决，团队不自行裁定。
> **本分支**：`docs/render-batch-protocol`，从 `docs/handoff-final-20261218@591f0cddd202b32e7f4b353de80a1539962d7970` 切出；未动 `main`、未合并任何分支。
> **本轮只新增两份文档**：`docs/collab/render-batch-protocol.md`（本文件）、`docs/collab/render-batch-template.md`。未改 `content/entries/**`、`data/**`、`llms.txt`。

---

## 0. 出处与核实

| 项 | 事实 | 核实方式 |
| --- | --- | --- |
| §6 正文出处 | hub `next@3fa6b025a7ae8d51b1495886d1422be4ac42aac8` 的 `docs/handoff/20261218-to-team.md` §6「协作机制（接手方 + 当前方 共享执行）」 | `git show origin/next:docs/handoff/20261218-to-team.md` |
| §6 正文一致性 | 同一 §6 正文在 `docs/handoff-20261218@10c4176`、`docs/consolidation-4981126@9025341` 上 sha256 一致：`859cc5ddb0063ff0a371167e8609121be7fb8af3b29b3f3da0f2794e9021693f` | 逐分支取 §6 段 `sha256sum`（本轮实算） |
| 基线分支状态 | `docs/handoff-final-20261218@591f0cd` 的同文件 **§6 是「权限」，没有「协作机制」**；其禁止双写清单在 §10.3（next 上为 §11.3） | `git show 591f0cd:... \| grep '^## '` |
| 整文件 sha256 | 基线 `5c0f7659893e359dd7368d98e762e042c956d1931a3ee77e747bf08b90fc5426`；next `c795256b58215a1f3ba3f9792724af1e68403f47492ce769f169bcfb0833755c` | 本轮实算 |
| 整合交接单 | `docs/handoff/20261218-team-consolidated.md`，sha256 `7cd11dd3c3ff929a08d36a7fcc2dc41210b41ff328236f90d925c9b24c38a644`；该文件**只在基线分支上，next 上没有** | `git show` + `git cat-file -e` |
| 冻结值 | 不在本协议复述；以 `to-team` §7（基线）/ §8（next）的表与 `content/entries/remote-screen/fs-info-layer.md` 正文为准 | 同上 |
| 本轮实跑门禁 | 基线上 `node scripts/check-redlines.mjs` = **5 PASS / 0 FAIL**（脚本无任何写操作，只读） | 本轮实跑 |
| 生成物影响 | `scripts/build.mjs` 只读 `content/entries/**` 与 `content/files/**`；`check-redlines.mjs` 只扫 `content/entries/**`、`content/files/**`、`data/**`、`llms.txt`、`render/**`。新增 `docs/**` 文档**不触发**生成物变化 | 读脚本源码（`ENTRIES_DIR` / `FILES_DIR` / `walkFiles` 调用点） |

> **未核**：surge 侧仓库不在本沙箱，本协议所有 surge 相关表述均引自 hub 侧文档，标 `[未核]`。

---

## 1. 角色边界

§6 用的是「接手方 / 当前方」两个角色；本场景用「创始人 / 团队」。映射关系本身 §6 没有定义，见 §11 冲突 C-1。

| 角色 | 职责（创始人主控口径） | 不做 |
| --- | --- | --- |
| **创始人** | ① 定规格与验收口径；② 排批次优先级；③ 合入 `next`；④ 发布（`next` → `main`） | 不代跑渲染、不代写批次单 |
| **团队** | ① 渲染执行（出片/样张/度量）；② 验收（自测 + 门禁 + 证据）；③ 实车包（可上车的产物与执行包） | 不碰 `main`、不改规格真源、不自行裁决 §11 冲突、不改冻结值 |

**硬边界（团队侧）**

- 不推 `main`、不绕过 `next`（§6.2「接手方不直接推 main」）。
- 不手改 `data/**` 与 `llms.txt`；生成物只能由 `node scripts/build.mjs` 重建（整合交接单 §7）。
- 不手改 `content/entries/**`；规格改动只走 PR（见 §6）。
- 不改冻结值；不改时间轴与事件包络来换观感。
- 不把模拟器/开发机结论写成实车结论；没实测的一律标 `[未验]`（整合交接单 §6.3 / §7）。

---

## 2. 分支与命名

| 项 | 规则 | 出处 |
| --- | --- | --- |
| 批次分支名 | `render/b-YYYYMMDD-<topic>`（例：`render/b-20261219-<topic>`） | 本协议新增（§6 未规定批次分支命名） |
| 从哪切 | **`next`** | §6.1「接手方所有 PR base 设为 `next`」 |
| PR base | `next` | §6.1 |
| 合并方式 | squash / rebase merge；**禁用 create merge commit** | §6.1 |
| 紧急修复 | `hotfix/*`，base=`main`，合入后立即回灌 `next` | §6.5 |
| 文档分支 | 本协议分支按创始人指令从 `docs/handoff-final-20261218@591f0cd` 切，**未走 `next`** | 见 §11 冲突 C-6 |

**现状核对（2026-12-19 `git ls-remote --heads origin` 实查）**

- hub 远端已有 `next` = `3fa6b025a7ae8d51b1495886d1422be4ac42aac8`。
- 远端现有 `render/*`：`render/film-info-unify@66c4ea4`、`render/film-lanes@b4c3517`、`render/lane-arrow-v3@70afc62`；**无 `render/b-*`**，命名空间空闲。
- 基线文档 `20261218-reconciliation.md` §0.3 记「两仓远端均不存在 `next` 分支」——**与当前实查不符**（hub 已有），见 §11 冲突 C-5。

---

## 3. 输出位置

| 产物 | 位置 | 出处 / 约束 |
| --- | --- | --- |
| 批次单 | `docs/changes/YYYYMMDD-<泳道>.md` | §6.3 原文 |
| 批次单模板 | `docs/collab/render-batch-template.md` | 本协议新增 |
| 渲染产物（成片 / 样张 / 度量） | 沿用仓库现状 `deliverables/<批次或泳道>/` | **是否入库存在冲突**，见 §11 冲突 C-4 |
| 证据 | 随批次单给仓库相对路径；**实车证据与模拟器/开发机证据严格分开，不得混引** | 整合交接单 §6.3 |
| 生成物 | `data/**`、`llms.txt`，**只由 `node scripts/build.mjs` 生成** | 整合交接单 §3.1 / §7 |

**`deliverables/` 口径冲突（不自行裁定）**：next 的 `notes-to-team` §六 #7 写「`deliverables/` 下产物**不入库**、不作为真源」；但 next 上 `deliverables/**` 实有 **195 个文件已入库**（基线上为 3 个 .md）。整合交接单 §3.1 的措辞是「只作产物，不入真源、不作为规格依据」。三者口径不一致 → C-4。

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

## 5. 四道门禁

**§6.1 原文口径（任一项红灯，PR 不可合）**

| # | 门禁 | §6.1 原文 |
| --- | --- | --- |
| ① | 联动 | `scripts/check-linkage.mjs`（hub）或 surge 侧联动门禁脚本（待补） |
| ② | 红线 | `scripts/check-redlines.mjs`（hub）或等价红线门禁 |
| ③ | 产物一致性 | CI 成功产出 APK / dist zip，SHA256 上传到 PR comments |
| ④ | 契约同文 | 两仓同名契约文件 sha256 一致（见 §6.4） |

**齐备度实查（hub `next@3fa6b02`，2026-12-19）**

| # | 现状 | 结论 |
| --- | --- | --- |
| ① | `next` 的 `scripts/` 下**无** `check-linkage.mjs`（该脚本只存在于 `feat/linkage-sync`） | **未齐备** |
| ② | `next` 有 `scripts/check-redlines.mjs`，且 `.github/workflows/ci.yml` 有 `Check project redlines` 步骤；本轮在基线实跑 5 PASS / 0 FAIL | **齐备** |
| ③ | `ci.yml`（73 行，单 job `build`）只构建 `data/` + `llms.txt` 并上传 artifact `build-data`；**无 APK / dist zip，无 PR comments 上传** | **未齐备** |
| ④ | 两仓均无 `scripts/check-contract-sync.mjs`、无 `contract-sync` job；`ci.yml` 全文无 contract / apk / zip / comment 相关步骤 | **未齐备** |

**执行口径（不改 §6.1 定义）**

- 门禁定义以 §6.1 为准，团队**不得**把 ③ 改写成「上传 `build-data` artifact 即可」。
- 门禁未齐备期间，批次单必须如实写「该门禁未齐备 / 未跑」，**不得**写成已过；是否放行由创始人裁决（C-2）。
- ③ 对渲染批次的「产物」到底指什么（成片 mp4 / 样张 PNG / dist zip），§6 未定义 → C-3。

---

## 6. 规格变更走 `content/entries/**` PR

| 规则 | 内容 | 出处 |
| --- | --- | --- |
| 唯一事实来源 | `content/entries/**` 是规格唯一真源；`deliverables/**` 不作为规格依据 | 整合交接单 §3.1 |
| 改动方式 | 只走 PR，不在批次分支里顺手改 | §6.5 单写原则 |
| 禁止双写 | `content/entries/remote-screen/fs-info-layer.md` 在禁止双写清单内 | next §11.3 / 基线 §10.3 |
| 生成物 | 改完 `content/entries/**` 必须跑 `node scripts/build.mjs` 重建并提交 `data/**`、`llms.txt`；CI 有「构建产物必须与提交一致」硬校验 | `ci.yml` + `check-redlines.mjs` 规则 4 |
| 冻结值 | 冻结值不改；规格 PR 里出现冻结值改动即视为破坏性变更，必须在批次单第 4 项声明 | to-team §7（基线）/ §8（next） |

**冲突提示**：next §11.3 对 `fs-info-layer.md` 写「规格改动**必须在 hub main 上改**」，与 §6.1「base=`next`」及本协议「不碰 main」不一致 → C-7。

---

## 7. 同一文件不双写

| 规则 | 内容 | 出处 |
| --- | --- | --- |
| 单写声明 | PR description **第一行**注明 `Exclusive-file: <path>`；多个文件逐一列出 | §6.5 |
| 动前检查 | `git log -1 --author=<对方> <path>` 看对方最近是否刚改过 | §6.5 |
| 冲突处理 | 双方都要动同一文件时，**先在 issue 里协调再动手** | §6.5 |
| 禁止双写清单 | 保持权威，见 next §11.3 / 基线 §10.3：契约文件、`content/entries/remote-screen/fs-info-layer.md`、`render/surge/info/config.js`、surge `overlay-proto/src/**` | §6.5 指向 §11.3 |

---

## 8. 热点文件 hotfix 回灌

| 步骤 | 动作 | 出处 |
| --- | --- | --- |
| 1 | 紧急修复走 `hotfix/*`，base = `main` | §6.5 |
| 2 | 合入 `main` | §6.5 |
| 3 | **立即回灌 `next`**（merge `main` → `next`），避免 hotfix 与 `next` 分叉 | §6.5 |
| 4 | 回灌后，引用该 hotfix 的在跑批次必须在批次单里更新 base 说明 | 本协议补充 |

**注意**：§6.5 的回灌动作是 merge，与 §6.1「`next` 禁用 create merge commit」在字面上冲突 → C-8，团队不自行解释。

---

## 9. 不碰 main

| 规则 | 内容 | 出处 |
| --- | --- | --- |
| 团队 | **不直接推 `main`**、不绕过 `next` | §6.2 |
| main 定位 | 只做发布口：仅接受 PR、禁 force push、状态检查全绿 | §6.2 |
| 发布 | 由创始人把 `next` 快进或合并到 `main`，commit message `chore(release): merge next@<sha>` | §6.2 |
| 例外 | 仅 `hotfix/*`（base=`main`），且必须回灌 `next` | §6.5 |

**未核**：分支保护是否真的开启，基线文档记 `main` 分支保护 API 返回 403、未能复核，§6 的保护与门禁**仍属文本约定**。

---

## 10. 完整历史构建

| 规则 | 内容 | 依据 |
| --- | --- | --- |
| 必须完整历史 | 渲染批次分支与 CI 构建**必须带完整 git 历史**（`fetch-depth: 0`） | `ci.yml` 注释：「`files[].modified` 取自各附件的最后一次提交时间，需要完整历史」 |
| 原因 | `scripts/build.mjs` 用 `git log --format=@@%cI --name-only -- content/files` 取附件修改时间；检测到浅克隆（`git rev-parse --is-shallow-repository`）时**改走 `loadPreviousFilesModified()` 回退**，即沿用已提交的 `data/files.json` 里的 `modified` | 读 `build.mjs` 源码 |
| 后果 | 浅克隆下重建的 `data/files.json` 可能与完整历史口径不一致，触发 CI「构建产物必须与提交一致」红灯，或让门禁 ③ 判据失真 | 由上两条推出 |
| 本沙箱现状 | `git rev-parse --is-shallow-repository` = `true`（2026-12-19 实查） | 本轮实跑 |

**执行口径**：本地跑 `node scripts/build.mjs` 前先补全历史；本轮**未跑** build（会写 `data/**` 与 `llms.txt`，本任务禁止改动），故「浅克隆实际产出何种差异」标 `[未验]`。

---

## 11. 冲突与待裁决（团队不自行裁定）

| # | 冲突 | 双方原文 | 阻塞影响 | 团队建议 |
| --- | --- | --- | --- | --- |
| **C-1** | 角色映射未定义 | §6 用「接手方 / 当前方」；本场景用「创始人 / 团队」。§6.1 写「**接手方对 `next` 有合并权**，不必等当前方审批」，§6.2 写「**当前方**每天或每批一次把 `next` 合并到 `main`」 | 「创始人合 `next` + 发布」与 §6.1「接手方有 `next` 合并权」不一致；不定义映射则合入权归属不明 | 请创始人指定：创始人 = §6 的哪一方？`next` 合并权归创始人独占还是仍按 §6.1 归接手方？ |
| **C-2** | 门禁未齐备是否放行 | §6.1「任一项红灯，PR 不可合」；但 ①③④ 在 `next` 上均未齐备（见 §5 实查） | 严格按 §6.1 则任何批次 PR 都不可合；不按则等于自行放宽 §6 | 请创始人裁决：未齐备期间是「按 §6.1 阻塞」还是「允许带 `[未齐备]` 标注放行」？ |
| **C-3** | 门禁 ③ 的「产物」未定义 | §6.1 ③「CI 成功产出 **APK / dist zip**，SHA256 上传到 PR comments」；hub CI 实际只产出 `data/` + `llms.txt`（artifact `build-data`） | 渲染批次没有 APK；不定义则 ③ 无法执行 | 请创始人定义渲染批次的产物形态与上传方式（成片 / 样张 / dist zip？PR comments 还是 artifact？） |
| **C-4** | `deliverables/` 是否入库 | next `notes-to-team` §六 #7「`deliverables/` 下产物**不入库**」；next 实际已入库 **195** 个文件；整合交接单 §3.1「只作产物，不入真源」 | 渲染产物放哪、是否入库无定论 | 请创始人裁决；团队暂按「产物放 `deliverables/<批次>/`、不作为规格依据」执行，是否入库待定 |
| **C-5** | `next` 存在性与文档不符 | 基线 `20261218-reconciliation.md` §0.3：「两仓远端均**不存在** `next` 分支」；2026-12-19 `ls-remote` 实查 hub 已有 `next@3fa6b02` | 协议要求「从 `next` 切」，须确认 `next` 是正式集成分支 | 建议以实查为准更新该记录；surge 侧是否有 `next` **`[未核]`** |
| **C-6** | 文档分支是否也要 base=`next` | §6.1「接手方所有 PR base 设为 `next`」；本协议分支按指令从 `docs/handoff-final-20261218@591f0cd` 切 | 若 §6.1 无例外，本分支不合规 | 请创始人确认：纯文档分支是否豁免？若不豁免，本分支需重切或另开 |
| **C-7** | 规格改动的落点 | next §11.3 对 `fs-info-layer.md`：「规格改动**必须在 hub main 上改**」；§6.1「base=`next`」；本协议「不碰 main」 | 规格 PR 到底 base 哪里 | 请创始人裁决；团队在裁决前**不动** `content/entries/**` |
| **C-8** | merge commit 口径 | §6.1「`next` 允许 squash / rebase merge；**禁用 create merge commit**」；§6.2 commit message `chore(release): merge next@<sha>`（形态像 merge commit）；§6.5 回灌是「merge `main`→`next`」 | 「禁用 merge commit」约束的是 PR→`next` 还是 `next`→`main`、回灌是否豁免，均不明 | 基线 `reconciliation` §0.3 已提出同一问题；请创始人明确约束对象 |
| **C-9** | `notes-to-team` §六 两版冲突 | 基线版 5 条，其中 #2「分支从 **main** 起…**main 由当前团队合**」；next 版 7 条，其中 #2「接手方 PR base = **`next`**（不直接碰 main）」 | 基线版与 §6.1 直接冲突 | 建议以 next 版为准（与 §6 同源同次提交），请创始人确认 |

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
```

字段级空壳示例见 `docs/collab/render-batch-template.md` §3。

---

## 13. 本协议的验证与未验

**已核（本轮实查）**

- §6 正文出处与三处 sha256 一致；基线分支无 §6「协作机制」这一事实。
- hub 远端 `next@3fa6b02` 存在；远端 `render/*` 现有三条、无 `render/b-*`。
- `next` 上四道门禁的齐备度（①③④ 未齐备、② 齐备）。
- 基线 `node scripts/check-redlines.mjs` = 5 PASS / 0 FAIL（只读脚本）。
- `build.mjs` / `check-redlines.mjs` 的扫描范围不含 `docs/**`，新增本目录文档不触发生成物变化。
- 本沙箱为浅克隆（`is-shallow-repository = true`）。

**未验**

- 未跑 `node scripts/build.mjs`（会写 `data/**` 与 `llms.txt`，本任务禁止）；浅克隆下生成物差异 `[未验]`。
- 未跑 ① 联动门禁、③ 产物门禁、④ 契约同文门禁（脚本/CI 在 `next` 上不存在）。
- surge 侧全部事实 `[未核]`（本沙箱无 surge 仓库）。
- `main` / `next` 分支保护实际状态 `[未核]`（基线文档记 API 403）。
- 未做任何合并、未推 `main`、未改冻结值。
