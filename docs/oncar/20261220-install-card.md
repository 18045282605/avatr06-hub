# 装车测试卡 · 2026-12-20 · 主屏 vc173 + 远端叠层 remote-ddcf13de

> **状态：未实车。** 本卡是待执行清单，不是通过结论；所有勾选项须实车实测并留截图/logcat 后才能改写。  
> **本轮范围：只测远端屏叠层新包**（solid/hole、背景/背景元素/光效、RGY、l3、auto 日夜、clear 复位、overlay_fps、息屏/亮屏、10m 长稳）。**主屏 vc173 与主副屏联动「本轮不测，等远端屏通过后再排」**；下方标【本轮不测】项仅备查，本轮不勾选、不写主屏通过。  
> 车机：`R3258H241597`，Android 12 / API 31，活跃 user **12**，无 root、无 car_service；所有 adb 带 `--user 12`。  
> 主屏 2560×1440 / 426dpi（UI 画布 2474×1184≈929×445dp）；远端 `display 1` **4032×284 @ 60Hz**。  
> 冻结值不动：`4032×284` / `60fps` / SURGE `34.20s·2052 帧` / NOCTURNE `14.00s·840 帧`。  
> 只读测试：不写车控、不 root、不碰 `main`；结束时按 §4 回滚。`--user 12` 不可省，`-s R3258H241597` 不可省。

## 0. 两包清单（先校验大小 / sha256，再上车）

| 顺序 | 包 | 包名 / 版本 | 大小 / sha256 | 下载 |
|---|---|---|---|---|
| 1 主屏（**本轮不测，等远端屏通过后再排**） | `avatr06-main-integration-vc173.apk` | `com.avatar06.overview`<br>vc173 / 2.31.73 | 39,089,281 B<br>`a09db9619b30e03d72e458cbe3c3fb98dfe55d2aa7182ff480571f3c0c21a38c` | GitHub Release：<br>https://github.com/18045282605/avatr06-hub/releases/download/main-integration-vc173-20261220/avatr06-main-integration-vc173.apk |
| 2 远端叠层 | `sr-overlay-proto-debug-20261220-remote-ddcf13de.apk` | `com.avatar06.overlay`<br>debug / v0.1.0 | 57,794 B<br>`ddcf13de7a00eff071c248209ee341ac3c2c66d178f6b8df75f3684eee817d3f` | transfr（到 **2026-12-27 10:03** 北京时间；长期 GitHub 链接待补，拿到就换）：<br>https://transfr.one/6b3071f8-99/sr-overlay-proto-debug-20261220-remote-ddcf13de.apk?raw=1 |

```bash
sha256sum avatr06-main-integration-vc173.apk sr-overlay-proto-debug-20261220-remote-ddcf13de.apk
# Windows: certutil -hashfile <文件> SHA256
adb devices
```

> 两包均为**测试包**（未合 `next`）：主屏仍为 `vc173 / a09db961…`（`integ/main-debug-3d-signals-20261220`，#11+#13），**本轮不测**；叠层换为 `remote-ddcf13de` 新包（57,794 B / `ddcf13de…`），本轮只测它。

## 1. 先查版本（必做，不改基线）

```bash
adb -s R3258H241597 shell dumpsys package com.avatar06.overview | grep -E "versionCode|versionName|lastUpdateTime"
adb -s R3258H241597 shell dumpsys package com.avatar06.overlay  | grep -E "versionCode|versionName|lastUpdateTime"
```

- 记录车上现有版本；**若车上是 vc367（2.31.78 / 40,433,430 B / sha 前 8 `33e92b4e`），先如实记录，不把它当基线**，也不要用本卡包覆盖它前不备份。
- 目标：主屏安装版本仍为 `vc173 / 2.31.73`（本轮不测）；叠层应为 `0.1.0` debug（**57,794 B / `ddcf13de…`**）。当前旧实车包：主屏 `vc172 / 38,925,197 B / d84906ec…`，overlay `49,541 B / 4576a3a0…`（仅作回滚参照）。

## 2. 安装顺序与命令（主屏 → overlay，HDB 直装）

