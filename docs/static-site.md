# 静态站接 main：部署说明

数据源 = GitHub 仓库 main：<https://github.com/18045282605/avatr06-hub>
站点形态 = 纯静态文件站：**发布目录 = 仓库根**。`index.html` + `assets/js/app.js` 直接读 `data/*.json` 与条目 Markdown，没有后端、没有数据库。

本文数字全部为 2026-12-15 在 Linux（git 2.47.3 / Node v22.23.4）上对 `main@39b28ed` 的实测值；测不到的地方写「未测」。

## 0. 结论速查

| 事实 | 实测结果 |
| --- | --- |
| 仓库根顶层项（12 个） | `.gitattributes` `.github` `.gitignore` `README.md` `assets` `content` `data` `docs` `index.html` `llms.txt` `render` `scripts` |
| package.json / lock / node_modules | **仓库内不存在**（`git ls-files` 与磁盘 `find` 均无命中）→ 零依赖，**不要执行 `npm ci` / `npm install`** |
| 构建命令 | `node scripts/build.mjs` |
| 构建产物（6 个文件） | `data/manifest.json` `data/index.json` `data/entries.json` `data/entries.jsonl` `data/files.json` `llms.txt` |
| 产物位置 | 直接写进仓库工作树，**不在 `out/`** |
| `out/` | 仓库里不存在；`.gitignore` 第 2 行 `out/`（`git check-ignore -v out/` 命中）；只有 `render/capture-film.mjs`、`scripts/verify/pixel-diff.mjs` 等渲染工具把它当中间目录 |
| 统计 | 条目 77 / 附件 92 / 模块 4 / 标签 247 / `total_bytes` 160806662 |
| 附件体积 | `content/files` 共 92 个文件、160,806,662 字节（≈153.4 MiB），单个最大 20,138,141 字节 |
| 换行 | `content/entries/**` 与 `data/*.json` 全为 LF；`.gitattributes` 为 `* text=auto eol=lf` |
| Node 下限 | 实测 v14.21.3 / v16.20.2 / v18.20.5 / v20.18.1 / v22.23.4 通过；v12.22.12 失败 |

## 1. 一次性初始化

```bash
git clone https://github.com/18045282605/avatr06-hub.git /srv/avatr06-hub
cd /srv/avatr06-hub
node --version        # 实测下限 v14.21.3；建议与仓库 CI 一致用 22
```

**必须是真正的 git clone，不是静态拷贝**（`rsync`、`git archive`、解压包都不行），三条实测理由：

1. 每次部署的 `git fetch` + `git reset --hard` 需要 `.git`；静态拷贝只能整目录重传，且无法按 commit 回滚。
2. `scripts/build.mjs` 用 `git log --format=@@%cI --name-only --relative -- content/files` 取每个附件的**最后一次提交时间**，写进 `data/files.json` 的 `files[].modified`。实测：把仓库 `git archive` 成无 `.git` 的目录再构建，92 个 `modified` 全部回退到文件 mtime；把其中一个文件 `touch` 到 2030-06-06 后重建，该值就变成 `2030-06-06T00:00:00.000Z`。
3. **不要加 `--depth 1`**：浅克隆里 git 把 tip 当根提交，92 个 `modified` 会全部变成 tip 提交时间（实测 `2026-12-15T01:33:08.000Z`），与已提交的 `data/files.json` 差 93 行；完整克隆实测 0 行差异。仓库 CI 同样用 `fetch-depth: 0`。

磁盘占用（`du -sb` 口径）：工作树 162,817,392 字节 + `.git` 160,759,062 字节 ≈ 310 MB。

## 2. 每次部署（固定三行）

```bash
git fetch origin main && git reset --hard origin/main && node scripts/build.mjs
```

实测（完整克隆，HEAD 已在 `39b28ed`）：三步退出码均为 0；stdout 原文：

```
构建完成：77 条内容，92 个附件（157037.76 KB），247 个标签
```

耗时 0.508 s（另一份克隆 0.537 s）。`git reset --hard` 会丢弃上一次构建写出的 `data/*.json` 与 `llms.txt`，再由 build 重新生成；实测从旧 commit `c5d7d6b` 执行同样三行可回到 `origin/main` 最新。

