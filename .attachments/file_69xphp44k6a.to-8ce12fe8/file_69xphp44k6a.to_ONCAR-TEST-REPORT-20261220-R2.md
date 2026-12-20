# 实车测试报告（远端叠层 remote-ddcf13de 专项）· 2026-12-20

- 车机：`R3258H241597`（Android 12 / API 31，活跃 user 12，无 root / 无 car_service）
- 待测包：`com.avatar06.overlay` debug 0.1.0，`sr-overlay-proto-debug-20261220-remote-ddcf13de.apk`
  - 57,794 B，sha256 `ddcf13de7a00eff071c248209ee341ac3c2c66d178f6b8df75f3684eee817d3f`（本地与车上 `base.apk` 一致）
  - 安装路径 `/data/app/~~xaG6LZ9H_yDg90CPnEYmQA==/com.avatar06.overlay-pRPBloC7T5fMTXXAu1HYMw==/base.apk`，`lastUpdateTime=2026-12-20 10:12:21`
- 主屏包：`com.avatar06.overview` vc173 / 2.31.73（已装、运行中 PID 15699，`lastUpdateTime=2026-12-20 09:22:31`）；**按用户指示主屏 3.5–3.14 与主副屏联动本轮不测**。
- 范围：只验收远端屏 `display 1`（4032×284 @ 60Hz）叠层；红/黄/绿真实信号、天气、能耗、歌词等车端数据源均未接，3.2 等只验 SIM 渲染；真实信号列「未验」。

**结论：本轮不能给远端屏整体 PASS。**
**RGY 红绿灯修复、`clear` 全复位修复已实车验证通过**；3.1 / 3.3 / 3.4 通过；但 **3.14b `overlay_fps` 周期日志不达标（硬失败）**，**3.16 长稳的 fps 尾段判据不达标**，**3.15 息屏/亮屏日志证据不完整**（仅捕获到一次 pause，全程无 resume/loop_start 日志，且本车 `keyevent 26` 不能稳定触发真实息屏）。主屏与联动未测。

## 1. 总览

| 项 | 结果 | 一句话结论 |
|---|---|---|
| 安装 / 投屏 / 权限 | PASS（有操作坑） | 先 `force-stop` + `pm uninstall --user 12` 再 HDB 重装，hash/大小/时间均与发布一致；`am start` 后 `am display move-stack 1217630 1`，窗口实落 display 1 `4032×284` |
| 3.1 solid / hole / hide | **PASS** | 洞区 `220–803` 与 hide 逐像素差 0；`804–1042` 仅模式标 `bbox=(958,141,1040,204)` 未越 1042；solid 整屏不透明正式 UI；hide 原厂恢复 |
| 3.1 背景 / 背景元素 / 光效 | **夜间 PASS；日间偏弱（待确认）** | 夜间圆弧/涟漪、地平线光带、柔光、刻度清晰可见；日间正常亮度肉眼几乎不可见，放大后可辨淡色光斑/水平带 |
| 3.2 RGY 三态 | **PASS（SIM）** | 绿/黄/红均出环，环心/右缘符合口径；绿/红有数字 9，黄无数字；idle 直给三态均出环；无灯不落墨；真实信号未验 |
| 3.3 l3 组合态 | **PASS** | l3 压住 R/CHG/音乐；`l3` 图与叠加后图最大像素差仅 1 DN；过渡 350ms / 9 帧线性 α；`profile music + alert=true` 仍 l3 |
| 3.3b `clear` 复位 | **PASS** | `sim_clear` 将 gear/weather/energy/hvac/light/alert/charging/media/nav 全部复位；无 R、无 21° 旧预置残留；实车真实 25°/风量 3 仍正常显示 |
| 3.4 auto 日夜 | **PASS** | `MODE_NIGHT_YES(2)→night`、`NO(1)→day`；手动 day/night 覆盖与 auto 恢复均正常；日底 `#E8EAEE`，夜底含 `#0A0C10` |
| 3.14b `overlay_fps` 周期日志 | **FAIL** | 周期实测 **17.0s**（要求 14–16s）；周期样本全是 `probe=1`，`probe=0` 只在过渡短样本出现；`dropped_total` 持续上涨 |
| 3.15 息屏 / 亮屏 | **部分 / 证据不完整** | 仅 10:18:57 出现过一次 `pause reason=screen_off`；亮屏后时钟 10:18→10:19 恢复、无重复窗口；但**全程无 `resume`/`loop_start` 日志**，复测 `keyevent 26/223` 未触发 pause（仅 AP 休眠，display1 仍 ON） |
| 3.16 10 分钟长稳 | **进程/内存/窗口 PASS；fps 判据 FAIL** | 10m25s 进程 PID 14522 稳定、无崩溃/ANR、窗口 1 个叠层 + 1 个宿主 1×1、PSS 61,274→55,538 kB、温度 34.9→34.1℃；但 37 条周期样本尾段仍 `p95≈50.02 / max=66.67 / dropped_total=79→81` |
| 主屏 3.5–3.14 / 联动 | **本轮不测** | 按用户最新指示跳过；不写通过/失败 |

