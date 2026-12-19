# 实车结论记录 · 2026-12-18（r4 升级版）

> **生成时间**：2026-12-18
> **生成方式**：整理自 `r4-全结论合集.md` + 精选入库产物（见下方 evidence-20261218/），所有入库产物可核对、有 sha256（`manifest.sha256`）。
> **证据等级**：A = 原始产物已入库（**本次入库均为 A 级**）；B = 归档包内可查但未入库；C = 现场记录/口头结论。

---

## 归档包信息

完整归档包（精选集已入库，全量需向用户索取）：

| 包名 | 大小 | 文件数 | sha256 |
|---|---|---|---|
| `r4-slim.tar.gz` | 17 MB | 279 项 | `10aa709de253c7bca2f22d55c193079fb4d70b39d4a72cd3b2c082cc1ebd000c` |
| `r4-rawlogs.tar.gz` | 24 MB | 32 项 | `23ac20da4f175b5248f47d8efbf19ffaa4d58ef1e00c6d920c1d84c03f0d3a47` |

**精选集入库位置**：`docs/handoff/evidence-20261218/`（43 个文件 / 2,799,902 字节，`manifest.sha256` 在同目录；2026-12-19 从 `r4-slim.tar.gz` 补入日间 P/D baseline 4 张）。

---

## 车辆与环境

| # | 项目 | 真数 | 等级 |
|---|---|---|---|
| 车机 | 阿维塔06，R3258H241597，Android 12 / sdk31，user 12 | 实车环境 | A |
| 采集时间 | 2026-12-18 10:19–12:22 CST | 全程只读，未 root | A |
| 限制 | 夜间全测；日间仅接缝/洞/metrics 验过，共存四态（P/D/R/驻车）实车合成未做 | — | — |

---

## 一、显示与窗口（A 级，均已入库）

| # | 结论 | 真数 | 等级 | 入库位置 |
|---|---|---|---|---|
| 1.1 | 4032×284 四证 **PASS** | 探针 PASS；dumpsys displayId=1 / modeId=2 / **60.000004fps**；window displays=4032×284、320dpi、app=4032×188；display1.png 实测一致 | A | `s4-sr/conclusion.md` |
| 1.2 | SR 窗口 | `com.huawei.hibaic.adshmiic/.AdsViewActivity`，freeform `[0,0][1042,284]`，`mBaseLayer=21000` | A | 同上 |
| 1.3 | SurfaceFlinger 层 | #1340 / #1344 为普通 DEVICE 层，`isSecure=false`、`hasProtectedContent=false`，位于 overlay 之下 | A | 同上 |
| 1.4 | 旧 bbox 作废 | 旧 bbox `292..1201` 作废；SR 像素 bbox（L>40 口径）= **`[220,0,803,277]`** | A | 同上 |
| 1.5 | P/D 同槽互斥 | P=CarModelActivity、D=AdsViewActivity，同槽 `[0,0,1042,284]`，两态互斥 | A | 同上 |
| 1.6 | 原厂 P↔D 一镜到底 | 车模飞进 SR，叠层洞不动、不淡入淡出 | A | `00-总汇总.md` |
| 1.7 | 帧率 | SR **平均 24.01 fps**（样本 172.16s / 4133 帧）；display1 **60.000004fps** | A | `s4-sr/perf/perf-summary.json` |
| 1.8 | display1 固定三态 | 仅 AdsViewActivity（1042×284）+ RemoteScreenActivity（4032×284）+ 系统手势条；360/导航/ADAS 均不向 display1 新增窗口或 SF 层 | A | `s4-sr/conclusion.md` |
| 1.9 | ADAS 实例重建 | AdsViewActivity SR BLAST 尾号 #3085→#3217，重建但不新建层 | A | `s4-sr/conclusion.md`（stack-adas） |

---

## 二、叠层覆盖（A 级，均已入库）

