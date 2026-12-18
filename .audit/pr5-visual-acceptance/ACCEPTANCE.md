# PR #5 视觉与体验验收记录（只读）

- 对象：avatr06-hub PR #5，head `feat/linkage-sync @ 0da48f92ae7658b35996cd4aa00ecb9d5dba8e81`，base `feat/ideas-p1 @ 331d110`
- 方法：本地 worktree 检出 PR head → `render/surge-info.html`（4032×284 canvas）→ Chrome headless CDP 取 PNG 与像素统计；旧门禁与 `check-linkage.mjs` 本地复跑。
- 证据目录：`/workspace/avatr06-hub-ysr3asy9/.audit/pr5-visual-acceptance/`
  - `measure.mjs` / `measure-result.json`（V1–V9 独立测量）
  - `dim_check.mjs` / `dim-result.json`（压暗/告示/唤醒/余风逐帧变化量）
  - `trans_check.mjs` / `trans-result.json`、`base_trans-result.json`（转场逐帧差分，head vs base）
  - `gate-linkage-rerun.txt`（35/35 PASS）、`oldgates-rerun.txt`（p0 20/20、p1 22/22、lane 25/25、redlines 5/5）
  - 关键截图：`v1_T1nav_car.png`、`v1_CHG_car.png`、`zoom_hair_seam_night.png`、`v5_R_rest.png`、`v6_linkdown.png`、`v7_day_T1nav.png`、`v7_day_overlay_car.png`、`zoom_hair_seam_day.png`、`v9_empty_after_unaligned.png`
- 复现 worktree：`git worktree add /tmp/pr5-head 0da48f92ae7658b35996cd4aa00ecb9d5dba8e81`

## V1–V10

| # | 验收点 | 结论 | 实测证据 | 最小改法/备注 |
|---|---|---|---|---|
| V1 | SR 洞暗底 | 通过 | `[0,0,1042,284]` 共 295,928 px，非 `RGB(10,10,10)` = 0，meanLuma=10.000，min=max=10；T1-nav vs CHG 洞内差分 n=0；speed 0 vs 120 洞内差分 n=0。图 `v1_T1nav_car.png`、`v1_CHG_car.png` | — |
| V2 | 发丝线渐入 | 通过 | y=172：x=1041 洞内非暗像素 0；x=1042 反算 α=0.00008（无发丝线）；x=1074 α=0.12000；1042–1074 线性拟合斜率 0.00379/px（期望 0.00375），R²=0.99924，最大残差 0.00246。图 `zoom_hair_seam_night.png` | — |
| V3 | 双屏唤醒同帧 | 通过（仅 hub 侧 JS 同源流；实车双进程未验） | main offset=0 / remote offset=-49000，均 aligned=true；startAt 本地 50000/1000（共享 50000，差 0）；起始帧 0/0，完成帧 40/40；逐帧 maxProgressDiff=3.89e-15，maxAlphaDiff=9.66e-15。门禁 8-A2 同拍 maxProgressDiff=0、frameDelta=0 | 实车 AIDL 跨进程需 S9 复验 |
| V4 | 低速冻结相位连续 | 通过 | speed<3 持续 1000ms 冻结（clock=1000）；冻结期间 laneTime 保持 1.000（1000→1500ms）；resume 瞬间跳变 0（两次循环均 0）；speed=null 退出跳变 0；heldMs 0→1000→1500→2000 累加正确 | — |
| V5 | 压暗不叠乘 | 通过 | R 基线 frameAlphaLane=0.28；R+静息 dimK=0.28，R+告示牌 dimK=0.28；车道区 `[1230,80,1654,236]` 与基线逐像素差 n=0（rest/alert/both 均 0），墨量比 1.00000（非 0.28）。图 `v5_R_rest.png`、`v5_R_alert_rest.png` | — |
| V6 | 断链画面干净 | 通过 | 时间/导航卡/灯环/座舱翼四区相对无信息底板墨量 n=0；与正常 T1-nav 差 59,567 px；raw nav/light/clock/cabin 全 null。图 `v6_linkdown.png` | 备注：断链后仍显示「舒适 / COMFORT」模式标（`mode` 缺省回退，非旧值残留，不在 V6 明列项） |
| V7 | 日间皮联动 | 未验（本分支未含 B 版正极性日间皮） | `?skin=day` 实测：带内底色中位 RGB(34,43,62)，meanLuma 48.7/255（暗底，非正极性）；时间区主文字对比度约 6.03:1（非 12.99:1/8.90:1）；旧日间皮下 rest dimK=0.28、alert dimK=0.28、余风 wing active 可渲染。图 `v7_day_T1nav.png`、`v7_day_overlay_car.png` | 需在 B 版正极性日间皮落地后按 12.99:1/8.90:1 复验；叠层洞边另见问题 #2 |
| V8 | 60fps 长稳 5min | 未验（无真机/WebView overlay 环境） | 无法测真机 100% 占频 5min frameTime p95≤14ms；headless 单帧约 0.12s 不具代表性；降级阶梯代码存在但未在此环境验证 | 需真机 overlay 5min 采样 p95 |
| V9 | 宿主状态切换无残留 | 通过（hub 侧预览页；实车复现未验） | unaligned→empty：切换后立即与 60ms 后相对干净 empty 基准差分均 n=0 px（<1000）；切换前 unaligned 相对 empty 差 512,512 px（确认已实际渲染）。图 `v9_empty_after_unaligned.png` | 实车复现按契约 20-A1 补测 |
| V10 | 夜间皮基线未漂移 | 通过（抽样 12 帧 + 旧门禁全绿） | base 331d110 vs head 0da48f9 在 t=0.2/1.2/2.0/4.4/8.0/12.3/13.0/16.0/20.0/25.0/30.0/34.0 共 12 帧 PNG SHA-256 全等、像素差 0；旧门禁 p0 20/20、p1 22/22、lane-arrow 25/25、redlines 5/5；`content/ data/ llms.txt` 改动 0 行；`check-linkage` 35/35 PASS | 未全量渲染 2052 帧；抽样 12 帧与旧门禁均零差异 |

