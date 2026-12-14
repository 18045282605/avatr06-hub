---
id: gen-shared-memory
title: 共享记忆协议：会话怎么读、怎么写、怎么交接
module: general
type: meta
tags: [通用, 共享记忆, 协议, AI, 工作流]
summary: 把资料库当成会话之间唯一的共享记忆：三层读取、一条实验一条目的写入、交接块与冲突规则，再用冷启动测试验证记忆链是否真的可用。
source: 本次会话讨论整理
status: ready
created: 2026-12-13
updated: 2026-12-13
---

# 共享记忆协议

## 一句话

会话之间不共享上下文，只共享库。`content/entries/**.md` 是唯一事实来源，`data/` 是构建派生物，可随时重建。

## 两个入口

| 读者 | 入口 |
| --- | --- |
| 本机会话 | `/workspace/avatr06-hub/llms.txt` |
| 外部会话或其他机器 | `https://37pi0j4nbv7ab3y0kpg.traesite.cn/llms.txt` |

硬规则：**没部署的条目，等于没写进共享记忆。** 本机改完不部署，别的会话看不到。

## 读取：三层，按成本递增

| 层 | 读什么 | 用来干什么 | 什么时候停 |
| --- | --- | --- | --- |
| L0 | `llms.txt` + `data/manifest.json` | 确认端点、统计、字段定义 | 知道有哪些模块就够 |
| L1 | `data/index.json` | 按模块、类型、标签、摘要筛候选 | 锁定 3–5 个 id |
| L2 | `content/entries/<模块>/<id>.md` | 读全文、数值、命令、附件引用 | 拿到要用的结论 |
| L3 | `data/files.json` → 附件 url | 取基线图、录像、清单 | 文件已在本地 |

规则：

- 先 L1 再 L2，不要一上来读 `data/entries.jsonl`，那是全库全文，费上下文。
- 引用一律带 id，不写「之前那个文档」。
- 附件只走 `files.json` 里的 url，不自己拼路径。
- 摘要能判断就不读全文；摘要说不清才往下走。

## 写入：一条实验一条目

- 新建前先在 `content/entries/` 里搜 id，已存在就更新，不重复建。
- id 规则：`fs-` / `hmi-` / `music-` / `gen-` 前缀加语义名，旧 id 不改。
- 必填字段：`id`、`title`、`module`、`type`、`tags`、`summary`、`source`、`status`、`created`、`updated`。
- `status` 只有三种：`ready` 可引用、`draft` 待复核、`sample` 示例。
- 附件放 `content/files/<模块>/<YYYYMMDD>/`，命名带实验编号，frontmatter 的 `files` 列相对路径。
- 正文只写四段：结论、判据、命令、未闭。
- 收尾三连：`node scripts/build.mjs` → 核对 counts → 部署。

## 交接：会话之间只传交接块

每个会话结束，输出这一段，别让下一位去翻聊天记录：

```text
交接块
- 结论：一句话，带数值
- 产出：文件路径 / 条目 id
- 判据：通过 / 未通过（差多少）
- 未闭：留给下一位的事
- 下一位先读：<条目 id>
```

主控会话维护本轮快照：

| 事项 | 状态 | 条目 id | 判据结果 |
| --- | --- | --- | --- |
| 例：P 档像素复算 | 已交付 | fs-pd-card-forms | 误差 1px，通过 |

状态只有四种：未开始、在跑、已交付、已验收。

## 冲突规则

- 同一个 id 同一时间只允许一个会话改。
- 两个会话都要改同一条：先交付的先合并，build 通过后，后一个再动手。
- `md` 与 `data/` 不一致时，以 `md` 为准，重跑 build，不去改 `data/`。
- 同一时间只允许一个会话部署；部署失败就如实报错，不换参数重试第二次。

## 什么不进共享记忆

- 临时日志、run 目录、录屏原片：留在本地，摘要和结论进库。
- 凭据、token、账号信息：不进库。
- 原厂画面、录像、授权不明的素材：不进公开库。
- 单个超过 20MB 的附件：先压缩，或只登记外链。

## 冷启动测试

新开一个空会话，只给启动提示词，问三题：

1. 这个库现在有多少条内容、几个附件？
2. 远端屏 P 档卡片那条的 id 和 status 是什么？
3. 找一张 4032×284 的基线图，给出它在 `files.json` 里的路径。

三题全对，说明记忆链可用；错一题就先修入口文件，不要继续开新会话。

## 每个会话的启动提示词

```text
先读 /workspace/avatr06-hub/llms.txt 与 data/index.json，
再读 content/entries/general/gen-shared-memory.md。
按里面的读取协议找资料，按写入协议收尾。
本次只做一件事：<目标>。
```

## 与现有条目的关系

- `db-guide` 管条目格式，本页管会话之间怎么用这份格式。
- `gen-ai-ops` 管分工与提示词，本页管交接与冲突。
- `fs-trae-workbench` 管远端屏实验的顺序与判据。
