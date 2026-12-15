# 红线门禁（redlines gate）架构契约与评审结论

- 日期：2026-12-16
- 对象：PR #3《ci: 增加项目红线门禁（redlines gate）》
  - PR head：`ba3152e`（merge `origin/main` = `d591a3e`）
  - 变更内容：`.github/workflows/ci.yml` +3 行；新增 `scripts/check-redlines.mjs`（693 行）
  - 性质：CI-only，未触碰 `data/`、`llms.txt`、`content/**`、`render/**`、`assets/**`、`index.html`
- 本轮范围：只输出架构落位、接口契约与决策；**不改** `content/**`、`data/**`、`llms.txt`、`render/**`、`scripts/**`、`.github/**`。本文件是唯一新增文件。
- 冻结值（全文未改）：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗 x≤300、y60–200（注：现行规格 v13 已按授权取消 BAY，见 `fs-info-layer.md:1061` 待裁，门禁按现行 §8 冻结值总表检查）/ 主角位 x=2016 / 发丝线 y=172。

---

## 0. 结论速览

| 问题 | 结论 |
| --- | --- |
| PR #3 能否作为 v1 合入 | **可以合入为 v1**：零依赖、只读、不改产物，工作流挂载点正确，实跑 5 PASS / 0 FAIL。 |
| 能否作为 40 px/帧红线的唯一保障 | **暂不能**：迁移表逐行启发式存在已验证的静默跳过（假绿），字号表也会因表头空格变化整段跳过。需按本文 §2.6 契约 v2 收紧后再视为权威门禁。 |
| 脚本落位 | 保持单文件 `scripts/check-redlines.mjs`，与 `scripts/build.mjs` 同级；不拆包、不加 `package.json`/依赖。 |
| 工作流落位 | 保持在 `.github/workflows/ci.yml` 的 `build` job 内、`Verify build output is committed` 之后、`Upload build artifacts` 之前；不另起 job。 |
| 规格落位 | 红线条款仍以 `content/entries/remote-screen/*.md` 为唯一内容事实来源；门禁脚本只读校验，不生成内容；架构契约放 `docs/plan/`，不进 `content/`，因此不需要重建 `data/` 与 `llms.txt`。 |
| 冻结值策略 | **不从规格反向解析为期望值**；门禁内保留一份集中且显式的基线常量作为独立 oracle，防止「改规格即改期望」的自证循环。 |
| 40 px/帧换算 | 保留解析上界公式 `位移 ÷ 时长 × 16.667 × 2.7346 ≤ 40`；它是连续时间峰值速度推出的逐帧上界，严格不低于逐帧实测，约 4% 的差是保守余量，不放宽阈值。 |
| data/ 白名单 | 保留硬编码封闭集合，并集中为一处契约常量；不改为从 `manifest.json` 推导（被检物不能给自己定期望）。 |
| 退出码 | v1 现状 0/1（异常也落到 1 并打栈）；契约 v2 定义 0/1/2，区分「红线违规」与「门禁自身故障」。 |

---

## 1. 目录结构与职责边界

### 1.1 落位

```text
.github/workflows/ci.yml                      # 编排：build → 校验产物一致 → redlines gate → 上传产物
scripts/build.mjs                             # 唯一生成器：content/** → data/** + llms.txt
scripts/check-redlines.mjs                    # 红线门禁：只读校验器，5 条规则，stdout 报告
content/entries/remote-screen/fs-info-layer.md        # 信息层规格：§5.2 迁移表 / 复核表 / §7 字号 / §8 冻结值
content/entries/remote-screen/fs-surge-film.md        # SURGE 规格：§8 字号 / §9 冻结值
content/entries/remote-screen/fs-nocturne-film.md     # NOCTURNE 规格：画幅 / 帧率时长
render/surge/core.js, render/surge-film.html          # SURGE 实现常量与画布
render/nocturne/core.js, render/nocturne-film.html    # NOCTURNE 实现常量与画布
data/{manifest,index,entries,files}.json + entries.jsonl  # build.mjs 产物（已提交，禁止手改）
llms.txt                                      # build.mjs 产物（已提交，禁止手改）
docs/plan/20261216-redlines-gate-contract.md  # 本契约文档（不参与构建与门禁运行）
```

