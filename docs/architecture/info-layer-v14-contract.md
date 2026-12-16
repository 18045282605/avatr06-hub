# 信息层 v14 实施架构与接口契约（全栈开工版）

- 输入：`avatr06-hub` PR #4 `spec: 信息层 v14 恢复 v6.1 发光层 + 转向箭头让位（−51px）`（head `f145bbe`，基线 `main@1cb7fa5`）；影响分析 `/trae/shared/agv2_ac275a347a2bef9bdf3a0106dbf936d2821755f1/pr4-v14/analysis/info-layer-v14-impact.md`；规格 v14 `content/entries/remote-screen/fs-info-layer.md`（PR #4 head）。
- 适用仓库：`avatr06-hub`（规格与站点，PR #4 仅改规格 + 生成物）、`avatr06-surge`（渲染侧：车机远端屏叠层 WebView + 信号接入，**v14 实现落点**）。
- 冻结值：`4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 发丝线 y=172 / 主角位 2016 / BAR x40–404,y≥218`，一律不改。
- 写入纪律：`content/entries/**` 是唯一事实来源；`data/*` 与 `llms.txt` 只能由 `node scripts/build.mjs` 生成；本文只做架构与契约，不改任何冻结值、时间轴、事件包络。
- 本轮未 push、未提交；规格基线以 PR #4 head `f145bbe` 为准（本地 `origin/pr4` 已取回，工作区未合并）。

---

## 0. 结论与取舍（决策记录）

| ID | 决策 | 理由 | 影响范围 / 遗留 |
| --- | --- | --- | --- |
| **D1** | v14 运行时实现只落在 **`avatr06-surge`**；`avatr06-hub` 只合并 PR #4、重建生成物、过红线门禁，**不改运行时代码** | PR #4 是「契约 + 判据」单点变更；静态站 `index.html`/`assets/js/app.js` 无需改；概念片 `render/surge/*` 不在本轮 | hub 侧仅 `content/entries/**`、`data/*`、`llms.txt`、文档；surge 新增 `assets/infolayer/`、`src/.../infolayer/`、`tools/info-layer/` |
| **D2** | 实现载体：**WebView + Canvas 叠层**（`TYPE_APPLICATION_OVERLAY` 硬贴 4032×284 像素），只画信息层 **z2–z6 + 物后轻压蒙层**；**不画 z0/z1 光场底** | `avatr06-surge/build.ps1` 已写明「WebView 叠层只负责画；信号由 SignalEngine 读 logcat」；P2 选型已否决 WebView-Canvas 做全屏光场（60fps 预算），信息层是局部叠层，走脏矩形 | CHG 的 `z0 ×0.35` 由宿主/光场调制层执行，信息层仅输出目标增益事件；离线预览用 stub 底板模拟 |
| **D3** | 内部快照统一为 **`InfoSignalV1`**（沿用参考实现 `pr4-visual/src/render/surge/info/*` 的字段名）；对外地图信号沿用 **`NavSignalV0`**（`nav-signal-contract-v0.md`）字段名，由 `NavSignalSource` 做一次翻译；规格里的 `time` / `turn` / `lyrics` / `cabin` 另一套命名只在适配层出现 | 参考实现已通过 P0 视觉回传（metrics 全 PASS），改名只会引入风险；对外 v0 契约已发给地图侧，保持字段稳定 | 适配层必须按 §3.2/§3.3 映射；`guideState` / `lanes` / `light` 语义唯一真源仍按规格 v14 |
| **D4** | 状态机、迁移轨道、渲染全部放在 **JS 核心**（WebView 内运行，与离线验收 harness 共用同一份代码）；Java 只做信号采集、协议接收、快照限频推送与窗口宿主 | 保证「离线 60fps 抽帧 = 上车同一个 `renderFrame`」，G1–G10 可离线自动门禁 | JS 零依赖、无构建步骤；Java 侧只传 JSON |
| **D5** | 时间基准统一：JS 页面内 `performance.now()` 作为单调时钟；`InfoSignalV1.ageMs` 由 `InfoSignalAdapter` 用 Android `SystemClock.uptimeMillis()` 在**同一时钟域**算好（= now − 最近一次合法导航帧接收时刻）；`=1500ms` 有效、`>1500ms` stale | 规避车机墙钟与地图 App 时钟漂移；v0 契约已明确以本机单调时钟为准 | 调试注入 `ageMs:1500/1501` 必须可复现边界 |
| **D6** | 车道层只在 **`guideState=cruise`** 时绘制（T1-cruise / T2 巡航 / R 巡航分支）；`navigating` 下即使 `lanes` 非空，T1-nav / T2-nav 也不画车道层 | v14 规格 §4.2.1 / §4.3 明确 T1-nav 只画微地图、无车道层；§8 待裁项按「正文优先」先落一版，避免野生版式 | 与 `nav-signal-contract-v0` §1.2 的「navigating 有车道则出」冲突，已在 §9 列待产品确认；不影响 `cruise` 路径 |
| **D7** | `SAFE_TEXT.l` 取 **0**（不是 §2.5 常量块残留的 404）；左缘放开，但车速覆盖区 `X57–243 × y87–184` 禁止可读文字/关键信息、BAR `x40–404,y≥218` 无墨 | §2.1（v10 取消 BAY）与 §7 第 32 条已现行有效；参考实现同值 | 渲染与门禁按 0 实现；检查脚本接受 `l: \d+` |
| **D8** | 参考实现（`pr4-visual/src/render/surge/info/*`）可作为 `assets/infolayer/` 起点，但**必须按 §7.4 的差距清单修完**才能交付 | 参考实现有 2 处 v14 规格硬伤（灯环离屏画布 124 < 128、IMM/T3/开关等迁移未实现）与若干缺数语义缺口 | 全栈不得原样拷贝即交付 |
| **D9** | 验收双层：hub 现有 `check-redlines.mjs` 5 条红线保持不变；新增 **render 侧 G1–G10** 由 `avatr06-surge/tools/info-layer/verify.mjs`（零依赖 + 本机 Chromium CDP，本环境 `/usr/local/bin/chromium` 可用）产出 `metrics-v14.json` 并 exit code 判定 | 影响分析点明 G3–G7 无自动化门禁；本机有 Chromium、hub `.audit/capture.mjs` 已有零依赖 CDP 范式可复用 | 不在 hub 仓库跨仓调用；surge 验证产物写 `out/`（已 gitignore） |
| **D10** | 未接入的真实数据源（地图/音乐/座舱/语音/事件）一律走显式 Source 接口，缺失即「整组不出」，**禁止用演示文案/上一帧/0 占位**；参考实现里的固定演示文案只允许在离线 harness 的 fixture（`fixtures.js`）出现 | 规格缺数铁律 §4.5 / §7 第 37 条；防止把 demo 字当成真实数据上屏 | 生产代码不得 import fixtures；verifier 单独校验 |

---

## 1. 仓库与目录结构（明确改哪些目录 / 文件）

### 1.1 `avatr06-hub`（规格 + 静态站：不写运行时）

| 路径 | 动作 | 说明 |
| --- | --- | --- |
| `content/entries/remote-screen/fs-info-layer.md` | 合并 PR #4 `f145bbe` | 唯一事实来源，不得手改其结论；当前 main 仍是 v13 |
| `docs/changes/20261214-info-layer-v14.md` | 随 PR #4 合并 | v14 变更留档 |
| `data/entries.json` `data/index.json` `data/entries.jsonl` `data/files.json` `data/manifest.json` `llms.txt` | 合并后跑 `node scripts/build.mjs` 生成并提交 | 禁止手改；期望 77 条 / 92 附件 / 264 标签 |
| `docs/architecture/info-layer-v14-contract.md` | 新增（本文件） | 架构契约，不进入站点数据 |
| `scripts/build.mjs` `scripts/check-redlines.mjs` `.github/workflows/ci.yml` | **不改** | 红线 5 条保持 PASS；CI 校验生成物一致 |
| `index.html` `assets/js/app.js` `assets/css/style.css` | **不改** | 条目卡/抽屉/搜索直接吃 JSON；PR #4 后自动展示 v14 |
| `render/surge/*` `render/nocturne/*` | **本轮不改** | 概念片光场与时间轴冻结；v14 渲染在 surge 仓库落地 |

合并后 hub 验收命令（均在本机可跑）：

```bash
SOURCE_DATE_EPOCH=$(git log -1 --format=%ct) node scripts/build.mjs
node scripts/check-redlines.mjs          # 期望 5 PASS / 0 FAIL
git diff -I'"generated_at"' -I'生成时间' --exit-code   # 期望 0
```

### 1.2 `avatr06-surge`（实现落点）

> 根 `src/`、根 `assets/`、根 `AndroidManifest.xml` 是唯一构建输入；`_cardwall/` 是历史参考副本，**一个字节都不要改**。`build.ps1` 用 `aapt2 -A assets` 把整个 `assets/` 打进 APK，因此 `assets/infolayer/**` 自动随包。