## 2. 安装与投屏实况

- 新包下载后本地校验：57,794 B，sha256 `ddcf13de…e817d3f`；为避免 HDB 覆盖假成功，先 `am force-stop --user 12 com.avatar06.overlay`、`pm uninstall --user 12 com.avatar06.overlay`，再 push 到 `/data/local/tmp/`，用 `CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 ... 12` 安装。
- 设备核对：`versionCode=1 / versionName=0.1.0 / lastUpdateTime=2026-12-20 10:12:21`；`pm path` 指向的 `base.apk` sha256 与发布完全一致。
- 权限：`SYSTEM_ALERT_WINDOW=allow`；`READ_LOGS granted=true, userId=12`。
- 启动路径：`am start --user 12 -n com.avatar06.overlay/.OverlayActivity` 生成 rootTaskId `1217630` → `am display move-stack 1217630 1`。
- 10:13:13.217 日志：`overlay_attach_ok display=1 size=4032x284`、`overlay_mode=hole display=1 display_real=4032x284 launch_path=am_start_display skin=day format=formal-ui`、`overlay_frame_loop_start target=24fps period_ms=41.667`。
- 窗口核对：`SR-Overlay-Proto` 窗口 `mDisplayId=1`、`ty=APPLICATION_OVERLAY`、`4032×284`、`mHaveFrame=true`、`mHasSurface=true`；另有 `OverlayActivity` 宿主窗 `1×1`，同属 `mDisplayId=1`。**这是 2 个窗口但不是重复叠层：真正的叠层只有 1 个，验收脚本须按 `ty=APPLICATION_OVERLAY` 计数，不能按包名窗口行数判重复。**

## 3. 分项结果

### 3.1 solid / hole / hide —— PASS

**hide**
- 10:13:47.711：`overlay_detach_ok display=1 reason=hide`；`r2_hide.png`（677,122 B）显示原厂远端屏完整恢复（地图/时钟/能耗/天气等原厂卡片均在）。

**solid**
- 10:13:49.986：`overlay_attach_ok` + `overlay_mode=solid ... skin=day format=formal-ui`；`r2_solid.png`（55,524 B）。
- 肉眼：整屏不透明浅底 + 完整正式 UI（`智能 SMART` 模式标、`AVATR 06`、能耗 `--`、曲线占位、时钟、天气、25° 气候、香氛/净化、AQI 等），洞区完全被底色覆盖，不见原厂车模/卡片。
- 统计：meanRGB≈[229.2, 231.4, 235.5]，unique colors=1235，min=10 / max=238；洞区 220–803 与 hide 基线不同像素 57,505 / 165,856（不透明覆盖成立）。

**hole 与 hide 基线逐像素对比**
- 可见 SR `x=220–803`：165,856 px，`diff>0=0`、`diff>4=0`、`max=0`、`mean=0` → **洞内零 ink，PASS**。
- `x=804–1042`：`diff>0=2092`、`diff>4=1762`、`max=208`、`bbox>4=(958,141,1040,204)` → 仅模式标，**未越 x=1042，PASS**。
- `x=1043–4032`：`diff>0=814,352`、`diff>4=756,423`、`max=238`、`mean=64.697` → 洞外正式信息层覆盖原厂卡片，PASS。
- `r2_hole_0..5.png` 6 帧互较：最大像素差 1 DN，单帧最大变化像素 1609（抗锯齿/动态细微差），无闪断/跳帧。边界为离散突变，无羽化（`r2_hole_boundary.png`）。
- 日间背景/光效：`r2_hole_0..5.png` 上半区近乎纯底色，背景 modal=(232,234,238)=#E8EAEE，淡染色约 -9 DN（如 (223,226,230)）；`r2_hole_right_amp.png` 8×偏差放大后可见淡青/黄光斑与底部水平带。
- 夜间背景/光效（`r2_auto_night.png` / `r2_stab2_end.png`）：深底上可见同心弧/涟漪、地平线光带、柔光场、刻度/光流等，层次清楚，**夜间达标**。日间弱可见性建议见第 5 节 P1。

### 3.2 RGY 三态 —— PASS（SIM 渲染）