**不新增**：不新增 `package.json`、不新增 npm 依赖、不新增报告文件、不新增 `content/` 条目。理由是仓库零依赖纯 Node 形态（见 `docs/static-site.md` §2），门禁只读一次文件系统即可完成；需要长期保留的规范正文仍写在既有 `content/entries` 条目里。

### 1.2 职责边界

| 角色 | 允许做的事 | 明确不做 |
| --- | --- | --- |
| `content/entries/**` | 承载规格正文、冻结值声明、迁移表、字号白名单、左右禁区条款 | 不手写 `data/`、不写生成逻辑 |
| `scripts/build.mjs` | 唯一把 `content/` 生成到 `data/`、`llms.txt` 的入口 | 不承担红线校验 |
| `scripts/check-redlines.mjs` | 只读校验上述规格、`render/` 常量、`content/` 与 `data/` 一致性；向 stdout 输出 PASS/FAIL；用退出码表达结果 | 不写任何文件、不修改规格、不启动渲染、不发网络请求、不替代 `build.mjs` |
| `.github/workflows/ci.yml` | 在既有 build job 中挂载门禁；负责顺序与失败短路 | 不把门禁拆成独立 job（会失去对刚重建产物的校验） |
| `render/**` | 渲染实现，是被检对象 | 不反向依赖门禁常量 |
| `docs/` | 记录架构与验收依据 | 不参与运行路径 |

**同源原则**：规格（`content/entries`）是给人和构建用的事实来源；门禁脚本里的期望常量是**测试 oracle**，不是内容来源。二者出现分歧时门禁 FAIL，而不是自动跟随规格变化。

---

## 2. 接口契约与数据字段

### 2.1 输入矩阵（脚本读取的路径与字段）

脚本根目录由 `import.meta.url` 上一级解析（`ROOT`），与调用 cwd 无关；UTF-8 读取，按 `\r?\n` 拆行，行号 1-based。

