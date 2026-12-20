# 远端屏 R4 修复候选回归卡 · 2026-12-20（F28/F21 + R4 六条 · 66 条对照引用）

> **状态：未实车。** 本卡是待执行清单，不是通过结论；每项须实车核对并填「实测 / 证据」后才有效。  
> **本轮范围：只测远端屏叠层 R4 修复候选包的「F28/F21 最小回归 + R4 六条」**；**主屏、联动、10 分钟长稳本轮不测**；不重跑 66 条（保留作参考）。  
> 对照：R3FIX 回归结果 **8 PASS / 2 FAIL** 保留作对照（本轮重点重做 F28 / F21）；旧候选 `pr30-candidate` 仅留档。  
> 车机：`R3258H241597`，Android 12 / API 31，活跃 user **12**；远端 `display 1` **4032×284 @ 60Hz**。  
> 判定用词：`PASS` / `FAIL` / `差异` / `未验` / `待定`；每项「实测」填判定，「证据」填截图文件名 / logcat 行 / 时间。

## 0. R4 修复候选包与对照基线

| 项 | 值 |
|---|---|
| 本轮候选包（overlay） | `sr-overlay-proto-debug-20261220-r4fix-candidate.apk` |
| 候选包大小 | **65,986 B** |
| 候选包 sha256 | `7993733386ae6daa3c77ec58162b2bd20fe99001b907203ba94d51799d7dbf71` |
| 候选包下载链接 | https://transfr.one/6b30b86f-96/sr-overlay-proto-debug-20261220-r4fix-candidate.apk?raw=1<br>到期 **2026-12-27 15:04:15（北京时间；UTC 2026-12-27T07:04:15Z）**；长期 GitHub 链接待补 |
| 候选包备注 | **候选包、未实车**；F28/F21 已重做，R4 六条已带；逐项以本卡实测/证据为准 |
| 对照基线 1（R3FIX，仅参考） | `sr-overlay-proto-debug-20261220-r3fix-candidate.apk`，65,986 B，sha256 `e074f9a8adfa11fc1e6a61c6573154fd7506cfa6e96187e76b14aa819d4c58e3`；R3FIX 回归 **8 PASS / 2 FAIL**（保留作对照） |
| 对照基线 2（旧候选，仅留档） | `sr-overlay-proto-debug-20261220-pr30-candidate.apk`，65,986 B，sha256 `65b40751b1bdc6b1fa9936d4870896317b01d9ed35808c0ae2196a1215611fb6`（R3 结论：57 PASS / 6 差异 / 2 FAIL / 1 未验） |
| 包名 / 目标 | `com.avatar06.overlay` / `display 1` 4032×284 |

**本卡口径（与 PR #30 一致）**：可见 SR `220–803` 零 ink；`803–1042` 黑边允许模式标；模式标 `MODE_CX=1042`、大标基线 y=172 / EN +32、微标基线 y=71（E03 微标按本轮改为不做）；红绿灯环心 781,72 / 右缘 802；日底 `#E8EAEE` / 夜底 `#0A0C10`；solid 为整屏不透明底 + 完整正式 UI。

## 1. 安装 / 启动 / 权限 / 控制通道（只装 overlay 候选包）

> 主屏、联动本轮不装不测；若车上已有主屏包保持不动。车机 `adb install` 被 `installpolicy=4` 拦，统一 HDB 直装。**`am start --display 1 -S` 返回成功是假成功**（`DisplayControlPolicy` 仍拦 `result=102`），必须走 `am display move-stack` 并校验窗口 `mDisplayId=1 + APPLICATION_OVERLAY + 4032×284`。

```bash
ADB="adb -s R3258H241597"
$ADB shell am get-current-user     # 期望 12
$ADB shell ls -l /data/local/tmp/directinstallhdb.dex
# 本地先校验大小 65,986 B 与 sha256 79937333…7dbf71 再安装
$ADB push sr-overlay-proto-debug-20261220-r4fix-candidate.apk /data/local/tmp/sr-overlay-proto-debug-20261220-r4fix-candidate.apk
$ADB shell "CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 /data/local/tmp/sr-overlay-proto-debug-20261220-r4fix-candidate.apk 12"
$ADB shell dumpsys package com.avatar06.overlay | grep -E "versionCode|versionName|lastUpdateTime"
P=$($ADB shell pm path --user 12 com.avatar06.overlay | sed 's/^package://; s/\r$//')
$ADB shell sha256sum "$P"    # 必须等于 79937333…7dbf71
$ADB shell appops set --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW allow
$ADB shell pm grant --user 12 com.avatar06.overlay android.permission.READ_LOGS
$ADB shell appops get --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW
ADB="$ADB" bash overlay-proto/scripts/start-oncar.sh hole 12 1
# 记录：launch_path=move_stack / sr_transient_ms≈5100 / overlay_attach_ok display=1 size=4032x284
$ADB shell dumpsys window windows | grep -A8 -E "com.avatar06.overlay"
```

**R3/R4 操作护栏（必须遵守）**
- **广播必须显式组件**：`am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.SIM|CONTROL ...`；不带 `-n` 会返回 `result=0` 但实际不生效。每次注入后读 `sim_apply` 日志确认。
- **`clear` 不是干净 idle**：`clear=true` 会忽略同次 intent 其它 extras；30ms 内真实车端信号会回填；`ready=false→true` 可能再触发一次 boot。`clear` 后等 **≥2.6s** 再拍稳态；需要 `gear=R` 等另发一条，不与 `clear` 同 intent。
- SIM 口径：`nav_remain` 单位秒；`ambient_bright` 0–100；`light=yellow` 无数字、green/red 有倒计时；`cmd uimode night yes/no` 影响 auto 皮肤，测完恢复 `no`；手动 `skin=day` 与 auto 分开验。
- 日志：`$ADB logcat -v time -s SrOverlayProto:I OverlayInput:I OverlayService:I > r4fix-logcat.log`；HDB 覆盖装后 `SYSTEM_ALERT_WINDOW/READ_LOGS` 会重置，必须重授权。

