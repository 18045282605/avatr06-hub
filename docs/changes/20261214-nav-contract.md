# 导航信号契约 v0 → v0.1 修订 · 改动清单

- 仓库：`avatr06-hub`
- 基线：`origin/p3/v15-work` @ `adf6d13`
- 分支：`spec/nav-contract-v0.1`
- 修订日期：2026-12-16（文件名按交付指定沿用 `20261214`）
- 依据：2026-12-16 探针包核验（19 帧样例 + `stats.json` 声明 + 生产端源码复核，报告 `navsignal-v0-audit-20261216.md`）
- 修订对象：`content/entries/hmi/hmi-nav-signal-contract.md`

## 1. 结论

契约 v0 的 5 处自相矛盾已逐条修完，线协议仍是 **v0**：端口 `47600`、8 个顶层字段、帧结构、`ttlMs`、冻结值全部未动，接收端按 v0 实现即可兼容。实测数据侧没覆盖到的 5 项写进新增的 §15「已知缺口」，明确标注「不是契约问题」，不据此改条款、也不据此判验收通过。

| # | 矛盾 | v0.1 定稿口径 |
| --- | --- | --- |
| 1 | `turn` 必填 vs 允许 `null` | 「必填」= 键必须存在，值可为 `null`；`navigating` 下应非 `null`，映射失败 / 距离或路名缺失允许整组 `null`，导航卡整组淡出、不改判 `cruise` |
| 2 | `distanceM` 71 vs UI 13 | 单位整数米、四舍五入到 1m、指向「下一个转向动作」，不是最近路口、不是 `remainDistance`；71 vs 13 列为待定档，未关闭前不得当已验收值 |
| 3 | `Y` 灯 `remainSec` 何时为 `null` | 新增 §4.1.1 判定表（YB、无 `mShowCountDown`、Y 无读秒、读秒非法、`light:null`）+ 接收端三条兜底 |
| 4 | `colorCode=0/*` 从未出现 | 0 与 `*` 降为**保留值**，v0.1 生产端不得发送，未知 / 越界一律 `light: null`；接收端保留兼容分支，验收不再要求出现 0/* |
| 5 | `seq` 234→157 但 `violations=0` | `seq` 明确为**会话级**：同进程内 +1、重启从 1 重计且 `ts` 必须更大；`seq_monotonic_violations` 只统计会话内断点，重启回退另记 `seq_resets` |

**前置事实（必须知道）**：v0 原文不在 `p3/v15-work` 里，只存在于未合入的 `trae/agent-7d50587f16cbdb18`（提交 `0a7d37d`，38,405 B，sha256 `25e57e7a…ac0`，与核验报告登记一致）。本分支按指定基线 `p3/v15-work` 新建，再把该 v0 原文取回并改为 v0.1。因此本分支的 diff 呈「新增文件」，不呈逐行修改；v0 → v0.1 的逐条对照见 §3。

## 2. 改动文件

| 文件 | 性质 | 说明 |
| --- | --- | --- |
| `content/entries/hmi/hmi-nav-signal-contract.md` | 新增到本分支 | v0 原文（496 行 / 38,405 B）→ v0.1（559 行 / 48,248 B）；frontmatter `title`、`summary` 升版 |
| `docs/changes/20261214-nav-contract.md` | 新增 | 本改动清单 |
| `data/entries.json`、`data/entries.jsonl`、`data/index.json`、`data/manifest.json`、`data/files.json`、`llms.txt` | 构建产物 | 由 `node scripts/build.mjs` 生成，未手改；`data/files.json` 仅 `generated_at` 一行差异 |

## 3. 五条修订逐条对照

### R1 `turn` 必填与可空统一

| 项 | 内容 |
| --- | --- |
| v0 原文 | §1.1 `turn` 必填、`navigating` 时非 null；§1.2「`navigating`：`turn` 必须为非 null 对象」；§11「`navigating` 时 `turn` 为非空对象」；但 §2 口径、§5.2 又允许映射失败 `turn: null` |
| v0.1 改为 | §1.1 必填列改为「是（键必须存在，值可为 `null`）」并写明允许条件；表下加「必填 = 键必须存在」的说明；§1.2 与 §2 改为「应非 null，映射失败 / 距离或路名缺失允许整组 `null`，导航卡整组淡出、不改判 `cruise`」；§11 自查项同步 |
| 依据 | 源码 `NavNormalize.turn` 在类型映射失败 / 距离越界 / 路名为空时返回 `null`；样例 17/17 非 null 只因起点固定；核验报告 §3.1 / §4.3-1 |
| 改动类型 | 纯口径统一，无新增字段、无协议变化 |

### R2 `turn.distanceM` 单位、取整与指向对象

| 项 | 内容 |
| --- | --- |
| v0 原文 | §2「到本次转向动作的距离」、§1 字段表「0–99999，最近整数米」；未写取整规则、未写是否取最近路口 |
| v0.1 改为 | ① 单位：整数米，不做 km / cm / 浮点，负值非法；② 取整：生产端换算后四舍五入到最近整数米（0.5 进位），只取整一次，接收端不二次取整；P3 的 5m 逐跳属渲染量化；③ 指向对象：本次将要执行的转向动作（路口停止线 / 匝道口），**不是最近路口、不是 `remainDistance`**；④ 新增「已知偏差（71m vs 13m）」段与 §12.2 #5 同屏判据（同刻差 ≤10m，`remainDistance` 只作旁证） |
| 依据 | 样例 `distanceM=71` 恒定；`NavSignalBridge` 取 `distanceToNextTurn=71`；App 界面「13 米进入天慧路」对应 `remainDistance=13`；核验报告 §2.1 / §3.2 / §4.3-2 |
| 备注 | 本版**不裁定 71 与 13 谁对**：语义已锁死为「到下一个转向动作」，数值需实车同屏定档；未定档前 #5 判据挂起，不判通过 |

### R3 `Y` 灯 `remainSec` 何时为 `null`

| 项 | 内容 |
| --- | --- |
| v0 原文 | §4.1 码表 `Y` 行写「黄环 + `remainSec` 数字 + `黄灯` 标签」；§4.2 只说「无倒计时只出环与标签」，未说明何时算无倒计时 |
| v0.1 改为 | 改 `Y` 行为「`remainSec` 非 `null` 时出数字，为 `null` 时只出环与标签」；新增 §4.1.1「`remainSec` 何时为 `null`」判定表（`YB` 必须 null；无 `mShowCountDown==true` 周期即使有原始读秒也必须 null；`Y` 无读秒允许 null；读秒缺失 / 非整数 / 负数 / >999 归一 null，不得截断 999 或补 0；`light:null` 无该字段）；补接收端三条兜底（不出数字 / 不画剩余弧 / 不按 color 反推 / 不据 endAt 外推）；`endAt` 行补「`remainSec` 为 null 时必须为 null」 |
| 依据 | 样例 Y 4/4 帧 `remainSec=null`；`YB` 4/4 null；生产端 `NavNormalize` 在无可倒计时周期时强制 `null`；核验报告 §2.2 / §3.4 / §4.3-3 |
| 改动类型 | 补判定与兜底，不删任何灯型 |

### R4 `colorCode=0/*` 降为保留值

| 项 | 内容 |
| --- | --- |
| v0 原文 | §1.1 `colorCode` 0–4；§4.1 码表含 `0/*` 并配画面「灯环整组不出」；§7.2 校验 0/* 对应；§11 自查项要求 `0/*` 对应 |
| v0.1 改为 | `light.colorCode` 取值改为 `1`–`4`，注明 `0` 为保留值、v0.1 生产端不得发送；`light.color` 去掉 `*`（注明保留）；§4.1 表把 0 行标为「保留值 / 生产端不得发送 / 接收端仅作兼容 / 不作为验收必现项」；§7.2 与 §11 自查项改为「只发 1–4，未知 / 越界一律 `light:null`」；§5.2 缺组分支去掉 `color: "*"` |
| 依据 | 生产端把 0 / 越界归一成 `light:null`，从不下发 0/*；样例 16/16 只出现 1–4；契约 §4.1 自身也说 0 等价 `light:null`；核验报告 §3.4 / §4.3-4 |
| 改动类型 | 枚举收窄但保留接收端兼容，不删码表行（避免与既有红绿灯 v1 码表断档） |

### R5 `seq` 作用域与重置条件

| 项 | 内容 |
| --- | --- |
| v0 原文 | §1.1「逐帧严格递增」；§5.1「`seq` 每帧 +1，单调递增」；但 §5.1 又说重启可回退、`ts` 更大即重锁；`stats.json` 写 `seq_monotonic_violations=0` 且未给定义 |
| v0.1 改为 | §1.1 改为「**会话级**（同一生产者进程内）逐帧 +1，不跨会话保证递增；进程重启从 `1` 重计且 `ts` 必须更大」；§5.1 拆成三条：作用域、接收端判定（`seq<=lastSeq && ts<=lastTs` 才丢；回退但 `ts>lastTs` 判新会话、`seq-reset` 重锁）、统计口径（`seq_monotonic_violations` 只计会话内断点，重启回退计 `seq_resets`）；§11 与 §12.2 #3 同步 |
| 依据 | 样例按 `ts` 排序 `234→157`（`ts +309,290ms`）；源码 `seq` 为实例字段、重启归零；README 写重启从 1 重计；核验报告 §2.6 / §4.3-5 |
| 改动类型 | 明确作用域与统计定义，不改包内 `seq` 数值行为 |

## 4. 已知缺口（数据侧，不是契约问题）

已在契约新增 §15，正文写死「不改任何条款」。摘要：

| # | 实测 | 状态 |
| --- | --- | --- |
| D1 | `lanes` 非空帧数 **0**（19 帧全 `[]`；94,216 帧统计 `lanes_nonempty_frames=0`；`onLaneInfoUpdated` 全程未触发） | 数据侧未覆盖；车道顺序 / 推荐 / >5 丢弃 / 复合车道均未验 |
| D2 | `cruise` 帧数 **0**（样例与统计均 0；`isCruise()` 恒 false） | 数据侧未覆盖；`cruise` 下 `turn=null`、巡航班灯 / 车道未验 |
| D3 | `navigating→idle` 迁移**未出现**（只有 `idle→navigating`，间隔 19 分钟） | 数据侧未覆盖；去抖、切换时延、结束导航退场未验 |
| D4 | `G` 灯读数**不动**（4 帧约 302ms 恒 106；R 恒 2） | 数据侧未覆盖；1Hz 递减、到 0、灯色切换未验 |
| D5 | `endAt` **全为 `null`**（16/16 灯帧；生产端硬编码 null） | 数据侧未覆盖；非空 `endAt` 与 ±2000ms 关系无样本 |

同批未覆盖（同属数据侧，已写入 §15.1）：`turn.type` 仅见 `uturn`；`turn:null` 分支、`roadName` 截断 / 清洗未触发；`dirCode` 仅见 0；`colorCode=0/*` 从未出现；`remainSec=0` / >999 未出现；`distM` 边界未验；1500ms 超时退场 / 恢复无录制；`stats.json` 的 p95 / max 与全量分布未独立复算（原始 94,216 帧未随包提供）。

## 5. 待补数据（关闭缺口所需）

| 缺口 | 需要补的录包 / 对照 | 验收落点 |
| --- | --- | --- |
| D1 车道 | 真实多车道路口 ≥30s，含 3–5 车道、推荐变化、至少一次 >5 车道或复合车道 | §3、§12.2 #1 / #5 |
| D2 巡航 | `cruise` ≥30s，另录 `isCruise` / `isLightCruise` 标志变化 | §1.2、§12.2 #4 |
| D3 状态回落 | 「导航中 → 结束导航」连续录制，覆盖 500ms 去抖与 T1→T0 退场 | §1.2、§12.2 #4 / #6 |
| D4 读秒 | 红 / 绿 / 黄灯完整读秒 ≥15s，覆盖递减到 0 与灯色切换 | §4.2、§12.2 #5 |
| D5 `endAt` | 暂不需要（v0 不消费）；若将来要求，需改包后另录 | §4.1 / §4.2 |
| 距离定档 | 实车同屏：同一时刻抓帧 + 地图 App 界面读数 | §2、§12.2 #5 |
| 统计口径 | 随包提供原始 `rx.ndjson`；`stats.json` 定义 `seq_monotonic_violations` 并单列 `seq_resets`；idle max 排除测试中断空档 | §5.1、§12.2 #3 |
| 验收包 | 按 §12.1 补齐 `01-nav` / `02-cruise` / `03-red-light` / `04-timeout` 四个 NDJSON + `meta.json` | §12.1 |

## 6. 构建与门禁

```text
$ node scripts/build.mjs
构建完成：78 条内容，92 个附件（157037.76 KB），270 个标签
EXIT=0
```

| 项 | 基线 `p3/v15-work` | 本分支 | 说明 |
| --- | --- | --- | --- |
| 条目 | 77 | 78 | 新增 1 条契约 |
| HMI 条目 | 22 | 23 | 同上 |
| 附件 | 92 | 92 | `content/files` 未动 |
| 标签 | 264 | 270 | 新增条目带来 6 个标签 |
| `data/files.json` | — | 仅 `generated_at` | CI 已忽略该行 |

`node scripts/check-redlines.mjs`：**5 PASS / 0 FAIL**。CI 的「构建产物必须与提交一致」由本次提交的 `data/` 与 `llms.txt` 满足。

## 7. 未改动 / 边界

- 未对 `main` 做任何写操作；未对既有 PR 分支做写操作。本次只新增本地分支 `spec/nav-contract-v0.1`（基于 `p3/v15-work`）。
- 冻结值未动：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / P3 时间轴与事件包络。
- 协议未动：8 个顶层字段、`ttlMs=1500`、端口 `47600`、NDJSON 单行 / 无 BOM / ≤16KB、1.5s 超时退场路径。
- 未改 `fs-info-layer`、`hmi-traffic-light-render`、`hmi-baidu-guide-signals`、`hmi-nav-light-source` 等既有条目；也未改 `render/**`、`scripts/**`、`index.html`。
- 未把 `distanceM` 的 71 改成 13 或反之；该值待实车同屏定档，v0.1 只锁语义与判据。

## 8. 复现

```bash
git checkout -b spec/nav-contract-v0.1 origin/p3/v15-work
git checkout origin/trae/agent-7d50587f16cbdb18 -- content/entries/hmi/hmi-nav-signal-contract.md
# 按 §3 改 5 处，然后：
node scripts/build.mjs
node scripts/check-redlines.mjs
git add -A && git commit -m "docs(spec): 导航信号契约 v0→v0.1，修 5 处口径矛盾并补已知缺口"
```
