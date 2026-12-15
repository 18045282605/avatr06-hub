# P3 信息层 v10.1 + SURGE v6 层次修复 · 落地单（基准 `b34bfb8`）

| 项 | 值 |
| --- | --- |
| 基准提交 | `b34bfb8`（`feat: P2 光场载体选型回写 + P3 信息层 v4，P1 日间遮挡修复与 QA 留档`） |
| 总补丁 | `p3-landing-b34bfb8.patch`，216012 字节，sha256 `cca1ddb72f8d96c60b2e97a72a3ede33d8290a7efe5c59c1c8aad51dc0631c3e` |
| 内容 | 规格补丁 `p3-info-layer-v4-to-v10-1.patch`（150336 字节，sha256 `8d12c17404e8b600bb50521ed0cf52dd4536131a9b78e33ae5fd35017fe8be4f`）+ 最终合并代码补丁（65,676 字节，含 flatness 四组裁定与 v10 取消 BAY，sha256 `0756624441b5f61337db5c708b0dbb7642279f01cb6907ffc1a69eeb019ad9d8`） |
| 共享盘位置 | `/trae/shared/agv2_ac275a347a2bef9bdf3a0106dbf936d2821755f1/p3-landing/` |

## 1. apply 顺序与理由

**顺序：先规格补丁，再代码补丁**（总补丁即按此顺序拼接，一次 `git apply` 即可）。

- 两份补丁的路径完全不相交：规格只改 `content/entries/remote-screen/fs-info-layer.md`；代码改 `render/surge/core.js`、`render/surge/field.js`，并新增 `.audit/` 下 4 个文件。顺序在技术上可互换，选择规格在前是因为 `content/entries/**` 是唯一事实来源——先落 v4→v10.1 规格（基准 blob `541413a` 已核对等于 `b34bfb8` 中的文件，目标 blob `b23680c` 等于共享盘 `fs-info-layer.md`），再落渲染与审计代码。
- 总补丁本身就是按「规格在前、代码在后」拼接的，无需分两次 apply。

```bash
# 在干净 b34bfb8 上（建议开临时分支，避免 detached HEAD；不要 push）
git switch -c p3-landing b34bfb8
git status --porcelain        # 应为空（干净）

P=/trae/shared/agv2_ac275a347a2bef9bdf3a0106dbf936d2821755f1/p3-landing/p3-landing-b34bfb8.patch
git apply --check "$P"        # 必须先通过
git apply "$P"
```

若想分步（与总补丁等价，顺序同为规格→代码）：

```bash
git apply --check .../p3-v10-1/p3-info-layer-v4-to-v10-1.patch
git apply         .../p3-v10-1/p3-info-layer-v4-to-v10-1.patch
git apply --check .../.audit/20261215-flatness-fix.patch
git apply         .../.audit/20261215-flatness-fix.patch
```

## 2. 重新生成数据（`data/` 与 `llms.txt` 只由脚本生成，不得手改）

```bash
node scripts/build.mjs
```

预期末行：

```text
构建完成：77 条内容，92 个附件（157037.76 KB），262 个标签
```

> `data/*.json`、`data/*.jsonl`、`llms.txt` 里的 `generated_at` / `生成时间` 默认取运行时刻（如本机设置了 `SOURCE_DATE_EPOCH` 则取该值），因此这 6 个文件不做固定 sha 验收，改查字节数 + 条目级稳定哈希 + 字段（见 §3.2）。

## 3. 校验点

### 3.1 补丁后、build 前（7 个文件：3 改 + 4 新增）

| 文件 | 动作 | 字节 | sha256 |
| --- | --- | ---: | --- |
| `content/entries/remote-screen/fs-info-layer.md` | 修改（v4 → v10.1） | 144148 | `a0e21f8f862e18e391187d2a127e0dc1bcf9e5dc12a591b44d2a7c2b821f2625` |
| `render/surge/core.js` | 修改（flatness 环境光 ×0.80 + 取消 BAY 三处） | 16405 | `02546ef0a63b249f0876081717429c6b08428d3fe72514a37011a9f422e04044` |
| `render/surge/field.js` | 修改（层次修复 + 注释同步） | 35363 | `dd3f379bfa86ae9bad69c4256c8824bab2ebbec9a9c27f2f94f956ef8551b795` |
| `.audit/capture.mjs` | 新增（抽帧脚本） | 6769 | `81cac827c84b35bfe591e57e3509c4560bcea83777d118eebbe8214605a57aac` |
| `.audit/run_audit.py` | 新增（审计脚本） | 26574 | `2b5b2455723a43c60b1e4bc98343e2de57ae3eafb3752591c5ac90b6478e40b8` |
| `.audit/variants.py` | 新增（候选杠杆复测脚本） | 10414 | `f338a601014a03ed4a0d06879f3ab4c949af7422cc531fc179bec973a96407f5` |
| `.audit/20261215-v10-bay.md` | 新增（报告 §7 源文） | 5843 | `29341cbb984c6a762735b633b0342a3725707c3031bbe4fa35591c3061a00a07` |

逐文件校验命令：

