# 改动清单 · avatr06-hub 条目修正（2026-12-14，第二轮）

结论先行：

- **第一轮 5 条**（1、2、3、5、7）保持不动，未回退。
- **第二轮 3 条**：第 1 条（字号收敛撤销）**已落**；第 3 条（§11 音频改 dBTP）**已落**；第 2 条（补 `scripts/verify/pixel-diff.mjs`）**未落，卡在找不到工具本体**，见二·C。
- 第 6 条按你的裁定一并作废，`fs-layout-spec` 全文未动。
- 构建：`node scripts/build.mjs` 退出码 0，条目 **74**、附件 **92**、标签 **234**。

补丁有两份，取决于你从哪个基线上打：

| 文件 | 基线 | 内容 | 验证 |
| --- | --- | --- | --- |
| `content-entries-fix.patch` | `322a639`（原始 init） | 两轮全部改动，11 个文件 | 干净工作树应用 + build 通过 |
| `content-entries-fix-delta.patch` | `07935bc`（沙箱自动提交） | 只有本轮 3 条，8 个文件 | 干净工作树应用 + build 通过 |

> 说明：本轮开始时发现环境把第一轮改动**自动提交**成了 `07935bc feat: update workspace`（包含 `entries-patch/` 交付物目录）。所以增量补丁以 `07935bc` 为基线；累计补丁仍以原始 `322a639` 为基线，且**已剔除 `entries-patch/`**，不会把交付物自己打进补丁。两份补丁都只含内容与 data，不含 `entries-patch/`。

---

## 一、本轮改动（逐条：文件、行号、依据）

### 1. 字号收敛撤销（第 4 条撤回，第 6 条作废）

**`content/entries/remote-screen/fs-info-layer.md`（L43–50，原「字号纪律」整节重写为「字号（提案，未采用）」）**

- 原文（第一轮我落的）：`## 字号纪律` + 4 条「主角位只允许 88 / 66 / 42 + 20」的执行纪律。
- 改为：

```md
## 字号（提案，未采用）

曾有一版主张把主角位字号收敛成 **88 / 66 / 42** 加既有微标签 **20**，**未采用**，不执行：

- 原因一：与已验收的 100 / 60 / 56（时间、挂档 D、READY，见 `fs-surge-film` §8「版式与字体」）冲突，那三档是现行真源。
- 原因二：改字号会推翻字形验收——`21:47` 的像素比对是按 100px 跑的，IoU 0.9303（Arial 对照 0.3476），换字号等于整条重验。

现行口径：主角位字号以 `fs-surge-film` §8 为准，本文不另立档位；无论哪个态，都不因为信息层而改字号。
```

- L77–79「详细出处」同步一句话：`fs-surge-film` §5 的三基线 74 / 152 / 220 标注为「纵向基线，不是字号」，并写明 §8 是主角位字号的现行真源。
- 依据：你的裁定——74/152/220 是纵向基线不是字号，字号真源保留 `fs-surge-film` §8 的 100/60/56，已验收字形比对按 100px 做，不能改。
- 未动的文件：`fs-layout-spec.md`（第 6 条作废，一句没加）、`fs-surge-film.md` §8（100/60/56 原样）、`fs-pd-unbounded-a.md` 的 168:84（原样）。

### 3. §11 音频行统一 dBTP

**`content/entries/remote-screen/fs-surge-film.md`（L222）**

- 原文：`| 音频 | PASS，AAC 48 kHz 立体声；−19.0 LUFS、真峰值 −3.3 dBFS |`
- 改为：`| 音频 | PASS，AAC 48 kHz 立体声；−19.0 LUFS、真峰值 −3.28 dBTP |`
- 依据：与 §7（L139，第一轮已改）统一；实测真峰值 −3.28 dBTP、样本峰值 −3.30 dBFS，验收表这一行说的是真峰值，写 dBTP。

### 2. 补 `scripts/verify/pixel-diff.mjs` —— **未完成，见二·C**

---

## 二、没改 / 对不上的地方

### A. 第 4 / 6 条 —— 已按裁定撤销，不是挂起

