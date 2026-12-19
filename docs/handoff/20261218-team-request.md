# 交接请求 · 2026-12-18 收口包 v0

**发起**：架构师（分支 `chore/consolidation-v0`，hub + surge 各一条）
**目的**：把"真源在哪、什么已验、什么没验、合并怎么走"一次说清，避免再靠口头/快照传递。
**回执要求**：逐项在文末表格填「确认 / 异议 / 补充」，异议必须带 commit 或文件行号。

---

## 1. 真实基线（抓取时点 2026-12-18 19:30 左右，`git fetch` 全量 + unshallow 后）

| 仓库 | main tip | 时间 | 提交数 | 内容状态 |
| --- | --- | --- | --- | --- |
| avatr06-hub | `fbddf16` | 12-16 18:30 | 31 | `content/entries` 78 条；`fs-info-layer.md` 停在 **v15**（`afcf169`），**无 D-32** |
| avatr06-surge | `da5edda` | 12-14 22:15 | 1（init） | 只有 `_cardwall/` + `src/` 旧骨架；**自 init 起零合并** |

> 注意：两仓 main 已 2–4 天未动；12-17 / 12-18 的全部工作都在分支上。

## 2. 合并状态

- **hub 已并入 main（4 条）**：`spec/nav-contract-v0.1`、`spec/immersive-c`、`p3/v15-work`、`spec/info-layer-v14`；另有 PR #1–#4 已 MERGED（#2/#3 为 squash，分支 tip 不祖先）。
- **hub 未合**：22 条（含全部 12-17/12-18 的真源线）。
- **hub PR 状态**：#5 `feat/linkage-sync` **OPEN**；其余无新 PR。
- **surge 未合**：14 条全部未合；PR #1 `feat/linkage-sync` **OPEN**。surge main 自 init 起**从未合并任何分支**。
- **待裁决**：`review/pr5-linkage-fix`（与 `feat/linkage-sync` 10 文件冲突，建议不整支合、改补丁）、`render/film-lanes`（疑似被 `render/film-info-unify` 覆盖）、`trae/infolayer-settings` / `trae/door-speedlimit-switch`（是否已被 lean-ui / lean-linkage 收敛）。
- 全量清单与分类：`docs/branches/20261218-branch-inventory.md`。

## 3. 真源位置（12-18 起以此为准）

| 内容 | 位置 | 状态 |
| --- | --- | --- |
| D-32 夜间版式/状态（A‴ v6） | `deliverables/sr-overlay-v2/D-32-A-triple-v6-states.md` | **本轮迁入**（源 `266ad19`），带 `PROVENANCE.md` |
| 日间正极性 v7 四小项 | `deliverables/sr-overlay-v2/D-32-day-A-triple-v6-states.md` | 同上；仍标"未实车/色值待校准" |
| D-32 规格正文 | `content/entries/remote-screen/fs-info-layer.md` §0 / §2.1 / §2.5 / **§4.10** / §7-52 / §8 / **§11.7** | 在 `spec/d32-sr-overlay`，未进 main |
| 全栈交底 | `docs/overlay-implementation-brief.md` | 同上 |
| 契约 v2.1 | hub `docs/vehstate-linkage-contract-v2.md` ↔ surge `docs/双屏联动契约_VehState_v2.md` | 两侧正文 hash 相同 `2b32047e…30a9abc` |
| 叠层 UI 实装 | surge `feat/overlay-ui@284f4c3`（`overlay-proto/`） | 未合 |
| 实车/信号单据 | surge `feat/readonly-probe@5b899a2`（`probe/*.md` + `probe/adb/*` + `probe/dist/*.apk`） | 未合 |
| 证据索引 | surge `probe/evidence/README.md`（本轮新增） | 未合 |

**规则**：`deliverables/sr-overlay-v2/` 不是规格正文；冲突以 `content/entries/**` 为准并回改 states 文件。`content/entries/**` 是唯一事实来源，`data/` 与 `llms.txt` 只能由 `node scripts/build.mjs` 产出。

## 4. 实车证据

