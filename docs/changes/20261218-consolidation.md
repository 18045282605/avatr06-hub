# 2026-12-18 · 收口包 v0（真源归位 / 契约归一 / 证据入库 / 存废与合并单）

- 仓库：`avatr06-hub`（本文件）+ `avatr06-surge`（镜像见该仓 `docs/changes/20261218-consolidation.md`）
- 分支：`chore/consolidation-v0`（hub 基于 `spec/d32-sr-overlay@2cb0c2d`；surge 基于 `feat/readonly-probe@5b899a2`）
- 范围：**只在自己的功能分支提交**；不碰 main、不发布、不删分支、不 rebase / 不 force push、不改冻结值
- 配套：`docs/branches/20261218-branch-inventory.md`（存废）、`docs/plan/20261218-merge-order.md`（合并单）、`docs/handoff/20261218-team-request.md`（交接请求）

---

## 1. 改了什么

### 1.1 真源归位（D-32 版式与日间文档）

| 项 | 内容 |
| --- | --- |
| 迁入源 | `trae/agent-1ea65f687bd53c01@266ad19`（2026-12-18 13:29）的 `deliverables/sr-overlay-v2/` |
| 迁入目标 | 本分支 `deliverables/sr-overlay-v2/`（即 `spec/d32-sr-overlay` 线） |
| 体量 | 164 文件 / 25.54 MB（PNG 122、MP4 4、MD 13、JSON 10、SHA256 2、HTML 1） |
| 方式 | `git checkout 266ad19 -- deliverables/sr-overlay-v2`（对象级复制，未重编码/未改名） |
| 新增说明 | `deliverables/sr-overlay-v2/PROVENANCE.md`：出处、角色表、22 个文本件 sha256、维护规则、边界（本目录不是规格正文） |
| 源分支 | **未动**（`trae/agent-1ea65f687bd53c01` 保持 `266ad19`，可随时复核） |

真源含：`D-32-A-triple-v6-states.md`（夜间版式/状态定稿）、`D-32-day-A-triple-v6-states.md`（日间 v7 四小项，仍标"未实车/色值待校准"）、`metrics-A-triple-v6.json`、`metrics-day-A-triple-v6.json`、`D-32-sr-slot-overlay.md`、`film/`（概念片）。

### 1.2 契约归一（VehState v2 → v2.1）

| 项 | 内容 |
| --- | --- |
| 基线 | hub `feat/linkage-sync@bf6f332` 的 `docs/vehstate-linkage-contract-v2.md`（35/35 检查版） |
| 动作 | 正文逐字搬入本分支，加统一文件头：版本 v2.1、权威源、镜像、基线提交、`BODY-SHA256`、5 条同步规则 |
| surge 侧 | `docs/双屏联动契约_VehState_v2.md` 与本文件**同正文**，仅"权威源/镜像"两行取值不同（surge 分支 `a8a44ff`） |
| 校验值 | 两侧 `BODY-SHA256` = `2b32047e4efdac050fcbae2b512895703c437303a9cc467f756be22ce30a9abc` |
| 校验命令 | `sed -n '/BODY-START/,$p' <file> \| tail -n +2 \| sha256sum` |
| 修复的问题 | 此前两仓自称"同文字"但实际差 43 行（surge 版缺 `aligned` 门控、`lastRxLocalMs` 新鲜度/1500ms stale、字段级 `fields` stale、`linkSettings` 投影、压暗优先级、`releaseMs=240`、`speed=null` 解冻、检查项 15 vs 35） |

### 1.3 证据入库（surge）

| 文件 | 内容 |
| --- | --- |
| `probe/evidence/README.md`（surge） | 命名规范 `<env>-<round>-<scene>-<YYYYMMDD>/`、`index.md` 必填 9 字段、现有 4 组证据索引（含结论与限制）、索引维护规则 |
| `probe/evidence/pending-oncar-20261218.md`（surge） | 六组待补原始件：r3 SR 覆盖轮 8 项、r4 信号轮 9 项、日间 4 项、安全层 3 项、长稳 4 项、系统权限 3 项 |
| 已索引（未搬迁） | `probe/evidence/emulator-collect`（16 件 / 259,375 B / `177d373`）、`emulator-lighttest`（5 / 10,611 / `5b899a2`）、`emulator-overlay-test`（3 / 7,549 / `d0ce6bf`）、`overlay-proto/evidence`（20 / ~3.0 MB / `feat/overlay-ui@284f4c3`） |

### 1.4 存废清单

`docs/branches/20261218-branch-inventory.md`：hub 28 条非 agent（含 main、本轮分支）+ 71 条 `trae/agent-*`；surge 15 条非 agent + 46 条 agent。逐条标 **真源 / 可弃 / 待定**，附 tip、日期、ahead/behind、依据。**只列不删**。

### 1.5 合并顺序单

`docs/plan/20261218-merge-order.md`：hub H1–H12、surge S1–S9，逐步标冲突文件（`git merge-tree` 实测）与门禁结果，含三类冲突根因（规格正文同一文件多线改 / 生成物 / `render/surge/info/*.js`）。