| 规则 | 输入文件 | 读取字段 / 正则口径 | 期望值来源 |
| --- | --- | --- | --- |
| R1 冻结值一致性 | `fs-surge-film.md` | `画幅\s*\|\s*4032×284`；`60fps\s*/\s*34\.20s\s*/\s*2052\s*帧`；`主角数字（时间）\s*\|\s*Saira[^|]*100\s*/\s*500`；`READY\s*\|\s*Saira[^|]*56\s*/\s*500`；`挂档 D\s*\|\s*Saira[^|]*60\s*/\s*500`；`地平线 y=172：.*主角坑位固定.*x=2016` | 门禁内硬编码基线 |
| R1 | `fs-nocturne-film.md` | `画幅\s*\|\s*4032×284`；`60fps\s*/\s*14\.00s\s*/\s*840\s*帧` | 同上 |
| R1 | `fs-info-layer.md` | 单行必须同时匹配：`冻结值一律未动.*4032×284 / 60fps / 34.20s / 2052 帧.*NOCTURNE 14.00s·840 帧.*发丝线 y=172.*主角位 2016.*BAR 让位窗（x 40–404，y ≥ 218）`（当前命中 L1057） | 同上 |
| R1 | `render/surge/core.js` | `const SDUR = 34.2`；`const SHZ = 172`；`const BAR = { x0: 40, x1: 404, y0: 218 ... }` | 同上 |
| R1 | `render/surge-film.html` | `<canvas id="cv" width="4032" height="284"></canvas>` | 同上 |
| R1 | `render/nocturne/core.js` | `const W = 4032, H = 284`；`const DUR = 14, FPS = 60` | 同上 |
| R1 | `render/nocturne-film.html` | `<canvas id="cv" width="4032" height="284"></canvas>` | 同上 |
| R2 迁移峰值 | `fs-info-layer.md` | ① 全文档逐表扫：`|` 行拆分后 `cells[1]` 为动作、最后一列为时长；动作提取 `translate[XY] A[→B]` 或 `cx A→B`；时长取第一个数字（去 `*`）；`位移 ÷ 时长 × (1000/60) × 2.7346 > 40 + 1e-6` 判 FAIL。②「位移峰值复核」表：`cells[1]` 取 `(\d+) px`，`cells[2]` 取 `(\d+) ms` 重算并判 ≤40 | 阈值 40、峰值速度比 2.7346、帧间隔 1000/60 |
| R3 字号白名单 | `fs-info-layer.md` | ① §7 第 5 条：`5\.\s*\*\*字号\*\*：只出现\s*([0-9\s/]+?)（`，解析出的集合必须严格等于 `[16,20,25,28,30,34,36,42,66,88,96,100]`。② 所有表头含 `字号 / 字重` 的表：取该列，跳过 `—` 与排除词单元格；去 `wdth N`、`rN`、`§N`、`Nms`、`N%`、`N em`、字重 300–900；再抽取 `(\d{2,3})\s*/\s*(?:\d{2,3})` 的首数和 `\b(\d{2,3})\b` 中 10–120 的数，必须属于白名单 ∪ `{60}` | 白名单与例外 60 门禁内硬编码 |
| R4 生成物纪律 | `data/*.json`、`data/entries.jsonl`、`llms.txt`、`content/entries/**`、`content/files/**`、git 索引 | 必须存在且被 `git ls-files --error-unmatch` 跟踪；schema 必须为 `avatr06.manifest/2`、`index/2`、`entries/2`、`files/1`；四份 JSON `generated_at` 同为合法 ISO 且相等，`llms.txt` 的 `生成时间：` 行与之相等；条目数 = `.md` 文件数 = `index.count` = `index.items.length` = `entries.count` = `entries.items.length` = `entries.jsonl` 行数；id 唯一且 jsonl/entries 顺序一致；每个 `path` 存在；附件数 = `content/files/**` 文件数、`total_bytes` = 磁盘实际字节、逐项 `size_bytes` 匹配；标签数 = 并集数；`llms.txt` 含三条统计行；`data/` 目录文件集合严格等于 `entries.json, entries.jsonl, files.json, index.json, manifest.json` | schema、文件名集合硬编码；其余由实时文件系统计算 |
| R5 左右禁区 | `fs-info-layer.md`、`render/surge/core.js` | 必须匹配：`让位窗 BAR | x 40–404，y ≥ 218`；`车速覆盖区（v10 登记）...X 57–243、y 87–184...禁止可读文字与关键信息`；§7 第 2 条让位验收；`const BAR = { x0: 40, x1: 404, y0: 218 }`；`const SPEED_ZONE = { x0: 57, x1: 243, y0: 87, y1: 184 }`；右缘文字 `≤ 3944`、图形 `≤ 4008` 及 §7 第 3 条；`右侧不得出现任何驾驶类信息`；`const SAFE_TEXT = { l: ..., r: 3944 }`；`const SAFE_GFX = { r: 4008 }`；并比对 `core.js` 的 `BAR` | 常量与条款文本硬编码 |

补充输入依赖：
- 运行环境 Node 22（CI 指定）；只用 `node:fs`、`node:path`、`node:child_process`、`node:url`，无第三方包。
- R4 依赖 `.git` 与已跟踪文件（`actions/checkout@v4` 默认会保留 `.git`；`fetch-depth: 0` 为构建所需，非门禁额外要求）。
- 门禁不读 `SOURCE_DATE_EPOCH`；该变量只作用于 `build.mjs` 生成时间。

### 2.2 解析口径约定

