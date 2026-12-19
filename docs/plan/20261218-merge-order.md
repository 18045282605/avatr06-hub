# 合并顺序草案（2026-12-18 收口包 v0 · 未执行）

**性质**：草案。本文件不执行任何合并、不改 main、不 rebase、不 force push。
**方法**：`git merge-tree --write-tree --name-only <A> <B>`（git 2.47.3，只算树、不落工作区）；门禁用 `node scripts/check-redlines.mjs`、`node scripts/check-visual-gates.mjs`（node v22.23.4）。
**时点**：hub `main=fbddf16`、surge `main=da5edda`；本轮收口分支 `chore/consolidation-v0`（hub 基于 `2cb0c2d`，surge 基于 `5b899a2`）。
**对账更新（2026-12-18）**：H5 tip `bf6f332` → `b17bdad`，H12 tip `a361b27` → `157f990`（按远端实际刷新）；**终裁后 H5 基线 tip 更新为 `0da48f9`（`b17bdad` 为前序）**；其余 tip 未变。

---

## 裁决 · 2026-12-18（终裁）：契约权威 + 实现基线 + 冻结收窄

> 本节替代上一版"surge 联动基线冻结"块。上一版以 r3 原始件为解冻前置的口径作废。

| # | 事项 | 裁决 | 落地说明 |
| --- | --- | --- | --- |
| 1 | 契约权威 | **hub `docs/vehstate-linkage-contract-v2.md` 的 v2.1 正文为唯一权威**（两仓 `BODY-SHA256` 已一致 `2b32047e…30a9abc`） | "以哪侧契约为准"**结项，不再讨论**；surge 镜像只做逐字同步 |
| 2 | 实现基线 | **hub `feat/linkage-sync@0da48f9` + `review/pr5-linkage-fix@157f990` 的 P0/P1 代码修复**（`b17bdad` 为前序） | `0da48f9` = `b17bdad` + v2.1 头部同步 + `vehstate.js` linkSettings 投影 + `check-linkage.mjs` 25 行，同线前进；P0/P1 六项：自动初始化、形态迁移、余风包络、唤醒预淡、告示牌交叉淡变、stale 回闪；**不整支合 `review/pr5-linkage-fix`**，**契约文件不整份取**（见落地提示） |
| 3 | surge PR#1 | **不关、不合，转只读参考** | `feat/linkage-sync@65caf75` 仅作对照，S6 不再作为合并步骤 |
| 4 | 冻结范围 | **收窄为两条：① 不合入 main；② 两仓 linkage 分支不互合** | 其余解冻；r3 原始件降为证据留档缺口（P1 跟踪），**不再阻塞基线** |
| 5 | 解冻后第一步 | 出**只读清单**：surge 线相对 hub 基线的独有提交与文件，逐条给 cherry-pick / 丢弃建议 | 已出：`docs/plan/20261218-surge-only-inventory.md`（只列不改） |

**收窄后的冻结对象**：

| 对象 | 仓库 | tip | 处置 |
| --- | --- | --- | --- |
| `feat/linkage-sync`（PR#5） | hub | `0da48f9`（前序 `b17bdad`） | **不合入 main**；实现基线已定（见第 2 条） |
| `review/pr5-linkage-fix` | hub | `157f990` | **不整支合**；只取 P0/P1 修复补到基线 |
| `feat/linkage-sync`（PR#1） | surge | `65caf75` | **不关、不合，只读参考**（PR 保持 draft） |
| `feat/lean-linkage` | surge | `1def5cd` | **不合入 main**；不与 hub 基线互合 |

