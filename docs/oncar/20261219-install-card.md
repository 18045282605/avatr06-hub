# 装车测试卡 · 2026-12-19 · 最终两包（主屏 + 远端屏叠层）

> 目标车机：Android 12 / API 31，活跃 user **12**，主屏 1920×1080 / 远端屏 `display 1` **4032×284 @ 60Hz**。  
> 冻结值不动：`4032×284` / `60fps` / SURGE `34.20s·2052 帧` / NOCTURNE `14.00s·840 帧`。  
> 全程只读测试，不写车控、不改 `settings`/`displayPolicy`、不 root；测试结束按 §4 回滚。`--user 12` 不可省。

## 0. 两个包（先校验文件大小 / sha256，再上车）

| 安装序 | 包 | 包名 | 大小 / sha256 | 下载（到期北京时间） |
|---|---|---|---|---|
| 1 主屏 | `avatr06-surge-main-3b5af4d.apk` | `com.avatar06.overview`（06 总览） | 38,925,197 B<br>`d84906ecdd182599b55fe40de5ef65e340e71fbb465f545ed2be98956d07d7b4` | https://transfr.one/6b2f86a6-fc/avatr06-surge-main-3b5af4d.apk?raw=1<br>到期 **2026-12-26 17:19** |
| 2 远端叠层 | `sr-overlay-proto-debug.apk` | `com.avatar06.overlay` | 49,541 B<br>`f73f97fa9b279f4a3b9a0af9f184ccc3183e46ccecc3a4d625e304ca5e5c918a` | https://transfr.one/6b2f8041-4d/sr-overlay-proto-debug.apk?raw=1<br>到期 **2026-12-26 16:52** |

```bash
sha256sum avatr06-surge-main-3b5af4d.apk sr-overlay-proto-debug.apk
# Windows: certutil -hashfile <文件> SHA256
adb devices && adb shell am get-current-user     # 期望 device / 12
```

## 1. 安装顺序与命令（车机 `adb install` 被 `installpolicy=4` 拦 → 走 HDB 直装）

```bash
# 0) 确认 HDB 直装 dex 在车上；不存在则先不要继续，按旧版操作单确认
adb shell ls -l /data/local/tmp/directinstallhdb.dex

# 1) 旧包处理：卸旧卡片墙 com.avatar06.cardwall；同包名旧签名不一致才卸载重装（会清数据）
#    adb uninstall --user 12 com.avatar06.cardwall

# 2) 先装主屏包
adb push avatr06-surge-main-3b5af4d.apk /data/local/tmp/avatr06-surge-main-3b5af4d.apk
adb shell "CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 /data/local/tmp/avatr06-surge-main-3b5af4d.apk 12"
adb shell pm path --user 12 com.avatar06.overview
adb shell am start --user 12 -n com.avatar06.overview/com.avatar06.composelab.OverviewActivity

# 3) 再装远端屏叠层包（surge 仓库 overlay-proto/scripts；脚本先试 adb install）
ADB=adb bash overlay-proto/scripts/install-oncar.sh sr-overlay-proto-debug.apk 12
# 若 adb install 报 INSTALL_FAILED_ABORTED，改用 HDB 直装 + 手工授权：
#   adb push sr-overlay-proto-debug.apk /data/local/tmp/sr-overlay-proto-debug.apk
#   adb shell "CLASSPATH=/data/local/tmp/directinstallhdb.dex app_process /system/bin DirectInstallHdb5 /data/local/tmp/sr-overlay-proto-debug.apk 12"
#   adb shell appops set --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW allow
#   adb shell pm grant --user 12 com.avatar06.overlay android.permission.READ_LOGS || true
#   adb shell appops get --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW

# 4) 启动远端屏叠层（先 hole；优先 --display 1 -S，被拦 result=102 自动回退 move-stack）
ADB=adb bash overlay-proto/scripts/start-oncar.sh hole 12 1
# 记录：launch_path=... / 是否 result=102 / overlay_attach_ok display=1 size=4032x284 / sr_transient_ms≈5100
# 注意：move-stack 回退约 5.1s 瞬态并重建原厂 SR，只在停车 P 档执行
```

