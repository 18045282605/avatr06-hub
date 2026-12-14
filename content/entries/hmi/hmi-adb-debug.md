---
id: hmi-adb-debug
title: ADB 调试与日志抓取
module: hmi
type: guide
tags: [HMI, ADB, 调试, 日志]
summary: 车机联调基础流程：连接、授权、日志过滤、界面状态抓取与问题记录。
source: 个人整理
status: ready
created: 2026-12-13
updated: 2026-12-13
---

# ADB 调试与日志抓取

## 连接

```bash
adb devices
```

首次连接需要在车机端确认授权弹窗。无线调试时确保调试机与车机在同一网段：

```bash
adb connect <车机IP>:5555
```

## 日志过滤

```bash
adb logcat -c
adb logcat -s HmiLauncher MediaService RemotePanelService
```

复现问题后只保存关键片段，避免整段日志淹没结论。

## 界面状态

```bash
adb shell dumpsys activity top
adb shell dumpsys window
```

用于确认当前栈顶页面、窗口焦点与弹层状态，排查「界面卡死」类问题时优先执行。

## 常见问题

- `device unauthorized`：车机端未确认授权，重新插拔或重启 adb 服务。
- 日志为空：先确认进程名，再检查是否被系统日志级别过滤。
- 抓取不到崩溃：改用 `adb shell dumpsys dropbox --print` 查看系统侧记录。

## 记录模板

```
时间：
版本：
操作路径：
预期 / 实际：
日志文件：
```