```
avatr06-surge/
├─ assets/
│  ├─ seed.txt                                  (不改)
│  └─ infolayer/                                【新增】随 APK 的 WebView 资源
│     ├─ index.html                             4032×284 透明叠层页；加载 core/draw/runtime
│     ├─ styles.css
│     ├─ fonts/saira-wide.woff2                 从 hub render/assets/fonts 拷贝（Saira 两档 + LICENSE）
│     ├─ fonts/saira-norm.woff2
│     ├─ core/
│     │  ├─ config.js                           唯一常量源（§5）
│     │  ├─ signal.js                           normalize(raw) → InfoFrame（§3.4）
│     │  ├─ motion.js                           迁移轨道 PLANS + sample/evaluate（§4.3）
│     │  └─ machine.js                          【新增】形态/迁移调度、打断/排队、开关/IMM/语音/R 换句（§4.4）
│     ├─ draw/
│     │  ├─ sprites.js                          文字精灵 + 6 组柔光 + 度量缓存
│     │  ├─ ring.js                             灯环（4.5px + blur 42@SS=3，逻辑画布 ≥128）
│     │  ├─ nav.js                              微地图 / 转向箭头 / 导航卡内四件
│     │  ├─ lane.js                             车道（v13 基线 + v14 发光层，只补不删）
│     │  ├─ wings.js                            音乐翼 / 座舱翼
│     │  ├─ occlusion.js                        物后轻压蒙层（k=0.90±0.03）
│     │  └─ scene.js                            renderScene(ctx, model, nowMono, opts) 合成 z2–z6
│     └─ runtime.js                             【新增】JavaBridge 接入 + rAF + 脏矩形调度
├─ src/com/avatar06/cardwall/
│  ├─ SignalEngine.java / MediaListener.java / SysProbe.java   (不改，复用)
│  └─ infolayer/                                【新增】Java 宿主与信号适配
│     ├─ InfoLayerService.java                 前台服务生命周期、副屏检测、失败重试与状态广播
│     ├─ InfoLayerOverlay.java                 WindowManager 叠层 + WebView（4032×284 硬坐标）
│     ├─ InfoLayerBridge.java                  Java↔JS 接口、日志回传、限频推送
│     ├─ InfoSignalAdapter.java                聚合 Source → InfoSignalV1 JSON（10Hz + 变化即推）
│     ├─ NavSignalSource.java                  127.0.0.1:47600 NDJSON + debug 广播，seq/ttl/ageMs
│     ├─ CabinSignalSource.java                SignalEngine/VSS → cabin 字段（缺则省略）
│     ├─ MediaSignalSource.java                MediaSession/MediaListener → music/lyrics（缺则省略）
│     └─ VehicleStateSource.java               gear/charging/mode/switches/voice/event（含调试注入）
├─ tools/info-layer/                            【新增】不进 APK 的离线验收
│  ├─ harness.html / harness.js                 9 形态 + 14 边界 case + 迁移抽帧 + stub 底板
│  ├─ fixtures.js                               仅离线使用的演示信号（生产代码不得引用）
│  └─ verify.mjs                                零依赖 CDP 驱动，产出 metrics-v14.json + exit 0/1
├─ AndroidManifest.xml                           【改】声明 InfoLayerService 与 FOREGROUND_SERVICE
└─ build.ps1                                     【改】versionCode 25→26、versionName 2.1.0（可选）
```

实现落在哪个模块：**信号进 `src/.../infolayer/*Source` → `InfoSignalAdapter` → `InfoLayerBridge` → `assets/infolayer/core/{signal,motion,machine}` → `draw/*` → Canvas**；`avatr06-hub` 不参与运行时。

---

## 2. 数据流与模块边界

```
地图 App ──TCP 127.0.0.1:47600(NDJSON)/debug广播──▶ NavSignalSource ─┐
SignalEngine(logcat) ─────────────────────────────▶ CabinSignalSource ├─▶ InfoSignalAdapter ──InfoSignalV1 JSON(≤10Hz/变化即推)──▶ InfoLayerBridge
MediaListener / MediaSession ─────────────────────▶ MediaSignalSource ┤        （Java，单调时钟 uptimeMillis）                                  │
Vehicle 状态/调试注入/开关/语音/事件 ─────────────▶ VehicleStateSource┘                                                                          ▼
                                                                                                     WebView runtime.js ──▶ core/signal.js normalize ──▶ InfoFrame
                                                                                                                                    │
                                                                                          core/machine.js（目标形态/迁移/打断/排队）◀─┘
                                                                                                                                    ▼
                                                                                          core/motion.js → draw/scene.js → 4032×284 透明 Canvas（z2–z6 + 轻压蒙层）
                                                                                                                                    │
                                                                                     InfoLayerBridge.onFrameState({form, baseLightGain, logs}) ──▶ 光场调制层（CHG 0.35 等）
```

边界铁律：

1. **信息层不画光场底**（z0/z1）与发丝线以下的光场；离线 harness 的 stub 底板只为测量物后轻压/ink 差集，生产以 `opts.backdrop='external'` 运行。
2. **信息层不接收坐标**；只有数据字段。
3. 渲染只允许 `opacity` / `transform`（`globalAlpha`、`translate`、`scale`）；禁止用 CSS `filter` / `backdrop-filter` / `box-shadow` 做过场；物后轻压是静态蒙层，不参与动画插值。
4. `renderFrame` 必须是 `(model, nowMono)` 的纯函数：随机量固定种子；禁止在绘制期读 `Date.now()` / 隐式状态。

---

## 3. 接口契约

### 3.1 L1 对外：`NavSignalV0`（地图 App → `NavSignalSource`）

字段结构、码表、频率、NDJSON/TCP 细节沿用 `nav-signal-contract-v0.md`；**v14 只修正常量口径，不改字段名**：

| 项 | v0 旧口径（作废） | v14 生效口径 |
| --- | --- | --- |
| 超时 TTL | 1500ms | 1500ms 不变；**`age=1500ms` 仍有效，`>1500ms` stale** |
| T1 退场时长 | 1980ms（时间 1614px 位移） | **660ms**（T1→T0，时间原地交叉淡变 360ms，位移 0） |
| T2 超时 | 导航组 240ms 淡出、歌词不动 | 不变（位移 0，仍 T2） |
| `guideState=idle` | 同 T1→T0 | 同 T1→T0，**660ms** |
| 恢复 | T0→T1 1840ms | **T0→T1 660ms / T0→T2 660ms**；退场途中新帧先走完当前迁移再入场 |
| T1-nav 与 lanes | 「navigating 有车道则出」 | **T1-nav/T2-nav 不画车道层**；车道层仅在 `cruise` 绘制（D6） |
| `light` | 无 `totalSec` | 新增可选 `light.totalSec`（int 1–999，建议必填）；缺失按 9 并记日志 `light.totalSec missing → default 9` |
| R 档灯环 | 旧交接包写 0/9 | **6/9（224°）、数字 `6`、整层 α0.28 在场** |

`NavSignalSource` 校验失败的错误码（日志 tag `NAV_SIGNAL_V0`）：`bad-json`、`bad-schema`、`light-code-mismatch`、`seq-rollback`、`seq-reset`、`clock-skew`（本机墙钟与 `ts` 差 >5000ms 仅告警）、`bad-frame`；坏行丢弃计数、不断连；乱序丢弃 `seq<=lastSeq && ts<=lastTs`。

### 3.2 车机信号 → 快照字段映射（`*Source`）

| 快照字段 | 来源 | 规则 / 缺失语义 |
| --- | --- | --- |
| `gear` | `TRANSMISSION_TRANSMISSION_GEAR`（1=P 2=R 3=N 4=D）优先；回退 `VS.gear` / `VehicleGearLiveData` | 缺失/非法 → `null`：不进 R、模式标不出（ST-E-18） |
| `charging` | 车控层信号优先；未接时回退 `BATTERY_AC_GUN_STATUS==1 || BATTERY_DC_GUN_STATUS==1`（**枪状态枚举未在实车确认，按假设实现并打日志 `charging-fallback`**） | `true` → CHG；缺失 = false |
| `mode` | `dm.mode`（1=运动 3=节能 5=自定义→运动? 2=舒适；映射表集中一处并记录） | 缺失 → `null`：模式标不出 |
| `cabin.outdoorC` | VSS `Vehicle.Cabin.HVAC.AmbientAirTemperature` | 缺失省略；与 weather/aqi 全缺 → 天气卡整卡不出 |
| `cabin.acTemp` | `HVAC_TEMPERATURE_ROW1_LEFT` | 缺失 → 空调卡整卡不出 |
| `cabin.fanLevel` | `HVAC_FAN_SPEED_STATUS`（0–5，夹到 1–5） | `0` 或空调 `HVAC_AC_SWITCH_STATUS=false` → 空调卡不出（不画「关」） |
| `cabin.aqi` | `HVAC_PM_INNER_DATA_STATUS` 仅作调试旁证，**不直接当 AQI**；AQI 由座舱接口给 | 缺失省略；AQI 比例段 `clamp(aqi/300)`，等级文案由 `aqi` 推导 |
| `cabin.weather/range/feels/humidity/wind` | 座舱接口（当前无信号源） | 逐项省略，`·` 仅留在保留项之间；不造假数据 |
| `clock` | `SysProbe`/系统时间格式化为 `HH:mm`，`valid` 标合法 | 无效/非法 → 两处时间都不出（ST-E-01） |
| `music` / `lyrics` | `MediaSignalSource`（MediaSession/通知监听 + 歌词源钩子） | 无标题 → 音乐卡整卡收起；有标题无封面 → 半档；无歌手 → 该行留空；无歌词 → 不进 T2 |
| `nav` / `lanes` / `light` / `guideState` / `ageMs` | `NavSignalSource` | 见 §3.3；缺失逐组隐藏，不降级、不占位 |
| `voice` | 语音接口 `{state, text, updatedAt}` | 读不到 → 整组不出；空闲 2000ms 自动退 240ms |
| `event` | 事件接口（模式切换/爆表等，阶段 1 默认 null） | 无事件不进 T3；有事件按 T3 140ms 压暗 + 140ms 入场 |
| `switches` | `SharedPreferences("infolayer_switches")`，7 key；缺省 6 true + `immersive=false` | 归属/持久化策略待产品（§8 未闭项）；`lyrics=off` 强制 `immersive=off` 并打日志 `lyrics=off → immersive=off` |

