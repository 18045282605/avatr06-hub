# 团队五线合并交接单 · 2026-12-18

> **性质**：交接文档，可直接转给创始人助手。本分支 `docs/handoff-final-20261218` 基于 `docs/handoff-reconcile-20261218@fbc1b7e` 拉出；只改 `docs/handoff/20261218-v040-acceptance.md` 一句极性写法 + 新增本文件。
> **未执行**：未动 `main`、未合并任何分支、未 rebase / force push、未跑 `node scripts/build.mjs`、未改冻结值（4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧）。
> **核实口径**：所有分支 tip 用 `git ls-remote --heads origin` 于 2026-12-18 实查；任务给定 tip 与远端实际 tip 不一致时两者都列，不猜、不改写。查不到的会标「未能核实」；本次要求列出的 14 条分支全部查到了。

---

## 1. 总览

### 1.1 两仓 main 均未动，成果全在分支

| 仓库 | main tip（ls-remote 实查） | 状态 |
| --- | --- | --- |
| `avatr06-hub` | `fbddf1678b365e2e0e572eefc119c594703f3b2c` | 未动；本轮新分支 `docs/handoff-final-20261218` 基于 `fbc1b7e` |
| `avatr06-surge` | `da5edda679adb2dd1d5b3bfa8acbc6e761f93490` | 未动（自 init 起零合并） |

- 所有规格、代码、证据、交接材料都在各自功能分支，未合入 main。
- 两仓远端当前另有 `next` 分支（hub `3fa6b02`、surge `2f6dc66`），不是 main；本交接单不碰它，合并顺序仍以 `docs/plan/20261218-merge-order.md` 为准（见 §4）。

### 1.2 实车验证边界（只按已有证据写）

**真跑过（2026-12-18 实车，车机 R3258H241597 / Android 12 / user 12，主要夜间）**

- 显示与窗口：4032×284 四证、displayId=1 / modeId=2 / 60.000004fps、app 窗口 4032×188、SR 窗口 `com.huawei.hibaic.adshmiic/.AdsViewActivity` freeform `[0,0][1042,284]`、`mBaseLayer=21000`、普通 DEVICE 层且在 overlay 之下。
- 叠层覆盖：solid 全屏 1,145,088 px 全 RGB(10,10,10)；hole 差集 bbox 严格 `[0,0,1042,284]`、列 0/1041=284、1042/1043=0、洞外 diff 0、洞内对基线 0.2251%/0.3241%、6 帧无闪。
- 启动/恢复：`am start --display 1 -S` 被 DisplayControlPolicy 拦（result=102、0 窗口）；`am display move-stack` 可用但约 5.1s 车模 cast 瞬态并重建 SR；HIDE 后 `attached=false`、测试包 0 残留、appops default。
- 性能：SR 层平均 24.01fps（172.16s / 4133 帧）；display1 60.000004fps。
- 安全层：solid 期间 R 档倒车影像仅在 display0、display1 恒纯黑；转向灯弹层仅 display0；ADAS 激活重建 AdsViewActivity 实例但不新建 SF 层。
- 信号：r4 八区中 7/8 出现（转向灯、ACC/NCA、日夜/光照部分、HVAC、导航、氛围灯、里程）；TSR 现场跳过。
- 权限：氛围灯两权限 `prot=normal`；`HoleActivity` 需系统白名单/签名、`SYSTEM_ALERT_WINDOW` 需预置；adb install 被 policy 4 拦，HDB 直装成功。
- 日间：只验过接缝/洞/metrics（日间 P 13.45:1、D 13.01:1、日间接缝 Δluma 223.86 硬边）；整屏日间叠层 + SR 同跑未测。

**没有真跑过（不得写成已验）**

- 日间整屏叠层 + SR 同跑、日间 60fps；叠层自身 60fps 长稳（≥10min）、功耗、掉帧、息屏恢复。
- 安全层压在 overlay 之上的场景（实车只观察到 display0 有倒车/转向灯，未见与 overlay 叠压）。
- 洞区触摸是否真的落到原厂 SR；开机自启；`user 12` OTA 后权限保留。
- 全量车辆信号端到端接入 overlay（导航真实 logcat 格式、媒体/歌词、红绿灯、天气、充电、L3、能耗真值等未接或仅模拟）。
- 3D 车模实车/硬件 GPU 表现（原型线仅在开发机软件 WebGL 实测，见 §2.4）；v0.4.0 十张成片在真车/真机上的观感与背光反射。
- 实车证据原始全量包未入库：`r4-slim.tar.gz`（17MB/279 项）与 `r4-rawlogs.tar.gz`（24MB/32 项）在用户本机，仓库只有精选集（见 §6）。

> 补充：3D 车模原型线已实交并在开发机（Chrome 157 / llvmpipe 软件 WebGL）实测，属于开发机验证、不是实车验证（见 §2.4）。

---

## 2. 五条线逐条

### 2.0 分支 tip 核实总表（`git ls-remote` 实查）

| 仓库 | 分支 | 任务给定 tip | 远端实际 tip | 核实结论 |
| --- | --- | --- | --- | --- |
| hub | `docs/handoff-20261218` | `7985ab9d` | `10c4176206c1f3b72a466f796d29a4a4bff0578d` | 给定 sha 存在，是远端 tip 的祖先；远端已前进到 `10c4176`（合入对账表/重排单） |
| hub | `docs/handoff-reconcile-20261218` | `fbc1b7e` | `dd8249795d3177b9ed933bc6732cc74899069322` | 给定 sha 存在，是远端 tip 的父提交；远端 tip 多一条 `dd82497`（内容同「极性明确写法」）；本交接分支按要求基于 `fbc1b7e` |
| hub | `feat/linkage-sync` | `0da48f9` | `0da48f92ae7658b35996cd4aa00ecb9d5dba8e81` | 一致 |
| hub | `feat/aplus-code-layer` | `d67a3d5` | `d67a3d5c5ed6c9058cc738070ef53ff7166fb7da` | 一致 |
| hub | `chore/consolidation-v0` | `1516c40` | `15ec4147dd6cd732790ff352502d7c323bc52aa8` | 给定 sha 存在，是远端 tip 的祖先；远端已前进到 `15ec414` |
| surge | `docs/handoff-20261218` | `c1ef41c2` | `238f0777466ddfa692f17eb6ef521d32f0b4e13e` | 给定 sha 存在，是远端 tip 的祖先；远端已前进到 `238f077`（合入权限材料） |
| surge | `docs/oncar-kit-20261219` | `73e1caf` | `36c21964d89a6a41e93b64ad8b10efcf9442a55d` | 给定 sha 存在，是远端 tip 的祖先；远端已前进到 `36c2196` |
| surge | `docs/permission-request-20261218` | `601c0a8` | `601c0a8f27b5820f04c5814829a7f308ff843cff` | 一致 |
| surge | `chore/consolidation-v0` | `4c8ae1f` | `4c8ae1f2344b0874a21166cf6bc084f2f7d78258` | 一致 |
| surge | `feat/lean-linkage` | `1def5cd` | `1def5cd181f2c9acde9003dea828ffb1651ce7ac` | 一致 |
| surge | `feat/overlay-ui` | `284f4c3` | `284f4c399f4e718aa090c1a5d0e9c3a4306cf355` | 一致 |
| surge | `feat/single-apk-p0` | `ef04d8d` | `ef04d8d6a4e016d9ba0efa4410d55592fb0a7706` | 一致 |
| surge | `feat/readonly-probe` | `5b899a2` | `5b899a2104be5c155d0025a4871b8e171e498a0d` | 一致 |
| surge | `feat/lean-ui` | `bab67d0` | `bab67d016fe99ee334e06228d088ab17799b4058` | 一致 |
| surge | `trae/3d-carmodel-handoff` | `dbf90fb` | `dbf90fb2855d91823a4d787eb1bcfa0a9361b7d8` | 一致；基于 `docs/handoff-20261218@238f077`，未动 main |