1. 所有行号按 1-based；错误定位格式为 `<相对路径>:<行号>` 或 `<相对路径> §<节>`。
2. Markdown 表格行：`line.trim().startsWith("|")`；跳过 `/^\|\s*-+/` 分隔行；按 `|` 拆分、trim、去首尾空串。
3. 表格列按**位置**读取：迁移表 `cells[0]=元素`、`cells[1]=动作`、最后一列=时长；复核表 `cells[0]=元素/迁移`、`cells[1]=位移`、`cells[2]=时长`。列序或列数变化属于契约破坏，v2 必须 FAIL。
4. 数值解析：先去掉 `*` 加粗标记，再取正则数字；`−`（U+2212）与 `-` 等价；时长单位固定 ms，位移固定 px。
5. 规则之间独立执行、互不共享可变状态；结果数组顺序固定为 R1→R5，输出顺序稳定。

### 2.3 日志 / 报告格式

**v1 现状（PR #3 实现，stdout 文本即报告，不落文件）：**

```text
红线门禁检查
============================================================
[PASS] 1. 冻结值一致性
  位置: 见下方通过项
  实际值: <passSummary>
  期望值: <expected>
  · <通过明细 message>
...
[FAIL] 2. 迁移峰值 ≤40px/帧
  期望值: <expected>
  位置: <file:line（场景 · 元素）>
  实际值: <如 41.20 px/帧（位移 300 px / 时长 300 ms，translateX）>
  期望值: ≤ 40 px/帧（时长 ≥ 45 ms）
  说明: 单元素相邻帧位移超过 40px 红线
...
============================================================
结果: 5 PASS / 0 FAIL
```

内部结果对象字段（可保留作后续 `--json` 的基础）：

```ts
type DetailOk  = { ok: true;  message: string };
type DetailBad = { ok: false; location: string; actual: string; expected: string; message: string };
type RuleResult = {
  name: string;          // 如 "冻结值一致性"
  ok: boolean;
  details: Array<DetailOk | DetailBad>;
  passSummary: string;
  expected: string;
};
```

输出约束：
- 正常执行只写 stdout，stderr 为空；脚本不写文件、不产出 artifact。
- 每条规则固定输出 `[PASS]` 或 `[FAIL]` 与序号名称；失败时仅打印失败明细，通过时打印通过明细。
- 末尾汇总行固定为 `结果: P PASS / F FAIL`，`F = 结果数组中 ok=false 的个数`。
- 不输出时间戳、随机数或耗时，保证日志可 diff。

### 2.4 退出码语义

| 退出码 | v1 现状 | 契约 v2（本设计采纳，待实现） |
| --- | --- | --- |
| 0 | 5 条规则全部 PASS | 5 条规则全部 PASS |
| 1 | 任一规则 FAIL；**以及**任何未捕获异常（如规格文件缺失、`entries.jsonl` 非法 JSON）都会落到 1，只打印 Node 栈，无汇总行 | 任一规则 FAIL（含某条规则发现必需输入缺失/不可读/非法，作为该规则的 FAIL detail 输出完整报告） |
| 2 | 未定义 | 门禁自身故障（规则函数抛出预期外异常）；stderr 打印 `ERROR: <message>`，stdout 保留已完成部分 |

CI 语义：任何非 0 都使 step/job 失败，因此 v2 的 2 不改变 CI 红绿，只用于区分「仓库违反红线」与「门禁脚本坏了」。

### 2.5 CI 集成点

| 项 | 值 |
| --- | --- |
| 工作流 | `.github/workflows/ci.yml` |
| 触发 | `push` 到 `main`；所有 `pull_request` |
| 权限 | `contents: read`（无需新增） |
| Job | `build`（`build & verify artifacts are committed`），`ubuntu-latest` |
| Node | 22（`actions/setup-node@v4`） |
| 步骤顺序 | `Freeze build timestamp`（写 `SOURCE_DATE_EPOCH`）→ `Build`（`node scripts/build.mjs`）→ `Verify build output is committed`（`git diff -I'"generated_at"' -I'生成时间' --exit-code`）→ **`Check project redlines`（`node scripts/check-redlines.mjs`）**→ `Upload build artifacts` |
| 失败行为 | 门禁非 0 → 该 step 失败 → 后续 `Upload build artifacts` 不执行 → job 红 |

