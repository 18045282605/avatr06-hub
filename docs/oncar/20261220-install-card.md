# 远端屏第一轮探测卡 · 2026-12-20（cardwall201-diag 候选）

> **配套手册（先读）**：本目录 [`20261220-local-test-ai-handbook.md`](./20261220-local-test-ai-handbook.md) —— 本地测试 AI 的人设 + 资料库（工作方式 / 角色边界 / 当前基线 / 已知结论 / 接口矩阵 / 首日清单 / 回报格式 / 禁止项）。手册与测试卡、元素对照表同为探测包内文件、同级存放；**本卡只写执行项，背景与判据以手册为准**。

## 测试 AI 的工作方式（带脑子）

1. **每步先看现状/日志/截图，再说判断和下一步**；不要照卡从头跑到尾。
2. **先问“这条测什么、能证明什么”**；卡上不适用的标出来并说明，不要硬跑。
3. **异常先形成假设，再做最小验证**；记录问题/尝试/命令/前后证据/结论。
4. **能当场解决的先自己试，不要直接判 FAIL**：attach、权限、显示、skin、缓存、窗口；不能解决的写清卡在哪。
5. **不许无脑重复 66 条/长稳**；先打阻塞项，按证据决定下一步。
6. **不许假装 PASS**；没看到写未验；不许编数据。
7. **破坏性动作先问用户**：reboot / 清数据 / 卸载 / 改系统设置 / 动冻结值 / 合 next/main。
8. **每次回报先结论，再证据和下一步**；不要只贴命令输出。
9. **觉得测试卡/方案有问题，直接指出**，不要照着错的做。
10. **目标是现场联调搭档，不是执行器。**

> **当前候选包：`cardwall201-diag-candidate`（候选包、未实车；第一轮仍只写 A/B 两项 + 附带 logcat 对照，新增 A3 抓取）。**
> **第一轮范围只写两项**：**A 接口探测**（`oncar-interface-probe.sh` / app 内 `InterfaceProbe`，输出服务→方法→权限→实测矩阵）；**B attach 日志**（`overlay_attach_ok display=1 shell_display=1` 或 `shell_activity_wrong_display actual=0`，附 `overlay_attach_fail`/栈）；**附带 logcat 对照（adb vs app）**。
> **已确认结论**：**cardwall 是普通 app、三路 logcat、无隐藏车控接口；HMI 3D 也是三路 logcat；唯一额外真实通道是增程器 `content://com.avatr.extendreev.ExtendreevProvider`**。
> **ADB 恢复**：网络 adb 断开后必须用 USB 连接执行 `adb -s R3258H241597 tcpip 5555` 恢复。
> **接缝视觉候选（不装入第一轮）**：`sr-overlay-proto-debug-20261220-seam965-visual-candidate.apk`（115,138 B，sha256 `0acd4d3aa5fcfbad4338a40ae44fcda8a6409c8b68592b0000cc40c9a3d11a2a`，到期 2026-12-27 19:19 北京）**只做接缝最小回归**；**不替换 `cardwall201-diag` A/B 包**；第一轮仍装 A/B，不混装；**接缝包等 A/B 通过后再装**。
> **不跑元素 66、不跑 10 分钟长稳；主屏/联动不测。** 上一候选 realsignal 的实车判读保留作背景（H1 FAIL / H2 部分 FAIL / auto 日夜 FAIL / 视觉差异，修好前不签收）。
> 车机：`R3258H241597`，Android 12 / API 31，活跃 user **12**；远端 `display 1` **4032×284 @ 60Hz**；判定：`PASS` / `FAIL` / `差异` / `未验` / `待定`。
> 真实信号源标签：**`LIVE`** = 真实实时信号；**`BUFFER`** = 真实缓存/保持/事件窗；**`SIM`** = 调试页 SIM 注入（必须带角标）；**`MISS`** = 未接/超时/无源/`--`。

## 本地 AI 临场处理授权（第一轮 A/B 之前）

> **核心：不要只硬测**。简单问题允许当场调、当场试；拍照/日志记录后回报，不用每步等确认。

### 可当场做
- 重启 app/服务、force-stop、重新授权（appops / `READ_LOGS`）、`am display move-stack`、`cmd uimode`、SIM 广播、开关真实车门/灯光/导航/音乐/语音、调整拍摄角度/曝光、试 2–3 个运行参数。
- 遇到以下情况**先自己试，不要直接判 FAIL**：auto attach 失败、HUD 空白/只投 display0、appops running、skin 不跟随、信号不刷新、接缝明显、模式标被裁、日间对比度低。

### 必须先问用户
- `adb reboot`、清数据、卸载、改系统设置、改冻结值（**4032×284 / 34.20s / 2052 帧 / 60fps / 关键帧时码**）、合 `next`/`main`、删历史包。

### 记录格式
- **问题 / 尝试 / 命令 / 前后照片或日志 / 结果 / 建议保留或回退**。
- 现场改了代码或运行参数，**必须在分支留 commit + changelog，不能只留车机**。

### 顺序
- **第一轮仍只装 `cardwall201-diag` 跑 A/B**；接缝包 `seam965` 等 A/B 过了再装，**不混装**。

## 当前候选包与第一轮范围（cardwall201-diag）

| 项 | 值 |
|---|---|
| 当前候选包（overlay） | `sr-overlay-proto-debug-20261220-cardwall201-diag-candidate.apk` |
| 大小 / sha256 / MD5 | **115,138 B** / `7bd8aa91d13f86b69ae7b6f1c693eabe2b48943bdde5c15267f71c36fb1d14b0` / `98894a01efec70027f6de83894326a51`（已下载复核一致） |
| 链接 / 到期 | https://transfr.one/6b30db24-38/sr-overlay-proto-debug-20261220-cardwall201-diag-candidate.apk?raw=1<br>到期 **2026-12-27 17:32:20（北京时间；UTC 2026-12-27T09:32:20Z）**；长期 GitHub 链接待补 |
| 备注 | **候选包、未实车**；新增 `Extendreev` provider/service/bind 探测与 11 条 `ohos.permission.vehicle.*` 试用；第一轮仍只写 A/B + A3 抓取 |

### 第一轮范围（仍只写 A/B 两项 + 附带 logcat 对照；A 含新增 A3 抓取）