---

### 2.1 架构师线

- **负责 Agent**：架构师（commit 作者 `架构师` / `trae-architect`；协调会话合并提交作者 `18045282605`）。
- **分支与 tip**：
  - hub：`docs/handoff-reconcile-20261218@dd82497`（本交接基线 `fbc1b7e` 为其父）、`docs/handoff-20261218@10c4176`、`chore/consolidation-v0@15ec414`、`spec/d32-sr-overlay@2cb0c2d`。
  - surge：`docs/handoff-20261218@238f077`、`docs/oncar-kit-20261219@36c2196`、`docs/permission-request-20261218@601c0a8`、`chore/consolidation-v0@4c8ae1f`。
- **关键文件**：
  - hub：`docs/handoff/20261218-{to-team,notes-to-team,evidence-record,reconciliation,next-reorder,v040-acceptance}.md`、`docs/plan/20261218-merge-order.md`（在 `chore/consolidation-v0`）、`docs/branches/20261218-branch-inventory.md`、`docs/vehstate-linkage-contract-v2.md`（v2.1 权威源，在 `chore/consolidation-v0`）、`docs/overlay-implementation-brief.md`、`docs/changes/20261218-sr-overlay.md`、`docs/changes/20261218-consolidation.md`、`docs/handoff/20261218-team-request.md`、`spec/d32-sr-overlay` 的 `content/entries/remote-screen/fs-info-layer.md`（D-32 §4.10 / §7-52 / §11.7）与 `deliverables/sr-overlay-v2/`（164 文件 / 25.54 MB 真源归位）。
  - surge：`docs/permissions/20261218-permission-request.md`、`docs/changes/20261218-permission.md`、`probe/实车执行包-20261219.md`（`docs/oncar-kit-20261219`）、`docs/双屏联动契约_VehState_v2.md`（镜像，正文同 hash）、`probe/evidence/README.md`、`probe/evidence/pending-oncar-20261218.md`、`probe/第三轮-SR在场补测单.md`、`probe/信号挖掘单.md`（`chore/consolidation-v0`）。
- **验了什么**：
  - 分支/tip 与对账：对账表逐条核对远端分支内容（`git show`/`git grep`/`git archive` + `sha256sum`）；证据目录 39 件实测 1,873,098 B、manifest 37/38 OK、1 条 FAIL（`logcat-sample.txt`，期望值是解码后 hash）；8 份 rawlogs 与 `s2-signals/*/conclusion.md` 8/8 同 blob。
  - 合并顺序：`git merge-tree --write-tree` 实测冲突（hub H1–H12、surge S1–S9）；未执行合并。
  - 契约：两仓 v2.1 正文 `BODY-SHA256=2b32047e4efdac050fcbae2b512895703c437303a9cc467f756be22ce30a9abc` 一致，仅头部 2 行「权威源/镜像」不同。
  - 门禁（hub）：main 红线 5 PASS/0 FAIL；`spec/d32-sr-overlay` 与 `chore/consolidation-v0` 为 8 PASS/3 FAIL（规则 7 发丝线 / 9 y≥210 无正文镜像 / 11 D-13·D-16 模式色），`check-visual-gates` 2 PASS/3 FAIL；`check-linkage` 35/35 PASS（记录在 `feat/linkage-sync`）。
  - 权限材料：逐项对照既有记录/规格，标注 `[实车]`/`[规格]`/`[未验]`，未发现与旧记录冲突；10 条待系统侧确认已列。
- **没验什么**：
  - 未执行任何合并、未跑 `node scripts/build.mjs`、未跑构建/发布。
  - 权限材料与 2026-12-19 实车执行包均未在车机上复跑（沙箱无车机）；`move-stack` 5.1s 瞬态会破坏一镜到底，只作停车/P 档临时手段。
  - 实车原始全量包（r4-slim / r4-rawlogs）未入库，只有结论/精选集；r4 证据目录在 `docs/handoff-20261218` 分支，不在本分支基线。
  - 未逐条 diff 71+46 条 `trae/agent-*` 空壳分支（按 tip subject 判定可弃）。

---

### 2.2 全栈工程师线

- **负责 Agent**：全栈工程师 / 实现线（commit 作者 `全栈工程师`、`trae-solo-agent`、`traeagent`；具体作者见各分支历史）。
- **分支与 tip**：
  - hub：`feat/linkage-sync@0da48f9`（PR#5 head）、`feat/aplus-code-layer@d67a3d5`（代码提交 `46e3ff8`，`d67a3d5` 仅修正文档「未 push」表述）。
  - surge：`feat/overlay-ui@284f4c3`、`feat/readonly-probe@5b899a2`、`feat/single-apk-p0@ef04d8d`（`feat/single-apk-plan@43f25d1` 为其文档前置）。
- **关键文件**：
  - hub `feat/linkage-sync`：`render/surge/info/{config,main,runtime,signal,vehstate,host-bridge}.js`、`render/surge-info.html`、`render/surge-film.html`、`scripts/check-linkage.mjs`、`scripts/build.mjs`、`docs/vehstate-linkage-contract-v2.md`、`deliverables/linkage/*`。
  - hub `feat/aplus-code-layer`：`deliverables/d32-v16-ab/render-v3.html`、`deliverables/d32-v16-ab/code-layer/*`（8 张全幅样张 + 6 张局部对照 + `metrics.json`）、`deliverables/d32-v16-ab/index.html`、`docs/changes/20261218-info-layer.md`。
  - surge `feat/overlay-ui`：`overlay-proto/src/com/avatar06/overlay/{OverlayActivity,OverlayService,OverlayView,OverlayRenderer,OverlayInput,SignalEngine,VehState,ControlReceiver}.java`、`overlay-proto/scripts/{install,start,switch,restore}-oncar.sh`、`overlay-proto/docs/oncar-test-checklist.md`、`overlay-proto/evidence/`（20 件模拟器证据）、`docs/changes/20261218-overlay-ui.md`。
  - surge `feat/readonly-probe`：`probe/src/com/avatr06/probe/ProbeActivity.java`、`probe/adb/{collect.sh,collect.bat,mine-logcat.sh,check-hole.py}`、`probe/dist/*.apk`（3 个测试 APK）、`probe/light-test/**`、`probe/overlay-test/**`、`probe/evidence/emulator-*`（3 组模拟器证据）、`probe/{信号挖掘单,第三轮-SR在场补测单,实车清单-保留SR叠浮层,操作单}.md`。
  - surge `feat/single-apk-p0`：`single-apk/app/**`（Compose HMI + WebView 3D 资产）、`single-apk/cluster/**`（AIDL、ClusterService、VehState 等 P0/P1 骨架）、`docs/主屏3D-HMI接入评估_v0.1.md`、`docs/单APK改造清单+联动映射_v0.1.md`。