第一轮我挂起这两条的理由（`fs-layout-spec` 无 74/152/220、`fs-surge-film` §8 主角位是 100/60/56 与本轮前提冲突）与你现在的裁定一致，现按裁定落成「提案，未采用」并写明两条原因。`fs-layout-spec` 未改，第 6 条作废。

### B. 第 7 条「信息层三份文档」—— 指向仍不明

库内没有标题含「信息层 v1 / v2 / v3」的三份文档，共享盘里也只有泳道 B 的音频实测。当前「详细出处」按库内实际承载信息层细节的三份落：`fs-surge-film`、`fs-layout-spec`、`fs-widgets`。若你指另外三份，给 id 或路径，我替换。

### C. `scripts/verify/pixel-diff.mjs` —— **找不到工具，未能入库**

你给的路径 `/workspace/lane-a/scripts/verify/pixel-diff.mjs` 不存在，同目录的副本也不存在。核查范围与结果：

- `/workspace/` 下只有本仓库、`entries-patch/`、`.uploads/`、`.screenshots/`，**没有 `lane-a`**；
- 全盘 `find / -maxdepth 4 -name "pixel-diff*"`、`-name "lane-a"` 均无结果；
- 共享盘 `/trae/shared/agv2_…/` 下只有 `lane-b/`（音频实测：`scripts/audio/measure.mjs`、`measure.json` 等），没有逐像素回归泳道的任何产物；
- 本仓库 `scripts/` 现有 `build.mjs` + 12 个 `.ps1`，没有 `verify/` 子目录。

所以这一条**没法按「把现成文件搬进仓库」的方式完成**，我也没有自己写一个顶上（那不是你要的「现成工具」，写出来还得替你保证 ΔE 口径正确）。需要你二选一：

1. 把 `pixel-diff.mjs` 放到共享盘 `/trae/shared/agv2_405152e48dbefaabbe781fa7d3ef9e81211acda7/` 下（任意子目录），我搬进 `scripts/verify/` 并跑 `--help` 记录输出；
2. 或者允许我在仓库里现场写一个最小可用版（Node、零依赖、读 PNG、算 CIEDE2000 ΔE 与超阈值像素占比，带 `--help`），再把它写进正文。

**当前状态**：`fs-surge-film.md` L228 那句「比对工具已就绪（scripts/verify/pixel-diff.mjs）」仍在，但仓库里没有这个文件——在工具入库前，这句是不成立的。要不要先注释掉，你说。

### D. 「封面卡三档条件」—— 档位有，像素阈值没有

仍按四态 + 右边缘空间写成三档（满 / 半 / 收起），没编「多少 px 算有空间」。要写死数值给我数。

### E. `y 48..235` 在别的文件里还有（超范围，未改）

`fs-ritual-sequence.md` L31、`fs-scene-immersive-b.md` L61、`render/pd-unbounded.html` L20、`render/ritual-frames.html` L20、`render/scene-immersive.html` L132（后者的 `contentBand` 审计字段也写着）。

### F. 被改条目的 `updated` 仍未 bump

`fs-pd-unbounded-a` / `fs-widgets` / `music-lyrics` 仍是 `2026-12-13`。按「只改你点的字」没顺手改。

### G. `entries-patch/` 已被自动提交进 `07935bc`

沙箱自动提交把交付物目录也提交了。两份补丁都不含它；如果你要推这个分支，推前 `git rm -r --cached entries-patch` 或直接删目录，别把补丁和清单一起推上去。

---

## 三、构建验证

命令与输出**原样**（最新一次）：

```
$ cd /workspace/avatr06-hub-9nhdgyil
$ node scripts/build.mjs
构建完成：74 条内容，92 个附件（157037.76 KB），234 个标签
$ echo $?
0
```

stderr 为空。

两份补丁各自在干净工作树上独立复验（`git worktree add --detach <base>` → `git apply` → `node scripts/build.mjs`）：

| 补丁 | 基线 | apply --check | build 输出 |
| --- | --- | --- | --- |
| `content-entries-fix.patch` | `322a639` | OK | `74 条内容，92 个附件（157037.76 KB），234 个标签`，exit 0 |
| `content-entries-fix-delta.patch` | `07935bc` | OK | 同上，exit 0 |

