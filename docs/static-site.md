# 部署说明：GitHub Pages（发布 main 分支的提交树）

> **本文件取代了旧方案**（2026-12-15 改写）。
> 旧方案是「自建静态站」：部署机完整 clone 仓库 → 每次 `git fetch && git reset --hard && node scripts/build.mjs` → 用静态服务器把仓库根整目录发布。
> 不再使用的原因：
> 1. 站点已经跑在 GitHub Pages 上（<https://18045282605.github.io/avatr06-hub/>），旧文档描述的部署形态在现实中已不存在，留着会误导后续会话。
> 2. 旧方案要自备并维护一台部署机（含一份约 300 MB 的克隆），发布前还要在部署机上再跑一次构建；现在构建只在本地做一次，CI 负责校验产物与提交一致，Pages 只发布提交树。
> 3. 旧方案「发布根 = 仓库根」时，`.git` 只能靠服务器配置排除（旧文档记录：本机 node 静态服务器发布仓库根时 `/.git/HEAD` 返回 200）；Pages 只发布分支的提交树，`.git` 天然不在其中，没有这个配置项。
> 4. 旧方案对部署机有硬要求（必须完整 clone、不能 `--depth 1`，否则 `files[].modified` 退化）；Pages 侧没有这个环节。
>
> 旧方案的细节不在本文保留，需要时看 git 历史：`git show 32e7e89:docs/static-site.md`。

## 0. 现状速查

| 事实 | 值 |
| --- | --- |
| 站点 | <https://18045282605.github.io/avatr06-hub/> |
| 仓库 | <https://github.com/18045282605/avatr06-hub>，**public**（仓库页、raw、匿名 `clone`/`ls-remote` 实测均可读） |
| 发布方式 | GitHub Pages「Deploy from a branch」，源分支 `main`，目录 `/(root)`，直接发布仓库文件树 |
| **核对基点（会过期，部署前以 `git rev-parse origin/main` 为准）** | `b34bfb8`（提交时间 2026-12-15T15:34:19+08:00；核对时间 2026-12-15） |
| 构建命令 | `node scripts/build.mjs`（零依赖，只 import `node:fs`/`node:path`/`node:crypto`/`node:child_process`/`node:url`） |
| 构建产物 | `data/manifest.json` `data/index.json` `data/entries.json` `data/entries.jsonl` `data/files.json` `llms.txt`，**已提交进仓库**，Pages 原样发布 |
| Pages 是否跑构建 | 不跑（仓库只有 `.github/workflows/ci.yml`，无部署工作流；线上文件与提交树 sha256 逐字节一致） |
| CI | push `main` 与 `pull_request` 都触发；build + 校验「重建结果与提交一致」；main 当前徽章 `passing` |
| `.nojekyll` | 仓库根空文件，提交 `1f301640` 加入，**必须保留**（见 §3） |
| 线上统计 | entries 77 / files 92 / modules 4 / tags 250（2026-12-15 更新） / `total_bytes` 160806662 |

## 1. 日常改内容的流程

```bash
# 0) 本地用完整克隆（浅克隆会让 files[].modified 退化，见下方要点）
git clone https://github.com/18045282605/avatr06-hub.git && cd avatr06-hub

# 1) 改条目（content/entries/** 是唯一事实来源）
$EDITOR content/entries/<module>/<id>.md

# 2) 本地重建
node scripts/build.mjs
#    构建完成：77 条内容，92 个附件（157037.76 KB），250 个标签（2026-12-15 更新）

# 3) 条目与产物一起提交、推送
git add content/entries/<module>/<id>.md data/ llms.txt
git commit -m "content: <改了什么>"
git push origin main
```

push 之后：CI 跑 build + 一致性校验；Pages 自动重新发布 `main` 的提交树。**Pages 不会替你跑构建。**

要点（均为本次实测）：

- **站点内容 = 仓库提交内容**：线上 `data/manifest.json`、`data/files.json`、`llms.txt`、`index.html` 与 main@`1f301640` 的提交树 sha256 逐字节一致。
- **只推 md、不跑 build → 首页数字不会变**：首页统计读的是已提交的 `data/manifest.json`（`index.html:47-50` 的 `data-stat`），Pages 发布的还是旧产物。
- **只推 md、不跑 build → CI 会失败**：在完整克隆副本上复现，只改一个条目的 title、不重建，CI 的 `git diff -I'"generated_at"' -I'生成时间' --exit-code` 退出码为 1（4 个文件有差异）；把重建产物一起提交后，同一校验退出码为 0。
- 构建后 `git status --porcelain` 会出现 5 个 `M`（`data/entries.json` `data/files.json` `data/index.json` `data/manifest.json` `llms.txt`），差异只有时间戳行，提交时一并带上。
- **本地必须是完整克隆**：`--depth 1` 实测会让 92 个 `files[].modified` 全部变成 tip 提交时间（`2026-12-15T02:11:13.000Z`），`data/files.json` 出现 93 行差异，一致性校验退出码 1。CI 用 `fetch-depth: 0`。