顺序理由：
- 放在 Build 之后：R4 检查的是**刚重建出来的** `data/`/`llms.txt`，同时前置的 diff 校验已先拦住「内容改了但产物没重建」；门禁再做结构与纪律的第二道防线。
- 放在 Verify 之后：产物不一致先以更精确的 diff 报错，避免 R4 用笼统的统计错误掩盖根因。
- 放在 Upload 之前：避免把未过红线的构建产物上传。
- 不拆独立 job：拆开后要么重复 checkout+build，要么 R4 只能检查提交里的旧产物，失去与构建链路的一致性。

### 2.6 契约变更记录（v1 → v2）

以下为本设计**决定调整**的契约，均未在 PR #3 代码中实现，作为后续收紧项；不改变冻结值与任何时间轴/事件包络：

| # | 变更 | 为什么 |
| --- | --- | --- |
| C1 | 输入读取改为规则内捕获：规格文件缺失/不可读 → 该规则 FAIL（退出 1），规则外意外异常 → 退出 2 + `ERROR:` 行 | v1 的未捕获异常只打栈（已实测缺失 `fs-info-layer.md` 时无汇总行），CI 排障分不清「规格缺失」与「门禁 bug」 |
| C2 | 把散落在正则和比较里的文件路径、冻结值、字号白名单、schema、data 文件集合集中为脚本顶部常量表 | 消除同类字面量多处复制造成的漏改；仍保持门禁独立 oracle，不从规格解析期望值 |
| C3 | R2 改为默认拒绝（fail-closed）：只扫描 `### 5.2` 到 `### 5.3` 之间及「位移峰值复核」表；表头/列数不符、位移行无法解析、复核表任一行无法解析均 FAIL，不再 `continue` 静默跳过；复核表同时校验声明的平均/峰值（容差 ±0.02 px/帧）与「判=过」 | 已实测三类假绿：删掉 `translateX` 关键字、时长写成 `**280 / 300**`、都仍 5 PASS；且 §5.2 的 87 行表行只解析了 15 行位移，时间接力、模式标等 14 行含位移语义的行被逐行循环跳过（仅部分被复核表覆盖）。要保住「硬切即不合格」，不能允许静默跳过 |
| C4 | 配套规范归一化：`fs-info-layer.md` §5.2 中实际发生位移但当前无法被机器解析的行，在「动作」列补机器可读 token（`translateX/translateY/cx`）或显式标注 `无位移`；涉及主要时间接力/模式标/小位移行（实测行号：729、749、781、794、817、818、827、832、860、880，以及 852、854、869、876）。只改表格措辞，不改时长/位移/时间轴；改后必须跑 `node scripts/build.mjs` 重建 `data/` 与 `llms.txt` | 让 R2 不依赖中文 NLP 猜位移；否则 C3 收紧后现有规格会被判 FAIL。本项属于后续内容 PR，不在本次 CI-only PR 内混做 |
| C5 | R3 表头匹配改为容忍空白（`字号\s*\/\s*字重`），并要求至少扫描到 1 张表、至少 1 行数据，否则 FAIL；输出扫描表数 | 已实测把表头 `字号 / 字重` 改成 `字号/字重` 后，扫描整段静默跳过且仍打印「各表均落在白名单」的假绿 |
| C6 | 输出文案明确 R2 为「解析上界峰值」，与规格里的「逐帧实测值」区分；复核表声明值按解析口径核对 | 避免评审把 39.07 与 37.62（约 3.7% 差）误当矛盾；口径统一后可用声明值反向发现漏改 |
| C7 | 不新增 JSON 报告文件与 `--json` 参数（保持 v1 stdout 契约）；如后续自动化需要，以新增可选参数方式追加，默认输出不变 | 当前 CI 只消费退出码，日志留存由 Actions 提供；最小可用优先，避免为假想消费者扩接口 |

---

## 3. 关键决策与取舍

### D1 冻结值：脚本硬编码基线 vs 从规格解析

**结论：保留门禁内独立基线，但集中到一处常量表。**