> 车机 `adb install` 被 `installpolicy=4` 拦；不要反复试 `adb install`，统一走 HDB 直装。先确认 `/data/local/tmp/directinstallhdb.dex` 存在。  
> **投屏注意**：`am start --display 1 -S` 返回成功是**假成功**（`DisplayControlPolicy` 仍拦 `result=102`），不要据此认为已投屏；必须由 `start-oncar.sh` 回退 `am display move-stack`（约 5.1s 瞬态，仅停车 P 档），并校验实际窗口在 display 1 / 4032×284。  
> **HDB 安装后必查**：`pm path` 指向的 `base.apk` sha256 与 `lastUpdateTime`，与本节期望值一致才继续。

```bash
ADB="adb -s R3258H241597"
$ADB shell ls -l /data/local/tmp/directinstallhdb.dex

# 1) 先装主屏 vc173（HDB 直装，user 12）
$ADB push avatr06-main-integration-vc173.apk /data/local/tmp/avatr06-main-integration-vc173.apk
$ADB shell "CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 /data/local/tmp/avatr06-main-integration-vc173.apk 12"
$ADB shell dumpsys package com.avatar06.overview | grep -E "versionCode|versionName|lastUpdateTime"
P=$($ADB shell pm path --user 12 com.avatar06.overview | sed 's/^package://; s/\r$//')
$ADB shell sha256sum "$P"    # 期望 a09db9619b30e03d72e458cbe3c3fb98dfe55d2aa7182ff480571f3c0c21a38c

# 2) 再装 overlay remote-ddcf13de（HDB 直装；install-oncar.sh 的 adb install 会被拦）
$ADB push sr-overlay-proto-debug-20261220-remote-ddcf13de.apk /data/local/tmp/sr-overlay-proto-debug-20261220-remote-ddcf13de.apk
$ADB shell "CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 /data/local/tmp/sr-overlay-proto-debug-20261220-remote-ddcf13de.apk 12"
$ADB shell dumpsys package com.avatar06.overlay | grep -E "versionCode|versionName|lastUpdateTime"
P=$($ADB shell pm path --user 12 com.avatar06.overlay | sed 's/^package://; s/\r$//')
$ADB shell sha256sum "$P"    # 期望 ddcf13de7a00eff071c248209ee341ac3c2c66d178f6b8df75f3684eee817d3f
# 若脚本在车机上可用，也可先试（失败自动忽略，随后仍走上面 HDB）：
# ADB="$ADB" bash overlay-proto/scripts/install-oncar.sh sr-overlay-proto-debug-20261220-remote-ddcf13de.apk 12

# 3) 权限（两包都要）
$ADB shell appops set --user 12 com.avatar06.overview SYSTEM_ALERT_WINDOW allow
$ADB shell pm grant --user 12 com.avatar06.overview android.permission.READ_LOGS
$ADB shell appops set --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW allow
$ADB shell pm grant --user 12 com.avatar06.overlay android.permission.READ_LOGS

# 4) 启动主屏
$ADB shell am start --user 12 -n com.avatar06.overview/com.avatar06.composelab.OverviewActivity

# 5) 启动远端叠层（先 hole；--display 1 -S 是假成功 → 必须 move-stack 并校验窗口）
ADB="$ADB" bash overlay-proto/scripts/start-oncar.sh hole 12 1
# 记录：DisplayControlPolicy result=102 / launch_path=move_stack / sr_transient_ms≈5100 / overlay_attach_ok display=1 size=4032x284
$ADB shell dumpsys window windows | grep -A8 -E 'com.avatar06.overlay'   # 必须实际看到 display 1 的叠层窗口
$ADB shell dumpsys window displays | grep -iE 'displayId|4032|284' | head
```

**权限校验**（应均为 `allow` / granted）：

```bash
$ADB shell appops get --user 12 com.avatar06.overview SYSTEM_ALERT_WINDOW
$ADB shell appops get --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW
$ADB shell dumpsys package com.avatar06.overview | grep -E "READ_LOGS|versionName"
$ADB shell dumpsys package com.avatar06.overlay | grep -E "READ_LOGS|versionName"
```

