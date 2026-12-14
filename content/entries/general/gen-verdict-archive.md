---
id: gen-verdict-archive
title: 七线裁决存档与回执纪律
module: general
type: reference
tags: [通用, 裁决, 回执, 治理]
summary: 工程/渲染/UI/远端屏/镜头/SR/学习各有一本裁决文件，一段一事、段号必须回显、回执按六段写；本页给出七本原始档案的落点与阅读顺序。
source: 裁决_*.md / 镜头线回执
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/general/20261213/verdict-engineering.md, content/files/general/20261213/verdict-camera.md, content/files/general/20261213/verdict-ui.md, content/files/general/20261213/verdict-rendering.md, content/files/general/20261213/verdict-remote-screen.md, content/files/general/20261213/verdict-sr.md, content/files/general/20261213/verdict-learning.md, content/files/general/20261213/camera-line-receipt-v5.7.md]
---

# 七线裁决存档与回执纪律

## 七本档案

| 线 | 文件 | 规模 |
|---|---|---|
| 工程 | `裁决_工程.md` | 1,522 行 |
| 渲染 | `裁决_渲染.md` | 2,487 行 |
| UI | `裁决_UI.md` | 2,138 行 |
| 远端屏 | `裁决_远端屏.md` | 1,743 行 |
| 镜头 | `裁决_镜头.md` | 1,262 行 |
| SR | `裁决_SR.md` | 1,057 行 |
| 学习 | `裁决_学习.md` | 1,709 行 |

本页附件收全部 7 本，另附镜头线回执 v5.7（1,873 行，含真源哈希与裁决对账表）。

## 纪律（每条线都踩过）

1. **一段一事**。一段里塞两件事，第二件一定被漏执行。
2. **段号必须回显**：回执第一行写「§N 回执」。曾出现整轮无回显，只能按内容对照猜消化。
3. **回执六段**：改了什么 / 证据 / 实测数字 / 异常与怀疑 / 没做成的事 / 下轮建议。缺段等于没交。
4. **口头结论无效**，只认文件里最新段。
5. **号段不许越界**：米家线连续两次走进工程段号，后改 vc180 才消停。

## 正向例（值得照做）

- 两个 APK 字节数完全相同（45,061,058）但 SHA 不同 → 改用 dex + 装机日志确认身份。这个判法被记为正面例。
- 主动写清「本页 N/A，不动 3D 相机、不存在机位参数、帧口径改三闸」——比硬套 3D 模板干净。
