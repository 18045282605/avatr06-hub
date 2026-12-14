# 改动清单 · avatr06-hub（2026-12-15，第七轮：rebase 到 588f649 / 终版）

## 结论

- **本轮**：主分支前移到 `588f649`（其他机器推了 7 文件 / 665 行，含新条目 `hmi-nav-light-source`），补丁已 rebase 到 `588f649`，data 在 77 条上重建（见「十」）。
- **上一轮**：并入红绿灯泳道——新条目 `hmi-traffic-light-render`、探针包 `scripts/probe/*`、变更文档 `docs/changes/20261215-redlight.md`，并回写 `fs-surge-film` §15.9 与 `hmi-handoff-20261213` 第 4 条（见「四」）。
- **上一轮**：并入 NOCTURNE 的 `nocturne-spec` 改写与变更文档（见「三」）。
- **上一轮**：`hmi-baidu-guide-signals` 入库前做三道核对，报出 4 处问题；按裁定四处订正改完（见「二·补」），其余未动。
- 前三轮 7 条改动（远端屏 / 音乐 / 字号 / 工具入库）保持不动。
- 构建：`node scripts/build.mjs` 退出码 0，条目 **77**、附件 **92**、标签 **247**。
- 补丁：**终版** `content-entries-fix.patch`，基线 **`588f649`**，**21 个文件 / 6555 行**，sha256 `675e09d9c0ba92a82fb8a4ddd85d309d8b82248c57fbd7016bba50ecd1bbdb0b`。
- 基线变更：此前各轮的累计补丁基线是 `322a639`；主分支前移后已改为 **`588f649`**，旧基线补丁被这一份取代（内容相同 + 上游那 1 条新条目，data 重算）。前九节保留 `322a639` 时期的分轮记录，第十节是 rebase 后的终态。

---

## 一、入库

| 项 | 值 |
| --- | --- |
| 源文件 | `.attachments/file_jw88.sarqt2s-t-bd4b5b89/file_jw88.sarqt2s-t_hmi-baidu-guide-signals.md` |
| 落点 | `content/entries/hmi/hmi-baidu-guide-signals.md` |
| 入库时字节 | 源与副本 sha256 同为 `3ddc4180569efc517c5f3771016015788bdb72351ec2e9ad0d32d5321670840f`（原样拷入） |
| 订正后 | 按「二·补」改了 4 处，现 sha256 `aac66393d1b0d900f006f4c473ed106b5de61accfeb0ac0064ea27f09a418cd9`（chars 9489 → 10869） |
| 状态 | `draft` 保持原样 |

## 二、三道核对（修复前记录）

### A. §7 六条未决有没有被写成结论 —— **没有滑成断言**，2 处倾向性表述

| 未决项 | 落点 | 语气判断 |
| --- | --- | --- |
| 巡航灯是否回调 | §0 表「**巡航态是否真回调未实证** / 待探针」；§3「是否触发待探针」；§7.1「到底触不触发……先 logcat 验」 | 守住 |
| `mRemainDist` 单位 | §4.2「**单位待探针确认**」；§7.1「单位是否米」；§7.5「需车上 dump 后定档」 | 守住 |
| `mEndCountdownTime` 秒/毫秒基准 | §4.3「**毫秒/秒基准待探针确认**」；§7.5；§4.3 那句「若确认为绝对时间戳……」是条件句 | 守住 |
| GeoPoint 坐标体系 | §4.4「需车上 dump 后定档；不要直接假设字段就是经纬度」 | 守住，但**「车机自绘拓扑通常用 gcj02」是倾向性表述**（后半句有兜底） |
| 退后台回调是否持续 | §7.2「退后台后回调是否持续未验」 | 守住，但同句**「数据只在它导航/巡航态才有」是未标注依据的陈述**（不属这六项，但属同一处语气偏硬） |
| 多监听器叠加 | §1「**是否支持多监听器叠加未在 smali 层实证**」；§7.4「挂载点实测确认」 | 守住 |

补充事实：§7 是 6 条，但和你列的六项不是一一对应——它多一条「城市覆盖」，把「单位 / 时间基准 / 坐标体系」合并成第 5 条。六项本身都在，只是编号不同。

### B. §8 探针命令能不能真跑 —— **能跑，但 4 处会让判据落空**

1. **过滤词含回调方法名，logcat 里默认没有。** `grep -iE "...|onTrafficLightInfoUpdated|onCruiseSpeedLimit"` 要求日志正文出现 Java 回调名；Java 回调不会自动写 logcat。库里也没有百度进程的 log tag（`hmi-adb-debug` 只给了 `HmiLauncher MediaService RemotePanelService` 三个自研 tag）。→ 「出现 `onTrafficLightInfoUpdated` 即成立」这条判据，用现在这条命令基本抓不到，需要先摸 `com.baidu.naviauto` 的 tag 再 `-s`。
2. **平台口径不一致。** 命令用 `grep -iE` / `grep -rn`（POSIX）；库里其它复现命令是 PowerShell（如 `fs-surge-film` §10、`fs-pd-unbounded-a`「复现命令」）。Windows 上没有 grep，得走 git-bash 或改 `Select-String`。
3. **回调类定位的路径可疑且范围不对。** `grep -rn "onTrafficLightInfoUpdated" smali_classes2/com/baidu/mapautosdk/autoapi/guide/listenter/`：目录名 `listenter` 疑似 `listener` 笔误，拼错就直接 `No such file or directory`；另外只在 `smali_classes2` 下搜，与 §1「内部注册点分布在 `classes.dex` / `classes4.dex`」不是同一范围。
4. **双源校验只有判据、没有命令，且前提未成立。** §7.6 / §8 判据要求「同一路口与 `com.mojoxing.light` 秒数比对，差 ≤1」，但 §8 没有任何取 mojoxing 秒数的命令；且 `fs-surge-film` §15.9 已记录「mojoxing 读秒至今没被观测到」——这个对照源本身还没被证实可读。
5. 另外：判据里「记录 `mRemainDist` / `mEndCountdownTime` 与路牌、系统时钟对照」同样依赖日志带出字段值，但没给打印/dump 手段（`dumpsys`、反射打印等）。