### 3.3 L2 内部快照：`InfoSignalV1`（canonical，冻结结构）

全量快照，每帧完整，不做 diff；缺失用 `null`/`[]`/省略，禁止用 `0`/`""`/`--` 占位。版本字段固定 `schema:"InfoSignalV1"`。

| 字段 | 类型 | 必填 | 取值 / 语义 | 缺失 / 非法处理 |
| --- | --- | --- | --- | --- |
| `schema` | string | 是 | 固定 `"InfoSignalV1"` | 不匹配 → `E_SCHEMA`，整层不出（全 visibility=false，`source:"error"`） |
| `visible` | bool | 否 | 默认 true；false = 整层不出（冷启动/宿主隐藏） | — |
| `glow` | `{visible?:bool, alphaMul?:0..1}` | 否 | 默认 `{true,1}`；柔光可见性与倍率 | 非法回退默认；`alphaMul` clamp 0–1 |
| `guideState` | `"navigating"\|"cruise"\|"idle"` | 否（强烈建议） | 唯一版式开关 | 缺失/非法 → 按 `navigating` 并记 `guideState=unknown → fallback nav` |
| `nav` | `{turn, distanceM, road, label?}` \| null | 否 | `turn ∈ straight/left/right/uturn`；`distanceM` int 0–99999；`road` 非空 ≤32 字；三项必须齐全 | 任一项缺失/非法 → 卡内四项+箭头整组不出（ST-E-02），不画半张卡 |
| `lanes` | `[{dir, recommended}]` \| `[]` \| null | 否 | 长度 1–5，按驾驶员视角左→右；`dir ∈ straight/left/right/uturn`；非空至少 1 条 `recommended:true` | 空/非法/全 false → 车道整组不出、槽位留空、240ms 淡出，不降级（ST-E-04）；且仅 `cruise` 绘制（D6） |
| `light` | `{color, remainSec, totalSec?, id?, dirCode?}` \| null | 否 | `color ∈ green/red/amber`（适配层把 `G/R/Y/YB` 映射为 green/red/amber，`YB` 强制 `remainSec=null`）；`remainSec` int≥0 或 null；`totalSec` int 1–999 默认 9 | `color` 缺失/`"*"`/非法 → 灯环整组不出（含两标签）；`remainSec=null` → 只出 0.30 暗轨 + 灯色标签，不出数字/亮弧（ST-E-07） |
| `clock` | `{text:"HH:mm", valid:boolean}` \| null | 否 | 规格中的 `time` 映射到此 | 非法/`valid:false` → 大小两处时间都不出（ST-E-01） |
| `music` | object \| null | 否 | `playing:bool`；`title?`；`artist?`；`cover?`（生产用 coverUrl 非空，内部 bool/URL 均可）；`elapsedSec?`；`durationSec?`；`progress?` 0–1；`lyric?`；`nextLyric?`；`charTiming?` | 无 `title` → 音乐翼整卡收起；无封面 → 半档；无 `artist` → 歌手行整行不出；无 `lyric` → 不进 T2（ST-E-08~11） |
| `cabin` | object \| null | 否 | `weather?` `outdoorC?` `range?` `feels?` `humidity?` `wind?` `aqi?` `acTemp?` `fanLevel?` `acOn?` | `weather/outdoorC/aqi` 全缺 → 天气卡整卡不出；`acTemp` 缺 / `fanLevel` 0 / `acOn:false` → 空调卡整卡不出；风量夹 1–5 |
| `gear` | `"P"\|"R"\|"N"\|"D"` \| null | 否 | 缺失 → 不进 R，模式标不出 | — |
| `charging` | bool | 否 | true → CHG | — |
| `event` | string \| null | 否 | T3 事件标识（如 `"surge"` / `"mode"`） | 缺省 null，不进 T3 |
| `voice` | `{state:"listening"\|"replying"\|"idle", text?, updatedAt?}` \| null | 否 | `listening` 可无 text；`replying` 必须有 text | 读不到/null → 整组 α0；`updatedAt` 距今 >2000ms → 自动退 240ms |
| `mode` | string \| null | 否 | 模式显示名（`舒适`/`运动`/`节能`…） | 缺失 → 模式标不出（ST-E-18） |
| `origin` | string | 否 | **仅离线 harness 用**；生产由 machine 记录上一稳定形态，不依赖此字段 | — |
| `ageMs` | number (ms) | 否 | 最近一次合法导航帧年龄；`=1500` 有效、`>1500` stale | 非数值时若给 `rxMono` 则 `nowMono - rxMono`，否则 0 |
| `rxMono` | number (ms) | 否 | 仅离线/调试用接收时间；生产用 `ageMs` | — |

示例（T2 巡航，最小完整帧）：

```json
{
  "schema": "InfoSignalV1",
  "visible": true,
  "glow": { "visible": true, "alphaMul": 1 },
  "guideState": "cruise",
  "nav": { "turn": "right", "distanceM": 266, "road": "星澜路", "label": "前方 · 右转" },
  "lanes": [
    { "dir": "left", "recommended": false },
    { "dir": "straight", "recommended": true },
    { "dir": "straight", "recommended": false },
    { "dir": "straight", "recommended": false },
    { "dir": "right", "recommended": false }
  ],
  "light": { "color": "green", "remainSec": 6, "totalSec": 9 },
  "clock": { "text": "21:47", "valid": true },
  "music": {
    "playing": true, "title": "夜航 · 雾屿", "artist": "林屿", "cover": true,
    "progress": 0.42, "elapsedSec": 102, "durationSec": 208,
    "lyric": "把夜色折成一条河", "nextLyric": "你把雾留在窗上"
  },
  "cabin": {
    "weather": "小雨", "outdoorC": 18, "range": "今日 11°–24°", "feels": 17,
    "humidity": 72, "wind": "东北风 2 级", "aqi": 42, "acTemp": 22, "fanLevel": 3
  },
  "gear": "D",
  "charging": false,
  "event": null,
  "voice": { "state": "idle" },
  "mode": "舒适",
  "ageMs": 120
}
```

### 3.4 L3 归一化帧：`InfoFrame`（`core/signal.js` 输出，渲染唯一输入）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `schema` / `valid` / `error` | string/bool/string\|null | `error ∈ E_NO_SIGNAL / E_SCHEMA`（其余结构化字段缺失不置整帧 error） |
| `ageMs` / `stale` | number/bool | `stale = ageMs > 1500` |
| `source` | `"guideState"\|"fallback"\|"idle"\|"stale"\|"error"\|"hidden"` | 日志/验收口径 |
| `state` | `T0\|T1\|T2\|T3\|R\|CHG` | 基础形态（IMM 以 `form:'IMM'` 表达） |
| `variant` | `"nav"\|"cruise"\|null` | 仅 T1 / T2 有意义 |
| `form` | `T0\|T1-nav\|T1-cruise\|T2\|T3\|R\|CHG\|voice\|IMM` | 9 形态验收键；T0 且语音激活时 `voice` 由 harness 单独标注，渲染上叠加在 T0 |
| `immersive` | bool | `state==='T2' && switches.immersive` |
| `visibility{}` | bool map | 键：`master,time,timeBig,timeSmall,avatr,greeting,modeTag,navCard,map,lane,ring,lightNumber,lyrics,nextLyric,musicWing,cabinWing,voice,R,hint,max` |
| `alpha{}` | number map | 与 visibility 同名键的目标 α（绝对值；R 档副体 = 0.28 不叠乘 0.72） |
| `alphaMul{}` | map | `{lane,card,ring,wing,lyric,next,mode}` 簇倍率 |
| `timeFade` | `{big,small}` | 两枚时间目标 α |
| `glow` | `{visible,alphaMul}` | — |
| `data{}` | object | 归一化后的 `clock, guideState, nav, navFieldsReady, lanes, light, music, lyricText, nextText, gear, charging, event, voice, cabin, switches, mode` |
| `transition` | object\|null | 失效/超时/idle 建议迁移 `{from:'T1',to:'T0',reason:'stale'\|'idle'}`；实际调度由 `machine.js` 决定 |
| `logs` | string[] | 便于日志/验收（见 §6.5） |