- 修复点验证：idle/clear 后直接给 `light=green|yellow|red` 均能出环，日志出现 `ui_retarget effective=idle ... aLight=1.00`（清除后回 0.00），证明 `targetChanged` 重跑过渡生效；旧包“全无灯环”问题已解决。
- 三态实测（`r2_rgy_montage.png` / 原图）：
  - 绿：环+数字 `9`+下方「绿灯」，主色 `[10,111,92]`，彩色 ink 899 px，bbox `[759,51,802,118]`。
  - 黄：仅橙黄色环、**无数字**+「黄灯」，主色 `[183,121,31]`，包络 883 px，bbox `[760,51,801,118]`。
  - 红：环+数字 `9`+「红灯」，主色 `[179,38,30]`，包络 878 px，bbox `[760,51,801,118]`。
  - 三态环右缘最大 802，未越到 803；环心 `(781,72)` 不在环上（采样取环带）。
- idle 直给出环复验：`clear → light=yellow` 得 `r2_rgy_yellow_from_idle.png`（883 px、bbox `[760,51,801,118]`）；`clear → light=red` 得 `r2_rgy_red_from_idle.png`（878 px、同 bbox）；与连续切换一致。
- 无灯/清除：`r2_rgy_off.png`、`r2_after_rgy_clear.png` 彩色像素均为 0；`r2_after_rgy_clear.png` 与基础 idle 画面一致。
- 未验：真实车端红/黄/绿信号未接，本节仅 SIM；nav 态 RGY 未单独复测。

### 3.3 l3 组合态 & 优先级 —— PASS

- 10:17:00.662 `sim_clear` 回基础态；10:17:01.192 `sim_profile=alert` → `sim_apply profile=alert ... gear=D speed=0.0 drive=comfort ... light=0/-1 hvac=3/21.0 weather=小雨 energy=14.2 alert=true`；日志 `ui_transition from=idle to=l3 base=idle dur_ms=350 frames=9 delta_alpha_per_frame=0.1111`。
- `r2_l3_alert.png`（90,241 B）：洞内原厂车模可见，洞外仅保留常驻底色+光场，信息层/发丝线/红绿灯/时钟均收净。
- 叠加 `gear=R charging=true light=green light_sec=9 light_total=9`：仍 `alert=true`，`r2_l3_combined.png` 与 `r2_l3_alert.png` 逐像素最大差 **1 DN**、`diff>4=0` → **l3 压住 R/CHG/灯环**。
- `profile music + --ez alert true`：日志 `sim_profile=music`、`sim_apply profile=music ... media=true/true ... alert=true`、`ui_transition from=l3 to=l3 base=music dur_ms=350 frames=9 delta_alpha_per_frame=0.1111`；`r2_l3_music_alert.png` 与 l3 图最大差 1 DN → **l3 压住音乐/导航**，350ms 线性 α 过渡成立。

### 3.3b `clear` 复位 —— PASS

- 10:17:05.027 `sim_clear` 日志：
  `sim_clear gear=-- drive=unknown weather=-- energy=-- hvac=0/-- light=0/-1 alert=false charging=false media=false nav=false/idle (SIM 预置与锁全部复位到基础态)`
  同时 `ui_transition from=l3 to=idle base=idle dur_ms=350 frames=9 delta_alpha_per_frame=0.1111`。
- 界面 `r2_l3_cleared.png`：无大号 R、无「小雨」、能耗回 `--`、无旧预置 21°（HVAC 显示的是实车真实信号 `设定 25° / 风量 3`，香氛开/净化关）；原厂模式标 `智能 SMART` 恢复。
- 额外：`profile music` 预置组本身会把 gear=D、charging=false、light=3/9 设回默认，之后 `clear` 仍能回基础 idle，未卡旧 profile、无 locked 残留。界面里程 `13680.8km`、续航 `701→699km` 为持续变化的真实信号，不是预置残留。

### 3.4 auto 日夜 —— PASS

- `skin auto` + `cmd uimode night yes`：日志 `skin_update effective=night source=UiModeManager UiModeManager.getNightMode=2`，`skin_active=night/UiModeManager`；`r2_auto_night.png` 深底。
- `cmd uimode night no`：`effective=day ... getNightMode=1`、`skin_active=day/UiModeManager`；`r2_auto_day.png` 浅底。
- 手动 `skin night` → `mode=night effective=night source=manual`（`r2_manual_night.png`）；`skin day` → `[mode=day effective=day source=manual]`（`r2_manual_day.png`）；再 `skin auto` 恢复跟随 UiModeManager。
- 取色：`r2_auto_day.png` 主底色 (232,234,238)=#E8EAEE；`r2_auto_night.png` 出现 (10,12,16)=#0A0C10（180,086 px），另有原厂 SR 夜底 (8,10,11)=#080A0B（237,483 px，来自左半屏原厂画面），叠层夜底符合规格。
- 备注：长稳后系统自动处于夜间主题（`cmd uimode night` 返回 unknown），叠层 auto 跟随为 night（`r2_stab2_end.png` 深底正常）；后续测试均按当前 auto 状态运行。

