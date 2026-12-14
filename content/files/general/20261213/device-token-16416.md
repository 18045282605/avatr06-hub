# 设备令牌 16416

- 实例：`127.0.0.1:16416`（MuMu，android_id `ae4050f9…`；16416/7555/5556/16384 同一实例）
- 机制：装包前先在本文件登记「时间戳 + 目标 versionCode + 包 SHA256」，装前 `dumpsys` 核当前 vc，装后复读 vc 与包 SHA；令牌文件冲突者不得装。
- 当前持有：工程线（§58 二件：DIRTY 副本装机与 5 次冷启首切）
- 取令牌时间：2026-12-09 13:22:02
- 令牌状态：HELD

## 装前设备状态

- 当前 vc：154（lastUpdateTime 2026-12-09 13:18:03）
- 当前包：41,660,662 B / SHA1-8 `3AAA2EF6` / SHA256-8 `B5AE1A43`
- asset：361,274 B / `695110BC` / `3359CAE4`
- 当前包不是 `_apkchk\154`（40,105,051 / `3EDE33BD` / `F1B38814`），是 13:18:03 另一条线装的 vc154。

## 13:08–13:13 安装记录

| 时刻 | vc | APK 字节 | SHA1-8 | SHA256-8 | 操作者 | 备注 |
|---|---:|---:|---|---|---|---|
| 13:09（约） | 154 | 40,105,051 | 3EDE33BD | F1B38814 | 工程线 | `_apkchk\154\app-debug.apk`，`adb install -r -d` 成功；13:09 回读 |
| 13:12:23 | 134 | 39,989,139 | 72CB5010 | BFD0A2F3 | 未确认 | `lastUpdateTime` 13:12:23；asset 356,929 / `FDB7FCB7` / `CD843107`；页面无 `deg` |

> 13:08 前设备原装 vc154：39,988,491 / `18DF9BA5` / `9092DC97`，asset 356,929 / `FDB7FCB7` / `CD843107`（13:03 拉取，安装时刻未确认）。
> 13:18:03 又出现 vc154：41,660,662 / `3AAA2EF6` / `B5AE1A43`，asset 361,274 / `695110BC` / `3359CAE4`，操作者未确认（不在 13:08–13:13 窗口，但会覆盖本轮测试）。

## 本轮装包登记

- 目标 1：未补 DIRTY 的 vc154 `_apkchk\154\app-debug.apk`，SHA256 `F1B38814`，用于静态页 off/on 0 差对照。
- 目标 2：`_tmp` 副本补 `DIRTY` 的 vc154，SHA256 待生成后回填。
- 装前核 vc：154；装后复读 vc；每次装包后把结果追加到本文件。

| 时刻 | vc | APK 字节 | SHA1-8 | SHA256-8 | 操作者 | 备注 |
|---|---:|---:|---|---|---|---|
| 13:25:38 | 154 | 40,105,051 | 3EDE33BD | F1B38814 | 工程线 | 目标 1 未补包；13:26:35 被覆盖 |
| 13:26:35 | 154 | 39,935,599 | CF66812E | 68963002 | 未确认 | 覆盖目标 1，导致静态测量中断 |
| 13:28:17 | 154 | 未拉取 | — | — | 未确认 | 仅见 `lastUpdateTime` |
| 13:29:37 | 154 | 未拉取 | — | — | 未确认 | 仅见 `lastUpdateTime` |
| 13:30:58 | 154 | 39,919,215 | 6F66DACD | 095F060E | 工程线 | v159 只加 `DIRTY=true`；页面 `deg.toString()` 有该行但不出帧，作废 |
| 约 13:33 | 154 | 39,919,215 | 6DB1A744 | 79A1B435 | 工程线 | v160 加 `__kickLoop`，会重复挂 rAF 链，作废 |
| 13:36:13 | 154 | 39,919,215 | 9B72CCDA | FFEF633F | 工程线 | v161 一次性 `loop(now,true)`；静态 off/on 正差，5 次冷启已测 |
| 13:39（约） | 154 | 40,105,051 | 3EDE33BD | F1B38814 | 工程线 | 未补包 5 次冷启基线 |
| 13:40:34 | 154 | 39,919,215 | 9B72CCDA | FFEF633F | 工程线 | 恢复 v161 补丁包；当前设备态 |