**日志窗口**：`adb logcat -c && adb logcat -s SrOverlayProto:I MainLinkage:I Overview:I`。

## 2. 权限

```bash
# 主屏包（必须）
adb shell pm grant --user 12 com.avatar06.overview android.permission.READ_LOGS
adb shell appops set --user 12 com.avatar06.overview SYSTEM_ALERT_WINDOW allow
# 远端叠层包（必须；install-oncar.sh 已做，HDB 直装后手工补）
adb shell appops set --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW allow
adb shell pm grant --user 12 com.avatar06.overlay android.permission.READ_LOGS || true
# 可选：仅需主屏 SR 遮挡壳时才开无障碍（非本卡主链路，首测建议不开）
# adb shell settings put secure enabled_accessibility_services com.avatar06.overview/com.avatar06.composelab.SrGuardService

# 校验
adb shell appops get --user 12 com.avatar06.overview SYSTEM_ALERT_WINDOW
adb shell appops get --user 12 com.avatar06.overlay SYSTEM_ALERT_WINDOW
adb shell dumpsys package com.avatar06.overview | grep -E 'versionName|READ_LOGS'
adb shell dumpsys package com.avatar06.overlay | grep -E 'versionName|READ_LOGS'
```
- 覆盖安装会重置 appops：每次 HDB 升级后重跑本节；重启后是否保留记为待验。
- 主屏包已删联网/定位/电话/蓝牙/通知监听权限；`READ_LOGS` 失败时主屏退回演练值，远端 `READ_LOGS` 失败时改 SIM 广播。`POST_NOTIFICATIONS` 仅 Android 13+ 动态请求，Android 12 无此项。

## 3. 八项实车检查（逐项打勾并留截图 / logcat）

### ① 洞 / solid
- 抓帧：`adb exec-out screencap -p -d 1 > hole.png`（先 `switch-ui.sh mode hide` 抓 baseline，再 `solid`、`hole`；连拍 6 张 `hole-1..6.png`，间隔约 0.1s）。
- [ ] **hole**：`switch-ui.sh mode hole` → 洞 `[0,0,1042,284]` 内零叠层 ink，原厂 SR 可见；列 1041 属洞内、1042 属洞外，1px 边界无羽化。
- [ ] **solid**：`switch-ui.sh mode solid` → 全屏覆盖（Android 12 预期 alpha=1.0；模拟器 Android 13 限 0.80，需实拍确认）。
- [ ] **HIDE**：`switch-ui.sh mode hide` → 叠层窗口移除、SR 恢复、`attached=false`。
- [ ] 可选用 `python3 probe/adb/check-hole.py --rect 0,0,1042,284 --baseline baseline.png --solid solid.png --hole hole-1.png ... hole-6.png`：退出码 `0` PASS / `2` FAIL / `1` 异常；保留 CHECK 行与 `--out`。

### ② RGY 三态（实车信号未接，先 SIM 验渲染）
```bash
ADB=adb bash overlay-proto/scripts/switch-ui.sh sim light=green light_sec=9 light_total=9
ADB=adb bash overlay-proto/scripts/switch-ui.sh sim light=yellow light_sec=9 light_total=9
ADB=adb bash overlay-proto/scripts/switch-ui.sh sim light=red light_sec=9 light_total=9
ADB=adb bash overlay-proto/scripts/switch-ui.sh clear
```
- [ ] 环心 `781,72`、右缘 `802`（可见 SR 右上角，墨框约 `[759,50,802,117]`，不越过 x=803；旧 `1012/1042` 作废）。
- [ ] 绿/红灯有倒计时数字；**黄灯无数字**；三态标签（绿灯/黄灯/红灯）与弧色正确；切换无硬切/闪帧。
- [ ] 记录：实车灯色数据源未接，只验 SIM 渲染；真实红/黄通路列「未验」。

