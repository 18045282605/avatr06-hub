# 交接注意事项 · 2026-12-18 → 接手团队

> **生成时间**：2026-12-18
> **生成方式**：基于主交接包（`docs/handoff/20261218-to-team.md`）的仓库核实结果 + 用户口述工作规则的整理。每条事实标注来源；查不到原始产物的仍写「暂无」。
> **两仓同名文件**：本文件在 `avatr06-hub` 与 `avatr06-surge` 各一份，内容完全一致，分支同为 `docs/handoff-20261218`。

---

## 一、口径红线

1. **没实测的写 `[未验]`，禁止编造测量值**；没有原始产物写「暂无」并说明原因，见主交接包 §4 / §6 / §9。
2. **冻结项（改前必须先报）**：
   - 屏幕 `4032×284` / 帧率 `60fps` / SURGE 片长 `34.20s·2052 帧` / NOCTURNE 片长 `14.00s·840 帧` / 关键帧时码 T0 / T1-nav / T1-cruise / T2 / T3 / R / CHG / 语音 / 沉浸式。来源：hub `content/entries/remote-screen/fs-info-layer.md` 正文。
3. **对外发布、删除历史版本、改动冻结数值**——三类动作前先确认。
4. 仓库**默认只读**，改动走分支 + PR，不直接 push main。来源：团队工作规则。
5. hub 的 `content/entries/**` 是唯一事实源；`data/` 与 `llms.txt` 只由 `node scripts/build.mjs` 生成，任何人不得手改。来源：hub 仓库结构。
6. **构建必须在完整历史克隆里做**；浅克隆会把 92 条 `files[].modified` 压成同一时间戳，CI 用 `fetch-depth:1` 也发现不了。来源：hub 构建脚本逻辑。
7. 推补丁前先确认远端最新 commit，基于远端 tip 建分支。来源：Git 基本操作。

---

## 二、现在到哪了

### 2.1 远端屏 D-32/A++ 版式定稿（接缝 / 叠层 / 红绿灯 / 模式标 / air 行 / 歌词共存）

| 事实 | 值 | 来源 |
|---|---|---|
| 接缝位置 | 落在 SR 内容右缘（x=803），**不做在 x=1042** | hub `spec/d32-sr-overlay @2cb0c2d` + 实车口述 |
| 渐隐带 | x900–940，940 后覆盖旧暗边 | 同上 |
| 红绿灯透明环 | 环心 x=781，墨层右缘 x=802 ≤ 803，可压 SR | 同上 |
| 模式标左缘 | x=920 进接缝带 | 同上 |
| air 行 | 在发丝线（y=172）下平铺、不让位 | 同上 |
| 右端内容 | 均匀平铺 | 同上 |
| 歌词共存降级顺序 | air 行 → 空调 → 天气 → 歌词字号 | 同上 |
| 语音形态 C | 发丝中段居中（中心 x=2493，段 2408–2578，左右各 29px 接点渐隐），四态（聆听/思考/播报/失败），失败 5px 灰平带，时钟墨迹 diff=0 | 同上 |

### 2.2 背景方案

采用本地模型出的 **B 放开版**（夜/日）；与守定稿相比带内最大差 8 / 5，白字与深字最差对比 6.73:1、8.89:1，未下降。来源：本地图像模型渲染 + 视觉验收。

### 2.3 代码状态

| 工作线 | 仓库 | 分支 | sha | 验证 | 来源 |
|---|---|---|---|---|---|
| 远端屏联动 + VehState v2 | hub | `feat/linkage-sync` | `b17bdad` | `scripts/check-linkage.mjs` 35/35 PASS，视觉复验通过 | hub PR #5 CI |
| 主屏联动 + 8 个阻断/中等项修复 + 60fps | surge | `feat/lean-linkage` | `1def5cd` | `./gradlew :app:assembleDebug --offline` PASS | surge PR #1 |
| overlay 原型 | surge | `feat/overlay-ui` | `284f4c3` | 洞/实心/隐藏三态 + move-stack 回退已在实车验过 | 实车口述 |

