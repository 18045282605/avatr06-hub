---
id: hmi-mijia-panel
title: 米家模块：契约、卡高与行车锁
module: hmi
type: component
tags: [HMI, 米家, 智能家居, 验收]
summary: 米家线交付六文件、vc154/vc155 两版；卡高收到 178.8dp、离线设备全灰 dim0（琥珀只给在线未开）、演示态必须标注；行车锁 gear 未验、arm64 只编不装。
source: 裁决_米家 §一–§三
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/hmi/20261213/verdict-mijia.md]
---

# 米家模块：契约、卡高与行车锁

第九条线，2026-12-09 开线。规则：裁决落文件，口头结论一律以文件最新段为准。

## 交付物（首轮）

`MijiaAuth.kt` 4,070 / `MijiaCloud.kt` 7,303 / `MijiaRepo.kt` 7,477 / `MijiaPanel.kt` 14,826 / `MijiaActivity.kt` 1,871 / `AndroidManifest.xml` 6,525；出包 44,983,201 / `ABE0C461` / vc154 `2.31.60-exp`；`am start -W` TotalTime 140 ms（WARM）；三闸全过。

## 三条观感/语义裁定

1. **卡高收到 180 dp（实测 178.8 在 ±2 容差内）**。不许凑两台设备凑三行 —— 凑数是拿假内容填高度，违反「读不到显示 —、不显示 0」。
2. **离线设备开关改全灰 dim 0**，琥珀只留给「在线可控但未开」。语义定死：**琥珀 = 可动作，灰 = 不可动作**。离线设备数值已是 `--` 却带琥珀 0.35，等于告诉人"能按"，点下去必然无响应。
3. **演示态必须在状态条标「演示」**。种子数据长得像真数据就是事故苗子 —— 调真账号时没人能一眼分清。

## 入口形态

用户要的不是"一个能 am start 的 Activity"，是**主界面上一张米家卡**：

- 一行 3 个场景键 + 一块设备摘要；
- 点场景键**直接触发场景**（不跳页）；点标题或长按才进 `MijiaActivity` 看全量设备；
- 卡片归 UI 线落 `HomeCards.kt`，米家线只交契约，不许自己动 2678 行的 `OverviewActivity`。

契约文件 `米家入口契约.md` 必须注明：**`singleTop` 是契约生效前提**（热启动 `onNewIntent` 丢 extras 是真 bug，不是绕法）。

## 云端链路口径

- `device_list` 有把握。
- `set_properties`（`/home/rpc/<did>`）与 `scene_trigger` 是照公开实现写的 —— **只能叫「待验」，不许自称「已实现」**。失败先看 HTTP 码与米家 `code`。

## 挂账（不许当已过）

- 扫码登录不做（没账号验不了的流程不写，比写个假 QR 强）。
- 行车锁 `gear` 恒 null：MuMu 无真车信号，接 `VehBus` 后做模拟注入再验；用 `mockGear` 注入验 D/R 挡置灰、P 挡恢复。
- arm64 包 `-Pabi=arm64-v8a` **只编不装**，报字节 + SHA 前 8。
- 真车未装走 HDB 三通道（`installpolicy` 拦 `adb install`，属已知）。

## 排程教训

MuMu 单实例被两条线同时占用会互相杀进程（`Killing ... (adj 0)`），取证前必须先在 `设备令牌_16416.md` 领令牌。
