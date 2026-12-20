# 远端屏 R4 修复候选回归卡 · 2026-12-20（F28/F21 + R4 六条 · 66 条参考）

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

> 判定：F28/F21 与 R4 六条全部 `PASS`（E25 待定项按记录接受）才可进入下一轮；任何 `FAIL/差异` 记现象、直接证据与截图，不现场改包。R4 六条之外的 66 条不重跑，参考见 §5。

**本轮文档/探测包约束**
- `element-comparison-table.md` / `.csv` **先留位置**，等审计更新后一起放进探测包；**本卡不另写一份、不生成副本/占位文件**。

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
- `element-comparison-table.md` / `.csv` 仅在探测包中留位置，等审计更新后一起放入；本轮不另写一份。
- 实车 `am start --display 1 -S` 被 `DisplayControlPolicy` 拦 `result=102`，必须 `am display move-stack`（约 5.1s 瞬态、重建原厂 SR）并按 `mDisplayId=1 + APPLICATION_OVERLAY + 4032×284` 校验窗口。
- HDB 安装后核对 `base.apk` sha256（`79937333…`）与 `lastUpdateTime`；覆盖安装重置 appops/READ_LOGS。控制广播不带 `-n` 会假成功；`clear` 后被真实信号回填并可能触发 boot，拍稳态前等 ≥2.6s。
- 候选包长期 GitHub 链接待补；transfr 链接到期 **2026-12-27 15:04:15（北京时间；UTC 07:04:15Z）** 后需替换。

## 5. 参考：PR #30 元素/特效 66 条（保留作参考，本轮不重跑）

### 5.1 元素 E01–E37（参考口径）