### 2.4 未完成

| 事项 | 状态 | 说明 | 来源 |
|---|---|---|---|
| v0.4.0 一次性渲染 10 张 | [未验] | 在本地图像模型侧未完成 | 本地模型进度 |
| 共存四态 + 实车合成 | [未验] | 未见实车合成结果 | 实车口述 |

---

## 三、待办与优先级

### P0（必须先做）

| # | 仓库 | 事项 | 说明 |
|---|---|---|---|
| P0-1 | surge | 安全层实车验证 | SR 态下倒车影像 / 系统告警 / 转向灯弹层是否压在 overlay 之上；必须实车 |
| P0-2 | surge | 性能长稳 | 整屏叠层 + SR 同跑，真机 60fps 与长稳测试 |
| P0-3 | surge | P/D 切换与 24fps/60fps 混合观感 | [未验] 未见切换瞬间帧率 |
| P0-4 | surge | 关闭 `feat/linkage-sync @65caf75`（PR #1） | draft 冻结，与 lean-linkage 冲突 |
| P0-5 | hub | PR #5 补 surge 侧 linkSettings 投影后合入 | 以 surge `feat/lean-linkage` 为基线 |
| P0-6 | — | main 合入由当前团队做 | 接手方不碰 main |

### P1（近期）

| # | 仓库 | 事项 | 说明 |
|---|---|---|---|
| P1-1 | surge | 实车信号补测 | charging / chargeLid / lowBeam |
| P1-2 | surge | 日间实车 | 当前只在夜间验过 |
| P1-3 | surge | 能耗真数据 | 当前无 kWh/100km 通道，界面显示「未接」 |
| P1-4 | hub + surge | VehState v2 契约文档同步 | 见主交接包 §5 |

### P2（后续）

| # | 仓库 | 事项 | 说明 |
|---|---|---|---|
| P2-1 | hub | 语音动态参数实机验 | 行波速度 / 包络 / 唤醒在静态帧上验不了 |
| P2-2 | surge | 60fps 功耗长稳 | [未验] 未见长期功耗数据 |

---

## 四、踩过的坑

| # | 问题 | 原因 | 处理 | 来源 |
|---|---|---|---|---|
| 坑 1 | CI `manifest.updated` UTC 跨日必红 | 取构建时间 → UTC 日期比条目 frontmatter 更新日早/晚 1 天 | 改为条目 frontmatter 最大更新日派生 | hub CI 脚本逻辑 |
| 坑 2 | 模拟器冷启约 11 分钟，gfxinfo 100% janky | 沙盒无 KVM，只能 TCG 软模拟 | 模拟器只做正确性验收，不下性能结论 | 模拟器实测 |
| 坑 3 | 模拟器 API 33 对 `NOT_TOUCHABLE` 叠层强制 alpha=0.8 | AOSP 行为 | AOSP 12 未验；以实车为准 | Android 文档 |
| 坑 4 | 车机无 `screenrecord` | Android Automotive 限制 | 实拍用 `screencap -d 1` 连拍 + 手机拍摄 | 实车口述 |
| 坑 5 | `am start --display 1` 被 DisplayControlPolicy 拦（result=102，0 窗口） | 系统策略 | 只能 `am display move-stack` 回退，约 5.1s 车模瞬态并重建 SR | 实车口述 |
| 坑 6 | SR 层约 24fps，overlay 可 60fps | SR 是原厂进程，overlay 是我们的 | 24fps 下 Δα/帧 = 0.1157（350ms/360ms 双口径） | 实车口述 |
| 坑 7 | 系统栏白图标风险 | — | solid 全屏全黑实测无亮像素，证明被叠层盖住，亮底安全 | 实车口述 |
| 坑 8 | overlay 权限 | `SYSTEM_ALERT_WINDOW` 需预置 | `HoleActivity` 需系统白名单/签名，普通安装不行 | 实车口述；AndroidManifest.xml 无相关条目，原始证据「暂无」 |
| 坑 9 | 本机 `git push` 偶发凭据失败 | GitHub HTTPS 认证 | 可用 GitHub MCP 远端写入，但两仓要分别确认落点 | 本次交接包推送实践 |