- 理由：门禁的职责是「断言规格与实现符合既定红线」。若从 `fs-info-layer.md` 解析期望值，再拿它去比同一个文件/其他规格，等于让被检物自己给自己出题：改规格就能同步改期望，退化成一致性检查而非红线门禁。冻结值按定义不变，基线常量的维护成本接近零。
- 代价：同一组值会出现在规格正文、渲染实现、门禁基线三处；但三者关系是「声明 / 实现 / 期望」，门禁正是用第三处发现前两处漂移。
- 残余风险：若有人同时改规格与门禁基线，门禁无法自证。处置：任何触碰门禁基线常量的 diff 必须按冻结值变更单独评审；本次不引入 CODEOWNERS 等新机制（避免超出 CI-only 范围）。
- 覆盖缺口（现状如实记录）：R1 未检查 `render/surge/core.js` 内部 FPS/画幅（只查了 HTML canvas 与 `SDUR/SHZ/BAR`），也未检查冻结字号在 `render/` 的实现；R5 只核对条款文本与 `core.js` 的 `BAR`，不核对 `SPEED_ZONE / SAFE_TEXT / SAFE_GFX` 在渲染代码中的实际使用。这些属于后续可选增强，不影响本轮结论。

### D2 40 px/帧阈值与 2.7346 换算

**结论：保留 `peak = 位移 ÷ 时长(ms) × (1000/60) × 2.7346`，阈值 40 不动，接受约 4% 的保守差。**

- 推导：`2.7346` 是主缓动 `cubic-bezier(.40,0,.20,1)` 的最大速度比（本轮独立数值采样复核 = 2.7346）。公式算的是「最大瞬时速度 × 1 帧时长」，即一帧内位移的连续时间上界：`Δx_frame = ∫v dt ≤ v_max × Δt = peak`。因此解析值 ≥ 任何 60fps 逐帧实测峰值。
- 实测差异（同一公式复算）：240px/280ms 解析 39.07 vs 规格逐帧 37.62（低 3.7%）；240px/300ms 36.46 vs 36.03；1292px/1500ms 39.26 vs 39.21；1614px/1840ms 39.98 vs 39.96（0.04%）；140px/180ms 35.45 vs 约 33.9（约 4.4%）。差异随时长越短越明显，因为短时长下帧间采样跨越峰值更少。
- 取舍：解析公式会**偏严**（可能拦住逐帧其实略低于 40 的边界规格），但不会放过真实超线（无假绿）；反过来改用逐帧模拟或把 2.7346 调小，会让阈值口径随采样/取整漂移并放宽红线。规格自身复核表注明的 39.07/逐帧 37.62 也印证了两套口径，门禁沿用解析口径即可保持一致。
- 前提约束：公式只对「位移走主缓动、帧率 60fps」成立；若未来有元素位移改用其他缓动，必须在该行显式标注并更新契约，不能套用 2.7346。
- 残余风险：CI 只验证规格声明值，不重跑渲染逐帧实测；真实成片是否满足 40px/帧仍靠渲染后的逐帧验收（`fs-info-layer.md` §7 第 6/36 条）。

### D3 启发式解析失效策略

**结论：从「能解析就查、解析不了就跳过」改为「默认拒绝」；权威清单是「位移峰值复核」表，§5.2 逐行表作为补充但必须可判定。**

- 现状问题（均已在临时副本实测，不改工作区）：
  1. `translateX` 写成中文「横向右移」→ 行被 `continue` 跳过，仍 5 PASS / 0 FAIL；
  2. 时长列写 `**280 / 300**` → 被多时长规则跳过，仍 5 PASS；
  3. 表头 `字号 / 字重` 改成 `字号/字重` → 字号表整段不扫描，仍 5 PASS 且输出「各表均落在白名单」；
  4. 缺少 `fs-info-layer.md` → 未捕获 ENOENT 栈，退出 1，无汇总行。