- **验了什么**：
  - `feat/linkage-sync`：`scripts/check-linkage.mjs` 35/35 PASS（本地实跑记录）；`check-redlines` 5 PASS/0 FAIL；PR#5 CI `build & verify artifacts are committed` success（2026-12-18 08:47 UTC，记录值）。独立视觉验收（`trae/agent-5903a947` `.audit/pr5-visual-acceptance/ACCEPTANCE.md`）对 head `0da48f9` 测得 V1–V6、V9、V10 通过，但 V7 日间皮、V8 60fps 长稳未验，且发现阻塞项「告示牌条件清除单帧硬切（dimK 0.28→1，Δ0.72，31,890 px/帧）」。
  - `feat/aplus-code-layer`：三项代码层实测（歌词局部暗衬门控最坏 1.15→4.85:1、导航渐变流光 361 样本连续/60fps、`EnergySignalV1` 接口与非法输入回退）；全幅 diff 洞内 0 / 带外 0；`check-redlines` 5 PASS/0 FAIL；性能仅 headless Chrome 157（--disable-gpu）结果。
  - `feat/overlay-ui`：模拟器（Android 13 / API 33 / TCG）验了安装/启动、hole/solid/hide、skin day/night/auto、9 个 profile、24fps 调度日志、洞边界像素 1:1、`switch-ui.sh`；脚本 `bash -n` 全通过。
  - `feat/readonly-probe`：只读探针 APK + adb 采集脚本 + 3 组模拟器证据；信号挖掘单 10 项（8 类信号 + 氛围灯最小写 + 星河屏权限来源）；实车 r4 由用户执行并回传结论（见 §6，原始全量未入库）。
  - `feat/single-apk-p0`：单 APK P0 骨架 + AIDL 只读订阅 + READY 拆分；团队记录 `./gradlew :app:assembleDebug --offline` PASS（未在本轮复跑）；模拟器/沙盒记录安装/启动/设置页四项持久化通过（未实车）。
- **没验什么**：
  - `overlay-ui` 的 display 1 实车挂载、`--display 1 -S` result=102、`move-stack` 5.1s 瞬态、实车 Android 12 `NOT_TOUCHABLE + alpha=1.0` 精确色值、日间全部色值、实车 60/24fps 与 ≥10 分钟长稳、安全层压层、R 档字/提示语坐标、导引/微地图逐像素复刻、字体（系统 sans 未内嵌 Saira/Noto）——均未实车。
  - `aplus-code-layer` 未迁入 `render/surge/info/*` 或 Android 叠层工程；未在车机/真机/最终背景上验；未给用户圈选观感；能耗真信号不存在，只有接口与「未接」占位。
  - `linkage-sync` 的实车 AIDL 跨进程同拍、B 版正极性日间皮、真机 60fps 5min 未验；告示牌清除硬切阻塞项未在 `0da48f9` 解决；`review/pr5-linkage-fix@157f990` 的 P0/P1 代码修复未合入（见 §4/§5）。
  - `single-apk-p0` / `readonly-probe` 未实车验证安装、权限、开机自启、AIDL 跨进程、真信号读取；探针 APK 与测试包仅在模拟器/文档层面。
  - APK：`overlay-proto` 的 `dist/sr-overlay-proto-debug.apk`（49,541 B，sha256 `410f9b7d…`）未入库；单 APK 产物未入库。

---

### 2.3 HMI 架构师线

- **负责 Agent**：HMI 架构师（commit 作者 `HMI Architect`；后续 `feat/lean-linkage` 实现提交作者 `traeagent`）。
- **分支与 tip**：
  - surge `feat/lean-ui@bab67d0`（主屏精简为 3D 车模+场景，设置页仅保留驾驶模式/日夜皮/MAP_LANE_MODE 三项远端联动）。
  - surge `feat/lean-linkage@1def5cd`（⊃ `feat/lean-ui`；P0-1…P1-6 联动 + 交叉审查修复 H1–H8/M1/M2/M4/M7/M9 + 叠层切 60fps）。
  - surge `feat/linkage-sync@8396692`（PR#1 head，draft 冻结，未被采用；远端实际 tip `8396692`，非文档旧值 `65caf75`/`eab98db`）。
- **关键文件**：
  - `single-apk/app/src/main/**`（`HomeActivity`、`OverviewActivity`、`VehBus`、`CarStage`、`assets/web/**` 3D 资产）、`single-apk/cluster/src/main/**`（`ClusterService`、`ClusterStateCache/Client`、`VehState.java`、`OverlayView.java`、AIDL）、`single-apk/app/build.gradle.kts`、`single-apk/app/src/main/AndroidManifest.xml`。
  - `docs/主屏3D-HMI接入评估_v0.1.md`（3D 车模 344,071 三角面 / WebView+three r160 / 相机双主人等评估）、`docs/单APK改造清单+联动映射_v0.1.md`（单 APK 架构、VehState 唯一状态源、AIDL、P0–P3 闸门）、`docs/双屏联动契约_VehState_v2.md`（`feat/linkage-sync@8396692` 的 v2.1 镜像）。
- **验了什么**：
  - `feat/lean-ui`：提交级改动与精简范围（主屏仅 3D 车模+场景、设置三项）已入库；`docs/screenshots/lean-ui-*.png` 为开发侧截图。
  - `feat/lean-linkage`：提交记录显示 8 个阻断/中等项修复、叠层 `OverlayView` 切 60fps（`FRAME_NS=16666667`）、模式统一由 `VehState.stage` 派生、gear stale/补能时间戳/车速死区/charging 5s stale 等；团队记录 `./gradlew :app:assembleDebug --offline` PASS（未在本轮复跑）。
  - 契约镜像：`docs/双屏联动契约_VehState_v2.md` 与 hub 权威源正文同 hash（v2.1 `BODY-SHA256=2b32047e…30a9abc`，在 `chore/consolidation-v0` 对齐）。
  - 3D 评估：对 HMI 工程包做了体量/渲染链/相机/信号/权限/性能的只读评估，明确最大未验项（实车 GPU 60fps、WebView/KTX2 能力、真车信号、HOME 冲突）。
- **没验什么**：
  - `feat/lean-linkage` 全部真机/实车行为与 60fps 功耗/撕裂/长稳未验（提交信息自标）；AIDL 跨进程（主进程 `VehStateService` → `:cluster`）实车未验；开机自启与 `cluster_panel` 叠层闸门 P3-0 未过。
  - 单 APK 未实车安装/启动/权限；`switches` 权威字段、分组 `fields`、`aligned` 在 surge 代码中是否完整输出未验（契约 §6 自标未实现）。
  - 3D 车模接入主屏工程的「单一镜头主人 + 统一时钟」、宿主 `setTurn`/`setLock`/READY `readyInd`/`stageReady` 拆分、漆面/灯光 auto 映射等仍待拍板/未实现（3D 原型线实交见 §2.4）；`theme.light.json` 全 `null`，日间 3D 未实现。
  - PR#1 `feat/linkage-sync@8396692` 冻结未采用；未合并。

---

### 2.4 产品原型工程师线（3D 车模）—— 已实交（未合并）