## 2. 本轮回归清单：F28/F21 最小回归 + R4 六条（逐项填 期望 / 实测 / 证据）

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

> 判定：F28/F21 与 R4 六条全部 `PASS`（E25 待定项按记录接受）才可进入下一轮；任何 `FAIL/差异` 记现象、直接证据与截图，不现场改包。R4 六条之外的 66 条不重跑，对照表见 §5 / 探测包内 `element-comparison-table.md` / `.csv`。

**本轮文档/探测包约束**
- `element-comparison-table.md` / `.csv` 已按来源 commit `3f0973e` 原样放进探测包（文件名保持 `element-comparison-table.md` / `.csv`，字节与校验见 §5）；测试卡直接引用，**不另写一份、不生成副本/新版本**。
- 本地 AI 用这对文件对照自己的卡逐项核对（状态/期望/实车结果/当前结论与本卡 §2 是否一致）；后续审计更新时同步替换同一对文件，不在卡内另抄 66 条。

## 3. 回滚五步（测试结束必须执行）

1. **叠层 HIDE**：`ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh mode hide`（或广播 `mode=hide`，显式组件），确认 `attached=false`。
2. **还原叠层包**：`ADB="$ADB" bash overlay-proto/scripts/restore-oncar.sh 12`（HIDE + force-stop + `appops ... default` + 撤销 `READ_LOGS`）；无脚本时手工补跑同样命令。
3. **停止残留进程**：`adb -s R3258H241597 shell am force-stop --user 12 com.avatar06.overlay`；`appops get` 回 `default`。
4. **确认清场**：`dumpsys window windows | grep -iE 'avatar06|overlay'` 远端屏无残留叠层；`ps -A | grep avatar06` 无进程；原厂 SR 正常；恢复 `cmd uimode night no`。
5. **回退基线包（如需）**：卸载候选包（`adb -s R3258H241597 uninstall --user 12 com.avatar06.overlay`，被拦则车机应用管理卸载），HDB 直装回 R3FIX 基线 `sr-overlay-proto-debug-20261220-r3fix-candidate.apk`（65,986 B / `e074f9a8…`）或车上原版；重启复验。

## 4. 已知未验 / 风险

- **未实车**：本轮候选 `sr-overlay-proto-debug-20261220-r4fix-candidate.apk`（65,986 B / `79937333…`）尚未实车；本轮 8 项均为待测，不得把 R3FIX 的 8 PASS / 2 FAIL 或候选包备注当作本候选包通过。
- R3FIX 回归结果 **8 PASS / 2 FAIL** 保留作对照；本轮只重做 F28/F21 最小回归并核对 R4 六条（E03 微标不做、上电 2s READY 保留+常驻 D/READY/舒适删除、F13 智绘地图处连续、auto 无原车信号默认 day、灰车道线删除+绿色箭头暂留待定、E25 待定）。
- 本轮明确**不测主屏、联动、10 分钟长稳**，不写主屏/联动通过；66 条保留作参考、不重跑。
- `element-comparison-table.md` / `.csv` 已放入探测包（来源 commit `3f0973e`，字节校验见 §5）；本轮不另写一份，本地 AI 用它对照本卡逐项核对。
- 实车 `am start --display 1 -S` 被 `DisplayControlPolicy` 拦 `result=102`，必须 `am display move-stack`（约 5.1s 瞬态、重建原厂 SR）并按 `mDisplayId=1 + APPLICATION_OVERLAY + 4032×284` 校验窗口。
- HDB 安装后核对 `base.apk` sha256（`79937333…`）与 `lastUpdateTime`；覆盖安装重置 appops/READ_LOGS。控制广播不带 `-n` 会假成功；`clear` 后被真实信号回填并可能触发 boot，拍稳态前等 ≥2.6s。
- 候选包长期 GitHub 链接待补；transfr 链接到期 **2026-12-27 15:04:15（北京时间；UTC 07:04:15Z）** 后需替换。

## 5. 66 条对照表（引用，不另写一份）

- 探测包内文件：`element-comparison-table.md`、`element-comparison-table.csv`（来源 hub PR #30 commit `3f0973e`；文件名保持不变，与 PR 内容逐字节一致）。
- 校验：`element-comparison-table.md` 20,886 B / sha256 `ea1e568b693247b818fb19d456574179943fd5777a65bd050b5bcd86f38cb84d`（git blob `9317f1ff046b4b806c9eaddd3aa42bc73b47537b`）；`element-comparison-table.csv` 17,356 B / sha256 `8b90ab1a6a7c31b429230ad33d3462b9003abf7996b359d790d8190321b23c54`（git blob `4085ff65c591ee1a85cfedbfdf30c370cb81193d`）。
- 66 条统计：做 47 / 不做 9 / 仅信号 7 / 待定 3；P0 1 / P1 5。
- 本卡不内嵌、不另写一份 66 条表；逐项状态 / 期望 / 实车结果 / 当前结论以该对照表为准（E01–E37 / F01–F29），本轮不重跑。
- **本地 AI 对照方式**：以 `element-comparison-table.md` / `.csv` 为唯一对照表，逐项对照本卡（含 §2 的 F28/F21 + R4 六条与 66 条参考口径）核对状态、期望、实车结果、当前结论是否一致；不一致先列差异再更新，不另写一份。