- **仓库内已入库的只有模拟器证据**：`probe/evidence/emulator-collect`（16 件）、`emulator-lighttest`（5）、`emulator-overlay-test`（3）、`overlay-proto/evidence`（20，在 `feat/overlay-ui`）。四组均为模拟器，**其结论不可外推到实车**（无 display 1；Android 13 对 `NOT_TOUCHABLE` 强制 alpha 0.80；TCG 下 24fps 实测 4–19fps）。
- **12-18 实车原始产物：仓库内 0 件**。团队记录过 solid 1,145,088 px 全 RGB(10,10,10)、hole 差集 bbox 严格 `[0,0,1042,284]`、列 0/1041=284、1042/1043=0、洞外 diff 0、6 帧无闪、HIDE `attached=false`、`result=102`、5.1s 瞬态——**没有可复核的 dump/截图/logcat**，本轮一律不写成"已入库"。
- 待补清单（六组、31 项）：surge `probe/evidence/pending-oncar-20261218.md`。
- **需要对方给**：12-18 那台车的采集包（r3 目录 / 41MB logcat / `display1.png` / hole-metrics / move-stack 录屏），按新命名规范落 `probe/evidence/oncar-<round>-<scene>-<YYYYMMDD>/`。
- **更新（2026-12-18 20:46 交接包定稿后）**：两仓 `docs/handoff-20261218`（hub `4dcf460` / surge `da28f68`）新增 `docs/handoff/evidence-20261218/` 39 件（9 张 jpg + `logcat-sample.txt` + `perf-summary.json` + 结论 md），六组结论多升 A；但 **r3 原始件仍缺**：dumpsys/window/SF 原文、hole metrics、5.1s 录屏、41MB logcat、两个回传 zip（`r4-slim.tar.gz` / `r4-rawlogs.tar.gz` 归档亦未入库）。
- **已裁（2026-12-18 终裁）**：r3 原始件从"解冻前置条件"**降为证据留档缺口，按 P1 跟踪，不再阻塞联动基线**。

## 5. 契约基线

- **已裁（2026-12-18 终裁）**：**hub `docs/vehstate-linkage-contract-v2.md` 的 v2.1 正文为唯一权威**（两侧 `BODY-SHA256` 已一致 `2b32047e…30a9abc`）；"以哪侧契约为准"**结项，不再讨论**。
- 权威源：hub `docs/vehstate-linkage-contract-v2.md`，版本 **v2.1**（头部标基线 `bf6f332`，正文与 `b17bdad` / `0da48f9` 一致）。
- 镜像：surge `docs/双屏联动契约_VehState_v2.md`（surge 分支 `a8a44ff` 提交）。
- 同步规则：只改 hub → 走 PR → 合并后回灌镜像；镜像侧禁止独立改正文；两侧 `BODY-SHA256` 必须相等；不等即视为破裂，镜像整段重写。
- **实现基线（已裁）**：hub `feat/linkage-sync@0da48f9`（`b17bdad` 为前序：+ v2.1 头部同步、`vehstate.js` linkSettings 投影、`check-linkage.mjs` 25 行）+ `review/pr5-linkage-fix@157f990` 的 P0/P1 六项**代码修复**（自动初始化、形态迁移、余风包络、唤醒预淡、告示牌交叉淡变、stale 回闪）；`review/pr5-linkage-fix` 不整支合；surge PR#1 不关、不合，转只读参考。
- **P0/P1 契约条款落地规则（已裁）**：`157f990` **契约文件不整份取**（其正文 `## 1.` 起 sha 前缀 `97af45ee…`、151 行，v2.1 权威 `eb399f29…`、104 行）；行为条款（余风包络、告示牌交叉淡变、唤醒预淡、stale 不回闪）**逐个 diff，只并入 PR#5 代码实际依赖的那些**，在 hub 以 v2.1 正文为底追加并重算 `BODY-SHA256`，**diff 清单附在 PR 里**。
- **样张与判据**：`deliverables/linkage/**` 样张、`gate-linkage.*`、`metrics-linkage.json` 随补丁一起取，作验收工具与证据；若带入新判据，**单独列出，不许顺手加红线**。
- **需要对方确认**：surge `single-apk` 代码是否已实现 `switches` 权威字段、`linkSettings` 投影、分组 `fields`、`aligned` 门控。当前契约 §6 自己标了"surge 侧未在本轮实现"，需给出实际状态。

## 6. 权限现状