| 编号 | 项 | 内容 / 命令 | 期望 / 判读 | 实测 | 证据 |
|---|---|---|---|---|---|
| A | 接口探测（含新增 A3 抓取） | 跑 `oncar-interface-probe.sh` / app 内 `InterfaceProbe`；输出「服务 → 方法 → 权限 → 实测矩阵」；**A3 抓取**见下 | 矩阵覆盖服务/方法/权限/实测结果；重点验证 `ExtendreevProvider` 与其余可用服务；无服务/无权限如实记，不猜 | 待测 | 待附（脚本/接口探测原始输出 + 矩阵 + A3 证据） |
| B | attach 日志 | 冷启动/重启后抓 attach 日志；确认命中 `overlay_attach_ok display=1 shell_display=1` 或 `shell_activity_wrong_display actual=0`；失败附 `overlay_attach_fail` + 完整栈 | 记录实际命中哪条；失败必须附 `overlay_attach_fail`/栈；人工 `am display move-stack` 仅兜底，不替代自动 attach | 待测 | 待附（attach 日志 / logcat + 栈） |
| L | 附带 logcat 对照（adb vs app） | 同一时间抓 `adb -s R3258H241597 logcat -b all -d` 与 app 调试页（44 行）；逐行标 `adb可见/app可见`、`仅adb可见`、`两边都没有` | 判因：仅 adb 可见 = tag/READ_LOGS/SELinux；两边都没有 = 信号没打印；app 可见但值旧 = reader/缓存问题 | 待测 | 待附（`adb logcat -b all -d` 原始文件 + app 调试页截图 + 键清单） |

### 后续视觉候选（不装入第一轮；等 A/B 通过后再装）

| 项 | 值 |
|---|---|
| 文件 | `sr-overlay-proto-debug-20261220-seam965-visual-candidate.apk` |
| 大小 / sha256 | **115,138 B** / `0acd4d3aa5fcfbad4338a40ae44fcda8a6409c8b68592b0000cc40c9a3d11a2a`（已下载复核一致） |
| 链接 / 到期 | https://transfr.one/6b30f434-64/sr-overlay-proto-debug-20261220-seam965-visual-candidate.apk?raw=1<br>到期 **2026-12-27 19:19 北京时间** |
| 范围 / 关系 | **只做接缝最小回归**；**不替换 `cardwall201-diag` A/B 包**；第一轮仍装 `cardwall201-diag`（A/B）**不混装**；**接缝包等 A/B 通过后再装** |

**A3 抓取（新增，归入 A 接口探测；第一轮必跑）**

- `extendreev pkg|resolve_svc|bind|query`：逐项记录原始输出、绑定/解析结果；实际入口以候选包/app 调试页为准，不猜命令。
- `ohos_perm`：逐条记录 11 条 `ohos.permission.vehicle.*` 试用权限的授权/拒绝/实测结果。
- `/hw_product/app/IviAvaExtendreevCar/` 目录：完整清单（存在/不存在/权限拒绝原样记录）。
- `intelligencehap` / `caragent` / `selfadb` 包信息：`pm path`、`dumpsys package`、组件/权限。
- 证据：原始命令输出、截图、文件清单；不猜、不补写。

```bash
$ADB shell ls -la /hw_product/app/IviAvaExtendreevCar/
$ADB shell pm list packages | grep -Ei 'intelligencehap|caragent|selfadb'
$ADB shell dumpsys package <intelligencehap/caragent/selfadb 对应包名>
# extendreev pkg|resolve_svc|bind|query 与 ohos_perm：按实际入口执行并留完整输出
```

**结论（写进卡）**：`com.avatar06.cardwall` 是**普通 app、三路 logcat、无隐藏车控接口**；HMI 3D 也是**三路 logcat**；**唯一额外真实通道**是增程器 `content://com.avatr.extendreev.ExtendreevProvider`。第一轮不再把 cardwall / HMI 3D 当隐藏接口猜。

**不跑**：元素 66、10 分钟长稳、主屏/联动。

## 上一候选实车判读（realsignal，背景保留）

| 项 | 判读 | 实测事实 | 下一步 / 证据要求 |
|---|---|---|---|
| **H1 自动 attach** | **FAIL（不签收）** | 连续 **10 次 `InvalidDisplayException`**；只能手动 `move-stack` 才上屏 | **不能算通过**；测试卡必须抓完整异常栈 + `overlay_attach_try` / `overlay_attach_fail` 日志；**修好前不签收**；人工 `move-stack` 仅兜底 |
| **H2 真实信号** | **部分 FAIL** | 仅 **5 类实时**：挡位、车速、风量、氛围、续航；**READY、驾驶模式、四门、充电、近光、转向、空调温度**为缓存/未接；`gear=D` 读到但屏上 `DRIVE` 是驾驶模式未接的英文占位 | 调试页逐项标 `LIVE/BUFFER/SIM/MISS`；刹车不测，只测 READY + 车速；先跑车机真实接口探测（见下节） |
| **auto 日夜** | **FAIL** | 代码写死 **day**，不跟实车 | 改为跟随真实原车日夜信号；修复后复验 |
| **视觉：日间时钟右后** | **差异/FAIL** | 右后暗降约 **23DN** | 记录样区/截图；修复后复验 |
| **视觉：日间 SR 接缝** | **差异/FAIL** | x=803 硬接缝约 **24.4DN**；应在 `DRIVE` 左侧约 **x=965** 做渐变 | 记录 x=803 / x=965 剖面；修复后复验 |
| **视觉：夜间 SR 接缝** | **差异/FAIL** | x=803 白→黑硬跳约 **224DN** | 夜间接缝渐变修复后复验 |

以上为上一候选 realsignal 的实车背景；**当前第一轮范围只写两项（A 接口探测 / B attach 日志）+ 附带 logcat 对照**，见上。

## 0. 候选包记录（当前 authattach-diag + 历史参考）

