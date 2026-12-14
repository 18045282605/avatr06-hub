# 改动清单 · avatr06-hub 条目修正（2026-12-14，第三轮）

## 结论

- 三轮共 **7 条**全部落地：第一轮 5 条（1、2、3、5、7）、第二轮 2 条（字号收敛撤销、§11 音频 dBTP）、第三轮 1 条（补 `scripts/verify/pixel-diff.mjs`）。
- 第 4 / 6 条按你的裁定撤销，`fs-layout-spec` 全文未动。
- 构建：`node scripts/build.mjs` 退出码 0，条目 **74**、附件 **92**、标签 **234**。
- 补丁：**只出累计版** `content-entries-fix.patch`（基线 `322a639`，13 个文件）。上一轮的增量版已删除——它不含本轮新增的 `scripts/verify/*`，留着会误用。

> 沙箱环境又自动提交了一次：现在历史是 `322a639`（init）→ `07935bc`（第一轮）→ `0494368`（第二轮）。累计补丁仍以 `322a639` 为基线、并剔除 `entries-patch/` 交付物目录，所以不受这两次自动提交影响。

---

## 一、本轮改动（第 2 条：工具入库）

### 1. 路径可读性（先确认，再动手）

| 路径 | 结果 |
| --- | --- |
| `/trae/shared/agv2_ac275a347a2bef9bdf3a0106dbf936d2821755f1/verify-tool/pixel-diff.mjs` | **可读**，33082 字节 / 888 行 |
| `/trae/shared/agv2_ac275a347a2bef9bdf3a0106dbf936d2821755f1/verify-tool/VERIFY.txt` | **可读**，5258 字节 |

校验记录里的 sha256 与文件实际一致：`8a9bec0eda408c68e938274a307f884f4fffb21f3357d2ea776d09ce5fcbc24a`。

### 2. 复制进仓库（原样，未改代码）

- `scripts/verify/pixel-diff.mjs`：`cp` 原文件，复制后 sha256 与源文件相同（`8a9bec0e…c24a`），33082 字节 / 888 行。
- 补丁复验时在干净工作树里再算一次，sha256 仍是 `8a9bec0e…c24a`，确认补丁携带的是同一份字节。
- 该文件不参与 `scripts/build.mjs`（构建只读 `content/`），所以附件数仍是 92。

### 3. `--help` 输出（原样记录，退出码 0）

```
$ node scripts/verify/pixel-diff.mjs --help
pixel-diff 0.1.0 — 逐像素 ΔE 回归（E-03）

用法：
  node scripts/verify/pixel-diff.mjs --frames <PNG 目录> (--video <mp4> | --decoded-dir <目录>) [选项]

必填：
  --frames <dir>        源 PNG 帧目录（参考帧）。文件名末段数字视为帧号，如 frame_01240.png
  --video <file>        待检视频。需要 ffmpeg / ffprobe，自动解码抽帧后比对
  --decoded-dir <dir>   已解码帧目录。没有 ffmpeg 时用这个；与 --video 二选一

选项：
  --from <n>            起始帧号，默认 0
  --to <n>              结束帧号，默认取参考帧目录的最大帧号
  --step <n>            抽样步长，默认 10（每 10 帧取 1）
  --transition <a-b>    该区间全量比对，默认 1240-1430；传 off 关闭
  --formula <name>      de2000（默认）| de76
  --threshold <number>  单帧 max ΔE 阈值；默认 de2000=2.0 / de76=5.0（建议值，待确认）
  --out <base>          报告基名，写出 <base>.json 与 <base>.md；默认 out/pixel-diff/pixel-diff-report
  --keep-decoded        保留从视频解出的临时帧目录（默认跑完删除）
  -h, --help            显示本帮助

退出码：
  0  全部比对帧的 max ΔE ≤ 阈值
  1  存在超阈值帧
  2  参数 / 输入错误（含缺少 ffmpeg、目录不存在、无可比对帧）

示例：
  node scripts/verify/pixel-diff.mjs --frames out/surge-v6-frames \
    --video content/files/remote-screen/20261214/surge-v6-master-4032x284.mp4 \
    --out out/pixel-diff/surge-v6
  node scripts/verify/pixel-diff.mjs --frames out/surge-v6-frames --decoded-dir out/surge-v6-mp4-frames

说明：
  ΔE 阈值由 --threshold 指定；默认值仅为建议，E-03 尚无冻结数值，报告中标注「待确认」。
```

### 4. 新增 `scripts/verify/README.md`

写清五件事：工具用途（E-03 逐像素 ΔE 回归，不参与 build）、参数表（必填 3 个 + 选项 8 个 + 退出码）、默认抽样（`from=0` / `to=` 最大帧号 / `step=10` / `transition=1240-1430`，2052 帧夹具下 377 帧）、阈值口径（**工具建议值待确认**，`thresholdStatus: suggested-unconfirmed`，验收必须显式传 `--threshold`）、来源（**重建版，非原件逐字节副本**：原件随 `/workspace/lane-a` 丢失，33083 → 33082 字节差 1、行数 888 一致，sha256 `8a9bec0e…c24a`，Sharma 14 组已复验 14/14、最大误差 0.00004173 < 0.0002，Node v22.23.4）。

### 5. `fs-surge-film` §11 措辞

未改。工具体已经在 `scripts/verify/pixel-diff.mjs`，那句「比对工具已就绪（`scripts/verify/pixel-diff.mjs`）」现在成立。

---

## 二、前两轮已改条目（复核用，未回退）