- 覆盖安装会重置 appops，重装后必须重跑权限；重启后权限/叠层是否自恢复记为待验。
- 可选无障碍（仅主屏 SR 遮挡壳用，非本卡主链路，首测建议不开）：`SrGuardService`；如开启，回滚时恢复原值。
- 全程日志（不要先 `logcat -c`，会清掉事件驱动信号种子）：
  `$ADB logcat -v time -s SrOverlayProto:I MainLinkage:I Overview:I VEHICLE_SIGNAL:I VSS:I Tuanjie:I > oncar-20261220.log`

## 3. 测试项（全部未实车，逐项勾选并留证；标【本轮不测】项不计入本轮）

> **本轮只验收远端屏叠层**。主屏 vc173 与主副屏联动标记为 **「本轮不测，等远端屏通过后再排」**；下方标【本轮不测】项只保留备查，不得写主屏通过。

### 口径（本次更新，先对齐）
- **洞内 ink**：可见 SR `220–803` **零 ink**；`803–1042` 黑边**允许模式标**；洞外 `x≥1042` 可见**背景 / 背景元素 / 光效**与信息层。
- **solid**：整屏不透明底 + **完整正式 UI**（含光场/发丝线/HUD/灯环），不再是纯 (10,10,10) 安全基线。
- **红绿灯环**：环心 `781,72`、右缘 `802`（墨框约 `[759,50,802,117]`），不越过 x=803；旧 1012/1042 作废。
- **模式标**：`MODE_CX=1042`，大标基线 y=172（英文行 +32）、微标基线 y=71；右对齐接缝。
- **灯光**：主屏 3D 按**单主光**（key，rim/hemi/fill/side 已撤）；车灯信号按单灯（近光开/关/自动），不做多灯。
- 叠层目标 **24fps**（Choreographer 41.667ms）；屏刷新 60Hz；主屏 3D 目标 60fps。
- 主屏两个调试入口（覆盖只活进程内存，点「恢复真信号」清除）：
  - ① 右上角滑杆图标「调试」面板（`am start ... --ez openSettings true` 可直达）：驾驶模式 / 挡位 / 车速 / 充电 / 灯光（近光开/关/自动）/ 车门·尾箱·前备箱 / 7 开关 / 日夜皮 / 地图槽位 / 恢复真信号。
  - ② 信号调试页：`adb -s R3258H241597 shell am start --user 12 -n com.avatar06.overview/com.avatar06.hmi.ui.debug.DebugActivity`（转向 左/右/双闪/关、智驾 NCA/ACC/DMS/关、导航 导航中/空闲、样例 注入氛围/座舱/里程）。

### 3.1 solid / hole
- [ ] `hole`：`ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh mode hole` → 抓 `display 1`：
  - 可见 SR `220–803` **零 ink**（与 `mode hide` 基线逐像素差=0）；`803–1042` 允许模式标墨迹，不越 x=1042；边界无羽化。
- [ ] **背景 / 背景元素 / 光效**：`hole` 下 `x≥1042` 可见背景底色、背景元素（曲线/发丝线/弧光等）与光效（柔光/极光/光场）；不向 `220–803` 漏墨、不穿到 `803–1042`（模式标除外）。
- [ ] `mode solid` / `hole` 切换时背景元素与光效不闪断/不残留；`holiday`/动态光效若开，记录帧表现。
- [ ] `solid`：`switch-ui.sh mode solid` → 整屏不透明底 + 完整正式 UI（光场/发丝线/HUD/灯环可见），洞区也被底色铺满；记录 Android 12 alpha 实拍（旧模拟器 Android 13 限 0.80 不作准）。
- [ ] `hide`：`switch-ui.sh mode hide` → 叠层窗口移除、`attached=false`、原厂 SR 恢复。
- [ ] 可选：抓基线/`solid`/6 张 `hole` 用 `python3 probe/adb/check-hole.py --rect 0,0,1042,284 ...`（退出码 0/2/1；注意新口径下 803–1042 允许模式标，人工按本卡口径判读）。