### C. frontmatter —— 6 项合规，1 项不合规

- ✅ `id: hmi-baidu-guide-signals` 全库唯一；`title` / `module: hmi` / `type: reference` / `tags` / `summary` / `status: draft` / `created` / `updated` 齐全；`files: []` 合法（build 解析为空数组）。
- ❌ **`tags` 首个不是模块中文名**：本条是 `百度改包`，而库内 19 条 hmi 条目的首个 tag 全是 `HMI`（`hmi-adb-debug`、`hmi-architecture` 等无一例外）。`module_label` 落成「HMI 车机软件」，但 tags 首位不跟随。（**已订正**，见二·补 1）
- 标签重复检查：7 个 tag 里 5 个是库内已有（`百度改包`、`导航`、`红绿灯倒计时`、`接口`、`反解`），2 个新增（`巡航`、`自绘地图`）；没有另造与既有标签同义的近重复（最接近的既有标签是 `微地图`，语义不同）。标签总数 234 → 236。

---

## 二·补、按核对结果做的四处订正（只改这四处，其余未动）

### 1. tags 首位改 `HMI`（L6）

- 改前：`tags: [百度改包, 导航, 红绿灯倒计时, 接口, 反解, 巡航, 自绘地图]`
- 改后：`tags: [HMI, 百度改包, 导航, 红绿灯倒计时, 接口, 反解, 巡航, 自绘地图]`
- 依据：与库内另外 19 条 hmi 条目统一，后面标签全部保留。标签总数不变（`HMI` 已是既有标签），仍是 236。

### 2. 两处偏硬措辞软化

- **§4.4（L130）**：改前「序列化时取哪一套（车机自绘拓扑通常用 gcj02）需车上 dump 后定档」→ 改后「序列化时取哪一套，需车上 dump 后定档；**推断**车机自绘拓扑可能用 gcj02，**未 dump 验证**；不要直接假设字段就是经纬度」。
- **§7.2（L217）**：改前「自绘地图意味着百度不出图，但数据只在它导航/巡航态才有」→ 改后「自绘地图意味着百度不出图；按现状**假设**数据只在它导航/巡航态才有，**待验证**」。同段后半句「若不持续，则……」保持。

### 3. §8 四处可执行性修复（L223–279 整节重写）

| 问题 | 改法 |
| --- | --- |
| 判据依赖「grep 回调方法名」 | §8 开头新增**前置说明**：Java 回调默认不写 logcat，直接 grep 方法名抓不到；必须先定位百度进程 log tag，并给出定位命令（`adb shell pidof com.baidu.naviauto` + `adb logcat -v time \| grep -iE "navi\|baidu\|mapauto\|traffic\|guide"`），再 `-s <TAG>` 抓 |
| POSIX / Windows 口径不一致 | 注明 `grep`/管道是 POSIX；Windows 走 git-bash，或换 `Select-String`（给了等价命令），与库里 PowerShell 风格对齐 |
| `listenter` 笔误 + 搜索范围过窄 | 命令路径改 `.../guide/listener/`；`onTrafficLightInfoUpdated` 的搜索从只在 `smali_classes2` 扩到**全树搜**，覆盖 `classes.dex` / `classes2.dex` / `classes4.dex`，与 §1 的注册点分布一致 |
| 双源校验无取数手段、前提未成立 | ①§7.6 与 §8 判据都改成**可选**，写明前置条件是先确认 mojoxing 能读到秒，并注明它「读秒至今没被观测到」（`fs-surge-film` §15.9），对照源成立前不作判据；②补**取字段值手段**：在 §6 代理的 `InvocationHandler` 里反射打印回调参数（`dump()` + `Log.i("PXPROBE", …)`），并给出 `adb logcat -s PXPROBE` 抓取；③判据补上单位与基准的量化对照（`mRemainDist` 差 1000 倍量级→厘米/毫米；`mEndCountdownTime` 与 `System.currentTimeMillis()` 差 10³/10¹² 量级→秒/毫秒） |

## 三、NOCTURNE 泳道合并（上一轮）

### 取什么、丢什么

| 项 | 值 |
| --- | --- |
| 来源补丁 | `/trae/shared/agv2_ac275a…/nocturne-patch/nocturne-spec-20261214.patch`，sha256 `5f780cd64d7a50846f3adff71f60a97d9ecd63cba500b4ebd2d28869cab208e0`（与 APPLY.txt 一致） |
| 只取 2 个文件 | `content/entries/remote-screen/nocturne-spec.md`（433 行全量改写，回填证据主体）、`docs/changes/20261214-nocturne-spec.md`（新增 103 行） |
| 丢弃 | 补丁里的 `data/entries.json`、`entries.jsonl`、`files.json`、`index.json`、`manifest.json`、`llms.txt` —— 那是它在 **73 条**基线上 build 的产物，带进来会把计数拉回 73，并抹掉本工作区新增的两条条目 |
| 应用方式 | `git apply --include='content/entries/remote-screen/nocturne-spec.md' --include='docs/changes/20261214-nocturne-spec.md'`（正向 apply 通过） |
| 落地校验 | 两个文件 sha256 与 APPLY.txt 记录**逐字节一致**：`f8d803f0…c99987`、`a5477bed…c6fa52`；`status` 仍是 `draft`，`chars` 29292，`updated` 2026-12-14 |
| 本地重跑 | `node scripts/build.mjs` → `75 条内容，92 个附件（157037.76 KB），236 个标签`，exit 0 |

