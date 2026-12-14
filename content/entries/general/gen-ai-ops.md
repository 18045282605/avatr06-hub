---
id: gen-ai-ops
title: 多会话协作手册：分工、提示词合同与开源素材
module: general
type: guide
tags: [通用, AI, 工作流, 协议, 素材]
summary: 连不上车机时的推进方式：一个主控会话加渲染、素材两条执行线，用四段式提示词合同交付，开源素材只取授权明确的部分。
source: 本次会话讨论整理
status: ready
created: 2026-12-13
updated: 2026-12-13
---

# 多会话协作手册

## 这条路行不行

行，但有三个前提，缺一个就会变成「几个 AI 各说各话」：

1. **库是唯一共享记忆**。每个会话开头读站点的 `llms.txt` 与 `index.json`，结尾把结论写回条目。会话之间不共享上下文，只共享库。
2. **只有一个主控会话**。它排程和验收，不写代码；其他会话不接受「顺手再加一个」的临时需求。
3. **同一时间不写同一个文件**。并行只并行读，写要串行合并。

## 分工

| 会话 | 角色 | 读什么 | 交付 | 不做什么 |
| --- | --- | --- | --- | --- |
| A 主控 | 排程与验收 | gen-team-ledger、fs-trae-workbench、本页 | 每轮最多 3 件事 + 判据 | 不写代码、不替你拍审美 |
| B 渲染 | 1:1 渲染器与视觉 | fs-overview、fs-layout-spec、fs-pd-card-forms、hmi-design-md、design-tokens | 截图 + 常量表 + 像素表 | 不改别的条目 |
| C 素材 | 开源素材与参考 | icon-pack、gen-brand-poster、本页 | 来源表：链接、授权、可用处、风险 | 不搬授权不明的素材 |
| D 上车 | 投送与取证 | fs-projection-methods、fs-occlusion-and-recovery | 脚本 + run 目录 | 没车就先不开 |

现在连不上车机，D 线暂停，A/B/C 三条线都能推进。

## 提示词合同

每条提示词只写四段：**目标、输入、交付与验收、边界**。不要写「帮我做好看点」这种形容词。

### B 渲染线模板

```text
角色：远端屏渲染线，只做这一件事。

目标：为 P 档长卡做 4032×284 的 1:1 渲染器。
输入：先读站点 llms.txt、data/index.json，再读 fs-overview、fs-layout-spec、fs-pd-card-forms；
基线图在 content/files/remote-screen/20261213/remote-screen-p-gear-v3-long-card.png。
交付：renderer/ 下的 HTML + 一份常量表 + 4032×284 截图 + 量出的像素表（卡宽、间距、圆角、字高）。
验收：与基线图叠图，卡边界误差 ≤ 2px；常量集中在一处，改档位只改常量。
边界：不改其他条目；不新增依赖，除非先说明理由。
收尾：新增或更新 fs- 条目，跑 node scripts/build.mjs，报告构建统计。
```

### C 素材线模板

```text
角色：素材与参考线。

目标：为远端屏卡片找 5 个可用来源（图标、字体、3D、参考界面各一类）。
输入：先读 icon-pack、gen-brand-poster、gen-ai-ops。
交付：一张表，列 名称 / 链接 / 授权 / 能用到哪 / 风险。
验收：每条都能回答「能不能放进公开站点」。
边界：授权不明的一律标「仅参考」；原厂素材不进公开库。
```

### A 主控模板

```text
角色：项目主控，只排程和验收，不写代码。

输入：站点 llms.txt、data/index.json、gen-team-ledger、fs-trae-workbench。
目标：根据我这次想推进的方向，给出本轮最多 3 件事。
交付：每件事写 目标 / 产出文件 / 判据 / 依赖，并标明哪些不需要车机。
边界：不新增第 4 件事；不替我决定审美；发现冲突先列出来问我。
```

## 并行纪律

- 最多 3 个会话同时开，第 4 个一定在空转。
- 主控只认「已落库」的产出，聊天里的结论不算。
- 两个会话要动同一个文件时，先让前一个交付、合并、build 通过，再让后一个动手。
- 每个会话收尾二选一：写条目 + build + 部署，或明确说「本轮未落库」。

## 连不上车的这几天做什么

1. **量像素**：两张基线图都是 4032×284 原图，可以直接扫边复算卡宽、间距、圆角、字高，把 fs-pd-card-forms 从 draft 变 ready。不需要车机。
2. **1:1 渲染器**：HTML 或 Canvas 按 4032×284 渲染，浏览器里可预览、可截图、可 diff。若之后 E2 验证 WebView 能上 display 1，它直接变运行时。
3. **视觉系统定稿**：图标、字号、材质、动效节奏先在设计侧定死，上车只验证不返工。

## 开源素材怎么用

GitHub 给不了你一套能直接用的成品远端屏 UI，能给的是三样东西：结构参考、图标字体、3D 与贴图。

| 用途 | 可看的项目或来源 | 授权要点 |
| --- | --- | --- |
| 车载 HMI 参考 | AGL 演示应用、Qt Neptune 3 参考 UI、openpilot 的 UI、Apollo DreamView | 看层级与节奏；代码许可逐仓库确认 |
| 车辆信号模型 | COVESA VSS | Apache-2.0，字段命名可直接借 |
| 3D 与贴图 | Khronos glTF-Sample-Assets、Poly Haven（CC0）、Sketchfab 筛 CC 授权 | 逐件看许可，CC-BY 要署名 |
| 图标与字体 | Lucide（ISC）、Phosphor（MIT）、Tabler（MIT）、Inter 与 Noto Sans（OFL） | 可商用，保留许可文件 |

GitHub 搜索词：`automotive hmi`、`instrument cluster`、`digital cockpit`、`head unit`、`IVI`、`car dashboard`。多数是学生 demo、没有许可，只当参考，不抄代码。

找视觉灵感，Dribbble、Behance、Pinterest 比 GitHub 有效；GitHub 用来找能跑的东西。

三条红线：

- 公开站点不放授权不明的素材，「仅参考」的只留本地。
- 原厂画面与录像只做分析，不整段上传；引用写结论，不贴原图。
- 抄结构不抄皮：参考只用来定判据（层级、节奏、对比度），不直接搬视觉。

## 审美不满意时怎么办

- 先定尺子再看图：3 秒能不能读出层级、对比度够不够、动效是否只服务状态变化。
- 用 hmi-interaction-checklist 与 hmi-three-state 里的数值当判据，不用「感觉」。
- 每轮只改一个维度（层级、间距、配色、动效），改完截图对比，不一次重做。

## 用 Trae 的四个习惯

1. 先给输入（文件路径、URL），不给形容词。
2. 一次只给一个交付物和一个判据。
3. 让 AI 真跑命令并贴结果，不接受「我将会……」的描述。
4. 每轮结束检查一句：有没有落库。

## 相关条目

- `gen-shared-memory`：会话之间怎么读、怎么写、怎么交接。
- `fs-trae-workbench`：三层工作台与 E1–E4 实验。
- `gen-team-ledger`：欠发与未闭事项从哪里查。
- `db-guide`：条目格式与写入流程。
- `icon-pack`、`hmi-design-md`：素材与设计真源。