### 3.2 RGY 三态
```bash
ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh sim light=green  light_sec=9 light_total=9
ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh sim light=yellow light_sec=9 light_total=9
ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh sim light=red    light_sec=9 light_total=9
```
- [ ] 三态环心 `781,72` / 右缘 `802` 不变；绿/红有倒计时数字，**黄灯无数字**；三态颜色正确、切换无残影/硬闪（记录实际过渡）。
- [ ] **从 idle 直接给 `light=` 也要出环**：先 `switch-ui.sh clear`（不切 profile/档位），再 `switch-ui.sh sim light=green|yellow|red light_sec=9 light_total=9`，三态分别出环且有/无数字规则正确；无灯色时不落墨。
- [ ] 实车红/黄/绿真实数据源未接，本节只验 SIM 渲染；真实信号列「未验」。

### 3.3 l3 组合态
```bash
ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh profile alert
ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh sim gear=R charging=true light=green light_sec=9
ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh clear
```
- [ ] 日志出现 `ui_init effective=l3` / `ui_transition ... to=l3`；信息层/发丝线/红绿灯全部收净，**仅保留常驻底色 + 驾驶模式光场**。
- [ ] 优先级 `alert(l3) > chg > R > imm > 基础态`：l3 叠加 R/CHG/IMM/音乐/导航仍为 l3，不被覆盖；`clear` 后回原基础组合态，不卡死、无残留。
- [ ] 记录 l3 与 `profile music` + `sim alert=true` 组合的过渡时间（应为线性 α 过渡，无整屏硬切）。

### 3.3b `clear` 复位（gear / weather / energy / hvac）
```bash
ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh sim gear=R
# 再按包内支持方式注入 weather / energy / hvac 非默认值（样例或信号覆盖）
ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh clear
```
- [ ] `clear` 后日志 `sim_clear gear=...` 中 gear / weather / energy / hvac 全复位为空/默认，界面不残留 R 档高亮、天气卡、能耗曲线/数值、HVAC 温度/风量等旧值。
- [ ] 先 `profile alert`/`chg`/`music` 再 `clear` 也能回到基础 idle，不卡在旧 profile、不残留 `locked` 键；继续正常接收真实信号。

### 3.4 auto 日夜
```bash
ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh skin auto
$ADB shell cmd uimode night yes     # 或中控切深色；失败则用中控 UI，记录失败原因
$ADB shell cmd uimode night no      # 或中控切浅色
```
- [ ] 日志/状态：`skinMode=auto`，`MODE_NIGHT_YES(2)→night`、`MODE_NIGHT_NO(1)→day`（不再反向）；夜底 `#0A0C10`、日底 `#E8EAEE`，切换后信息层颜色正确。
- [ ] 手动 `skin day` / `skin night` 覆盖 auto 正常；`skin auto` 恢复跟随系统；光感/隧道未接，不验。

### 3.5 【本轮不测】主屏日间对比度（等远端屏通过后再排）
- 主屏调试面板（右上角滑杆图标「调试」；或先 force-stop 后 `am start ... --ez openSettings true`）→「日夜皮」切「日间 · 正极性」。
- [ ] 主屏蒙层只压底图/场景，不遮 3D 车模；HUD 日间色（ink `#0A111E` / glass `#E8EAEE` / accent `#0A6F5C`）文字清晰、无低对比/压字/漏字。
- [ ] 抓主屏截图并量对比度、记录实测值；主屏 `CarTheme.lightColors` 仍为占位（`TODO(light)`），日间色值未定稿/未实车校准，如实记「未验」不写通过。

### 3.6 【本轮不测】主屏帧率（含 3D 基本态；等远端屏通过后再排）
```bash
$ADB shell am force-stop --user 12 com.avatar06.overview
$ADB shell am start --user 12 -n com.avatar06.overview/com.avatar06.composelab.OverviewActivity --ez perf 1
$ADB shell dumpsys gfxinfo com.avatar06.overview | head -40
```
- [ ] 3D 车模加载可见、无黑屏/崩溃；可自由拖动，松手不回弹、不被机位抢回；俯仰不穿地/不越顶。
- [ ] 单主光观感：车身高光连续、暗侧不脏不过曝；无 rim/hemi/fill/side 多灯补光痕迹。
- [ ] 灯光信号（按单灯）：右上角「调试」面板 → 灯光「近光开 / 近光关 / 自动」→ 3D `setLightMode(1/3/0)` 光束/状态对应；真车开/关近光复核，不扩多灯口径。
- [ ] 记录 perf 面板/dumpsys 实测 fps、卡顿/掉档（DPR <44fps 降、≥54fps 升）；目标 60fps，实车基线先量，不写假数。

