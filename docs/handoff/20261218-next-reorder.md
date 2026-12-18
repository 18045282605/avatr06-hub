# 明天交接会 · 按 next 机制重排单（一页版）

**时点**：hub `docs/handoff-20261218@4dcf460`、surge `@da28f68`；hub `main=fbddf16`、surge `main=da5edda`（均未动）。
**硬事实**：两仓远端**都没有 `next` 分支**（hub 109 heads / surge 74 heads 核对）；四道门禁目前**只有 hub 红线接进 CI**，其余 ①③④ 未齐；两份主文档两仓逐字一致（`to-team` `25291cc8…` / `notes` `d23ca951…`），hub 多一个 `tmp-test.md`。

---

## 一、先做什么（会前 5 分钟确认）

| # | 动作 | 谁点头 | 备注 |
|---|---|---|---|
| 0 | 确认是否创建 `next`（hub 从 `fbddf16`、surge 从 `da5edda` 拉） | 仓库管理员（当前方）+ 接手方确认 | 本轮遵守约束未建；不建则 §6 只是文本 |
| 1 | 确认 hub `chore/consolidation-v0` 的 3 条既有红线 FAIL（7 发丝线 / 9 镜像 / 11 模式色）走 known-fail 还是先修 | **用户 + 接手方** | 不拍板则 ② 红灯，合不进 next |
| 2 | 确认「禁用 merge commit」约束 PR→next 还是 next→main（§6.1 vs notes §六 #2 措辞冲突） | **用户 / 接手方** | 影响 release 命令形态 |
| 3 | 确认 ④ 契约同文按「文件名统一」还是「正文 `BODY-SHA256` + 路径映射」落地 | 当前方 + 接手方 | 现文件名不同，整文件 sha 必不相等 |
| 4 | 确认 ③ APK/dist zip 谁产出、SHA256 如何贴 PR comments | 接手方（执行）+ 当前方（CI） | hub CI 现只传 `build-data` |

## 二、先合什么、后合什么

| 序 | 仓库 | 分支 @ sha | 目标 | 动作 / 冲突 | 门禁与结论 | 谁点头 |
|---|---|---|---|---|---|---|
| 1 | hub | `docs/handoff-reconcile-20261218@e3eb0ad`（+本次增量提交） | **handoff** | 并入 `docs/handoff-20261218`；0 冲突，无需 rebase | 纯文档；红线 5/0 | 当前方（交接/架构师） |
| 2 | surge | `docs/permission-request-20261218@601c0a8` | **handoff** | 并入 `docs/handoff-20261218`；0 冲突 | 纯文档；surge 无 CI | 当前方（若对外发 OEM 则加用户） |
| 3 | hub | `feat/qa-v040-acceptance-tool@dcd5e44` | **next** | 第一批；0 冲突，无需 rebase | 红线 5/0 PASS；另 3 门未齐（不阻塞试跑） | 接手方（next 合并权）+ 当前方确认批次 md |
| 4 | hub | `chore/consolidation-v0@1516c40`（远端 tip `c7801a7`） | **next** | 第二批，先于 linkage-sync；对 main 0；与 linkage-sync 7 文件冲突 | 红线 8 PASS / 3 FAIL（7/9/11）；须先有会前 #1 裁决 | 用户 + 接手方（合并）；当前方（对账） |
| 5 | surge | `chore/consolidation-v0@4c8ae1f` | **next** | 与 hub 第 4 步同批（含 `feat/readonly-probe` 9 提交）；对 main/handoff/linkage 0 冲突 | 无门禁脚本/CI；契约正文与 hub 手工同 hash | 接手方 + 当前方（契约镜像） |
| 6 | hub | `feat/linkage-sync@0da48f9` | **保持** | 冰冻（PR#5 冻结）；解冻后再 rebase/合 next，解 7 文件 | 联动 35/35、红线 5/0 PASS；PR#5 CI SUCCESS | 解冻需 **用户 + 双方**；等 r3 A1–A8 原始件入库 |
| 7 | surge | `feat/linkage-sync@eab98db` | **保持** | 冰冻（PR#1 draft）；解冻后 base 由 `feat/lean-ui` 改 next | 无 CI（0 checks）；契约正文已同 hash；与 consolidation 0 冲突 | 同上 |

**每批发布**：当前方把 `next` → `main`（`chore(release): merge next@<sha>`）；接手方不直接推 main；紧急走 `hotfix/*`（base=main），合 main 后立即 `merge main→next` 回灌。

## 三、门禁齐备度（明天顺带认领）

| 门禁 | 现状 | 谁补 |
|---|---|---|
| ① 联动 | hub 仅 `feat/linkage-sync` 有 `check-linkage.mjs`（35/35）；surge 侧无 | 接手方补 surge；当前方把脚本落到 `next` 基线后接 CI |
| ② 红线 | hub 有并已接 CI；surge 无脚本/无 CI；hub consolidation 带 3 FAIL | 当前方（surge 补等价脚本）；用户裁 3 FAIL |
| ③ 产物 | hub CI 只构建 data/llms + 上传 `build-data`，无 APK/dist zip、无 PR SHA256 comment | 接手方产出、当前方改 `ci.yml` |
| ④ 契约同文 | 无脚本/job；契约不在 main/handoff；文件名不同，正文 hash 一致 | 当前方 + 接手方定名/定 job `contract-sync` |
| main 保护 | API 403 未复核 | 仓库管理员会前确认已开保护（仅 PR、禁 force push、必绿） |

## 四、一句话结论

明天先合 **handoff 两篇文档**（seq 1–2），然后在 `next` 上按 **qa 工具 → 两仓 consolidation 同批** 推进；两条 `feat/linkage-sync` 继续冻结、不碰；所有进 `next` 的批次由接手方点头，转 `main` 只由当前方按批发布。