### 它改了什么

`nocturne-spec` 从原来的骨架式规格改写成带证据主体的版本（433 行），新增 `docs/changes/20261214-nocturne-spec.md` 记录本轮依据（取自入库母版 `nocturne-master-4032x284.mp4` 的只读验收证据）。冻结值（34.2s / 60fps / 2052 帧 / 4032×284 / 840 帧 / 关键帧时间码）按它的 APPLY.txt 声明未动；`fs-surge-film` / `fs-nocturne-film` 两边均未改。`docs/` 是新增的顶层目录，`scripts/build.mjs` 不读它，不影响构建。

### 为什么一边 73、一边 75

- 两边同源于 `322a639`（那条基线是 73 条条目）。
- NOCTURNE 泳道在这一基线上**只改写了已有条目** `nocturne-spec`，没有新增条目，所以它的工作区 build 出来仍是 **73 条**，它自己的 APPLY.txt 也写明「任务书写的 74 与本工作区实测不符」。
- 本工作区在同一基线上**新增了两条**条目——`fs-info-layer`（信息层 v3）与 `hmi-baidu-guide-signals`（百度引导灯接口清单），所以是 **75 条**。
- 因此两个 `data/` 的 `counts.entries`（73 / 75）、`manifest`、`index`、`llms.txt` 必然不同；合并时只保留它的两个 Markdown，数据一律由本工作区重建。
- 附带：它 `data/files.json` 里那处 `camera-line-receipt-v5.7.md` 的 sha/size 陈旧修正，本工作区 build 早已包含同样的修正（同源漂移），不因丢弃而丢失。

## 四、红绿灯泳道合并（上一轮）

### 取什么、跳过什么

来源目录 `/trae/shared/agv2_ac275a…/redlight-files/`，8 个文件逐个对过 sha256：

| 文件 | sha256 | 处理 |
| --- | --- | --- |
| `content/entries/hmi/hmi-baidu-guide-signals.md` | `aac66393…18cd9` | 与现有一致，跳过 |
| `content/entries/remote-screen/fs-info-layer.md` | `6cf5795c…3793f` | 与现有一致，跳过 |
| `content/entries/hmi/hmi-traffic-light-render.md` | `900fb4da…ee39` | 新增，原样落入 |
| `content/entries/hmi/hmi-handoff-20261213.md` | `fd3346e6…2c18` | 整文件替换（差异只有 `updated` 与第 4 条那一句） |
| `content/entries/remote-screen/fs-surge-film.md` | `fb6f0392…0d2f` | **只合 §15.9 那一处**，其余不动 |
| `scripts/probe/traffic-light-probe.js` | `95b55628…156f` | 新增 |
| `scripts/probe/traffic-light-probe.ps1` | `97a4391d…f062` | 新增 |
| `docs/changes/redlight-changes.md` | `9a403887…f30e` | 改名为 `docs/changes/20261215-redlight.md`（日期前缀与库内命名一致），内容未改 |

### `fs-surge-film` 的合并口径（关键）

它那份 `fs-surge-film.md` 是**基于原始 322a639** 改的，整文件覆盖会把前几轮的改动全冲掉。实际只合了 §15.9「红绿灯」一段：

- 改前：`…已知线索是 com.mojoxing.light（红绿灯领航）浮窗与百度导航图层，读秒至今没被观测到。在拿到可读的数据通道之前，红绿灯层不实现。`
- 改后：`…通道已在 com.baidu.naviauto 22.2.1 的 smali 层核实（IGuideInfoListener.onTrafficLightInfoUpdated 的四层灯结构，见 hmi-baidu-guide-signals），字段语义与回调时机待探针确认；六条未知未清前，红绿灯层不实现（门禁不放宽）。com.mojoxing.light 浮窗仍是巡航灯备选。`
- 另取它 frontmatter 的 `updated: 2026-12-15`（它原文就是这天）。

核对结果（逐项确认没被覆盖）：

- frontmatter `files:` 仍是 **8 个附件**（`surge-v6-*` 全套 mp4/png），一项没少；
- §11「音画同步」那一行（`母版音轨与 WAV 互相关最佳偏移 0 采样、r 0.9916……`）原样在；
- 前几轮改动全在：§7 电平 `−3.28 dBTP`、§11 逐像素 ΔE 注、§13 显示口径 4032×284 与信息分工指向 `fs-info-layer`；
- `git diff 322a639` 对本文件只有 5 个 hunk：`updated`、§7、§11 注、§13、§15.9——没有整段删除或大范围重排。

### 新增了什么

1. **条目** `hmi-traffic-light-render`（`type: spec`、`status: draft`、tags 9 个、`chars` 16193）：四层选路（`mTrafficLights → mCrossLights → mDirectionLights → mPeriodLights`）、同路口多方向择一、颜色码映射、缺数整层不出（`stale` 3 s）、独立车道锚在 HUD 卡右缘外 24 px、环心 y=172，尺寸只引用 `fs-surge-film` §5/§8 的已验收值。
2. **探针包** `scripts/probe/traffic-light-probe.ps1`（PowerShell + adb）与 `traffic-light-probe.js`（Frida 动态代理 + 反射），六条未知各有阶段、判据、输出；结果只写 `scripts/probe/out/verdicts.json`，不自动改 Markdown。
3. **回写**：`fs-surge-film` §15.9、`hmi-handoff-20261213` 第 4 条（「待取证」→「通道已核实、未实测」）；`hmi-sr-handoff` 按它的说明未动。