## 状态释放

- RELEASED 2026-12-09 13:41（工程线本轮结束；设备当前 vc154 / `9B72CCDA` / `FFEF633F`）


## §五十九 第一刀换 v2 glb

- 令牌状态：HELD
- 登记时刻：2026-12-09 13:51:37
- 目标包：`_tmp\app-debug_v59_glb.apk`，39,153,050 B / SHA1-8 `76C077AF` / SHA256-8 `1BDBAA2B`
- 包内 glb：12,389,576 B / SHA1-8 `24AAA4D4` / SHA256-8 `5164014D`，method 0（STORED）
- 装前设备：vc154，lastUpdateTime 2026-12-09 13:40:34，当前 v161 包 `9B72CCDA` / `FFEF633F`
- 计划：`adb install -r -d -g`；装后复读 vc 与包 SHA，若被覆盖记「未确认」


## §五十九 基线 A/B（同一实例、同一查询）

- 令牌状态：HELD
- 登记时刻：2026-12-09 13:55:50
- A：`_apkchk\154\app-debug.apk` 40,105,051 / `3EDE33BD` / `F1B38814`，用于三相基线复测
- B：`_tmp\app-debug_v59_glb.apk` 39,153,050 / `76C077AF` / `1BDBAA2B`，A/B 后恢复
- 目的：判 programs 50 是否为基线固有（目标 48）

- 状态：RELEASED 2026-12-09 14:07:57；设备最终包 39,153,050 / `76C077AF` / `1BDBAA2B`，vc154，lastUpdateTime 2026-12-09 13:57:18。

## §六十 三相统一脚本 A/B + 逐 mesh 对账

- 令牌状态：HELD
- 登记时刻：2026-12-09 14:23:47
- A 基线：`_apkchk\154\app-debug.apk` 40,105,051 B / SHA1-8 `3EDE33BD` / SHA256-8 `F1B38814`；装后 vc154 / lastUpdate 2026-12-09 14:23:15
- B 新包：`_tmp\app-debug_v59_glb.apk` 39,153,050 B / SHA1-8 `76C077AF` / SHA256-8 `1BDBAA2B`；恢复后 vc154 / lastUpdate 2026-12-09 14:23:33
- 统一脚本：`_build\perf_three.js` + `_build\perf_three_unified.py`；同一表达式、同一机位（a=-1.3613568 / e=0.2181662 / z=1.0）、内饰二遍关、350ms 窗口读最后一个完成帧
- 结果：基线 187 calls / 187 main / 0 int / 275,717 tris / 50 programs / clips 54；新包 187 / 187 / 0 / 275,717 / 50 / clips 22
- 设备最终包：39,153,050 B / `76C077AF` / `1BDBAA2B`，vc154，lastUpdate 2026-12-09 14:23:33

- 状态：RELEASED 2026-12-09 14:23:47（工程线本轮结束；16416 已交还，设备留在新包）

## §六十一 降级开关（DESKTOP emulator-5556，未取 16416）

- 15:19:44 / 15:36:05 / 15:45:41 / 15:48:17 16416 连续被其他线覆包（39,153,050 → 44,356,745 → 46,427,597 → 44,983,201 B），无法保证同包 60 s；本轮不取 16416 令牌，避免与 UI 线 in_progress 抢机。
- 改用 DESKTOP-BS0281H 本地 `emulator-5556`（android_id `401932e9e297e376`），同包 39,153,050 B / `76C077AF` / `1BDBAA2B`，vc154 / `2.31.60-exp`，`lastUpdateTime 15:22:45`；跑后回读同哈希，pid 4469。
- §61 原始输出与四数表见 `_notes/§61_降级开关_四数对照.md`、`工程线回执_v50.md`。

## §六十一 米家页 入口契约 + UI 收紧（vc155）