### 3.14b `overlay_fps` 周期日志 —— FAIL

以 10:33:24–10:43:49 长稳窗口内连续采集的 `overlay-r2-stab2.log` 为准（窗口内 37 条 `overlay_fps`，首 10:33:33.781、末 10:43:46.813）：

- **周期 17.0s，不是 14–16s**：36 个间隔 min=16.978s / median=17.017s / max=17.589s，**0 个落在 14–16s**；与首轮 10:13–10:20 观测一致（如 10:13:30.503→10:13:47.503=17.000s）。根因特征明显：探针采 48 帧约 2.0s，之后又等 15s，循环变成 ~17s。
- **probe 标志语义反了**：窗口内 37 条全部 `probe=1`；`probe=0` 仅出现在模式/清除引起的 `overlay_frame_loop_start` 后立刻打印的短样本（例如 10:15:59.826 `frames=8 fps=24.00 ... probe=0`），不是周期样本。与卡要求「`probe=1` 仅启动预热，`probe=0` 为周期统计」相反。
- **p95 / max 判据失败**：窗口内 35/37 条 `p95_ms>50`（实测 50.01–50.08，仅超 0.01–0.08ms；另 1 条 66.64），30/37 条 `max_ms>58`（绝大多数 66.63–66.71，另 1 条 83.34 在按键事件附近）；`fps=23.90` / `avg_ms=41.85`。
- **dropped_total 持续增长**：窗口内 40 → 81（+41），30/37 窗口 `dropped_window>0`；窗口末三条：
  - `10:43:12.794 p95=50.02 max=66.67 dropped_window=1 dropped_total=79`
  - `10:43:29.795 p95=50.03 max=66.67 dropped_window=1 dropped_total=80`
  - `10:43:46.813 p95=50.02 max=66.67 dropped_window=1 dropped_total=81`
  - 全时段（10:13–10:44）`dropped_total` 已从 1 累积到 86；无清零语义。
- **另一个重要观察（平均出帧 ≠ 探针 fps）**：`frame_index` 窗口内 4206 → 6466（+2260 帧 / 613.0s = **3.69 fps 平均**），而每 2s 探针回报 23.90fps。全时段 frame_index 增长同样约 63 帧/17s（≈3.7fps）。说明除探针采样的 2s 外，叠层大部分时间是事件驱动/低帧率重绘，而非持续 24fps；`overlay_fps` 当前测到的是探针强制驱动窗口，不是稳态平均出帧。需确认动态背景是否本应常驻 24fps 动画；若是，则还有实际渲染循环未持续运行的问题。

### 3.15 息屏 / 亮屏 —— 部分验证 / 证据不完整

- 10:18:57.777 本会话唯一一次日志：`overlay_frame_loop_pause reason=screen_off`（此前执行过 `input keyevent 26` 序列）。
- 随后用 `input keyevent 224`（WAKEUP）唤醒（**本车第二次 `keyevent 26` 不会唤醒**，实测 `mWakefulness` 仍为 Asleep）：
  - `r2_after_screen_on.png`（10:18）→ `r2_wake_check.png`（10:19）时钟从 10:18 更新到 10:19，灯环/状态无残影、无黑屏；`dumpsys window windows` 仍仅 1 个 `APPLICATION_OVERLAY` + 1 个 1×1 宿主，无重复窗口。
  - 但**全程未出现 `overlay_frame_loop_resume` 或 `loop_start`**；且唤醒时出现两次 probe_start（10:18:56.442 与 10:19:01.779），10:19:03.752 打出一条 `frames=78 fps=23.88 p95=50.03 max=66.69 dropped_total=6 probe=1` 的混窗样本（把息屏前后的帧混在一起）。
- 复测不一致：
  - 首轮长稳脚本 10:24:39 `input keyevent 26`：`mWakefulness=Asleep`，但无 pause 日志，display1/probe 继续（10:24:45 probe_start、10:24:47 fps）；唤醒 224 后正常。
  - 二轮长稳 10:37:45 `input keyevent 26`、10:38:09 `input keyevent 223`（KEYCODE_SLEEP）：均为 `mWakefulness=Asleep`，`screenState=SCREEN_STATE_ON`、display1 `mState=ON`，**无 pause 日志**，叠层 fps 连续不断（`frame_index` 5147 等继续推进）；224 唤醒后 Awake。`input swipe` 被 `INJECT_EVENTS` 拒绝（非必要，未锁屏）。
