---
id: remotevideoplayer-reuse-checklist
title: remotevideoplayer 对阿维塔06项目的复用清单（P0/P1/P2）
module: general
type: checklist
tags: [remotevideoplayer, 复用清单, 阿维塔06, 远端屏, SignalMap, displayPolicy, HDB, 权限协议]
summary: 按优先级列出 remotevideoplayer 可复用项：P0 displayPolicy 恢复验证、远端屏 WindowManager、车辆 Manager 补键、HDB 自更新、权限协议；P1 壁纸引擎绑定、多音区、logcat 键；P2 动态载荷与云授权。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## P0（先实车验证）

- [ ] **`displayPolicy` 恢复逻辑**：本应用只发 `displayPolicy disable`、未见 enable。实车确认 `MultiDisplayManager` 单例/`get()`/transact `1598311760` 是否可用；确认 disable 后能否加窗；确认恢复方式（同事务 `enable`？重启？）。如自用，必须加 try/finally + 超时看门狗，不能只关不开。
- [ ] **远端屏 WindowManager**：`createDisplayContext(display)` + `createWindowContext(type, null)`（API 30+）+ 正确 `LayoutParams`；窗口 flags 参考 `40`（not focusable + not touch modal，可触摸）与 `56`（再加 not touchable，纯展示）。远端屏热插拔/切换后重取 WM 并重挂窗口。
- [ ] **车辆 Manager 清单补 SignalMap**：`VehicleInfoReader` 的 12 个 Manager / 约 90 getter；优先续航（CLTC/WLTC/总续航）、充电（状态/电压/电流/功率/剩余时间/口盖）、胎压三件套、中控锁、EPB、制动踏板、方向盘转角、轮速、灯光、空调、香氛。
- [ ] **信号诊断探针**：照 `signal(manager, method)` / `signalError()` 做界面探针，区分“Manager 不可用 / 没有接口 / 权限被拒 / 信号此刻无效 / 其他失败”。
- [ ] **HDB 自更新**：`libadb.so` + `directinstallhdb5.dex` + `HDB_KEY` + `app_process ... DirectInstallHdb5 <apk> <userId> com.huawei.appinstaller.car <key>`；密钥不要进公开仓，避免长期开 5555。
- [ ] **权限激活协议**：`192.168.69.6:13400` 全序列（激活 → cmd80 → cmd103 安全 → cmd103 token → cmd98 VIN → cmd113 启用）；先在实车确认 IP/端口/命令字，再决定是否用 `cmd113`。

## P1（值得复用）

- [ ] **壁纸引擎绑定**：`settings --user <uid> put secure com.huawei.dte.openecology.theme.wallpaperengine '{"className":"...","packageName":"..."}'` + `service call wallpaper 2 i32 1 s16 <pkg> s16 <cls> s16 com.android.shell i32 <uid>` + `dumpsys wallpaper` 校验。
- [ ] **多音区音频**：`MultiZoneManager.getOutCarAudioZoneId()` / `getTargetAudioZoneByDisplayId()` / `getAudioZoneIdByPkg()` + `MultiZonePolicyManager.audioZoneSwitch(from,to,pkg,uid)`。
- [ ] **车外喊话音频链**：16k 单声道 PCM、底部麦克风、HowlSuppressor、NoiseGate。
- [ ] **高灯状态**：`HighBeamWatcher` 的 API 订阅 + logcat 正则 `IsHighBeamOn` / `IS_HIGH_BEAM_ON`。
- [ ] **logcat 信号键**：档位、充电枪/口盖、哨兵、中控锁、交流电流、转向灯（见 `remotevideoplayer-vehicle-signals-scenes`）。
- [ ] **远端视频构图**：`BOTTOM_BIG_SCALE = 1.13`、16 秒平移、`WIDTH_FULL / TO_MAP_LEFT / TO_MAP_RIGHT` 三档。
- [ ] **保活组合**：BootReceiver + 持久化 JobScheduler + WakeWatchdog；不建议照搬导出 Provider 和 10 秒轮询。
- [ ] **透明暖机 Activity**：等远端屏 `onResume` 后再加窗，降低首帧失败。

## P2（按需/谨慎）

- [ ] **动态载荷架构**：AES-GCM `core.enc` + `InMemoryDexClassLoader` + `apiVersion` 校验；我们如用需加强密钥管理、载荷签名、防降级、权限隔离。
- [ ] **云授权模型**：VIN + 设备指纹 + 原生签名 + 云端硬拒绝码；注意隐私合规与离线降级。
- [ ] **内容卡片形态**：股票 K 线、CCTV 新闻、高德美食、星座、宠物、歌词、MV、TV、摄像头小窗；自己实现，避免复制未授权素材。

## 不要照搬

- ❌ 只发 `displayPolicy disable` 不做恢复；
- ❌ 导出且无权限保护的 `KeepAliveProvider`（`dumpLog` / `getLicense` / `startProc`）；
- ❌ 明文 HDB 密钥、静态高德 key、HTTP 明文端点；
- ❌ 应用内直接执行云端下载的 DEX 且无额外隔离；
- ❌ 内置中文语音包/宠物/壁纸素材（版权不明）。

## 验证顺序建议

1. `displayPolicy` 现状探测 → 2. 远端屏 context/WM 加一个纯色浮窗 → 3. 车辆 Manager 探针页面 → 4. 权限协议/VIN 只读验证 → 5. 壁纸引擎绑定 → 6. 多音区 → 7. 其他。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- 远端屏：`remotevideoplayer-remote-screen-projection`
- 车辆信号：`remotevideoplayer-vehicle-signals-scenes`