| ID | 项 | 期望（参考） |
|---|---|---|
| E01 | 时间 `hh:mm`（T0/导航） | 居中 2537、基线 152、100px；T0 与导航态时间正确、不缺字/不裁切 |
| E02 | 时间副行（问候/日期+ETA/导航中） | 居中 2537、基线 220、25px；idle 问候/日期、导航中/ETA 副行正确 |
| E03 | 模式标（中 36 / 英 16 / 微标 20） | 右对齐 `MODE_CX=1042`；中文基线 172 / EN 204 / 微标 71，完整不越 1042 |
| E04 | `AVATR 06` 品牌标 | x1236、基线 74、15px、字距 .42、次色 |
| E05 | 能耗标签/数值/单位 | 标签 1235/116/20；数值 1285/117/34；单位 1357/116/16；真实值或 `--` |
| E06 | 能耗曲线（真实序列/占位） | x1235–1496、y180–208、线宽 2.2；按真实序列/占位 10 点核对（P0-3 重点） |
| E07 | 能耗 footer（里程/续航） | x1235、基线 232、16px；光斑 1235–1496 y210–224；P0-3 不得出现「曲线占位」 |
| E08 | 歌词主句 104 | 居中 2537、基线 152、104px；translateY 8→0 / 360ms 过渡 |
| E09 | 下一句歌词 34 | 居中 2537、基线 210、34px、次色 |
| E10 | 歌名（右翼 74 轨） | x3120、基线 74、22px、字距 .04、限宽 330 |
| E11 | 歌手（歌名后 16px） | 歌名宽+12、基线 74、16px、次色×0.85；仅宽 <3440 才画（待定是否保留） |
| E12 | 导航指令槽（微标签/箭头/距离） | bbox `[1553,56,1870,158]`；微标签 1553/74/20；箭头 1578–1622/82–150 3px；`m` 1870 右/152/20；距离 1850 右/152/88；距离分级按表 |
| E13 | 微地图（网格+静态路线+起终点） | bbox `[1895,74,2299,208]`（406×135）；网格、静态路线、起终点可见 |
| E14 | 导引（三条/一条） | 导航/共存 `[313,48,812,85]`；音乐 `[424,48,624,86]`（规格 `[429,49,620,83]`） |
| E15 | 天气 W2（图标/天况名/室外温度/区间） | bbox `[3121,87,3414,221]`；图标 3120/80；天况名 3168/116/34；温度 3121/220/34；区间 3212/220/20 |
| E16 | 气候组（设定温度/风量/5 柱） | bbox `[3481,92,3683,151]`；设定 3481/116/20 + 3535/116/34；风量 3482/148/20 + 3532/148/20；5 柱 x3591+20i w12 底151 |
| E17 | 空气组（香氛/净化/PM2.5 点/AQI 轨/读数/等级） | bbox `[3721,97,3943,231]`；图标 3721/y96,128,190；香氛/净化 3749/116,148；AQI 轨 3721–3943 y182；读数 3749/210；光斑 3721–3921 y218–232；缺数 `--` |
| E18 | 红绿灯 RGY 环+数字+三态标签 | 环心 781,72；右缘 802；标签基线 117；绿/红有数字、黄无数字；**idle 直接给 `light=` 也要出环** |
| E19 | R 档大字 R + 缓行提示 + 微标 R | 提示 2537/96/25；R 2537/152/88 medium，scale .94→1；微标 R 20/71 |
| E20 | 沉浸式态（仅当前句歌词+发丝线） | `imm` 仅保留当前句歌词（E08）+发丝线（F13），其余层收净；记录是否含 F26 氛围层 |
| E21 | 充电态 CHG（全层收净） | `chg` 信息层/发丝线/灯环收净，仅保留底色+光场 |
| E22 | L3 告警态（全层收净） | `l3` 全层收净（含 SR 复合元素与发丝线），仅底色+光场；不压 SR 可见区 |
| E23 | 日夜皮 auto/manual | auto：`MODE_NIGHT_YES→night`、`NO→day`；手动优先；夜底 `#0A0C10` / 日底 `#E8EAEE` |
| E24 | 缺数占位 `--` | NaN/未接显示 `--`，绝不显示 `0` / `NaN` / `null` |
| E25 | 语音助手（在听/应答/波形柱） | 待定：规格主角位一行/微标签轨一行；记录候选包是否纳入及实际显示 |
| E26 | 音乐封面 | 不做：核对不出现 |
| E27 | 音乐进度条/时间码/电平柱 | 不做：核对不出现 |
| E28 | 车速读数 | 不做：叠层不画车速，原车 SR 可见 |
| E29 | 原车挡位 P/R/D 仪表 | 不做：叠层不画，原车 SR 自带 |
| E30 | TSR 限速 | 仅信号：远端屏无坐标、无 UI（确认不出现） |
| E31 | 刹车相关指示 | 不做：确认不出现 |
| E32 | 转向/双闪指示 | 仅信号：远端屏无坐标/无 UI（确认不出现） |
| E33 | ACC / NCA / ADAS 小标 | 仅信号：远端屏无坐标/无 UI（确认不出现） |
| E34 | DMS 驾驶员监测 | 仅信号：远端屏无坐标/无 UI（确认不出现） |
| E35 | 车门 6 门/近光/充电读取 | 仅信号：远端屏无坐标/无 UI（确认不出现） |
| E36 | 接管请求（智驾退出/请接管） | 仅信号：远端屏无坐标/无 UI（确认不出现） |
| E37 | 跟车时距 | 仅信号：远端屏无坐标/无 UI（确认不出现） |

### 5.2 特效 F01–F29（参考口径）