### 3.7 【本轮不测】转向 / 双闪（主屏 HUD/联动；等远端屏通过后再排）
- 实车打左/右转向、开双闪；或信号调试页 → 转向 左/右/双闪/关（见 §3 开头入口 ②）。
- [ ] 主屏 HUD 左上 `◀ / ▶ / ◆` 与文字（左转 on / 右转 on / 双闪 on / 转向 关 / 转向 --）正确；1.5Hz 同相位闪烁（半周期 333ms，亮相位不熄灭成假关）。
- [ ] 映射：`TurnWorkStatus` 1/3=左、4=右、8=双闪、0=灭；5/7 不猜；灯开关交叉校验/600ms 保持窗生效；无信号显示 `--`。
- [ ] 叠层本版**无可见转向图形**（提案未实施），只记录日志/状态，不要按叠层失败记。

### 3.8 【本轮不测】ACC / NCA（主屏 HUD/联动；等远端屏通过后再排）
- 实车激活 ACC/NCA（或信号调试页 → 智驾 NCA / ACC / DMS / 关，见 §3 开头入口 ②）。
- [ ] 主屏「巡航态 · ACC/NCA」卡：`ADAS=1 && NICA=10` → 「NCA 激活」；`ADAS=1 && ACC=3` → 「ACC 激活」；其余 `--`/未激活；原始值行 `ACC … · NCA … · DMS … · 时距 MISSING` 正确。
- [ ] NICA 6/7、DMS 非 0 仅保留原值不猜；跟车时距恒 MISSING 明示；无信号 `--`。
- [ ] 叠层无可见 ACC/NCA 小标（提案未实施），记录日志/状态即可。

### 3.9 【本轮不测】氛围灯（主屏/联动；等远端屏通过后再排）
- 实车改氛围灯颜色/亮度/模式/律动/自适应；或信号调试页 →「样例」→「注入氛围/座舱/里程」（入口 ②）。
- [ ] 主屏右下「氛围 色… · 亮… · 模式… · 律动… · 自适应…」逐项更新；缺失显示 `--`。
- [ ] 叠层底色低 α 染色（夜 ≤5%、日 ≤3.5%，按亮度 0–10 缩放），只染现有底色、不新增块/不遮 HUD；色号→RGB 为临时色环近似，未校色如实记录。
- [ ] 记录 `ambientColour/Brightness/Mode` 原始值与实车灯光差异。

### 3.10 【本轮不测】里程 / 能耗（主屏/联动；等远端屏通过后再排）
- 实车读取或信号调试页「注入氛围/座舱/里程」样例（入口 ②）；叠层 `profile idle`/`nav` 看 footer 文本槽。
- [ ] 主屏右下「里程 … · 小计 … · 电耗 … kWh/100km」与实车一致（样例：13986.0 / 小计 13943.6 / 21.1）；无数据 `--`。
- [ ] 叠层能耗卡 footer 文本槽显示「里程 …km · 续航 …km」（几何不变）；记录文本宽度/截断/像素是否越界；曲线仍占位，不冒充历史序列。
- [ ] `BATTERY_CURRENT_TRIP_AVERAGE_POWER_CONSUMPTION` 未上卡、AVG 键实时性未验，如实记录。

### 3.11 【本轮不测】HVAC / 座舱（主屏/联动；等远端屏通过后再排）
- 实车改温度/风量/AC/AUTO/香氛/净化/内循环/出风/扫风；或信号调试页「注入氛围/座舱/里程」样例（入口 ②）。
- [ ] 主屏右下「座舱 左/右温度 · 风 · AC · AUTO · 香氛 · 净化 · 内循环 · 出风 · 扫风」逐项与实车一致，缺项 `--`。
- [ ] 叠层气候/空气组（温度、风量柱、AC、离子/净化、AQI 轨）显示与缺失 `--`；AQI 换算无证据保持 `--`。
- [ ] `HVAC_RECIRCULATION_MODE` 只透传 1/2 原始值，不硬判内外循环；记录实车原始值与 UI 对应。