| 项 | 现状 | 待解 |
| --- | --- | --- |
| 叠层窗口权限 | `appops set … SYSTEM_ALERT_WINDOW allow` 可临时授（模拟器 + 脚本已验证路径） | **需系统预置**（装机默认 allow），否则每次装机要 adb |
| `HoleActivity` | 需系统白名单 / 签名才能常驻 | **未解**；无白名单条目、无签名配置 |
| `--display 1 -S` 启动 | 被 `DisplayControlPolicy` 拦，`result=102`，0 窗口 | 回退 `am display move-stack` 可用，但带来 **~5.1s** SR 重建瞬态（直接压"一镜到底"） |
| `READ_LOGS` | 模拟器 Android 13 有 `LogAccessDialogActivity` 拦截；实车未验 | 未解 |
| 车辆厂商权限 | `ohos.permission.vehicle.ATMOSPHERELAMP_INFO` / `CONTROL_ATMOSPHERELAMP` 在模拟器 ucm **不存在**（`grant` 报 Unknown permission）；`LightManager` 类未找到 | 实车类名/权限名待确认 |

## 7. 冻结值确认

| 冻结项 | 值 | 本轮是否触碰 |
| --- | --- | --- |
| 画幅 | 4032×284 | 否 |
| 帧率（成片） | 60fps | 否 |
| SURGE | 34.20s · 2052 帧 | 否 |
| NOCTURNE | 14.00s · 840 帧 | 否 |
| 关键帧时码 / 事件包络 | 未改 | 否 |
| D-32 叠层帧率 | 24fps（41.667ms）——**新增口径，不替代成片 60fps** | 仅文档记录 |

库内位置可核：`content/entries/hmi/hmi-nav-signal-contract.md:25`、`content/entries/remote-screen/nocturne-spec.md:36,42`、`content/entries/remote-screen/fs-surge-film.md:165`。本分支 `git status` 不含 `content/`、`render/`。

## 8. 未决事项（需人裁，按阻塞度排序）

> **已裁（2026-12-18 终裁）：契约权威 + 实现基线 + 冻结收窄**
> 1. 契约：**hub v2.1 正文为唯一权威**（两侧 sha 一致），"以哪侧契约为准"不再讨论。
> 2. 实现基线：**hub `feat/linkage-sync@0da48f9`（`b17bdad` 为前序）+ `review/pr5-linkage-fix@157f990` 的 P0/P1 代码修复**；`157f990` 契约文件不整份取，行为条款逐个 diff、只并入 PR#5 代码实际依赖的那些，在 hub 以 v2.1 正文为底追加并重算 `BODY-SHA256`，diff 清单附在 PR 里；`deliverables/linkage/**` 样张、`gate-linkage.*`、`metrics-linkage.json` 随补丁取作验收工具/证据，带入新判据单独列出、不许顺手加红线；surge PR#1 **不关、不合，转只读参考**。
> 3. 冻结范围收窄为两条：**① 不合入 main；② 两仓 linkage 分支不互合**。r3 原始件从解冻前置**降为证据留档缺口，按 P1 跟踪，不再阻塞基线**。
> 4. 解冻后第一步：出**只读清单**（已出：`docs/plan/20261218-surge-only-inventory.md`），列出 surge 线相对 hub 基线的独有提交与文件，逐条给 cherry-pick / 丢弃建议。
> 冻结期间 H5/H12/S6/S7 不合入 main；其余步骤不受影响。详见 `docs/plan/20261218-merge-order.md` 顶部裁决块。

