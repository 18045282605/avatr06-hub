# 远端屏手动联调卡 · 2026-12-20（手动联调包 manualdebug · R4 视觉回归参考）

> **状态：未实车。** 本卡是待执行清单，不是通过结论；每步须实车核对并填「实测 / 证据」后才有效。  
> **本轮主测：远端屏手动联调包**（冷启动 → 上电/READY → 挂挡 → 驾驶模式 → 灯/门/充电 → 导航/空调/氛围/里程 → 语音唤醒）；**只远端屏**。  
> **R4 视觉回归保留作参考**（不重跑 66 条）；**主屏、联动、10 分钟长稳仍不测**；对照表仍用探测包内 `element-comparison-table.md` / `.csv`。  
> 车机：`R3258H241597`，Android 12 / API 31，活跃 user **12**；远端 `display 1` **4032×284 @ 60Hz**；判定：`PASS` / `FAIL` / `差异` / `未验` / `待定`。

## 0. 手动联调包（远端屏）

| 项 | 值 |
|---|---|
| 本轮候选包（overlay） | `sr-overlay-proto-debug-20261220-manualdebug-candidate.apk` |
| 候选包大小 | **78,274 B** |
| 候选包 sha256 | `02d5420b15b2607484b3c6786f72acefd5a15ac132ef2cde2f93a9640b6d92f0` |
| 候选包下载链接 | https://transfr.one/6b30be28-d2/sr-overlay-proto-debug-20261220-manualdebug-candidate.apk?raw=1<br>到期 **2026-12-27 15:28:40（北京时间；UTC 2026-12-27T07:28:40Z）**；长期 GitHub 链接待补 |
| 候选包备注 | **候选包、未实车**；只远端屏；**真实优先，SIM 默认关且带角标**；**不读刹车，只读上电/READY**；**只有实时 READY 上升沿触发 2s 上电序列** |
| 保留参考：R4 视觉回归基线 | `sr-overlay-proto-debug-20261220-r4fix-candidate.apk`，65,986 B，sha256 `7993733386ae6daa3c77ec58162b2bd20fe99001b907203ba94d51799d7dbf71`（R4 视觉回归保留作参考） |
| 历史基线（仅留档） | R3FIX `e074f9a8…`（8 PASS / 2 FAIL）；`pr30-candidate` 65b40751…（R3：57 PASS / 6 差异 / 2 FAIL / 1 未验） |
| 包名 / 目标 | `com.avatar06.overlay` / `display 1` 4032×284 |

**口径（与 PR #30 / 探测包对照表一致）**：可见 SR `220–803` 零 ink；`803–1042` 黑边允许模式标；模式标 `MODE_CX=1042` / y172 / EN 204；E03 y71 微标不做；常驻 D/READY/舒适删除（上电 2s READY 保留）；环心 781,72 / 右缘 802；日底 `#E8EAEE` / 夜底 `#0A0C10`；solid 为整屏不透明底 + 完整正式 UI；66 条以探测包内 `element-comparison-table.md` / `.csv` 为准。

## 1. 安装 / 启动 / 权限 / 调试页（只装 overlay 候选包）

> 主屏、联动本轮不装不测；若车上已有主屏包保持不动。车机 `adb install` 被 `installpolicy=4` 拦，统一 HDB 直装。**`am start --display 1 -S` 返回成功是假成功**（`DisplayControlPolicy` 仍拦 `result=102`），必须走 `am display move-stack` 并校验窗口 `mDisplayId=1 + APPLICATION_OVERLAY + 4032×284`。

```bash
ADB="adb -s R3258H241597"
$ADB shell am get-current-user     # 期望 12
$ADB shell ls -l /data/local/tmp/directinstallhdb.dex
# 本地先校验大小 78,274 B 与 sha256 02d5420b…6d92f0 再安装
$ADB push sr-overlay-proto-debug-20261220-manualdebug-candidate.apk /data/local/tmp/sr-overlay-proto-debug-20261220-manualdebug-candidate.apk
$ADB shell "CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 /data/local/tmp/sr-overlay-proto-debug-20261220-manualdebug-candidate.apk 12"
$ADB shell dumpsys package com.avatar06.overlay | grep -E "versionCode|versionName|lastUpdateTime"
P=$($ADB shell pm path --user 12 com.avatar06.overlay | sed 's/^package://; s/\r$//')
$ADB shell sha256sum "$P"    # 必须等于 02d5420b…6d92f0
$ADB shell appops set --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW allow
$ADB shell pm grant --user 12 com.avatar06.overlay android.permission.READ_LOGS
$ADB shell appops get --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW
ADB="$ADB" bash overlay-proto/scripts/start-oncar.sh hole 12 1
# 记录：launch_path=move_stack / sr_transient_ms≈5100 / overlay_attach_ok display=1 size=4032x284
$ADB shell dumpsys window windows | grep -A8 -E "com.avatar06.overlay"
# 调试页开 / 关（必须显式 -n 组件）
$ADB shell am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.CONTROL --ez debug true
$ADB shell am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.CONTROL --ez debug false
```