### 3.12 【本轮不测】导航（主屏/联动；等远端屏通过后再排）
- 实车开始导航 / 退出导航；或信号调试页 → 导航「导航中 / 空闲」（入口 ②）。
- [ ] 主屏导航卡：「导航卡 · 导航中/未导航/--」，副行「剩余 … · 用时 … · naviStatus …」；`-1` 哨兵显示 `--`，不读成 1；`naviStatus=0` 清空距离/用时。
- [ ] 叠层进入/退出 nav 基础态（导引/指令槽/微地图）；5s 无新包退回 `--`；`navTurn/navRoad` 仅 SIM，实车缺失记 MISSING。
- [ ] `MetaDataCallback / AdsHmiApp / RemoteScreen` 标签与日志格式复验并留样本；不一致记录待补解析，不现场猜。

### 3.13 【本轮不测】doorBL（左后门；主屏/联动；等远端屏通过后再排）
- 实车开/关左后门记录主屏 3D 左后门与日志；再用主屏右上角「调试」面板 → 调试覆盖 → 车门「左后门」开/关验证渲染路径（入口 ①）。
- [ ] 主屏 3D `setPart('doorBL', 1/0)` 对应开合平滑（约 0.9s）、不抢镜头。
- [ ] 实车真信号：`DOOR_DOOR_OPEN_STATUS_ROW2_LEFT` 当前 **MISSING**；若左后门无变化，记录日志/键缺失，不判通过、不猜用 `RearDoorOpenStatusLiveData`。
- [ ] 叠层无车门可见元素，只记录日志/状态。

### 3.14 【本轮不测】充电（主屏/联动；等远端屏通过后再排）
- 实车插枪/拔枪；或叠层 `switch-ui.sh profile chg` / `sim charging=true`，主屏右上角「调试」面板 → 充电 开/关（入口 ①）。
- [ ] 主屏 3D `setCharging(true/false)` 充电环/状态切换，**不自动绕车/不抢镜头**（本轮已去 `chargeOrbitStart/Stop`）。
- [ ] 叠层 `effective=chg` 时信息层/发丝线/灯环收净，仅留底色+光场；500ms（5×100ms）防抖生效；`clear` 恢复。
- [ ] 核实 `BATTERY_CHARGING_STATUS` 枚举 1..5（契约临时规则）、`BATTERY_AC_GUN_STATUS` 与电流门限；seed=8 非充电态；实车插枪后记录真实值与日志。

### 3.14b overlay_fps 每 15s 周期日志
- [ ] 启动/稳定运行后日志出现 `<overlay_frame_probe_start frames=48 period_s=15 target=24fps`，之后每约 **15s** 打一条 `overlay_fps frames=… fps=… avg_ms=… p50_ms=… p95_ms=… max_ms=… dropped_window=… dropped_total=… target=24fps frame_index=… probe=…`。
- [ ] 连续至少 4 条周期日志：`fps≈24`、`p95_ms≤50`、`max_ms≤58`、`dropped_total` 不持续增长；记录每条时间戳间隔（14–16s），`probe=1` 仅启动预热，`probe=0` 为周期统计。

### 3.15 息屏 / 亮屏（本轮只验叠层/原厂 SR；主屏 3D 恢复本轮不测）
- 中控熄屏再亮屏（或 `$ADB shell input keyevent 26`），保持主屏 + 叠层 + 原厂 SR 运行。
- [ ] 叠层 `overlay_frame_loop_pause reason=screen_off` 后亮屏能恢复、时间/灯环/状态继续刷新；无重复窗口/无残影/无黑屏。
- [ ] 【本轮不测】主屏 3D 回前台正常恢复渲染与帧率，不崩不卡；记录恢复耗时（等远端屏通过后再排）。

### 3.16 10 分钟长稳（本轮验叠层 + 原厂 SR；主屏/联动长稳另排）
- 主屏 3D + 叠层 + 原厂 SR 同跑 **≥10 分钟**（建议 30 分钟），记录起止时间、电量/温度。
- [ ] `overlay_fps` 每 15s 周期日志完整（10 分钟约 40 条），尾段 `p95_ms≤50 / max_ms≤58 / dropped_total=0`（叠层目标 24fps）。【本轮不测】主屏 fps 不持续劣化（主屏/联动另排）。
- [ ] 无崩溃/ANR（`$ADB logcat -d -s AndroidRuntime:E` 无本包栈）、无重复窗口、内存无持续上涨（`dumpsys meminfo` 起止对比）。
- [ ] 期间至少做一次 `mode` 切换与一次息屏/亮屏，恢复后仍稳定。