### 1.6 交接请求

`docs/handoff/20261218-team-request.md`：10 项（真实基线 / 合并状态 / 真源位置 / 实车证据 / 契约基线 / 权限现状 / 冻结值确认 / 未决事项 / 构建与回滚 / 分工边界）。

**未改**：`content/entries/**`（唯一事实来源，一字未动）、`data/`、`llms.txt`、`render/`、`scripts/`、`src/`、`_cardwall/`、`single-apk/`、`probe/adb/`、`probe/dist/`。

## 2. 验了什么

| 项 | 方法 | 结果 |
| --- | --- | --- |
| 迁入完整性 | `git diff --stat 266ad19 chore/consolidation-v0 -- deliverables/sr-overlay-v2` | 164 文件全为同一 blob（无重编码）；仅新增 `PROVENANCE.md` |
| 文本件指纹 | `sha256sum` 22 个 MD/JSON/SHA256 | 与源分支一致（清单见 `PROVENANCE.md` §3） |
| 契约两仓一致 | `diff <hub> <surge>` + 两侧 `BODY-SHA256` | 仅 2 行头部不同，正文 hash 双侧同为 `2b32047e…30a9abc` |
| 冲突探测 | `git merge-tree --write-tree`（12 对，见合并单） | 结果已逐条写入合并单；**未执行任何合并** |
| 门禁（hub） | `node scripts/check-redlines.mjs` | 本分支 **8 PASS / 3 FAIL**；基线 `2cb0c2d` 同为 **8 PASS / 3 FAIL**；main 为 5 PASS / 0 FAIL（5 条规则版） |
| 门禁（hub，视觉） | `node scripts/check-visual-gates.mjs` | 本分支 **2 PASS / 3 FAIL**，与基线一致；main 上无此脚本 |
| 证据可读性 | 读 3 组 `report.txt` / `overtest-log.txt` / `device-info.txt` | 设备型号、Android 版、结论字段齐全；索引结论与原文一致 |
| 分支计数 | `git for-each-ref` + `gh api …/branches` | hub 27 非 agent + 1 本轮 = 28；agent 71。surge 14 + 1 = 15；agent 46 |

## 3. 没验什么

1. **12-18 实车证据仍未入库**：solid 1,145,088 px、hole 差集 bbox、洞外 diff 0、6 帧无闪、HIDE `attached=false`、`result=102`、5.1s 瞬态——**两仓内 0 件原始产物**，只进了待补清单。**不得当作已入库证据引用。**
2. **日间未实车**：v7 色值、全高亮底、系统栏层级、日间 P/D 接缝，全部仍为"待校准"。
3. **安全层（倒车/告警/转向灯弹层）压层未测**；**长稳 ≥10min 与叠层 60fps 未测**。
4. **契约只在文档层**：surge `single-apk` 是否真输出 `switches` / `linkSettings` / `fields` / `aligned` 未验。
5. **`review/pr5-linkage-fix`、`render/film-lanes`、`trae/infolayer-settings`、`trae/door-speedlimit-switch` 归属未裁决**（存废表中标"待定"）。
6. **未跑 `node scripts/build.mjs`**：会写 `data/`、`llms.txt`；本轮按"生成物只由 build 产出、不手改"纪律未执行，因此 `data/entry` 里 `fs-info-layer` 摘要仍是旧版本，**合并时需要一次统一重建**。
7. **未跑跨分支门禁**（`check-linkage.mjs` / `check-ideas-*` / `check-lane-arrow-v3`），它们只在各自分支存在。
8. **分支是否真为空壳**：68 + 46 条 `trae/agent-*` 按"tip subject + 是否有独有目录"判定为可弃，**未逐条 diff**。

## 4. 破坏性变更

- **无破坏性变更**：本分支只新增文件（`deliverables/sr-overlay-v2/**`、`PROVENANCE.md`、`docs/**`），未删改任何既有文件；未触及 `content/`、`render/`、`scripts/`、`data/`、`llms.txt`。
- **无冻结值改动**：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 关键帧时码均未触碰（`git status` 无 `content/` 即可核）。
- **潜在合并风险（不是本分支引入，但会被本分支放大）**：
  1. `docs/vehstate-linkage-contract-v2.md` 在本分支是**新增**，与 `feat/linkage-sync` 上同路径文件构成 add/add；合并时取本分支版（正文与 `bf6f332` 相同，仅头部更严）。
  2. `deliverables/sr-overlay-v2/` 迁入后，`trae/agent-1ea65f687bd53c01` 上的同名目录成为**副本**；两边若继续改会分叉 → 建议合并后立即弃源分支，并只在本目录演进。
  3. 合并 `spec/d32-sr-overlay` 会把门禁从 **5 条规则扩到 11 条**，同时带入 3 条既有 FAIL；CI 形态会变，需在其 PR 上标注 known-fail。
