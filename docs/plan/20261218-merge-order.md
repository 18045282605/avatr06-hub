# 合并顺序草案（2026-12-18 收口包 v0 · 未执行）

**性质**：草案。本文件不执行任何合并、不改 main、不 rebase、不 force push。
**方法**：`git merge-tree --write-tree --name-only <A> <B>`（git 2.47.3，只算树、不落工作区）；门禁用 `node scripts/check-redlines.mjs`、`node scripts/check-visual-gates.mjs`（node v22.23.4）。
**时点**：hub `main=fbddf16`、surge `main=da5edda`；本轮收口分支 `chore/consolidation-v0`（hub 基于 `2cb0c2d`，surge 基于 `5b899a2`）。
**对账更新（2026-12-18）**：H5 tip `bf6f332` → `b17bdad`，H12 tip `a361b27` → `157f990`（按远端实际刷新）；其余 tip 未变。

---

## 裁决 · 2026-12-18：surge 联动基线冻结（用户裁决）

**决定**：以下三项**冻结**，既不关闭也不合入，等 r3 原始件到齐后再裁基线：

| 对象 | 仓库 | tip | 动作 |
| --- | --- | --- | --- |
| PR#1 / `feat/linkage-sync` | surge | `65caf75` | **不关、不合**（保持 draft 现状） |
| PR#5 / `feat/linkage-sync` | hub | `b17bdad` | **不合**（PR 保持 OPEN） |
| 联动基线二选一（surge 实现 vs hub 契约） | — | — | 暂不裁 |

- **冻结原因**：等 **r3 实车原始证据**（`probe/evidence/pending-oncar-20261218.md` 的 A 组 8 项）到齐后再定基线，避免在没有原始件的情况下按二手结论选边。
- **解冻条件**：r3 8 项原始件（A1–A8）全部入库并复核通过；解冻后第一件事是裁"联动基线以哪侧为准"，再决定 PR#1 关闭/合并与 PR#5 的合并方式。
- **冻结期间**：H5、H12、S6、S7 四步一律不执行；其余步骤（H1–H4、H6–H11、S1–S5、S8–S9）不受影响。
- **影响**：`review/pr5-linkage-fix`（H12）、`feat/lean-linkage` 与 `feat/linkage-sync` 的 15 文件冲突（S7）都随基线冻结一起挂起，不单独推进。

---

## 0. 三类冲突根因（几乎所有冲突都来自这三处）