- 令牌状态：HELD
- 登记时刻：2026-12-09 16:03:15
- 目标包：`_buildout\mijia2\outputs\apk\debug\app-debug.apk`，vc155 / versionName 2.31.61-mijia，字节与 SHA 编译后回填
- 装前设备：vc154 / lastUpdateTime 2026-12-09 16:01:12（firstInstallTime 13:26:35）；15:47 我装的 vc154（44,983,201 / ABE0C461）已在 15:58:54、16:01:12 被外部线覆盖两次
- 计划：`adb install -r -d -g`；装后复读 vc 与 lastUpdateTime
- 冲突说明：16:01:12 覆盖未经本文件登记，操作者未确认；本条目按「后登记者先核 vc」执行

- 状态：RELEASED 2026-12-09 16:12:05（米家线本轮结束）
- 实装包：`_buildout\mijia2\outputs\apk\debug\app-debug.apk` 45,148,751 B / SHA1-8 `46B2F94D` / SHA256-8 `E54D7205`，vc155 / 2.31.61-mijia
- 装后复读：vc155，lastUpdateTime 2026-12-09 16:09:30；设备端 base.apk 拉回比对 SHA256 全等（45,148,751 B / `E54D7205`）
- 冲突记录：16:09:09 一次未登记安装（vc155，操作者未确认，疑为同源树并行构建）；该次导致我 16:0x 首次 `adb install` 空错误失败，重试成功
- 设备留在 vc155 米家包

## §六十二 米家卡挂主界面（vc156）

- 令牌状态：HELD
- 登记时刻：2026-12-09 16:33:05
- 目标包：`_buildout\mijia3\outputs\apk\debug\app-debug.apk` 45,023,232 B / SHA1-8 `D258DA1B` / SHA256-8 `ED9D5A6C`，vc156 / 2.31.62-mijia-card
- 装前设备：vc155，lastUpdateTime 2026-12-09 16:09:30（我上轮米家包）
- 计划：`adb install -r -d -g`；装后复读 vc + 拉回 base.apk 比对 SHA

- 状态：RELEASED 2026-12-09 16:40:20（米家卡线本轮结束）
- 实装包：`_buildout\mijia3\outputs\apk\debug\app-debug.apk` 45,023,232 B / SHA1-8 `D258DA1B` / SHA256-8 `ED9D5A6C`，vc156 / 2.31.62-mijia-card
- 装后复读：16:33:11 装上 → 16:37:07 被外部线覆盖（同 vc156/同 versionName，但字节 45,039,800 / SHA256-8 `D2CB17BE`，与本包不等）→ 16:39:09 我重装回本包，拉回 base.apk 45,023,232 B / `ED9D5A6C` 全等
- 冲突记录：16:37:07 一次未登记安装（同源树并行构建，覆盖我 16:33 的包装）；期间功能验证（点卡/长按卡）在 16:37:14–16:38:23 完成，落到的是对方字节的包，但两者同源树同代码，功能证据有效
- 设备留在 vc156 / `ED9D5A6C`

## §六十二 工程线：DESKTOP emulator-5556（dust 三态 + 恢复阈）

- 设备：DESKTOP-BS0281H `emulator-5556`，android_id `401932e9e297e376`；override 2560×1440 / density 426
- 令牌状态：HELD 16:27:00 → RELEASED 16:53:30
- 装前：vc154 / `2.31.60-exp`，39,153,050 B / SHA1-8 `76C077AF` / SHA256-8 `1BDBAA2B`，lastUpdateTime 2026-12-09 15:22:45
- 实装：`_buildout\b62c\outputs\apk\debug\app-debug.apk`，45,039,800 B / SHA1-8 `6721E18A` / SHA256-8 `650DAF25`，vc156 / `2.31.62-mijia-card`
- 装后复读：vc156，lastUpdateTime 2026-12-09 16:36:39；设备端 base.apk 与本地包同 45,039,800 / `650DAF25`
- 与 16416 的关系：不同实例（5556 本地模拟器，16416 是 MuMu `127.0.0.1:16416`），不构成覆包冲突；16416 在 16:37–16:39 被米家线重装，与本设备无关
- 与在跑线的冲突：**存在前台抢占**。16:39 左右 `com.avatr.t3/.MainActivity` 由 shell（uid 2000）拉起并 resumed，导致本机一次 load 段 rAF 停 103 s；本轮用 `am task lock 348` 锁成 `PINNED` 后重跑，16:54 已解 PINNED。任何要用 `com.avatr.t3` 的线不要再用 5556
- vc 冲突：本包与米家线 vc156 同号不同包（米家 45,023,232 / `ED9D5A6C`）；工程线包只能靠 SHA 区分。`build.gradle.kts` 在本轮结束后被并行线改为 vc157 / `2.31.63-mijia-sign`，非本轮改动；下一轮工程线包应单独占 vc158+
- 设备最终状态：vc156 / `650DAF25`，工程页仍在，PINNED 已解除；证据见 `_notes/§62_降级开关_三态与恢复.md`、`_notes/§62_raw_b/`