### `caps.*` 为什么恒 `false`

契约里 `caps.endAt / caps.dist / caps.arc` 在探针确认前**恒为 `false`**，`endAtRaw / distRaw` 只透传、渲染层不解释。原因是 `mRemainDist` 的单位（U2）与 `mEndCountdownTime` 的秒/毫秒基准（U3）都还没验：一旦把这些 caps 置 `true`，渲染层就会把未知单位的裸数当米、把未知基准的时间戳当秒用，等于把未验数据伪装成已验数据。`false` 是留白机制，不是功能缺失。

### 探针的验证边界（只验了判读逻辑）

- 已做：`traffic-light-probe.ps1` 过 PowerShell 解析器 `ParseFile`（0 error）；`traffic-light-probe.js` 过 `node --check`；用合成事件把 U1–U6 判读链路跑通（六项全 PASS、`verdicts.json` 正常生成、退出码 0）。
- **没做**：没连真车、没真跑 Frida、没有一条实车事件。合成数据只证明「判读逻辑对不对」，**不代表真车结论**；U1–U6 的真实结果仍需按条目 §7.8 在车机上执行。

### data 的重新生成核对

按要求把 `data/` 的改动 strip 掉重来：删除 `data/*.json` 与 `llms.txt` 后重跑 `node scripts/build.mjs`，四份产物与删前逐字段一致（仅 `generated_at` / `modified` 时间戳不同），说明 data 完全是本工作区 76 条基线的构建产物，没有夹带任何泳道的旧产物。

## 五、构建与验证

```
$ cd /workspace/avatr06-hub-9nhdgyil
$ node scripts/build.mjs
构建完成：76 条内容，92 个附件（157037.76 KB），242 个标签
$ echo $?
0
```

| 指标 | 改前 | 改后 | 期望 |
| --- | --- | --- | --- |
| 退出码 | 0 | 0 | 0 |
| 条目 | 75 | **76** | 76 |
| 附件 | 92 | **92** | 92 |
| 标签 | 236 | 242 | — |
| hmi 条目 | 20 | 21 | — |

本轮新条目 `hmi-traffic-light-render` 在 `data/index.json` 的字段（逐项核对，无缺失）：`id`、`title`、`module: hmi`、`module_label: HMI 车机软件`、`type: spec`、`type_label: 规范`、`tags`（9 个，首位 `HMI`）、`summary`、`source`、`status: draft`、`updated: 2026-12-15`、`chars: 16193`、`path`、`url`（`/content/entries/hmi/hmi-traffic-light-render.md`）。`entries.json` 侧 `files: []`、`body` 完整。

**终版补丁独立复验**（干净工作树：`git worktree add --detach 322a639` → `git apply --check` → `git apply` → `node scripts/build.mjs`）：

```
$ git apply --check content-entries-fix.patch     # 21 个文件全部通过
$ git apply content-entries-fix.patch
$ node scripts/build.mjs
构建完成：76 条内容，92 个附件（157037.76 KB），242 个标签
$ echo $?
0
```

带出的文件 sha256 与各方来源逐一吻合：`hmi-traffic-light-render.md` = `900fb4da…ee39`、`traffic-light-probe.js` = `95b55628…156f`、`traffic-light-probe.ps1` = `97a4391d…f062`（均与 redlight 源文件一致）、`hmi-baidu-guide-signals.md` = `aac66393…18cd9`、`fs-info-layer.md` = `6cf5795c…3793f`、`fs-surge-film.md` = `8e14d158…3457`、`nocturne-spec.md` = `f8d803f0…c99987`、`pixel-diff.mjs` = `8a9bec0e…`；重建 data 与工作区逐字段一致。临时工作树已删。

---

## 六、`data/` 差异

- 本轮：`data/entries.json` +38/−9、`index.json` +39/−7、`entries.jsonl` +3/−2、`manifest.json` +4/−4（entries 75→76、tags 236→242、hmi 20→21）、`llms.txt` +4/−4、`files.json` 1 行（`generated_at`）。
- 累计（`322a639` → 现在）：`entries.json` 127 行、`entries.jsonl` 15 行、`index.json` 117 行、`manifest.json` 10 行、`llms.txt` 12 行、`files.json` 216 行。
- 条目层：新增 3 条（`fs-info-layer`、`hmi-baidu-guide-signals`、`hmi-traffic-light-render`）、改写 7 条（`fs-surge-film`、`fs-pd-unbounded-a`、`fs-widgets`、`music-lyrics`、`nocturne-spec`、`hmi-handoff-20261213`）、其余 66 条零变化。
- `files.json` 的 216 行仍是既有漂移（92 个附件 `modified` 刷新、7 个 `size_bytes`/`sha256` 变化、`total_bytes` −8610）；证据与处理见第三轮清单，本轮未新增变化（只有 `generated_at`）。

---

## 七、补丁

`content-entries-fix.patch`，基线 `322a639`，**21 个文件 / 5050 行**：