- **负责 Agent**：产品原型工程师（3D 车模线）。
- **分支与 tip**：surge `trae/3d-carmodel-handoff@dbf90fb2855d91823a4d787eb1bcfa0a9361b7d8`（`git ls-remote` 实查一致；基于 `docs/handoff-20261218@238f077`，未动 main，未合并 main/next，未开 PR；提交 `dbf90fb` 仅新增 27 个文件）。
- **关键文件**：
  - 交接文档：surge `docs/handoff/20261218-3d-carmodel.md`（25.6 KB / 25,659 B，六节）。
  - 原型代码与资源：`prototypes/3d-car-control/`（26 文件、18,073,837 B ≈ 18 MB）：入口 `index.html`、`docs/结构说明.md`（100,868 B，v0.3）、`assets/js/{config,car-bridge,car-model,car-real,scene,app}.js`、`assets/css/style.css`；模型 `assets/models/car_full.glb`（13,341,896 B）与 `assets/models/interior_v1.glb`（1,666,944 B）；依赖 `assets/vendor/`（Three.js r160 + OrbitControls / RoomEnvironment / RoundedBoxGeometry / BufferGeometryUtils / GLTFLoader / KTX2Loader / basis wasm / zstddec 等）；另有 `E12_shadow_2k.png`、`M_E16_LOGO_BaseColor.png`（未接入/待清理）。
  - 源包资源：原始 zip `avatr06-hmi_src_docs_20261217.zip` 与解包源码（315 文件、约 26 MB）只在用户本地 `/workspace/hmi-package/avatr06-hmi/`，未入库；仓库内只有原型副本与模型/vendor。
- **验了什么（开发机实测，非实车）**：
  - 环境：Chrome 157 / Linux 云桌面 / ANGLE OpenGL llvmpipe 软件 WebGL（无硬件 GPU），预览 1288×801、DPR=1；WebGL2 可用。
  - 真车模接入：`car_full.glb` 加载成功，14/14 部件动画绑定（`doorFL/FR/BL/BR/trunk/frunk/charge/oil/winFL/FR/BL/BR/mirrorL/R`），156 个可见 mesh / 270,337 tris（清理后；原始 GLB 344,071 tris / 136 mesh / 56 anim），14/14 部件开关闭环、`setDoors(2)`、六种演示态、`?model=placeholder`、`?interior=1`（7 mesh）复验通过，控制台无错误。
  - 转向灯：左右拆分材质 + `setTurn(left,right)` 提案，左/右/双闪四态，逻辑闪烁 1.38 Hz（周期 724.64 ms）；状态与拆分材质对象已验证，未做逐帧像素核对。
  - 性能与加载：路线 2 集成原型首载 7.80 s 到空闲（`model.loadMs=2269 ms`）、热载 3.26–3.35 s（`loadMs=669–1049 ms`）、静止 11.64–12.31 fps；对照路线 1 源包 `car_full.html` 默认 2 fps / ready 46.68 s（关降级开关 0.25–3 fps / 17.07 s），故采用路线 2（把真车模接入现有原型），不直接用 `car_full.html` 作主页面。
  - 文档与代码：六节交接文档已入库；`结构说明.md` 的接口口径/状态机/14 部件/setTurn 章节有效。
- **没验什么**：
  - 硬件 GPU / 车机 WebView 下的帧率与首帧（2 fps / 46.68 s 仅为软件 WebGL 数，不能推断真机性能）；硬件 GPU 完整画质路径（PBR、环境贴图、实时阴影、`castShadow`）未跑，只跑 lowSpec。
  - 真车模转向灯左右/双闪的逐帧像素验收（仅验证状态、`getTurnInfo` 与拆分材质存在）；`setLightMode(0–3)` 视觉回归未做；灯光/转向逐帧观感未验。
  - 真车模 canvas 3D 点击拾取（屏幕包围盒）、热区锚点/朝向逐视角标定、hover/active 高亮、移动端布局/触控未验。
  - 自动失败降级（真实 GLB/KTX2 抛错 → 占位车模）未做故障注入，只验了 `?model=placeholder` 强制路径；严格冷启动/弱网未测；`interior_v1.glb` 视觉/遮挡/性能未评。
  - `prototypes/3d-car-control/docs/结构说明.md` 的模型/热区/材质章节仍按占位车模描述，未按真车模改写（以交接文档为准）；`E12_shadow_2k.png` / logo PNG 是否保留未定。
  - 宿主缺口：真实 `window.car` 缺 `setTurn` 提案（无 `setLock`，`lock` 仅 VehState 只读字段且恒 `null`）；主屏 `VehBus` 未拆分 READY 的 `readyInd` 与 `stageReady`（`readyInd` 需新增，`stageReady` 仅为主屏 UI 阶段、不写入 VehState 快照）；真机/真实信号/真实宿主未接。
  - 未并入 surge 主工程/单 APK，未合并 main；原始源包与解包源码只在本地未入库。

---

### 2.5 视觉审美验收线

- **负责 Agent**：视觉审美验收（commit 作者 `18045282605` / `traeagent` 等；PR#5 独立验收见 `trae/agent-5903a947`）。
- **分支与 tip**：
  - hub `feat/qa-v040-acceptance-tool@6895896`（`tools/qa/accept-v040.mjs` v0.2）。
  - hub `lab/day-bg-v2@0d522b5`（日间背景 v2 正极性 A 大气弥散 / B 光尘弥漫 + 实测）。
  - hub `render/film-info-unify@66c4ea4`（D-22 A 版日间底 + T1-cruise 4032×284 静帧）。
  - hub `review/pr5-linkage-fix@157f990`（PR#5 视觉验收 P0/P1 修复，冻结未合）。
  - 辅助验收分支（均已在 `ls-remote` 核实）：hub `trae/agent-5903a9478d69793e@22379f1`（`.audit/pr5-visual-acceptance/ACCEPTANCE.md`）、`trae/agent-347cda8c0c67537c@7cdef4d`（语音 v02 验收）、`trae/agent-f2b11012920dc9e4@95212fb`（语音灵感/接点断言）；surge `trae/agent-2b9d3e5070af845c@af853eb`（`deliverables/verify-report-3.md`）。
- **关键文件**：
  - `tools/qa/accept-v040.mjs`、`docs/handoff/20261218-v040-acceptance.md`（本分支已把极性写成 `theme==='night' ? +1 : -1`）、`docs/changes/20261218-v040-acceptance-tool.md`。
  - `docs/qa/day-bg-v2.md`、`docs/qa/assets/20261217/day-bg-v2/**`（A/B 样张、metrics、复算脚本）。
  - `.audit/pr5-visual-acceptance/{ACCEPTANCE.md,measure-result.json,dim-result.json,base_trans-result.json,gate-linkage-rerun.txt,oldgates-rerun.txt}`。
  - `deliverables/voice-review/**`、`deliverables/voice-inspiration/**`；surge `deliverables/verify-report-3.md`。
  - `.attachments/` 下 v0.4.0 回执与 10 张成片（在 `feat/qa-v040-acceptance-tool` 分支，仅作验收附件，不入真源）。
- **验了什么**：
  - v0.4.0 验收：`docs/handoff/20261218-v040-acceptance.md` 记 **10/10 PASS**（夜间 5/5、日间 5/5）；洞区窗口 `x∈[0,899]` 对底图 ±2；对比度主 ≥7.0 / 次 ≥4.5；墨迹 bbox 夜 `[220,0,805,276]` / 日 `[242,0,803,283]`，与底图逐边差 0；语音 8 张接点/带外/发丝线通过；验收工具 `accept-v040.mjs` v0.2 自测（现有静帧 + 合成夹具）通过。回执（`.attachments/.../回执_v0.4.0.md`）给出 10 张成片实测与 sha256。
  - 日间背景 v2：A/B 两版全项 PASS（主文字 13.69/13.30:1、次级 10.19/10.08:1、发丝线暗度差 min 207.55、带外 0、亮度中位比 1.039/1.047、背景 S≤11.63% 等）。
  - PR#5 视觉验收：对 `0da48f9` 实测 V1–V6、V9、V10 通过；V7（B 版正极性日间皮）未验、V8（真机 60fps 5min）未验；阻塞项「告示牌条件清除单帧硬切」；另列日间洞边硬边、T2→R 200ms 歌词尾帧、断链仍显模式标等观察项。
  - 语音：语音 8 张成片接点/带外/发丝线通过（v0.4.0 验收）；语音 v02 验收记录与接点断言在辅助分支；r4 实车 `verify-report-3` 四项（solid、hole、启动路径被拦、恢复对照）通过。