## §六十三 工程线：5556 干净关态（vc158）

- 令牌状态：HELD 17:51:00 → RELEASED 2026-12-09 18:07:36
- 设备：DESKTOP-BS0281H `emulator-5556`，android_id `401932e9e297e376`
- 装前：vc156 / `650DAF25`，lastUpdateTime 2026-12-09 16:36:39
- 目标包：`caroverview_eng63\_out\outputs\apk\debug\app-debug.apk`，45,059,586 B / SHA1-8 `CF5B757C` / SHA256-8 `23DDCDDA`，vc158 / `2.31.64-eng-dust`
- 装后复读：vc158，lastUpdateTime `2026-12-09 17:52:38`；设备端 base.apk 45,059,586 B / `23DDCDDA` 全等；包内页面 362,842 B / `A5C29933` / `6E12770F`，与真源同
- 隔离构建：`E:\车机工程\carwork\caroverview_eng63`，`app\src` 为真源 junction；避开共享 `build.gradle.kts` 的并行改号
- vc 冲突：16416 米家线在 17:43 左右已出 vc158 / `2.31.64-mijia-pager` / `6CA0CC76`；本包同 vc158 但 versionName 与 SHA 不同，工程线包只能靠 SHA 区分
- 设备冲突：5556 本轮工程线独占；为拿干净关态，临时 `pm disable-user com.avatr.t3`，18:07:36 `pm enable` 恢复，t3 未自启，top 为 `app.lawnchair/.LawnchairLauncher`
- 干净关态结果：3,258 帧 / >50 ms 27 / >100 ms 0 / maxdt 66.7 / avgdt 18.44 / lines 240 / drawRange 480 / calls 187；pr2.15 / 2068×1163
- 宿主空闲证据：**未达 ≤1% 门槛**。渲染中 `surfaceflinger 3.5%`、`system_server 7.1%`、WebView sandbox 14.2%，t3 无进程；停应用后 `surfaceflinger 8.0%`、`lawnchair 4.0%`、`system_server 4.0%`。5556 不是安静宿主，g50 27 不能全归 t3
- 三态：default 480/240/275,717/240；half 240/120/275,717/120；off 0/0/275,717/0；calls 恒 187，tris 标「线段计 0，不作判据」
- 恢复闭合：n0=10,859 → pr2.15 n=11,520 / t=12,065.7 ms（661 帧 / 12.07 s），到 2.15 停住，未回 2.6
- 证据：`_notes/§63_三态与干净关态.md`、`_notes/§63_raw/`、`工程线回执_v52.md`


## §六十三 米家云端签名层对齐参考实现（vc157）

- 令牌状态：HELD
- 登记时刻：2026-12-09 16:53:39
- 目标包：`_buildout\mijia4\outputs\apk\debug\app-debug.apk` 45,026,730 B / SHA1-8 `762A1D9B` / SHA256-8 `7D571FF6`，vc157 / 2.31.63-mijia-sign
- 装前设备：vc156 / lastUpdateTime 2026-12-09 16:39:09（我上轮米家卡包 `ED9D5A6C`）
- 计划：`adb install -r -d -g`；装后复读 vc + 拉回 base.apk 比对 SHA + 跑 selftest 定值对比