### 3.5 Java ↔ JS Bridge（`InfoLayerBridge` / `runtime.js`）

| 方向 | 接口 | 约定 |
| --- | --- | --- |
| Java→JS | `window.InfoLayerBridge.pushSnapshot(jsonString)` | 每 100ms 或语义变化立即推；只保留最新帧，队列长度上限 1；单条 ≤16KB；主线程 `evaluateJavascript` |
| Java→JS | `window.InfoLayerBridge.setVisible(bool)` | 调试/宿主隐藏；等价 `visible` |
| JS→Java | `InfoLayerBridge.onReady(metaJson)` | `{fonts, form, size:[4032,284]}` |
| JS→Java | `InfoLayerBridge.onFrameState(stateJson)` | `{form, baseLightGain, dropped, fps}`，供光场调制层执行 CHG 0.35 与调试记录 |
| JS→Java | `InfoLayerBridge.onLog(level, tag, msg)` | 透传 `logcat -s INFO_LAYER` |
| JS→Java | `InfoLayerBridge.onError(code, msg)` | `WEBVIEW_LOAD_FAIL / SNAPSHOT_PARSE_FAIL / FONT_TIMEOUT / CHASSIS_ERROR` |

时序约定：JS 收到第一帧且字体就绪后才发 `onReady`；首帧到达时若 `visible` 未显式给 false，直接以目标形态首绘（冷启动可省入场动画，ST-L-01）。Java 侧启动顺序：`SignalEngine.seed/start` → 各 Source 启动 → 等 WebView `onReady` → 开始推帧。

---

## 4. 状态机（`core/signal.js` + `core/machine.js`）

### 4.1 形态优先级与开关

判定顺序（严格）：

```
charging                     → CHG
gear === "R"                 → R
event != null                → T3
switches.immersive && lyrics → IMM（T2 变体）
lyrics（有 lyricText）        → T2（variant = cruise ? cruise : nav；改判只认 guideState）
navAlive && switches.nav     → T1-nav / T1-cruise（guideState 决定）
else                         → T0
```

- `navAlive = !stale && guideState !== "idle" && visible`；`guideState` 缺失已归一为 `navigating`。
- `guideState==='cruise' && switches.cruise===false` → 按 `T1-nav` 渲染（不是整层不出）。
- 有音乐无歌词：不因 `music.playing` 进 T2；有导航按 T1，无导航按 T0；音乐翼按数据出。
- `switches` 只是可见性：只把对应层 α→0，坐标/z 序/包络不动；`nav=off` 时车道示意不跟着退（归 `cruise` 管），留在原位。
- 7 key 默认：`nav/cruise/lyrics/music-wing/voice/mode-tag = true`，`immersive = false`；`lyrics=off` 强制 `immersive=off` 并记日志。

### 4.2 可见性与基础 α 矩阵（满态目标值；T3 再乘 0.28）

| 元素（z） | T0 | T1-nav | T1-cruise | T2 | R（绝对） | CHG | IMM |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 时间大字（4） | 1 | 0 | 0 | 0 | 0（来自 T0 交叉淡出） | 0 | 0 |
| 时间小号（2） | 0 | .76 | .76 | 0 | .76（来自 T0 时） | 0 | 0 |
| `AVATR 06`（2） | .76 | 0 | 0 | 0 | 0 | 0 | 0 |
| 问候行（3） | .76 | 0 | 0 | 0 | 0 | 0 | 0 |
| 模式标（5） | 1（P/无档位/无模式则不出） | 1 | 1 | .76（20px@404/71） | .28（形态随来源） | 0 | 0 |
| 导航卡框+四项（5） | 0 | 1 | 0（保留位 α0，不画像素） | .72 | .28 | 0 | 0 |
| 微地图（5） | 0 | 1 | 0 | 0（收起） | 0 | 0 | 0 |
| 车道示意（5） | 0 | 0 | 1 | .72（巡航才出） | .28（巡航才出） | 0 | 0 |
| 灯环+两标签（5/3） | 0 | 1 | 1 | .72 | .28（6/9，数字 6） | 0 | 0 |
| 歌词主句（4） | 0 | 0 | 0 | 1 | .07 | 0 | 96 号 1 |
| 下一句（3） | 0 | 0 | 0 | .50 | .14 | 0 | 0 |
| 音乐翼（3/5） | 有音乐出（整簇 1） | 1 | 1 | 1（半档规则另算） | .28 | 0 | 0 |
| 座舱翼（3/5） | 无音乐出 1 | 1 | 1 | 0 | .28（无音乐时） | 0 | 0 |
| R / 提示语（4/3） | 0 | 0 | 0 | 0 | 1 / .92 | 0 | 0 |
| 语音（2/4） | T0 应答 34@2016/152 α1；在听 20@74 α.76 | 20@74 α.76 | 20@74 α.76 | 20@74 α.76 | 20@74 α.76 | 0 | 跟随 T2：20@74 α.76 |
| MAX+端帽（6） | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 缺数据优先级高于上表：字段缺失只把对应组/行 α 归 0（见 §6）。T3 时原态 z2–z5（含 voice）统一 ×0.28。
- 语音形态：T0 应答正文用 34 号 @2016/152；T1/T2/R 不抢主角位，走 74 轨 20 号；`voice=off` 或读不到整组 0。

### 4.3 迁移轨道（`core/motion.js`，全部 α 线性；位移主缓动 `cubic-bezier(.40,0,.20,1)`）

> 记号 `元素: 起ms/时长ms`。参考实现 `motion.js` 的 `PLANS` 与本表逐项对齐。

| 迁移 | 总时长 | 元素轨道 |
| --- | --- | --- |
| **T0→T1** | 660 | 时间大字 0/360（原位 1→0，位移 0）；时间小号 0/360（0→.76，位移 0）；`AVATR 06` 0/140；问候 0/280；导航卡框/车道 120/380（+240→0）；灯环组 200/380（+240→0）；微地图 300/360 |
| **T1→T0** | 660 | 导航组 0/300（0→+240）；微地图 0/240；灯环 80/260；时间小号 0/240（.76→0，位移 0）；时间大字 0/360（0→1，位移 0）；`AVATR 06` 80/180；问候 300/360；模式标/座舱翼不动 |
| **T2→T0** | 660 | 歌词 0/360；下一句 0/200；封面组 0/240；导航组 80/280（0→+240）；模式标 120/180；时间大字 120/360（位移 0）；`AVATR 06` 240/180；问候 300/360；座舱翼 180/240 |
| **T0→T2** | 660 | 时间大字 0/360；`AVATR 06` 0/180；问候 0/280；歌词 120/360；下一句 160/300；封面组+曲名 180/340；导航组（直接落 404）280/380（+240→0）；模式标 300/180 微标签化 |
| **T1-nav↔T1-cruise** | 200 | nav→cruise：卡内四项 0/200、微地图 0/200、车道 60/140；reverse：车道 0/160、卡内四项+微地图 60/140；位移恒 0 |
| **T1→T2** | 1500 | 卡框 0/1500（0→−1292，α1→.72）；灯环 cx −49 0/380（α→.72）；微地图 0/160；车道 −60 0/380（α→.72）；时间小号 0/240；模式标 0/180；歌词 600/360；下一句 640/300；封面+电平柱 700/340；曲名+歌手 700/340；座舱翼 220/240 |
| **T2→T1** | 1500 | 歌词 0/240；下一句 0/200；音乐簇 0/240；座舱翼 180/240；卡框 0/1500（−1292→0，α→1）；灯环 +49 0/380；车道 +60 0/380；模式标 120/180；时间小号 120/240；微地图 1180/240 |
| **任意→T3** | 280 | 原态 z2–z5 0/140（×0.28）；事件 60/140；MAX+端帽 80/140 |
| **T3→原态** | 360 | 事件 0/160；原态 80/280（回进入前那一态，不新开态） |
| **T0→R** | 660 | 时间大字 0/360；时间小号 80/280；`R` 160/160（scale .94→1 + α）；提示语 300/360（自 +4px）；右翼/模式标 0/200（→.28） |
| **T2→R** | 440 | `R` 0/160；提示语 80/360；歌词 0/200（→.07）；下一句 0/200（→.14）；音乐翼/卡框/车道/灯环/模式标 0/200（→.28） |
| **任意→R** | — | 在途迁移不取消：从当前实际值 200ms 收敛；副体必须留在场（五类副体 α0.28，不归零） |
| **R→T0** | 660 | `R` 0/280（上移 4 + 淡出）；提示语 0/240；时间小号 0/140（→0）；时间大字 240/420（→1，位移 0）；`AVATR 06` 80/180；问候 300/360；导航组（卡框/车道/灯环）200/400（.28→0）；模式标 120/180（→1）；座舱翼 200/400（→1） |
| **R→T2** | 660 | `R` 0/280；提示语 0/240；歌词 200/400（.07→1）；下一句 200/400（.14→.5）；音乐翼/卡框/车道/灯环 200/400（.28→各自原值）；模式标 120/180（→.76） |
| **R 持续** | 220 | 3.2s 换第 2 句、6.4s 换第 3 句并停住；旧句 0/140 上移 4 淡出，新句 80/140 自 +4 落位（总 220） |
| **CHG 进** | 600 | z1–z6 α 0/300；z0 光场底 ×1→×0.35 0/600（宿主执行） |
| **CHG 出** | 780 | z0 ×0.35→1 0/480；信息层起 200、520–780ms 按当前 L/N 重判进入 |
| **IMM on** | 480 | 66 句 α→0 200ms；96 句 α0→1 + scale .92→1 起 120/360（scale 主缓动）；其余层 α→0 0/240 |
| **IMM off** | 480 | 96 句 α→0 200ms；66 句+下一句 α→各自原态 起 120/360；其余层按各自原态 α 240ms 复原（不统一回 1.0） |
| **开关 off / on** | 220 / 260 | 该层 α→0 / α→1，linear，位移 0；首/中/末帧 x、z 完全相等 |
| **音乐起/停（右翼两簇）** | 240 | 音乐翼 ⇄ 座舱翼 240ms 交叉淡变，位移 0；同骨架同左缘 3120 |
| **导航失效 / 超时（§5.2.1）** | T1:660 / T2:240 | T1 走 T1→T0 660ms；T2 只收导航组 0/240（位移 0），仍 T2；T0 无可见变化，仅日志 |
| **模式名切换** | 180 | 旧名左擦出 180、新名右擦入 180，交叠 60 |