| # | 文件 | 落点 |
| --- | --- | --- |
| 1 | `fs-surge-film.md` | §7 电平 `−3.28 dBTP`（样本峰值 −3.30 dBFS）+ 实测来源；§11 新增 ΔE 注（L228）；§13 显示口径 4032×284；§13 信息分工指向 `fs-info-layer`；§11 音频行改 `−3.28 dBTP`（L222） |
| 2 | `music-lyrics.md` | 远端屏适配重写：主播放页保留封面，远端屏封面卡按空间弹性，判定条件归 `fs-info-layer` |
| 3 | `fs-pd-unbounded-a.md` | L7 / L36 / L47 `y 48..235` → `y 48–236` |
| 4 | `fs-info-layer.md` | 字号一节改为「提案，未采用」，写明与 100/60/56 冲突、改字号会推翻 IoU 0.9303 |
| 5 | `fs-widgets.md` | 占位卡限有壳页面；禁止事项新增「远端屏无壳信息层整层不出」 |
| 7 | `fs-info-layer.md` | 新建 81 行：四态、主体分配、字号（提案未采用）、封面卡三档、导航卡外部 HUD 接口、数字逐跳、第一法则、出处 |

---

## 三、构建验证

```
$ cd /workspace/avatr06-hub-9nhdgyil
$ node scripts/build.mjs
构建完成：74 条内容，92 个附件（157037.76 KB），234 个标签
$ echo $?
0
```

stderr 为空。

| 指标 | 改前 | 改后 | 期望 |
| --- | --- | --- | --- |
| 退出码 | 0 | 0 | 0 |
| 条目 | 73 | **74** | 74 |
| 附件 | 92 | **92** | 92 |
| 标签 | 231 | 234 | — |
| remote-screen 条目 | 26 | 27 | — |

补丁独立复验：干净工作树（`git worktree add --detach 322a639`）→ `git apply` → `node scripts/build.mjs` = `74 条内容，92 个附件（157037.76 KB），234 个标签`，exit 0；`node scripts/verify/pixel-diff.mjs --help` 正常；重建出的 `data/*.json` 与工作区逐字段一致（仅 `generated_at` / `modified` 不同）。临时工作树已删。

---

## 四、`data/` 差异核对

- 本轮加工具**不影响任何条目**：`data/entries.json`、`index.json`、`manifest.json`、`files.json`、`llms.txt` 相对上一轮只有 `generated_at` / 生成时间变化，各 1 行。
- 累计口径（`322a639` → 现在）：`entries.json` 52 行、`entries.jsonl` 9 行、`index.json` 44 行、`manifest.json` 8 行、`llms.txt` 10 行、`files.json` 216 行。
- 条目层：新增 `fs-info-layer` 1 条、修改 4 条、其余 69 条零变化。
- `data/files.json` 的 216 行仍是**既有漂移**（非本次编辑）：92 个附件 `modified` 刷新，7 个附件 `size_bytes` / `sha256` 变化，`total_bytes` 160815272 → 160806662（−8610）。证据：`git status` 对 `content/files/` 零改动，但 `HEAD` 里 `data/files.json` 记录与磁盘不符——如 `camera-line-receipt-v5.7.md` 记 156606 字节 / `84a4c2de…`，磁盘实为 156598 / `fbc72f56…`（差 8 字节，CRLF→LF 特征）。rebuild 把它纠正；因 `llms.txt` 附件总字节同出一次构建，保留以免两份产物互相矛盾。

---

## 五、补丁

`content-entries-fix.patch`，基线 `322a639`，13 个文件 / 2333 行：

| 类别 | 文件 |
| --- | --- |
| 条目 | `music-lyrics.md`、`fs-pd-unbounded-a.md`、`fs-surge-film.md`、`fs-widgets.md`、`fs-info-layer.md`（新增） |
| 数据 | `data/entries.json`、`data/entries.jsonl`、`data/index.json`、`data/manifest.json`、`data/files.json`、`llms.txt` |
| 工具 | `scripts/verify/pixel-diff.mjs`（新增，888 行）、`scripts/verify/README.md`（新增） |

```bash
git checkout 322a639
git apply --check content-entries-fix.patch
git apply content-entries-fix.patch
node scripts/build.mjs        # 期望：74 条内容，92 个附件
node scripts/verify/pixel-diff.mjs --help
```

建议 commit message：

```
docs(remote-screen): 信息层 v3 入库，字号收敛撤回，电平口径统一 dBTP；新增逐像素 ΔE 校验工具
```

## 六、遗留风险

1. **工具是重建版**：原件随沙箱重建丢失，33083 → 33082 字节（差 1）、行数一致；Sharma 14 组与行为核对已复验，但没有与原件的逐字节 diff。日后若找到原件应以原件重新比对并更新 sha256。
2. **ΔE 阈值未冻结**：默认 de2000=2.0 / de76=5.0 是工具建议值，报告标「待确认」；E-03 验收前必须由验收方给定 `--threshold`。
3. `fs-info-layer` 的「字号（提案，未采用）」保留了 88 / 66 / 42 作为提案值，与 `fs-surge-film` §8 的 100 / 60 / 56 靠文字区分；嫌混淆可直接删这三个数。
4. `fs-info-layer` 的「执行窗口」定义与「距离 5 m / 倒计时 1 s 一跳」取自 `fs-surge-film`；若信息层 v3 原文另有定义需替换。
5. 「信息层三份文档」仍未确认指向；当前引 `fs-surge-film`、`fs-layout-spec`、`fs-widgets`（完整说明见第二轮清单二·B）。
6. `entries-patch/` 已被两次自动提交带入仓库；推前记得 `git rm -r --cached entries-patch`，别把补丁和清单本身推上去。
