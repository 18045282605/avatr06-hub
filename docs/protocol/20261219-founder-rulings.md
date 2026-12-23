# 创始人裁决 · 渲染批次协作协议（2026-12-19）

- **日期**：2026-12-19
- **裁决对象**：`docs/render-batch-protocol@551a0f6` 的三条冲突，及 §6 归属
- **优先级**：**本裁决与协议（含协议引用的 §6）冲突时，以本裁决为准。** 协议已按本裁决修为可执行版本（分支 `docs/render-batch-protocol-founder` → PR 到 `next`）。
- **落点文件**：`docs/collab/render-batch-protocol.md`、`docs/collab/render-batch-template.md`

---

## 裁决一 · 合并权

原文：

> 批次分支/PR 由创始人一侧合并；接手方只提交分支或 PR，不直接合 `next`；`main` 只由我方发布。批次制、契约同文、热点文件回灌条款保留。

落点：协议 §1、§2、§6、§7、§8、§9。

---

## 裁决二 · 门禁

原文：

> 当前批次准入只卡 ② `check-redlines` + ④ 生成物一致 + 视觉验收；① `check-linkage`、③ 契约同文 CI 目前未就绪，单列「待补、补齐后自动纳入」。写明这是明确当前可执行集合，不是放宽任何判据或阈值。

落点：协议 §5。

**编号映射（本裁决/协议新编号 ↔ §6.1 原编号）**：

| 本裁决/协议新编号 | 门禁 | §6.1 原编号 / 原表述 |
| --- | --- | --- |
| ① | `check-linkage` | ① 联动 `scripts/check-linkage.mjs`（hub）/ surge 侧 |
| ② | `check-redlines` | ② 红线 `scripts/check-redlines.mjs`（hub） |
| ③ | 契约同文 CI | ④ 契约同文校验（两仓同名契约文件 sha256 一致） |
| ④ | 生成物一致 | §6.1 无同名项（hub 现有 CI：`Build` + `Verify build output is committed`；`data/**`、`llms.txt` 与构建产出及提交一致） |
| 待补（原 ③） | APK / dist zip 产物一致性（SHA256 上传 PR comments） | ③ 构建产物一致性（§6.1 原文） |

当前集合拆分：

| # | 门禁 | 当前状态 | 当前批次准入 |
| --- | --- | --- | --- |
| ① | `check-linkage` | 未就绪 | 否 — 标待补、补齐后自动纳入 |
| ② | `check-redlines`（6 条静态 + 5 条 v16 视觉机检，起本地 HTTP + Chrome） | 已就绪 | **是（卡）** |
| ③ | 契约同文 CI（§6.1 原 ④） | 未就绪 | 否 — 标待补、补齐后自动纳入 |
| ④ | 生成物一致（`data/**`、`llms.txt` 由 `node scripts/build.mjs` 生成并与提交一致） | 已就绪 | **是（卡）** |
| — | 视觉验收 | 随批次执行 | **是（卡）** |
| 待补（原 §6.1 ③） | APK / dist zip 产物一致性（SHA256 上传 PR comments） | 未就绪 | 否 — 标待补、补齐后自动纳入 |

**这是明确当前可执行集合，不是放宽任何判据或阈值。**

---

## 裁决三 · 规格位置

原文：

> §11.3「必须在 main 改」作废。规格改动一律改 `content/entries/**` 并走 PR 进 `next`；`main` 只做发布；`data/` 与 `llms.txt` 仍只能由 `node scripts/build.mjs` 生成，不得手改。

落点：协议 §6（并见 §7 禁止双写清单衔接说明）。

---

## §6 归属（2026-12-19）

协作机制以 `next@3fa6b02` 的 §6 为准（`3fa6b02` 是当前 `next@62afddb` 的祖先，§6 正文未变）；`docs/handoff-final-20261218@591f0cd` 里的 §6 是「权限」章节、属旧版，不再引用，避免两份并存。

---

## 对方可以继续做的事

- 可以先跑渲染，不必等本协议 PR 合入。
- 产物可先挂在各自批次分支（`render/b-YYYYMMDD-<topic>`），按批次单格式留证据与 sha256。
- 只提交分支或 PR；**不得合入 `next`**（也不得动 `main`）。合并由创始人一侧执行。
