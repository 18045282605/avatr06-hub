# 远端屏候选包实车测试报告（R3）· 2026-12-20

- 车机：`R3258H241597`，Android 12 / API 31，当前用户 `12`；远端屏 `display 1` = `cluster_panel` 4032×284 @ 60Hz；主屏 `display 0` 2560×1440。
- 测试对象：`sr-overlay-proto-debug-20261220-pr30-candidate.apk`，**65,986 B**，sha256 `65b40751b1bdc6b1fa9936d4870896317b01d9ed35808c0ae2196a1215611fb6`。
- 依据：PR #28 试车卡（head `ab11e4d47d4bfe2191d555dde154ec567ec2c9dd`）66 条（E01–E37 / F01–F29）；PR #30 元素总表（head `2f7a290`）。
- 范围：**只验证远端屏 display 1 的元素/特效是否齐全**。主屏、联动、10 分钟长稳本轮不测，不作结论。候选包未实车，本轮实车结果仅针对该候选包，**不是最终包**。
- 实车完成时间：2026-12-20 13:49（北京时间）；报告生成：2026-12-20。

## 0. 结论摘要

**66 条：PASS 57 / 差异 6 / FAIL 2 / 未验 1。**

| 类别 | 结论 |
|---|---|
| 通过（57） | 基础版式、时钟/歌词/导航/天气/气候/空气组、RGY 三态、模式/特殊态收净、速度线、发丝线断槽、昼夜 auto/manual、氛围染色、驾驶模式切换色晕、闪电、沉浸氛围层、上电序列存在性等 |
| 差异（6） | E02（idle 副行缺日期；profile=nav 演示旧日期）、E03（y71 微标未出现）、E12（箭头 x 偏右约 127px；1200 m 未按距离分级）、F14（发丝光晕半径约 ±50px，大于卡面 27px）、F23（上电文字压底层时钟/问候）、F28（日间遮挡压暗低于 0.90±0.03，约 0.79–0.90） |
| FAIL（2） | **E19 R 档**：大字 R/缓行提示叠在时钟数字上，且缺 20/71 微标 R；**F19**：3.6s / .74±.26 呼吸未实现（代码实为 15s / .92±.08 极弱 aura） |
| 未验（1） | E25 语音助手：候选包无触发口/无实现，全程未出现，待定 |

**一句话**：P0 六项的主体效果在车可见（沉浸氛围、日间背景、占位曲线删除、接缝 #E8EAEE、模式切换光晕、上电/READY/挂挡），但 **E19 R 档叠字与 F19 呼吸参数** 是明确阻塞项；另有 6 项差异需修/裁。**不建议把本候选包直接升为最终包。**

## 1. 安装、投屏与回滚

- **安装**：HDB 直装 `DirectInstallHdb5 … 12`；`pm path` 指向 `base.apk` 校验 sha256 与候选包一致、大小 65,986 B、`lastUpdateTime=2026-12-20 13:23:37`、`versionCode=1 / versionName=0.1.0`。覆盖装后重设 `SYSTEM_ALERT_WINDOW allow`、`READ_LOGS grant`。
- **投屏**：`am start --user 12 ... --es launch_path move_stack` + `am display move-stack 1217806 1`；窗口核验：`display 1`、`ty=APPLICATION_OVERLAY`、4032×284、进程 27672、`Window{faed871 u12 SR-Overlay-Proto}`（宿主 1×1 窗同在 display 1）。
- **控制通道**：`am broadcast --user 12 -n com.avatar06.overlay/.ControlReceiver -a com.avatar06.overlay.SIM|CONTROL ...` **必须显式组件**；不加组件返回 `result=0` 但实际不响应。本轮全部截图用显式组件重拍/覆盖。
- **日志**：`r3-logcat.log`。`overlay_fps frames=49 fps=23.90 avg_ms=41.84 p50_ms=49.96 p95_ms=50.02 max_ms=50.05 dropped=0 target=24fps`（仅记录，不作为本轮验收项）。
- **SIM 口径**：本轮元素用 `SIM` 注入模拟（真车 RGY/天气/能耗等未全接）。`clear=true` 会忽略同次 intent 其它 extras，且 30ms 内真实车端信号会回填 `gear=P/speed=0/drive=smart/tempL/R=25/fan=3/pm25=7/ambient theme=3/odo/ready=true`；`clear` 后 `ready` 从 false→true 会额外触发一次上电序列（见 F23、开发建议）。`nav_remain` 单位秒；`ambient_bright` 0–100；`light=yellow` 无数字、green/red 有倒计时。
- **试车卡 §4 回滚**：已执行 1–4 步——`mode=hide` 广播返回成功 → `am force-stop --user 12 com.avatar06.overlay` → `appops SYSTEM_ALERT_WINDOW default` → `pm revoke READ_LOGS`（`READ_LOGS granted=false, userId=12`）→ 删手机临时包 `/data/local/tmp/sr-overlay-proto-debug-20261220-pr30-candidate.apk` → 恢复 `cmd uimode night no`。最终 `ps`/`dumpsys window` 无 avatar06.overlay 进程/窗口；`r3_after_rollback.png` 显示原厂 SR 画面正常。**第 5 步（回退旧包）未执行**：本地未留旧 `remote-ddcf13de` 包，且用户未要求恢复旧版；候选包仍处于已安装但无悬浮权限/已停进程状态，可随时重开权限复测。

## 2. 元素清单 E01–E37（37 条）