| 项 | 值 |
|---|---|
| 当前候选包（overlay，未实车） | `sr-overlay-proto-debug-20261220-cardwall201-diag-candidate.apk` |
| 大小 / sha256 / MD5 | **115,138 B** / `7bd8aa91d13f86b69ae7b6f1c693eabe2b48943bdde5c15267f71c36fb1d14b0` / `98894a01efec70027f6de83894326a51` |
| 链接 / 到期 | https://transfr.one/6b30db24-38/sr-overlay-proto-debug-20261220-cardwall201-diag-candidate.apk?raw=1<br>到期 **2026-12-27 17:32:20（北京时间；UTC 2026-12-27T09:32:20Z）**；长期 GitHub 链接待补 |
| 备注 | **候选包、未实车**；新增 `Extendreev` provider/service/bind 探测与 11 条 `ohos.permission.vehicle.*` 试用；第一轮仍只写 A/B + A3 抓取；不跑元素 66、不跑长稳；ADB 恢复用 USB `adb tcpip 5555` |
| 后续视觉候选（不装入第一轮，等 A/B 通过后再装） | `sr-overlay-proto-debug-20261220-seam965-visual-candidate.apk`，115,138 B，sha256 `0acd4d3aa5fcfbad4338a40ae44fcda8a6409c8b68592b0000cc40c9a3d11a2a`；链接 https://transfr.one/6b30f434-64/sr-overlay-proto-debug-20261220-seam965-visual-candidate.apk?raw=1 （到期 2026-12-27 19:19 北京）；只做接缝最小回归，不替换此包、不混装 |
| 上一候选（authattach-diag，仅留档） | `sr-overlay-proto-debug-20261220-authattach-diag-candidate.apk`，111,042 B，sha256 `02bfa2a73090e3a8d0d8eb1c4ff3e7b3cc2acaad6d01d449119c948b975d1bda`，md5 `43e41452342d992636237f8906db6c0c`；链接 https://transfr.one/6b30d96a-16/sr-overlay-proto-debug-20261220-authattach-diag-candidate.apk?raw=1 （到期 2026-12-27 17:24:58 北京时间） |
| 上一候选（realsignal，已实车判读 FAIL/部分 FAIL，不签收） | `sr-overlay-proto-debug-20261220-realsignal-candidate.apk`，90,562 B，sha256 `b5b8d627cd6f4536f3770c23ea855a3805c7845ec8233f4d3e64a6270608d288`；链接 https://transfr.one/6b30ca7c-bf/sr-overlay-proto-debug-20261220-realsignal-candidate.apk?raw=1 （到期 2026-12-27 16:21:16 北京时间） |
| 上一候选（manualdebug，保留作参考） | `sr-overlay-proto-debug-20261220-manualdebug-candidate.apk`，78,274 B，sha256 `02d5420b15b2607484b3c6786f72acefd5a15ac132ef2cde2f93a9640b6d92f0`；链接 https://transfr.one/6b30be28-d2/sr-overlay-proto-debug-20261220-manualdebug-candidate.apk?raw=1 （到期 2026-12-27 15:28:40 北京时间） |
| 保留参考：R4 视觉回归基线 | `sr-overlay-proto-debug-20261220-r4fix-candidate.apk`，65,986 B，sha256 `7993733386ae6daa3c77ec58162b2bd20fe99001b907203ba94d51799d7dbf71`（R4 视觉回归保留作参考） |
| 历史基线（仅留档） | R3FIX `e074f9a8…`（8 PASS / 2 FAIL）；`pr30-candidate` 65b40751…（R3：57 PASS / 6 差异 / 2 FAIL / 1 未验） |
| 包名 / 目标 | `com.avatar06.overlay` / `display 1` 4032×284 |

**口径（与 PR #30 / 探测包对照表一致）**：可见 SR `220–803` 零 ink；`803–1042` 黑边允许模式标；模式标 `MODE_CX=1042` / y172 / EN 204；E03 y71 微标不做；常驻 D/READY/舒适删除（上电 2s READY 保留）；环心 781,72 / 右缘 802；日底 `#E8EAEE` / 夜底 `#0A0C10`；solid 为整屏不透明底 + 完整正式 UI；视觉 66 条不重跑，以探测包内对照表为准。

## 1. 安装 / 启动 / 权限 / 调试页（只装 overlay 候选包）

> 主屏、联动本轮不装不测；若车上已有主屏包保持不动。车机 `adb install` 被 `installpolicy=4` 拦，统一 HDB 直装。**本轮 H1 要验自动 attach：冷启动/重启后不要手动 `am start` / 不跑 `start-oncar.sh`**；`am start --display 1 -S` 返回成功是假成功（`DisplayControlPolicy result=102`）；人工 `am display move-stack` 仅作失败兜底，不替代自动 attach。

```bash
ADB="adb -s R3258H241597"
$ADB shell am get-current-user     # 期望 12
$ADB shell ls -l /data/local/tmp/directinstallhdb.dex
# 安装前本地校验：体积 115,138 B；sha256 7bd8aa91d13f86b69ae7b6f1c693eabe2b48943bdde5c15267f71c36fb1d14b0；MD5 98894a01efec70027f6de83894326a51
sha256sum sr-overlay-proto-debug-20261220-cardwall201-diag-candidate.apk
md5sum sr-overlay-proto-debug-20261220-cardwall201-diag-candidate.apk
$ADB push sr-overlay-proto-debug-20261220-cardwall201-diag-candidate.apk /data/local/tmp/sr-overlay-proto-debug-20261220-cardwall201-diag-candidate.apk
$ADB shell "CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 /data/local/tmp/sr-overlay-proto-debug-20261220-cardwall201-diag-candidate.apk 12"
$ADB shell dumpsys package com.avatar06.overlay | grep -E "versionCode|versionName|lastUpdateTime"
P=$($ADB shell pm path --user 12 com.avatar06.overlay | sed 's/^package://; s/\r$//')
$ADB shell sha256sum "$P"    # 安装后核对车机 base.apk：必须等于 7bd8aa91d13f86b69ae7b6f1c693eabe2b48943bdde5c15267f71c36fb1d14b0
$ADB shell appops set --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW allow
$ADB shell pm grant --user 12 com.avatar06.overlay android.permission.READ_LOGS
$ADB shell appops get --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW
# 调试页开 / 关（必须显式 -n 组件）
$ADB shell am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.CONTROL --ez debug true
$ADB shell am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.CONTROL --ez debug false
```

**操作护栏**
- 广播必须带 `-n com.avatar06.overlay/.ControlReceiver`；不带 `-n` 会返回 `result=0` 但实际不生效；每次注入/控制后读日志确认。
- **ADB 恢复**：网络 adb 断开后用 USB 连接执行 `adb -s R3258H241597 tcpip 5555` 恢复。
- **真实优先**：默认 SIM 关闭；有真实车端信号时不得被 SIM 覆盖；调试页仅用于查看/必要时注入并显示 SIM 角标；测完 `debug false` 并清 SIM。
- **只测 READY + 车速，刹车不测**；只有实时 READY 上升沿触发一次 2s 上电序列；`clear` 不等于干净 idle，真实信号回填且 `ready=false→true` 可能触发 boot；`clear` 后等 ≥2.6s 再拍稳态。
- 日志：`$ADB logcat -v time -s SrOverlayProto:I OverlayInput:I OverlayService:I DisplayControlPolicy:* ControlReceiver:I > realsignal-logcat.log`；HDB 覆盖装后 `SYSTEM_ALERT_WINDOW/READ_LOGS` 会重置。

## 2. 两项硬验收（视觉 66 不重跑）

### 2.1 H1 自动 attach（本轮 FAIL，修好前不签收）

> **本轮实车结果：FAIL。** 连续 **10 次 `InvalidDisplayException`**，手动 `move-stack` 才上屏；不能算通过，修好前不签收。必须抓：完整异常栈 + `overlay_attach_try` / `overlay_attach_fail` 日志（时间、PID、displayId、调用栈）；抓取命令见「车机真实接口探测」节。