## 2. 不要做的事

1. **不要 `npm ci` / `npm install`**：仓库里没有 `package.json` 也没有 lockfile（`git ls-files` 与 `find` 均无命中），`scripts/build.mjs` 零依赖。
2. **不要手工编辑 `data/*.json` 与 `llms.txt`**：它们是构建产物且已提交，CI 校验的就是「重建结果必须与提交一致」（`.github/workflows/ci.yml:37-46`），手改会被判为不一致。
3. **不要把 `.git`、`out/`、`node_modules` 纳入发布范围** —— Pages 只发布源分支的**提交树**，这三者本来就不在树里，靠的是这个机制，不是任何 Pages 配置：
   - `.git`：线上 `/.git/HEAD`、`/.git/config`、`/.git/` 实测均 404；
   - `out/`：被 `.gitignore` 第 2 行忽略，从未提交，线上 `/out/` 404；
   - `node_modules`：仓库零依赖，本地也没有；**但 `.gitignore` 里没有 `node_modules` 这一行**，一旦有人装了依赖又 `git add -A`，它会被提交并被 Pages 发布。
4. **不要删 `.nojekyll`**（见 §3）。
5. **不要给 Pages 配构建步骤**：现状就是发布提交树，加了构建反而让线上内容与仓库提交内容脱钩。

## 3. `.nojekyll`：为什么必须有

- **是什么**：仓库根的一个空文件，由提交 `1f301640`「chore: 加 .nojekyll，关掉 Jekyll 让 .md 原样发布」加入。
- **作用**：GitHub Pages 默认用 Jekyll 处理分支内容；`.nojekyll` 让 Pages 跳过 Jekyll，把提交树原样发布。
- **为什么必须有**：`content/entries/**.md` 都带 YAML frontmatter，Jekyll 会把它们当页面渲染成 `.html`，源 `.md` 不再出现在站点里。而「原始 MD」链接（`index.html:165`）与抽屉正文（`assets/js/app.js:350`、`app.js:363`）都直接指向 `entry.url`，也就是 `/content/entries/<module>/<id>.md`。`.md` 一旦 404，原始 Markdown 链接和条目正文全部失效。
- **当前线上实测**：`.md` 返回 200，`content-type: text/markdown; charset=utf-8`；同路径 `.html` 返回 404；`/.nojekyll` 返回 200。
- **删掉会发生什么**：`.md` 变成 `.html`，原始链接 404。**本次未实测**（不改 main、不动线上），依据是提交 `1f301640` 的说明与上述 Jekyll 处理机制。
- 结论：它不是历史遗留，是站点能工作的必要条件；任何「清理无用文件」的改动都不能带上它。

## 4. 验收

```bash
BASE=https://18045282605.github.io/avatr06-hub

# 1) manifest counts
curl -s $BASE/data/manifest.json | grep -E '"(entries|files|modules|tags)": [0-9]+'
#     "entries": 77,
#     "files": 92,
#     "modules": 4,
#     "tags": 250（2026-12-15 更新）

# 2) 附件总量
curl -s $BASE/data/files.json | grep -m1 '"total_bytes"'   #   "total_bytes": 160806662,
curl -s $BASE/data/files.json | grep -m1 '"count"'         #   "count": 92,

# 3) 条目行数
curl -s $BASE/data/entries.jsonl | wc -l                   # 77

# 4) .git 不可达
curl -s -o /dev/null -w '%{http_code}\n' $BASE/.git/HEAD   # 404

# 5) 原始 Markdown 可达
curl -s -o /dev/null -w '%{http_code}\n' \
  $BASE/content/entries/remote-screen/fs-info-layer.md      # 200

# 6) 附件字节级一致（= data/files.json 中该条 sha256 / size_bytes）
curl -s $BASE/content/files/general/20261213/camera-line-receipt-v5.7.md | sha256sum
# fbc72f56e3754679d47943ad8cbe280e9bc18d260120842372b33ceb33f5959f  -   （156598 字节）
```

以上每条都在 2026-12-15 10:19–10:22（+08:00）实际跑过，输出与期望一致。实测状态码一览：

