# 改动清单 · avatr06-hub（2026-12-14，第四轮 / 累计）

## 结论

- **本轮新增**：`hmi-baidu-guide-signals` 入库（`status: draft` 保持）。入库前做了三道核对，发现 4 处问题，**按你的要求没有改内容**，全部列在下面。
- 前三轮 7 条改动（远端屏 / 音乐 / 字号 / 工具入库）保持不动。
- 构建：`node scripts/build.mjs` 退出码 0，条目 **74 → 75**、附件 **92**、标签 **234 → 236**。
- 补丁：累计版 `content-entries-fix.patch`，基线 `322a639`，**14 个文件 / 2698 行**（含之前 13 个 + 本条新条目）。
- 基线状态：沙箱又自动提交了两次（`0494368`、`efe7de4`），现在历史是 `322a639 → 07935bc → 0494368 → efe7de4`。累计补丁始终以 `322a639` 为基线对比**工作树**、并剔除 `entries-patch/` 与 `.attachments/`，所以被打乱的是本地提交历史，不是补丁基线——这份补丁仍能一次落到 `322a639`（已在干净工作树复验，见三）。

---

## 一、入库

| 项 | 值 |
| --- | --- |
| 源文件 | `.attachments/file_jw88.sarqt2s-t-bd4b5b89/file_jw88.sarqt2s-t_hmi-baidu-guide-signals.md` |
| 落点 | `content/entries/hmi/hmi-baidu-guide-signals.md` |
| 字节一致 | 源与副本 sha256 同为 `3ddc4180569efc517c5f3771016015788bdb72351ec2e9ad0d32d5321670840f`（未改一字） |
| 状态 | `draft` 保持原样 |

## 二、三道核对（只报，未改）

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
- ❌ **`tags` 首个不是模块中文名**：本条是 `百度改包`，而库内 19 条 hmi 条目的首个 tag 全是 `HMI`（`hmi-adb-debug`、`hmi-architecture` 等无一例外）。`module_label` 落成「HMI 车机软件」，但 tags 首位不跟随。
- 标签重复检查：7 个 tag 里 5 个是库内已有（`百度改包`、`导航`、`红绿灯倒计时`、`接口`、`反解`），2 个新增（`巡航`、`自绘地图`）；没有另造与既有标签同义的近重复（最接近的既有标签是 `微地图`，语义不同）。标签总数 234 → 236。

---

## 三、构建与验证

```
$ cd /workspace/avatr06-hub-9nhdgyil
$ node scripts/build.mjs
构建完成：75 条内容，92 个附件（157037.76 KB），236 个标签
$ echo $?
0
```

| 指标 | 改前 | 改后 | 期望 |
| --- | --- | --- | --- |
| 退出码 | 0 | 0 | 0 |
| 条目 | 74 | **75** | 75 |
| 附件 | 92 | **92** | 92 |
| 标签 | 234 | 236 | — |
| hmi 条目 | 19 | 20 | — |

`data/index.json` 新条目字段（逐项核对，无缺失）：`id`、`title`、`module: hmi`、`module_label: HMI 车机软件`、`type: reference`、`type_label: 参考`、`tags`（7 个）、`summary`、`source`、`status: draft`、`updated: 2026-12-14`、`chars: 9489`、`path`、`url`（`/content/entries/hmi/hmi-baidu-guide-signals.md`）。`entries.json` 侧 `files: []`、`body` 完整。

补丁独立复验（干净工作树 `git worktree add --detach 322a639` → `git apply` → `build`）：`75 条内容，92 个附件（157037.76 KB），236 个标签`，exit 0；补丁带出的新条目 sha256 与上传件一致（`3ddc4180…`），`pixel-diff.mjs` 仍是 `8a9bec0e…`；重建 data 与工作区逐字段一致。临时工作树已删。

---

## 四、`data/` 差异