| 类别 | 文件 |
| --- | --- |
| 条目 | `hmi-traffic-light-render.md`（新增）、`hmi-baidu-guide-signals.md`（新增）、`fs-info-layer.md`（新增）、`nocturne-spec.md`（改写）、`hmi-handoff-20261213.md`、`fs-surge-film.md`、`fs-pd-unbounded-a.md`、`fs-widgets.md`、`music-lyrics.md` |
| 文档 | `docs/changes/20261215-redlight.md`（新增）、`docs/changes/20261214-nocturne-spec.md`（新增） |
| 数据 | `data/entries.json`、`entries.jsonl`、`index.json`、`manifest.json`、`files.json`、`llms.txt` |
| 工具 | `scripts/verify/pixel-diff.mjs`（新增）、`scripts/verify/README.md`（新增）、`scripts/probe/traffic-light-probe.ps1`（新增）、`scripts/probe/traffic-light-probe.js`（新增） |

```bash
git checkout 322a639
git apply --check content-entries-fix.patch
git apply content-entries-fix.patch
node scripts/build.mjs                     # 期望：76 条内容，92 个附件，242 个标签
node scripts/verify/pixel-diff.mjs --help
```

补丁不含 `entries-patch/`（交付物本身）与 `.attachments/`（上传件）。建议 commit message：

```
docs: 信息层 v3、百度引导灯接口清单与红绿灯上屏方案入库；电平口径统一 dBTP
```

## 八、证据强度：本条 vs「历史对话记录」（只写事实）

- **本条**：每条实质结论都指向可回查的代码位置——类名（`BMAGuidanceController`）、方法名（`addGuideInfoListenerOnMainThread`、`onTrafficLightInfoUpdated`）、字段名（`mRemainDist`、`mEndCountdownTime`、`mPos`）、以及两个静态数组的索引取值规则，来源写死为 `com.baidu.naviauto 22.2.1` 的 `dec_full` 反编译树（宝宝机）。可以拿同一棵树 grep 复核。未验的四类（是否触发、单位、时间基准、坐标体系）单列在 §7，并在 §0 表里逐行标「待探针」；§8 给了复跑命令；status=draft。
- **「历史对话记录」那类来源**：结论来自对话里的陈述，没有代码位置、原始文件或可复跑命令可回查；本轮在仓库与共享盘里没有找到名为「历史对话记录」的条目或文件（`content/entries/` 全文无「历史对话」「对话记录」字样），因此只能按来源形态对比，不能逐句核。
- **共同点**：两者都没有车上实测。本条缺「巡航回调是否触发 / 距离单位 / 时间戳基准 / 坐标体系」四项；对话记录类缺任何代码级凭据。
- 若「历史对话记录」指某份具体条目或文件，给我 id / 路径，我按原文重写这一段。

## 九、遗留风险

1. `hmi-baidu-guide-signals` 的 tags 首位已按库内约定改为 `HMI`；`status` 仍是 `draft`，六条待探针项一条未删。
2. §8 的可执行性已修（tag 定位、平台口径、listener 路径与搜索范围、双源校验改可选 + 反射打印取数），但**探针尚未在车上跑过**：百度进程真实 tag 名、巡航态是否回调、单位与时间基准仍全部未知。
3. 工具 `pixel-diff.mjs` 仍是重建版（原件丢失，33083 → 33082 字节差 1），ΔE 阈值仍是建议值、报告标「待确认」。
4. `fs-info-layer` 的 88 / 66 / 42 仍作为「提案，未采用」保留在正文里。
5. 「信息层三份文档」的指向仍未确认（第二轮清单二·B）。
6. **红绿灯六条未知一条未清**：`hmi-traffic-light-render` 是 `draft`，`caps.endAt / caps.dist / caps.arc` 恒 `false`，探针只验过判读逻辑（合成事件），没上过车；`门禁`（六条未知未清前不实现）原样保留。
7. **方向码与 `TurnInfo.turnKind` 的对应**是它另记的第七个口子，只有 smali 实证的码表，没有映射实证；探针会 dump `onTurnInfoUpdated` 供人工回填。
8. `entries-patch/` 已被自动提交带入仓库多个提交；推前记得 `git rm -r --cached entries-patch`。

## 十、基线迁移：rebase 到 `588f649`（其他机器已推 7 文件）

### 上游变化清单（`git diff 322a639 588f649 --stat`）

| 文件 | 变化 |
| --- | --- |
| `content/entries/hmi/hmi-nav-light-source.md` | **新增 151 行**（`type: spec`、`status: draft`、tags `[HMI, 导航, 红绿灯, 数据源, mojoxing, 百度, 高德, 契约]`） |
| `data/entries.json` | 326 行 |
| `data/entries.jsonl` | 147 行 |
| `data/files.json` | 296 行 |
| `data/index.json` | 182 行 |
| `data/manifest.json` | 8 行 |
| `llms.txt` | 10 行 |

合计 7 个文件 / +665 −455。仓库 `588f649` 树内共 **211** 个文件（不是 210）。已确认 clone 的 HEAD `588f649f57761e1b3f1591e181c344a58d1db863` 与你说的一致，远端没有再次前移。

### 怎么合的