### ③ 模式标接缝
- 主屏右端齿轮进设置切驾驶模式（或远端 `switch-ui.sh sim drive=comfort|sport|eco|smart`）逐档检查；目标：模式标按最新接缝规格右对齐 `x≈1042`（参考 bbox 约 `[900,141,1048,214]`），红绿灯在其左侧 SR 层 `781/802`，不重叠、不裁切。
- [ ] 四模式色/文案（舒适/运动/节能/智能）正确，模式标与红绿灯最小间距 >0、无叠墨。
- [ ] **重点核对已知差异**：远端叠层包源码仍是 `MODE_CX=1110` 居中；若实车仍居中而非接缝右对齐 1042，如实记差异回传，不现场改包。

### ④ 主屏 3D / 灯 / 门 / 充电
- [ ] **3D 车模**：主屏打开后车模加载可见、可转、无黑屏/崩溃（模拟器 TCG 曾崩，车机必须实测 WebGL2/KTX2/冷启）。
- [ ] **灯**（近光）：开/关近光 → 日志 `MainLinkage lightLow=true -> setLightMode(1)` / `false -> setLightMode(3)` / 未知保持 0；车模光束同步。
- [ ] **门**：依次开/关四门、尾箱、前备箱 → 日志 `MainLinkage setPart(doorFL,1/0)`（`doorFR/doorBL/doorBR/trunk/frunk`），车模对应部件平滑开合（约 0.9s）、不自动飞镜头、不闪帧。
- [ ] **充电**：插枪/拔枪 → 日志 `charging=true -> setCharging(true)+chargeOrbitStart` / `charging=false -> setCharging(false)+chargeOrbitStop`；车模充电环/轨道启停。若日志为 `charging=null (未接，不动作)` 记未接项，不伪造。
- 辅助：`DebugActivity` 可压档位/车速/模式（`am start --user 12 -n com.avatar06.overview/com.avatar06.hmi.ui.debug.DebugActivity`，仅台架）。

### ⑤ 7 开关（主屏设置页：右上角齿轮；或先 force-stop 后 `am start ... --ez openSettings true`）
- [ ] 七个开关齐全：**导航 / 巡航 / 歌词 / 沉浸（需歌词开）/ 音乐翼 / 语音 / 模式标**。
- [ ] 拨动任一开关 → 显示「预演中 · 未保存」，主屏 HUD 立即预演（不落盘）；点「取消」回退进入前状态；点「完成」才保存并显示「已生效」。
- [ ] 逐项消费：导航关→导航卡/车道/灯环收起；巡航关→显示 `T1/T2-nav`；歌词关→歌词+下一句收起且沉浸强制 off；沉浸开+歌词开→仅当前句、其余元素收起；音乐翼关→右侧音乐卡收起；语音关→语音标签收起；模式标关→模式标收起。
- [ ] 退出重进 / 重启 App 后保存值保持。

### ⑥ 日夜
- [ ] 远端：`switch-ui.sh skin day` → 底 `#E8EAEE`、主 `#0A111E`、次 `#232F40`、装饰 `#536274`、GO `#0A6F5C`；`skin night` 回夜皮 `#0A0C10`；`skin auto` 用中控/`cmd uimode night yes|no` 触发并看 `skin_update ... source=UiModeManager`。
- [ ] 主屏：设置页切「日间 · 正极性 / 夜间」，3D 主题与蒙层跟随；页面对比度可读、无漏字/压字。
- [ ] 日间色值为待校准值，实车背光/色温观感标「未验」并拍照留存。