| ID | 项 | 期望（卡） | 实测 | 判定 | 证据 |
|---|---|---|---|---|---|
| E01 | 时间 hh:mm | 居中 2537 / 基线 152 / 100px；T0 与导航态正确 | bbox `2417–2660×77–152`，中心 2538.5≈2537，底 152；idle 13:40 与 nav 13:40 一致，不缺字/不裁切 | PASS | `r3_03n_idle_night.png`、`r3_92e_nav_eta_nosub.png`、`r3_metrics.txt` |
| E02 | 时间副行 | 居中 2537 / 基线 220 / 25px；idle 问候/日期、导航中/ETA 正确 | 中心 2537、底 221；**idle 仅「下午好」无日期**；自注 `nav_remain=720` 显示「12月20日 周日 · 预计 13:52 到达」正确；`profile=nav` 默认演示仍为「12月18日 周五 · 预计 21:58 到达」（旧日期） | 差异 | `r3_02hole_night_clear.png`、`r3_92b_nav_eta.png`、`r3_92e_nav_eta_nosub.png`、`r3_90_nav_profile.png` |
| E03 | 模式标 | 右对齐 1042；中基 172 / 英 204 / 微标 71，完整不越 1042 | 中 `972–1039×142–174`，英 `958–1038×192–203`，右对齐 ≤1042；**y71 微标未见**（`micro_top=None`，idle/day/R 多帧复现） | 差异 | `r3_crop_mode_micro_idle.png`、`r3_crop_mode_micro_now.png`、`r3_metrics.txt` |
| E04 | AVATR 06 品牌标 | x1236 / 基线 74 / 15px / 字距 .42 / 次色 | bbox `1239–1356×62–73`（起笔≈1236、底 73≈基线 74），字距/次色目视符合 | PASS | `r3_03n_idle_night.png`、`r3_metrics.txt` |
| E05 | 能耗标签/数值/单位 | 1235/1285/1357 起，20/34/16px；真实值或 `--` | 三列 runs `1236–1273 / 1287–1316 / 1358–1441`，y99–117；有值/`--` 均正常 | PASS | `r3_60_energy_value.png`、`r3_metrics.txt` |
| E06 | 能耗曲线 | x1235–1496、y180–208、线宽 2.2；真实序列/占位 | 真实序列曲线 bbox `1234–1496×179–208` 吻合；无 series 时 y180–210 与 idle diff>6=0，**无占位曲线、无「曲线占位」文字** | PASS | `r3_61_energy_series.png`、`r3_crop_speed0.png`、`r3_metrics.txt` |
| E07 | 能耗 footer | x1235 / 基线 232 / 16px；光斑 1235–1496 y210–224；无「曲线占位」 | footer bbox `1236–1450×218–233`（底 233≈232），光斑可见；无「曲线占位」；clear 后能耗/天气 `--`，真实里程/续航回填正常 | PASS | `r3_03n_idle_night.png`、`r3_crop_speed0.png`、`r3_metrics.txt` |
| E08 | 歌词主句 104 | 居中 2537 / 基线 152 / 104px；translateY 8→0/360ms | bbox `2117–2955×63–159`，中心 2536≈2537，底 159；字号/居中正常；360ms 过渡未逐帧单独计时 | PASS | `r3_80_music_profile.png`、`r3_sheet_media.png`、`r3_metrics.txt` |
| E09 | 下一句歌词 34 | 居中 2537 / 基线 210 / 34px / 次色 | bbox `2415–2657×181–212`，中心 2536，底 212≈210，次色 | PASS | `r3_80_music_profile.png`、`r3_metrics.txt` |
| E10 | 歌名 | x3120 / 基线 74 / 22px / 字距 .04 / 限宽 330 | 歌名列 `3121–3212`（整行 `3121–3291×57–75`），底 75≈74，限宽内 | PASS | `r3_81_music_custom.png`、`r3_crop_song.png`、`r3_metrics.txt` |
| E11 | 歌手 | 歌名宽+12 / 基线 74 / 16px / 次色×.85；宽<3440 才画 | 歌手列 `3227–3291`，与歌名间距 15px≈12，整行右缘 3291<3440，可见 | PASS | `r3_81_music_custom.png`、`r3_crop_song.png`、`r3_metrics.txt` |
| E12 | 导航指令槽 | bbox `[1553,56,1870,158]`；箭头 1578–1622/82–150；`m` 1870 右/152/20；距离等级按表 | 外框 `1555–1868×57–152` 吻合；列 runs：微标 1555–1672、箭头 **1705–1731**、距离 1752–1868；180 m 与 **1200 m 均显示后缀 m**，未见 km/分级 | 差异 | `r3_92c_nav_1200m.png`、`r3_92e_nav_eta_nosub.png`、`r3_sheet_nav.png`、`r3_metrics.txt` |
| E13 | 微地图 | bbox `[1895,74,2299,208]`（406×135）；网格/静态路线/起终点 | 导航图可见网格 + 静态折线路径 + 起终点圆点，约 x1895–2300 y74–209；差分会混入发丝线槽，bbox 作近似 | PASS | `r3_90_nav_profile.png`、`r3_92c_nav_1200m.png`、`r3_sheet_nav.png` |
| E14 | 导引（三条/一条） | 导航/共存 `[313,48,812,85]`；音乐 `[424,48,624,86]` | 音乐单条弯箭 `436–613×48–84`（阈值>1，规格 429–620×49–83）；导航/巡航三折箭 `319–739×48–85`；左端渐隐，位于车顶上方白区 | PASS | `r3_sheet_left_guides.png`、`r3_sheet_nav.png`、`r3_metrics.txt` |
| E15 | 天气 W2 | bbox `[3121,87,3414,221]`；图标 3120/80；天况名 3168/116/34；温度 3121/220/34；区间 3212/220/20 | 晴/小雨/雪三态均显示图标+天况名+温度+区间；小雨副行「下午好·雨天 18°·注意湿滑」；区间 `最低 8° · 最高 21°` 可见 | PASS | `r3_50_weather_sunny.png`、`r3_51_weather_rain.png`、`r3_52_weather_snow.png`、`r3_sheet_weather.png` |
| E16 | 气候组 | bbox `[3481,92,3683,151]`；设定/风量/5 柱 x3591+20i w12 底 151 | 注入 22.5/24/fan5 → 「设定 23° / 风量 5」+ 五柱；基线真实值「设定 25°/风量 3」；位置/柱形目视符合 | PASS | `r3_70_hvac_air_on.png`、`r3_71_hvac_air_off.png`、`r3_sheet_hvac.png` |
| E17 | 空气组 | bbox `[3721,97,3943,231]`；香氛/净化/AQI 轨/读数/等级；缺数 `--` | on：香氛开/净化开 + AQI 35 优；off：香氛关/净化关 + AQI 155 中度；导航/音乐 profile 下空气显示「未接」；PM2.5 仅信号点、无独立数字 | PASS | `r3_70_hvac_air_on.png`、`r3_71_hvac_air_off.png`、`r3_sheet_hvac.png` |
| E18 | 红绿灯 RGY | 环心 781,72；右缘 802；标签基 117；绿/红有数字、黄无；idle 直给 light= 出环 | day 三色核心环 bbox 均 `760–801×51–92`，环心 `780.5,71.5`≈781,72；含标签 `760–801×51–118`；night 辉光右到 802；绿 9/红 12 有数字、黄无数字；off 全消；idle 直接 `light=green` 出环，日志 `sim_apply light=3`→`ui_retarget aLight=1.00` | PASS | `r3_40_light_green.png`、`r3_41_light_yellow.png`、`r3_42_light_red.png`、`r3_43_light_off.png`、`r3_40n_light_green_night.png`、`r3_sheet_rgy_crop.png` |
| E19 | R 档大字 R + 缓行提示 + 微标 R | 提示 2537/96/25；R 2537/152/88 medium，scale .94→1；微标 R 20/71 | **FAIL**：大字 R 与「缓行，不争这一刻」叠在仍可见的时钟数字「13:31/13:37」上；左上仍见压暗的「智能」，**无 20/71 微标 R**；READY 已隐藏；四种进入法（gear=R、profile=r、clear 后 gear=R、等待 2s）均复现 | **FAIL** | `r3_21_gear_R.png`、`r3_21b_profile_r.png`、`r3_21c_gearR_t2.png`、`r3_21d_gearR_from_clear.png`、`r3_sheet_R.png` |
| E20 | 沉浸式态 | 仅留当前句歌词 + 发丝线，其余收净；记录是否含 F26 | `profile=imm` 只保留当前句歌词 + 发丝线，其余层收净；**含 F26 氛围层**（地轨光晕 + 粒子点可见） | PASS | `r3_82_immersive.png`、`r3_sheet_media.png` |
| E21 | 充电态 CHG | 信息层/发丝线/灯环收净，仅底色+光场 | 全收净；220–802 对 hide diff>0=0；仅底色+光场 | PASS | `r3_100_charging.png`、`r3_metrics.txt` |
| E22 | L3 告警态 | 全层收净（含 SR 复合元素与发丝线），仅底色+光场；不压 SR | 全收净；220–802 对 hide diff>0=0；RGY/发丝线/文字均无；`alert=false` 恢复 | PASS | `r3_101_alert_l3.png`、`r3_102_alert_off.png`、`r3_metrics.txt` |
| E23 | 日夜皮 auto/manual | auto YES→night、NO→day；手动优先；夜底 #0A0C10 / 日底 #E8EAEE | `skin=auto` 默认 night；`cmd uimode night yes`→night（夜底 [10,12,16]）；`no`→day（seam [232,234,238]）；系统 night=yes 下手动 `skin=day` 仍 day；测试后已恢复 `Night mode: no` | PASS | `r3_110_auto_night.png`、`r3_111_auto_day.png`、`r3_112_manual_day_under_night.png`、`r3-logcat.log` |
| E24 | 缺数占位 `--` | NaN/未接显示 `--`，不显示 0/NaN/null | 能耗/天气/温度区间/挡位/车速等缺数均显示 `--`；未观察到 `0`/`NaN`/`null` 误显；clear 后部分字段由真实车端信号回填属预期 | PASS | `r3_02hole_night_clear.png`、`r3_crop_speed0.png`、`r3_95_speed60.png` |
| E25 | 语音助手 | 待定：记录是否纳入及实际显示 | 候选包无语音助手 SIM/控制字段，代码扫描未见在听/应答/波形柱渲染；全程未出现 | 未验（候选包未纳入/无触发口） | `dexdump.txt` 字符串/方法扫描；全量截图 |
| E26 | 音乐封面 | 不做：核对不出现 | 音乐/沉浸/plain 均无封面，仅歌词与右翼歌名/歌手 | PASS | `r3_80_music_profile.png`、`r3_82_immersive.png`、`r3_83_music_plain.png`、`r3_sheet_media.png` |
| E27 | 音乐进度/时间码/电平柱 | 不做：核对不出现 | 均无进度条、时间码、电平柱 | PASS | `r3_80_music_profile.png`、`r3_83_music_plain.png`、`r3_sheet_media.png` |
| E28 | 车速读数 | 不做：叠层不画车速，原车 SR 可见 | speed 60/120 仅速度线 + 发丝光晕变化，无数字车速 | PASS | `r3_95_speed60.png`、`r3_96_speed120.png`、`r3_crop_speed120.png` |
| E29 | 原车挡位仪表 | 不做：叠层不画，原车 SR 自带 | 未画原车 P/R/D 整套仪表；叠层仅按 F25 画自己的小挡位标 | PASS | `r3_22_gear_D.png`、`r3_23_gear_P.png`、`r3_crop_speed0.png` |
| E30 | TSR 限速 | 仅信号：无坐标、无 UI（确认不出现） | 无 TSR 渲染代码/无触发口，画面未出现 | PASS（仅信号，确认不出现） | `dexdump.txt`；`r3_130_signals_on.png`、`r3_131_signals_off.png` |
| E31 | 刹车相关指示 | 不做：确认不出现 | 无渲染，画面未出现 | PASS | `dexdump.txt`；`r3_130_signals_on.png` |
| E32 | 转向/双闪 | 仅信号：无坐标、无 UI（确认不出现） | 注入 `turn_left/right/hazard=true` 相对 off 仅背景光流差分（y132–171，2889px，max11），无任何 UI/文字 | PASS（仅信号，确认不出现） | `r3_130_signals_on.png`、`r3_131_signals_off.png` |
| E33 | ACC/NCA/ADAS 小标 | 仅信号：无坐标、无 UI（确认不出现） | 注入 `nca/acc=true` 无 UI，仅背景光动效 | PASS（仅信号，确认不出现） | `r3_130_signals_on.png`、`r3_131_signals_off.png` |
| E34 | DMS 驾驶员监测 | 仅信号：无坐标、无 UI（确认不出现） | 代码扫描无渲染入口，画面未出现 | PASS（仅信号，确认不出现） | `dexdump.txt`；全量截图 |
| E35 | 车门/近光/充电读取 | 仅信号：无坐标、无 UI（确认不出现） | 除充电态整体收净外无门/近光等 UI；代码无渲染 | PASS（仅信号，确认不出现） | `dexdump.txt`；`r3_100_charging.png` |
| E36 | 接管请求 | 仅信号：无坐标、无 UI（确认不出现） | 代码无渲染入口，未出现 | PASS（仅信号，确认不出现） | `dexdump.txt`；`r3_101_alert_l3.png` |
| E37 | 跟车时距 | 仅信号：无坐标、无 UI（确认不出现） | 代码无渲染入口，未出现 | PASS（仅信号，确认不出现） | `dexdump.txt`；全量截图 |