**操作护栏**
- 广播必须带 `-n com.avatar06.overlay/.ControlReceiver`；不带 `-n` 会返回 `result=0` 但实际不生效。每次注入/控制后读日志确认。
- **真实优先**：默认 SIM 关闭；有真实车端信号时不得用 SIM 覆盖；调试页仅用于查看/必要时注入，并显示 SIM 角标；测完关闭 `debug false`、清 SIM。
- **只读上电/READY、不读刹车**：只有实时 READY 上升沿触发一次 2s 上电序列；`clear` 不等于干净 idle，真实信号回填且 `ready=false→true` 可能触发 boot；`clear` 后等 ≥2.6s 再拍稳态。
- 日志：`$ADB logcat -v time -s SrOverlayProto:I OverlayInput:I OverlayService:I > manualdebug-logcat.log`；HDB 覆盖装后 `SYSTEM_ALERT_WINDOW/READ_LOGS` 会重置。`cmd uimode night yes/no` 会影响自动皮肤，测完恢复 `no`。

## 2. 手动联调步骤（每步填 期望 / 实测 / 证据）

### 2.1 联调包行为前置核对

| 编号 | 项 | 期望 | 实测 | 证据 |
|---|---|---|---|---|
| D1 | 调试页开关 | 执行 `am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.CONTROL --ez debug true` 后调试页出现；执行 `... --ez debug false` 后关闭；必须带 `-n` 显式组件，否则假成功；留命令回执/截图/log。 | 待测 | 待填 |
| D2 | SIM 默认关 + 角标 | 冷启动默认 **SIM 关闭**、画面无 SIM 角标/角标不显示；在调试页开启 SIM 后角标出现；关闭/清空后角标消失；记录角标位置与截图。 | 待测 | 待填 |
| D3 | 真实优先 | 真实车端信号存在时与 SIM 冲突以**真实优先**；实车变化实时覆盖 SIM（含挡位/灯光/空调等）；日志/画面确认来源；不得被 SIM 锁死。 | 待测 | 待填 |
| D4 | 不读刹车 / 只读上电·READY | 候选包**不读取刹车**；仅读取上电/READY；**只有实时 READY 上升沿**触发一次 2s 上电序列；`READY` 保持、重复、`clear`、SIM 注入均不得误触发；留 logcat/证据。 | 待测 | 待填 |

### 2.2 实车手动步骤（冷启动 → 语音唤醒）

| 步骤 | 阶段 | 操作 / 输入 | 期望 | 实测 | 证据 |
|---|---|---|---|---|---|
| S1 | 冷启动 | 车机熄火/断电后冷启动（叠层自启/启动脚本）；记录从 key-on 到叠层窗口可见；先不踩刹车。 | 叠层在 display 1 attach（4032×284、APPLICATION_OVERLAY）；真实信号优先、SIM 默认关无角标；不依赖刹车；READY 前不提前/重复触发 2s 上电序列；留窗口与启动日志。 | 待测 | 待填 |
| S2 | 上电 / READY | 整车上电使 READY 由 false→true；等待 ≥2.6s 到稳定 idle；再重复 READY=true / 发 `clear` 检查不误触发。 | 仅实时 READY 上升沿触发**一次** 2s 上电序列（AVATR 06 / READY / 夜路有光，无底层叠字）；完成后进入真实 idle；重复/保持/clear 不重复触发；不读刹车。 | 待测 | 待填 |
| S3 | 挂挡 | 实车在安全静止条件下切 P→D→N→R→P，逐一截图并记录 logcat；不依赖 SIM。 | 真实挡位实时更新：R 档显示大字 R + 缓行提示，不压时钟、底层信息层收净；P/D/N 按最新口径显示（常驻 D / READY / 舒适已删除，不再出现）；无旧挡位残留；SIM 不参与。 | 待测 | 待填 |
| S4 | 驾驶模式 | 实车切换驾驶模式（舒适/智能/运动等当前可用模式），观察模式标与附近光效。 | 模式标右对齐 1042、中 36 / 英 16（基线 172/204）；y71 微标不出现（E03 不做）；F19 3.6s/.74±.26 呼吸与 F20 120ms/280ms 色晕符合更新口径；真实模式优先、无硬切/叠字。 | 待测 | 待填 |
| S5 | 灯 / 门 / 充电 | 实车开关近光/自动等灯光；逐个开/关 6 门（含左后门观察）；插/拔充电枪，记录每步截图与日志。 | 灯光按**单灯**真实优先显示（近光开/关/自动），不扩多灯；车门真实信号对应，**左后门未接**无反应按未验/未接记录（不判回归失败）；充电 `chg` 全层收净仅留底色光场，真实插拔状态更新；SIM 默认关。 | 待测 | 待填 |
| S6 | 导航 / 空调 / 氛围 / 里程 | 实车发起/退出导航；调 HVAC 温度/风量/AC/香氛/净化；改氛围灯颜色/亮度/模式；读取里程/续航。 | 真实值逐项更新（导航槽/微地图/剩余、HVAC、氛围、里程/续航），缺数显示 `--`、不残留旧值/补 0；**原始 AQI、天气、媒体、原车日/夜未接**，缺项按未验/`--` 记录；真实优先。 | 待测 | 待填 |
| S7 | 语音唤醒 | 实车语音唤醒/说唤醒词，可开调试页看原始探测日志；重复多次并留 logcat。 | 只做**原始探测**（记录是否捕捉到唤醒事件/原始值）；E25 显示口径待定；**未实车确认前不判 PASS**，只留证据，不宣称语音全链路可用。 | 待测 | 待填 |

