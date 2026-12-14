---
id: icon-pack
title: 车机图标集约定
module: general
type: asset
tags: [通用, 图标, SVG, 线性]
summary: 图标风格、线宽、尺寸与状态色规范，新增图标按此约定绘制。
source: 个人整理
status: ready
created: 2026-12-13
updated: 2026-12-13
---

# 车机图标集约定

## 风格

- 线性图标，圆角端点，线宽 **1.5**。
- 画布 24×24，视觉内容留 2 px 内边距。
- 不使用渐变与投影，保持单色可换色。

## 尺寸

| 用途 | 尺寸 |
| --- | --- |
| 行内辅助 | 16 px |
| 卡片头部 | 24 px |
| 功能入口 | 32 px |
| 强调展示 | 48 px |

## 状态

- 默认：`text/secondary`
- 选中 / 激活：`brand/bright`
- 禁用：`text/tertiary`，透明度 40%
- 警告：`semantic/warning`

## 命名

`icon-<语义>-<方向或变体>.svg`，例如 `icon-volume-mute.svg`。语义用英文小写，不使用拼音。

## 交付

源文件放在 `content/files/` 对应子目录，条目中通过 `files` 字段引用，便于 AI 定位。