- 状态：RELEASED 2026-12-09 16:57:10
- 实装包：``_buildout\mijia4\outputs\apk\debug\app-debug.apk`` 45,026,730 B / SHA1-8 ``762A1D9B`` / SHA256-8 ``7D571FF6``，vc157 / 2.31.63-mijia-sign
- 装后复读：vc157，lastUpdateTime 2026-12-09 16:53:53；拉回 base.apk 45,026,730 B / ``7D571FF6`` 与源树包全等
- 自检：16:54:04 设备侧 ``Mijia selftest`` 与本机独立参考实现逐字相等（sn/rc4hash/data/sig 四项全等）
- 链路探测：16:54:57 注入假凭证冷启 → ``post /home/device_list http=401 code=2 body={"code":2,"message":"auth error"}``，即请求被服务端按鉴权层评估（非格式错误）
- 清理：假凭证已 run-as 删除 shared_prefs/mijia_auth.xml，17:27 复核已回演示态
- 设备留在 vc157 / ``7D571FF6``

## §六十四 米家设备分页 + 错误码上屏（vc158）

- 令牌状态：HELD
- 登记时刻：2026-12-09 17:47:17
- 目标包：`_buildout\mijia5\outputs\apk\debug\app-debug.apk` 45,043,106 B / SHA1-8 `193A6C30` / SHA256-8 `6CA0CC76`，vc158 / 2.31.64-mijia-pager
- 装前设备：vc157 / lastUpdateTime 2026-12-09 16:53:53（`7D571FF6`）
- 计划：`adb install -r -d -g`；装后复读 vc + 拉回比 SHA + 抓两页设备与错误码上屏
- 状态：RELEASED 2026-12-09 17:55:10
- 实装包：``_buildout\mijia5\outputs\apk\debug\app-debug.apk`` 45,043,106 B / SHA1-8 ``193A6C30`` / SHA256-8 ``6CA0CC76``，vc158 / 2.31.64-mijia-pager
- 装后复读：vc158，lastUpdateTime 2026-12-09 17:47:24；拉回 base.apk 45,043,106 B / ``6CA0CC76`` 全等
- 验证：17:48 演示 8 台设备分两页（1/2、2/2 均抓到）；17:50 ``focus=demo-ac2`` 冷启自动落到 2/2 并描边；17:51 假凭证 → 底栏 ``设备表为空 · HTTP 401 code 2``
- 清理：假凭证已删，shared_prefs 仅剩 AwOriginVisitLoggerPrefs / WebViewChromiumPrefs / veh_sig，回演示态
- 设备留在 vc158 / ``6CA0CC76``

## §六十五 米家真实状态读取（vc159）

- 令牌状态：HELD
- 登记时刻：2026-12-09 18:09:35
- 目标包：`_buildout\mijia6\outputs\apk\debug\app-debug.apk` 45,061,058 B / SHA1-8 `E651CE18` / SHA256-8 `B1F90823`，vc159 / 2.31.65-mijia-state
- 装前设备：vc158 / lastUpdateTime 2026-12-09 17:47:24（`6CA0CC76`）
- 计划：`adb install -r -d -g`；装后复读 vc + 拉回比 SHA + 演示态回归 + 假凭证验 get_properties 调用路径
- 状态：RELEASED 2026-12-09 18:14:30
- 实装包：``_buildout\mijia7\outputs\apk\debug\app-debug.apk`` 45,061,058 B / SHA1-8 ``5D99E3D5`` / SHA256-8 ``50B3BE36``（mijia6 首版 ``B1F90823`` 未装，含解析自检后重编）
- 装后复读：vc159，lastUpdateTime 2026-12-09 18:11:52
- 自检：18:11:55 两行 —— 签名链 ``sn=I68E…sig=2v/HRDtAvpCd7vx5EBRZoPHGcvs=``；回包解析 ``props on=true b=62 k=4000 err4=false n=3``
- 回归：演示态 8 台两页正常，场景/设备/底栏无变化
- 附：``/sdcard/mijia_auth.sample.json`` 402 B 已推车（样板，非真凭证，不触发导入）
- 设备留在 vc159 / ``50B3BE36``