- **没验什么**：
  - 真车背光/反射/强光 veiling/实际字重、真机 8bit 色域；日间整屏叠层 + SR 同跑 60fps；叠层自身 60fps 5min 长稳；实车双屏 AIDL 同拍与宿主切换。
  - v0.4.0 十张成片只在本地/沙盒验收，未上真车；`v0.4.0-delivery.zip`（14,798,360 B / 58 文件 / sha256 `fd4b4390…4f1a`）仓库内未查到（按验收文档为交付包，应在用户本机）。
  - 日间皮三套对比度数值（6.73/8.89、12.99/8.90、15.68/11.23）与 §11.6「A 版钉住不得重开」仍冲突，待裁决；五态规格未回写（见 §5）。
  - 日间背景 v2 只出 T1-cruise 子集静帧，未出全形态，未与 `render/` 现有日间皮联调。

---

## 3. 代码与产物

### 3.1 分类

| 类别 | 位置（仓库/分支） | 说明 |
| --- | --- | --- |
| **规格真源（文档）** | hub `content/entries/**`（唯一事实来源）；D-32 在 `spec/d32-sr-overlay@2cb0c2d` 的 `content/entries/remote-screen/fs-info-layer.md` | 规格正文只在这里改；`deliverables/` 不作为真源 |
| **代码** | hub `render/surge/info/*.js`、`render/*.html`、`scripts/*.mjs`、`tools/qa/accept-v040.mjs`（`feat/qa-v040-acceptance-tool`）；surge `overlay-proto/src/**`、`overlay-proto/scripts/**`、`single-apk/app/**`、`single-apk/cluster/**`、`probe/src/**`、`probe/adb/**`、`probe/light-test/**`、`probe/overlay-test/**`、`build.ps1`、`prototypes/3d-car-control/**`（含 `assets/models/` 两个 GLB 与 `assets/vendor/`，`trae/3d-carmodel-handoff`） | 实现代码与门禁/构建/验收工具；跨分支未合并；3D 原型含 26 文件/约 18 MB |
| **生成物** | hub `data/**`、`llms.txt` | 只由 `node scripts/build.mjs` 生成，任何人不得手改；本轮未跑 build，合并后需统一重建 |
| **文档/交接** | hub `docs/**`（handoff、plan、branches、changes、qa、decisions）；surge `docs/**`、`probe/*.md`、`_cardwall/**`、`docs/handoff/20261218-3d-carmodel.md`（`trae/3d-carmodel-handoff`） | 交接、对账、合并单、权限材料、实车执行包、测试单等；`_cardwall` 为旧卡片墙接口参考 |
| **证据** | hub/surge `docs/handoff/evidence-20261218/**`（在 `docs/handoff-20261218` 分支）；surge `probe/evidence/**`、`overlay-proto/evidence/**`；hub `.audit/pr5-visual-acceptance/**`；`deliverables/voice-review/**`；surge `deliverables/verify-report-3.md`；surge `docs/handoff/20261218-3d-carmodel.md` 的软件 WebGL 实测（开发机，非实车） | 实车精选证据（A 级）与模拟器/验收证据分开；模拟器/开发机结论不得写成实车 |
| **产物（非真源）** | hub `deliverables/**`（`sr-overlay-v2/`、`d32-v16-ab/`、`map-lane-284/`、`ideas-p0/` 等）；surge 分支上的样张/截图/附件 | **`deliverables/` 只作产物，不入真源、不作为规格依据**；合并不改变真源归属 |

### 3.2 APK 是否入库

| APK | 位置 | 是否入库 |
| --- | --- | --- |
| 只读探针 3 包：`avatr06-probe.apk`（24,989 B）、`avatr06-lighttest.apk`（20,893 B）、`avatr06-overlay-test.apk`（12,701 B） | surge `probe/dist/`（`feat/readonly-probe@5b899a2`、`chore/consolidation-v0@4c8ae1f`） | **已入库**（测试/探针包） |
| 正式叠层 UI：`dist/sr-overlay-proto-debug.apk`（49,541 B，sha256 `410f9b7dcb4420414ff01a45f63520e11ebfd8b91f42d44e50ab987124fd8b68`） | 仅记录在 surge `feat/overlay-ui:docs/changes/20261218-overlay-ui.md` | **未入库**（二进制产物未提交，需向用户/构建机索取） |
| 单 APK（`single-apk`）构建产物 | 无 | **未入库**（仅源码与构建脚本在 `feat/single-apk-p0` / `feat/lean-ui` / `feat/lean-linkage`） |
| 旧测试包 `HoleTest.apk` + `avatr06-probe.apk` | hub `trae/agent-c7fcaf3ff1633fbc@8d78766:deliverables/avatr06-realcar-test-pack/` | 仅在旧 agent 分支，非 main/非最终交接分支 |

---

## 4. 合并顺序（引用 `docs/plan/20261218-merge-order.md`，不执行合并）

来源：hub `chore/consolidation-v0@15ec414:docs/plan/20261218-merge-order.md`（刷新过 H5/H12 tip；本交接未执行任何合并）。冲突均为 `git merge-tree --write-tree` 实测或该文档记录。

### 4.1 hub 顺序

| 步 | 分支 | 远端实际 tip | 已知冲突/备注 |
| --- | --- | --- | --- |
| H1 | `spec/d32-sr-overlay`（含 `spec/info-layer-v16` 祖先） | `2cb0c2d` | 对 main 0 冲突；**会带入 known-fail**：`check-redlines` 8 PASS / 3 FAIL（规则 7 v16 发丝线、9 y≥210 无正文镜像、11 D-13/D-16 模式色常驻），`check-visual-gates` 2 PASS / 3 FAIL；main 现为 5 PASS / 0 FAIL。合前须裁决 known-fail 还是先修 |
| H2 | `chore/consolidation-v0` | `15ec414` | 对 main 0；H1 后快进；门禁同 H1（8/3 FAIL） |
| H3 | `lab/day-bg-v2` | `0d522b5` | 对 main 0、与前置 0；仅 `docs/qa/**` + 样张，未跑门禁 |
| H4 | `feat/aplus-code-layer` | `d67a3d5`（代码 `46e3ff8`） | 对 main 0、与 H1 0（仅加 `deliverables/d32-v16-ab/`） |
| H5 | `feat/linkage-sync`（PR#5，冻结） | `0da48f9`（merge-order 记 `b17bdad`） | 与 H1 **7 文件冲突**（`fs-info-layer.md` + 5 个 `data/*` + `llms.txt`）；与 H2 在 `docs/vehstate-linkage-contract-v2.md` **add/add**；分支自带 `check-linkage.mjs` 35/35 PASS；生成物不合，解后统一 `node scripts/build.mjs` 重建 |
| H6 | `feat/ideas-p1`（含 `ideas-p0`） | `331d110` | 与 H1 **7 文件冲突**（同 H5 的 `fs-info-layer.md` + 生成物）；分支自带 `check-ideas-p0/1.mjs` 20/20、22/22 |
| H7 | `render/film-info-unify` | `66c4ea4` | 对 main 0、与前置 0；render 线无 gate |
| H8 | `fix/d18-align` | `c5af926` | 与 H7 冲突 1 文件：`render/surge/info/ring.js` |
| H9 | `render/lane-arrow-v3` | `70afc62` | 与 H7 冲突 2 文件：`lane.js`、`ring.js`；自带 `check-lane-arrow-v3.mjs` 25/25 |
| H10 | `render/film-lanes`（**暂缓**） | `b4c3517` | 与 H7 冲突 3 文件：`info/config.js`、`info/lane.js`、`surge/main.js`；先由人确认是否已被 H7 覆盖 |
| H11 | `ci/redlines-gate-v2`（**暂缓**） | `eaddbf7` | 对 main 6 文件冲突（4 个 `data/*`、`llms.txt`、`check-redlines.mjs` add/add）；需裁决机器 token 是否移 sidecar |
| H12 | `review/pr5-linkage-fix`（**不整支合，改补丁**） | `157f990` | 与 H5 冲突 10 文件；建议以 `0da48f9` 为基线只取 P0/P1 代码修复（契约不整份取），落在 H5 之后 |

