---
id: design-tokens
title: 车机配色 Token 集
module: general
type: reference
tags: [通用, 配色, Token, 主题, 暗色]
summary: 深色主题下的背景层级、文字层级、品牌色与语义色 Token 定义。
source: 个人整理
status: ready
created: 2026-12-13
updated: 2026-12-13
---

# 车机配色 Token 集

## 背景层级

| Token | 值 | 用途 |
| --- | --- | --- |
| `bg/base` | `#0A0C10` | 页面底色 |
| `bg/raised` | `#12161E` | 卡片、面板 |
| `bg/overlay` | `#161B25` | 弹层、悬浮 |
| `bg/scrim` | `rgba(0,0,0,0.6)` | 遮罩 |

## 文字层级

| Token | 值 | 用途 |
| --- | --- | --- |
| `text/primary` | `#EEF1F5` | 主要文字 |
| `text/secondary` | `#8D97A6` | 次要说明 |
| `text/tertiary` | `#5D6674` | 辅助信息 |
| `text/inverse` | `#17130A` | 强调色上的文字 |

## 品牌与语义

| Token | 值 | 用途 |
| --- | --- | --- |
| `brand/primary` | `#C9A86A` | 品牌强调 |
| `brand/bright` | `#E7CD9A` | 高亮态 |
| `semantic/success` | `#6FD6C9` | 正常、在线 |
| `semantic/warning` | `#E8B45A` | 警告 |
| `semantic/danger` | `#E06A5E` | 错误、危险 |

## 使用规则

- 强调色单屏不超过两种。
- 语义色只用于状态，不用于装饰。
- 所有文字/背景组合必须通过对比度检查，正文 ≥ 4.5:1。