| 类别 | 处理 |
| --- | --- |
| `data/*.json`、`llms.txt` | 两边 diff 全丢，`588f649` 上的原样保留，最后按 77 条统一 `build` |
| `content/files/**` | 我们的补丁本就不含，未动 |
| `hmi-nav-light-source.md` | 保留原样，**一个字节没删**：`568c4845…71a2`，与 `588f649` 内版本 sha 相同 |
| 我们改过的 5 个条目 | 上游**一个都没碰**（`git diff 322a639 588f649` 里没有 `fs-surge-film` / `fs-pd-unbounded-a` / `fs-widgets` / `music-lyrics` / `hmi-handoff-20261213`），因此全部干净落地，**没有逐 hunk 合并、没有冲突标记** |
| 我们新增的 3 条 | 直接新增（`fs-info-layer`、`hmi-baidu-guide-signals`、`hmi-traffic-light-render`） |
| `fs-surge-film.md` §15.9 | 上游没改过这段，按「用他们的措辞」的规则等价于**保留我们这版**；§7 dBTP、§11 ΔE 注、§13 显示口径三处原样在 |

实际执行：`git checkout -b merge-588f649 588f649` → `git apply --exclude='data/*' --exclude='llms.txt'`（21 文件里 15 个走这条，其余 6 个 data/llms 被排除）→ 本地 build 重生成 data。

### 口径矛盾已裁决：§15.9 补了一句限定

上一版列出的「读秒通道」口径矛盾，按裁定在 `fs-surge-film` §15.9 里补了一句限定（只动这一行）：在「通道已在 smali 层核实」之后写明——核实范围仅限**引导通道与四层灯结构接口存在**，**读秒通道仍未成立**（`SDK` 与 hook 只能保证引导、不保证读秒），详见 `hmi-nav-light-source`。门禁「六条未知未清前，红绿灯层不实现」原样保留，`hmi-nav-light-source` 未改一字。

改后 build 仍 `77 条内容，92 个附件，247 个标签`（exit 0），补丁 21 文件 / 6555 行（行数不变，是同一行内改写），sha256 更新为上表值；在干净 `588f649` 上重新 apply + build 复验通过，重建 data 与工作区逐字段一致。

### 原待裁决项记录（已按上条处理）

上游新增的 `hmi-nav-light-source` 在 summary 里写「**无通道时不实现红绿灯层**」「SDK 与 hook 只能保证引导、不保证读秒」，而我们这轮刚把 `fs-surge-film` §15.9 改成「**通道已在 smali 层核实**（`IGuideInfoListener.onTrafficLightInfoUpdated` 四层灯结构）」「六条未知未清前不实现」。

两者不构成文本冲突，但读起来像两种结论：他们强调「读秒没有通道」，我们强调「引导通道已核实、只是读秒待验」。目前按你的规则两边原文都保留（他们一字未动、我们 §15.9 原文保留），共存的字面口径是否要统一（比如在 §15.9 补一句「读秒通道仍未成立，见 `hmi-nav-light-source`」），等你定。

### 构建与复验

```
$ git checkout merge-588f649 && git apply --exclude='data/*' --exclude='llms.txt' …
$ node scripts/build.mjs
构建完成：77 条内容，92 个附件（157037.76 KB），247 个标签
$ echo $?
0
```

- 条目 **76 → 77**（+`hmi-nav-light-source`）、附件仍 **92**、标签 **236 → 247**（上游 8 个 tag 里 5 个是新的：`红绿灯`、`数据源`、`mojoxing`、`百度`、`高德`；`HMI`/`导航`/`契约` 复用）。
- `hmi-nav-light-source` 的 `status` 仍 `draft`，`hmi-traffic-light-render` 也仍 `draft`。

**干净基线复验**（`git worktree add --detach 588f649` → `git apply --check` → `git apply` → `build`）：21 个文件全部 apply 通过，输出 `77 条内容，92 个附件（157037.76 KB），247 个标签`，exit 0；重建 data 与合并工作区逐字段一致（仅 `generated_at` / `modified` 不同）。临时工作树已删。

### 终版补丁

| 项 | 值 |
| --- | --- |
| 文件 | `content-entries-fix.patch` |
| 基线 | **`588f649`**（不再是 `322a639`） |
| 文件数 | **21** |
| 行数 | **6555** |
| sha256 | `675e09d9c0ba92a82fb8a4ddd85d309d8b82248c57fbd7016bba50ecd1bbdb0b` |

组成：6 个改写条目（`fs-surge-film`、`fs-pd-unbounded-a`、`fs-widgets`、`music-lyrics`、`nocturne-spec`、`hmi-handoff-20261213`）+ 3 个新增条目（`fs-info-layer`、`hmi-baidu-guide-signals`、`hmi-traffic-light-render`）+ 2 份变更文档 + 4 个脚本（pixel-diff 及其 README、两个红绿灯探针）+ 6 个 data/llms 构建产物。

```bash
git checkout 588f649
git apply --check content-entries-fix.patch
git apply content-entries-fix.patch
node scripts/build.mjs      # 期望：77 条内容，92 个附件，247 个标签
```

## 十一、CI workflow（独立小补丁 `ci-workflow.patch`）

### 内容

`.github/workflows/ci.yml`，1 文件 / 53 行，基线 `588f649`，sha256 `d494bc3a7d67df0d8328410398107c9f09cd18e5f86499ec87923b38e88c1eba`。与 21 文件那份并存，未合并。

- 触发：`push` → `main`、`pull_request`；`runs-on: ubuntu-latest`；`permissions: contents: read`。
- `actions/checkout@v4` → `actions/setup-node@v4`（`node-version: 22`，注释说明 `build.mjs` 用全局 `WebSocket`）→ `node --version` → `node scripts/build.mjs` → `git diff --exit-code`（失败时用 `::error::` 打出两类可能原因）→ `actions/upload-artifact@v4`（`data/` + `llms.txt`）。
- 文件头一行注释说明「无 package.json / lock / 测试脚本，build.mjs 零依赖」，未造空 package.json，未用 `|| true`。

### 验证到什么程度（不夸大）