- 关键顺序：**H1 必须先于 H5/H6**（否则 `fs-info-layer.md` 的 D-32 章节会被顶回旧文本）；生成物一律不合，解冲突后跑 `node scripts/build.mjs` 只提交重建结果。
- 其余归档不合分支：`feat/ideas-p0`、`ci/redlines-gate`、`content-entries-fix(-2)`、`p3/info-layer-v10.1`、`p3-edge-cases`、`local/info-layer-v14`、`spec/info-layer-v14-local`、`fix/spec-writeback`、`handoff/v8-review-20261217`。

### 4.2 surge 顺序

| 步 | 分支 | 远端实际 tip | 已知冲突/备注 |
| --- | --- | --- | --- |
| S1 | `feat/overlay-ui`（⊃ `overlay-proto`） | `284f4c3` | 对 main 0；带 20 件模拟器证据；`overlay-proto` 不必单独合 |
| S2 | `feat/readonly-probe` | `5b899a2` | 对 main 0、与 S1 0；带 `probe/` 全套 + 3 组模拟器证据 |
| S3 | `chore/consolidation-v0` | `4c8ae1f`（文档记 `a8a44ff`） | 对 main 0、与 S1/S2 0；契约 v2.1 镜像 + `probe/evidence/README.md` |
| S4 | `feat/single-apk-plan` → `feat/single-apk-p0` | `43f25d1` → `ef04d8d` | 0 冲突；先文档后代码 |
| S5 | `feat/lean-ui` | `bab67d0` | 0 冲突；主屏精简 |
| S6 | `feat/linkage-sync`（PR#1，draft 冻结） | `8396692`（merge-order 记 `65caf75`） | 与 S3 **1 文件 add/add**：`docs/双屏联动契约_VehState_v2.md` → 取 S3 v2.1 正文，旧文本丢弃 |
| S7 | `feat/lean-linkage` | `1def5cd` | 与 S6 **15 文件冲突**（`single-apk/**` 的 manifest、Home/Overview、VehBus、AIDL、ClusterService/StateCache/Client、VehState 等）；建议代码以 S7 为准，`docs/` 取并集 |
| S8 | `trae/infolayer-p0-fix` → `trae/infolayer-live-blocks` → `trae/infolayer-settings` → `trae/door-speedlimit-switch` | 见分支清单 | 均对 main 0；并行线顺序未验；`settings` 与 `door-speedlimit` 是否已被 lean-ui/lean-linkage 收敛未确认 |
| S9 | `docs/ideas-v0.2` | `c5b1d5b` | 纯文档，0 冲突 |
| S10 | `trae/3d-carmodel-handoff`（3D 车模线实交） | `dbf90fb` | 原 `20261218-merge-order.md` 成稿后新增，未列入原单；基于 `docs/handoff-20261218@238f077`；`git merge-tree` 对 main 与对 `238f077` 均 0 冲突（纯新增 27 文件：`docs/handoff/20261218-3d-carmodel.md` + `prototypes/3d-car-control/**`）；未合并 |

### 4.3 H1 的 known-fail（必须提前知道）

- H1（`spec/d32-sr-overlay@2cb0c2d`）会把 hub 红线规则从 main 的 5 条扩到 11 条，同时带入 3 条既有 FAIL：**7 v16 发丝线（y=172 / luma≤60 / 扣背景局部线宽≤1px）**、**9 v16 y≥210 无正文镜像（因果：开/关倒影差值）**、**11 v16 D-13/D-16 模式色常驻（B5：背景/模式标固定色相/其余 UI 分项）**；`check-visual-gates` 也带 3 FAIL。H2（consolidation）同状态。
- 合入前必须二选一：接受既有 3 FAIL 并在 CI 标 known-fail，或先修再合；否则 main CI 会从「5 PASS / 0 FAIL」变成「8 PASS / 3 FAIL」。

---

## 5. 待对方/产品拍板

1. **模式标与洞区二选一**（`docs/handoff/20261218-v040-acceptance.md` §6）：模式标与接缝落在 `x919–1041`，若洞按 `[0,1042]` 整挖会被 SR 覆盖。方案 A：槽区改 `x<900`；方案 B：模式标右移 ≥123px。
2. **五态规格回写**：v0.4.0 的 10 张成片（夜/日各「质感 + 聆听/思考/播报/失败」五态）像素值只存在于 v0.4.0 回执（`feat/qa-v040-acceptance-tool` `.attachments/.../回执_v0.4.0.md`），规格 `content/entries/**` 里尚无「质感层」定义；需产品决定是否/如何把五态与质感层参数回写规格（涉及 `content/entries/**` 唯一真源）。
3. **契约三条**（`docs/handoff/20261218-v040-acceptance.md` §6.1–6.3）：
   - `mapLaneMode` 取值：`off/on` 还是 `lane`（调用方/提供方口径统一、默认值、切换语义、日志/探针判定）。
   - v2 缺少 `switches` 时是否保留 v1 `linkSettings` 回落（若保留需明确优先级与弃用期限）。
   - stale 时 `switches` 清成 `null` 还是写默认值（「未知」与「确定状态」语义不同）。
4. **日间存量缺陷改不改**：导航微标 `[1758,86,1877,101]` 实心对比度 CR 3.226，低于次级阈值 4.5；底图同点同为 3.226，本轮降幅 0，属存量；最小改法墨色 `(90,102,117)` 可提升至 4.9。本轮仅登记不计 FAIL，需产品决定是否修。
5. **PR#5 合并时机**：当前冻结（`chore/consolidation-v0` 裁定基线改 `0da48f9`、`157f990` 只取 P0/P1 代码修复、契约不整份取；等 r3 A1–A8 原始件到齐再裁）；解冻需用户 + 双方点头。另 PR#1（surge `feat/linkage-sync@8396692`）draft 冻结，建议关闭/不采用，以 `feat/lean-linkage@1def5cd` 为准。
6. **权限十条待系统侧确认**（surge `docs/permissions/20261218-permission-request.md` §7，按阻塞排序）：
   1. `DisplayControlPolicy` 名单载体与判据（包名/签名/属性/配置？能否只放行 displayId 1 与我方包？）
   2. `SYSTEM_ALERT_WINDOW` 预置走 4.4 哪条路径、OTA/覆盖安装后是否保持？
   3. Android 12 实车 `NOT_TOUCHABLE` 窗口 alpha 是否也限 0.80；若限是否接受洞区不建窗的双窗口方案？
   4. 是否接受平台签名 + `/system/priv-app`；否则能否 privileged 预置；`ro.control_privapp_permissions` 是 `enforce` 还是 `log`？
   5. `START_ACTIVITIES_FROM_BACKGROUND` 是否可授予；不可则开机自启能否由 OEM 流程拉起？
   6. `user 12` 的 appops / default-permissions 在 OTA 后是否保留、是否只对 user 12 生效？
   7. 我方 overlay 层级能否稳定高于 SR `mBaseLayer=21000`，且不被系统安全弹层（倒车影像/系统告警/转向灯）覆盖？
   8. `displayId 1` 创建窗口（`createDisplayContext`）是否需要额外 display 权限？
   9. `READ_LOGS` 能否预置（不给则车辆信号功能整体砍掉）？
   10. `com.avatr.extendreev.ACCESS_PROVIDER` 的 protectionLevel 与授予方式？