同态内动态：距离 5m 一跳 + 160ms 慢升；灯倒计时 1s 一跳；歌词逐字 90ms/字、换句整句上移 42 位；箭头每 1.4s 右推 6px 后回位（一次性）；信息层起伏 ±1.9px、主信息 +0.8px、滞后 0.18s；风量柱 5 档 T/摆幅按 §4.3.2（减少动态效果时停 k=0）。

### 4.4 调度与打断规则（`core/machine.js`）

1. **单实例迁移**：同一时刻只有一个 `activeTransition {from,to,startMono,ms,duration,plan}`；完成前不叠加新迁移。
2. **目标变化**：若当前迁移未完成且目标形态变化，先走完当前迁移（到 `duration`），再按新目标启动既有入场迁移（ST-X-03），不得从中间帧瞬移。
3. **高优先级打断**：CHG > R > T3 进场时，低优先级层在 200ms 内退净/压暗（L3 140ms）；R 不取消在途迁移，只从当前值 200ms 收敛（§4.3 任意→R）。
4. **失效/超时**：`stale || guideState==='idle'` 触发既有迁移（T1→T0 660ms；T2 导航组 240ms 淡出）；`=1500ms` 不触发。T0 仅打日志 `NAV_SIGNAL_V0 stale age=…ms`。
5. **T3 记忆**：进入 T3 时保存 `returnForm`；T3 结束回 `returnForm`（若信号已变则按新信号判定目标）。
6. **R 记忆**：出 R 按当前 L/N 重新判定目标（不是弹回进 R 前那一帧）。
7. **开关**：只改可见性（220/260ms 线性），不改变已选形态、不触发位置变化。
8. **恢复**：退场/CHG 退出后新帧按 T0→T1 / T0→T2 入场，不从退场中间帧直接跳回。
9. **时间交叉**：`timeBig` 固定在 2016/152、`timeSmall` 固定在 404/74，只交换 opacity（360ms 线性，位移 0）；R 与 T3 优先规则按 §4.2。

---

## 5. 常量与时间轴硬约束（`core/config.js` 唯一源）

### 5.1 冻结值 / 栅格 / 轨道

```js
const W = 4032, H = 284, FPS = 60;
const BAND = { top: 48, bottom: 236, h: 188 };          // 半开区间 [48,236)
const LINE = 172, HERO = 2016;
const SAFE_TEXT = { l: 0, r: 3944 };                   // D7：左缘放开；右文字硬门
const SAFE_GFX  = { r: 4008 };
const SPEED_ZONE = { x0: 57, x1: 243, y0: 87, y1: 184 }; // 许可板光场，禁可读文字/关键信息
const BAR = { x0: 40, x1: 404, y0: 218 };                // 无墨
const RAIL = { micro: 74, main: 152, ground: 220, ride: 172 };
const CARD = { w: 640, h: 152, y: 72, center: 1696, driver: 404 };
const MAP  = { x: 1249, y: 74, w: 406, h: 135, dx: -447 };
const LANE = { x: 1250, y: 96, w: 404, h: 100, unit: 68, gap: 16, step: 84, arrow: 44, ay: 108, ah: 64 };
const LANE_T2 = { x: 1190, y: 96, w: 404, h: 100 };
const RING = { r: 36, cy: 172, cxT1: 1153, cxT2: 1104 };
const BADGE = { x: 404, w: 200, cx: 504 };
const MUSIC = { l: 3120, r: 3868, y0: 56, y1: 232, cover: 148,
                rows: { a: 116, b: 148, track: 182, c: 210 } };
const CABIN = { l: 3120, r: 3868, y0: 56, y1: 232, wx: 3680, acx: 3720, acy0: 60, acy1: 208,
                rows: { a: 116, b: 148, track: 182, c: 210 },
                icon: { x: 3120, y: 86, s: 36, lw: 2 },
                fan: { n: 5, w: 20, gap: 12, base: 208, h: [8,16,24,32,40], lit: 0.92, dim: 0.24 },
                extra: { range: { right: 3680, row: 116, size: 20, track: 0.10, alpha: 0.60 },
                         metrics: { x: 3260, row: 148, size: 20, track: 0.10, alpha: 0.60 } } };
const ZONE = { drive: [404, 1654], stage: [1616, 2416], play: [3120, 3868] };
```

### 5.2 v14 视觉常量（可直接抄进 `config.js`）

```js
const ARROW = { box:[1720,77], t2:[428,77], w:88, h:88, lw:2, ss:3 };   // 旧 y=128 作废
const LANE_GLOW = {
  canvas:[404,100], at:[x0,122], x0:{ cruise:1250, t2:1190, r:1190 },
  alphaMul:{ 'T1-cruise':1.0, t2:0.72, r:0.28 },
  selfLane:{ w:84, stops:[[0,0],[0.5,0.11],[1,0.03]], color:'rgb(255,244,226)' },
  edge:{ dx:42, lw:2, a:0.90, shadow:'rgba(255,214,170,0.75)', blur:9 },
  adjacent:{ dx:126, lw:1.5, a:0.56, dash:[10,10], color:'rgba(200,220,255,0.56)' },
  outer:{ dx:196, lw:1.3, a:0.34 },
  carMark:{ center:[cx-11.5,184], tri:[[0,-13],[9.5,9],[0,4],[-9.5,9]],
            fill:'#ffffff', shadow:'rgba(255,244,226,0.90)', blur:12 },
  fadeV:[[0,0],[0.14,1],[0.78,1],[1,0]],
  fadeH:[[0,0],[0.012,1],[0.988,1],[1,0]],
  // 参考实现像素校准：gain=1.09、fadeY 末档 0.99；只允许为过 G4 保留，不得改坐标/语义色
  calibration:{ gain:1.09, fadeYLast:0.99 }
};
const LANE_BASE = { arrowW:44, arrowH:64, arrowY:108, inset:12, dashAlpha:0.12, dashLw:1,
                    unit:68, step:84, own:1.0, other:0.30 };               // v13 基线一条不删
const RING_GLOW = { r:36, trackW:3.6, arcW:4.5, gapDeg:24, startDeg:-78, sweepDeg:336,
                    trackAlpha:0.30, cap:'butt', ss:3,
                    arcColor:'rgba(96,226,190,0.80)',
                    blurFinal:14, blurOffscreen:42, minCanvasLogical:[128,128] }; // 384×384@SS3
const TEXT_GLOW = {
  distance:  { blur:18, color:'rgba(190,216,255,0.45)' },
  navLabel:  { blur:8,  color:'rgba(190,216,255,0.35)' },
  lightLabel:{ blur:10, color:'rgba(96,226,190,0.50)' },
  trackTitle:{ blur:8,  color:'rgba(190,216,255,0.40)' },
  lyric66:   { blur:24, color:'rgba(255,196,130,0.55)' },
  lyric96:   { blur:34, color:'rgba(255,196,130,0.55)' }
};
const OCCLUSION = { k:0.90, tol:0.03, sampleExpand:4, p10min:0.82, p90max:0.98 }; // 旧 0.70–0.85/0.55 作废
const MAP_GFX = { ss:3, inkBox:[1255,80,1649,202], /* 路网 1.0/.09 · 1.4/.16 · 2.0/.28, 虚线 5/5,
                  crosswalk 3条+stop, route r10 6/.10+3/.92, dest halo/ring/dot */ };
```

