---
id: guangmu-keepalive-probe
title: 光幕座舱 Manifest 权限面、保活体系与持久化全表
module: general
type: reference
tags: [光幕座舱, Manifest, 权限, 保活, ForegroundService, AccessibilityService, JobScheduler, BootReceiver, SharedPreferences, HorizonPreferences]
summary: 光幕座舱 67 条权限、11 个开机/唤醒广播、前台服务+无障碍+15min Job+30s Alarm 组合保活；以及 avatr_horizon_prefs 全部 55+ key 默认值与设备加密区双写。2026-12-28 注：beta2 为 71 权限 / 64 个 Prefs key，新增 ConsoleLyricActivity 与 4 个歌词键。
source: 光幕座舱（先锋版）v1.0.0 完整拆解 2026-12-26；beta2 增量拆解 2026-12-28
status: ready
created: 2026-12-26
updated: 2026-12-28
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md, content/files/general/20261228/光幕座舱v1.0.0-beta2_增量拆解_20261228.md]
---

## 1. Manifest 要点

- 权限 67 条：网络/定位（含后台定位）、浮窗（`SYSTEM_ALERT_WINDOW` + `INTERNAL_SYSTEM_WINDOW` + `START_ACTIVITIES_FROM_BACKGROUND`）、后台（`FOREGROUND_SERVICE` + `FOREGROUND_SERVICE_SPECIAL_USE`、`RECEIVE_BOOT_COMPLETED`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`、`WAKE_LOCK`、`POST_NOTIFICATIONS`、`INTERACT_ACROSS_USERS(_FULL)/PROFILES`）、`READ_LOGS`、`QUERY_ALL_PACKAGES`、华为 `HW_SIGNATURE_OR_SYSTEM` / `hmi.permission.KEEP_ALIVE`、`LIGHT_WAVE`、车机多屏读写、21 条 `ohos.vehicle.*`（底盘/速度/电池/驱动/灯光/门/窗/镜/胎压/氛围灯等）。
- 组件：`MainActivity`(exported LAUNCHER singleTop)、`DataProbeActivity`、`ClusterActivity`（借用 `com.huawei.cariclauncher.dashboard`）、`RemoteCastTriggerActivity`、`RemoteCastWatchReceiver`、`HorizonOverlayService`、`HorizonMediaListenerService`(exported, BIND_NOTIFICATION_LISTENER_SERVICE)、`HorizonKeepAliveAccessibilityService`(exported, BIND_ACCESSIBILITY_SERVICE)、`HorizonKeepAliveJobService`(BIND_JOB_SERVICE)、`BootReceiver`(exported)。
- `queries`：`com.avatr.ivi.remotescreen`、`com.huawei.totemweather.car`、`com.android.settings`、provider。
- `accessibility_keep_alive.xml`：只收 `typeWindowStateChanged`，不读窗口内容；描述“用于车机冷启动与休眠唤醒后自动恢复悬浮条，不读取任何屏幕内容。”

## 2. 保活组合

| 机制 | 关键参数 |
|---|---|
| `HorizonOverlayService` 前台服务 | channel `avatr_horizon_overlay_channel`，通知 ID 1024，标题“光幕座舱悬浮条运行中”，watchdog 8s，重试 `{0,1500,4000,8500}`，失败 Alarm 重启 req 2048；actions `ACTION_ENABLE_OVERLAY / DISABLE_OVERLAY / KEEP_ALIVE_REMOTE / STOP_IF_IDLE` |
| Accessibility | 窗口事件唤醒 + 全屏避让（320ms 去抖 / 3000ms 节流）+ 远端恢复 10s 节流 + 2032 资格；监听 `SCREEN_ON/USER_PRESENT/USER_UNLOCKED/STR_WAKEUP` |
| JobService | JobId 4096，900000ms（15min），persisted |
| BootReceiver | 11 action：`BOOT_COMPLETED`、`LOCKED_BOOT_COMPLETED`、`QUICKBOOT_POWERON`(android/htc)、`huawei.intent.action.STR_WAKEUP`、`com.huawei.intent.action.STR_WAKEUP`、`MY_PACKAGE_REPLACED`、`USER_PRESENT`、`USER_UNLOCKED`、`ACTION_POWER_CONNECTED`、`BT_STATE_CHANGED`(state 11/12) |
| 远端 Alarm | 首次 +10s，周期 30s，req 23063，`com.avatr.horizon.ACTION_REMOTE_CAST_WATCH` |
| 重试策略 | 悬浮窗 `{0,1500,4000,8500}`；远端 `{1500,4000,8000}` |

## 3. 持久化（`avatr_horizon_prefs`）

普通区与 `createDeviceProtectedStorageContext()` 设备加密区双写；另直接读 `floating_banner_top_extended`、`floating_banner_y`、`floating_vertical_right_1_5`。

主要默认值（完整表见报告 §14.1）：

```text
scheme=AURORA  global_font=DEFAULT  color_mode=FOLLOW_SYSTEM  theme_intro_enabled=true
driving_effects=COMFORT  override_enabled=false  floating_layout_mode=HORIZONTAL
auto_dim_enabled=true  auto_dim_opacity_percent=35  floating_bg_opacity_percent=100
speed_kinetic_anim_enabled=true  auto_avoid_fullscreen_enabled=true
remote_cast_enabled=false  remote_theme_turn_enabled=false
remote_ambient_strip_mode=OFF  layout=TOP_BLADE  thickness=STANDARD  width_px=6  brightness=85
remote_ambient_strip_turn/brake/speed/music/charging/regen=true  remote_module_size=LARGE
ambient_sync_enabled=true  ambient_effect_mode=STATIC  ambient_color_source=THEME_GRADIENT
ambient_color_index=36  ambient_multi_flow_preset=1  ambient_music_rhythm=false  auto_follow=false  mode=1
ambient_brightness=80  ambient_cycle_sec=14
charging_ambient_enabled=true  turn_signal_ambient_enabled=true  turn_signal_hud_enabled=true
brake_ambient=false  brake_flash_enabled=true  high_beam_enabled=true  door_warning_enabled=true
trip_summary_enabled=true  average_fuel_enabled=true
custom_idle_quotes=星际漫游 · 静享此刻|山海皆可平 · 旅途皆风景|心向远方 · 从容驰骋
neo_enabled=false  neo_bubbles=false  neo_dual_screen=false  minimal_art=false
song_switch_theme_enabled=false  song_switch_theme_pool=全部主题
```

## 4. 权限跳转与设置项

- `Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS`、`ACCESSIBILITY_SETTINGS`、`MANAGE_OVERLAY_PERMISSION`、`APPLICATION_DETAILS_SETTINGS`。
- `Settings.Secure.enabled_notification_listeners` 校验通知监听；`Settings.System.ivi_unit_type_distance` 读取里程单位。
- 权限页同时检测 `READ_LOGS`、悬浮窗、通知监听、无障碍、定位、电池优化。

## 5. 对 06 项目的提示

1. BootReceiver 的 `QUICKBOOT_POWERON`、`STR_WAKEUP` 与 `BT_STATE_CHANGED` 是华为车机特色唤醒源，值得对表原厂广播。
2. `hmi.permission.KEEP_ALIVE` 与 `HW_SIGNATURE_OR_SYSTEM` 是否真放行需要实车确认；不可作为唯一保活假设。
3. 双写 device-protected prefs 可在锁屏/开机未解锁阶段读取主题与开关，便于 `LOCKED_BOOT_COMPLETED` 后立即投屏。

## beta2 增补（2026-12-28）

- Manifest 权限 67 → **71 条**（未逐项 diff）；Activity 4 → **5**，新增 `com.avatr.horizon.ui.control.ConsoleLyricActivity`（exported=false、singleTop、横屏、NoTitleBar.Fullscreen、excludeFromRecents=true）；Service 仍 4 个、Receiver 3 个（含 androidx.profileinstaller）。
- `HorizonPreferences` 共 **64 个 key**，beta2 新增 4 个：
  - `remote_cast_mode` 默认 `theme`（`theme` / `lyrics`）
  - `remote_lyric_style` 默认 `yu7_skyline`（`yu7_skyline` / `aurora_curtain` / `starstream`）
  - `remote_lyric_console_enabled` 默认 `false`
  - `remote_lyric_avoid_map` 默认 `false`
- 7 条 ADB 授权命令、保活服务/Job/Alarm 结构、设备加密区双写均未变；授权工具重新编译但二进制内仍含同样 7 条命令。