---

## 五、已定裁决（不可逆，改需重审）

| # | 裁决 | 来源 |
|---|---|---|
| 裁 1 | 洞 `[0,0,1042,284]`；接缝不做在 x=1042，做在 SR 内容右缘（x=803） | hub `spec/d32-sr-overlay @2cb0c2d` + 实车验证 |
| 裁 2 | 发丝线 y=172，只画 x=1042–3944，x=3943 为末列，x≥3944 逐像素等于底图；**不压洞** | 同上 |
| 裁 3 | 红绿灯透明环可压 SR：环心 x=781，墨层右缘 x=802 ≤ 803 | 同上 |
| 裁 4 | 原车 P↔D 是一镜到底（车模飞进 SR），叠层洞不动、不淡入淡出 | 实车口述 |
| 裁 5 | air 行在发丝线下平铺、不让位；歌词共存降级顺序：air 行 → 空调 → 天气 → 歌词字号 | hub `spec/d32-sr-overlay` |
| 裁 6 | 语音形态 C、居中 x=2493、失败 5px 灰平带、接点 29px、时钟墨迹 diff=0 | 同上 |
| 裁 7 | 背景采用 **B 放开版**；守定稿留作对照 | 本地图像模型渲染 + 视觉验收 |
| 裁 8 | 契约以 **surge 侧 VehState v2 实现** 为基线（契约文档本身见主交接包 §5，两仓目前未同步，「暂无」） | 用户裁定 |

---

## 六、协作边界

| # | 规则 | 执行方式 |
|---|---|---|
| 1 | **同一文件不双写**；动前在 PR description 第一行注明 `Exclusive-file: <path>`；动前先查 `git log -1 --author=<对方> <path>` | PR 描述 + git log 检查 |
| 2 | **分支规范**：接手方 PR base = `next`（不直接碰 main）；`next` 合入 main 走 squash/rebase merge，禁用 create merge commit；紧急修复走 `hotfix/*`（base=main），合入 main 后立即回灌 `next`（merge main→next） | GitHub 分支保护 + PR 模板 |
| 3 | **main 只做发布口**：开分支保护，仅接受 PR、必须状态检查全绿；**接手方不直接推 main**；当前方每天或每批一次把 `next` 快进/合并到 main，commit message `chore(release): merge next@<sha>` | GitHub branch protection |
| 4 | **契约两仓同名同文**，CI 里加 sha256 比对 job（hub `scripts/check-contract-sync.mjs`，surge 同名，job 名 `contract-sync`），**不一致直接红灯**；双方任何一方改契约必须两仓同步 commit | CI workflow |
| 5 | **交接批次制**：一个批次一份 `docs/changes/YYYYMMDD-<泳道>.md`，必须写清：改了哪些文件（仓库相对路径 + 分支 + commit sha）、验了什么、没验什么、有无破坏性变更；批次 md 随 PR 一起提交，合入 `next` 即视为交接完成，**不再逐条来回确认** | PR 必附 + 分支保护 |
| 6 | **`next` 集成分支**必须过 4 个门禁才允许合并：① `scripts/check-linkage.mjs`（hub）或 surge 侧联动门禁；② `scripts/check-redlines.mjs`；③ 构建产物一致性（APK/dist zip SHA256 上传 PR comments）；④ 契约同文校验（见 #4） | CI 状态检查 |
| 7 | **设计真源** = 规格文件（hub `content/entries/remote-screen/fs-info-layer.md`）+ 渲染参数（hub `render/surge/info/config.js`）；`deliverables/` 下产物**不入库、不作为真源** | 仓库结构约束 |