- 字号白名单：`16/20/25/28/30/34/36/42/66/88/96/100`；例外 `R` 档位字 `60`。字重/字距/基线/锚点照规格表，不得新增字号。
- 颜色语义：纯白/暖白 `#fff3e2`、绿灯 GO `rgb(96,226,190)`、红灯 `rgb(224,106,94)`、黄灯 `rgb(232,180,90)`；不新造语义色。
- 其他实测细节（微地图三级路网、灯环数字几何居中、座舱翼 AQI 不叠画等）以 v14 规格 §4.2.4 / §4.3.2 / §7 第 40–42 条为准。

### 5.3 时间轴硬约束（实现/门禁必须可测）

1. `renderFrame` 是 t 的纯函数；60fps，确定性。
2. **透明度一律线性**：`Δα = 16.667 / 时长ms ≤ 0.12` ⇒ 单层淡变 **≥140ms**；位移/缩放用主缓动 `cubic-bezier(.40,0,.20,1)`（峰值速度比 2.7346，单元素相邻帧位移 ≤40px）；两者不得混用。
3. 转场总时长 660–780ms；**唯一例外 T1↔T2 = 1500ms**（卡框 1292px，峰值 39.26px/帧）。
4. 转场期间至少一个 z2–z6 元素 α ≥0.5；不整屏归零；不增删 z 层（z0–z6 固定）；进出交叠 ≥60ms。
5. 时间交叉淡变：大字/小号固定 2016/152 与 404/74，**位移 0**，360ms 线性，α≥0.10 交叠 ≥60ms；同槽 404/74 与 `AVATR 06` 交叠 ≥60ms。
6. **废弃值（代码检索门禁，出现即 FAIL）**：`1840 / 1980 / 2140 / 2080 ms`、`1614 px / 1612 px`、物后 `0.70–0.85` 与光带 `0.55`、箭头盒 `1720,128` / `428,128`、灯环离屏 `92×92`、SS=3 上下文写 `shadowBlur 14`（必须 42）、R 档灯环 `0/9`。
7. 只允许 `opacity` / `transform` 做过场；禁止 `filter` / `backdrop-filter` / `box-shadow` 做过场。

---

## 6. 加载 / 空 / 异常 / 恢复状态处理

> 完整状态编号沿用影响分析 §5 与规格 §4.5 / §5.2.1 / §7 第 37–38 条；这里是可直接写单测的输入→输出。

### 6.1 加载态（`ST-L`，设计上无加载 UI）

| ID | 触发（快照） | 屏上 / `InfoFrame` | 禁止 / 日志 |
| --- | --- | --- | --- |
| ST-L-01 | 冷启动尚未收到首帧，或 `visible:false` | 整层不出：所有 visibility=false、α=0；首帧到达可直接目标态首绘（可省入场） | 禁骨架/占位框/灰灯/「加载中」/心跳环；`INFO_LAYER cold-start` |
| ST-L-02 | 首帧字段不全 | 按 §6.2 逐字段留空；后续补齐按入场参数淡入（位移 0） | 不得用补齐动画造成重排 |
| ST-L-03 | 流仍在，单帧缺某组 | 缺项组 α→0（流未断 240ms 淡出）；下一帧有效即原地淡入 | 不得判成「导航结束」 |
| ST-L-04 | `guideState` 缺失/非法 | 按 `T1-nav` 渲染（无 nav 字段时卡框/地图/灯环均不出） | 必须日志 `guideState=unknown → fallback nav`；不得静默按 cruise |

### 6.2 缺数 / 空态（`ST-E`，槽位保留、不占位、不重排，其他元素位移 0）

| ID | 缺什么 | 可见性 / α | 备注 |
| --- | --- | --- | --- |
| ST-E-01 | `clock` 无效/缺失 | `time/timeBig/timeSmall=false` | 不显示 `--:--` |
| ST-E-02 | `nav` 任一必填缺失 | `navCard=false`，箭头/距离/微标签/路名一起走；`map` 同组收 | 灯环独立保留；不画假路线/空框 |
| ST-E-03 | 微地图无数据（仅 T1-nav） | `map=false`，卡框与灯环不动 | 不改判 cruise |
| ST-E-04 | 车道数据空/非法 | `lane=false`，流未断 240ms 淡出，槽位留空（T1-cruise 1250–1654 / T2 1190–1594） | 不降级 T1-nav、不画占位虚线框；其他位移 0 |
| ST-E-05 | 巡航态无路线/微地图/距离 | 本就不出 | 不算缺数 |
| ST-E-06 | `light.color` 缺失/非法/`*` | `ring=false`（环+两标签） | 默认 totalSec=9，记 `light.totalSec` 日志 |
| ST-E-07 | 灯色有效、`remainSec=null` | `ring=true`、`lightNumber=false`：只出 0.30 暗轨 + 灯色标签 0.92 + `前方路口` 0.76 | 不出数字/剩余弧；黄闪同此 |
| ST-E-08 | 无歌词（纯音乐/电台） | 不进 T2；按 T1/T0 判主体；音乐翼按数据档位 | 音乐起也不进 T2 |
| ST-E-09 | 无封面 | 半档：封面与电平柱不出，曲名/歌手/进度/时间码保留，锚点不动 | 数据门非空间门 |
| ST-E-10 | 无曲名 | `musicWing=false` 整卡收起，不留空位；右翼退回座舱翼（若座舱有数据） | — |
| ST-E-11 | 无歌手 | 歌手行不出，基线 148 留空，其余不动 | — |
| ST-E-12 | 今日温度区间缺 | 行 1 右端整段不出 | 天况名不动 |
| ST-E-13 | 体感/湿度/风力缺 | 逐项省略，`·` 只在保留项之间；全缺则行 2 只剩室外温度 | — |
| ST-E-14 | 天况/室外温度/AQI 全缺 | `cabinWing` 天气卡整卡不出；空调卡独立 | — |
| ST-E-15 | AQI>300 | 比例段 `clamp(aqi/300)` 封顶，读数照出 | 不截断文字 |
| ST-E-16 | `acTemp` 缺 / `fanLevel=0` / `acOn=false` | 空调卡整卡不出，天气卡独立 | 不画「关」字 |
| ST-E-17 | 风量档越界 | 夹到 1–5；5 档顶格溢光照常 | — |
| ST-E-18 | 无档位（含 P）/无模式 | `modeTag=false`；T3 模式分支失效 | 不显示占位 |
| ST-E-19 | 无音乐且座舱无数据 | 右翼留空 | 不画占位 |
| ST-E-20 | 语音读不到 | `voice=false`（等价 `voice=off`） | 不写「语音不可用」 |

### 6.3 异常 / 边界（`ST-X`）

| ID | 条件 | 处理 / 日志 |
| --- | --- | --- |
| ST-X-01 | `guideState=idle` | 触发 T1→T0 660ms（T2 只收导航组 240ms）；无残留、无占位 |
| ST-X-02 | `ageMs > 1500` | 同上退场；**`=1500` 仍有效**（单测必覆盖 1500/1501）；`stale` 日志 `NAV_SIGNAL_V0 stale age=…ms` |
| ST-X-03 | 退场途中新帧到达 | 先走完当前迁移，再走入场；不瞬移；Δα≤0.12、交叠≥60ms |
| ST-X-04 | T0 / idle 心跳 | 无可见变化，仅日志 `NAV_SIGNAL_V0 stale age=…ms` |
| ST-X-05 | 曲名/歌手超长 | 34→28 号→省略号；不换行不缩字距，左锚 3120 不动；降档后 ≤520px |
| ST-X-06 | T2 微地图几何 | `card.x + dx = −43 < 0` → 收起（不是宽度紧张） |
| ST-X-07 | 时间码缺总长 | 只出 `1:42`，不留 `/`、不补 `--:--`；两者都未知才整块不出 |
| ST-X-08 | R 副体被画成 α0 | 判实现缺陷；五类副体（卡框/灯环/车道/模式标/右翼）必须 α≈0.28 有墨 |
| ST-X-09 | R 灯环写成 0/9 | 判错；必须 `drawRing(1104,172,6,9,0.28)`：6/9=224°、数字 6、整层 0.28 |
| ST-X-10 | 物后被压到 0.7 | 判错；v14 口径 k=0.90±0.03、P10≥0.82、P90≤0.98 |
| — | `schema` 错 / 无快照 | `source:'error'`，整层不出（`E_SCHEMA` / `E_NO_SIGNAL`），日志 `InfoSignalV1 schema mismatch → drop frame` |
| — | 语音 2000ms 无新内容 | 自动退 240ms（`T2 timeout → nav group only` 仅用于 T2 超时日志区分） |

### 6.4 恢复态（`ST-R`）