Node 版本依据：`scripts/build.mjs` 只 import 内置模块（`node:fs` / `node:path` / `node:crypto` / `node:child_process` / `node:url`），ESM（`.mjs` + `import.meta.url`），无第三方依赖。

- 实测通过：v14.21.3、v16.20.2、v18.20.5、v20.18.1、v22.23.4（固定 `SOURCE_DATE_EPOCH` 时 6 个产物 sha256 完全一致）。
- 实测失败：v12.22.12 → `SyntaxError: Unexpected token '?'`（`build.mjs:208` 用了 `??`）。
- v13 未测。仓库 `.github/workflows/ci.yml` 指定 `node-version: 22`，建议与 CI 保持一致。

换行不会造成脏文件：`.gitattributes` 是 `* text=auto eol=lf`（`content/files/** -text`），Linux 上 `core.autocrlf` 默认 false（本机未设置），检出即 LF；`git ls-files --eol` 显示 `content/entries` + `data` + `llms.txt` 共 83 个文件全部 `i/lf w/lf`，工作树与 git blob 中 CR 行数为 0；build 写文件也只用 `\n`。实测完整克隆构建后，除时间戳行外无任何差异。

## 3. 发布配置

- **发布根目录 = 仓库根**（clone 出来的目录本身，不是子目录）。
- 必须对外可访问：

  | 路径 | 说明 |
  | --- | --- |
  | `/index.html`（含 `/`） | 首页 |
  | `/assets/css/style.css`、`/assets/js/app.js` | `index.html:10`、`index.html:174` 引用 |
  | `/data/manifest.json` | 字段说明 + 统计 |
  | `/data/index.json` | 轻量索引（app.js 读取） |
  | `/data/entries.json` | 全文数组 |
  | `/data/entries.jsonl` | 全文，一行一条 |
  | `/data/files.json` | 附件清单（app.js 读取） |
  | `/llms.txt` | AI 入口说明 |
  | `/content/entries/**` | 77 个 `.md` 原始条目（app.js 按条目 `url` 抓取） |
  | `/content/files/**` | 92 个附件，160,806,662 字节 |

- **不要发布**：`out/`、`.git/`、`node_modules/`（本仓库无 node_modules，但规则要写上）。实测：本机用 node 静态服务器把仓库根原样发布时 `/.git/HEAD` 返回 200 —— 发布根 = 仓库根时必须在配置里显式排除 `.git`。
- 产物不在 `out/`：实测构建后按 mtime 扫描全仓库，只有 `data/entries.json`、`data/entries.jsonl`、`data/files.json`、`data/index.json`、`data/manifest.json`、`llms.txt` 这 6 个文件被改写，`out/` 不会被创建。`out/` 只是渲染工具的中间目录且被 gitignore。
- 附件原样发布，不压缩不转码（`manifest.notes` 原文）；mp4 / zip / png 需按原 MIME 正常返回。

## 4. 验收

```bash
BASE=https://<站点域名>

# 1) 路径可达：每行都应为 200
for p in / /index.html /assets/css/style.css /assets/js/app.js \
         /data/manifest.json /data/index.json /data/entries.json \
         /data/entries.jsonl /data/files.json /llms.txt \
         /content/entries/remote-screen/fs-info-layer.md \
         /content/files/general/20261213/camera-line-receipt-v5.7.md; do
  printf '%s %s\n' "$(curl -s -o /dev/null -w '%{http_code}' "$BASE$p")" "$p"
done

# 2) 统计值
curl -s $BASE/data/manifest.json | grep -E '"(entries|files|modules|tags)": [0-9]+'
#     "entries": 77,
#     "files": 92,
#     "modules": 4,
#     "tags": 247

curl -s $BASE/data/index.json  | grep -m1 '"count"'        #   "count": 77,
curl -s $BASE/data/files.json  | grep -m1 '"count"'        #   "count": 92,
curl -s $BASE/data/files.json  | grep -m1 '"total_bytes"'  #   "total_bytes": 160806662,
curl -s $BASE/data/entries.jsonl | wc -l                   # 77

curl -s $BASE/llms.txt | grep -E '^- (条目|附件|标签)'
# - 条目：77
# - 附件：92（合计 160806662 字节）
# - 标签：247

# 3) 附件字节级一致（与 data/files.json 中该条 sha256 / size_bytes 相同）
curl -s $BASE/content/files/general/20261213/camera-line-receipt-v5.7.md | sha256sum
# fbc72f56e3754679d47943ad8cbe280e9bc18d260120842372b33ceb33f5959f  -
```