## 3. 特效清单 F01–F29（29 条）

| ID | 项 | 期望（卡） | 实测 | 判定 | 证据 |
|---|---|---|---|---|---|
| F01 | z0 夜/日底色 | 夜 #0A0C10、日 #E8EAEE，全高覆盖 | 夜角点 `1045,y5` 与 `y280` 均 [10,12,16]=#0A0C10；日 seam x803–1043 全 [232,234,238]=#E8EAEE；solid 整屏不透底、无原车透出，全高覆盖 | PASS | `r3_03n_idle_night.png`、`r3_04_hole_day_clear.png`、`r3_03_solid_night.png`、`r3_05_solid_day.png`、`r3_metrics.txt` |
| F02 | z0 氛围灯低α染底 | 夜 ≤5% / 日 ≤3.5%；记录是否校色 | night col16/b100：角点 [10,12,16]→[19,24,21]，x2000y5 [15,18,24]→[24,30,29]；day x2000y5 [208,216,223]→[205,217,225]、角点 [232,234,238]→[228,235,239]；与 ≤5%/≤3.5% 同量级；HSV 临时近似、未做屏幕校色；bright=1 时仅 1% 几乎不可见（非未生效） | PASS | `r3_120_amb_base.png`、`r3_122_amb_col16_b100.png`、`r3_124_day_amb_col16_b100.png`、`r3_metrics.txt` |
| F03 | z0 三道极光 | 3 道；夜 α .090–.110；日明显可见（P0-2） | 夜/日均可见 3 道极光；x1500–2500 均值：夜 y80=29.6 vs y10=18.3，日 y80=204.3 vs y10=217.9（≈14DN 偏差）；日可见性过线，但观感偏雾（见 F21） | PASS | `r3_03n_idle_night.png`、`r3_04_hole_day_clear.png`、`r3_crop_solid_left_night.png`、`r3_metrics.txt` |
| F04 | z0 地平线光带 | 柔光 (2537,190,1450×26)+亮线 y187.5–189.5；夜/日可见 | y187–189 出现独立亮线（夜 y188=46 vs 邻域 31；日 y188=183 vs 197）+ y190 柔光带；与 y172 发丝线分层可辨 | PASS | `r3_03n_idle_night.png`、`r3_04_hole_day_clear.png`；逐行剖面见 F04/F13 复算 |
| F05 | z0 湿地面镜像 | y192–284 渐变 + 2 柔光 + 4 湿纹；夜/日可见 | y192–284 渐亮/渐变可见；夜 y195=42.1→y270=14.9，日 y195=187.8→y270=218.6；湿纹/柔光目视可见（未逐条计数） | PASS | `r3_03n_idle_night.png`、`r3_04_hole_day_clear.png`、`r3_metrics.txt` |
| F06 | z0 柔光场 | drawSoftGlow 椭圆径向渐变；夜/日可见 | 舞台/地平/镜像柔光场夜/日都可见，径向过渡自然；α 未逐椭圆量 | PASS | `r3_03n_idle_night.png`、`r3_04_hole_day_clear.png`、`r3_03_solid_night.png` |
| F07 | z1 量程刻度 | x1496–2536、步长 40、底线 y171、短 7/长 14；夜白 11%/22%，日可读 | 刻度峰 x=1496,1536,1576…步长 40，共 27 个到约 2536，底线 y171；短/长交替目视可见；日间可读 | PASS | `r3_101_alert_l3.png` 背景、`r3_metrics.txt` |
| F08 | z1 光流 | 2 条带 y132/168、高 4、宽 440、120px/s；夜 .11，日可见 | 两帧差分主带在 y132–171，夜/日均可见流动；带高/宽/速度未逐秒计量（定性） | PASS | `r3_02b_hole_night_clear_t1.png`、`r3_04b_hole_day_clear_t1.png`、`r3_metrics.txt` |
| F09 | z1 光斑 | 4 处椭圆；夜 .055–.09，日可见 | 4 处椭圆光斑夜/日可见（定性，α 未逐点量） | PASS | `r3_03n_idle_night.png`、`r3_04_hole_day_clear.png`、`r3_sheet_modes_full.png` |
| F10 | z1 模式涟漪 | 中心 (2537,132) rx260/430/620 ry58/96/136；记录旧环心口径 | 中心 (2537,132) 同心椭圆舞台涟漪可见；几何/α 未逐项复算（定性） | PASS | `r3_03n_idle_night.png`、`r3_04_hole_day_clear.png`、`r3_crop_speed0.png` |
| F11 | z1 速度线 | 5 条 y=80+32i，长 420+80i；speed≥20 渐显 | speed60/120 在 y=80,112,144,176,208 出现 5 条速度线，自 x≈1050 渐隐起至右侧渐隐；speed120 各行 diff>2 像素 602/688/2517/2511/2509，线段明显强于 speed60；speed<20 无 | PASS | `r3_95_speed60.png`、`r3_96_speed120.png`、`r3_crop_speed120.png` |
| F12 | z1 闪电 | 按规格/候选核对事件触发、布局、时长；无则缺失 | `sim lightning=true` 日志 `sim_lightning pulse=1`；`r3_53_lightning_a.png` 相对 rain 差分 bbox `1625–2904×48–235`、2550px、max165，可见两道折线闪电；下一帧（约 >1s）已消失；dex `LIGHTNING_FRAMES=12`，24fps≈0.5s；无文案 | PASS | `r3_53_lightning_a.png`、`r3_53_lightning_b.png`、`r3_51_weather_rain.png`、`r3-logcat.log`、`dexdump.txt` |
| F13 | 发丝线核心 | x1042–3944、y172、1px；40px 淡入；nav 断 1886–2307 | night x2800 峰值 y172，y171–173=[92,100,121,95]；nav 断槽 x1886–2307 均值 18.5（左右 95.0/131.9）；chg/l3 同位置无亮线（峰值 28–33 在 y188 背景，不在 y172）；左端 40px 淡入未逐像素量 | PASS | `r3_03n_idle_night.png`、`r3_92e_nav_eta_nosub.png`、`r3_100_charging.png`、`r3_101_alert_l3.png`、`r3_metrics.txt` |
| F14 | 发丝外发光 | 两层竖向渐变；夜 mix(fieldTint,#CDEBFF,.6)；半径夜 7+20·sp / 日 8+16·sp；峰值 α 夜 .42·strength / 日 .34·strength | 外发光可见，峰值随速度增强（见 F15）；但 x2800 静态剖面测 diff>4 扩散到 y121–222（speed120，±≈50px），明显大于卡面半径 27px（夜 7+20·1）；两层结构/峰值 α 未逐像素拆解 | 差异（半径/拖尾偏大约 1.85×） | `r3_96_speed120.png`、`r3_crop_speed120.png`、`r3_metrics.txt` |
| F15 | 发丝发光随速度 | sp=clamp(speed/120,0,1)；静止基础可见（日 .85/夜 .78）；strength=base+0.65·sp | 静止峰值 121 → speed60 145 → speed120 166，y168–176 剖面整体抬高；静止基础可见；随速度单调增强 | PASS | `r3_03n_idle_night.png`、`r3_95_speed60.png`、`r3_96_speed120.png`、`r3_metrics.txt` |
| F16 | 字体发光·模式标 | 夜 blur 10/7/9 α .54/.40/.52；日 blur 7/5/6 α .40/.30/.38；记录白名单 | 模式标中/英均有可见辉光（夜更明显）；blur/α/白名单未逐像素拆解 | PASS（定性；参数未逐像素） | `r3_crop_mode_micro_idle.png`、`r3_04_hole_day_clear.png` |
| F17 | 字体发光·挡位/READY | READY 夜 .55/8、日 .38/5；挡位夜 .48/8、日 .34/5；R 夜 .50/12、日 .36/9 | READY、P/D 小标与 R 大字均有明显辉光；参数未逐像素 | PASS（定性；参数未逐像素） | `r3_22_gear_D.png`、`r3_23_gear_P.png`、`r3_sheet_R.png`、`r3_sheet_boot_gear.png` |
| F18 | 字体发光·关键数字 | 时间 14/10 α.44/.34、距离 12/9 α.44/.34、能耗/温度 9/6 α.38/.28；记录白名单外项 | 时钟、导航距离、能耗、温度均有光晕；白名单/参数未逐像素核对 | PASS（定性；参数未逐像素） | `r3_03n_idle_night.png`、`r3_92e_nav_eta_nosub.png`、`r3_crop_speed0.png` |
| F19 | 驾驶模式标附近光效（柔光+光带+呼吸） | 柔光 (1004,158,180×64)（微标 78/115×34）+ 光带 (1130,172.5,380×24)+1.5px 线 x900–1560；3.6s 呼吸 .74±.26；裁剪 x≥803 | **FAIL**：模式标彩光/附近光效可见，但 3.6s/.74±.26 呼吸未实现——间隔约 2.5s/5s 连拍 halo 均值 29.62/29.24/28.65（几乎平），t0↔t18 最大差仅 8、均值差 0.75；反编译 `drawModeAura` 实为 `elapsedRealtime()%30000` → sin 周期 **15s**、幅度 **±0.08**（0.92±0.08），无 3.6s/±0.26 | **FAIL** | `r3_33_breath_t0.png`、`r3_33_breath_t18.png`、`r3_33_breath_t36.png`、`dexdump.txt`（`drawModeAura`） |
| F20 | 驾驶模式切换色晕/峰值过渡 | 峰值色晕 rgb(244,136,88) α≤0.35，120ms 上/280ms 下；不硬切 | 日志 `ui_mode_transition from=smart to=sport mix_frames=7 flash_frames=17 peak_rgb=244,136,88`、sport→eco、eco→comfort 齐全；暖橙像素：smart 0 → sport_t0 4215 → sport_steady 1521；eco_t0 1864 → eco_steady 0；可见暖橙峰值色晕与过渡，非硬切（120/280ms 未逐帧计时） | PASS | `r3_30a_drive_sport_t0.png`、`r3_30_drive_sport.png`、`r3_31a_drive_eco_t0.png`、`r3_31_drive_eco.png`、`r3_32_drive_comfort.png`、`r3-logcat.log` |
| F21 | 日间背景纹理/薄雾可见性 | 薄雾 (44,84,118) α .075→.115→.060；日间样区 ≥6DN 可见（P0-2） | 日间背景样区相对 #E8EAEE 偏差约 10–23DN（顶带均值约 [210,216,224]），≥6DN 过线；但灰雾/信息层后暗椭圆偏重，观感偏脏，属 P1 待裁 | PASS（可见性；观感偏重待裁） | `r3_04_hole_day_clear.png`、`r3_05_solid_day.png`、`r3_metrics.txt` |
| F22 | 夜间接缝渐变 | 803–1042 (8,10,11) 平到 52% 再线性到 ambientBg；1042–1162 淡入；日间起点 #E8EAEE | night y5 精确 [8,10,11] 从 x803–938（136px≈57%），线性到 [10,12,16]=#0A0C10 在 x1031 完成（比目标 1042 早约 11px）；日间 #E8EAEE 平到 x1043，渐变到 [218,223,229] 约 x1160 | PASS | `r3_03n_idle_night.png`、`r3_04_hole_day_clear.png`、`r3_metrics.txt` |
| F23 | 上电序列 | 48 帧@24fps（2.0s）；8 帧淡入/保持/10 帧淡出；居中 2537：AVATR 06 y82 15px、READY y150 56px、夜路有光 y204 20px | 日志 `ui_boot_start reason=ready_rise frames=48 ready=true gear=P`；t=0.18/0.68/1.23/2.53s 截到居中的「AVATR 06 / READY / 夜路有光」，~1.2s 后稳态；**t=0.18–0.68s 与底层时钟「13:30」/问候/常规信息叠字**（boot 未把 idle 层收净），READY 压在时钟上 | 差异（序列存在，叠字） | `r3_20_boot_t018.png`、`r3_20_boot_t068.png`、`r3_20_boot_t123.png`、`r3_20_boot_t253.png`、`r3_sheet_boot_gear.png`、`r3-logcat.log` |
| F24 | 常驻 READY 小标 | x1058、基线 76、15px、字距 .22；in.ready 显示；l3/chg/R 隐藏 | idle/D/P 左上 READY 可见，位置≈x1058/基 76；l3/chg/R 均隐藏 | PASS | `r3_crop_mode_micro_idle.png`、`r3_22_gear_D.png`、`r3_23_gear_P.png`、`r3_100_charging.png`、`r3_101_alert_l3.png`、`r3_sheet_R.png` |
| F25 | P/D/N 挡位小标 + 挂档弹入 250ms | x1058、基线 122、34px、模式色；挡位变化 6 帧@24fps，scale .86→1.0 | P/D 实拍大字小标正常（D 显示 D、P 显示 P），模式色可见；日志 `ui_gear_change … frames=6`；N 档未单独注入截图（仅代码路径核对）；scale 过渡未逐帧量 | PASS（P/D 实拍；N 仅代码路径） | `r3_22_gear_D.png`、`r3_23_gear_P.png`、`r3_21_pre_gearP_before_R.png`、`r3-logcat.log` |
| F26 | 沉浸式氛围层 | 区域 x1216–2816；光晕 (2016,202,680×34)；暗晕 (2016,128,580×46) α≤.10；32 粒子（种子 20261216）；α_bright=.18·fade·M | `profile=imm` 可见地轨光晕带、轻暗晕与粒子点，位于中央区域 x≈1216–2816；粒子精确个数/α 未逐点统计（定性） | PASS（定性） | `r3_82_immersive.png`、`r3_sheet_media.png` |
| F27 | 背景随油门/加速度强度 | 不做：确认不接、不出现 | 候选包无 SURGE/加速度强度字段与渲染，画面未出现 | PASS（确认不出现） | `dexdump.txt`；全量截图 |
| F28 | 遮挡轻压 0.90±0.03 | 信息层背后 z0/z1 底板统一 ×0.90±0.03；发丝线在物后断开 | 日间时钟晕内采样 (2400,90)=[187,195,204]、(2700,110)=[170,182,193]，外区 [209,217,224]/[216,222,228]，估算压暗约 0.79–0.90，**偏重且低于 0.87 下限**；发丝线在 nav 槽 1886–2307 正确断开（F13） | 差异（偏重） | `r3_04_hole_day_clear.png`、`r3_metrics.txt` |
| F29 | 灯环亮弧柔光 | 亮弧 blur 14（夜允许、日应 0）；记录柔光是否出现 | night 环外低α辉光像素（diff 8–25）=1011，day 仅 47；说明夜有 shadowBlur/柔光、日基本为 0，绿/黄/红环缘柔光符合预期 | PASS | `r3_40_light_green.png`、`r3_40n_light_green_night.png`、`r3_sheet_rgy_crop.png`、`r3_metrics.txt` |

## 4. FAIL / 差异清单与直接原因

| 项 | 级别 | 现象 | 直接原因/证据 |
|---|---|---|---|
| E19 R 档 | FAIL | 大字 R + 缓行提示与时钟数字重叠；无 20/71 微标 R；左上仍压暗「智能」 | R 有效态只压暗/未归零时钟、问候等层；`drawReadyGear` 只画大字 R/提示，未画微标 R。四种进入方式均复现，非注入顺序问题 |
| F19 模式呼吸 | FAIL | 3.6s/.74±.26 呼吸不成立，三帧几乎恒定 | `drawModeAura` 周期 30000ms、sin 幅度 0.08、基数 0.92；与卡面参数不一致 |
| E02 副行 | 差异 | idle 缺日期；profile=nav 演示旧日期 12/18 | idle 文案只拼问候；nav 演示数据固定旧日期。自注 ETA 计算正确，属默认文案/演示数据问题 |
| E03 微标 | 差异 | y71 微标全程未出现（中/英大标正常） | `modeMicro(Frame.mode)` 分支未走到/`Frame.mode` 与预期不一致；需核对 eff/mode 值及绘制分支 |
| E12 导航槽 | 差异 | 箭头 x1705–1731 vs 1578–1622；1200 m 未分级 | 槽内布局按右对齐整体重排，箭头被推到右侧；距离格式化未实现 ≥1000m 的分级/单位换算 |
| F14 发丝光晕 | 差异 | 光晕拖尾 ±≈50px（>27px） | blur 半径/两层叠加/衰减参数偏大；强度本身有随速度增强 |
| F23 上电 | 差异 | boot 文字与底层时钟/问候叠字 | boot 序列未在启动帧把 idle 信息层目标 alpha 归零，或缺少不透明底遮罩 |
| F28 遮挡压暗 | 差异 | 日间局部压暗约 0.79–0.90，低于目标下限 | 多层暗晕/薄雾/背后底板叠加，缺少统一单次压暗或恢复系数 |

### 非阻塞观察 / 待裁

- 日间整体灰雾/时钟背后暗椭圆偏重（F21 可见性过线，但观感偏脏；与 F28 同源待调）。
- 闪电 `LIGHTNING_FRAMES=12` ≈0.5s@24fps；若产品期望 0.3s 可减到 7–8 帧。
- F14 光晕半径、F16–F18 字体发光白名单/精确 blur、E08 360ms 过渡、F25 scale .86→1、F12 精确毫秒时长本轮只做定性或未逐像素，不影响主体补齐结论，但最终包前建议补自动量化。
- P1 待裁口径（日间薄雾阈值、发光白名单、RGY r19 vs r20、R 档锚点/微标位置、READY 坐标/文案、涟漪位置、闪电参数）继续以 PR #30 总表裁定；本轮实测为：RGY 环心 780.5,71.5、右缘 801（夜辉光到 802）、半径约 20.5pt。

## 5. 基于项目开发经验与经历的修复建议、原因分析和后续指导

> 这一节按用户要求单独写：不只是复述测试卡，而是结合这几年阿维塔 06 座舱 HMI/远端屏实车开发的经验，给下一轮直接可执行的修复与验证建议。

### 5.1 第一优先：先修两个阻塞项，再谈参数微调

1. **E19 R 档：用「状态目标 alpha 表」收净底层，不要靠逐层压暗。**
   - 现象根因很像：R 有效态进入后，只对 `aMode` 等做了 dim（所以左上还能看到暗的「智能」），但 `aTime/aSubline/aEnergy/aAvatr/aWeather/aClimate/aAir` 等未归零；同时 R 大字直接画在中央，与时钟同坐标重叠。
   - 建议：在 `computeEff -> r` 的目标表里明确 `aTime=0, aSubline=0, aEnergy=0, aAvatr=0, aWeather=0, aClimate=0, aAir=0, aRGY=0, aGearSmall=0, aReady=0`；大字 R/提示单独一层渐变进入。微标 R 按卡面 `20px / 基线71` 补画（位置建议与模式标右对齐 x1042，或在左上 x1058 统一一套规范，先与总表裁定，但**不能再没有**）。
   - 实车复验：直接 `clear` 等 3s 后 `gear=R` 等 2.6s 截一张、以及 `profile=r` 截一张；要求时钟数字区域 x2417–2660×77–152 与原背景 diff≈0，且 y55–90 有 R 微标（或按裁定的位置）。
2. **F19 呼吸：把 `drawModeAura` 拆成「静态底光 + 呼吸调制」两层。**
   - 当前实现是 15s 周期的环境 aura（0.92±0.08），不是卡面的模式呼吸。建议 `breath = 0.74 + 0.26*sin(2π*t/3.6)`，只乘在模式附近柔光/光带/1.5px 线的 alpha 上，保持模式标文字 alpha 不跟着呼吸（否则影响可读性）。
   - 验证不要用截图目测：连拍 3 帧间隔 1.8s（或录 4s 屏），取模式标 halo ROI 的非文字像素均值；峰谷应约 `1.00 vs 0.48`（差值接近 2×），周期 3.6s。顺手把「柔光 (1004,158,180×64) / 光带 (1130,172.5,380×24) / 1.5px 线 x900–1560」参数在代码里集中成常量，后续好调。

### 5.2 第二优先：差分/叠字/版式差异（都是小改但影响观感）

3. **F23 上电叠字 + 测试副作用**：boot 启动帧应将常规信息层目标 alpha 一次性置 0（不要逐帧 350ms 过渡），或在 boot 文本下垫一层背景色/压暗遮罩，保证 t0.18 只看到「AVATR 06/READY/夜路有光」。另外 `clear` 触发了 `ready=false→true` 导致自动放 boot（本轮 clear 后也出现），建议 boot 触发只认「真实 ready 上升沿」或 `boot=true` 显式事件，SIM clear 不触发；否则测试/用户重置都会闪一次上电，容易误判。
4. **E02 副行**：idle 默认副行按「问候 · M月D日 周X」统一拼；`profile=nav` 的演示日期改成相对当前日期生成（或干脆不演示旧日期），避免实车看到 12/18 以为时间错了。自注 `nav_remain` 已算对 13:52，数据链路不用动。
5. **E03 微标**：查 `Frame.mode`/`computeEff` 传入的 eff 值是否与 `modeMicro()` 白名单一致。本轮 idle 实际走了大标分支（能看到 智能/SMART），说明模式判定和绘制分支存在口径错位；建议把「大标/微标」判断从字符串链式 equals 改为枚举 `layoutMode`，并把 idle/nav/cruise 都明确归入微标态，`music/both/imm/l3/r` 归大标/特殊态。
6. **E12 导航槽**：按卡面固定列位置（微标 1553、箭头 1578–1622、距离右对齐 1850、m 右 1870），不要让箭头跟着距离右对齐一起漂；距离格式化补分级（≥1000m 转 km 或按总表阈值），至少 1200m 不应显示「1200 m」。
7. **F14 光晕 + F28 压暗 + F21 日雾一起调**：这三个观感问题同源——多层 blur/暗晕/薄雾叠加。建议：
   - 发丝外发光按 `r_night = 7+20*sp`、`r_day = 8+16*sp` 反算 blur/渐变半径，当前拖尾 50px 明显大一倍；两层渐变分开画，速度只调强度，不再额外放大半径。
   - 遮挡压暗改为「一次乘 0.90」的底板层（或恢复系数补回 0.90），不要在时钟后再叠暗椭圆；日间目标是在信息层后能看到底板约 0.90，外区仍接近 #E8EAEE。
   - 日间薄雾 α 可保留可见性下限（≥6DN），但把暗椭圆中心亮度拉回，避免 [170,182,193] 这种「脏块」；用固定样区 (2400,90)/(2700,110) 做回归阈值。

### 5.3 第三优先：测试方法与工程护栏（这轮踩过的坑）

- **广播一定带显式组件**：这轮早期 `am broadcast -a com.avatar06.overlay.SIM` 返回 `result=0` 但实际没生效，所有截图白拍；后续 harness 固定 `-n com.avatar06.overlay/.ControlReceiver`，并在每次注入后读 `sim_apply` 日志确认，不要再省这一步。
- **`clear` 不是「回到干净 idle」**：它会清 SIM 锁、触发真实车端信号回填，并从 ready=false→true 触发 boot；下次测试脚本应在 clear 后等 ≥2.6s 再拍稳态，且需要 R/挡位时单独发 `gear=R`，不要与 clear 同 intent。
- **截图/测量要有「基线差分」**：本轮暗纹、速度线、RGY 都靠与 idle/hide 差分定位；纯目视很容易漏掉 1043–1622 的速度线（因为起始段在左侧信息区、又很淡）。建议把 `r3_metrics.py` 的 ROI 固化为回归脚本：SR 零 ink（220:803 对 hide）、RGY 环心/右缘、时钟/歌词中心、发丝 y172 峰、速度五条行位、模式呼吸 ROI、日间样区 DN。
- **深浅底与系统日夜分开**：`cmd uimode night yes/no` 影响 auto 皮肤，测完必须恢复 `no`；手动 `skin=day` 不受系统影响，两者要分别验。HDB 覆盖装后 `SYSTEM_ALERT_WINDOW/READ_LOGS` 会重置，别忘了重授权；`am start --display 1` 被 DisplayControlPolicy 拦，只能 move-stack，并且窗口要按 `mDisplayId=1 + APPLICATION_OVERLAY + 4032×284` 校验。
- **下一轮回归范围**：不必再跑全 66 条。只跑这 10 项即可判定修复包是否可进最终包：① E19 R 档（2 种进入法）；② F19 三帧/录屏呼吸；③ E03 微标；④ E02 idle 日期 + profile=nav 日期；⑤ E12 1200m 分级与箭头位置；⑥ F14 x2800 光晕剖面；⑦ F23 boot t0.1/0.3/0.7s 无叠字；⑧ F28 日间压暗采样；⑨ F21 日间样区可见性；⑩ 回归 SR 零 ink + hole 接缝。全部过再做一次完整 66 条签收即可。

### 5.4 对候选包的整体判断

- 方向是对的：这轮 P0 6 项的主体视觉都已经在车落地，尤其日间接缝 #E8EAEE、占位曲线删除、模式切换暖橙峰值过渡、RGY 三态、speed 五条线、发卡发光随速度、沉浸氛围层都看到了；`overlay_fps` 也有周期日志，基础观测框架可用。
- 不要因为 57/66 PASS 就放行：E19 会在 R 档留下时钟叠字（实车最容易被看到的低级问题），F19 是参数级未实现（设计稿承诺的呼吸感没有），这两项必须修完再谈最终包；E02/E03/E12 属于用户第一眼能发现的文案/标记缺失，也建议同轮带上。
- 本轮未测主屏、联动、10 分钟长稳——等远端屏这 8 项差异/FAIL 收净并二次实车通过后，再按计划单独排主屏/联动/长稳，不在本报告中预写通过。