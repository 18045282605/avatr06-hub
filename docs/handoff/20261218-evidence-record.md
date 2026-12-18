# 实车结论记录 · 2026-12-18

> **生成时间**：2026-12-18
> **生成方式**：整理自用户回传包（`sr-test-20261218-084242.zip` / `sr-only-20261218-091638.zip`）与现场记录；**原始 dumpsys / 截图 / logcat 41MB 均在用户本机，未入库，需向用户索取**。
> **证据等级**：A = 原始产物已入库（本文件**没有 A 级**）；B = 在回传 zip 里可查（dumpsys、display1.png、solid/hole 帧、surfaceflinger 输出）；C = 现场记录/口头结论（启动瞬态、恢复、安全层、权限注入）。
> **两仓同名文件**：本文件在 `avatr06-hub` 与 `avatr06-surge` 各一份，内容完全一致，分支同为 `docs/handoff-20261218`。

---

## 一、显示与系统（B/C）

| # | 结论 | 证据等级 | 原始产物位置 |
|---|---|---|---|
| 1.1 | 4032×284 四证 **PASS** | B | 用户回传 zip 内 |
| 1.1.a | 探针 PASS | B | 回传 zip 内 |
| 1.1.b | `dumpsys display`：displayId=1 / modeId=2 / **60.000004fps** | B | 回传 zip 内 |
| 1.1.c | `window displays`：4032×284、320dpi、app=4032×188 | B | 回传 zip 内 |
| 1.1.d | `display1.png` 实测尺寸 4032×284 | B | 回传 zip 内 |
| 1.2 | SR 窗口：`com.huawei.hibaic.adshmiic/.AdsViewActivity`，freeform `[0,0][1042,284]`，`mBaseLayer=21000` | B | 回传 zip 内 `dumpsys window` |
| 1.3 | SurfaceFlinger #1340 / #1344 为普通 DEVICE 层，`isSecure=false`、`hasProtectedContent=false`，位于 overlay 之下 | B | 回传 zip 内 `dumpsys SurfaceFlinger` |
| 1.4 | 旧 bbox `292..1201` **作废** | B | 新证据推翻旧值 |
| 1.5 | SR 像素 bbox（L>40 口径）= `[220,0,803,277]` | B | 回传 zip 内 |
| 1.6 | P 档 = `CarModelActivity`、D 档 = `AdsViewActivity`，同槽 `[0,0,1042,284]` 互斥 | B | 回传 zip 内 |
| 1.7 | 原厂 P↔D 是**一镜到底**（车模飞进 SR）；叠层洞不动、不淡入淡出 | C | 现场记录 |
| 1.8 | SR 层实测约 **24fps**；display 1 为 **60.000004fps** | C | 现场记录 |

---

## 二、叠层覆盖（B）

| # | 结论 | 证据等级 | 原始产物位置 |
|---|---|---|---|
| 2.1 | solid 全屏：1,145,088 px **全为 RGB(10,10,10)** | B | 回传 zip 内 solid 帧 |
| 2.1.a | `mean_lum=10`、`bright=0` | B | 回传 zip 内分析脚本输出 |
| 2.1.b | SR + 宠物 + 歌词 + 时钟 + 天气 **全部被盖住** | B | 回传 zip 内实测帧对比 |
| 2.2 | hole：差集 bbox 严格 `[0,0,1042,284]` | B | 回传 zip 内 hole 帧 |
| 2.2.a | 列 0/1041 = 284 行差异；列 1042/1043 = 0 | B | 回传 zip 内逐像素 diff |
| 2.2.b | 洞外 diff = **0** | B | 同上 |
| 2.2.c | 洞内对基线 = 0.2251% / 0.3241% | B | 同上 |
| 2.2.d | **6 帧无闪** | B | 同上 |

---

## 三、启动与恢复（B/C）

| # | 结论 | 证据等级 | 原始产物位置 |
|---|---|---|---|
| 3.1 | `am start --display 1 -S` 被 **DisplayControlPolicy 拦**（result=102，0 窗口） | B | 回传 zip 内 adb 输出 |
| 3.2 | `am display move-stack` 可用，但约 **5.1s** 车模 cast 瞬态并重建 SR（t=1217282 → t=1217285） | C | 现场记录 |
| 3.3 | 恢复：HIDE 后 `attached=false`、测试包 0 残留、appops 恢复 default | C | 现场记录 |

---

## 四、安全层与信号（C）

| # | 结论 | 证据等级 | 备注 |
|---|---|---|---|
| 4.1 | R 档影像、转向灯弹层、开门、胎压、语音、电话**只出现在 display0**，不压 display1 | C | 本轮未见叠层安全冲突 |
| 4.2 | 氛围灯两条权限为 `prot=normal`，普通安装可授予，但未找到匹配 setter | C | — |
| 4.3 | ADAS 激活仍由 `AdsViewActivity` 绘制，**不新建层** | C | — |
| 4.4 | 本轮**只测过夜间**，日间未测 | C | — |

---

## 五、产物与缺口

| # | 事项 | 说明 |
|---|---|---|
| 5.1 | 用户回传包 | `sr-test-20261218-084242.zip` / `sr-only-20261218-091638.zip`（本机，未入库） |
| 5.2 | 原始 logcat | 41MB（本机，未入库） |
| 5.3 | 仓库状态 | hub / surge 仓库内**均无** 12-18 原始 dumpsys / 截图 / logcat；本文件**只承载结论与出处，不能替代原始证据** |
| 5.4 | 建议动作 | 接手团队推进前，向用户索取以上两份 zip + 原始 logcat 并入库 |

---

## 六、权限（C）

| # | 结论 | 证据等级 | 备注 |
|---|---|---|---|
| 6.1 | `HoleActivity` 需**系统白名单/签名**，普通安装不可用 | C | AndroidManifest.xml 无相关条目，原始证据「暂无」 |
| 6.2 | `SYSTEM_ALERT_WINDOW` 需**预置**（appops allow） | C | 同上 |
| 6.3 | `--display 1 -S` 被 DisplayController 拦（result=102） | C | 同 3.1；原始 adb 输出在用户本机 |
| 6.4 | 截至 2026-12-18 **无新进展** | C | — |
