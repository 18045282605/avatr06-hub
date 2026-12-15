# 20261215 · 部署文档改写为 GitHub Pages 口径

## 改了什么

- 重写 `docs/static-site.md`（143 行 → 156 行）：从「自建静态站（完整 clone + 每次跑 `node scripts/build.mjs` + 发布根 = 仓库根）」改为 GitHub Pages 口径，文件顶部保留「本文件取代了旧方案」及弃用原因。
- 新增本文件。
- 仓库内其他文件未改动；未 push、未改 `main`、未动 `content/`、`data/`、`llms.txt`、构建脚本。
- 注意：任务里给的目标路径是 `docs/deploy/static-site.md`，仓库里不存在该路径；被改写的是实际存在且写着旧方案的那个文件 `docs/static-site.md`。

## 验证了什么（2026-12-15 10:16–10:26 +08:00）

线上 <https://18045282605.github.io/avatr06-hub/>：

- `data/manifest.json` counts：entries 77 / files 92 / modules 4 / tags 250（2026-12-15 更新；10:16 核对时为 247）。
- `data/files.json`：`total_bytes` 160806662、`count` 92。
- `data/entries.jsonl`：77 行。
- `/.git/HEAD`、`/.git/config`、`/.git/` 404；`/out/`、`/node_modules/` 404。
- 条目 `.md` 200（`text/markdown; charset=utf-8`），同路径 `.html` 404；`/.nojekyll` 200；`/.github/workflows/ci.yml` 404。
- 附件 sha256 与 `data/files.json` 中该条一致；`data/manifest.json`、`data/files.json`、`llms.txt`、`index.html` 与 `main@1f301640` 提交树 sha256 逐字节一致。
- 仓库为 public：仓库页 200、raw 200、匿名 `clone` / `ls-remote` 成功；远端无 `gh-pages` 分支；`main` tip = `1f301640`；CI 徽章 `passing`。

完整克隆副本（`/tmp` 下的 scratch 克隆，未推送）：

- 未改内容：build 退出码 0，`git diff -I'"generated_at"' -I'生成时间' --exit-code` 退出码 0。
- 只改 md 不重建：同一校验退出码 1（4 个文件有差异）。
- 条目 + 重建产物一起提交后：退出码 0。
- `git revert --no-edit HEAD` 后：文件树与 `1f301640` 逐字节一致，CI 两步通过。
- `--depth 1` 浅克隆：92 个 `files[].modified` 全部退化为 tip 提交时间，`data/files.json` 93 行差异，校验退出码 1。

旧站 <https://37pi0j4nbv7ab3y0kpg.traesite.cn/>：仍返回 200，Trae Hecate Gateway + FaaS，`/llms.txt` 的生成时间等于请求时刻并写明附件重定向到 Supabase Storage，统计停在 53 条目 / 41 附件 / 133 标签。

## 没验什么

- Pages 设置页 / API 未直接读取（未认证 API 403 限流）；「Deploy from a branch / `main` / `/(root)`」靠间接证据确认。
- 删除 `.nojekyll` 的实际后果未实测（不能改 `main`、不动线上）。
- 私有化（私有仓库 / 私有 Pages 需要的账户等级与访问限制条款）未核实，文档里按「未核实」写。
- Pages 侧的回滚时序、Node 旧版本上的构建未测（本次只实测 Node v22.23.4）。

## 破坏性变更

无。仅文档改写。