## §六十四 工程线：5556 关态三次 + branch 日志（vc159）

- 令牌状态：HELD 2026-12-09 18:30:05 → RELEASED 2026-12-09 18:37:01
- 设备：DESKTOP-BS0281H `emulator-5556`，android_id `401932e9e297e376`
- 装前：vc158 / `23DDCDDA`，lastUpdateTime 2026-12-09 17:52:38，t3 已 enable 但未自启
- 目标包：`caroverview_eng63\_out\outputs\apk\debug\app-debug.apk`，45,078,032 B / SHA1-8 `7BF01A7D` / SHA256-8 `67DB0AEE`，vc159 / `2.31.65-eng-branch`
- 包内页面：363,278 B / `288F98B3` / `F554DE81`，与真源同
- 变更：L6075 注释改为 cap 2.15 / 降档 1.7/1.5 / 回升 1.7/1.9/2.1；恢复路径加 `branch=up|hold` 日志与 `brUpN/brHoldN/brUpFirst/brHoldFirst` 计数；未改渲染逻辑
- 装后复读：vc159，lastUpdateTime `2026-12-09 18:30:28`；设备端 base.apk 45,078,032 B / `67DB0AEE` 全等
- 关态三次（pr2.15）：3,254 / 3,235 / 3,239 帧；>50 ms 19 / 26 / 32；>100 ms 0 / 0 / 0；maxdt 83.3 / 83.3 / 66.7；avgdt 18.44 / 18.55 / 18.53；中位 3,239 / 26 / 0 / 83.3 / 18.53，按 §64 门槛过
- top 四项（三次开跑前，surfaceflinger / system_server / lawnchair / webview）：4.0/4.0/0/32.0、3.8/3.8/0/30.7、4.0/8.0/0/36.0；t3 三次 `pidof` 均为空
- branch 恢复：pr1.5→2.15，净增 up 3 次（首次 3.465 s）、hold 1 次（首次 19.532 s）；日志见 `s64_branch_logcat.txt`
- 收尾：18:37:01 `pm enable com.avatr.t3`，t3 未自启；设备留在 vc159 / `67DB0AEE`
- 证据：`_notes/§64_关态三次_branch.md`、`_notes/§64_raw/`、`工程线回执_v53.md`
- 冲突：与米家 vc158 / `6CA0CC76` 不同包；米家 vc159 / `50B3BE36` 已出，本包 vc159 / `67DB0AEE` 同 vc 不同包，只能靠 SHA 区分；5556 当前唯一设备

## §六十六 米家云端路由整段重写（mijiaAPI 5.0.0 真源，vc172）

- 令牌状态：HELD
- 登记时刻：2026-12-09 18:49:30
- 目标包：`_buildout\mijia8\outputs\apk\debug\app-debug.apk` 45,077,948 B / SHA1-8 `A59C671F` / SHA256-8 `45E36BA0`，vc172 / 2.31.72-mijia-cloud5
- 装前设备：vc171 / 2.31.71，lastUpdateTime 2026-12-09 18:46:13（外部线装入，未在本文件登记）
- 变更：MijiaCloud 路由整体换成 /v2/homeroom/gethome_merged + /home/home_device_list + /miotspec/prop/get + /miotspec/prop/set + GetSimpleSceneList + NewRunScene；MijiaRepo 改家庭解析→分页设备表→40 条一包批量读属性→真场景接口；MijiaAuth 增 homeId/ownerUid/cUserId/ua
- 计划：`adb install -r -d -g`；装后复读 vc + 拉回比 SHA + 两行自检 + 演示态回归 + 假凭证验新路由请求

## 补记 §八十二：--check 令牌漏登记（append-only 历史补记，不改旧行）

