---
id: guangmu-remote-display-overlay
title: 光幕座舱远端屏投送、ClusterActivity 与中控悬浮窗机制
module: general
type: reference
tags: [光幕座舱, 远端屏, MultiDisplayManager, castActivityToClusterDisplayAsUser, 2032, TYPE_ACCESSIBILITY_OVERLAY, 2038, RemoteOverlayWindowManager, ClusterActivity, 避让]
summary: 光幕座舱不关 displayPolicy，而是反射 MultiDisplayManager.castActivityToClusterDisplayAsUser 投 ClusterActivity；悬浮层优先 2032 次选 2038，中控横条 1920×144 / 竖栏 384×888，带折叠、快捷栏、自动降透与全屏避让。
source: 光幕座舱（先锋版）v1.0.0 完整拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md]
---

## 1. 远端屏投送

### 1.1 真实反射接口

```java
Class.forName("com.huawei.hosauto.multidisplay.MultiDisplayManager")
     .getMethod("castActivityToClusterDisplayAsUser",
                Context.class, Intent.class, ActivityOptions.class, int.class)
     .invoke(null, ctx, intent, ActivityOptions.makeBasic(), userId);

Intent intent = new Intent();
intent.setClassName(ctx.getPackageName(), "com.huawei.cariclauncher.dashboard.ClusterActivity");
intent.addFlags(0x10000000); // NEW_TASK
```

- 返回值：`Boolean`（false=失败）或 `Integer`（0=成功），异常也判失败。
- `candidateUserIds()`：当前 `Process.myUserHandle().getIdentifier()`（>0）+ `12,11,10,0`，逐个尝试，全失败才报错。
- 成功后：`setRemoteCastEnabled(true)`、Alarm 看门狗、`HorizonKeepAliveJobService.schedule`、`HorizonOverlayService.ensureKeepAliveForRemote`；3s 后回调 `onClusterAttached`。
- 兜底：`RemoteCastTriggerActivity`（`NEW_TASK|NO_ANIMATION`，0x10010000），内部再 cast，500ms 无动画关闭。

### 1.2 引用几何

- 远端参考：`4032 × 284`；ADAS 左侧安全区 `760 px`（`0.18849206 × W`）；内容左内边距 `leftSafe + clamp(160 × scale, 60, 240)`。
- HUD 逻辑画布：横 `1920 × 144`，竖 `384 × 888`；按实屏宽度缩放。
- 渲染主题：`HorizonCompactDockView`（主题 HUD）+ `RemoteAmbientStripView`（流光条，H_LEDS=512/V_LEDS=48）+ `RemoteLeftTurnEdgeView` + 可选 `NeoView`。

### 1.3 ClusterActivity（`com.huawei.cariclauncher.dashboard`）

- 全屏沉浸；尺寸 `WindowMetrics → Display.getRealMetrics → fallback`；最小 `max(1920,w) × max(144,h)`。
- 挂载顺序（`mountAsTopPriorityOverlay`）：
  1. a11y `createWindowContext(display, 2032, null)` + WM
  2. a11y base WM（2032）
  3. displayCtx.createWindowContext(2032)
  4. app displayCtx windowContext 2038 / displayCtx WM 2038
  5. 失败挂 contentView
- LayoutParams：`type=候选`、`format=-3`、`flags=16778008`（0x1000318 = NOT_FOCUSABLE|NOT_TOUCHABLE|LAYOUT_IN_SCREEN|LAYOUT_NO_LIMITS|0x01000000）、`gravity=8388659`、`x=y=0`、`title="AvatrHorizonRemoteTopOverlay"`、`fitInsetsTypes=0`、`cutoutMode=3`。
- 升级：a11y 连接后 `upgradeOverlayLayerIfNeeded()` 重挂 2032；`bringOverlayToFront()` 节流 1500ms。
- 恢复：`restoreIfEnabledWithRetry(reason)` 重试 `1500/4000/8000ms`；`BootReceiver`、a11y 事件（10s 节流）、svc action、display add/change、Job 看门狗都会触发。
- Alarm 看门狗：首次 +10s，周期 30s，`PendingIntent` requestCode 23063，action `com.avatr.horizon.ACTION_REMOTE_CAST_WATCH`。
- 启用条件 `getNeedsRemoteClusterDisplay() = remoteCastEnabled || remoteAmbientStripMode.isActive()`。

## 2. 中控悬浮窗（RemoteOverlayWindowManager）

| 项 | 值 |
|---|---|
| 形态 | `HORIZONTAL`（1920×144 顶栏）/ `VERTICAL_SIDEBAR`（384×888 竖栏） |
| 层级 | `shouldUseAccessibilityLayer && a11y ready` → 2032，否则 2038 |
| Flags | 穿透 `16778040`（0x1000338：加 NOT_TOUCH_MODAL 且含 NOT_TOUCHABLE）；可触 `16778024`（0x1000328） |
| 候选 WM | a11y displayCtx / baseCtx / createDisplayContext(2032) / app overlay(2038) |
| 横向位置 | `floating_banner_top_extended`（默认 true 贴顶），拖动持久化 `floating_banner_y` |
| 竖向位置 | `floating_vertical_right_1_5`（默认 true 右 1/5） |
| 折叠动效 | 收：280/300/120ms；展：340/55/170ms |
| 自动降透明 | `auto_dim_opacity_percent` 默认 35%；180ms 变暗、260ms 恢复、3000ms 延迟 |
| 快捷栏 | 4s 自动隐藏；含 主题·极光 / 跟随系统 / 切竖栏 / 移至底部 / 控制台 / 隐藏 / 关闭 / 靠左1/5 / 靠右1/5 |
| 全屏避让 | a11y 事件 320ms 去抖；匹配 `avoid_packages_csv` 折叠，离开展开；HUD 缺失 3s 节流恢复 |

默认避让包/关键词（23+）：`com.huawei.ivicamera,com.huawei.ivi.camera,adshmiic,avm,apa,parking,360,com.qiyi.video,com.iqiyi,tv.danmaku.bili,com.bilibili,com.tencent.qqlive,com.tencent.video,com.youku.phone,com.ss.android.ugc.aweme,com.hunantv.imgo,com.huawei.himovie,com.huawei.hwvplayer,com.netease.cloudmusic.mv,com.kogou.mv,com.huawei.gamebox,com.tencent.tmgp,com.miHoYo`。

## 3. 对 06 项目的验证点

1. 实测 `castActivityToClusterDisplayAsUser` 所需权限/签名与 userId；对比现有 displayPolicy / move-stack 方案。
2. 2032 在远端与中控两处的实际层级与触摸行为（穿透态能否收到拖动事件）。
3. `flags` 高位 `0x01000000` 是否必需；`format=-3` 与 `FIT_INSETS=0` 在 targetSdk 35 上是否触发限制。
4. 看门狗/Job/Alarm 在 Doze 下的真实恢复时间。
