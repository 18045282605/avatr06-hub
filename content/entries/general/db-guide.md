---
id: db-guide
title: 本资料库的数据结构与写入方式
module: general
type: meta
tags: [通用, 数据模型, 写入, AI]
summary: 给 AI 和未来的自己看的使用说明：目录结构、字段定义、读写流程与约束。
source: 个人整理
status: ready
created: 2026-12-13
updated: 2026-12-13
---

# 本资料库的数据结构与写入方式

这是一个 AI 优先的个人资料库。人类页面只是浏览入口，真正的数据都在文件与 JSON 里。

## 目录结构

```
content/entries/<模块>/<id>.md    内容条目（唯一事实来源）
content/files/                    任意素材附件（原样发布）
data/manifest.json                字段说明、统计、端点
data/index.json                   轻量索引（列表与搜索）
data/entries.jsonl                全文，一行一条
data/files.json                   附件清单
llms.txt                          面向 AI 的使用说明
scripts/build.mjs                 构建脚本
```

## 条目格式

每个 `.md` 文件由 frontmatter 与正文组成：

```
---
id: fs-layout-spec
title: 远端屏布局与安全区规范
module: remote-screen
type: spec
tags: [远端屏, 布局, 安全区]
summary: 一句话摘要
source: 个人整理
status: ready
created: 2026-12-13
updated: 2026-12-13
---

正文（Markdown）
```

`module` 取值：`remote-screen` / `hmi` / `music` / `general`。
`type` 取值：`spec` / `component` / `note` / `guide` / `checklist` / `asset` / `reference` / `meta`。

## 写入流程

1. 在 `content/entries/<模块>/` 新建 `<id>.md`，按上面的格式填写。
2. 附件放入 `content/files/`，并在 frontmatter 的 `files` 字段列出相对路径。
3. 运行 `node scripts/build.mjs` 重新生成 `data/` 与 `llms.txt`。
4. 重新部署站点。

## 读取流程（给 AI）

1. 先读 `llms.txt` 或 `data/manifest.json`。
2. 用 `data/index.json` 检索候选条目。
3. 需要全文时读 `data/entries.jsonl`，或直接 GET 条目对应的 `.md` 路径。

## 约束

- ID 唯一且不再修改。
- 正文用 Markdown，不写 HTML。
- `summary` 必填，且能独立说明内容。
- 不删除旧附件，迁移时保留并标注。
