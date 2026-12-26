---
id: guangmu-reuse-checklist
title: 光幕座舱拆解对阿维塔 06 项目的可复用清单（P0/P1/P2）
module: general
type: guide
tags: [光幕座舱, 阿维塔06, 复用, 实车验证, castActivityToClusterDisplayAsUser, 2032, 氛围灯, 红绿灯, ADB授权, 保活]
summary: 按优先级列出可直接验证的复用项：P0 投屏反射/2032 浮层/导航正则/氛围灯 Actuator/7 条授权；P1 保活组合/歌词频谱/媒体双通道/信号补键/探针；P2 主题体系与 HUD 构图。
source: 光幕座舱（先锋版）v1.0.0 完整拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_完整拆解_20261226.md]
---

## P0：先验证，收益最大

1. **远端屏投送反射**
   - 实车/调试验证 `com.huawei.hosauto.multidisplay.MultiDisplayManager.castActivityToClusterDisplayAsUser(Context, Intent, ActivityOptions, int)` 是否存在、需要什么权限、返回 Boolean/Integer 语义。
   - userId 依次试 当前用户、12、11、10、0；把 `ClusterActivity` 换成我们自己的空 Activity 先测上屏；对比现有 displayPolicy / move-stack 的耗时、焦点与恢复行为。
2. **2032 无障碍浮层**
   - `AccessibilityService.createWindowContext(display, 2032, null)` → `WindowManager.addView`；中控与远端两处分别验证层级、触摸穿透/可触、targetSdk 35 限制；失败回退 2038。
   - 观察 flags 高位 `0x01000000`、`format=-3`、`FIT_INSETS=0`、`cutoutMode=3` 是否必要。
3. **导航 logcat 全套正则**
   - 直接抄 `LOGCAT_REGEX_BODY` 与字段表（报告 §8.2）；重点核对红绿灯状态：本包 `1|2=红、3|6|8=黄、4|5=绿`，与弦光/我们现有映射可能不同；方向 `1直/2左/4右/8掉左/16掉右`。
   - 实车验证 `TrafficLightCountdown` 与 `TrafficLightVisualState` 的 25s 记忆、3s 距离过期、7s 退出防抖。
4. **氛围灯硬件写入**
   - `VehicleCabinManager.setVehicleActuator(Cabin_*_AtmosphereLamp_*, zone 0, cb, val)`：开关/模式(静态3 呼吸1 流水2)/亮度/色号 1..64/TLV RGB/律动/主题模式。
   - 验证刹车色号 13、转向灯按主题色带中间色 350ms 闪、充电呼吸按 SOC 变色、`MusicRhythm` 双 Lamp 写入与 `LightManager` 反射兜底。
5. **标准授权 7 条**
   - 直接用 `pm grant READ_LOGS`、`appops SYSTEM_ALERT_WINDOW / RUN_IN_BACKGROUND / RUN_ANY_IN_BACKGROUND`、`deviceidle whitelist`、`am set-standby-bucket active`、`cmd notification allow_listener`。

## P1：值得借鉴

6. **保活组合**：8s 自检前台服务 + Alarm 重启 + 无障碍（事件唤醒/全屏避让/2032）+ 15min 持久 Job + BootReceiver 11 动作 + 远端 30s Alarm；双写 device-protected prefs。
7. **logcat 歌词与频谱**：`MultiMedia`/`MetaDataCallback` 行内 JSON（`lyric`+`timestamp`）；`audiocontrol.spectrum.data` 12 段 dB 与 `asd_out_fwk` 左右声道；阈值/EMA/TTL 参数可直接复用。
8. **媒体双通道**：`MultiDisplayDataManager(flag=272)` + `MusicCardManager` + MediaSession 原生 extras；`LrcSyncEngine` 的 8s/15s 防串歌与动态语速估算。
9. **车辆信号补键**：`ChargingPowerConsumption/RemainTime`、`EnergyFlowInf`、`Cabin_Door_Row1/2_*`、`Cabin_Door_Rear_Position/Switch`、`ActiveSeatBelt_DoorWarning`、`Yaw/Pitch/Roll`、`Tire_BlowOutDriveSts`、`IBCU_BrakeBackupStatus`、`SpdPlayerMode_*`、`ACGunStatus/DCGunStatus`。
10. **42 项探针**：按“分类/名称/接口+信号”三列设计自检页，失败给具体原因（如 `getMediaInfo()=null (三方App无权限)`、`ClusterManager=null`）。

## P2：视觉与产品

11. **主题表驱动**：14 主题的 title/tagline/label/色带/分类数据化；6 套专属 Renderer；`ThemeOpening` 7.2/9.6/11.2s 驻车清场规则。
12. **HUD 构图规范**：横 1920×144、竖 384×888；ADAS 安全区 760/4032 + 内容 pad 160。
13. **中控浮条交互**：贴顶/拖动持久化/左右 1/5 竖栏/贴边折叠/快捷栏 4s 自动隐藏/自动降透明 35%/全屏避让。
14. **歌名切主题 + 待机语录 + 自定义避让列表** 都是低成本高感知功能。

## 不建议直接照搬

- `ClusterActivity` 借用 `com.huawei.cariclauncher.dashboard` 包名（原厂升级风险）。
- 依赖 `HW_SIGNATURE_OR_SYSTEM` / `hmi.permission.KEEP_ALIVE` 假定权限放行。
- 硬编码 logcat tag 且无配置回退。