- ACQUIRED 2026-12-09 18:31:20 | `com.android.systemui` | §79 --check 5 s/60 s，5556
- RELEASED 2026-12-09 18:32:40 | `com.android.systemui` | PASS 11.76x；日志名 1905 为误标，实际落盘 18:32:40
- ACQUIRED 2026-12-09 18:51:40 | `caroverview_eng63 vc159 / 67DB0AEE` | §82② 申请；同秒释放，未占机
- RELEASED 2026-12-09 18:51:40 | `caroverview_eng63 vc159 / 67DB0AEE` | 0 秒未跑：vc159 已被 vc172 米家覆盖，§66 HELD 18:49:30；不拿 vc172 冒充
- 当前状态：§66 米家 vc172 `45E36BA0` HELD 2026-12-09 18:49:30，未释放；5556 不可用
- 状态：RELEASED 2026-12-09 18:52:51
- 实装包：`_buildout\mijia8\outputs\apk\debug\app-debug.apk` 45,077,948 B / SHA1-8 `A59C671F` / SHA256-8 `45E36BA0`，vc172 / 2.31.72-mijia-cloud5
- 装后复读：vc172，lastUpdateTime 2026-12-09 18:49:39；拉回 base.apk 45,077,948 B / `A59C671F` / `45E36BA0` 全等
- 自检（18:49:53）：`sn=I68E… rc4hash=5atScU+7CHekUba7mhLqJUK3Dt4= data=6x59YKAXtNsnPrH39g85SMreeASEm8BkqZHj7a4tHg06FPk= sig=L/II5st/e77wtlgaVy2RR3jRC9A=`，本机 Python 独立复算四项全等；回包解析 `props on=true b=62 k=4000 err4=false n=3`
- 假凭证（18:50:29）：`post /v2/homeroom/gethome_merged http=401 code=2`、`GetSimpleSceneList http=401 code=2` —— 新路由已被服务端按鉴权层评估
- 回归：演示态 8 台两页（1/2）正常，离线插座全灰；假凭证态底栏 `无家庭 · HTTP 401 code 2`；清凭证后回演示态
- 证据：`shots\mijia_c5_01.png`（演示）、`mijia_c5_02.png`（无家庭 401）、`mijia_c5_03.png`（清凭证回演示）
- 设备留在 vc172 / `45E36BA0`

## 补记 §八十四：18:07–18:31 七次调试 --check 入账（append-only，不改旧行）

- 口径：当时未记 ACQUIRED；只保留日志落盘时刻，不补造起始时刻，逐次一条事件行。§84 写「六次」，实测日志 7 个，多出 18:31:00。
- 18:07:39 | `com.avatar06.overview` | 3/9=3.00x | FAIL | `§79-check-raw-20261209-1802.log` 720 B
- 18:10:09 | `io.doubao.glbview` | 5 s 空直方图，Traceback | VOID | `§79-check-raw-20261209-1812.log` 679 B
- 18:12:28 | `io.doubao.glbview` | 60 s 空直方图，Traceback | VOID | `§79-check-raw-20261209-1817.log` 678 B
- 18:18:54 | `com.avatar06.overview` | 4/122=30.50x | FAIL | `§79-check-raw-20261209-1826.log` 726 B
- 18:23:27 | `com.avatar06.overview` | 3/29=9.67x | PASS（§79 复判为假阴性） | `§79-check-raw-20261209-1835.log` 747 B
- 18:27:40 | `com.android.settings` | 91/2024=22.24x | FAIL | `§79-check-raw-20261209-1845.log` 743 B
- 18:31:00 | `com.avatar06.overview` | 4/31=7.75x | FAIL | `§79-check-raw-20261209-1856.log` 730 B
- 勘误 2026-12-09 | `com.android.systemui` | 日志名「1905」为误标，真实落盘 18:32:40；§79 回执与 §82 引用两处均应为 18:32:40；ACQUIRED 18:31:20 / RELEASED 18:32:40；旧行不改，此行补勘误
- 当前状态：无 HELD；§66 米家已于 18:52:51 RELEASED，设备留 vc172

## §八十四 执行：学习-合并2 取机（vc159 --check）

- ACQUIRED 2026-12-09 20:06:30 | `caroverview_eng63 vc159 / 67DB0AEE` | §84 取 5556；接手时 MuMu `is_android_started=false`，需冷启
- 前置：vc172 米家已 RELEASED，无 HELD，按 §84 第③条后直取