| 路径 | 实测 |
| --- | --- |
| `/`、`/index.html`、`/assets/js/app.js` | 200 |
| `/data/manifest.json`、`/data/index.json`、`/data/entries.json`、`/data/entries.jsonl`、`/data/files.json`、`/llms.txt` | 200 |
| `/content/entries/remote-screen/fs-info-layer.md` | 200（`text/markdown; charset=utf-8`） |
| `/content/files/general/20261213/camera-line-receipt-v5.7.md` | 200（156598 字节，sha256 与 `data/files.json` 一致） |
| `/.nojekyll`、`/.gitignore`、`/.gitattributes`、`/docs/static-site.md`、`/scripts/build.mjs` | 200 |
| `/.git/HEAD`、`/.git/config`、`/.git/` | 404 |
| `/out/`、`/node_modules/` | 404 |
| `/content/entries/remote-screen/fs-info-layer.html` | 404 |
| `/.github/workflows/ci.yml` | 404（`.github/` 下的文件不发布） |

两个实测提醒：

- 响应头是 `cache-control: max-age=600`，push 之后线上最多约 10 分钟才更新，别把缓存当成没发布。
- `data/entries.json`、`data/entries.jsonl`（各约 0.45 MB）偶发 30 s 超时与一次 TLS 中断，重试即成功，建议加 `--retry 3`。

## 5. 回滚

```bash
git revert <commit>        # 或 revert 一段提交
git push origin main
```

- Pages 会跟着回退：站点就是 `main` 的提交树，没有独立的部署产物要回滚。
- **构建产物必须一起 revert**：`data/*.json` 与 `llms.txt` 也在同一个提交里被 revert，CI 才会重新一致。只回退 `content/` 而留着新产物（或反过来），一致性校验会失败（机制同 §1 的 md-only 复现：退出码 1）。
- 实测（完整克隆副本上的本地提交，未推送）：提交「条目 + 重建产物」后 `git revert --no-edit HEAD`，文件树与 main tip 逐字节一致（`git diff 1f301640 HEAD --exit-code` 退出码 0），随后跑 CI 两步（build、diff 校验）均通过。

## 6. 旧站 37pi0j4nbv7ab3y0kpg（状态条目）

- 地址：<https://37pi0j4nbv7ab3y0kpg.traesite.cn/>；仓库内仍有内容条目引用它（如 `content/entries/general/gen-shared-memory.md:25`）。
- 状态：**仍在运行**，仍是旧部署形态。2026-12-15 10:20（+08:00）实测：根路径 200，响应头 `x-powered-by: Trae Hecate Gateway` 且带 `x-faas-execution-duration`；`/llms.txt` 的「生成时间」等于请求时刻（实测 `2026-12-15T02:20:26.059Z`），说明是服务端实时生成；其 `llms.txt` 写明「原始附件（重定向到公开 Supabase Storage URL）」，统计停在 53 条目 / 41 附件 / 133 标签 / 51,165,427 字节。
- 待办（**不由本文档执行**）：下线，或重定向到 <https://18045282605.github.io/avatr06-hub/>；同时清理仓库里指向旧站的引用。
- 它与新站内容不同步（53 vs 77 条目），不要把它当新站的镜像或备用入口。

## 7. 限制与风险

1. **体积**：完整克隆实测 323,591,055 字节（工作树 162,828,175 + `.git` 160,762,880）。附件占大头：`content/files` 92 个文件共 160,806,662 字节（≈153.4 MiB），其中 mp4 18 个 80.6 MiB、zip 3 个 43.7 MiB、png 40 个 25.7 MiB；最大的三个 zip 为 20,138,141 / 14,267,414 / 11,402,213 字节。
2. **公开仓库 = 无访问控制**（已接受的取舍，不是待修缺陷）：`content/files/**` 下约 153 MB 附件、渲染视频、交接包全部对外可直接下载；`docs/`、`scripts/`、`render/`、`.gitignore`、`.gitattributes` 也都在站点上（实测 200）。实测 `.github/` 下的文件不发布。
3. **私有化：未核实。** 本次只确认了「仓库是 public、站点匿名可访问」；若要改成私有仓库 / 私有 Pages 需要的账户等级与访问限制条款，本次没有查证也没有实测，不要按本文档做决策。
4. **Pages 设置未直接读取**：GitHub API 未认证请求返回 403（限流），「Deploy from a branch / `main` / `/(root)`」靠间接证据确认 —— 线上文件与 main@`1f301640` 提交树 sha256 一致、远端无 `gh-pages` 分支、`.nojekyll` 生效、该 `.md` 的 `last-modified` 比 `1f301640` 的提交时间晚 39 秒。改了 Pages 设置后，本文验收值需要重测。
5. **`.nojekyll` 删除后果未实测**（见 §3）。
6. **未测**：私有化方案、Pages 侧的并发/回滚时序、Node 12/13/14 等旧版本上的构建（本次只实测 Node v22.23.4）。

---

本文所有命令与数字来自 2026-12-15 10:16–10:26（+08:00）对 `main@1f301640`、线上站点与一份完整克隆副本的实测；测不到的地方已写「未测」或「未核实」。