- **解冻条件**：仅两条冻结的解除需用户另行裁决——（a）何时把联动实现合入 main；（b）是否让两仓 linkage 分支互合。**r3 原始件不再是解冻前置**；r3 缺口按 P1 在 surge `probe/evidence/pending-oncar-20261218.md` 跟踪。
- **冻结期间**：H5、H12、S6、S7 四步不合入 main；其余步骤（H1–H4、H6–H11、S1–S5、S8–S9）不受影响。
- **落地规则（已拍，执行时照此）**：
  - **实现基线 = `0da48f9`**（前序 `b17bdad`）：`0da48f9` = `b17bdad` + v2.1 文件头 + `vehstate.js` linkSettings 投影 + `check-linkage.mjs` 25 行（12-18 20:47，`fix(linkage): 补齐 linkSettings 投影边界与契约 v2.1 头部同步`），同一条线的前进，基线停在 `0da48f9`。
  - **`157f990` 只取 P0/P1 代码修复，契约文件不整份取**。其契约正文（`## 1.` 起 sha 前缀 `97af45ee…`、151 行）与 v2.1 权威（`eb399f29…`、104 行）不同；行为条款（余风包络、告示牌交叉淡变、唤醒预淡、stale 不回闪）**逐个 diff**，只并入 PR#5 代码实际依赖的那些，在 hub 以 v2.1 正文为底追加并重算 `BODY-SHA256`；**diff 清单附在 PR 里**，不得整份覆盖 v2.1。
  - **`deliverables/linkage/**` 样张、`gate-linkage.*`、`metrics-linkage.json` 随补丁一起取**，作为验收工具与证据；若它们带入新判据，**单独列出**，不许顺手加红线。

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
| H5 | `feat/linkage-sync`（PR#5）**⛔ 冻结（仅不合 main）** | `0da48f9`（前序 `b17bdad`）+ `157f990` P0/P1 代码修复 | 0 | 与 H1 **7 文件冲突**：`fs-info-layer.md` + 5 个 `data/*` + `llms.txt`；与 H2 在 `docs/vehstate-linkage-contract-v2.md` **add/add** | **实现基线已定**（裁决第 2 条）；**不合入 main**（裁决第 4 条）；分支自带 `check-linkage.mjs` 35/35 PASS |
| H6 | `feat/ideas-p1`（已含 `ideas-p0`） | `331d110` | 0 | 与 H1 **7 文件冲突**（同 H5 的 `fs-info-layer.md` + 生成物） | 分支自带 `check-ideas-p0/1.mjs` 20/20、22/22 |
| H7 | `render/film-info-unify` | `66c4ea4` | 0 | 0 | 未跑（render 线无 gate 脚本） |
| H8 | `fix/d18-align` | `c5af926` | 0 | 与 H7 **1 文件**：`render/surge/info/ring.js` | 未跑 |
| H9 | `render/lane-arrow-v3` | `70afc62` | 0 | 与 H7 **2 文件**：`lane.js`、`ring.js` | 分支自带 `check-lane-arrow-v3.mjs` 25/25 |
| H10 | `render/film-lanes`（**暂缓**） | `b4c3517` | 0 | 与 H7 **3 文件**：`info/config.js`、`info/lane.js`、`surge/main.js` | 未跑；先由人确认是否已被 H7 覆盖，否则整支丢 |
| H11 | `ci/redlines-gate-v2`（**暂缓**） | `eaddbf7` | **6 文件**：`data/entries.json`、`data/files.json`、`data/index.json`、`data/manifest.json`、`llms.txt`、`scripts/check-redlines.mjs`（add/add） | — | 未跑；需先裁决"机器 token 移到 sidecar"是否采纳 |
| H12 | `review/pr5-linkage-fix`（**不整支合；只取 P0/P1 代码修复**） | `157f990` | 0 | 与 H5 **10 文件冲突**：`docs/vehstate-linkage-contract-v2.md`、`deliverables/linkage/*`、`render/surge/info/{config,main,runtime,signal,vehstate}.js`、`scripts/check-linkage.mjs` | **已裁**：P0/P1 六项代码修复并入 H5 基线；契约不整份取，行为条款逐个 diff 后按 v2.1 追加；`deliverables/linkage/**`、`gate-linkage.*`、`metrics-linkage.json` 随补丁取作验收工具/证据；不合入 main |
| — | `feat/ideas-p0`、`ci/redlines-gate`、`content-entries-fix(-2)`、`p3/info-layer-v10.1`、`p3-edge-cases`、`local/info-layer-v14`、`spec/info-layer-v14-local`、`fix/spec-writeback`、`handoff/v8-review-20261217` | — | 已合/被覆盖 | — | **不合**，归档（见 `docs/branches/20261218-branch-inventory.md`） |