- 失败策略（v2）：
  - **结构缺失即 FAIL**：找不到 `### 5.2` / `### 5.3`、找不到「位移峰值复核」表、表头列不符 → FAIL（不是跳过）。
  - **无法解析的位移行即 FAIL**：迁移表中出现位移语义但抽不出 `(位移, 时长)` 的行，报 `无法解析的位移行`，要求改写为机器可读 token 或显式 `无位移`；只有明确无位移（纯 α / scale / 「不动」「不位移」「无位移」）才允许不参与峰值计算。
  - **复核表闭环**：复核表每一行都必须能解析出 px/ms，并重算校验声明值；缺行只能通过修改规格显式完成。
  - 配套规范归一化按 C4 执行；在归一化完成前，不把 v2 严格模式直接合入以免 CI 立即误红。
- 残余风险：自然语言仍可能写出解析器完全不识别的位移描述且不含预设线索词；通过 C4 的显式 token 约定 + 新增迁移必须进复核表来兜底，评审时看表结构 diff。

### D4 data/ 产物白名单硬编码

**结论：保留硬编码封闭集合，并在脚本顶部集中为契约常量。**

- 现状：`data/` 必须且只能有 `entries.json, entries.jsonl, files.json, index.json, manifest.json` 五个文件；schema 版本也写死。它同时检查文件已纳入 git、统计与内容源一致、`generated_at` 一致，是 `build.mjs` 产物纪律的第二道防线。
- 理由：不从 `manifest.json.endpoints` 推导期望文件列表，因为 manifest 本身就在被检对象里 —— 手改 manifest 配一个多余文件就能绕过检查。硬编码封闭集合在构建输出集合变化时会立刻 FAIL，强制同一 PR 同步更新门禁契约，属于期望的「变更可见」。
- 代价：`build.mjs` 若新增/改名产物或升级 schema，必须同步改 `check-redlines.mjs`，否则 CI 红；这是有意的耦合。
- 残余风险：脚本不校验 `files[].sha256` 与磁盘内容（只校验路径、大小、数量）；但前置的 CI「重建产物与提交一致」按字节比 diff 已覆盖该风险，门禁无需重复做全量哈希。

### D5 门禁放在既有 build job 还是独立 job

**结论：留在既有 `build` job 内，紧随产物一致性校验之后。**

- 理由：R4 依赖「刚重建的 data/」这一时序；独立 job 需要重复构建，或只能检查仓库里可能过期的生成物。单 job 也避免新增 checkout/setup-node 时间与权限面。
- 取舍：门禁失败会导致 artifact 不上传（符合预期）；日志都在同一 job 内，排查路径短。

---

## 4. 已知风险与处置对照

| 风险 | 现状证据 | 决策 / 处置 | 残余 |
| --- | --- | --- | --- |
| 冻结值脚本内硬编码 → 第二事实源 | 693 行脚本中散落多处 34.2 / 172 / 40/404/218 / 4032×284 / 14/60 等字面量（L70–78、L98–176） | 保留独立 oracle；集中到 `FROZEN` 常量表（C2）；规格为内容源、门禁为断言源，不互相生成 | 同时改基线与规格可绕过，靠评审纪律；R1 覆盖非全量 |
| 迁移表启发式解析排版变化时静默跳过（假绿） | 87 行表行仅 15 行进入位移计算；实测删关键字/改时长格式/改表头空格均仍 5 PASS | R2/R3 默认拒绝、结构缺失即 FAIL、复核表闭环、规范行补机器可读 token（C3–C5） | C4 归一化完成前仍有假绿窗口，不应视作唯一保障 |
| 换算口径与规格逐帧实渲值约 4% 差异 | 240/280：39.07 解析 vs 37.62 逐帧（3.7%）；短时长最大约 4.4% | 保留解析上界：数学上是逐帧上界，偏严不偏松；阈值 40 不改；输出注明口径（C6） | 边界规格可能被偏严判红；依赖「位移走主缓动、60fps」前提 |
| data/ 白名单硬编码 | 文件名、schema 版本写死在 R4（L414–421、L464–469、L567） | 保留为显式契约常量；构建输出变化必须同步改门禁，故意用红 CI 提示变更（C2） | 维护耦合；不校验 sha256（由前置 diff 校验覆盖） |
| 异常/缺文件时退出码与报告不稳定 | 缺失 `fs-info-layer.md` 实测打印 ENOENT 栈、无汇总行，退出 1 | v2 定义 0/1/2 与规则内错误捕获（C1） | v1 合入后、C1 落地前仍只有 0/1 |