- 结论：本车 `keyevent 26/223` 只让 AP 休眠，不能稳定让远端屏/中控真实息屏，因此不能可靠验收 `screen_off` 路径；观测到的一次 pause 后恢复画面正常，但缺 resume 日志、且唤醒首样本污染，**3.15 不能判 PASS**。

### 3.16 10 分钟长稳 —— 稳定性通过，fps 判据 FAIL

- 正式窗口：**10:33:24–10:43:49（10m25s）**，本地连续 logcat 全程存活（`overlay-r2-stab2.log`，31,542 B，实际覆盖到 10:44:49）；首轮 10:20:19–10:31:15（10m56s）亦佐证（首轮本地 logcat 进程 10:24:59 意外断开属主机侧采集问题，应用未亡，设备缓冲与 10:27/10:31 截图可证）。
- 进程：PID 14522，窗口结束 `ELAPSED=30:42`（自 10:13:13 attach 起未重启）；`pidof` 仍为 14522。
- 崩溃/ANR：`AndroidRuntime:E` 空、`logcat -b crash` 空，无 FATAL/ANR；`overlay-r2-stab2.log` 无异常栈。
- 窗口：起止均 `SR-Overlay-Proto` + `OverlayActivity(1×1)` 两个窗口、1 个 `APPLICATION_OVERLAY`，无重复窗口。
- 内存（窗口起止 `dumpsys meminfo`）：
  - 起：TOTAL PSS 61,274 kB / RSS 157,372 kB / SwapPSS 276 kB；Native PSS 18,348 / Dalvik PSS 5,035。
  - 止：TOTAL PSS 55,538 kB / RSS 154,592 kB / SwapPSS 268 kB；Native PSS 18,468（+120）/ Dalvik PSS 3,318（-1,717）。
  - 结论：PSS 下降 5,736 kB、RSS 下降 2,780 kB，Native 基本持平（+120 kB），无持续上涨。
- 温度：`thermal_zone0` 开始 34.871℃ → 结束 34.080℃（车机无电池服务：`dumpsys battery` level=0/temp=0，不能记电量）。
- 期间动作：10:35:26 `mode solid` → 10:35:29 `mode hole`（日志有 `overlay_mode=solid/hole why=requestMode`，`r2_stab2_after_mode.png` 正常，无残留）；10:37:45 `keyevent 26` → 10:37:51 `keyevent 224`（AP 休眠/唤醒，见 3.15 说明，未产生 pause/resume 日志）；10:38:09/10:38:17 复测 223/224 同样无 pause。首轮另做过 `light=green`（`r2_stability_light_green.png`，绿灯环+数字 9 正常）及 mode 切换、10:27/10:31 截图显示时钟正常推进。
- 画面末帧：`r2_stab2_end.png` 显示 10:43，夜间光效/时钟/能耗 `--`/气候/模式标均正常，无黑屏/残影/重复窗口。
- fps 判据：见 3.14b——窗口内 37 条全部 `probe=1`，周期 17.0s，尾段 `p95=50.02–50.03 / max=66.67 / dropped_total=79→81`，**不满足「尾段 p95≤50 / max≤58 / dropped_total=0」**；10 分钟内有效周期样本 37 条（因 17s 周期，非约 40 条）。因此 **3.16 的「无崩溃/无重复窗口/内存无持续上涨」通过，fps 指标不通过**。

## 4. 未验 / 未执行项

- 主屏 3.5–3.14、主副屏联动：**本轮不测**（按用户指示）。
- 真实车端红/黄/绿、天气、导航、充电、歌词等信号：未接，**未验**；3.2 只验 SIM。
- 3.15 真实中控/远端屏息屏再亮屏：本车 adb `keyevent 26/223` 无法稳定触发 display1 真实息屏，**需改用调试触发或实车中控物理息屏复测**；`resume` 日志缺失。
- 3.14c `profile chg` 独立态 / 导航基础态：未单独验（超出本轮主卡重点；l3 组合中已验优先级）。
- 测试卡 §4 回滚五步**未执行**：当前保留新包运行态（`mode=hole`、idle、无灯、auto/night，PID 14522，display1 唯一叠层）；仅清理了车机 `/data/local/tmp/sr-overlay-proto-debug-20261220-remote-ddcf13de.apk` 临时包，保留 `directinstallhdb.dex`。主屏 overview 未动。若需清场，按 §4 执行（先 hide → force-stop + appops default/撤销 READ_LOGS；是否退回旧包另行确认）。