| ID | 场景 | 恢复路径 |
| --- | --- | --- |
| ST-R-01 | 超时/失效后重新有导航 | 走 T0→T1 或 T0→T2 入场（660ms），不从退场中间帧瞬移 |
| ST-R-02 | CHG 退出 | z0 480ms 升回；信息层起 200ms 按当前 L/N 重判（520–780ms 到位） |
| ST-R-03 | R 出档 | 按当前 L/N 落位（T0/T1/T2），不弹回进 R 前那一帧 |
| ST-R-04 | 沉浸式关闭 | 每元素回各自原态 α（副体 0.76/0.72、右翼 1.0），不统一回 1.0 |
| ST-R-05 | 开关重新打开 | 260ms 线性淡入，元素始终在最终坐标，无落位动画 |
| ST-R-06 | 导航流恢复但帧非法 | 保持当前态；坏帧丢弃计数，不把传输超时当用户结束导航 |

### 6.5 日志 / 可观测（tag：`INFO_LAYER` / `NAV_SIGNAL_V0`）

必须输出的固定文案：`NAV_SIGNAL_V0 stale age=…ms`、`guideState=unknown → fallback nav`、`lyrics=off → immersive=off`、`T2 timeout → nav group only`、`InfoSignalV1 schema mismatch → drop frame`、`light.totalSec missing → default 9`、`NAV_SIGNAL_V0 bad-frame` / `seq-reset` / `clock-skew`、`OVERLAY_NO_DISPLAY`、`OVERLAY_NO_PERMISSION`、`WEBVIEW_LOAD_FAIL`、`FONT_TIMEOUT`。运行时每秒：`fps / droppedFrames / form / applyToDrawMs`；首帧 `firstFrameMs`。

---

## 7. 验收门禁

### 7.1 hub 侧（合并 PR #4 后必须全过）

| ID | 门 | 判据 |
| --- | --- | --- |
| H1 | 构建 | `node scripts/build.mjs` 退出 0：77 条 / 92 附件 / 264 标签 |
| H2 | 生成物纪律 | `SOURCE_DATE_EPOCH=$(git log -1 --format=%ct) node scripts/build.mjs` 后 `git diff -I'"generated_at"' -I'生成时间' --exit-code` = 0 |
| H3 | 红线门禁 | `node scripts/check-redlines.mjs` = 5 PASS / 0 FAIL |
| H4 | 站点数据 | `data/manifest.json` schema `avatr06.manifest/2`，`index.json` 中 `fs-info-layer` title 含 v14、updated=2026-12-16；`llms.txt` 生成时间与 manifest 一致 |

### 7.2 render 侧 G1–G10（`tools/info-layer/verify.mjs` 自动判定）

| ID | 门 | 判据（全部可量化） |
| --- | --- | --- |
| **G1** | 五条红线 | 位移元素峰值 ≤40px/帧；Δα 峰值 ≤0.12 且 linear（单层 ≥140ms）；转场中至少一个 z2–z6 α≥0.5；不增删 z 层；进出交叠 ≥60ms；只用 opacity/transform；`renderFrame` 纯函数 |
| **G2** | 时间交叉 | 位移恒 0；360ms；α≥0.10 交叠 ≥60ms（T2→T0 约 168ms）；同槽 404/74 与 `AVATR 06` 交叠 ≥60ms |
| **G3** | 箭头让位 | 墨框（α≥0.5）1736–1801×85–158（±2）；与 y170–173 刻度及 y172 发丝线重叠 **0px**；不越盒 1720–1808×77–165；T2 同口径 428–516×77–165 |
| **G4** | 车道发光层 | 隔离层墨框 1255–1648×106–220（发光本体 y122–220）；α≥0.02 墨 ≥8,000px、Σα ≥1,500；不越槽 1250–1654×122–222；既有 5 箭头+4 虚线保留；三角自车标中心 (1440.5,184)±2、核心墨框 1432–1449×174–194、>30 luma 包围框约 31×34（±5，上限 40×40）；y221–222 α≤0.02（不设下限）；推荐车道外侧 4px ≥10 luma、8–12px ≤5 luma |
| **G5** | 灯环柔光 | 亮弧 FWHM 4–5px、弧宽 4.5±0.3、暗轨 3.6±0.3/α0.30、缺口 24°±3°、336° 弧域；r40 ≥10% 峰值、r44 ≥3%、r≥55 归零；轴向/对角外延差 ≤3px；离屏逻辑画布 ≥128×128（384@SS=3）且四边 alpha=0；离屏 `shadowBlur=42±6`；数字墨框中心偏差 ≤0.5px |
| **G6** | 文字柔光 | 6 组 blur 8–34px 按 §5.2；半峰值核心几何墨框相对无柔光基线 Δ≤3px；字形外 2–12px 环带 P90 ≥3 luma；带外 ink=0；光晕随字 α 倍率缩放（R 0.28 不恒亮） |
| **G7** | 物后轻压 | 元素墨迹 bbox 外扩 4px、排除自身墨迹/柔光/发丝线后：`k_med=0.90±0.03`、`P10≥0.82`、`P90≤0.98`；无 `k<0.80` 强压暗块；不得再按 0.7 判 FAIL |
| **G8** | 缺数不位移 | 逐 ST-E case 同帧差集：除缺失槽外 Δ0；槽位留空且无占位/骨架/灰灯/末帧/`--`/`0`；T2 缺车道槽 1190–1594 ink 0；T2 缺歌手仅歌手槽变化；T1 无倒计时数字区 ink 0 |
| **G9** | R 档在场 | 五类副体有墨且 α 0.28±0.03（卡框/灯环/车道[巡航]/模式标/右翼）；歌词 0.07±0.02、下一句 0.14±0.02；灯环 6/9=224°±5°、数字 `6`、整层 0.28；三句提示语按 3.2s/6.4s 切换，第 3 句后停住 |
| **G10** | 9 形态回归 | 9 形态各 1 张 4032×284 + 隔离层/局部；带外（y<48/≥236）info ink 0；BAR ink 0；车速覆盖区可读 info ink 0；右文字 ≤3944 / 图形 ≤4008；CHG info ink 0（宿主/底面 ×0.35）；IMM 仅歌词槽 1216–2816×70–162 有差集且 96 号仅 1 处；夜间皮主测 + 日间皮 smoke；底板左缘 maxStep≤5、x300 台阶≤1、窗邻带比≥0.8（用同帧底板参考） |

另加静态门：运行时源码 `assets/infolayer/**` 禁止出现 §5.3 第 6 条废弃值（`grep` 命中即 FAIL；注释里也不要留，避免误判）；`fixtures.js` 不被 `assets/infolayer/**` 引用；`node --check` 检查全部 JS 语法。

### 7.3 `metrics-v14.json` 契约（验证产物，写入 `out/info-layer-v14/`）

顶层固定字段（与现有回传结构兼容，可增不可改名）：

```json
{
  "schema": "avatr06.info-layer.metrics/1",
  "spec": "info-layer-v14",
  "generatedAt": "ISO-8601",
  "renderer": "avatr06-surge@<commit>",
  "viewport": [4032, 284],
  "forms": { "T0": { "inkPx": 0, "sumAlpha": 0, "bbox": null, "bandOutPx": 0, "barPx": 0, "speedZonePx": 0, "leftEdgePx": 0 } },
  "lane": { "v14": { "inkPx02": 0, "sumAlpha": 0, "bbox02": null, "glowInkPx02": 0, "glowSumAlpha": 0, "egoCenter": [1440.5, 184], "egoCoreBbox": [1432, 174, 1449, 194] } },
  "arrow": { "t1": { "bbox05": null, "overlapRows170_173Px": 0, "outsideBoxPx": 0 }, "t2": {} },
  "ring": { "t1": { "peakLuma": 0, "fwhmPx": 0, "lumaR40": 0, "fracR40": 0, "lumaR44": 0, "fracR44": 0, "maxLumaR55Plus": 0, "gapDeg": 0, "canvasLogical": 128, "edgeAlphaZero": true } },
  "textGlow": { "distance": { "p90": 0 }, "tip": {}, "greenLabel": {}, "title": {}, "lyricsMain": {}, "lyricsImmersive": {} },
  "occlusion": { "T1-nav": { "kMed": 0.9, "p10": 0.82, "p90": 0.98, "samples": 0 }, "T2": {} },
  "motion": { "T0>T1": { "duration": 660, "peakDelta": 0.12, "peakPxPerFrame": 0, "overlapMs": 0, "minFadeMs": 140, "zLayersDelta": 0 } },
  "cases": { "age-1500": {}, "age-1501": {}, "lanes-missing": {} },
  "checks": [{ "id": "G4", "pass": true, "value": 0, "target": "" }],
  "allPass": true
}
```

验证命令（本环境可跑）：

```bash
# 离线 JS 语法 & 弃用值静态门
find assets/infolayer -name '*.js' -exec node --check {} \;
node tools/info-layer/verify.mjs --chrome /usr/local/bin/chromium --out out/info-layer-v14
# 期望 allPass=true、exit 0；产物含 metrics-v14.json + 9 形态 PNG + 迁移抽帧
```