- YAML 语法：本沙箱系统 python 无 pyyaml，已装到 `/tmp/yv` venv 后 `yaml.safe_load` 通过；解析出的触发事件是 `push` / `pull_request`，步骤 6 个顺序正确，`permissions.contents=read`。
- 补丁在干净 `588f649` worktree 上 `git apply --check` 通过。
- **没有跑过 GitHub Actions**：本沙箱无 runner、无远端执行环境。只能说「YAML 语法合法、命令可在本地跑通」，不能说「CI 已通过」。

### 本地跑 `node scripts/build.mjs && git diff --exit-code` 的结果：**不干净**

在干净 `588f649` worktree 上应用 21 文件补丁并**提交**，再跑 `node scripts/build.mjs && git diff --exit-code`：构建成功（77 / 92 / 247），但 `git diff` 立刻报出 5 个文件差异，**退出码 1**：

```
 data/entries.json  |   2 +-
 data/files.json    | 186 ++++++++++++++++++++-------------------
 data/index.json    |   2 +-
 data/manifest.json |   2 +-
 llms.txt           |   2 +-
 5 files changed, 97 insertions(+), 97 deletions(-)
```

逐行分类：除时间戳外**没有任何内容差异**——唯一的非时间戳差异是 `llms.txt` 的「生成时间」那一行。也就是说，**补丁里的 data 与内容是同一条 build 出来的、彼此同步**，不是「忘记重建」也不是「手改 data」。

根因在 `scripts/build.mjs` 本身不确定：

- L273 `const generatedAt = new Date().toISOString();` → 每次构建都取当前时间，写进 `entries.json` / `files.json` / `index.json` / `manifest.json` 与 `llms.txt`；
- L128 `modified: stat.mtime.toISOString()` → 92 个附件的 mtime，CI 里 checkout 出来的 mtime 永远等于 checkout 时间，因此 `files.json` 每次必然大面积变化。

结论：**按你给的这条 CI 写法，`git diff --exit-code` 在每次运行都会失败**，包括内容完全正确的时候。我没有擅自改 `build.mjs`（超出「只做 CI」范围），也没在 workflow 里用 `|| true` 或放宽校验。三条可选路线，等你定：

1. **让 build 确定化**（推荐，治本）：`generatedAt` 依次取 `SOURCE_DATE_EPOCH` → 环境变量 → 若在 git 仓库内取 HEAD 提交时间，否则退回当前时间；`modified` 改用 `git log -1 --format=%ct` 或干脆从 `files.json` 里读取旧值保留。改完后 `git diff --exit-code` 才有意义。
2. **CI 里只比对内容**：`git diff --exit-code` 之前先把时间戳行归一化（如 `git diff -- data llms.txt | grep -vE 'generated_at|生成时间|"modified"'`），能抓「忘重建 / 手改 data」，但抓不到 mtime 漂移。
3. **接受现状**：CI 只当构建冒烟测试（`build.mjs` 退出码 0），不校验产物一致性——但这样就丢掉你想要的那两类保护。

第 1 条要动 `build.mjs` 约 10 行、并会重写 `data/*` 一次；等你点头我再做，并会连带更新 21 文件补丁里的 data。

## 十二、可复现构建改造 + CI 合并入终版补丁

`ci-workflow.patch` 已删除，CI workflow 与 21 文件补丁合成**一份**：`content-entries-fix.patch`，基线 `588f649`，**23 文件 / 6682 行**（21 + `scripts/build.mjs` + `.github/workflows/ci.yml`），sha256 `aa1ad8ab9f12906f4ee7ae8603d3e1821ac440b4cd19f72134e220c392feaa0b`。你说「21 → 22」，实际是 23，因为 `build.mjs` 本身也进了补丁。

### `scripts/build.mjs` 改了哪几行（共 4 处、约 30 行）

| 位置（改后行号） | 改动 |
| --- | --- |
| L8 | 新增 `import { execFileSync } from "node:child_process";` |
| L114–137 | 新增 `collectGitCommitTimes()`：一次 `git log --format=@@%cI --name-only --relative -- content/files` 建「路径 → 最后提交时间」映射（输出按新到旧，首次命中即最新；`maxBuffer` 64 MB；git 不可用/非仓库时返回空 Map，不抛错） |
| L139 / L155 | `collectFiles()` 里取一次映射，`modified: gitTimes.get(...) || stat.mtime.toISOString()` —— 92 个附件只起 **1 个** git 进程 |
| L300–302 | `generatedAt`：有 `SOURCE_DATE_EPOCH` 取它（Unix 秒 → ISO8601），否则仍 `new Date()`，本地行为不变 |

### workflow 加了什么

- checkout 增加 `fetch-depth: 0`（`modified` 依赖各附件的最后一次提交时间，浅克隆只有 HEAD 一个提交，大部分文件会退回 mtime）。
- `node --version` 之后、`Build` 之前插入：

```yaml
      - name: Freeze build timestamp
        run: echo "SOURCE_DATE_EPOCH=$(git log -1 --format=%ct)" >> "$GITHUB_ENV"
```

### 三条验收测试的实际结果

**测试 1（干净树重建一致性）**：干净 `588f649` → apply 本补丁 → 提交 → 再 build → `git diff --exit-code`。**分两种口径，结论不同，必须说明**：