## 5. 开发经验、根因分析与修复建议（独立节）

> 以下结合本项目车机/HMI 的既往开发经验给出，按优先级排序，供对方下一版直接改。

### P0-1 修 `overlay_fps` 采样器（3.14b / 3.16 的硬阻塞）

**根因（已由日志证实）**
1. 采样窗口 48 帧 @24fps≈2.0s，结束后又 `sleep(15s)`，所以相邻 `overlay_fps` 间隔恒定 ~17.0s（实测 min 16.978 / median 17.017 / max 17.589）；而卡要求记录间隔 14–16s。
2. `probe` 标志取反/语义错：周期样本全部 `probe=1`，只有 `overlay_frame_loop_start` 触发的 `frames=8` 短样本为 `probe=0`。短样本被当作“周期”混入统计。
3. `dropped_total` 是会话累计、跨模式切换/息屏恢复不清零；且把 60Hz 下一次 4×vsync（66.67ms）计为 drop。稳态每 30–60s 就有一次，10 分钟必然上涨（窗口内 40→81）。
4. 60Hz 屏上 24fps 不是整数分频：帧间隔天然在 33.33ms（2 vsync）与 50.0ms（3 vsync）间交替，p50≈50ms、p95≈50.0ms 本来就在阈值边上；任何一次主线程阻塞到第 4 个 vsync 就出 66.67ms，`max≤58`/`p95≤50` 没有工程余量。若严格按卡判，必须消除 4-vsync 掉帧并接受 p95 的 0.01–0.08ms 抖动（建议判据放宽到 p95≤52ms、max≤70ms 或按 1.5×period=62.5ms 定义 jank；至少把测量误差与真实掉帧分开）。
5. `frame_index` 在 613s 只涨 2260（≈3.69fps 平均），说明探针 2s 外叠层并未持续 24fps 出帧。若背景极光/光流本应常驻动画，这是另一个实际缺陷；若采用按需重绘，应把指标改为“稳态实际出帧”而不是“探针强制出帧”。

**建议改法**
- 调度器改为固定节拍：每 `t=0,15s,30s…` 触发一次采样；或用持续滑动窗口（ring buffer 保存最近 48 个帧间隔），每 15s 直接输出统计，不再“2s 采样 + 15s sleep”。用 `Handler.postAtTime` / `SystemClock.uptimeMillis` 对齐，输出加 `tick_ms`/`period_actual_ms`。
- 首次启动只发 1 条 `probe=1` 预热；之后周期样本统一 `probe=0`；过渡 `frames=8` 的短样本单独命名（如 `phase=transition` / `probe=warmup`），不要混入周期计数。
- `dropped` 分两套：`dropped_window` 用稳态阈值（>62.5ms 记 1 次 4-vsync 掉帧）；另记 `dropped_total_session` 与 `dropped_total_steady`（模式切换/亮屏后重置 steady）。任何 pause/resume/切模式都先清空探针累加器，禁止跨暂停窗口合并（本次 10:19:03 的 `frames=78` 就是混窗脏样本）。
- 性能上先做三件事再复测：① 把 `READ_LOGS`/`logcat` 解析（`veh_update pm25` 等每秒级事件）移出主线程，合批 invalidate；② 背景静态层（夜底、极光、地平线）预渲染缓存或按需重绘，动态层只更新变化区域；③ 检查 `onDraw`/shader/bitmap 分配，避免每帧建 Path/对象触发 GC；一次 4-vsync 就足以破坏 `max≤58`。
- 如果产品允许，显示端目标 24fps 可改为 20fps 或 30fps（60Hz 整数/半整数分频，帧间隔稳定），p95/max 判据会自然好看很多；若必须 24fps，则按 1.5×period 判 jank 并接受 50ms 的 p95。

### P0-2 息屏/亮屏状态机与可观测性（3.15）

- 本车实测 `input keyevent 26/223` 仅把 `mWakefulness` 置 Asleep，`screenState` 保持 `SCREEN_STATE_ON`、display1 `mState=ON`，大多数时候应用根本收不到真实 `ACTION_SCREEN_OFF`（所以无 pause）；`keyevent 26` 第二次也不唤醒，需 `keyevent 224` WAKEUP。仅一次在 10:18:57 捕到 `pause reason=screen_off`，且唤醒后**没有 `resume`/`loop_start` 日志**。
- 建议：在 Service 注册 `ACTION_SCREEN_OFF` / `ACTION_SCREEN_ON` / `ACTION_USER_PRESENT`，并检查 `PowerManager.isInteractive()`；状态切换时打明确日志：
  - `overlay_frame_loop_pause reason=screen_off uptime=... probe_cancelled=true`
  - `overlay_frame_loop_resume reason=screen_on paused_ms=... frame_index=...`
  - 暂停时 `removeCallbacks` 并置 `paused=true`，恢复时重启 Choreographer 循环、重置探针窗口（防止混窗 `frames=78`）。