### 7.4 参考实现差距清单（全栈必须修，不能原样拷贝）

| # | 参考实现位置 | 差距 | 必须修成 |
| --- | --- | --- | --- |
| 1 | `ring.js` `pad=26` | 离屏逻辑画布 `(36+26)*2=124 < 128`，裁柔光 | `pad≥28` → 逻辑 ≥128（SS=3 → 384），四边 alpha=0（对应 D2c） |
| 2 | `motion.js` | 缺 IMM on/off 480ms、开关 220/260ms、CHG 的 `z0` 与信息层分档为 780ms 的显式计划、R 提示语换句 220ms、语音 2000ms 退场 | 按 §4.3 补齐轨道；R/T3/开关/语音不能硬切 |
| 3 | `main.js` + `signal.js` | 语音只有 20@74 一种，缺 T0 应答 34@2016/152；`mode` 缺省被填成「舒适」而非隐藏；`T3` 未把 `voice` ×0.28；R 副体 lane 未按 `cruise` 约束；`signal.js` 未打 `lyrics=off → immersive=off` / `T2 timeout` 日志 | 按 §4.2 / §6 修；无数据源不造默认 |
| 4 | `main.js` | 音乐进度固定 42%、时间码固定字符串；`fanLevel`/AQI 固定 3/42；曲名超长 28 号降档与省略号未实现；R 三句提示语只画第 1 句 | 改数据驱动，按 ST-X-05 / ST-X-07 / R §4.7 实现 |
| 5 | `config.js` | `ring` 暗轨固定白色（红/黄灯应沿灯色或按规格 0.30 白轨，规则集中）；`LANE_GLOW.gain/fadeYLast` 是像素校准值，需注释来源；`SAFE_TEXT.l=0` 与规格 §2.5 残留 404 不一致 | 保留校准值但写清注释；`SAFE_TEXT.l=0` 按 D7 |
| 6 | 整体 | 参考实现是「单页预览 + 固定 demo 文案」，生产要求拆出 `machine.js`/`occlusion.js`/`scene.js`、外部底板模式（不画 z0/z1）、桥接、脏矩形与 `tools/` 分离 | 按 §1.2 目录落地；`fixtures.js` 只在 tools |

---

## 8. 上线、运行、监控与回滚

### 8.1 hub（静态站）

1. 评审并合并 PR #4（`f145bbe`）到 `main`；本地不 push 也保持：内容改 `content/entries/**`，跑 `node scripts/build.mjs` 生成 `data/*` 与 `llms.txt`。
2. 本地/CI：`SOURCE_DATE_EPOCH=... node scripts/build.mjs`、`node scripts/check-redlines.mjs`、`git diff -I... --exit-code` 三段过。
3. 部署即 GitHub Pages 自动发布 `main` 提交树（`.nojekyll` 必须保留，Pages 不跑构建）。
4. 回滚：`git revert` 合并提交（生成物随提交树回退；若只回滚数据，重跑 `build.mjs` 提交）。

### 8.2 surge（车机叠层）

1. 构建（Windows 开发机）：`powershell -File build.ps1`（javac→d8→aapt2→7z→zipalign→apksigner）；`assets/infolayer/**` 自动打包；版本 `versionCode 26 / versionName 2.1.0`。
2. 安装：真机 `adb install` 被 `installpolicy=4` 拦死，走 HDB 静默直装；活跃 user 12（`pm/am` 带 `--user 12`）。模拟器可按 `p2-dynamic-lightfield.md` §3.3 建 4032×284/120/density display。
3. 运行：`InfoLayerService` 启动 → 解析副屏（判据 `displayId != 0 && realWidth > 2000 && 宽高比 >= 3.5`，**不写死 1/4**）→ 在副屏 `createDisplayContext().getSystemService(WindowManager)` 添加 `TYPE_APPLICATION_OVERLAY` 硬坐标窗口（4032×284，x=0,y=0，FLAG_NOT_FOCUSABLE|NOT_TOUCHABLE|LAYOUT_IN_SCREEN|LAYOUT_NO_LIMITS，透明底、硬件加速）→ 创建 WebView 加载 `file:///android_asset/infolayer/index.html`（viewport 固定 4032×284、DPR=1）。
4. 权限/遮挡链（真机，半天实验后恢复）：`pm grant --user 12 <pkg> android.permission.READ_LOGS`；`SYSTEM_ALERT_WINDOW` 需 HDB/adb `appops set <pkg> SYSTEM_ALERT_WINDOW allow`；调试时按需停原厂远端屏进程；结束后 `pm enable` 恢复。
5. 监控：
   - `logcat -s INFO_LAYER NAV_SIGNAL_V0 CARDWALL`：每秒 `fps/droppedFrames/form/applyToDrawMs`；首帧 `firstFrameMs`；坏帧计数；stale 日志。
   - 帧率唯一口径 `dumpsys SurfaceFlinger --timestats` 的 `present2present`（主峰 16.7ms，>16.7ms 占比 ≤1%，连续掉帧段 0，≥50ms 帧 0）；`gfxinfo` 只作旁证；模拟器帧率不作数。
   - 资源：`dumpsys meminfo <pkg>` 10min 斜率≈0；叠加层工作耗时 p95 ≤10ms 高 / 10–14ms 中 / 14–16ms 低；中档信息层脏矩形 ≤10% 屏面积。
6. 回滚：`am force-stop com.avatar06.cardwall`（叠层消失，原车远端屏恢复需 `am start --user 12 --display 1 -n com.avatr.ivi.remotescreen/.RemoteScreenActivity`）；重装上一版 APK；代码层保留 `setVisible(false)` 与 `?infolayer=off` 调试开关。

### 8.3 调试注入

- 地图信号：`adb forward tcp:47600 tcp:47600` 后向 `127.0.0.1:47600` 写 NDJSON（§3.1），或 debug 包广播 `com.avatr06.hub.action.NAV_SIGNAL_V0`（显式包名）。
- 车机/座舱/语音/事件/开关：`VehicleStateSource` 提供 debug 广播 `com.avatar06.cardwall.action.INFO_STATE`（debug 构建注册，JSON 合并进当前快照，含 `charging/gear/mode/voice/event/switches`）；生产包不注册。
- 离线：`tools/info-layer/harness.html?form=T1-cruise&case=default&skin=night` 逐形态/边界/迁移（`from/to/ms`）复核。

---

## 9. 未验与遗留风险

1. **真机未验**：9610A 上 WebView 叠层 60fps、副屏 `cluster_panel` 上 `TYPE_APPLICATION_OVERLAY` 是否被 `DisplayControlPolicy` 拦截、副屏刷新率与 `supportedModes`、首帧延迟——全部未实测；先按 `p2-dynamic-lightfield.md` S4 探针走。
2. **信号源未接**：地图 App（NavSignalSource）、音乐/歌词（MediaSignalSource）、座舱天气/风感（CabinSignalSource）、语音（VoiceSource）、T3 事件均只有接口与缺省隐藏；`charging` 枪状态枚举与 `dm.mode` 映射为假设，需实车确认。
3. **口径待产品确认**：D6（`navigating` 下 lanes 不画）与 v0 契约 §1.2 的冲突；`nav` 是否拆 `light`；座舱翼是否加第 8 key；开关持久化/分账号归属；语音字段名与 2000ms 阈值。
4. **字体度量**：参考实现回传有 −1~+8px 基线差（Saira + 系统 Noto CJK）；车机实机字体若不同，G10 需按实机基线记录，不据此改字号/坐标。
5. **动态逐帧未全验**：v14 新 660ms 表、T3/CHG/T1-nav↔cruise/R 出档、IMM、开关表在规格里仍标「未逐帧实测」；本契约把这些全部列入 G1/verifier，落地时以自动门禁为准。
6. **CI 跨仓**：hub CI 不能调用 surge verifier；建议 surge 侧自建脚本/手工执行，hub 只保留 H1–H4。

---

## 10. 全栈开工顺序（建议）

1. **P0（hub）**：确认/合并 PR #4 head；跑 H1–H4；本地不 push 时保留 `origin/pr4`。
2. **P1（surge JS 核心）**：拷贝参考实现到 `assets/infolayer/` 并拆模块；先修 §7.4 差距 1–5；补齐 `machine.js`、IMM/开关/R 换句/语音退场轨道；写 `config.js` 常量（§5）。
3. **P2（surge 离线验收）**：`tools/info-layer/harness.html/fixtures.js/verify.mjs`；跑通 G1–G10 与静态弃用值门；产出 `metrics-v14.json`（先在夜间皮主测）。
4. **P3（surge Java 宿主）**：`InfoSignalAdapter` + 各 Source + `InfoLayerBridge` + `InfoLayerService/Overlay` + Manifest；先用 debug 广播注入跑 9 形态。
5. **P4（设备）**：模拟器功能联调 → 真机权限/遮挡链 → timestats 帧率与内存长跑；补 venv/CI 说明。