7. **3D 车模线接入拍板**：路线 2 原型已实交（surge `trae/3d-carmodel-handoff@dbf90fb`），但未并入主工程/单 APK；需决定是否并入、是否先在目标硬件 GPU/车机 WebView 复测路线 1（`car_full.html`）vs 路线 2，以及宿主侧补齐 `setTurn(left,right)` 提案、不设 `setLock`（`lock` 仅 VehState 只读字段、当前恒 `null`）、主屏 `VehBus` 拆分 READY 的 `readyInd` 与 `stageReady`（`stageReady` 不写入 VehState 快照）。

---

## 6. 实车证据现状

### 6.1 仓库内有什么

- **实车精选证据（A 级）**：位于 `docs/handoff/evidence-20261218/`，在 **`docs/handoff-20261218` 分支**（hub `10c4176` / surge `238f077`），两仓证据目录树一致：
  - 39 个文件（含 `manifest.sha256`），实测 **1,873,098 B**（`evidence-record.md` 写 1,689,494 B，差 183,604 B，对账表已标）。
  - `manifest.sha256`：**37/38 OK，1 件 FAIL**——`logcat-sample.txt` 清单期望 `f7e5a838…`，实际文件 `210b9f25…`（731,244 B，base64）；期望值恰等于 `base64 -d` 后 548,432 B 的 sha256。需对方重算清单或改口径。
  - 有效新增证据 **31 件**（39 − 8 份副本 = 31，含 manifest；不含清单 30 件）：`00-总汇总.md`、`r4-全结论合集.md`、14 个 `conclusion.md`（`s1-permissions`、`s2-signals/01..08`、`s3-safety`、`s4-sr`、`s4-sr/stack-adas`、`s4-sr/stack-nav`）、`s4-sr/perf/perf-summary.json`、9 张关键 jpg（d-d0/d-d1/p-d0/p-d1/solid/hole/move-stack-before/after-hide）、`logcat-sample.txt`、4 个 `.ps1` 工具、`manifest.sha256`。
  - **副本**：`rawlogs-conclusions/01-turn.md` ~ `08-odo.md` 共 8 份，与 `s2-signals/*/conclusion.md` **8/8 同 blob**，纯副本；对外统一写「有效新增 31 件」。
- **同一批文档/证据在两仓各有一份**：三份主文档 `20261218-to-team.md` / `notes-to-team.md` / `evidence-record.md` 两仓同 blob（定稿口径）；证据目录两仓一致。
- **旧残留**：hub `docs/handoff-20261218@10c4176` 仍有 `tmp-test.md`（`f5d41e5` 测试提交带入，对账表已标待删）；本交接分支基于 `fbc1b7e`，不含该文件，也不含证据目录。
- **模拟器证据（不是实车）**：
  - surge `feat/readonly-probe@5b899a2` / `chore/consolidation-v0@4c8ae1f`：`probe/evidence/emulator-collect`（16 件 / 259,375 B）、`emulator-lighttest`（5 件 / 10,611 B）、`emulator-overlay-test`（3 件 / 7,549 B）。
  - surge `feat/overlay-ui@284f4c3`：`overlay-proto/evidence/` 20 件（`emu-*.png`、`ui/*.png`、`ui-run.txt` 等）。
- **其他验收证据**：hub `trae/agent-5903a947` `.audit/pr5-visual-acceptance/**`（PR#5 视觉验收 JSON/PNG/门禁复跑）、`deliverables/voice-review/**`、`deliverables/voice-inspiration/**`；surge `trae/agent-2b9d3e50` `deliverables/verify-report-3.md`（第三轮复核报告）；hub `feat/qa-v040-acceptance-tool` `.attachments/` 下 v0.4.0 回执 + 10 张成片 PNG。
- **3D 车模线证据**：surge `trae/3d-carmodel-handoff@dbf90fb` 的 `docs/handoff/20261218-3d-carmodel.md` 记录了开发机（Chrome 157 / llvmpipe 软件 WebGL）实测数与未验清单；属于开发机验证、不是实车证据；无独立截图/日志包入库。

### 6.2 用户本机还有什么（未入库，需索取）

| 项 | 大小 / 数量 | sha256 | 说明 |
| --- | --- | --- | --- |
| `r4-slim.tar.gz` 全量 | 17 MB / 279 项 | `10aa709de253c7bca2f22d55c193079fb4d70b39d4a72cd3b2c082cc1ebd000c` | 仓库只有精选集；全量需向用户索取 |
| `r4-rawlogs.tar.gz` 全量 | 24 MB / 32 项 | `23ac20da4f175b5248f47d8efbf19ffaa4d58ef1e00c6d920c1d84c03f0d3a47` | 八区 `conclusion.md` 已入库；`raw.txt` / `raw-full.txt`（共约 23MB）未入库 |
| 整机 logcat sample | 41 MB（早先口头） | — | 本轮实际信号挖掘八区 raw 共 24MB（见 rawlogs 包）；41MB 整机 logcat 未单独提供 |
| `sr-test-20261218-084242.zip` / `sr-only-20261218-091638.zip` | — | — | 旧回传包，已被 r4 归档覆盖，不再单独索取 |
| `v0.4.0-delivery.zip` | 14,798,360 B / 58 文件 | `fd4b4390…4f1a` | 验收文档记录；仓库内未查到，应在用户本机；manifest 复核 57/57 |
| `sr-overlay-proto-debug.apk` | 49,541 B | `410f9b7d…` | 叠层 UI 实车包，仓库未入库，需向用户/构建机索取 |
| `raw-full.txt` / 帧序列 jpg | 大量 | — | slim 包内已被仓库筛去 |
| 3D 源包 `avatr06-hmi_src_docs_20261217.zip` + 解包源码 | 解包 315 文件 / 约 26 MB | — | 只在用户本地 `/workspace/hmi-package/avatr06-hmi/`，未入库；仓库仅 `prototypes/3d-car-control/` 副本（26 文件 / 约 18 MB）与两个 GLB |

### 6.3 副本关系

- 仓库内 `rawlogs-conclusions/` 8 份 = `s2-signals/*/conclusion.md` 的纯副本（同 blob）。
- hub 与 surge 的 `docs/handoff/evidence-20261218/` 与三份主文档为双仓同内容副本（两仓各一份，非两套独立证据）。
- 仓库内 `r4-全结论合集.md` / `00-总汇总.md` / 各 `conclusion.md` 是用户本机归档包的**结论与精选摘录**，不能替代原始全量包。
- 模拟器证据（`emulator-*`、`overlay-proto/evidence`）与实车证据严格分开，不得混引。

---

## 7. 给创始人助手的接手步骤