## 主观视觉问题清单（含复现）

1. **[阻塞] 告示牌条件清除单帧硬切（本 PR 引入）**
   - 证据：`dim-result.json` → `alert.before=0.28`、`after=null`、`jump=0.72`（单帧）；`alertClearPixelJump.bandDiffPx=31890`（lane 11372 / card 8287 / ring 4627 / cabin 8114）。对比告示牌进入为 140ms 渐入（最大 0.0857/帧）。
   - 原因：`runtime.js` 在 `!ck` 时立即清 `active/cond/key`，`alertState()` 同帧返回 null，压暗上限从 0.28 直接跳回 1。
   - 复现：预览页喂 T1-nav + 胎压 `rl=190`（clock 1000），推进到 clock 1300（dimK=0.28）；下一帧喂无胎压 raw（clock 1316.667），取帧对比 → 次级层整体 0.28→1。
   - 最小改法：`!ck` 时不要立即清 `active`，记录 `releaseAt=clock` 并保留 lastCond，让 `alertState` 在 `AL.fadeMs=140ms` 内把 `dimK` 由 0.28→1、告示牌 alpha 同步淡出，淡出结束再清 `active/cond/key`（保留“不挂 4s”语义）。
   - 取舍：若产品明确接受“条件消失即瞬间消失”，可降级为非阻塞；但当前与第一法则“转场丝滑、无硬切”冲突。

2. **[待改/风险] 日间皮叠层洞边硬边**
   - 证据：`zoom_hair_seam_day.png`；x=1041 `(10,10,10)` → x=1042：y100 `(32,40,59)`、y150 `(39,49,71)`、y172 `(35,42,61)`、y200 `(30,37,54)`，Δluma≈26。
   - 夜间同位置：`(6,10,20)` / `(9,15,27)` / `(10,14,23)` / `(8,11,19)`，仅蓝通道 +10 左右；边界平均通道和差 14.264/765、最大 30/765，1x 基本不可见。
   - 复现：`surge-info.html?skin=day` → 切「实车叠层」→ 看 x=1042 竖边。
   - 最小改法：待 B 版正极性日间皮落地时定义洞底色或 2–4px 过渡带；注意 `#0a0a0a` 是 V1 冻结值，需契约/产品层决定，不能单方改。

3. **[非阻塞/非本 PR 引入] T2→R 200ms 歌词尾帧单帧消失**
   - 证据：`trans-result.json`、`base_trans-result.json`：ms=200 单帧差分 head 62,335 px / base 60,785 px（相邻帧约 3.6 万）；中心区 mean luma 35.39→33.73（Δ1.66）。motion track `lyrics: track(1,0.07,0,200)` 末端 0.07 被 `A()` 归一化插值吞成 0（183ms α≈0.085→200ms 0）。
   - 复现：预览页迁移选 `T2>R`，抽 ms=183/200/217 对比。
   - 最小改法（可选）：`A()` 保留 track 实际末端值 0.07，或把淡出延到 440ms。

4. **[观察] 断链态仍显示「舒适 / COMFORT」模式标**
   - `signal.js` normalize：`mode: str(raw.mode) || '舒适'`；不在 V6 明列残留内。建议与产品确认断链/未对齐时是否隐藏 `modeTag`。

5. **[非阻塞] 其余转场与压暗**：静息开/关 200ms 渐变压暗最大 0.06/帧；告示牌进入 140ms 最大 0.0857/帧；唤醒 wing/mode/time 最大 0.0595/0.0641/0.0595/帧，中断释放最大 0.0694/帧；余风 clusterAlpha 最大 0.0694/帧；T0/T1/T2/R 转场逐帧差分与 base 同构，未见本 PR 新增位移硬切。

## 最终结论

**不通过（仅覆盖 hub 侧可测范围）**。阻塞项：问题 #1 告示牌清除单帧硬切（dimK 0.28→1，Δ0.72，31,890 px/帧），按第一法则判不合格；最小修复后复验可过。V7（B 版正极性日间皮）与 V8（真机 60fps 5min）未验，不能作为通过依据；V3/V9 的实车复现部分同样未验。若产品书面接受“告示立即消失”，则 V1–V6、V9、V10 可测项全部通过，结论可改为“通过（hub 侧可测范围，带非阻塞建议）”。

## 未验清单

- V7 日间皮：本分支无 B 版正极性日间皮（12.99:1 / 8.90:1），仅旧暗底 `?skin=day`。
- V8 60fps 长稳 5min：无真机 WebView overlay 100% 占频环境，frameTime p95≤14ms 未测。
- V3 双屏唤醒同帧：仅 hub 侧 JS 同源快照流；实车跨进程 AIDL 未验。
- V9 宿主切换：仅 hub 预览页；实车复现未验。
- V10 夜间基线：抽样 12 帧（非 2052 帧全量）。
- 真车背光/反射/实际字重：未验。