| 编号 | 验收场景 | 操作 / 判定 | 期望 | 实测 | 证据 |
|---|---|---|---|---|---|
| H1-1 | 冷启动自动 attach | 整机熄火/断电后冷启动；**不执行 `am start`、不跑 `start-oncar.sh`**，等待车机起完 | 叠层自动出现在 `display 1`：`APPLICATION_OVERLAY`、4032×284；无人工启动步骤 | **FAIL**（连续 10 次 `InvalidDisplayException`；手动 `move-stack` 才上屏） | 待附（完整异常栈 + `overlay_attach_try` / `overlay_attach_fail` 日志） |
| H1-2 | 重启自动 attach | `$ADB reboot` 或中控重启；重启后**不手动 `am start`**，等待系统起完 | 同上：自动上 `display 1` 4032×284（修复后复验） | **FAIL**（同 H1-1；修复前不签收） | 待附（window dump + 栈/日志） |
| H1-3 | 失败取证与兜底 | 若 H1-1/H1-2 未自动 attach：**先抓栈和日志** `$ADB logcat -b all -d > attach-full.log`，再 `grep -E 'InvalidDisplayException\|overlay_attach_try\|overlay_attach_fail\|DisplayControlPolicy'`；记录 `dumpsys activity/window`；再决定人工兜底 | 自动 attach 失败即记 **H1 FAIL**；必须抓完整 `InvalidDisplayException` 栈 + `overlay_attach_try` / `overlay_attach_fail` 日志；人工 `am display move-stack` **只能作兜底**，不得写成自动 attach 通过；**修好前不签收** | 已触发 FAIL | 待附（完整栈 + `attach-full.log` / `attach-grep.log` + 兜底记录） |

### 2.2 H2 真实信号读取（本轮部分 FAIL）

**本轮实车判读（部分 FAIL）**

| 类别 | 本轮实车结果 |
|---|---|
| 真实实时（5 类） | **挡位、车速、风量、氛围、续航** |
| 缓存 / 未接 | **READY、驾驶模式、四门、充电、近光、转向、空调温度**（调试页按实际标 `BUFFER` / `MISS`） |
| 占位问题 | `gear=D` 已读到，但屏上 **`DRIVE` 是驾驶模式未接的英文占位**；不得把 `DRIVE` 当作真实驾驶模式通过 |

> 调试页截图，每步标 `LIVE/BUFFER/SIM/MISS`；以下 R1–R7 字段定义与证据要求保留（第一轮只做 A/B + 附带 logcat 对照，不重跑元素 66/长稳；其余为背景参考）。

> 必须使用真实车端动作；每项在调试页截图，并在「信号源」列/证据里明确标 `LIVE` / `BUFFER` / `SIM` / `MISS`（定义见卡首）。SIM 仅作对照，不能代替真实动作记 PASS。**刹车不测；车辆动态只测 READY + 车速。**

| 编号 | 真实信号项 | 真实动作（必须） | 期望 | 信号源 LIVE/BUFFER/SIM/MISS | 实测 | 证据（调试页截图） |
|---|---|---|---|---|---|---|
| R1 | 语音唤醒 | 实车唤醒词/语音唤醒动作；调试页看是否捕捉到原始事件；按 §2.3 留原始命令/log | 仅原始探测，记录事件/原始值/来源；**候选包尚未找到真实入口**，按实际记录；E25 待定；未确认不判 PASS | 待标 | 待测 | 调试页截图 + **`voice-full.txt` + `voice-grep.txt`** / 待填 |
| R2 | 媒体 / 歌词（星河屏 `com.example.galaxylyrics`） | 确认包/拉 APK（按 §2.3），实际播放/切歌/滚动歌词 | 歌名/歌手/主句/下一句歌词真实更新，来源为星河屏（MediaSession）；SIM 不能代替真实播放 | 待标 | 待测 | 调试页截图 + 媒体截图 + **galaxy APK/dumpsys + `galaxy-full.txt`/`galaxy-grep.txt`** / 待填 |
| R3 | 天气 | 实车真实天气动作/刷新车端天气 | 天况/温度/区间真实更新，缺数 `--`；不得用 SIM 冒充真实源 | 待标 | 待测 | 调试页截图 + 屏幕截图 / 待填 |
| R4 | 能耗曲线 | 实车行驶/真实能耗数据积累后查看曲线/里程/续航 | 真实序列可见或按规则隐藏；不得显示假占位曲线；无真实序列标 MISS/未验 | 待标 | 待测 | 调试页截图 + 截图 / 待填 |
| R5 | 日夜 | 实车真实动作切日/夜（灯光/自动大灯/环境等，不以 shell/SIM 单独代替） | **本轮 FAIL：代码写死 day，不跟实车**；修复后 auto 跟随真实原车日夜，无原车信号默认 day；记录来源与切换结果 | 待标 | **FAIL（写死 day）** | 调试页截图 + 日夜截图 / 待附 |
| R6 | 导航（**必须开导航**） | 实车设目的地并**实际开启导航**（必须导航中，不能 idle/SIM 代替） | 指令/微地图/剩余/ETA 真实更新；发丝线智绘地图处连续；来源标 LIVE/BUFFER/SIM/MISS | 待标 | 待测 | 调试页截图 + 导航截图 / 待填 |
| R7 | READY + 车速（刹车不测） | 实车上电 READY 与安全条件下真实车速变化 | READY 与车速真实更新；**刹车不测**；调试页逐项标来源 | 待标 | 待测 | 调试页截图 + 车速截图/log / 待填 |

### 2.3 两条取证项（测试 AI 必交；附原始文件/日志）

| 编号 | 取证项 | 执行要求（测试 AI） | 期望 / 交付物 | 实测 | 证据 |
|---|---|---|---|---|---|
| V1 | 语音唤醒原始取证 | 真实唤醒动作时记录**唤醒时的原始 log 行**与执行命令（时间、命令、整段 logcat、过滤结果）；不要只写结论；按候选包现状（语音唤醒仍未找到真实入口）如实留证。 | 附 **`voice-full.txt`**（完整原始 logcat/记录）+ **`voice-grep.txt`**（唤醒相关过滤结果，附所用 grep 命令）；无命中也要留命令与原始输出，并说明「未找到真实入口/未捕捉」。 | 待测 | 待附（`voice-full.txt` / `voice-grep.txt`） |
| G1 | 星河屏（`com.example.galaxylyrics`）取证 | 测试 AI 从车机或 U 盘拉取 `com.example.galaxylyrics` APK（记录来源路径、大小、sha256）；并抓取 `dumpsys package` / `services` / `providers` / `broadcasts` / `notification` / `media_session`（含 galaxylyrics 相关条目）与完整/过滤日志；**拉不到 APK 必须明确写「APK 不可得」**，不得省略或编造。 | 附 APK（或明确 **「APK 不可得」**）+ 上述 dumpsys 输出 + **`galaxy-full.txt`** + **`galaxy-grep.txt`** 日志；能对应包名/服务/provider/broadcast/notification/media_session。 | 待测 | 待附（APK 或「APK 不可得」+ dumpsys + `galaxy-full.txt` / `galaxy-grep.txt`） |

