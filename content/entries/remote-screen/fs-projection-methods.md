---
id: fs-projection-methods
title: 副屏投送三条路与拦截绕法
module: remote-screen
type: guide
tags: [远端屏, 投送, DisplayControlPolicy, WM]
summary: am start --display 1 被 DisplayControlPolicy 拦成 result=102，改用 am display move-stack 搬任务可绕；浮窗必须换 display1 的 WM 上下文并先起宿主让 uid 在场。
source: 真机投屏实验
status: ready
created: 2026-12-13
updated: 2026-12-13
---

# 副屏投送三条路与拦截绕法

## 先认清目标屏

副屏是 `cluster_panel`，**4032×284 @ 320dpi** —— 极扁一条，不是第二块正常屏。所有布局都按这条宽高比算，不能拿主屏比例套。

## 三条路，按代价排序

### 1. `am start --display 1`（首选，但会被拦）

直接指定 display 起 Activity。第三方包一律被 `DisplayControlPolicy` 拦，返回 `result=102`。这是系统策略，不是权限没给，加 `--user 12`、加 appops 都不会过。

### 2. `am display move-stack <rootTaskId> 1`（拦截兜底）

先让 Activity 在主屏正常起来，拿到它的 rootTaskId，再把整个 task 搬到 display 1。这条路能绕过 DisplayControlPolicy，代价是会出现一次主屏闪现（要配遮挡）。

```bash
am start -W -n com.xxx/.YyyActivity      # 先在主屏起
am display move-stack <rootTaskId> 1     # 再搬过去
```

### 3. 浮窗（`TYPE_APPLICATION_OVERLAY`）投副屏

需要两步前提，缺一步就白屏或不显示：

- **必须换 WM 上下文**：在 display 1 的上下文中 `createDisplayContext(display1)` 取 `WindowManager`，再用它建浮窗。用主屏的 WM 建出来的窗永远落在主屏。
- **先起宿主让 uid 在场**：系统按 uid 判可见性，uid 不在前台时浮窗直接不建。典型做法是先在同一 uid 起一个 Activity 上屏，再挂浮窗。
- 窗口类型若是 `TYPE_PRIVATE` 系，还要额外拿授权（`appops` 放行）。

## 遮挡链（副屏被原厂占着时）

原厂远端屏是常驻的，要把我们的内容顶上去，先处理遮挡：

```bash
pm disable-user --user 12 com.avatr.ivi.remotescreen
am force-stop com.avatr.ivi.galaxylyrics
```

## 恢复原厂（每次实验完必须跑）

```bash
pm enable --user 12 com.avatr.ivi.remotescreen
am start --user 12 --display 1 -n com.avatr.ivi.remotescreen/.RemoteScreenActivity
```

## 浮窗几何

浮窗投到 display 1 时位置/尺寸写死成副屏坐标（`(3200, 0)` 一类的硬值），不要用主屏dp换算 —— 密度不同，换算必错。