| 口径 | 结果 |
| --- | --- |
| 按你的步骤原样（构建时**不**设 SDE，CI 时 SDE=HEAD 提交时间） | **exit 1**，但差异只剩 `generated_at` 一行 × 5 个文件（`entries.json`/`files.json`/`index.json`/`manifest.json`/`llms.txt`）。原因是提交里的 `generated_at` 是构建当时的时间，CI 用的是**提交时间**，两者必然差几秒 |
| 构建与提交用同一个 SDE（`SOURCE_DATE_EPOCH=X` build，`GIT_COMMITTER_DATE=@X` 提交，CI 里 `SDE=$(git log -1)` 正好等于 X） | **exit 0** |
| `git diff -I'"generated_at"' -I'生成时间' --exit-code` | **exit 0** |

改造前 `files.json` 一次重建会变 186 行（92 条 mtime 全漂），改造后 **1 行**（只有 `generated_at`）——92 个附件的 mtime 漂移已被彻底消除，git 时间映射生效（验证：92 条 `modified` 全部取自提交时间，无一条等于 checkout 的 mtime）。

留下的问题只有一个：**`generated_at` 与「HEAD 提交时间」自指**。任何提交都无法在自己被构建之前知道自己的提交时间，所以按 workflow 现在的写法，日常流程（本地 build → commit → push）在 CI 里会红，且错的只是那一行时间戳，不是内容。两条已验证的修法，等你选：

- **A（一行改动，推荐）**：`Verify build output is committed` 里把 `git diff --exit-code` 换成 `git diff -I'"generated_at"' -I'生成时间' --exit-code`。已测：正式场景 exit 0，测试 3/4 仍 exit 1，两类错都抓得住。
- **B（保持严格 diff）**：`Freeze build timestamp` 改为从**已提交的** `data/manifest.json` 读 `generated_at` 作为 SDE（`node -e` 取时间戳），而不是 `git log -1`。这样「已提交的产物」就是基准，重建可复现；代价是 `generated_at` 本身不再被校验。

我没有擅自选 A 或 B，workflow 现在按你的原文（`git log -1 --format=%ct`）交付。

**测试 3（改 content 忘记重建）**：改 `hmi-traffic-light-render.md` 正文一个字、不 build → `git diff --exit-code` **exit 1**，`1 file changed, 1 insertion(+)`。

**测试 4（手改 data）**：直接改 `data/index.json` 一个 `title` 字段 → `git diff --exit-code` **exit 1**，`1 file changed, 2 insertions(+), 2 deletions(-)`。

### 干净基线复验

干净 `588f649` worktree → `git apply`（23 文件全过）→ 提交 → `SOURCE_DATE_EPOCH=1797264598 node scripts/build.mjs`：

```
构建完成：77 条内容，92 个附件（157037.76 KB），247 个标签
build exit=0
diff exit=0
```

即带本补丁的基线上「应用 → 构建 → 与提交无差异」成立（`1797264598` 就是补丁里 `generated_at` 对应的秒值）。

### 仍然没有做的事

- **没有跑过 GitHub Actions**（沙箱无 runner）。CI 相关的结论只到「YAML 语法合法（venv 里 pyyaml 解析通过）、命令在本地依次跑通、三条负向/正向测试结果如上」。
- 未验证 CI 上 `actions/upload-artifact@v4` 的实际产物，仅确认步骤配置合法。

## 十三、校验改为忽略时间戳行（选 A）

`content-entries-fix.patch` 已按 A 重出：基线 `588f649`，**23 文件 / 6683 行**，sha256 `0bb65ddafc48cdd041768ec26e42fd129f7da78001cdce671fbbedb43e38e6d8`（比上一版多 1 行，是新增的一行注释）。

workflow 里只改校验步（其余不动）：

```yaml
      - name: Verify build output is committed
        run: |
          # 只忽略构建时间戳那一行（generated_at / llms.txt 的「生成时间」），其余逐字节严格比。
          if ! git diff -I'"generated_at"' -I'生成时间' --exit-code; then
```

`Freeze build timestamp`（`SOURCE_DATE_EPOCH=$(git log -1 --format=%ct)`）、`fetch-depth: 0`、artifact 上传、失败提示文字都保持原样。YAML 用 venv 里的 pyyaml 重新解析通过。

复核结果（干净 `588f649` worktree，apply → 提交 → 按 CI 顺序跑）：

| 场景 | 命令 | 退出码 |
| --- | --- | --- |
| 正常（时间戳差几秒） | build → `git diff -I… --exit-code` | **0** |
| 改 content 忘记重建（把 `hmi-traffic-light-render` 标题里「红绿灯」改成「红绿灯（测试）」后**只提交 md**，再 build） | 同上 | **1**（`6 files changed, 10 insertions(+), 10 deletions(-)`，差异在 `entries.json` / `index.json` / `entries.jsonl` / `llms.txt` 等正文与索引行） |
| 手改 data（给 `data/index.json` 首个 `title` 加 `X` 并提交，再 build） | 同上 | **1**（`5 files changed, 7 insertions(+), 7 deletions(-)`） |

补记一处自测纠正：第一次做「忘记重建」时只往 md 末尾加了一个空行，md 提交后 build 出来的产物与原来完全一致，退出码 0——那是**探针本身无效**（空行不进正文），不是校验失效；换成真实改一个字之后按预期变红。这条写在这里，免得后人把那次 0 当成校验漏检。

**干净基线复验**：`git apply`（23 文件全过）→ 提交 → `SOURCE_DATE_EPOCH=1797264598 node scripts/build.mjs` → `77 条内容，92 个附件，247 个标签`，build exit 0、校验 exit **0**。

**仍未做**：没有跑过 GitHub Actions（沙箱无 runner），以上全部是本地按 CI 步骤顺序复跑的结果。