**取证命名与命令约定（可调整实现，文件名不变）**
- 语音：`adb -s R3258H241597 logcat -v time > voice-full.txt`；唤醒窗口另存 `voice-grep.txt`（含实际执行命令与 grep 关键词/时间窗）。
- 星河屏：优先 `adb shell pm path com.example.galaxylyrics` 找到 APK 后 `adb pull`（或从车机/U 盘复制）并记录 sha256；抓 `dumpsys package`、`dumpsys activity services`、`dumpsys activity providers`、`dumpsys activity broadcasts`、`dumpsys notification`、`dumpsys media_session` 中 galaxylyrics/媒体会话相关输出；全量/过滤 logcat 存 `galaxy-full.txt` / `galaxy-grep.txt`；APK 拉不到时在证据栏明确写 **「APK 不可得」** 并保留尝试记录。

> H2 判定：至少逐项核对 R1–R7 的真实动作、来源标签与调试页截图；语音唤醒只做原始探测、未实车确认前不判 PASS；任一必需真实项无证据记 `未验/MISS`，不得用 SIM 或历史结果替代。

### 2.4 探针 vs 调试页对照（第一轮附带项，与上方 L 同项）

| 编号 | 项 | 执行要求 | 期望 / 判因规则 | 实测 | 证据 |
|---|---|---|---|---|---|
| P1 | 探针键清单 vs 调试页 44 行逐行对齐 | 测试 AI 把**之前探到的键清单**拉出来（保留原始清单）；与当前 app 调试页 **44 行**逐行对齐（键名/位置/值/有无一一对应，缺失也标出）。 | 输出逐行对齐结果；44 行与键清单无漏行、无错配；同一时间窗取证。 | 待测 | 待附（键清单 + app 调试页 44 行完整截图 + 对齐稿） |
| P2 | 同时抓全量 logcat 并逐行分类 | **同一时间**执行 `adb -s R3258H241597 logcat -b all -d > adb-logcat-full.txt`；对照键清单/调试页，每行标：`adb可见/app可见`、`仅adb可见`、`两边都没有`。 | 每行完成三分类标注；**判因**：仅 adb 可见 = tag / READ_LOGS / SELinux（写具体原因与证据）；两边都没有 = 信号没打印；app 可见但值旧 = reader / 缓存问题。 | 待测 | 待附（`adb logcat -b all -d` 原始文件 + 分类标注结果 + app 调试页截图 + 键清单） |

**必交文件**：`adb logcat -b all -d` 原始文件、app 调试页截图（完整 44 行）、之前探到的键清单（及逐行对齐/分类结果）。

### 2.5 拉取并拆 `com.avatar06.cardwall` 卡片墙 app（背景参考；第一轮不跑——结论：三路 logcat，非隐藏真接口）

> **已确认结论：cardwall 是普通 app、三路 logcat、无隐藏车控接口；第一轮不跑。** 保留取证方法作背景；唯一额外真实通道为增程器 `content://com.avatr.extendreev.ExtendreevProvider`。

```bash
# 先定位并拉取 APK（含 splits 也要记录/拉取）
$ADB shell pm path com.avatar06.cardwall | tee "$OUT/cardwall-pm-path.txt"
$ADB pull "$( $ADB shell pm path com.avatar06.cardwall | head -1 | sed 's/^package://' | tr -d '\r' )" "$OUT/cardwall-base.apk"
# 包信息、组件、权限、系统签名/预置状态
$ADB shell dumpsys package com.avatar06.cardwall > "$OUT/cardwall-dumpsys-package.txt"
$ADB shell dumpsys package com.avatar06.cardwall | grep -E 'services|providers|receivers|permissions|signatures|flags|grantedPermissions|userId' > "$OUT/cardwall-components.txt" 2>&1 || true
$ADB shell dumpsys activity services > "$OUT/cardwall-activity-services.txt"
# manifest：解包后取 AndroidManifest.xml（或 aapt/apkanalyzer 打印），原样留证
```

| 编号 | 取证项 | 要求 / 判读 | 实测 | 证据 |
|---|---|---|---|---|
| C1 | 拉取 `com.avatar06.cardwall` | `pm path` + `adb pull`；记录所有 APK 路径与拉取结果（失败/多 split 原样写） | 待测 | 待附（`cardwall-pm-path.txt`、APK 文件 sha256） |
| C2 | 拆包与组件清单 | 附 **manifest**、`dumpsys package`、`services/providers/receivers/permissions`、`dumpsys activity services`；标注是否系统签名/预置（`SYSTEM`/`PRIVILEGED`/`updatedSystemApp` 等 flags + 签名证书） | 待测 | 待附（manifest + 各 dumpsys 输出） |
| C3 | 系统签名/预置与可复用接口 | 若是系统签名/预置 app：记录它实际使用的**权限、binder 调用、广播**；与调试页 **44 行**逐行对齐，输出「可复用 / 不可复用 / 待确认」；不猜、不反编译脑补 | 待测 | 待附（权限/binder/广播证据 + 44 行对齐表） |

### 2.6 拉取 HMI 3D 车模项目 / 包（背景参考；第一轮不跑——结论：三路 logcat，非隐藏真接口）

> **已确认结论：HMI 3D 车模也是三路 logcat，不是隐藏真接口；第一轮不跑。** 若仅在 PC `E:\车机工程\carwork\caroverview`，按下方 M3 列缺失文件，不猜；唯一额外真实通道为增程器 `content://com.avatr.extendreev.ExtendreevProvider`。

```bash
# 1) 先找 3D 车模候选包（可能是 com.avatar06.overview，也可能有旧 caroverview 包）
$ADB shell pm list packages | grep -Ei 'avatar06|overview|caroverview|3d' | tee "$OUT/pm-packages-3d-candidates.txt"
# 2) 对每个候选包 pm path + adb pull（全部记录；旧包也要查）
$ADB shell pm path <候选包> | tee -a "$OUT/pm-path-3d.txt"
$ADB pull "<pm path 返回的 APK 路径>" "$OUT/<候选包>.apk"
# 3) 取证组件/权限等
$ADB shell dumpsys package <候选包> > "$OUT/dumpsys-package-3d-<候选包>.txt"
$ADB shell dumpsys activity services > "$OUT/dumpsys-services-3d.txt"
```