- 为验收提供确定性调试入口（例如 `--es debug_loop pause|resume` 或 `--es test_screen_off true`），避开中控电源策略；测试卡应写明「真实中控/远端屏息屏，或调试触发；唤醒用 224；不要拿 `keyevent 26` 当可靠息屏」。
- 另外：本车 `input swipe` 会报 `SecurityException: INJECT_EVENTS`，验证脚本不要依赖 swipe 解锁。

### P1-1 日间背景/光效可见性

- 夜间 `r2_auto_night.png` / `r2_stab2_end.png` 的光效层次已经很好；但日间正常亮度下 `x≥1042` 上半区几乎纯 #E8EAEE（标准差≈0.1），仅有 ≤9 DN 的淡染色，肉眼基本看不出光斑/极光/光带，与「背景元素+光效可见」有观感差距。
- 建议在日间主题把光效/曲线/发丝线的不透明度提高约 2–3 倍，或改用低饱和青灰/深蓝墨色（而不是白色叠加）做日间可见层；保持低饱和高级绿只作环境色、与白色不透明度同一明度维度，不做大面积填充；务必保持裁剪逻辑（效果仅 `x≥1042`，模式标 958–1042，洞内 220–803 零 ink）。建议给自动化脚本加一条量化：日间 `x≥1042` 区域内与底色的像素差 ≥6 DN 的像素占比阈值，避免靠肉眼争议。
- 夜间左半原厂 SR 与右叠层在 x≈1042 处存在明显明暗硬缝（功能允许、规格无羽化），若要进一步高级感，可在叠层最左 1–2px 用与当前主题一致的基底色过渡，但不得向左侵入 804–1042 模式标区。

### P1-2 profile / clear 语义与测试口径

- 本次 `clear` 全复位修复确认有效（gear/weather/energy/hvac/light 全部回空/默认），实车真实 HVAC `25°/风量3` 仍显示是正确行为；上一轮残留的旧预置 `21°` 已消失。
- 建议日志拆开 `sim_clear` 与 `veh_*` 真实信号字段，或在清场截图脚本里只断言「非实车预置字段为空/默认」，避免把实车 25°/风量3 误判成 clear 残留。`sim_clear` 可追加 `locked_keys=0 preset_frames=0`。
- 注意 `profile music/alert` 是预置组：`profile music` 会把 gear 置 D、charging=false、light=3/9（本次观测），会覆盖之前 `gear=R/charging=true`；测试卡应注明「profile 预设会重置底层字段，验证 l3 优先级时按最后一次 profile 的预置值理解」。或者拆成 `profile`（仅切基础视图）与 `sim preset`（注值）两套 API，减少歧义。

### P1-3 RGY 自动验收口径

- 本次绿/黄/红环几何、数字规则、无灯空白均符合，自动化脚本建议固定检查：彩色 mask bbox 右缘 ≤802、绿色存在数字与「绿灯」、黄色无数字且主色 hue 在橙黄区、红色存在数字；**取色请采环带像素（如半径范围内）而非 `(781,72)` 中心**，因为环心是背景色（本次 center 采样给出背景色属于正常几何）。黄灯颜色实测偏橙黄 `[183,121,31]`，若设计期望纯黄可微调 hue；只要验收以目视/色相约 35–50° 判黄即可，不要用简单 R>G 阈值把黄判成红。

### P2 脚本 / 测试卡 / 采集工具经验