```bash
sha256sum -c <<'EOF'
a0e21f8f862e18e391187d2a127e0dc1bcf9e5dc12a591b44d2a7c2b821f2625  content/entries/remote-screen/fs-info-layer.md
02546ef0a63b249f0876081717429c6b08428d3fe72514a37011a9f422e04044  render/surge/core.js
dd3f379bfa86ae9bad69c4256c8824bab2ebbec9a9c27f2f94f956ef8551b795  render/surge/field.js
81cac827c84b35bfe591e57e3509c4560bcea83777d118eebbe8214605a57aac  .audit/capture.mjs
2b5b2455723a43c60b1e4bc98343e2de57ae3eafb3752591c5ac90b6478e40b8  .audit/run_audit.py
f338a601014a03ed4a0d06879f3ab4c949af7422cc531fc179bec973a96407f5  .audit/variants.py
29341cbb984c6a762735b633b0342a3725707c3031bbe4fa35591c3061a00a07  .audit/20261215-v10-bay.md
EOF
git status --porcelain   # 应为：3 个 M（content/…、core.js、field.js）+ ?? .audit/
```

内容抽查：`fs-info-layer.md` 首行标题为 `# 远端屏信息层 v10.1｜时间接力守红线、岛圆角判据与 AQI 比例段`，front matter `id: fs-info-layer`、`status: ready`。

### 3.2 build 后（6 个已跟踪文件变化：`data/` 5 个 + `llms.txt`）

| 文件 | 预期字节 | 校验点 |
| --- | ---: | --- |
| `data/manifest.json` | 2599 | `counts = {entries:77, files:92, modules:4, tags:262}`（原 tags 250）；`generated_at` 为本次运行时间 |
| `data/index.json` | 77083 | `count: 77`、`tags` 262；`fs-info-layer` 的 item（紧凑 JSON、键排序）**2632 字节**，sha256 `6511e8962a588c4b7ac1e3a6f5079e9da99d9034366d8b5d3e1678608bed31ea` |
| `data/entries.json` | 601557 | `fs-info-layer` 条目本体（紧凑 JSON、键排序）**142608 字节**，sha256 `d5e396c191daf862d7893baf10a91d5f564f335997fcf9ecbfc578c00f4a7c20` |
| `data/entries.jsonl` | 583868 | 77 行；`{"id":"fs-info-layer"` 开头的那一行（不含换行）142608 字节，sha256 `dadc468cb37d8464c0ad29d5f2446d8f277c91668ddd613a18c20dd7c244c0b2` |
| `data/files.json` | 46908 | `count: 92`、`total_bytes: 160806662`；`modified` 取自 `content/files` 的 git 提交时间（在 `b34bfb8` 历史下为 `2026-12-15T07:34:19.000Z`；若历史被 rebase 改写，此字段会变，属正常） |
| `llms.txt` | 2353 | `标签：262`（原 250）；`生成时间：` 为本次运行时间 |

稳定字段校验（不随 `generated_at` 变）：

```bash
node -e "const m=require('./data/manifest.json'); console.log(JSON.stringify(m.counts))"
# 期望 {"entries":77,"files":92,"modules":4,"tags":262}

grep '^{"id":"fs-info-layer"' data/entries.jsonl | sha256sum
# 期望（含行尾换行）：08d8fb39054dec8ce15507973bda53c8594889f16514eb0736c6d5d070a4fefa

python3 - <<'PY'
import json, hashlib
d = json.load(open('data/entries.json'))
t = [x for x in d['items'] if x['id'] == 'fs-info-layer'][0]
assert t['title'] == '远端屏信息层 v10.1｜时间接力守红线、岛圆角判据与 AQI 比例段'
b = json.dumps(t, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()
assert len(b) == 142608 and hashlib.sha256(b).hexdigest() == 'd5e396c191daf862d7893baf10a91d5f564f335997fcf9ecbfc578c00f4a7c20'
print('entry check OK')
PY
```

## 4. 回滚

任一步失败或验收不通过，回到干净 `b34bfb8`：

```bash
# 回到补丁前（含 build 产物）；若开了临时分支，再切回原分支
git checkout -- content/entries/remote-screen/fs-info-layer.md render/surge/core.js render/surge/field.js data llms.txt
rm -rf .audit
git status --porcelain        # 应为空
```

（若尚未 `node scripts/build.mjs`，只执行前三项即可；`.audit/` 是补丁新增的未跟踪目录，必须手动删除。）

## 5. 验证记录（本次在干净 `b34bfb8` 副本上实测）

- 单份总补丁一次 `git apply --check` + `git apply`：通过，无 reject / 无 fuzz。
- 7 个文件与期望逐字节一致：`fs-info-layer.md` 与共享盘 `p3-v10-1/fs-info-layer.md` 逐字节一致；`core.js`、`field.js` 与工作区当前版本一致；`.audit/` 4 个脚本/文档与工作区一致。
- `node scripts/build.mjs`：退出码 0，输出 `77 条内容，92 个附件（157037.76 KB），262 个标签`；6 个生成文件的大小与条目级哈希如上表；重复运行仅 `generated_at` / 时间行变化。
- 未做：`git commit`、`git push`（由用户本机执行）。

## 6. push

**push 由用户本机执行**；本落地流程不提交、不 push。建议用户完成 §3 校验后自行：

```bash
git add content/entries/remote-screen/fs-info-layer.md render/surge/core.js render/surge/field.js .audit data llms.txt
git commit -m "P3 信息层 v10.1 + SURGE v6 层次修复与取消 BAY（合并补丁，基准 b34bfb8）"
git push
```