1. **H1 门禁**：合 `spec/d32-sr-overlay` 会把 `check-redlines` 从 5 条扩到 11 条并带入 3 条既有 FAIL（第 7/9/11 条）。接受 known-fail 还是先修？
2. ~~PR#5 基线~~ **已裁**：实现基线 = `feat/linkage-sync@0da48f9`（`b17bdad` 为前序）+ `review/pr5-linkage-fix@157f990` 的 P0/P1 代码修复（不整支合，契约不整份取，行为条款逐个 diff 后按 v2.1 追加）；**不合入 main**。
3. ~~surge S7~~ **已裁**：surge PR#1 不关、不合、转只读参考；`feat/lean-linkage@1def5cd` **不合入 main**、不与 hub 基线互合。解冻后第一步出只读清单（独有提交/文件 + cherry-pick/丢弃建议）。
4. **`render/film-lanes`** 是否已被 `render/film-info-unify` 覆盖？
5. **`trae/infolayer-settings` / `trae/door-speedlimit-switch`** 是否已被 lean-ui / lean-linkage 收敛？
6. **`ci/redlines-gate-v2`**（机器 token 移 sidecar）是否采纳？它与 main 冲突 6 文件（含 `check-redlines.mjs` add/add）。
7. **模式标验收判据**："色相 ±6° 且 S≥15%" 还是并存饱和度上限？
8. **App 黄灯** `b02bcc5` 是否推远端（远端仍 `4178ca7`）？
9. **原厂地图共存档**：整屏覆盖（H=0），还是内容从 x=1041 起？
10. **日间色值**：全部"待实车/待校准"，谁负责上实车校准与签字？
11. **`feat/aplus-code-layer` 的 doc 与事实不符**：`docs/changes/20261218-info-layer.md` 写"本地分支，未 push"，实际已在远端（15:45）。请该分支负责人更正。

## 9. 构建与回滚

**hub（静态站）**
- 构建：`node scripts/build.mjs`（写 `data/`、`llms.txt`；**唯一允许生成它们的入口**）。
- 门禁：`node scripts/check-redlines.mjs`、`node scripts/check-visual-gates.mjs`（后者的 PASS/FAIL 数见合并单 §3）。
- 发布：GitHub Pages（`.nojekyll`，main 分支直发）。
- 回滚：main 走 revert；`data/` 与 `llms.txt` 用 build 重新生成，不手工回填。

**surge（车机 APK）**
- 构建：`build.ps1`（Windows；7z 重打包已加 `-mx=0`）；`overlay-proto` 另有 `probe/build.sh`。
- 安装/启动/恢复：`overlay-proto/scripts/install-oncar.sh` / `start-oncar.sh`（先 `--display 1 -S`，被 `result=102` 拦则回退 `move-stack`）/ `restore-oncar.sh`（hide + force-stop + appops default + revoke READ_LOGS）。
- 回滚：`switch-ui.sh mode hide` → `restore-oncar.sh`；测试包 0 残留、appops 回 `default` 是验收项。
- **本轮未构建、未安装、未上机**。

## 10. 分工边界

| 谁 | 负责 | 不许碰 |
| --- | --- | --- |
| 架构师（本条） | D-32 规格、契约权威源、真源归位、合并顺序、视觉/渲染口径、证据规范 | 不改冻结值、不动时间轴/事件包络、不手改 `data/` 与 `llms.txt`、不代他人合并主分支 |
| 全栈/实现 | `feat/overlay-ui`、`single-apk`、`feat/linkage-sync` 代码落地与自测 | 不改契约正文（须先提 hub PR）、不改 `content/entries` 规格 |
| 产品原型 | `deliverables/**` 版式与样张 | 不再新建 `deliverables/sr-overlay-v2` 的并行副本（已迁入规格线） |
| 测试/实车 | 采集并按 `probe/evidence/README.md` 命名入库；填 `pending-oncar` 清单 | 不写车控、不写 settings、不动原厂包、不 root、不调 displayPolicy |
| 协调 | 裁 §8 的 11 项、决定何时合 main | — |

---

## 回执表（请填）

| # | 项 | 结论 | 依据 / 备注 |
| --- | --- | --- | --- |
| 1 | 真实基线（§1） | ☐确认 ☐异议 | |
| 2 | 合并状态（§2） | ☐确认 ☐异议 | |
| 3 | 真源位置（§3） | ☐确认 ☐异议 | |
| 4 | 实车证据缺口（§4） | ☐确认 ☐异议 | 采集包何时给： |
| 5 | 契约基线 v2.1（§5） | ☐确认 ☐异议 | surge 代码侧实现状态： |
| 6 | 权限现状（§6） | ☐确认 ☐异议 | |
| 7 | 冻结值（§7） | ☐确认 ☐异议 | |
| 8 | 未决事项（§8，11 条） | ☐逐条裁 ☐部分 | |
| 9 | 构建与回滚（§9） | ☐确认 ☐异议 | |
| 10 | 分工边界（§10） | ☐确认 ☐异议 | |