1. **HDB 假成功**：`DirectInstallHdb5` 返回四行不等于覆盖成功；本轮先 `force-stop` + `pm uninstall --user 12` 再装，并核对 `base.apk` sha256 + `lastUpdateTime`。脚本必须做这两项强校验。
2. **投屏假成功**：`am start --display 1 -S` rc=0 无任务；必须 `move-stack <rootTaskId> 1` 后查窗口 `mDisplayId=1 / ty=APPLICATION_OVERLAY / 4032×284 / mHaveFrame=true / mHasSurface=true`。本次手工路径日志 `launch_path=am_start_display`（实际仍是 move-stack），若测试卡脚本依赖日志里的 `launch_path=move_stack`，请对齐字段或不要拿该字段当唯一证据。
3. **窗口数判重**：包名会匹配到 2 个窗口（`SR-Overlay-Proto` + 1×1 `OverlayActivity` 宿主），正确判据是「`ty=APPLICATION_OVERLAY` 且尺寸 4032×284 的窗口数 == 1」。我们的采集脚本按包名计数得到 2，复核后确认不是重复窗口。
4. **车机 logcat 缓冲很小**：主日志被 `VEHICLE_SIGNAL` 大量错误刷屏，`logcat -d -s SrOverlayProto:I` 只剩最近 9 行（约 8 秒）；长稳必须用主机侧流式 `adb logcat > 文件` 并带 watchdog/自动重连。首轮本地 logcat 在 10:24:59 断过一次（应用无异常，10:27/10:31 截图时钟仍推进），因此二轮重跑了 10m25s 完整流式采集；测试脚本应监控采集进程存活与文件心跳，避免再次出现 6 分钟日志空窗。
5. **车机无电池状态**：`dumpsys battery` 返回 level=0 / temperature=0（present=false），3.16 记录温度请用 `/sys/class/thermal/thermal_zone0/temp`（本次 34.9→34.1℃），不要写电量 0% 误判低电。
6. **固定等待改事件驱动**：广播 350–450ms 等待截屏在本轮够用，但更稳的是 `logcat` 等 `ui_transition` / `ui_retarget` / `overlay_mode=` 关键行再截图；`clear` 后还要确认 `sim_clear` 行。
7. **主屏不要动**：本轮只做 overlay；主屏 vc173 保持已装运行（PID 15699），未执行 force-stop/appops 修改，避免干扰后续主屏线。

### 建议复测范围（最小闭环）

- P0 修完 `overlay_fps` 调度/标志/drop 计数 + `resume` 日志/调试暂停入口后，只需复测 **3.14b、3.15、3.16**（10 分钟）；3.1 / 3.2 / 3.3b / 3.4 已通过的证据可沿用，除非顺带改了日夜主题或绘制裁剪。
- 复测通过条件建议明确为：3.14b 连续 ≥4 条间隔 14–16s、周期样本 `probe=0`；3.16 尾段 `dropped_window` 连续 0（`dropped_total_steady=0`）、p95/max 判据按放宽后的口径或消除 4-vsync；3.15 用调试触发或真实息屏得到完整 pause→resume→时钟/灯环刷新日志。之后再排主屏 vc173 与联动。

## 6. 证据索引（本目录 `oncar-overlay-r2`）

- 安装 / 权限 / 基线：`baseline_r2.txt`、`sr-overlay-proto-debug-20261220-remote-ddcf13de.apk`（本地留档；车机临时包已删）
- 3.1：`r2_hide.png`、`r2_solid.png`、`r2_hole_initial.png`、`r2_hole_0..5.png`、`r2_hole_boundary.png`、`r2_hole_right_enh.png`、`r2_hole_right_amp.png`
- 3.2：`r2_rgy_idle_clear.png`、`r2_rgy_green.png`、`r2_rgy_yellow.png`、`r2_rgy_red.png`、`r2_rgy_off.png`、`r2_rgy_yellow_from_idle.png`、`r2_rgy_red_from_idle.png`、`r2_after_rgy_clear.png`、`r2_rgy_montage.png`、`r2_rgy_*_crop.png`
- 3.3 / 3.3b：`r2_l3_alert.png`、`r2_l3_combined.png`、`r2_l3_music_alert.png`、`r2_l3_cleared.png`
- 3.4：`r2_auto_night.png`、`r2_auto_day.png`、`r2_manual_night.png`、`r2_manual_day.png`
- 3.14b / 3.15 / 3.16：`overlay-r2.log`（10:13–10:24:59 主机流式原始日志）、`overlay-r2-stab2.log`（10:33–10:44 第二轮完整长稳流式日志）、`r2_metrics.json`、`analyze_r2.py`、`stability2_summary.txt`、`summarize_stability2.py`、`stability2_timeline.txt`、`stability2_mem_start.txt`、`stability2_mem_end.txt`、`stability2_windows_start.txt`、`stability2_windows_end.txt`、`stability2_proc_end.txt`、`stability2_crashbuf_end.txt`、`stability2_androidruntime_end.txt`、`stability_run.ps1`、`r2_after_screen_on.png`、`r2_wake_check.png`、`r2_stability_light_green.png`、`r2_stability_end.png`、`r2_stab2_start.png`、`r2_stab2_after_mode.png`、`r2_stab2_after_screen_on.png`、`r2_stab2_after_223_224.png`、`r2_stab2_end.png`
- 时间：2026-12-20（北京时间）；采集 adb `C:\Android\sdk\platform-tools\adb.exe`