| 编号 | 取证项 | 要求 / 判读 | 实测 | 证据 |
|---|---|---|---|---|
| M1 | 找包并拉取 | `pm list packages` 找 3D 车模包（`com.avatar06.overview` 与旧 `caroverview` 包都要查）；`pm path` + `adb pull`；记录候选包列表与实际拉取结果（多 split/失败原样写） | 待测 | 待附（`pm-packages-3d-candidates.txt`、`pm-path-3d.txt`、APK sha256） |
| M2 | 包结构取证 | 附 **manifest、services、AIDL、providers、receivers、permissions**；记录系统签名/预置状态；与 `cardwall`、调试页 **44 行**一起逐项对齐，标出可复用接口与差异 | 待测 | 待附（manifest、AIDL/binder 声明、组件/权限 dumpsys） |
| M3 | 仅 PC 有工程时 | 若项目只在用户 PC `E:\车机工程\carwork\caroverview`：**不猜**，列出需要用户提供的文件：**`VehState`、`SignalEngine`、`CarModelActivity`、AIDL、manifest**；写清缺失清单，不自行补写/推断 | 待测 | 待附（缺失文件清单 + 用户提供记录） |

## 车机真实接口探测（背景资料；第一轮跑 A：oncar-interface-probe.sh / InterfaceProbe）

> **第一轮只跑 A/B 两项 + 附带 logcat 对照**（见卡首）；A 即输出下方「服务→方法→权限→实测结果」矩阵；B 抓 attach 日志/栈；**不跑元素 66、不跑 10 分钟长稳**；主屏/联动不测。车机 `R3258H241597`，user 12；全部输出落盘到 `probe-<时间戳>/`。**已确认：cardwall 是普通 app、三路 logcat、无隐藏车控接口；HMI 3D 也是三路 logcat；唯一额外真实通道是增程器 `content://com.avatr.extendreev.ExtendreevProvider`。**

### 采集命令（全量留证）

```bash
ADB="adb -s R3258H241597"
OUT="probe-$(date +%Y%m%d-%H%M%S)"; mkdir -p "$OUT"
$ADB shell service list > "$OUT/service-list.txt"
$ADB shell pm list packages > "$OUT/pm-list-packages.txt"
$ADB shell dumpsys package > "$OUT/dumpsys-package.txt"
$ADB shell dumpsys activity services > "$OUT/dumpsys-services.txt"
$ADB shell dumpsys activity providers > "$OUT/dumpsys-providers.txt"
$ADB shell cmd -l > "$OUT/cmd-l.txt"
$ADB shell dumpsys car_service > "$OUT/dumpsys-car_service.txt" 2>&1 || true
$ADB shell dumpsys vehicle > "$OUT/dumpsys-vehicle.txt" 2>&1 || true
$ADB shell getprop > "$OUT/getprop.txt"
$ADB shell dumpsys media_session > "$OUT/dumpsys-media_session.txt"
$ADB shell dumpsys notification > "$OUT/dumpsys-notification.txt"
# H1 失败栈与 attach 日志（必抓）
$ADB logcat -b all -d > "$OUT/attach-full.log"
$ADB logcat -b all -d | grep -E 'InvalidDisplayException|overlay_attach_try|overlay_attach_fail|DisplayControlPolicy' > "$OUT/attach-grep.log" 2>&1 || true
```

- `dumpsys car_service/vehicle` 若无输出、无服务或权限被拒，**原样记录报错**，不省略、不写通过。
- 同时保留 `cmd -l`、`service list` 原始文件；Galaxy 星河屏相关可加抓 `dumpsys package/services/providers/broadcasts/notification/media_session`（此前取证要求仍有效）。

### 输出矩阵：服务 → 方法 → 权限 → 实测结果

| 服务 | 方法 / 调用 | 权限（所需 / 实际） | 实测结果（LIVE/BUFFER/SIM/MISS/异常） | 证据文件 / 行 |
|---|---|---|---|---|
| `car_service` / `vehicle` | `dumpsys car_service`、`dumpsys vehicle`、`service list` / `cmd -l` 对应项 | 待填（shell / 系统 / OEM 权限实查） | 待填（READY、驾驶模式、四门、充电、近光、转向、空调温度等是否可用） | 待填（`dumpsys-car_service.txt` / `dumpsys-vehicle.txt` 行号） |
| `media_session` | `dumpsys media_session`、MediaSession/MediaController | 待填 | 待填（星河屏 `com.example.galaxylyrics` 真实媒体/歌词） | 待填（`dumpsys-media_session.txt`） |
| `notification` | `dumpsys notification` | 待填 | 待填（媒体/通知相关） | 待填（`dumpsys-notification.txt`） |
| `activity`（services / providers） | `dumpsys activity services`、`dumpsys activity providers` | 待填 | 待填（provider / service 可见性） | 待填（`dumpsys-services.txt` / `dumpsys-providers.txt`） |
| `package` | `pm list packages`、`dumpsys package` | 待填 | 待填（`com.example.galaxylyrics`、`com.avatar06.overlay`） | 待填（`pm-list-packages.txt` / `dumpsys-package.txt`） |
| `com.avatar06.cardwall`（系统/预置卡片墙） | `pm path` + `adb pull`、解包 manifest；`dumpsys package` services/providers/receivers/permissions；`dumpsys activity services` | 待填（系统签名/预置权限、binder、广播实查） | 待填（权限/binder/广播；与调试页 44 行对齐可复用接口） | 待填（`cardwall-pm-path.txt`、APK、manifest、`cardwall-dumpsys-package.txt`、`cardwall-components.txt`、`cardwall-activity-services.txt`） |
| `com.avatar06.overview` / 旧 `caroverview` 等 3D 车模包 | `pm list packages` 找候选；`pm path` + `adb pull`；解包 manifest；`dumpsys package`；`dumpsys activity services` | 待填（系统签名/预置、组件权限实查） | 待填（manifest/services/AIDL/providers/receivers/permissions；与 cardwall、调试页 44 行对齐） | 待填（`pm-packages-3d-candidates.txt`、`pm-path-3d.txt`、APK、manifest、组件/权限 dumpsys） |
| `display` / `window` | `service list`、`dumpsys window`、`dumpsys display` | 待填 | 待填（H1 自动 attach 失败；display 1 / move-stack） | 待填（`attach-full.log` / `attach-grep.log` / `dumpsys window`） |
| 其他在 `service list` 发现的服务 | `cmd -l` / `dumpsys` / binder 调用 | 待填 | 待填（按发现逐项补；不猜） | 待填 |
| 系统属性（补充） | `getprop` | 待填 | 待填（版本/车型/display/属性） | 待填（`getprop.txt`） |

### 判读要求
- **已确认结论**：`com.avatar06.cardwall` 是普通 app、三路 logcat、无隐藏车控接口；HMI 3D 也是三路 logcat；唯一额外真实通道是增程器 `content://com.avatr.extendreev.ExtendreevProvider`。
- 每个服务填实际「服务→方法→权限→实测结果」；权限以 `dumpsys package` / 实际执行报错为准，不猜测。
- 重点回答：README/驾驶模式/四门/充电/近光/转向/空调温度、天气、能耗、日夜、MediaSession/歌词、语音唤醒是否有真实服务/接口可用；H1 为何连续 `10 次 InvalidDisplayException`，`overlay_attach_try` / `overlay_attach_fail` 栈指向何处。
- 结果按 `LIVE/BUFFER/SIM/MISS/异常` 记录并附证据文件/行；接口不存在或无权限也如实写，不写通过。