---

## 5. 验收记录与复现

### 5.1 本轮实测（只读，未改工作区）

| 项 | 命令 / 方法 | 结果 |
| --- | --- | --- |
| PR #3 变更范围 | `git diff --stat HEAD origin/pr-3`（base `d591a3e`，head `ba3152e`） | 仅 `.github/workflows/ci.yml` +3、`scripts/check-redlines.mjs` +693；未触碰 content/data/render/llms/assets/index.html |
| 门禁实跑 | 在临时根目录（脚本 + 仓库符号链接）执行 `node scripts/check-redlines.mjs` | **5 PASS / 0 FAIL，退出码 0**；R2 输出 T2→T0 导航组 39.07 px/帧（240px/280ms）；R1 命中全部冻结值；R4 报 77 条 / 92 附件 / 160,806,662 字节 / 264 标签 |
| 峰值比复核 | 数值采样 `cubic-bezier(.40,0,.20,1)` 最大速度比 | 2.7346（吻合） |
| 保守差复算 | 上述公式 vs 按 1/60s 采样逐帧差 | 39.07 vs 37.64（3.7%）；36.46 vs 36.03；39.26 vs 39.21；39.98 vs 39.96；35.45 vs 33.87（4.5%） |
| 假绿探针 M1 | 临时副本把 T2→T0 行 `translateX` 改为中文表述 | 行被跳过，仍 5 PASS / 退出 0 |
| 假绿探针 M2 | 临时副本把时长列改为 `**280 / 300**` | 行被跳过，仍 5 PASS / 退出 0 |
| 假绿探针 M3 | 临时副本把表头 `字号 / 字重` 改为 `字号/字重` | 字号表零扫描，仍 5 PASS，且误报「各表均落在白名单」 |
| 错误路径探针 M4 | 临时副本移走 `fs-info-layer.md` | 未捕获 ENOENT 栈，退出 1，无汇总行 |

### 5.2 v2 落地后的回归判据

1. 原规格在 C4 归一化后仍为 **5 PASS / 0 FAIL，退出 0**；T2→T0 仍报 39.07（解析上界）。
2. 重放 M1/M2/M3：必须 `FAIL` 且退出 1，日志给出 `fs-info-layer.md:<行号>` 与原因。
3. 重放 M4：退出 1（规则内报错）并仍输出 5 条规则汇总行；注入规则外异常时退出 2 且 stderr 有 `ERROR:`。
4. 改坏任一复核表声明值（如 39.07→41.00 或 判改「否」）→ FAIL。
5. CI 顺序探针：破坏 `data/index.json` 统计 → Verify 或 R4 先红，`Upload build artifacts` 不执行。

---

## 6. 未验证 / 遗留

- 本文未改代码，C1–C6 均为契约决定，**尚未实现**；PR #3 当前行为以 §5.1 实测为准。
- 未在 GitHub Actions 远端实际触发 PR 工作流（本地无 Actions 运行环境）；CI 结论依据 `ci.yml` 文本与本地等价步骤实跑。
- 未重跑渲染做逐帧位移实测；4% 差值为数学复算与规格记录值对照，不是新一轮成片扫描。
- 未修改 `fs-info-layer.md` 做 C4 表格归一化；该改动会触发 `data/`、`llms.txt` 重建，需单独内容 PR 完成并复跑 `node scripts/build.mjs`。
- 现行规格对 BAY 是否恢复为硬冻结仍有待裁项（`fs-info-layer.md:1061`）；本门禁按现行 §8 冻结值总表执行，未替用户裁决。