| # | 结论 | 真数 | 等级 | 入库位置 |
|---|---|---|---|---|
| 2.1 | solid 全屏 | 1,145,088 px **全为 RGB(10,10,10)**；`mean_lum=10`、`bright=0`；SR + 宠物 + 歌词 + 时钟 + 天气 **全部被盖住** | A | `s3-safety/conclusion.md` |
| 2.2 | hole 精准 | 差集 bbox 严格 `[0,0,1042,284]`；列 0/1041 = 284 行差异；列 1042/1043 = 0；洞外 diff = **0**；洞内对基线 = 0.2251% / 0.3241%；**6 帧无闪** | A | `s4-sr/conclusion.md` |
| 2.3 | SR 持续刷新 | hole 下 SR 未冻结：日间 D 挡两次抓帧（间隔 2s）>10 像素 1862 / 1358；夜间 0.253 / 1358 | A | 同上 |
| 2.4 | 接缝 Δluma | 日间 223.86/223.86（max jump 223.9/224.5，硬边）；夜间 0.23（max 0.4，几乎同色不可见） | A | 同上 |
| 2.5 | 右侧宿主文字 | 日间 P 13.45:1、日间 D 13.01:1、夜间 20.92:1；solid/hole 全 #0A0A0A → 1.0:1 | A | 同上 |

---

## 三、启动与恢复（A 级）

| # | 结论 | 真数 | 等级 | 入库位置 |
|---|---|---|---|---|
| 3.1 | `--display 1 -S` 被 DisplayControlPolicy 拦 | result=102，0 窗口 | A | `00-总汇总.md` |
| 3.2 | `am display move-stack` 可用但有瞬态 | 约 **5.1s** 车模 cast 瞬态并重建 SR（t=1217282 → t=1217285） | A | 同上 |
| 3.3 | 恢复 | HIDE 后 `attached=false`、测试包 0 残留、appops SYSTEM_ALERT_WINDOW=default | A | `s3-safety/conclusion.md` |

---

## 四、性能（A 级）

来自 `s4-sr/perf/perf-summary.json`（HoleTest mode=1 rect `[0,0,1042,284]` 与 SR 同屏）：

| 指标 | 数值 |
|---|---|
| 采样跨度 | 172.16s / 4133 帧（用户要求提前停，未满 10min） |
| 平均 fps | **24.01** |
| desired p50 / p99 / max | 41.63ms / 48.07 / 58.02 |
| actual present p50 / p95 / p99 | 33.49ms / 50.09 / 66.67 |
| present−desired p99 / max | 36.60 / 39.66ms |
| >1.5×refresh | 1163 / 4133（28.14%） |
| >2×refresh | 0 |
| >1 frame 掉帧 | 0（无连续两帧以上掉帧） |

入库位置：`docs/handoff/evidence-20261218/s4-sr/perf/perf-summary.json`

---

## 五、安全层（A 级）

| # | 结论 | 真数 | 等级 | 入库位置 |
|---|---|---|---|---|
| 5.1 | R 档倒车影像 | solid 期间 display1 **恒纯黑**（5277B）、无新增窗口/层；倒车影像只在 display0；HIDE 后 display1 恢复正常（泊车距离 46/115cm） | A | `s3-safety/conclusion.md` |
| 5.2 | 转向灯弹层 | 仅 display0；display1 纯黑无新增窗口 | A | 同上 |
| 5.3 | 开门/胎压/语音/电话 | 按用户现场说明「不出现」，未触发 | C | 现场未采集 |
| 5.4 | 氛围灯权限 | `ATMOSPHERELAMP_INFO`/`CONTROL_ATMOSPHERELAMP` 为 `prot=normal`（安装即授），**非签名级**；`pm grant` 报 "not a changeable permission type" 属正常；WRITE 全 SKIP（无 setter） | A | `s1-permissions/conclusion.md` |
| 5.5 | ADAS 激活 | AdsViewActivity 实例重建（SR BLAST #3085→#3217），**不新建 SF 层** | A | `s4-sr/conclusion.md` |

---

## 六、车辆信号（A 级，7/8 完成）

| # | 信号 | 状态 | 入库 |
|---|---|---|---|
| 01-turn | 转向灯/双闪 | 出现（左/右/双闪约 2.7Hz 翻转，Le/RiTurnLampindcrReq、TurnWorkStatus、hazardLightStatus 均有） | A |
| 02-tsr | TSR | SKIPPED（用户现场暂跳过） | C |
| 03-acc | ACC/NCA | 出现（NICAFunctionStatus 6→10，ACCStatus→3，VirtualAccelerator PedalPosition 0.8） | A |
| 04-light | 日夜 | 部分出现（手动切日夜 UiModeManager setNightMode 1↔2 完整链路；光感/隧道未测） | A |
| 05-hvac | HVAC | 出现（AC/风量/温度/MaxAC/香氛/水离子净化 全有） | A |
| 06-nav | 导航 | 出现（走 PetalSDK→AdsHmiApp→HiAdsHmiNative→DTE 链路，不在 vehicle@2.1 Read Value） | A |
| 07-ambient | 氛围灯 | 出现（Colour/Brightness/Mode/MusicRhythmMode/ThemeModeSwitch 全部在 Read Value+VSS 双通道可见） | A |
| 08-odo | 里程 | 出现（TOTAL_MILEAGE=13986.0km，TripA 油 6593.2 / 电 7350.4） | A |