1. **拉分支**（两仓各自）：
   ```bash
   git fetch origin '+refs/heads/*:refs/remotes/origin/*'
   ```
   - hub 必看：`docs/handoff-final-20261218`（本文件）、`docs/handoff-20261218`（证据精选 + r4 证据记录 + 主交接包）、`docs/handoff-reconcile-20261218`（对账表）、`chore/consolidation-v0`（合并单、分支清单、契约 v2.1）、`spec/d32-sr-overlay`（D-32 规格）、`feat/linkage-sync`（PR#5 代码）、`feat/aplus-code-layer`、`feat/qa-v040-acceptance-tool`、`lab/day-bg-v2`。
   - surge 必看：`docs/handoff-20261218`（交接包 + 证据）、`docs/oncar-kit-20261219`（实车执行包）、`docs/permission-request-20261218`（权限材料）、`chore/consolidation-v0`（probe/契约镜像）、`feat/overlay-ui`、`feat/readonly-probe`、`feat/single-apk-p0`、`feat/lean-ui`、`feat/lean-linkage`、`trae/3d-carmodel-handoff`（3D 车模线实交 + `docs/handoff/20261218-3d-carmodel.md`）。
2. **先看三个文件**：
   1. 本文件：hub `docs/handoff-final-20261218:docs/handoff/20261218-team-consolidated.md`
   2. hub `docs/handoff-reconcile-20261218:docs/handoff/20261218-reconciliation.md`（逐条对账 + 三组冲突 + 待答 6 条）
   3. hub `chore/consolidation-v0:docs/plan/20261218-merge-order.md`（合并顺序与已知冲突）
   - 需要实车证据细节时再看 hub/surge `docs/handoff-20261218:docs/handoff/20261218-evidence-record.md` 与 `docs/handoff/evidence-20261218/`。
3. **不要动**：
   - 不要动 `main`（hub `fbddf16`、surge `da5edda`）；不要合并任何分支、不要 force push / rebase 别人的分支。
   - 不要改冻结值：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧（以及规格内关键帧时码）。
   - 不要手改 `data/**` 与 `llms.txt`；唯一事实源是 `content/entries/**`，生成物只能由 `node scripts/build.mjs` 重建。
   - 不要把 `deliverables/**` 当规格真源；不要把模拟器证据写成实车结论；没实测的继续标 `[未验]`。
   - 不要采信 `notes-to-team.md` 中已被证据推翻的旧值（接缝 x=803 / 渐隐 900–940 已由 x=1042 接缝证据取代；BAY x≤300/y60–200 已按 v10 取消改车速区 57–243/87–184）。

---

## 8. 未验与风险（逐条列，不夸大）

1. **未执行合并**：H1–H12 / S1–S10 全是草案与 `merge-tree` 预估（S10 为 3D 线新增，原合并单未列）；H1 带入 3 条 known-fail 红线 + 3 条视觉门禁 FAIL，未裁决前合 main 会让 CI 变红。
2. **未跑构建**：`node scripts/build.mjs` 未执行，合并后 `data/`、`llms.txt` 需统一重建；`gradle` / `build.ps1` 本轮未复跑，构建 PASS 仅为历史记录。
3. **H1 必须先于 H5/H6**：顺序反了会把 D-32 规格章节顶回旧文本；生成物冲突一律不合、只重建。
4. **实车证据不完整**：`r4-slim.tar.gz`（17MB/279 项）与 `r4-rawlogs.tar.gz`（24MB/32 项）全量未入库；`manifest.sha256` 有 1 条 FAIL（`logcat-sample.txt`）；文档字节数与实测差 183,604 B；hub `docs/handoff-20261218` 残留 `tmp-test.md`；证据目录不在本交接分支基线，需另拉 `docs/handoff-20261218`。
5. **实车未验项**：日间整屏叠层 + SR 同跑、叠层自身 60fps/≥10min 长稳/功耗、安全层压 overlay、洞区触摸穿透、开机自启、`user 12` OTA 权限保留、实车 AIDL 跨进程同拍、真车背光/反射/字重。
6. **信号与功能未接**：转向灯（D-32 无转向图形位，候选键待实车）、导航真实 logcat 格式、媒体/歌词、红绿灯、天气、充电/L3 真实通道、能耗真值（无 `kWh/100km` 通道，只做接口与「未接」占位）；TSR 实车现场跳过；刹车按用户裁决不做。
7. **权限仍属待系统侧确认**：`HoleActivity` 白名单/签名、`SYSTEM_ALERT_WINDOW` 预置、`READ_LOGS` 预置、Android 12 `NOT_TOUCHABLE` alpha、display1 层级与安全弹层等 10 条均未由系统侧确认；`--display 1 -S` 实车 result=102，`move-stack` 5.1s 瞬态破坏一镜到底，只能作停车/P 档临时手段。
8. **口径冲突未裁**：日间皮三套对比度数值（6.73/8.89、12.99/8.90、15.68/11.23）与 §11.6「A 版钉住不得重开」并存；两个 v17 变体（`render/film-info-unify` vs `feat/linkage-sync`）待选基线；叠层 24fps（`overlay-ui`）vs 60fps（`lean-linkage`）双实现，规格要求实测叠层后选口径，但叠层自身 fps 未测（实测 24.01fps 是 SR 层）；模式标与洞区二选一、契约三条、日间存量缺陷、五态/质感回写均待拍板。
9. **PR#5 视觉阻塞项**：`0da48f9` 上「告示牌条件清除单帧硬切（dimK 0.28→1，Δ0.72，31,890 px/帧）」判不合格；`review/pr5-linkage-fix@157f990` 的 P0/P1 修复未合入；V7 日间皮、V8 60fps 长稳未验。
10. **单 APK / 叠层实车风险**：`single-apk` 与 `lean-linkage` 未实车安装/权限/启动；`overlay-ui` 实车包未入库；`switches`/`fields`/`aligned` 在 surge 代码未验完整输出；3D 车模接入主屏工程的「单一镜头主人 + 统一时钟」未定（原型线实交见 §2.4）；`theme.light.json` 全 null。
11. **3D 车模线已实交但未验硬件 GPU**：`trae/3d-carmodel-handoff@dbf90fb` 只做开发机软件 WebGL 实测（11.6–12.3 fps、首载 7.8 s、热载 3.3 s），硬件 GPU/车机 WebView、灯光/转向逐帧、点击拾取热区、自动降级故障注入、`结构说明.md` 模型章节均未验；宿主缺 `setTurn` 提案、`setLock`、READY 的 `readyInd`/`stageReady` 拆分；原始源包/解包源码只在本地 `/workspace/hmi-package/avatr06-hmi/` 未入库；原型未并入主工程/单 APK、未合并 main。
12. **模拟器结论不可外推**：Android 13 模拟器对 `NOT_TOUCHABLE` 强制 alpha=0.80、TCG 下仅 4–19fps、无 display 1；这些都不是实车结论。
13. **分支 tip 漂移**：本表实查时多条分支已比任务给定 sha 前进（见 §2.0），交接文档旧文里的 tip 可能继续过期；接手前请以 `git ls-remote` 实时值为准。
14. **旧值残留**：`notes-to-team.md` 的接缝 x=803/渐隐 900–940、旧 BAY 窗口已被证据/规格推翻，但原文仍在（对账表已标修正）；`fs-info-layer.md:73` 仍残留旧 BAY 清单项；`review/pr5-linkage-fix`、`render/film-lanes`、`trae/infolayer-settings`、`trae/door-speedlimit-switch` 归属未裁决。