首页统计（`index.html` 的 `data-stat`，值来自 `data/manifest.json`）应显示：**条目 77、附件 92、模块 4、最后构建 2026-12-15**（`manifest.updated` = `generated_at` 的日期部分，每次构建会变成当天）。模块筛选条应为：全部 77 / 远端屏 27 / HMI 车机软件 22 / 音乐软件 9 / 通用 19。

不要用 `generated_at` 做验收值——它每次构建都变。

以上 curl 已在本机用 node 静态服务器（发布根 = 仓库根）逐条跑过，输出与期望一致；**真实平台上的状态码、缓存与 MIME 行为未测**。

## 5. 回滚

```bash
cd /srv/avatr06-hub
git log --oneline -5                  # 找到上一个 commit
git reset --hard <上一个 commit>      # 例：git reset --hard c5d7d6b
node scripts/build.mjs                # 让 data/ 与 llms.txt 与该 commit 的 content/ 对齐
```

实测：回滚到 `c5d7d6b` 后重建退出码 0，产物与该 commit 已提交内容除时间戳行外逐字节一致（`git diff -I'"generated_at"' -I'生成时间' --exit-code` 退出码 0）。回到最新：`git fetch origin main && git reset --hard origin/main && node scripts/build.mjs`（实测从 `c5d7d6b` 回到 `39b28ed` 成功）。

## 6. 已知代价 / 风险

1. **原 Supabase 写入接口失效**：仓库里已无任何 Supabase 写入代码（grep 全仓库，`supabase` 只出现在一条内容条目 `content/entries/remote-screen/fs-ritual-sequence.md` 的正文里）；`assets/js/app.js` 只 fetch `data/index.json`、`data/files.json`、`data/manifest.json` 与条目 Markdown，无外部请求。写入改为「改 `content/` → `node scripts/build.mjs` → 提交 → 部署」。
2. **每次构建 `generated_at` 都会变**：实测连续两次构建分别为 `2026-12-15T01:39:28.531Z` 与 `2026-12-15T01:39:31.116Z`，`data/manifest.json`、`data/index.json`、`data/entries.json`、`data/files.json`、`llms.txt` 各有 1 行随之变化，因此构建后 `git status --porcelain` 必然出现 5 个 `M`（`data/entries.jsonl` 也会被重写，但不含时间戳，实测 sha256 前后一致，不出现在 status 里）。要可复现就设 `SOURCE_DATE_EPOCH`：实测同一取值两次构建 6 个产物 sha256 完全一致；但它同时决定 `manifest.updated`（实测 `SOURCE_DATE_EPOCH=1700000000` → `generated_at` `2023-11-14T22:13:20.000Z`、`updated` `2023-11-14`）。
3. **`files[].modified` 依赖 git 历史**：完整克隆下取附件最后一次提交时间，与 mtime 无关（实测把文件 mtime 改成 2000-01-01 后重建，`modified` 仍为 `2026-12-14T14:18:18.000Z`）；无 `.git` → 退回 mtime；浅克隆 → 全部变成 tip 提交时间。所以部署机必须是完整 clone。
4. **附件体积**：`content/files` 92 个文件共 160,806,662 字节（≈153.4 MiB）；最大的三个是 zip（20,138,141 / 14,267,414 / 11,404,213 字节），另有 18 个 mp4（最大 9,395,153 字节）、40 个 png。发布目录整体 ≈162,817,392 字节（不含 `.git`），`.git` ≈160,759,062 字节。附件不压缩不转码。
5. **不要手改 `data/` 与 `llms.txt`**：它们只由 `node scripts/build.mjs` 生成，仓库 CI 就是校验「构建产物必须与提交一致」。
6. **未测**：真实平台的发布目录配置 / 缓存策略 / 回源行为；带新提交的 fetch 增量更新（本次不 push、不改 main）；Node v13。