入库位置：`docs/handoff/evidence-20261218/s2-signals/*/conclusion.md`

---

## 七、权限（A 级）

| # | 结论 | 真数 | 等级 | 入库 |
|---|---|---|---|---|
| 7.1 | `HoleActivity` 需系统白名单/签名 | 普通安装不可用；AndroidManifest 无相关条目 | A | `s1-permissions/conclusion.md` |
| 7.2 | `SYSTEM_ALERT_WINDOW` 需预置 | appops default 还原，恢复正常 | A | `s3-safety/conclusion.md` |
| 7.3 | adb install 被拦 | policy 4（hw_mc.pkginstaller.installpolicy=4），白名单仅 7 系统包；HDB 直装成功 | A | `s1-permissions/conclusion.md` |

---

## 八、产物清单

### 8.1 已入库精选集（43 文件，2,799,902 字节）

清单与 sha256 见：`docs/handoff/evidence-20261218/manifest.sha256`

包含：
- 核心结论：`r4-全结论合集.md`、`00-总汇总.md` + 14 个 `conclusion.md`
- rawlogs 八区结论：`rawlogs-conclusions/01-turn.md` ~ `08-odo.md`（与 s2-signals 同内容，独立归档自 r4-rawlogs 包）
- 工具脚本：4 个 `.ps1`
- 日志：`logcat-sample.txt`（536K，≤2MB 直接收）
- 性能数据：`perf-summary.json`
- 关键截图：d-d0 / d-d1 / p-d0 / p-d1 / solid / hole / move-stack-before / move-stack-after / after-hide 共 9 张
- 日间 baseline（2026-12-19 补入，取自 `r4-slim.tar.gz` 的 `s4-sr/day/`、`s4-sr/day-d/`）：`s4-sr/day/baseline-d0.jpg`、`s4-sr/day/baseline-d1.jpg`、`s4-sr/day-d/baseline-d0.jpg`、`s4-sr/day-d/baseline-d1.jpg` 共 4 张

### 8.2 未入库 / 需向用户索取

| 项 | 大小 | 说明 |
|---|---|---|
| `r4-slim.tar.gz` 全量 | 17MB / 279 项 | sha256=`10aa709de253c7bca2f22d55c193079fb4d70b39d4a72cd3b2c082cc1ebd000c` |
| `r4-rawlogs.tar.gz` 全量 | 24MB / 32 项 | sha256=`23ac20da4f175b5248f47d8efbf19ffaa4d58ef1e00c6d920c1d84c03f0d3a47`；八区 conclusion.md 已入库，`raw.txt`/`raw-full.txt`（共 ~23MB）需向用户索取 |
| 整机 logcat sample | 41MB（用户早先口头） | 本轮实际信号挖掘八区 raw 共 24MB（见 rawlogs 包）；整机 logcat 41MB 未单独提供 |
| 重复旧回传包 | sr-test/sr-only zip | 归档包已覆盖，不再单独索取 |
| raw-full.txt / 帧序列 jpg | 大量 | slim 包内 raw-full 与帧序列 jpg 仓库已筛去 |

---

## 九、待复核项（`[未验]`）

| # | 事项 | 说明 |
|---|---|---|
| 9.1 | 共存四态 + 实车合成 | 用户未给 P/D/R/驻车同屏共存的实车合成结果 |
| 9.2 | 日间叠层 | 仅接缝/洞/metrics 验过（日间 P 13.45:1、日间 D 13.01:1），整屏叠层 + SR 同跑的日间 60fps 未测 |
| 9.3 | 性能对照 | 无叠层对照性能、样本时长 172s（未满 10min） |
| 9.4 | ADAS/导航/360 全屏在 display1 | 仅在 display0 见过，display1 未观察到 |
| 9.5 | 转向灯弹层压层 | display1 未见弹层，未见与 overlay 叠压的场景 |
| 9.6 | 老账 | 真车信号背光反射、WebView/悬浮窗真机、音轨人耳 |