## 4. 回滚五步（测试结束必须执行）

1. **叠层 HIDE**：`ADB="$ADB" bash overlay-proto/scripts/switch-ui.sh mode hide`（或广播 `--es mode hide`），确认 `attached=false`。
2. **还原叠层包**：`ADB="$ADB" bash overlay-proto/scripts/restore-oncar.sh 12`（HIDE + force-stop + `appops ... default` + 撤销 `READ_LOGS`）；无脚本时手工补跑同样命令。
3. **停主屏与 cluster**：`adb -s R3258H241597 shell am force-stop --user 12 com.avatar06.overview`；撤销主屏 `READ_LOGS`、`SYSTEM_ALERT_WINDOW` 设回 `default`；如开过无障碍则恢复原值。
4. **确认清场**：`appops get` 两包均回 `default`；`dumpsys window windows | grep -iE 'avatar06|overlay'` 远端屏无残留叠层；`ps -A | grep avatar06` 无进程；原厂 SR 正常。
5. **回退基线包（如需）**：卸载新包（`adb -s R3258H241597 uninstall --user 12 com.avatar06.overlay` / `com.avatar06.overview`，被拦则车机应用管理卸载），用 HDB 直装保留的旧基线包（overlay 49,541 B / `4576a3a0…`；主屏 vc172 38,925,197 B / `d84906ec…`；若车上原为 vc367 则恢复 vc367），重启复验。

## 5. 已知未验 / 风险（不得写成通过）

- **未实车**：两包均未实车安装/未起模拟器；叠层 `remote-ddcf13de`（57,794 B / `ddcf13de…`）未实车验证，无车机截图/像素/长稳证据；主屏 vc173 与主副屏联动**本轮不测，等远端屏通过后再排**，不得写主屏通过。
- 车上可能存在 **vc367 / 2.31.78**（另一线更新版本），务必先记录；本卡基线是 vc173/2.31.73，不要混用版本线。
- 红绿灯真实信号、天气、歌词、红/黄/绿实时数据源仍未接（仅 SIM）；TSR 用户跳过、刹车未采、跟车时距 MISSING。
- 转向箭头、ACC/NCA 小标在叠层仅到映射/日志，**无可见绘制**（提案未实施）；`doorBL` 真信号 `DOOR_DOOR_OPEN_STATUS_ROW2_LEFT` MISSING；导航实车标签/格式、`navTurn/navRoad` 未验。
- 充电 `BATTERY_CHARGING_STATUS` 1..5 枚举为临时规则；氛围灯色号→RGB 为临时色环近似未校色；HVAC 内循环 1/2 语义未硬映射；AQI 无换算；主屏 `CarTheme.lightColors` 为占位，日间对比度未定稿。
- 3D 单主光/自由镜头/充电不绕车仅 headless SwiftShader 验证，真车 WebGL2/KTX2、GPU 帧率、冷启、内存/温度未验；主屏日间蒙层 `DAY_SCRIM_ALPHA` 色值未实车校准。
- `am start --display 1 -S` 被 `DisplayControlPolicy` 拦 `result=102`，`move-stack` 回退约 5.1s 瞬态并重建 SR；安全层（倒车/告警/转向弹层）层级、叠层触摸穿透、开机自启/默认 HOME、重启权限保持、10m 长稳与息屏恢复均未验。
- overlay transfr 链接为短期地址（到 2026-12-27 10:03 北京时间），**长期 GitHub Release 链接待补**；拿到后替换本卡 §0 链接。
- 叠层新包重点未验：背景/背景元素/光效在实车 display 1 的像素/亮度层级、`clear` 后 gear/weather/energy/hvac 复位、`overlay_fps` 15s 周期日志实测、HDB 后 `base.apk` sha/lastUpdateTime 校验、`am display move-stack` 窗口校验均未实车。