两次重建出的 `data/entries.json`、`index.json`、`manifest.json`、`files.json` 与工作区产物逐字段一致（仅 `generated_at` / `modified` 时间戳不同）。临时工作树已删除。

| 指标 | 改前 | 改后 | 期望 |
| --- | --- | --- | --- |
| 退出码 | 0 | 0 | 0 |
| 条目 | 73 | **74** | 74 |
| 附件 | 92 | **92** | 92 |
| 标签 | 231 | 234 | —（新增条目带来 3 个新标签：信息层 / 主体分配 / 封面卡） |
| remote-screen 条目 | 26 | 27 | — |

`--help` 输出：**无**，因为工具没入库（二·C）。

---

## 四、`data/` 差异核对

条目层（按 id 逐条比对全部字段 + body）：

- 新增：`fs-info-layer`（1 条）
- 修改：`fs-surge-film`、`fs-pd-unbounded-a`、`fs-widgets`、`music-lyrics`（4 条）
- 其余 69 条：零变化

文件层，两种口径：

| 文件 | 累计（322a639 → 现在） | 本轮（07935bc → 现在） |
| --- | --- | --- |
| `data/entries.json` | 52 行 | 10 行 |
| `data/entries.jsonl` | 9 行 | 4 行 |
| `data/index.json` | 44 行 | 6 行 |
| `data/manifest.json` | 8 行 | 2 行（`generated_at`） |
| `llms.txt` | 10 行 | 2 行（生成时间） |
| `data/files.json` | 216 行 | 2 行（`generated_at`） |

### `data/files.json` 的那 216 行（既有漂移，非本次编辑）

- 92 个附件 `modified` 全部刷新为 `2026-12-14T15:33:12Z`（落盘时间），7 个附件 `size_bytes` / `sha256` 变化，`total_bytes` 160815272 → 160806662（−8610）。
- 变化的 7 个：`general/20261213/camera-line-receipt-v5.7.md`、`device-token-16416.md`、`verdict-camera.md`、`verdict-remote-screen.md`、`verdict-sr.md`、`hmi/20261213/avatr06-cockpit-kb.html`、`car_full.html`。
- 证据：`git status` 对 `content/files/` 零改动，但 `HEAD` 里 `data/files.json` 记的却是另一份——如 `camera-line-receipt-v5.7.md` 记 156606 字节 / `84a4c2de…`，磁盘实际 156598 字节 / `fbc72f56…`（差 8 字节，CRLF→LF 归一化特征）。即**提交进仓库的 files.json 本来就陈旧**，rebuild 把它纠回来。
- 由于 `llms.txt` 的附件总字节同出一次构建，剔掉 files.json 会让两份产物互相矛盾，所以累计补丁保留这段。想拆成单独 commit 的话，摘掉 `data/files.json` 与 `llms.txt` 的字节数行，再单独 build 一次即可。

---

## 五、怎么用这两份补丁

```bash
# 情况 A：从原始 init 开始（推荐，一次性把两轮都打上）
git checkout 322a639
git apply --check content-entries-fix.patch
git apply content-entries-fix.patch
node scripts/build.mjs        # 期望：74 条内容，92 个附件

# 情况 B：已经在 07935bc（第一轮已被自动提交）
git apply --check content-entries-fix-delta.patch
git apply content-entries-fix-delta.patch
node scripts/build.mjs        # 期望同上
```

建议 commit message：

```
docs(remote-screen): 信息层 v3 入库，字号收敛撤回，电平口径统一 dBTP
```

## 六、遗留风险

1. `scripts/verify/pixel-diff.mjs` 没入库，`fs-surge-film` §11 的注里那句「工具已就绪」目前不成立（二·C）。
2. `fs-info-layer` 的「字号（提案，未采用）」保留了 88 / 66 / 42 作为提案值，与 `fs-surge-film` §8 的 100 / 60 / 56 是不同口径，靠文字说明区分；若嫌混淆可直接删掉这三个数。
3. `fs-info-layer` 的「执行窗口」定义（模式切换 / 急加速 / 爆表）与「距离 5 m、倒计时 1 s 一跳」取自 `fs-surge-film`；若信息层 v3 原文另有定义需替换。
4. 「信息层三份文档」的指向仍未确认（二·B）。
