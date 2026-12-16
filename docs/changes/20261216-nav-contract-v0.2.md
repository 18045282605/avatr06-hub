# 导航信号契约 v0.1 → v0.2 修订 · 改动清单

- 仓库：`avatr06-hub`
- 基线：`fbddf16`（合入 v0.1 后）
- 分支：`trae/agent-a61cf9edd8d94cc0`
- 修订日期：2026-12-16
- 依据：`hmi-baidu-guide-signals` §2 / §3 / §5.3 的反编译回调与 `BDGuideSpeedLimitInfo` 字段（`linkSpeedLimit` / `pointSpeedLimit` / `overSpeed`）
- 修订对象：`content/entries/hmi/hmi-nav-signal-contract.md`

## 1. 结论

v0.2 按 v0.1 体例新增**可选**顶层限速组 `speedLimit`，并写清字段名、单位、取值域、缺数语义、与 v0 现有字段的关系及本版明确不做。线协议仍是 **v0**：`v=0`、端口 `47600`、原 8 个必填顶层字段、帧结构、`ttlMs=1500`、调试 action 与冻结值全部未变，旧接收端忽略未知字段即可兼容。

| 字段 | 类型 | 单位 / 取值域 | 说明 |
| --- | --- | --- | --- |
| `speedLimit` | object \| null | — | 可选第 9 顶层字段；缺数发 `null` 或省略键（等价） |
| `speedLimit.value` | int | km/h，`1`–`200` | 归一后的有效限速；`0` / 负数 / 非整数 / 超域均非法，按缺数处理 |
| `speedLimit.source` | string | `link` / `point` | `value` 的原始字段溯源；P3 不消费 |
| `speedLimit.overSpeed` | boolean | `true` / `false` | 透传原始 `overSpeed:Z`；不得脱离有效 `value` 单独出现 |

- 来源回调：`onGuideSpeedLimitInfoUpdated`（`navigating`）、`onCruiseSpeedLimitInfoUpdated`（`cruise`）；不接 `onCruiseSpeedLimitUpdated(I, Z)`，不纳入 `overSpeedStatus`。
- 缺数语义：`speedLimit: null` / 省略时**整项不出、不占位、不得回退成 `0` / `--` / `未知`**，不得发半组，`idle` 必须清空且不带上一帧残留。
- 与 v0 字段关系：`speedLimit` 不驱动 `guideState`、不触发独立超时、不影响 `turn` / `lanes` / `light`；超时退场仍走整帧 1500ms 与既有迁移。
- 本版明确不做：不改 `render/` 与 App / 接收端代码，不做限速上屏与视觉/转场；不新增端口 / 广播 action；不做扩展限速语义（区间测速、电子眼、限速牌距离等）。

## 2. 改动文件

| 文件 | 性质 | 说明 |
| --- | --- | --- |
| `content/entries/hmi/hmi-nav-signal-contract.md` | 修改 | v0.1 → v0.2（689 行；相对基线 +201 / −71）：frontmatter 标题 / 标签 / 摘要升版；新增 §5 限速组（字段、缺数、映射、关系、不做），同步 §0 / §1.1 / §1.2 / §6.2 / §7 / §9 / §10.5 / §11 / §12 / §13.2 #11 / §14 取舍 13 / §15 / §16.3 / §17；原 §5–§16 顺延为 §6–§17 并同步内部引用 |
| `docs/changes/20261216-nav-contract-v0.2.md` | 新增 | 本改动清单 |
| `data/entries.json` | 构建产物 | 由 `node scripts/build.mjs` 生成，未手改 |
| `data/entries.jsonl` | 构建产物 | 同上 |
| `data/index.json` | 构建产物 | 同上 |
| `data/manifest.json` | 构建产物 | 同上（`generated_at`、标签数 275 → 277） |
| `data/files.json` | 构建产物 | 同上（仅 `generated_at` 变化） |
| `llms.txt` | 构建产物 | 同上（统计与生成时间同步） |

## 3. 验证

### 3.1 构建

```text
$ node scripts/build.mjs
构建完成：78 条内容，92 个附件（157037.76 KB），277 个标签
EXIT=0
```

### 3.2 内容源 ↔ 生成物统计核对

独立用脚本重数 `content/entries/**/*.md`、`content/files/**` 与 `data/`、`llms.txt` 对照，全部一致：

| 项 | 内容源 | 生成物 | 结果 |
| --- | --- | --- | --- |
| 条目 | 78（唯一 id 78） | manifest 78 / index 78 / entries.json 78 / entries.jsonl 78 | 一致 |
| 附件 | 92 | files.json 92 / manifest 92；合计 160,806,662 B | 一致 |
| 标签 | 277 | manifest 277 / index 277 / llms.txt 277 | 一致（新增 限速、超速） |
| HMI 条目 | 23 | llms.txt 23 | 一致 |

- 契约条目已进入 `data/index.json`：`title` 为 `远端屏导航信号接口契约 v0.2｜地图 App → 信息层 P3 v10.1`，`tags` 含 `限速` / `超速`，`updated=2026-12-16`。
- 契约文档自检：frontmatter 11 个字段齐全；7 个 JSON 示例块全部可解析；章节编号 0–17 连续。
- `node scripts/check-redlines.mjs`：**5 PASS / 0 FAIL**（含第 4 项「生成物纪律」，`generated_at` 与统计一致）。

## 4. 未验 / 待实测

- 百度限速回调**实车未探针**：`onGuideSpeedLimitInfoUpdated` / `onCruiseSpeedLimitInfoUpdated` 是否触发、刷新频率、前台条件、`idle` 是否仍回调（契约 §16.3 S1）。
- `linkSpeedLimit` / `pointSpeedLimit` 原始单位（是否 km/h）、值域、`0` / 负数 / 特殊值含义未实测（S2）；`1–200` 合法域是否覆盖实车限速牌待探针。
- `linkSpeedLimit` 与 `pointSpeedLimit` 同时有值时的优先级未定档（S3）。
- `overSpeed:Z` 的当前超速语义与刷新时机未实测（S4）。
- `overSpeedStatus` 与 `onCruiseSpeedLimitUpdated(I, Z)` 未纳入，语义待后续探针裁决（S5）。
- 未改也未验 `render/`、App / 接收端代码；P3 不消费 `speedLimit`，限速上屏位置 / 视觉 / 转场均未实现、未验证。
- 未装车、未模拟器验证，未发布站点。

## 5. 破坏性变更

**无。**

- 线协议仍 v0：`v=0`、端口 `47600`、广播 action `com.avatr06.hub.action.NAV_SIGNAL_V0`、NDJSON 约定、`ttlMs=1500` 与 1.5s 退场路径不变。
- 原 8 个必填顶层字段与四组字段语义不变；`speedLimit` 为可选字段，旧接收端忽略未知字段即可，旧生产端不发仍合法。
- 冻结值未动：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧；既有渲染、App 代码与其它条目均未改。

## 6. 复现

```bash
node scripts/build.mjs
node scripts/check-redlines.mjs
```
