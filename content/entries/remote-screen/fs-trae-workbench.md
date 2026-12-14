---
id: fs-trae-workbench
title: 远端屏推进工作台：Trae 三层闭环与写回协议
module: remote-screen
type: guide
tags: [远端屏, 工作流, Trae, 协议]
summary: 把远端屏推进拆成三层可重跑工作台（1:1 预览度量、上车执行、取证写回），用固定会话模板驱动 Trae，每完成一个实验就按模板写回本库。
source: 基于 fs-overview / fs-projection-methods / fs-pd-card-forms 的现状分析
status: ready
created: 2026-12-13
updated: 2026-12-13
---

# 远端屏推进工作台：Trae 三层闭环与写回协议

## 现状判断：素材齐，闭环缺

除本页外，远端屏模块已有 8 条条目，覆盖分区原则、布局、动效、卡片、投送、遮挡与恢复。缺口不在知识，而在三处断层：

| 断层 | 表现 | 代价 |
| --- | --- | --- |
| 度量断层 | draw_remote 系列只出图，像素值没回写 | fs-pd-card-forms 至今是 draft，数值不能抄 |
| 执行断层 | 投送、遮挡、恢复是散落的命令 | 每次手工拼，出现闪屏与漏恢复 |
| 写回断层 | 结论留在会话里 | 下次会话重新推导，AI 拿不到 |

结论：下一步不是继续堆条目，而是把「改一版 → 上屏 → 量 → 写回」压成一条可重跑的链。

## 三层工作台

| 层 | 做什么 | 产出 | 落到哪 |
| --- | --- | --- | --- |
| L1 预览 | 4032×284 的 1:1 渲染器，参数化出 P/D 两档 | 原尺寸 PNG + 量出的像素值 | content/files/remote-screen/<日期>/ |
| L2 执行 | 一条命令完成遮挡、投送、恢复 | 可重跑脚本 + 退出码 | 本地仓库 scripts/ |
| L3 取证 | 只抓副屏原图与帧时序 | screencap 原图、屏幕录制、判读 | runs/<时间戳>/ |

### L1 预览层

不要再走「脚本直绘 + 人眼看图」。改成「参数 → 渲染 → 无头截图 → 量像素」：

- 渲染器只认一组常量（卡宽、间距、圆角、字高、安全边距），换档位只改常量。
- 无头截图必须输出 4032×284 原尺寸，不缩放。
- 量像素用固定脚本扫边（找卡边界、找文字基线），结果直接写进条目的数值表。

判据：同一组常量重复截图结果一致；量出的卡宽与基线图误差 ≤ 2px。

### L2 执行层

把 fs-projection-methods 与 fs-occlusion-and-recovery 里的命令收成两个脚本：

```bash
remote_up.sh p      # 遮挡 → 投送 → 校验上屏
remote_down.sh      # 恢复原厂
```

硬要求：

- `remote_up.sh` 用 trap，异常退出也执行恢复。
- 恢复后校验原厂 Activity 在前台，否则退出码非 0。
- 遮挡与投送分两步，遮挡失败就不继续投送。

判据：连续跑 5 次，每次都能 3s 内上屏、5s 内恢复；任一次失败要留下现场。

### L3 取证层

优先抓副屏原生画面，不靠拍照：

```bash
adb shell screencap -d 1 -p /sdcard/remote.png    # 待验证：sdk31 上 -d 参数是否可用
adb shell screenrecord --display-id 1 /sdcard/r.mp4   # 待验证
```

- 拿到的必须是 4032×284 原图，用来复算像素值。
- 动效取证用屏幕录制，但判读回到帧时间戳，不靠肉眼。
- 一次实验一个 `runs/<时间戳>/`，内含原图、命令、判读。

判据：任一历史实验都能凭 runs/ 目录独立复现结论。

## 用 Trae 的正确姿势

### 会话启动模板

每次新会话第一段话固定，不口述背景：

```text
先读 https://37pi0j4nbv7ab3y0kpg.traesite.cn/llms.txt 与 data/index.json，
筛出 remote-screen 模块里与本任务相关的条目，直接读它们的 .md 原文。
本次只做一件事：<一句话目标>。
结束时按 db-guide 的写入流程新增或更新一条 fs- 条目，并跑 build + deploy。
```

好处：AI 每次拿到的都是库里的最新事实，而不是上一次的转述。

### 三条项目硬规则

写进 Trae 项目规则，避免每轮重复提醒：

1. 一次会话只推一个实验，不并行改两个变量。
2. 结论必须落条目；失败也落，标 `status: draft` 并打「已判死」。
3. 写完条目必须 `node scripts/build.mjs`，然后重新部署，不停在本地。

### 什么时候开新会话

- 换实验目标时开新会话，别在同一条里连推三个变量。
- 同一实验的追问留在原会话，AI 手里有现场。

## 下一步四个实验

按顺序做，前一个的结论决定后一个的形态：

| 序 | 实验 | 先做的理由 | 判据 | 回写 |
| --- | --- | --- | --- | --- |
| E1 | P/D 卡片像素复算 | 不用上车，先把 draft 补成可抄数值 | 卡宽、间距、圆角、字高与基线图误差 ≤ 2px | 更新 fs-pd-card-forms → ready |
| E2 | WebView 上 display 1 的探针 | 决定最终渲染栈：HTML 还是原生 | 能起、能铺满 4032×284、帧率可测 | 新增 fs-webview-on-display1 |
| E3 | 1:1 渲染器与基线对齐 | 把脚本 PNG 换算成运行时坐标 | 同常量重复截图一致、与基线 diff 可控 | 新增 fs-remote-renderer |
| E4 | 遮挡、投送、恢复脚本化 | 让以后每次实验都可重跑 | 连续 5 次成功，异常也能恢复 | 新增 fs-remote-runner |

E2 是分岔点：WebView 能用，E3 的渲染器直接变运行时；不能用，E3 只做设计预览，运行时另开原生线。

## 写回协议

一件实验 = 一条条目。模板：

```markdown
---
id: fs-<实验名>
title: <一句话结论>
module: remote-screen
type: note
tags: [远端屏, <实验关键词>]
summary: <结论 + 关键数值>
source: <run 目录或脚本名>
status: ready | draft
created: <日期>
updated: <日期>
files: [content/files/remote-screen/<日期>/<文件>]
---
```

正文只写四段，顺序固定：

1. **结论**：一句话，带数值。
2. **判据**：拿什么判定通过或不通过。
3. **命令**：能原样重跑的最小命令。
4. **未闭**：这次没解决的，明确留给下一次。

约束：

- 失败实验也写，`status: draft`，标签加「已判死」，避免下次重试同一条路。
- 附件按 `content/files/remote-screen/<YYYYMMDD>/` 归档，命名带实验编号。
- 结论有修订时更新原条目并改 `updated`，不新建重复条目。

## 边界

- 不在会话里口述项目背景，让 AI 读库。
- 不写没有判据的「感觉不错」。
- 不改已有 id。
- 不在原厂未恢复的状态下结束实验。

## 相关条目

- `gen-ai-ops`：多会话分工与提示词合同。
- `fs-pd-card-forms`：E1 要补数值的那条。
- `fs-projection-methods`：L2 投送与遮挡的命令出处。
- `fs-occlusion-and-recovery`：恢复保险的判据来源。
- `gen-oncar-playbook`：探测判读标准与人工动作。
- `db-guide`：写入流程与字段约束。