## 3. 手动联调步骤保留（背景参考；第一轮不跑）

### 3.1 联调包行为前置核对

| 编号 | 项 | 期望 | 信号源 | 实测 | 证据 |
|---|---|---|---|---|---|
| D1 | 调试页开关 | 执行 `am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.CONTROL --ez debug true` 后调试页出现；`... --ez debug false` 后关闭；必须显式 `-n` 组件；留命令回执/截图/log。 | 待标 | 待测 | 待填 |
| D2 | SIM 默认关 + 角标 | 冷启动默认 **SIM 关闭**、无 SIM 角标；调试页开启 SIM 后角标出现，关闭/清空后消失；角标位置与截图留证。 | 待标 | 待测 | 待填 |
| D3 | 真实优先 | 真实车端信号存在时与 SIM 冲突以**真实优先**；实车变化实时覆盖 SIM，不得被 SIM 锁死；日志/调试页确认来源（并标 LIVE/BUFFER/SIM/MISS）。 | 待标 | 待测 | 待填 |
| D4 | 刹车不测 / 只测 READY + 车速 / READY 规则 | **刹车不测**；车辆动态只核对 READY + 车速真实信号；只有实时 READY 上升沿触发一次 2s 上电序列；READY 保持、重复、`clear`、SIM 注入不得误触发。 | 待标 | 待测 | 待填 |

### 3.2 实车手动步骤（冷启动 → 语音唤醒）

| 步骤 | 阶段 | 操作 / 输入 | 期望 | 信号源 LIVE/BUFFER/SIM/MISS | 实测 | 证据（调试页截图） |
|---|---|---|---|---|---|---|
| S1 | 冷启动 | 车机熄火/断电后冷启动（不手动 `am start` / 不跑启动脚本，先测自动 attach）；记录 key-on 到叠层可见；不踩刹车。 | 叠层**自动**上 `display 1`（4032×284、APPLICATION_OVERLAY，无需人工启动）；真实信号优先、SIM 默认关无角标；READY 前不提前/重复触发 2s 上电序列；准备测试 READY + 车速。 | 待标 | 待测 | 待填 |
| S2 | 上电 / READY | 整车上电使 READY 由 false→true；等待 ≥2.6s 到稳定 idle；再重复 READY=true / 发 `clear` 检查不误触发；实车安全条件下核对车速变化。 | 仅实时 READY 上升沿触发**一次** 2s 上电序列（AVATR 06 / READY / 夜路有光，无底层叠字）；完成后进入真实 idle；READY 与**车速**真实值/来源在调试页标 LIVE/BUFFER/SIM/MISS；刹车不测。 | 待标 | 待测 | 待填 |
| S3 | 挂挡 | 实车在安全静止条件下切 P→D→N→R→P，逐一截图并记录 logcat；不依赖 SIM。 | 真实挡位实时更新：R 档显示大字 R + 缓行提示，不压时钟、底层信息层收净；P/D/N 按最新口径显示（常驻 D / READY / 舒适已删除）；无旧挡位残留；SIM 默认关。 | 待标 | 待测 | 待填 |
| S4 | 驾驶模式 | 实车切换驾驶模式（舒适/智能/运动等当前可用模式），观察模式标与附近光效。 | 模式标右对齐 1042、中 36 / 英 16（基线 172/204）；y71 微标不出现（E03 不做）；F19 3.6s/.74±.26 呼吸与 F20 120ms/280ms 色晕符合口径；真实模式优先、无硬切/叠字。 | 待标 | 待测 | 待填 |
| S5 | 灯 / 门 / 充电 | 实车开关近光/自动等灯光；逐个开/关 6 门（含左后门观察）；插/拔充电枪，记录每步截图与日志。 | 灯光按**单灯**真实优先（近光开/关/自动）；车门真实信号对应，**左后门未接**无反应记未验/未接；充电 `chg` 全层收净仅留底色光场，真实插拔状态更新；SIM 默认关。 | 待标 | 待测 | 待填 |
| S6 | 导航 / 空调 / 氛围 / 里程 / 能耗 / 天气 / 媒体歌词 / 日夜 | 实车**必须实际开启导航**；调 HVAC 与氛围；读取里程/续航/能耗曲线；用真实天气动作刷新；用星河屏播放媒体/歌词；真实动作切日夜。 | 各项真实值逐项更新，缺数显示 `--`、不残留旧值/补 0；天气、媒体/歌词、能耗曲线、日夜、导航必须**真实动作**核对，调试页逐项标 LIVE/BUFFER/SIM/MISS；原始 AQI/左后门等未接项如实记录。 | 待标 | 待测 | 待填 |
| S7 | 语音唤醒 | 实车语音唤醒/说唤醒词，可开调试页看原始探测；重复多次并留 logcat 与调试页截图。 | **仅做原始探测**（记录是否捕捉唤醒事件/原始值/来源标签）；E25 显示口径待定；未实车确认前不判 PASS、不宣称语音全链路可用。 | 待标 | 待测 | 待填 |

> 判定：手动步骤按实际现象记 `PASS/FAIL/差异/未验`；未接项（左后门、原始 AQI、红绿灯等）与语音唤醒原始探测只记录事实；天气/媒体歌词/能耗曲线/日夜/导航必须按 §2.2 真实动作核对。

## 4. 参考：R4 视觉回归（保留作参考，不重跑）

> 以下为上一轮 R4 视觉回归清单，保留作参考口径，**本轮不重跑、不作为本轮硬验收门槛；视觉 66 条亦不重跑**。