### ⑦ 帧率（屏 60Hz / 主屏 3D 60fps / 叠层 24fps）
- [ ] 主屏 3D：`am start ... --ez perf 1` 看画面 fps/ms 或 `adb shell dumpsys gfxinfo com.avatar06.overview`；目标接近 60fps、无连续掉帧，记录安静/行驶/充电/开内饰实测值（实车基线先量）。
- [ ] 远端叠层：触发动画后看 `overlay_fps frames=... fps≈24 avg_ms≈41.7 p95_ms≤50 max_ms≤58 dropped_total=0 target=24fps`（叠层目标 24fps，SR 约 24fps；60fps 路径另记）。
- [ ] `dumpsys display` 远端屏刷新率 `60.000004fps`，4032×284 未变。

### ⑧ 长稳
- [ ] 主屏 3D + 远端叠层 + 原厂 SR 同跑 **≥10 分钟**（建议 30 分钟）：记录起止时间、`overlay_fps` 尾段 `p95_ms≤50 / max_ms≤58 / dropped_total=0`。
- [ ] 无崩溃/ANR（`adb logcat -d -s AndroidRuntime:E` 无本包栈）、无重复叠层窗口、内存无持续上涨（`dumpsys meminfo` 对比起止）、温度可控。
- [ ] 息屏/亮屏恢复：`overlay_frame_loop_pause reason=screen_off` 后能恢复起算；主屏回前台不黑屏。

## 4. 回滚五步（测试结束必须执行）

1. **叠层 HIDE**：`ADB=adb bash overlay-proto/scripts/switch-ui.sh mode hide`（或广播 `--es mode hide`），确认 `overlay_detach_ok` / `attached=false`。
2. **还原叠层包**：`ADB=adb bash overlay-proto/scripts/restore-oncar.sh 12`（内部再做 HIDE + force-stop + `appops ... default` + 撤销 `READ_LOGS`）；无脚本时手工补跑同样四条命令。
3. **停主屏与 cluster**：`adb shell am force-stop --user 12 com.avatar06.overview`；撤销主屏 `READ_LOGS` / 将 `SYSTEM_ALERT_WINDOW` 设回 `default`；如开过无障碍则恢复原值。
4. **确认清场**：`appops get` 均回 `default`；`dumpsys window windows | grep -iE 'avatar06|overlay'` 远端屏无残留叠层；`ps -A | grep avatar06` 无进程；原厂 SR 画面正常。
5. **回退旧版（如需）**：卸载新包（`adb uninstall --user 12 com.avatar06.overlay` / `com.avatar06.overview`，被策略拦则在车机应用管理卸载），用 HDB 直装保留的上一版同证书 APK；还原后重启车机复验一次。

## 5. 已知未验 / 风险（不得写成已验证）

- 两包均**未实机安装**；`adb install` 被 policy 4 拦，`DirectInstallHdb5` 实装、签名覆盖、升级保留数据、重启授权保留未验。
- 红绿灯红/黄/绿**实车数据源未接**（仅 SIM 渲染验过）；转向/刹车/限速无；导航、歌词、音乐、语音、天气、氛围灯、导航剩余、ACC、AQI 等为占位/未接或待实车验。
- 模式标接缝版式：远端叠层包 `MODE_CX=1110` 居中 vs hub 最新接缝右对齐 1042，实车重点核对并回传差异。
- 主屏 3D：仅 TCG 模拟器崩/卡，实车 WebGL2/KTX2、冷启耗时、内存/温度、60fps 未验；灯光/门/充电真车 key 取值与 ≤500ms 时序未验。
- 日间色值/背光/色温未实车校准；系统栏图标层级、Android 12 `solid` alpha=1.0、洞内触摸是否真正落到 SR、息屏恢复、≥10 分钟长稳、开机自启、默认 HOME/桌面抢占均未验。
- 安全层（倒车影像/系统告警/转向灯弹层）是否压在叠层之上未验；`am start --display 1 -S` 被 `DisplayControlPolicy` 拦（`result=102`），`move-stack` 回退约 5.1s 瞬态并重建 SR，只在停车 P 档使用。
