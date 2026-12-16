# 导航信号探针包核验报告（契约 v0）

- 核验对象：`avatr06-navsignal-v0-20261216.zip`（`https://aka.doubaocdn.com/s/5fXyCdaPRD`）
- 核验日期：2026-12-16
- 核验范围：下载完整性、`SHA256SUMS.txt`、README 与样例复算、与包内 `hmi-nav-signal-contract.md`（契约 v0 原文，38,405 B，sha256 `25e57e7a…ac0`）逐字段对齐、契约 v0.1 最小修订清单
- 仓库状态：**未修改任何受控文件、未提交**；本报告为工作区内新增的未跟踪交付文件
- 口径：下列数字均来自包内文件或对 `samples/rx-sample.ndjson` 的复算；只来自 README/stats 声明、无法从包内原始数据复算的，单独标「声明值，未独立复算」；未测的标「未验」

---

## 0. 结论摘要

1. **包完整性与校验通过**：zip 171,257,093 B，SHA-256 完全匹配；解包 `SHA256SUMS.txt` 14 条逐条哈希与大小全部通过；APK 全量 sha256 与给定前缀一致；zip CRC 无损。
2. **19 帧真实样例符合契约 v0 的形状约束**（8 顶层字段、类型、枚举、码色对应、范围、idle 约束校验 0 错），但样例只覆盖 `idle` 与 `navigating`、只覆盖 `dirCode=0`、只有 `G/R/Y/YB` 四色静态块，**没有倒计时递减、没有 lanes 非空、没有 cruise、没有 navigating→idle 回落**。
3. **三项已知未验坐实**：`lanes` 非空 0 帧（94,216 帧统计与 19 帧样例一致）；`cruise` 0 帧；`navigating→idle` 回落未出现。此外 `endAt` 16/16 为 `null`，**endAt 与倒计时关系无法用实测验证**；`dirCode` 仅见 0（S），1/2/3 未验。
4. **发现 1 处契约内部冲突、若干语义/覆盖冲突**：
   - 契约 §1.1/§1.2/§11 要求 `navigating` 时 `turn` 必须非 null，但 §2 口径、§5.2 与生产端源码都允许映射失败时 `turn: null`；
   - `turn.distanceM` 生产端取 `distanceToNextTurn=71`，而百度界面显示「13 米进入天慧路」（`remainDistance=13`），与契约「到本次转向动作的距离」存在语义冲突，README 已自曝；
   - 契约灯表把 `Y` 写成「黄环 + remainSec 数字」，真实样例 `Y` 四帧 `remainSec` 全为 `null`；
   - 契约枚举 `colorCode=0/*`，生产端实际把 0/越界归一成 `light: null`，从不发 0/*；
   - 契约称 `seq` 逐帧严格递增，实测存在进程重启型回退（按 ts 排序 `234→157`，ts 增加 309,290 ms），而 `stats.json` 又写 `seq_monotonic_violations: 0`（未给定义）；
   - README 写 `isLightCruise`「仅打日志」，源码实际在 `isCruise()==false` 时用它兜底判定 `cruise`；
   - README 灯归一化写「`mShowCountDown==true` 没有则全取」，源码在无 `mShowCountDown==true` 时**强制 `remainSec=null`**，README 漏写该规则。
5. **契约 §12.1 要求的离线提测包未满足**：包内只有 19 帧样例 + 统计 JSON，缺 4 个规定 NDJSON（导航/巡航/红灯读秒/超时恢复）与 `meta.json`；94,216 帧原始 `rx.ndjson` 未随包提供，stats 只能做内部算术一致性核对，不能独立复算 p95。

---

## 1. 下载与校验

| 项 | 期望 | 实测 | 结果 |
| --- | --- | --- | --- |
| zip 大小 | 171,257,093 B | 171,257,093 B | PASS |
| zip SHA-256 | `f66cc6c40851ab5ce06064e0a13fd6fc5a128f61fed4679e0590725f8476e967` | 同左 | PASS |
| 下载方式 | 支持 206 分段 | 8 段并行 Range GET（每段 21,407,137 B，末段 21,407,134 B），均返回 206，拼接后校验 | PASS |
| zip 完整性 | — | `unzip -t`，15 个条目无 CRC 错误 | PASS |
| APK SHA-256 | 前缀 `6313d932…0834a` | `6313d9321914fc61f7beaa10924fde9ee057fffe058359a9ae256d9bb190834a` | PASS |
| `SHA256SUMS.txt` | 逐条校验 | 14 条全部哈希+大小匹配 | PASS |

`SHA256SUMS.txt` 逐条结果：

| 文件 | 大小 (B) | 结果 |
| --- | ---: | --- |
| `README.md` | 10,207 | OK |
| `build/build2.ps1` | 2,881 | OK |
| `build/listen_47600.ps1` | 1,307 | OK |
| `build/repack.py` | 1,567 | OK |
| `hmi-nav-signal-contract.md` | 38,405 | OK |
| `out_ns18_signed.apk` | 171,216,446 | OK |
| `samples/rx-sample.ndjson` | 4,510 | OK |
| `samples/stats.json` | 1,176 | OK |
| `src/Boot.java` | 2,294 | OK |
| `src/NavData.java` | 6,410 | OK |
| `src/NavNormalize.java` | 12,206 | OK |
| `src/NavSignalBridge.java` | 25,211 | OK |
| `src/Reflect.java` | 3,484 | OK |
| `src/TcpSink.java` | 3,007 | OK |

说明：

- `SHA256SUMS.txt` 每行末尾带 `(大小)` 后缀，直接 `sha256sum -c` 会按完整文件名解析失败；按 `hash + path + (size)` 解析后逐条校验全部通过，**不是文件不一致**。
- APK 内确认存在 `classes6.dex`（28,404 B）与 `classes.dex`–`classes5.dex`；未执行 `apksigner verify`、未验签名证书、未装机/未验 `classes2.dex` 偏移；APK 内容与签名真实性只验到 SHA-256 与 zip 结构层。

---

## 2. README 与 samples 复算

### 2.1 样例文件结构

| 检查项 | 实测 | 结论 |
| --- | --- | --- |
| 文件大小 / 行数 | 4,510 B / 19 行 | 与声明 19 帧一致 |
| BOM | 无 BOM（首字节 `{`） | 线上无 BOM 口径一致；注意 README §7 说录制文件由 PowerShell 写入带 BOM，但本样例文件本身无 BOM |
| 单行长度 | 103–260 B | README 写「实测 150–400 B」下限不符；契约写典型 0.5–1 KB 偏大（见 §4.3） |
| 顶层字段 | 19/19 恰为 `v, ts, seq, ttlMs, guideState, turn, lanes, light` 8 个字段，无多无少 | 符合契约 §1.1 |
| `v` / `ttlMs` | 19/19 为 `v=0`、`ttlMs=1500` | 符合契约 |
| `ts` | 19/19 为 13 位；范围 `1797378748343`–`1797380963410`（UTC 2026-12-15 23:52:28 至 2026-12-16 00:29:23） | 符合 epoch ms |
| `guideState` | `idle` 2 帧、`navigating` 17 帧、`cruise` 0 帧 | `cruise` 未验 |
| `turn` | 17 帧 `navigating` 全部 `{"type":"uturn","distanceM":71,"roadName":"天慧路"}`；2 帧 `idle` 为 `null` | 仅见 uturn/71m/天慧路 |
| `lanes` | 19/19 为 `[]` | 非空分支未验 |
| `light` | 16 帧非 null、3 帧 null（2 帧 idle + 1 帧 navigating 无灯） | 见下 |

### 2.2 灯色码与字段复算

| 色 | 帧数 | `colorCode` | `color` | `dirCode` | `id` | `distM` | `remainSec`（4 帧） | `endAt`（4 帧） |
| --- | ---: | ---: | --- | ---: | --- | ---: | --- | --- |
| G | 4 | 3 | G | 0 | `16903905210` | 1043 | 106, 106, 106, 106 | null ×4 |
| R | 4 | 1 | R | 0 | `16903905210` | 1043 | 2, 2, 2, 2 | null ×4 |
| Y | 4 | 2 | Y | 0 | `16903905210` | 1043 | null ×4 | null ×4 |
| YB | 4 | 4 | YB | 0 | `17077169260` | 1539 | null ×4 | null ×4 |

- 码色一一对应 16/16 正确（1/R、2/Y、3/G、4/YB）；样例无 `colorCode=0/*`。
- `dirCode` 16/16 为 0（S）；1/2/3 在运行时未覆盖。
- `YB` 的 `remainSec` 16 帧中 4/4 为 null，符合契约 §4.1「YB 不出数字」。
- `Y` 的 `remainSec` 4/4 为 null，与契约 §4.1 表「黄环 + remainSec 数字」的字面不一致，但与 §4.2「无倒计时只出环与标签」兼容；README 已说明「Y 帧该灯无倒计时」。
- `remainSec=0`、`remainSec>999` 截断、`distM=null/0/>99999` 在样例中均未出现。

### 2.3 频率：10Hz / 1Hz 复算

| 来源 | 状态 | 间隔样本数 | p50 | p95 | p99 | min | max |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **19 帧样例复算** | `navigating`（4 个 4 帧块内） | 12 | 100 ms | 101 ms | — | 100 ms | 101 ms |
| **19 帧样例复算** | `idle`（2 帧之间） | 1 | — | — | — | 1005 ms | 1005 ms |
| stats 声明（未独立复算，原始 rx.ndjson 未提供） | `navigating` | 93,664 | 100 ms | 101 ms | 101 ms | 50 ms | 185 ms |
| stats 声明（未独立复算） | `idle` | 548 | 1002 ms | 1010 ms | 1078 ms | 1001 ms | 606,042 ms |

结论：

- 样例内 12 个 `navigating` 相邻帧间隔全部 100–101 ms，与 10Hz 口径一致；样例无法独立验证 94,216 帧整体的 p95=101ms（只能确认分布形态一致）。
- 样例 `idle` 间隔 1005 ms，符合 1Hz 心跳；stats 的 `idle max=606,042 ms` 被说明为测试中断空档，但包内没有分段数据可剔除空档后复算「正常最大间隔」，因此契约 §12.2「idle 心跳间隔 ≤1500 ms」在完整录制上未独立证明（p99=1078ms 只说明绝大多数 ≤1.5s）。

### 2.4 倒计时与绿灯复算

- `G` 块 4 帧（约 302 ms）`remainSec` 恒为 106，**未递减**；`R` 块 4 帧（约 301 ms）恒为 2，**未递减**。
- 19 帧样例内**没有任何 `remainSec` 递减序列、没有到 0、没有 15s 连续读秒**；README 中「绿灯倒计时逐秒递减，与百度界面 101 ↔ 帧 102→101 对得上」**无法用随包样例复算**，只能视为生产端口头声明（原始 94,216 帧文件未提供，stats 也只有分布无 remainSec 序列）。
- 结论：绿灯/红灯倒计时 1Hz 递减口径在本次交付中应标「未独立验证」。

### 2.5 `endAt` 关系复算

- 16 帧有灯样例 `endAt` 全部为 `null`；3 帧无灯为 `light: null`。
- `NavSignalBridge.java` 第 603 行硬编码 `"endAt":null`；README §3 明写「`endAt` 恒 `null`（v0 桥不计算）」。
- 契约 §4.2 的校验式 `|endAt - (ts + remainSec×1000)| ≤ 2000ms` **在本次交付中没有可检验样本**，应标未验；且当 `remainSec=null`（含 YB、无倒计时 Y）时该公式无定义（见 §4.3）。

### 2.6 `seq`、`ts` 与样例顺序

- 样例文件**不是按时间排序**：按文件顺序，`ts` 在第 7→8 行出现 `-2359 ms` 回退；按 `ts` 升序重排后，`seq` 顺序为：
  `1, 2`（idle）→ `234`（navigating）→ `157, 158, 159, 160`（navigating）→ `178, 179, 180, 181` → `1238, 1239, 1240, 1241` → `7643…7646`。
- 可确认的 `seq` 回退只有一处：`234 → 157`，同时 `ts` 从 `1797379903769` 增至 `1797380213059`（+309,290 ms），且两段应用态都是 `navigating`。这符合契约 §5.1「seq 回退但 ts 更大 → 生产端重启，重锁」的模型，但与 §1.1「逐帧严格递增」字面冲突。
- README §2 举例「录制文件里能看到 seq 2→234→178 这类跳变」与 19 帧样例的实际时间顺序（2→234→157→…→178）不符，属文档描述不精确。
- `stats.json` 写 `"seq_monotonic_violations": 0`，但样例已存在一次回退；若该值为 0，只能是统计时把「重启回退」排除在违例之外，而 `stats.json` 未给定义，需澄清。
- 源码 `NavSignalBridge.seq` 是实例字段，进程重启从 0 开始、首帧 `seq=1`；与 README「地图进程重启后从 1 重计且 ts 更大」一致。

### 2.7 `stats.json` 内部算术一致性

| 检查 | 结果 |
| --- | --- |
| 总帧数 | `94,216` = `idle 550` + `navigating 93,666` ✓ |
| 灯帧数 | `5,829` = `R 432` + `G 872` + `Y 30` + `YB 4,495` ✓（占比 7.41% / 14.96% / 0.51% / 77.12%） |
| 灯帧占全部帧 | `5,829 / 94,216 = 6.19%` ✓ |
| turn 分布 | `uturn 93,666` = 全部 navigating 帧 ✓ |
| lanes 非空 | `0` ✓ |
| 间隔样本数 | `navigating n=93,664 = 93,666−2`；`idle n=548 = 550−2` → 每个状态至少 2 个连续段（或按重启切开）。README 未解释该分段，但可解释为多次进程重启/修剪 |

限制：原始 `rx.ndjson` 未随包提供，以上只验证了 `stats.json` 自身的算术自洽，**不能独立复算 p50/p95/p99/max 或 94,216 帧字段分布**。

---

## 3. 与契约 v0 逐字段对齐

对照对象：包内 `hmi-nav-signal-contract.md`（v0）。源码复核文件：`src/NavNormalize.java`、`src/NavSignalBridge.java`、`src/TcpSink.java`、`src/NavData.java`、`src/Boot.java`。

### 3.1 信封与 `guideState`

| 契约字段/约束 | 实测/样例 | 判定 |
| --- | --- | --- |
| 8 个顶层字段齐全，全量快照 | 19/19 恰好 8 字段 | 对齐 |
| `v=0` 固定 | 19/19 = 0，源码固定 `"v":0` | 对齐 |
| `ts` 13 位 epoch ms，发送瞬间 `currentTimeMillis()` | 19/19 13 位；源码 `System.currentTimeMillis()` | 对齐 |
| `seq` ≥0、逐帧严格递增 | 单进程内 +1；跨进程重启回退（样例 234→157，ts 更大） | **字面冲突**：§1.1 说严格递增，§5.1 又允许重启回退 |
| `ttlMs=1500` 固定 | 19/19 = 1500，源码 `TTL_MS=1500` | 对齐 |
| `guideState` ∈ idle/navigating/cruise | 样例仅 idle/navigating；cruise 0 帧 | `cruise` **未验** |
| `idle` 时 turn=null, lanes=[], light=null | 2/2 idle 帧满足，源码在 idle 强制清空 | 对齐（仅 2 帧样例） |
| `navigating` 时 turn 必须非 null | 17/17 样例非 null；但源码 `NavNormalize.turn` 可返回 null，§2/§5.2 也允许 | **契约内部冲突** |
| `cruise` 时 turn 必须 null | 源码 `state==ST_NAV ? guideTurn : null` 保证；无实测帧 | 逻辑对齐，**未验** |
| 状态去抖 ≥500ms，变化 ≤100ms 发帧 | 源码 500ms 去抖 + 50ms tick；样例 idle→navigating 间隔 1,154,421 ms，无法测去抖/延迟 | 实现存在，**运行时未验** |
| `isCruise==false` 时用 `isLightCruise` 兜底判 cruise | 源码 `NavSignalBridge.readState` 第 391–397 行；README §3 称 isLightCruise 仅打日志 | **README 与源码冲突** |

### 3.2 `turn`

| 契约字段/约束 | 实测/样例 | 判定 |
| --- | --- | --- |
| `type` ∈ straight/left/right/uturn | 样例 17/17 = uturn；映射表仅源码可见 | uturn 已验；其余三向**未验** |
| `distanceM` 整数米 0–99999，为「到本次转向动作的距离」 | 样例恒 71；README §5：`distanceToNextTurn=71`，App 界面写「13 米进入天慧路」，`remainDistance=13` 与 UI 一致 | **语义冲突/口径未定**（见 §4.3） |
| `roadName` 为转向后进入的目标路名，1–32 字符 | 样例恒「天慧路」；源码优先 `nextRoadName`，空则回退 `roadName`，清洗控制符并截 32 | 字段口径对齐；UI 对照未验、截断未验 |
| 任一项缺失/映射失败整组 `turn: null` | 源码 `NavNormalize.turn` 返回 null；样例无 null 分支 | 实现有，**未验** |
| `navigating` 时 turn 非 null | 见上，契约 §1.1/§1.2/§11 与 §2/§5.2 自相矛盾 | **契约冲突** |

### 3.3 `lanes`

| 契约字段/约束 | 实测/样例 | 判定 |
| --- | --- | --- |
| 数组按驾驶员视角左→右，长度 0–5 | 样例 19/19 `[]`；stats 非空 0 帧 | 非空分支**未验** |
| 元素 `dir` ∈ 四向、`recommended` boolean | 样例无元素 | **未验** |
| 非空时至少一条 `recommended: true` | 源码无推荐返回 `EMPTY`；样例无元素 | 实现有，**未验** |
| `>5` 非法/整组不出 | 源码 `n>5` 返回 `EMPTY`（`[]`）；无实测 | 实现有，**未验** |
| 复合车道选一个主方向 | 源码优先当前 turnType → 推荐方向 → 首方向；无实测 | 实现有，**未验** |
| `onLaneInfoUpdated` 回调 | README 称全程未触发；源码两套 listener 均挂 | 回调未触发，**未验** |

备注：`NavData.mapLaneDir` 把 `BACK(4)` 与 `RIGHT_BACK(7)` 都映射为 `uturn`，`RIGHT_BACK` 语义是否应为右转/掉头未实证，属待实车对照项。

### 3.4 `light`

| 契约字段/约束 | 实测/样例 | 判定 |
| --- | --- | --- |
| `light: null` 表示无灯/不可信/多方向不收敛 | 样例 1 帧 navigating 无灯为 null、2 帧 idle 为 null；源码多候选返回 null | 对齐 |
| `id` string\|null，1–64 字符，跨帧稳定 | 样例 2 个 id：`16903905210`（G/R/Y 块）、`17077169260`（YB 块）；同块内稳定 | 字段对齐；跨路口/跨长时间稳定性**未验** |
| `colorCode` 0–4，`color` ∈ `*/R/Y/G/YB` 一一对应 | 样例 1/R、2/Y、3/G、4/YB 各 4 帧，16/16 一致；0/* 未出现 | 1–4 对齐；0/* **未验/生产端不发** |
| `dirCode` 0–3（S/L/R/U） | 样例 16/16 = 0；1/2/3 未出现 | 0 对齐；1/2/3 **未验** |
| `remainSec` 0–999\|null；YB 必须 null | 样例 G=106、R=2、Y=null、YB=null；无 0、无递减、无 >999 | 部分对齐；0/递减/截断**未验** |
| `endAt` epoch ms\|null，与 `ts+remainSec×1000` 差 ≤2000ms | 16/16 = null；源码硬编码 null | 可选字段对齐；**一致性关系未验** |
| `distM` 0–99999\|null，整数米 | 样例 1043/1539；无 null/0/>99999 | 对齐；边界**未验** |
| 原始四层结构 `mTrafficLights→mCrossLights→mDirectionLights→mPeriodLights` | README/源码注释：vc1655 实际 `mTrafficLights` 已是扁平 `List<BDDirectionLightInfo>`；源码兼容旧嵌套 | **与契约 §4 背景描述及既有条目冲突**（见 §4.3） |
| 选路保守规则 | 源码：`isCurCross==true` 子集；空时仅「有效且唯一」兜底，否则 null；多 cur 且多个 `mCrossIndex` → null；再选唯一 `mTargetDirection==true` | 实现有；README 称 `isCurCross` 从未为 true，全部走唯一灯兜底，多候选分支**未验** |
| `Y` 灯倒计时 | 样例 Y 4 帧 `remainSec=null`；契约 §4.1 表写「黄环 + remainSec 数字」 | **契约措辞冲突**（§4.2 兜底可解释） |
| `mShowCountDown` 无 true 时 `remainSec` 强制 null | 源码 `if (countable.isEmpty()) remainSec = null`；README 未写该规则 | **README 与源码不一致** |

### 3.5 协议、频率、超时与验收

| 契约约束 | 实测/README/源码 | 判定 |
| --- | --- | --- |
| TCP `127.0.0.1:47600`，我们侧监听，地图 App 作为客户端 | README §2、`TcpSink` `HOST=127.0.0.1` / `PORT=47600` | 对齐 |
| NDJSON UTF-8 无 BOM、单行 `\n`、≤16KB | 样例无 BOM、19 行；源码 `(frame+"\n").getBytes("UTF-8")` | 对齐；样例单行 103–260 B（见下） |
| 断线 500–2000ms 重连、重连只发最新快照、无 ACK | README：连接超时 300ms、连接失败每 1000ms 重试、写失败/断线 800ms 后重连、连上即发最新一帧、无 ACK；源码一致 | 落在范围，但细节未入契约 |
| `navigating/cruise` ≥10Hz，p95≤150ms，max≤500ms | 样例 12 个间隔 100–101ms；stats 声明 p95=101、max=185 | 样例与声明一致（全量未独立复算） |
| `idle` 1Hz，最大间隔 ≤1500ms | 样例 1 个间隔 1005ms；stats p95=1010、p99=1078、max=606,042（测试中断空档） | 正常段看似满足；**全量最大间隔未验** |
| 状态变化/语义变化 ≤100ms 出帧，去抖 500ms | 源码 50ms tick、500ms 去抖、变化 ≥50ms 节流补发 | 实现对齐，**运行时未验** |
| 断流 1500ms 退场/恢复 | 包内无超时/断流录制，未验 | **未验** |
| §12.1 离线提测包：4 个 NDJSON + meta.json | 仅 `samples/rx-sample.ndjson`（19 帧）+ `stats.json`；无 01-nav/02-cruise/03-red-light/04-timeout、无 meta.json | **不满足验收交付要求** |

---

## 4. 差异清单

### 4.1 契约里有、实测没覆盖的

**明确三项（与任务给定一致，已复核）：**

1. **`lanes` 非空**：19 帧全 `[]`；94,216 帧统计 `lanes_nonempty_frames=0`；`onLaneInfoUpdated` 全程未触发。非空结构、顺序、`recommended`、>5 截断/隐藏、复合车道折叠均未验。
2. **`cruise`**：19 帧与 94,216 帧统计均无 cruise 帧；桌面巡航入口落到扫码页，`isCruise()` 恒 false。`cruise` 下 `turn=null`、巡航车道/巡航班灯通道全未验。
3. **`navigating→idle` 回落**：样例按 ts 排序只有 `idle→navigating`（且间隔 19 分钟，无法测 500ms 去抖/切换延迟），无 `navigating→idle`，也无退出导航/断流/恢复录制。

**另外未覆盖的契约项：**

- `turn.type` 的 `straight/left/right`（样例仅 uturn）；`turn:null` 的映射失败分支；`roadName` 非「天慧路」、32 字符截断、控制字符清洗。
- `light.dirCode` 1/2/3（仅见 0）；`colorCode=0/*`；`remainSec=0`、递减序列、>999 截断；`distM=null/0/>99999`；`id=null`。
- 多路口/多方向分支：`isCurCross=true`、多个 `mCrossIndex`、多条 `mTargetDirection=true`、混合颜色 `mPeriodLights`；README 自述 `isCurCross` 未见 true，实测全走「唯一有效灯」兜底。
- `endAt` 非空及其与 `ts+remainSec×1000` 的 ±2000ms 关系（16/16 为 null）。
- 超时退场（1500ms）、恢复入场（1840ms/300ms）、`stale`、`seq-reset` 日志、`clock-skew`、坏行丢弃计数、新连接替换旧连接、断线重连行为。
- `idle` 正常段最大间隔 ≤1500ms（606s 空档外的 max 未知）；`navigating` 全量 p95/max 只能读 stats 声明，不能独立复算。
- 车机 HDB 直装、副屏落屏验收、真车 GPS 移动路段；当前只在 MuMu 静态起点验证。

### 4.2 实测/交付有、契约没写的

| # | 实测/交付中的事实 | 契约缺什么 |
| --- | --- | --- |
| 1 | 生产端连接细节：连接超时 300ms；连接失败每 1000ms 重试；写失败/断线 800ms 重连；连上立即发最新全量快照；无应用层 ACK（README §2、`TcpSink`） | 契约 §10.2 只写「500–2000ms 重连」，未给连接超时、重试间隔、首帧行为；接收端需在 300ms 内 accept 否则被视作失败 |
| 2 | 生产端节拍：50ms tick、active 100ms、idle 1000ms、状态去抖 500ms、变化 ≥50ms 节流补发（`NavSignalBridge`） | 契约 §1.2/§8 只给结果要求，未写 50ms 节拍与 500ms 去抖的具体实现；建议明确「物理切换先去抖 500ms，提交后 ≤100ms 出帧」 |
| 3 | 进程重启 `seq` 从 1 重计且 `ts` 更大；录制由多次重启拼接（样例 234→157） | 契约 §1.1「严格递增」与 §5.1 `seq-reset` 并列但未区分「进程内递增 / 跨进程可回退」；stats 的 `seq_monotonic_violations: 0` 未定义 |
| 4 | 生产端把 `colorCode=0`/越界归一成 `light:null`，不发 0/*（`NavNormalize` 第 265–268 行、`buildContent` 第 589–591 行） | 契约 §4.1 仍把 0/* 列为可发枚举并配画面；未声明「生产端 v0 永不发 0/*，统一发 null」 |
| 5 | `Y` 灯可无倒计时，样例 `remainSec=null`（README §3） | 契约 §4.1 表对 Y 写「+ remainSec 数字」，未标注可空 |
| 6 | 无 `mShowCountDown==true` 的周期时源码强制 `remainSec=null`（`NavNormalize` 第 269–271 行） | README 写「没有则全取」但漏写强制 null；契约 §4 未规定生产端该归一细节 |
| 7 | `id` 取「最终选中方向灯」的 `mLightId`（唯一兜底时该灯未必 `mTargetDirection==true`）；README §3 写成「`mTargetDirection` 那条的 mLightId」 | 契约只要求 id 稳定；README 表述与源码不完全一致 |
| 8 | 真实 vc1655 `mTrafficLights` 为扁平 `List<BDDirectionLightInfo>`；源码兼容旧四层（README §3、`NavNormalize.flattenDirs`） | 契约 §4 背景仍写四层展开；既有条目 `hmi-baidu-guide-signals`/`hmi-traffic-light-render` 也按四层描述 |
| 9 | `isLightCruise` 在源码中参与 cruise 兜底判定（`NavSignalBridge` 第 391–397 行），README §3 说「仅打日志」 | README/源码冲突；契约未规定 producer 的 state 来源 |
| 10 | 录制脚本产出的 NDJSON 文件可能带 UTF-8 BOM（README §7/stats notes），线上 TCP 无 BOM；随包 `rx-sample.ndjson` 本身无 BOM | 契约只约束线上流无 BOM；离线交付验收需明确「离线样例文件也必须无 BOM 或接收端容忍 BOM」 |
| 11 | 实际单行 103–260 B（19 帧样例） | 契约 §8 写「典型 0.5–1KB」偏大；README 写「实测 150–400 B」下限也与样例不符 |
| 12 | 离线包未按 §12.1 提供 4 个 NDJSON + `meta.json`；无超时/恢复/巡航/读秒样本 | 验收节未规定「缺项即不通过」的硬门禁，需在执行层补 |

### 4.3 字段含义或枚举冲突

| # | 冲突/歧义 | 契约 v0 说法 | 实测/源码说法 | 影响 |
| --- | --- | --- | --- | --- |
| 1 | **`navigating` 下 `turn` 是否可 null** | §1.1/§1.2/§11：必须非 null；但 §2 口径、§5.2：映射失败可 `turn:null`、卡整组淡出；§9 反例也允许 | 源码 `NavNormalize.turn` 在类型映射失败/距离越界/路名为空时返回 null；样例 17/17 非 null 只因起点固定 | 合同自相矛盾；按 §1.2 严格验收会把合法的「导航中无转向卡」判非法 |
| 2 | **`turn.distanceM` 语义** | §2：到本次转向动作的距离，0–99999 整数米 | 源码取 `distanceToNextTurn=71`；README §5：App 界面写「13 米进入天慧路」，`remainDistance=13` 与 UI 一致 | 同一时刻 71 vs 13，差 58m；直接上屏可能与地图 UI 不一致，必须实车/同屏对照定口径 |
| 3 | **`Y` 灯 `remainSec`** | §4.1 表：`Y` → 黄环 + `remainSec` 数字 + 标签 | 样例 Y 4/4 `remainSec=null`；README：该灯无倒计时 | 契约表字面要求会与实测冲突；需按 §4.2 可空口径改表 |
| 4 | **`colorCode=0/*`** | §4.1/§11 允许并校验 0/* 对应；§4.1 说等价 `light:null` | 生产端 0/越界直接返回 `light:null`，从不下发 0/* | 枚举覆盖口径不一致；验收清单若要求出现 0/* 将永远无法满足 |
| 5 | **`seq` 单调性** | §1.1：逐帧严格递增；§5.1：重启可 seq 回退但 `ts` 更大 | 样例时间序 234→157（ts +309,290ms）；源码实例 seq 重启归 0/1；stats 又写 `seq_monotonic_violations=0` | 若接收端按 §1.1 丢 `seq<=last` 会把重启后所有帧丢掉直到 seq 超过旧值；必须按 §5.1 的 ts 判据重锁并澄清 stats 定义 |
| 6 | **`endAt` 可空与关系式** | §4.2/§11：若提供须 13 位 epoch ms 且与 `ts+remainSec×1000` 差 ≤2000ms；`endAt` 与 `remainSec` 都为 null 按无倒计时 | 生产端恒发 null；`remainSec=null`（Y/YB）时「与 remainSec×1000 相差 ≤2000ms」无定义 | 校验规则对 null remainSec 不完整；v0 实际不消费，建议明确 null 语义与「v0 生产端可不提供」 |
| 7 | **四层 vs 扁平灯结构** | §4 写 `mTrafficLights → mCrossLights → mDirectionLights → mPeriodLights` 原始多层结构 | README/源码注释：vc1655 实际 `mTrafficLights` 已是扁平 `List<BDDirectionLightInfo>`；源码兼容两者 | 不影响契约字段输出，但影响既有条目字段说明与后续改包适配 |
| 8 | **`isLightCruise` 语义** | 契约只要求生产端给出 `guideState`，未提原始来源 | 源码在 `isCruise()==false` 时用 `isLightCruise` 兜底判 cruise；README 说仅打日志 | 可能导致 `cruise` 在未实证条件下被误判；实车巡航未验前风险未暴露 |
| 9 | **单行大小** | §8：典型 0.5–1KB；§10.2 上限 16KB | 样例 103–260 B；README 写 150–400 B | 仅容量估算偏差，不影响协议；建议按实测修正 |

---

## 5. 契约 v0.1 最小修订清单

只列最小改动，不改冻结值、不改 P3 时间轴/事件包络/rc 规则。标注「仍需实车」的条目必须在真车验收后才算关闭。

| # | 改哪一句（位置） | 建议改成 | 为什么 | 依据（实测/样例/源码） | 仍需实车？ |
| --- | --- | --- | --- | --- | --- |
| R1 | §1.1「`turn`：`navigating` 时非 null」；§1.2 表「`navigating`：`turn` 必须为非 null 对象」；§11 对应勾选项 | 改为「`navigating` 时 `turn` 应为非 null 对象；若转向类型映射失败/距离或路名缺失，允许整组 `turn:null`，接收端按 §5.2 让导航卡整组淡出（不画半卡）」 | 消除 §1 与 §2/§5.2 的内部矛盾，与生产端实现一致 | 源码 `NavNormalize.turn` 返回 null；§2 口径、§5.2、README §3；样例 17/17 非 null 但 null 分支已实现未触发 | 否（条款对齐）；映射失败分支需实车/多路况补验 |
| R2 | §2「`turn.distanceM` 是到本次转向动作的距离」口径 | 增补一句：「v0.1 暂以生产端 `distanceToNextTurn` 为候选口径，但与地图界面 `remainDistance` 不一致（实测 71m vs 13m），在实车同屏对照定档前不得把 71 当作已验收事实；定档后二者取其一并锁定」；同时在 §12.2 #5 加入同屏差值判据 | 当前 71m 与 UI 13m 冲突，直接上屏会与导航界面矛盾 | README §5 明写 `distanceToNextTurn=71`、UI「13 米进入天慧路」、`remainDistance=13`；样例 `distanceM=71` | **是**（实车同屏对照 + 路线行程） |
| R3 | §1.1 `seq` 取值域「逐帧严格递增」 | 改为「**单进程内**逐帧 +1；进程重启可从 1 重计，此时 `ts` 必须更大；接收端按 §5.1 在 `seq` 回退且 `ts>lastTs` 时 `seq-reset` 重锁」；并统一 §11 自查项措辞 | 消除 §1.1 与 §5.1 冲突，避免接收端误丢重启后帧 | 样例按 ts 排序 `234→157`，ts +309,290ms；源码 `seq` 为实例字段重启归零；README §2 明写重启从 1 重计 | 否（协议层可定）；建议补一次多重启录制验证 `seq-reset` 日志 |
| R4 | §4.1 表 `Y` 行「黄环 + `remainSec` 数字 + `黄灯` 标签」 | 改为「黄环 + `remainSec` 数字（若 `remainSec` 非 null）+ `黄灯` 标签；为 null 时按 §4.2 只出环与标签」 | 与真实 Y 帧无倒计时一致，也与 §4.2 一致 | 样例 Y 4/4 `remainSec=null`；README §3「Y 帧 remainSec=null（该灯无倒计时）」 | 否（样例已证）；Y 是否始终无读秒需真车再看 |
| R5 | §4.1 码表 `0 /*` 行与 §11 码色自查项 | 增补「生产端 v0 对未知/越界/`*` 灯一律发 `light:null`，**不发 `colorCode=0`**；接收端仍保留 0/* → 隐藏的兼容分支」；§11 自查项改为「若出现 `light` 则 `colorCode∈1–4` 且与 `color` 对应」 | 生产端从不发 0/*，保留旧枚举会制造无法满足的验收项 | 源码 `NavNormalize` 第 265–268 行返回 null、`buildContent` 第 589–591 行输出 null；样例仅 1–4；§4.1 本身说 0 等价 light:null | 否 |
| R6 | §4.2 `endAt` 校验与 §11 对应项 | 改为「`endAt` 为可选保留字段；生产端 v0 允许恒发 `null`，接收端不得要求非空。若将来提供，须为 13 位 epoch ms；当且仅当 `remainSec` 为非负整数时才校验与 `ts+remainSec×1000` 差 ≤2000ms；`remainSec=null`（含 YB/无倒计时）时必须为 `null`」 | 当前公式对 null remainSec 无定义；实测全 null，原条款不可验收 | 16/16 灯帧 `endAt=null`；源码硬编码 `"endAt":null`；README §3；样例 Y/YB remainSec=null | 否（v0 明确可不发）；若将来要求 endAt 需实车/改包另验 |
| R7 | §4 `light` 表 `dirCode`、§4.1 表及 §12.2 验收项 | 在表下加「已实测覆盖：`colorCode 1–4`、`dirCode=0(S)`；`dirCode 1/2/3(L/R/U)` 与 `colorCode=0` 尚无实测，保持字段定义但验收时标未验」；不删枚举 | 防止把未覆盖的 L/R/U 灯当成已验收 | 样例 `dirCode` 16/16=0；README §5 列明未验项 | **是**（左/右/掉头方向灯 + 多方向路口） |
| R8 | §4 首段四层结构描述与 §4.2 选路口径 | 增补「vc1655 实际 `mTrafficLights` 为扁平 `List<BDDirectionLightInfo>`（`isCurCross`/`mTargetDirection`/`mPeriodLights` 挂同一项），兼容旧四层；选路：`isCurCross==true` 子集为空时仅在有效方向灯唯一时兜底，多候选一律 `null`（不按 `mCrossIndex` 猜）」 | 与探针实测/源码一致，避免后续按旧四层或 `mCrossIndex` 规则实现偏差 | README §3/§4；`NavNormalize.flattenDirs`/`light`；README §5 称 `isCurCross` 未见 true、实测全走唯一灯兜底 | **是**（`isCurCross=true`、多候选/多方向分支） |
| R9 | §1.2 / §8 状态切换时延 | 增补「500ms 去抖是**提交前**条件；提交后 ≤100ms（实测节拍 50ms tick，变化补发 ≥50ms 节流）出帧」；§8 加「去抖等待不计入 ≤100ms」 | 消除「去抖 500ms」与「语义变化 ≤100ms」的字面矛盾 | 源码 `TICK_MS=50`、`STATE_DEBOUNCE_MS=500`、`changed && since>=50`；README §2「切换前去抖 500ms，状态切换 ≤100ms 出帧」 | 否（条款澄清）；实际切换时延需录制 |
| R10 | §10.2 连接行为行 | 把「断开后 500–2000ms 重连」细化为「实测生产端：连接超时 300ms；连接失败每 1000ms 重试；写失败/断线 800ms 后重连；连上立即发最新一帧全量快照；无 ACK」，并注明「接收端须保证 300ms 内完成 TCP 监听/accept」 | 接收端实现若 accept/启动慢会反复超时重连；原范围太宽 | README §2；`TcpSink` 300ms/1000ms/800ms；`NavSignalBridge` 连接即发最新帧 | 否 |
| R11 | §8 带宽量级「单帧典型 0.5–1KB」 | 改为「单帧实测 103–260 B（19 帧样例；含 8 字段+转向+单灯），10Hz 约 1–2.6 KB/s；上限仍 16KB」 | 估算偏差，影响接收端缓冲/日志预期但不影响协议 | 19 帧样例逐行字节数 103–260 B；README 写 150–400 B 亦偏离实测下限 | 否 |
| R12 | §12.1 / §12.2 验收交付与统计口径 | 增补硬性要求：(a) 必须提供完整原始 NDJSON（或可按行复算的聚合口径），(b) `stats.json` 须定义 `seq_monotonic_violations`（重启回退是否计入）并单独给 `seq_resets`，(c) idle max 须排除声明的测试中断段或给出分段统计，(d) 4 个规定 NDJSON + `meta.json` 缺一不收，(e) 加入 `cruise`、`lanes` 非空、`navigating→idle`、1500ms 超时退场的必测项 | 当前包只有 19 帧样例 + 自洽 stats，无法独立复算全量 p95/读秒，且 §12.1 交付要求未满足 | 包内文件清单仅 `rx-sample.ndjson`+`stats.json`；stats `seq_monotonic_violations=0` 与样例回退冲突；idle max=606,042ms 为测试空档 | 否（流程要求）；补测仍需 MuMu/实车 |
| R13 | README §3 `isLightCruise` 描述与源码 | 若改 README/生产端：把「仅打日志」改为「`isCruise()` 为 false 时以 `isLightCruise()` 兜底判 `cruise`」，或在契约/验收中要求生产端在实车巡航未验前不得仅凭该标志报 `cruise`（避免误报巡航态） | 避免 README 与源码不一致导致误判 cruise；当前 cruise 0 帧无法暴露 | `NavSignalBridge.readState` 第 391–397 行 vs README §3；统计 cruise=0、isCruise 恒 false | **是**（实车巡航验证该标志语义与是否真触发） |
| R14 | §4 灯归一化规则（可写入生产端附注） | 补一条「`mShowCountDown==true` 的周期为空时，即使 `mRemainSec` 有值也输出 `remainSec:null`；YB 强制 null」；同时修正 README「没有则全取」的遗漏表述 | README 漏写规则，会导致按 README 复现生产端时 Y/无倒计时灯误出数字 | 源码 `NavNormalize` 第 238–244、269–274 行；样例 Y/YB remainSec=null | 否（源码已实现）；不同灯型实车复核 |
| R15 | §12.2 #5 倒计时正确性判据 | 补充「README 声称的绿灯逐秒递减与 UI 对照（101 ↔ 102→101）必须用≥15s 连续 NDJSON 复算 remainSec 单调序列后才能关闭」 | 当前 19 帧样例无递减，不能凭文字声明通过验收 | 样例 G 106×4 / R 2×4 恒定；无 15s 读秒录制 | **是**（实车或可持续模拟路段） |

---

## 6. 遗留风险与明确未验清单

1. **未独立复算项**：94,216 帧全量 p50/p95/p99/max、状态分布、灯色分布、`turn` 分布、`lanes_nonempty_frames` 均仅来自 `stats.json` 声明；包内无原始 `rx.ndjson`，只验证了 stats 算术自洽。
2. **未验功能分支**：`lanes` 非空、`cruise`、`navigating→idle` 回落、超时退场/恢复、`turn:null`、`dirCode 1/2/3`、`colorCode=0/*`、`isCurCross=true`/多候选、`remainSec=0`/递减/>999、`distM` 边界、`endAt` 非空关系、坏行/重连/替换连接、断流 1500ms 视觉退场。
3. **语义待定**：`turn.distanceM` 71m vs UI 13m；`isLightCruise` 是否可作为 cruise 判据；`Y` 灯是否可能带倒计时；`RIGHT_BACK` 映射到 `uturn` 是否合理。
4. **交付缺口**：未满足契约 §12.1 的 4 NDJSON + `meta.json`；未提供 `seq-reset`/`timeout`/`recovery` 录制；APK 未验签名/未装机/未验车机 HDB 直装。
5. **APK 审计边界**：只做 SHA-256、zip 结构、`classes6.dex` 存在性核对；未反编译核对 `classes.dex` 注入点、未验 `classes2.dex` 是否原样保留（README 声称未动）。

---

### 附：关键复算数据点

- zip：171,257,093 B；sha256 `f66cc6c40851ab5ce06064e0a13fd6fc5a128f61fed4679e0590725f8476e967`
- 契约 v0 原文：38,405 B；sha256 `25e57e7aab809a1bb4151c9f951aff9534e928736cbc9c3fc9ca1f745769cac0`
- APK：171,216,446 B；sha256 `6313d9321914fc61f7beaa10924fde9ee057fffe058359a9ae256d9bb190834a`
- 样例：4,510 B，19 帧，无 BOM；单行 103–260 B；navigating 块内 12 个间隔 100–101ms；idle 单间隔 1005ms
- 样例灯帧：16 帧（G4/R4/Y4/YB4），`endAt=null` 16/16，`dirCode=0` 16/16，`remainSec` 仅 G=106、R=2，Y/YB=null
- 统计声明：94,216 帧（navigating 93,666 / idle 550）；灯帧 5,829（R432/G872/Y30/YB4495）；turn 全 uturn；lanes 非空 0