| ID | 项 | 期望（参考） |
|---|---|---|
| F01 | z0 夜/日底色 | 夜 `#0A0C10`、日 `#E8EAEE`，全高覆盖 |
| F02 | z0 氛围灯低α染底 | 夜 ≤5% / 日 ≤3.5%，色号→RGB 临时近似；记录是否校色 |
| F03 | z0 三道极光 | 3 道 `(1760,104,520×118,-16)` 等；夜 α .090–.110；日需明显可见（P0-2） |
| F04 | z0 地平线光带 | 柔光 `(2537,190,1450×26)` + 亮线 y187.5–189.5；夜/日均可见 |
| F05 | z0 湿地面镜像（只反光场） | y192–284 渐变 + 2 柔光 + 4 湿纹；只反光场，夜/日可见 |
| F06 | z0 柔光场（舞台/地平/镜像） | `drawSoftGlow` 椭圆径向渐变；夜/日 α 按候选规格可见 |
| F07 | z1 量程刻度 x1496–2536 | x1496–2536、步长 40、底线 y171、短 h7/长 h14；夜白 11%/22%，日墨色可读 |
| F08 | z1 光流 | 2 条带 y132/168、高 4、宽 440、120px/s；夜 α .11，日可见 |
| F09 | z1 光斑 | 4 处椭圆 `(1700,196,250×32)` 等；夜 α .055–.09，日可见 |
| F10 | z1 模式涟漪（舞台） | 中心 `(2537,132)` rx260/430/620 ry58/96/136；记录与旧环心位置口径 |
| F11 | z1 速度线 | 5 条 y=80+32i，长 420+80i；`speedKph≥20` 渐显 |
| F12 | z1 闪电 | 按规格/候选实现核对：事件触发、布局、时长；无则记「缺失」 |
| F13 | 发丝线核心（y172 / 1px / 40px 淡入 / nav 断槽） | x1042–3944、y172、1px；x1042 起 40px 淡入；nav 断 1886–2307 |
| F14 | 发丝外发光 | 两层竖向渐变；夜 mix(fieldTint,#CDEBFF,.6)；半径夜 7+20·sp / 日 8+16·sp；峰值 α 夜 .42·strength / 日 .34·strength |
| F15 | 发丝发光随速度（0→120km/h） | `sp=clamp(speedKph/120,0,1)`；静止基础可见（日 .85 / 夜 .78）；strength=base+0.65·sp |
| F16 | 字体发光·模式标 | 夜 blur 10/7/9 α .54/.40/.52；日 blur 7/5/6 α .40/.30/.38；记录是否落白名单 |
| F17 | 字体发光·挡位/READY | READY 夜 α.55/blur8、日 .38/5；挡位夜 .48/8、日 .34/5；R 夜 .50/12、日 .36/9 |
| F18 | 字体发光·关键数字 | 时间 14/10 α.44/.34、距离 12/9 α.44/.34、能耗/温度 9/6 α.38/.28；记录白名单外项 |
| F19 | 驾驶模式标附近光效（柔光+光带+呼吸） | 柔光 `(1004,158,180×64)`（微标 78/115×34）+ 光带 `(1130,172.5,380×24)` + 1.5px 线 x900–1560；3.6s 呼吸 .74±.26；裁剪 x≥803 |
| F20 | 驾驶模式切换色晕/峰值过渡 | 峰值色晕 `rgb(244,136,88)` α≤0.35，120ms 上/280ms 下；切换不得硬切 |
| F21 | 日间背景纹理/光效可见性（含候选薄雾） | 整片薄雾 `(44,84,118)` α .075→.115→.060；日间背景样区 ≥6DN 需可见（P0-2） |
| F22 | 夜间接缝渐变（803–1042 + 1042–1162 淡入） | 803–1042 `(8,10,11)` 平到 52% 再线性到 `ambientBg`；1042–1162 淡入；日间起点 `#E8EAEE`（记录日旧色修正） |
| F23 | 上电序列（AVATR 06/READY/夜路有光 2.0s） | 48 帧@24fps（2.0s），8 帧淡入/保持/10 帧淡出；居中 2537：AVATR 06 y82 15px、READY y150 56px、夜路有光 y204 20px |
| F24 | 常驻 READY 小标 | x1058、基线 76、15px、字距 .22；`in.ready` 显示；l3/chg/R 隐藏 |
| F25 | P/D/N 挡位小标 + 挂档弹入 250ms | x1058、基线 122、34px、模式色；挡位变化 6 帧@24fps，scale .86→1.0 |
| F26 | 沉浸式氛围层（地轨光晕带/轻暗晕/32 粒子） | 区域 x1216–2816；光晕 `(2016,202,680×34)`；暗晕 `(2016,128,580×46)` α≤.10（k .90±.03）；32 粒子（种子 20261216）；α_bright=.18·fade·M |
| F27 | 背景随油门/加速度强度（SURGE 成片） | 不做：确认不接、不出现 |
| F28 | 遮挡轻压 0.90±0.03（信息层背后底板压暗） | 信息层背后 z0/z1 底板统一 ×0.90±0.03；发丝线在物后断开 |
| F29 | 灯环亮弧柔光（shadowBlur 14） | 亮弧 blur 14（夜允许、日应 0）；记录环柔光是否出现 |