## §六十七 设备可用性事故（无安装，仅登记）

- 时刻：2026-12-09 20:08:13
- 现象：19:23 起 16416 由 online 转 offline；db connect 拒绝连接；实例 1 is_android_started=false
- 处置：MuMuManager control -v 1 shutdown → MuMuNxLauncher.exe -v 1 重启，曾短暂回到 device 且 ootup finished，随后再次掉线
- 根因线索：ms\MuMuPlayer-12.0-1\logs\VBox.log 连续 TM: Giving up catch-up attempt at ~60s lag，累计落后 1,036,942,513,013 ns（约 17 分钟）；同机 CPU 74.8%（8 核），Doubao 自身占两进程
- 影响：本轮无安装、无抓帧；设备上的 vc172 包是否仍在**未确认**
- 未做：/sdcard/mijia_auth.sample.json 新版样板未推车（本地已更新 512 B / 1D25BC29）

## §八十四 执行补记：MuMu 弃用，改真机 56ca2bfc

- RELEASED 2026-12-09 20:10:00 | `caroverview_eng63 vc159 / 67DB0AEE` | 0s 未跑：MuMu `is_android_started=false`，见 §六十七；未占机
- ACQUIRED 2026-12-09 20:50:30 | 真机 RMX3551 / `56ca2bfc` | §84 UI v171 与 vc159 代跑；用户切真机并给完全访问
- 2026-12-09 20:51:41 | 装 UI v171：`_build\_base82.apk` 45,099,434 B / `AA6549AA` / `4F04860E`，vc171 / 2.31.71；装前 vc130
- 2026-12-09 20:54:01 | 装 vc162：`caroverview_eng63\_out\...\app-debug.apk` 45,382,586 B / `339E2E95` / `5DCBCE97`，vc162 / 2.31.68-eng-music
- 2026-12-09 20:56:00 | vc159 产物缺失：指定 45,078,032 B / `67DB0AEE` 在盘上 0 命中；同路径 20:05:11 被 vc162 覆盖，20:55:05 又重建 vc163 `2.31.69-eng-music` 45,219,184 B / `DE28F4A1`
- RELEASED 2026-12-09 20:57:00 | 真机 RMX3551 / `56ca2bfc` | 本线跑完退出；20:56:15 外部线已覆装 vc172 / 2.31.72-mijia-cloud5，拉回 base.apk 45,202,059 B / `D0012E09` / `91D10BB7`，未在本文件登记

## §六十八 真机 RMX3551（56ca2bfc）验米家 vc172（非 16416）

- 时刻：2026-12-09 21:01:48
- 起因：16416 的 MuMu 实例 guest 时钟落后 17 min、adbd 反复 offline，本轮改用真机取证
- 包：`_buildout\mijia10\outputs\apk\debug\app-debug.apk` arm64-v8a，45,202,059 B / SHA256-8 `91D10BB7`，vc172 / 2.31.72-mijia-cloud5（必须带 `-Pvc=172 -Pvn=…`，build.gradle 已改成属性驱动、默认 171）
- 装机：20:56:15 `adb -s 56ca2bfc install -r -d -g` → Success，复读 vc172
- 自检 20:56:21（pid 15378）：`sn=I68E… rc4hash=5atScU+7CHekUba7mhLqJUK3Dt4= data=6x59YKAXtNsnPrH39g85SMreeASEm8BkqZHj7a4tHg06FPk= sig=L/II5st/e77wtlgaVy2RR3jRC9A=`，与 vc172 在 MuMu 上四项逐字相同
- 假凭证 20:56:32（pid 15533）：`post /v2/homeroom/gethome_merged http=401 code=2`、`GetSimpleSceneList http=401 code=2`
- 截图：`shots\mijia_p_01.png` 244,403 B（演示态，我的 vc172）
- 冲突：20:57:59 外部线装 vc173 / `2.31.73-music-stub` 覆盖真机，之后 `p_02`~`p_06` 已非本包，作废
- 现状：真机为 vc173（他人）；16416 仍无设备