| 根因 | 表现 | 处置原则 |
| --- | --- | --- |
| **规格正文同一文件多线改** | `content/entries/remote-screen/fs-info-layer.md`（D-32 §4.10 vs 7 联动条款） | 人工取并集，不允许"整文件取一侧" |
| **生成物** | `data/entries.json`、`data/entries.jsonl`、`data/files.json`、`data/index.json`、`data/manifest.json`、`llms.txt` | **一律不合生成物**：合并时 `git checkout --ours data llms.txt`，随后跑 `node scripts/build.mjs` 统一重建，只提交重建结果 |
| **render/surge/info/*.js 多线改** | `config.js` / `lane.js` / `ring.js` / `main.js` / `runtime.js` / `signal.js` / `vehstate.js` | 按"后合并者负责兼容"排序，冲突时以最新功能线为准，再补另一线的参数 |

---

## 1. hub 合并顺序

| 步 | 分支 | tip | 对 main 冲突 | 与前置步骤的冲突（实测） | 门禁 |
| --- | --- | --- | --- | --- | --- |
| H1 | `spec/d32-sr-overlay`（已含 `spec/info-layer-v16`，后者是其祖先） | `2cb0c2d` | **0** | — | `check-redlines` **8 PASS / 3 FAIL**；`check-visual-gates` **2 PASS / 3 FAIL** |
| H2 | `chore/consolidation-v0`（本轮） | 本分支 | 0（H1 之后为快进） | — | 同 H1（**与基线逐项一致**，见 §3） |
| H3 | `lab/day-bg-v2` | `0d522b5` | 0 | 0 | 仅 `docs/qa/**` + 样张，未跑门禁（不涉 render/content） |
| H4 | `feat/aplus-code-layer` | `46e3ff8` | 0 | 与 H1 **0** 冲突（只加 `deliverables/d32-v16-ab/`） | 未跑（纯交付目录） |
| H5 | `feat/linkage-sync`（PR#5）**⛔ 冻结** | `b17bdad` | 0 | 与 H1 **7 文件冲突**：`fs-info-layer.md` + 5 个 `data/*` + `llms.txt`；与 H2 在 `docs/vehstate-linkage-contract-v2.md` **add/add** | **冻结：等 r3 8 项原始件到齐再裁基线，不执行**；分支自带 `check-linkage.mjs` 35/35 PASS |
| H6 | `feat/ideas-p1`（已含 `ideas-p0`） | `331d110` | 0 | 与 H1 **7 文件冲突**（同 H5 的 `fs-info-layer.md` + 生成物） | 分支自带 `check-ideas-p0/1.mjs` 20/20、22/22 |
| H7 | `render/film-info-unify` | `66c4ea4` | 0 | 0 | 未跑（render 线无 gate 脚本） |
| H8 | `fix/d18-align` | `c5af926` | 0 | 与 H7 **1 文件**：`render/surge/info/ring.js` | 未跑 |
| H9 | `render/lane-arrow-v3` | `70afc62` | 0 | 与 H7 **2 文件**：`lane.js`、`ring.js` | 分支自带 `check-lane-arrow-v3.mjs` 25/25 |
| H10 | `render/film-lanes`（**暂缓**） | `b4c3517` | 0 | 与 H7 **3 文件**：`info/config.js`、`info/lane.js`、`surge/main.js` | 未跑；先由人确认是否已被 H7 覆盖，否则整支丢 |
| H11 | `ci/redlines-gate-v2`（**暂缓**） | `eaddbf7` | **6 文件**：`data/entries.json`、`data/files.json`、`data/index.json`、`data/manifest.json`、`llms.txt`、`scripts/check-redlines.mjs`（add/add） | — | 未跑；需先裁决"机器 token 移到 sidecar"是否采纳 |
| H12 | `review/pr5-linkage-fix`（**不合，改补丁**）**⛔ 冻结** | `157f990` | 0 | 与 H5 **10 文件冲突**：`docs/vehstate-linkage-contract-v2.md`、`deliverables/linkage/*`、`render/surge/info/{config,main,runtime,signal,vehstate}.js`、`scripts/check-linkage.mjs` | **随 H5 冻结挂起**；解冻后仍建议改补丁 |
| — | `feat/ideas-p0`、`ci/redlines-gate`、`content-entries-fix(-2)`、`p3/info-layer-v10.1`、`p3-edge-cases`、`local/info-layer-v14`、`spec/info-layer-v14-local`、`fix/spec-writeback`、`handoff/v8-review-20261217` | — | 已合/被覆盖 | — | **不合**，归档（见 `docs/branches/20261218-branch-inventory.md`） |

**H1 必须先于 H5/H6**：`spec/d32-sr-overlay` 是 `content/entries/remote-screen/fs-info-layer.md` 的当前最完整版本（v15 + v16 + D-32）；反过来先合 H5/H6 会让 D-32 章节整段被顶回旧文本。

**H5 的生成物处置（解冻后适用）**：`git merge --no-commit` 后 `git checkout --ours data llms.txt` → 解 `fs-info-layer.md` → `node scripts/build.mjs` → 只提交重建后的 `data/`、`llms.txt`。**不要**把两侧生成物一起合。

**H12 为什么不整支合（解冻后仍成立）**：`review/pr5-linkage-fix` 与 `feat/linkage-sync` 分叉于同一诉求（PR#5 修订），10 个文件全冲突，说明两条线各自改过同一批文件。合并等于重写；建议解冻后以 `b17bdad` 为基线，把它的独有改动重做成一个补丁 PR，落在 H5 之后。

## 2. surge 合并顺序

**前提**：surge `main=da5edda` 只有 `_cardwall/` + `src/` 旧骨架，**自 init 起零合并**。所以 S1 不是增量，是第一次结构性落地。

| 步 | 分支 | tip | 对 main 冲突 | 与前置步骤冲突（实测） | 备注 |
| --- | --- | --- | --- | --- | --- |
| S1 | `feat/overlay-ui`（⊃ `feat/overlay-proto`） | `284f4c3` | 0 | — | 带 `overlay-proto/evidence/` 20 件模拟器证据；`overlay-proto` 不必单独合 |
| S2 | `feat/readonly-probe` | `5b899a2` | 0 | 与 S1 **0** | 带 `probe/` 全套 + 3 组模拟器证据 |
| S3 | `chore/consolidation-v0`（本轮） | `a8a44ff` | 0 | 与 S1 **0**、与 S2 **0** | 契约镜像 + `probe/evidence/README.md` |
| S4 | `feat/single-apk-plan` → `feat/single-apk-p0` | `43f25d1` → `ef04d8d` | 0 | 0 | 先文档后代码 |
| S5 | `feat/lean-ui` | `bab67d0` | 0 | 0 | 主屏精简 |
| S6 | `feat/linkage-sync`（PR#1）**⛔ 冻结** | `65caf75` | 0 | 与 S3 **1 文件 add/add**：`docs/双屏联动契约_VehState_v2.md` → 解冻后取 **S3 版本（v2.1 正文）**，对方旧 15/15 文本丢弃 | **不关、不合，保持 draft；等 r3 8 项原始件到齐再裁基线** |
| S7 | `feat/lean-linkage` **⛔ 冻结（仅联动基线部分）** | `1def5cd` | 0 | 与 S6 **15 文件冲突**：`single-apk/**`（`AndroidManifest.xml`、`HomeActivity.kt`、`OverviewActivity.kt`、`VehBus.kt`、2 个 AIDL、`ClusterService.java`、`ClusterStateCache.java`、`ClusterStateClient.java`、`vehstate/VehState.java` 等） | **随 S6 冻结挂起**；解冻后需人工合并，建议代码以本步为准、`docs/` 取并集 |
| S8 | `trae/infolayer-p0-fix` → `trae/infolayer-live-blocks` → `trae/infolayer-settings` → `trae/door-speedlimit-switch` | 见清单 | 均 0 | 互为并行线，顺序未验 | `settings` 与 `door-speedlimit` 是否已被 lean-ui/lean-linkage 收敛**未确认**，合前先比 |
| S9 | `docs/ideas-v0.2` | `c5b1d5b` | 0 | 0 | 纯文档 |

**S6/S7 冻结**：surge PR#1 不关不合、hub PR#5 不合；解冻前不执行 S6/S7，也不做任何"以哪侧为基线"的裁决（见顶部裁决块）。

## 3. 门禁结果（本轮实测，非引用）

| 对象 | `check-redlines.mjs` | `check-visual-gates.mjs` |
| --- | --- | --- |
| `origin/main`（fbddf16） | **5 PASS / 0 FAIL**（5 条规则版） | 脚本不存在（Node 直接报错） |
| `origin/spec/d32-sr-overlay`（2cb0c2d，H1 基线） | **8 PASS / 3 FAIL**（11 条规则版） | **2 PASS / 3 FAIL** |
| `chore/consolidation-v0`（本轮） | **8 PASS / 3 FAIL** | **2 PASS / 3 FAIL** |

- 3 条 FAIL 逐项一致，且与 `docs/changes/20261218-sr-overlay.md` 记录相同：
  1. `7. v16 发丝线（y=172 / luma≤60 / 扣背景局部线宽≤1px）`
  2. `9. v16 y≥210 无正文镜像（因果：开/关倒影差值）`
  3. `11. v16 D-13 / D-16 模式色常驻（B5：背景 / 模式标固定色相 / 其余 UI 分项）`
- **结论**：本轮改动（复制交付目录 + 文档）**未新增任何门禁失败**；但这 3 条 FAIL 是规格线既有状态，随 H1 一起进 main。**H1 合并前必须裁决**：接受既有 3 FAIL 并在 CI 标 known-fail，还是先修再合。否则 main 的 CI 会从"5 PASS/0 FAIL"变成"8 PASS/3 FAIL"。
- 未跑：`node scripts/build.mjs`（会写 `data/`、`llms.txt`，本轮按纪律不动生成物）；`check-linkage.mjs`、`check-ideas-*`、`check-lane-arrow-v3` 只在各自分支上，本轮未跨分支执行。

## 4. 冻结值核对

- 本分支 `git status` 只含 `deliverables/sr-overlay-v2/**`、`docs/**`；**不含 `content/`、`render/`、`scripts/`、`data/`、`llms.txt`** → 4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧未被本分支触及。
- 冻结值在库内位置（供复核）：`content/entries/hmi/hmi-nav-signal-contract.md:25`、`content/entries/remote-screen/nocturne-spec.md:36,42`、`content/entries/remote-screen/fs-surge-film.md:165`。