**H1 必须先于 H5/H6**：`spec/d32-sr-overlay` 是 `content/entries/remote-screen/fs-info-layer.md` 的当前最完整版本（v15 + v16 + D-32）；反过来先合 H5/H6 会让 D-32 章节整段被顶回旧文本。

**H5 的生成物处置（解冻后适用）**：`git merge --no-commit` 后 `git checkout --ours data llms.txt` → 解 `fs-info-layer.md` → `node scripts/build.mjs` → 只提交重建后的 `data/`、`llms.txt`。**不要**把两侧生成物一起合。

**H12 为什么不整支合（已裁）**：`review/pr5-linkage-fix` 与 `feat/linkage-sync` 分叉于同一诉求（PR#5 修订），10 个文件全冲突，说明两条线各自改过同一批文件。按裁决第 2 条：以 `0da48f9` 为基线，只取 `157f990` 的 P0/P1 六项**代码修复**（自动初始化、形态迁移、余风包络、唤醒预淡、告示牌交叉淡变、stale 回闪）重做成补丁；**契约文件不整份取**，行为条款逐个 diff、只并入 PR#5 代码实际依赖的那些，在 hub 以 v2.1 正文为底追加并重算 `BODY-SHA256`，diff 清单附在 PR 里；`deliverables/linkage/**` 样张、`gate-linkage.*`、`metrics-linkage.json` 随补丁一起取，作验收工具与证据；若带入新判据单独列出，不许顺手加红线。

## 2. surge 合并顺序

**前提**：surge `main=da5edda` 只有 `_cardwall/` + `src/` 旧骨架，**自 init 起零合并**。所以 S1 不是增量，是第一次结构性落地。

| 步 | 分支 | tip | 对 main 冲突 | 与前置步骤冲突（实测） | 备注 |
| --- | --- | --- | --- | --- | --- |
| S1 | `feat/overlay-ui`（⊃ `feat/overlay-proto`） | `284f4c3` | 0 | — | 带 `overlay-proto/evidence/` 20 件模拟器证据；`overlay-proto` 不必单独合 |
| S2 | `feat/readonly-probe` | `5b899a2` | 0 | 与 S1 **0** | 带 `probe/` 全套 + 3 组模拟器证据 |
| S3 | `chore/consolidation-v0`（本轮） | `a8a44ff` | 0 | 与 S1 **0**、与 S2 **0** | 契约镜像 + `probe/evidence/README.md` |
| S4 | `feat/single-apk-plan` → `feat/single-apk-p0` | `43f25d1` → `ef04d8d` | 0 | 0 | 先文档后代码 |
| S5 | `feat/lean-ui` | `bab67d0` | 0 | 0 | 主屏精简 |
| S6 | `feat/linkage-sync`（PR#1）**⛔ 只读参考** | `65caf75` | 0 | 与 S3 **1 文件 add/add**：`docs/双屏联动契约_VehState_v2.md` → 若需取用只以 **S3 版本（v2.1 正文）** 为准 | **不关、不合，保持 draft；仅作只读参考**（裁决第 3 条） |
| S7 | `feat/lean-linkage` **⛔ 冻结（仅不合 main）** | `1def5cd` | 0 | 与 S6 **15 文件冲突**：`single-apk/**`（`AndroidManifest.xml`、`HomeActivity.kt`、`OverviewActivity.kt`、`VehBus.kt`、2 个 AIDL、`ClusterService.java`、`ClusterStateCache.java`、`ClusterStateClient.java`、`vehstate/VehState.java` 等） | **不合入 main**，不与 hub 基线互合；解冻后第一步为只读清单（裁决第 5 条） |
| S8 | `trae/infolayer-p0-fix` → `trae/infolayer-live-blocks` → `trae/infolayer-settings` → `trae/door-speedlimit-switch` | 见清单 | 均 0 | 互为并行线，顺序未验 | `settings` 与 `door-speedlimit` 是否已被 lean-ui/lean-linkage 收敛**未确认**，合前先比 |
| S9 | `docs/ideas-v0.2` | `c5b1d5b` | 0 | 0 | 纯文档 |

**S6/S7 冻结（收窄后）**：surge PR#1 不关不合、转只读参考；`feat/lean-linkage` 不合入 main。契约权威与实现基线均已裁（见顶部裁决块第 1–2 条），不再有"以哪侧为基线"的待裁项。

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