> 判定：手动步骤按实际现象记 `PASS/FAIL/差异/未验`；未接项（左后门、原始 AQI、天气、红绿灯、媒体、原车日/夜）与语音唤醒原始探测只记录事实，不强行写成通过。

## 3. 参考：R4 视觉回归（保留作参考）

> 以下为上一轮 R4 视觉回归清单，保留作参考口径，**本轮不重跑、不作为手动联调门槛**。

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

## 4. 66 条对照表（引用，不另写一份）

- 探测包内文件：`element-comparison-table.md`、`element-comparison-table.csv`（来源 hub PR #30 commit `3f0973e`；文件名保持不变，与本 PR 内文件逐字节一致）。
- 校验：`element-comparison-table.md` 20,886 B / sha256 `ea1e568b693247b818fb19d456574179943fd5777a65bd050b5bcd86f38cb84d`（git blob `9317f1ff046b4b806c9eaddd3aa42bc73b47537b`）；`element-comparison-table.csv` 17,356 B / sha256 `8b90ab1a6a7c31b429230ad33d3462b9003abf7996b359d790d8190321b23c54`（git blob `4085ff65c591ee1a85cfedbfdf30c370cb81193d`）。
- 66 条统计：做 47 / 不做 9 / 仅信号 7 / 待定 3；P0 1 / P1 5。
- 本卡不内嵌、不另写一份 66 条表；逐项状态 / 期望 / 实车结果 / 当前结论以该对照表为准（E01–E37 / F01–F29），本轮不重跑。
- **本地 AI 对照方式**：以 `element-comparison-table.md` / `.csv` 为唯一对照表，逐项对照本卡手动联调步骤与 R4 参考口径，核对状态、期望、实车结果、当前结论是否一致；不一致先列差异再更新，不另写一份。

## 5. 回滚五步（测试结束必须执行）

1. **叠层 HIDE / 关调试页**：`ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh mode hide`（或显式组件广播 `mode=hide`）；`am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.CONTROL --ez debug false`；确认 `attached=false`。
2. **还原叠层包**：`ADB="$ADB" bash overlay-proto/scripts/restore-oncar.sh 12`（HIDE + force-stop + `appops ... default` + 撤销 `READ_LOGS`）；无脚本时手工补跑同样命令。
3. **停止残留进程**：`adb -s R3258H241597 shell am force-stop --user 12 com.avatar06.overlay`；`appops get` 回 `default`。
4. **确认清场**：`dumpsys window windows | grep -iE 'avatar06|overlay'` 远端屏无残留叠层；`ps -A | grep avatar06` 无进程；原厂 SR 正常；恢复 `cmd uimode night no`。
5. **回退基线包（如需）**：卸载候选包（`adb -s R3258H241597 uninstall --user 12 com.avatar06.overlay`，被拦则车机应用管理卸载），HDB 直装回 R4 基线 `sr-overlay-proto-debug-20261220-r4fix-candidate.apk`（65,986 B / `79937333…`）或车上原版；重启复验。

## 6. 已知未验 / 风险

- **未实车**：候选 `sr-overlay-proto-debug-20261220-manualdebug-candidate.apk`（78,274 B / `02d5420b…`）尚未实车；所有手动联调步骤均为待测，不得把候选包备注或历史 R4/R3 结果当作通过。
- 本轮只做远端屏手动联调；**主屏、联动、10 分钟长稳仍不测**；R4 视觉回归保留作参考、不重跑；66 条不重跑，以探测包内对照表为准。
- 候选包仅读上电/READY、**不读刹车**；只有实时 READY 上升沿触发 2s 上电序列；真实优先、SIM 默认关且带角标（须实测确认）。
- **未接**：左后门、原始 AQI、天气、红绿灯、媒体、原车日/夜；**语音唤醒只做原始探测、未实车确认**，不写语音通过。
- 实车 `am start --display 1 -S` 假成功（`DisplayControlPolicy result=102`），必须 `am display move-stack` 并校验 `mDisplayId=1 + APPLICATION_OVERLAY + 4032×284`；HDB 后核对 `base.apk` sha256（`02d5420b…`）与 `lastUpdateTime`；覆盖装重置 appops/READ_LOGS。
- 控制广播不带 `-n` 假成功；`clear` 后真实信号回填并可能触发 boot，稳态前等 ≥2.6s；候选包长期 GitHub 链接待补；transfr 链接到期 **2026-12-27 15:28:40（北京时间；UTC 07:28:40Z）** 后需替换。