- 本轮（相对 `efe7de4`）：`entries.json` +33/−3、`index.json` +32/−3、`manifest.json` 8 行（entries 75、tags 236、hmi 20）、`llms.txt` 8 行、`entries.jsonl` +1、`files.json` 1 行（`generated_at`）。
- 累计（`322a639` → 现在）：`entries.json` 81 行、`entries.jsonl` 10 行、`index.json` 72 行、`manifest.json` 10 行、`llms.txt` 12 行、`files.json` 216 行。
- 条目层：新增 2 条（`fs-info-layer`、`hmi-baidu-guide-signals`）、修改 4 条、其余 69 条零变化。
- `files.json` 的 216 行仍是既有漂移（92 个附件 `modified` 刷新、7 个 `size_bytes`/`sha256` 变化、`total_bytes` −8610）；证据与处理见第三轮清单，本轮未新增变化（只有 `generated_at`）。

---

## 五、补丁

`content-entries-fix.patch`，基线 `322a639`，14 个文件 / 2698 行：

| 类别 | 文件 |
| --- | --- |
| 条目 | `hmi-baidu-guide-signals.md`（新增）、`fs-info-layer.md`（新增）、`fs-surge-film.md`、`fs-pd-unbounded-a.md`、`fs-widgets.md`、`music-lyrics.md` |
| 数据 | `data/entries.json`、`entries.jsonl`、`index.json`、`manifest.json`、`files.json`、`llms.txt` |
| 工具 | `scripts/verify/pixel-diff.mjs`（新增）、`scripts/verify/README.md`（新增） |

```bash
git checkout 322a639
git apply --check content-entries-fix.patch
git apply content-entries-fix.patch
node scripts/build.mjs                     # 期望：75 条内容，92 个附件，236 个标签
node scripts/verify/pixel-diff.mjs --help
```

补丁不含 `entries-patch/`（交付物本身）与 `.attachments/`（上传件）。建议 commit message：

```
docs: 信息层 v3 与百度引导灯接口清单入库，字号收敛撤回，电平口径统一 dBTP
```

## 六、证据强度：本条 vs「历史对话记录」（只写事实）

- **本条**：每条实质结论都指向可回查的代码位置——类名（`BMAGuidanceController`）、方法名（`addGuideInfoListenerOnMainThread`、`onTrafficLightInfoUpdated`）、字段名（`mRemainDist`、`mEndCountdownTime`、`mPos`）、以及两个静态数组的索引取值规则，来源写死为 `com.baidu.naviauto 22.2.1` 的 `dec_full` 反编译树（宝宝机）。可以拿同一棵树 grep 复核。未验的四类（是否触发、单位、时间基准、坐标体系）单列在 §7，并在 §0 表里逐行标「待探针」；§8 给了复跑命令；status=draft。
- **「历史对话记录」那类来源**：结论来自对话里的陈述，没有代码位置、原始文件或可复跑命令可回查；本轮在仓库与共享盘里没有找到名为「历史对话记录」的条目或文件（`content/entries/` 全文无「历史对话」「对话记录」字样），因此只能按来源形态对比，不能逐句核。
- **共同点**：两者都没有车上实测。本条缺「巡航回调是否触发 / 距离单位 / 时间戳基准 / 坐标体系」四项；对话记录类缺任何代码级凭据。
- 若「历史对话记录」指某份具体条目或文件，给我 id / 路径，我按原文重写这一段。

## 七、遗留风险

1. `hmi-baidu-guide-signals` 的 tags 首位不合库内约定（`百度改包` 而非 `HMI`），未改；要不要统一由你定。
2. §8 的判据依赖方法名进 logcat、依赖 `com.mojoxing.light` 可读秒，两点目前都不成立（二·B 1、4）。
3. 工具 `pixel-diff.mjs` 仍是重建版（原件丢失，33083 → 33082 字节差 1），ΔE 阈值仍是建议值、报告标「待确认」。
4. `fs-info-layer` 的 88 / 66 / 42 仍作为「提案，未采用」保留在正文里。
5. 「信息层三份文档」的指向仍未确认（第二轮清单二·B）。
6. `entries-patch/` 已被自动提交带入仓库多个提交；推前记得 `git rm -r --cached entries-patch`。