| 编号 | 项 | 期望 | 实测 | 证据 |
|---|---|---|---|---|
| F28 | F28 日间压暗最小回归 | F28 重做后，日间采样 `(2400,90)`、`(2700,110)` 对信息层外区，压暗比回到 **0.90±0.03**（不再 0.79–0.90 偏重）；底板统一单次压暗；发丝线在 nav 槽 1886–2307 仍正确断开。留样区像素值与比值。 | 待测 | 待填 |
| F21 | F21 日间样区可见性最小回归 | F21 重做后，日间背景纹理/薄雾在固定样区 `(2400,90)`/`(2700,110)` 仍可见（**≥6DN**）；暗椭圆/灰雾不呈脏块；记录样区亮度/色值、DN 差与截图。 | 待测 | 待填 |
| R4-1 | E03 y71 微标（改不做） | 按用户要求删除 y71 微标，口径改为 **不做**；实测不再出现 y71 微标（大标/其他微标不乱、不残留空位/叠字）；记录确认。 | 待测 | 待填 |
| R4-2 | 上电 2s READY 保留 / 常驻 D·READY·舒适删除 | 上电 2s 序列保留（t0.1/0.3/0.7s 见 AVATR 06 / READY / 夜路有光，无底层叠字）；**常驻 D、READY、舒适已删除**，idle/D 等稳定态不再出现这些常驻小标/标签，且无残留空白或压字。 | 待测 | 待填 |
| R4-3 | F13 发丝线智绘地图处连续 | 发丝线在**智绘地图处改为连续**，不再中断；y172 / 1px / 起止按口径，其它断槽（如 nav 槽 1886–2307）按本轮新口径记录；留局部放大证据。 | 待测 | 待填 |
| R4-4 | auto 无原车信号默认 day | `skin=auto` 且**无原车信号时默认 day**（记录 `skinMode=auto effective=day`）；有原车/系统 night 信号时跟随 night；手动 `skin=day/night` 仍可覆盖；记录日志与截图。 | 待测 | 待填 |
| R4-5 | 车道线：两条灰线已删 / 绿色箭头暂留待定 | 两条灰色非推荐车道线已删除、画面不再出现；**绿色箭头暂留待定**，本轮只记录实际仍显示/不显示，不判缺失、不现场改包；留截图与待裁备注。 | 待测 | 待填 |
| R4-6 | E25 语音助手（待定） | E25 维持**待定**；记录候选包是否出现触发口/在听/应答/波形柱及实际表现；无触发口记「未验/待定」，不阻塞本轮最小回归。 | 待测 | 待填 |

## 5. 66 条对照表（引用，不另写一份）

- 探测包同级文件：`20261220-install-card.md`（本卡）、`20261220-local-test-ai-handbook.md`（测试 AI 手册）、`element-comparison-table.md`、`element-comparison-table.csv`。
- 探测包内文件：`element-comparison-table.md`、`element-comparison-table.csv`（来源 hub PR #30 commit `3f0973e`；文件名保持不变，与本 PR 内文件逐字节一致）。
- 校验：`element-comparison-table.md` 20,886 B / sha256 `ea1e568b693247b818fb19d456574179943fd5777a65bd050b5bcd86f38cb84d`（git blob `9317f1ff046b4b806c9eaddd3aa42bc73b47537b`）；`element-comparison-table.csv` 17,356 B / sha256 `8b90ab1a6a7c31b429230ad33d3462b9003abf7996b359d790d8190321b23c54`（git blob `4085ff65c591ee1a85cfedbfdf30c370cb81193d`）。
- 66 条统计：做 47 / 不做 9 / 仅信号 7 / 待定 3；P0 1 / P1 5。
- 本卡不内嵌、不另写一份 66 条表；逐项状态 / 期望 / 实车结果 / 当前结论以该对照表为准（E01–E37 / F01–F29）；**视觉 66 条本轮不重跑**。
- **本地 AI 对照方式**：以 `element-comparison-table.md` / `.csv` 为唯一对照表，对照本卡硬验收、手动联调步骤与 R4 参考口径逐项核对状态/期望/结论；不一致先列差异再更新，不另写一份。

## 6. 回滚五步（测试结束必须执行）

1. **叠层 HIDE / 关调试页**：`ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh mode hide`（或显式组件广播 `mode=hide`）；`am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.CONTROL --ez debug false`；确认 `attached=false`。
2. **还原叠层包**：`ADB="$ADB" bash overlay-proto/scripts/restore-oncar.sh 12`（HIDE + force-stop + `appops ... default` + 撤销 `READ_LOGS`）；无脚本时手工补跑同样命令。
3. **停止残留进程**：`adb -s R3258H241597 shell am force-stop --user 12 com.avatar06.overlay`；`appops get` 回 `default`。
4. **确认清场**：`dumpsys window windows | grep -iE 'avatar06|overlay'` 远端屏无残留叠层；`ps -A | grep avatar06` 无进程；原厂 SR 正常；恢复 `cmd uimode night no`。
5. **回退基线包（如需）**：卸载本轮候选包（`adb -s R3258H241597 uninstall --user 12 com.avatar06.overlay`，被拦则车机应用管理卸载），HDB 直装回上一候选 manualdebug（78,274 B / `02d5420b…`）或 R4 基线（65,986 B / `79937333…`）或车上原版；重启复验。

## 7. 已知未验 / 风险

- **候选包 `realsignal`（90,562 B / `b5b8d627…`）已实车判读：H1 FAIL、H2 部分 FAIL、auto 日夜 FAIL、视觉 3 项未过，不签收**；H1 连续 10 次 `InvalidDisplayException`（手动 move-stack 不算通过），必须抓栈与 `overlay_attach_try/fail` 日志，修好前不签收。
- H1 自动 attach 是硬验收且**本轮 FAIL**：连续 10 次 `InvalidDisplayException`，手动 `move-stack` 才上屏；测试卡抓完整栈 + `overlay_attach_try` / `overlay_attach_fail` 日志，人工 `am display move-stack` 仅兜底；修好前不签收。
- H2 真实信号本轮**部分 FAIL**：仅挡位、车速、风量、氛围、续航 5 类实时；READY、驾驶模式、四门、充电、近光、转向、空调温度为缓存/未接；`gear=D` 读到但屏上 `DRIVE` 是驾驶模式未接的英文占位；auto 日夜写死 day。**刹车不测，只测 READY + 车速**；第一轮附带 logcat 对照（§2.4 / 上方 L：44 行 + `adb logcat -b all -d` 三类标注 + 判因），附原始 log、调试页截图、键清单。
- 本轮只做远端屏；**主屏、联动、10 分钟长稳仍不测**；视觉 66 条不重跑（以探测包对照表为准）；R4 视觉回归保留作参考。
- 仍未接/未确认：左后门、原始 AQI、红绿灯等（如实记未验/MISS）；语音唤醒需按 §2.3 留 `voice-full.txt`/`voice-grep.txt`，星河屏需留 APK（或写「APK 不可得」）+ dumpsys + `galaxy-full.txt`/`galaxy-grep.txt`；天气/媒体/日夜等若无真实源记 MISS，不以 SIM 或 shell 冒充通过。
- 实车 `am start --display 1 -S` 假成功（`DisplayControlPolicy result=102`），人工兜底必须 `am display move-stack` 并按 `mDisplayId=1 + APPLICATION_OVERLAY + 4032×284` 校验窗口；HDB 后核对 `base.apk` sha256 与 `lastUpdateTime`；覆盖装重置 appops/READ_LOGS。
- 控制广播不带 `-n` 假成功；`clear` 后被真实信号回填并可能触发 boot，稳态前等 ≥2.6s；当前候选 transfr 链接到期 **2026-12-27 17:32:20 北京时间（UTC 09:32:20Z）** 后需替换；长期 GitHub 链接待补；ADB 恢复用 USB `adb tcpip 5555`。
