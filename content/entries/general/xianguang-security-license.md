---
id: xianguang-security-license
title: 弦光安全、许可与实车风险
module: general
type: reference
tags: [弦光, Xianguang, 安全, 权限, 许可, GPL, 风险]
summary: 弦光叠加 DUMP+READ_LOGS+WRITE_SECURE_SETTINGS+悬浮窗+通知监听+麦克风，权限面接近半个系统应用；QrcDecoder 源自 GPL-3.0 LDDC，Sonic Topography 仅非商用学习。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 11. 安全、许可与实现风险

### 11.1 权限与攻击面

| 面 | 观察 |
|---|---|
| ADB 高权限 | `DUMP` 可关系统 displayPolicy、可授权壁纸代理，`READ_LOGS` 能拿到全车 VHAL/导航/歌词/音频会话，`WRITE_SECURE_SETTINGS` 可改壁纸引擎；三者同时授予第三方 App 风险很高 |
| 导出组件 | 只有 `VideoWallpaperService`（`BIND_WALLPAPER` 保护）、`MusicAccessService`（`BIND_NOTIFICATION_LISTENER_SERVICE` 保护）、`AgentAuthorizationProvider`（`DUMP` 且校验 UID=2000）有导出；其余组件均 `exported=false` |
| 壁纸代理 | 回环端口 + 32 字节随机 key；Provider 只允许 adb shell 授权；但仍依赖 PC 端 agent 监听端口与 key 不泄漏 |
| 更新 | 官方功能包公钥硬编码、SHA256withRSA 验签、DEX 哈希与大小限制、HTTPS、禁重定向到非 HTTPS；安全性较扎实。风险在于 Gitee 账号与发布密钥的保管 |
| 动态代码 | 使用 `InMemoryDexClassLoader` 加载可更新 DEX，应用商店通常限制，但车机侧可用；只看官方签名包时风险可控 |
| 隐私 | 歌词查询会把歌名/歌手发给 QQ/网易/汽水/（无 lrclib）；封面取色、习惯设置等本地存储；未发现上传车辆位置或麦克风内容到服务器的行为（车外喊话为本地音频路由） |
| 明文 | `usesCleartextTraffic=false`，所有收集到的 API 都是 HTTPS |

### 11.2 许可风险

源码资源中自带第三方声明：

- `QrcDecoder.java` 改编自 **LDDC**（GPL-3.0-only，`NOTICE-LDDC.txt` / `COPYING-Mineradio.txt`）；若直接把 QRC 解码代码搬进自己的分发项目，需要评估 GPL-3.0 传染性；
- `RhythmAnalyzer`/音域地形来自 **Sonic Topography**，声明为 **Non-Commercial Learning License**，禁止商业使用；
- `NOTICE-Mineradio.md` 列出了 Electron、Three.js、GSAP、music-tempo、NeteaseCloudMusicApi 等第三方项目；
- 内置锁车音效（`tuantuan`、`shinchan`、`netflix`、`mambo`、`yu7gt` 等）和语音包没有逐字版权说明，来自网络素材；若要复用建议替换为自录/授权素材；
- `RainStrokeFont` 注明使用 Arphic 授权字形数据，若要拆用需保留许可。

### 11.3 已知脆弱点 / 实车风险

1. **displayPolicy 的 900ms 窗口**：`LAUNCHER` 线程 sleep 900ms 后无条件 `enable`；如果线程被杀/进程崩溃，可能遗留 disable 状态。我们如果采用，必须加进程外兜底或超时自动恢复。
2. **强依赖固件命令名和输出**：`dumpsys hwIviManager displayPolicy`、`hwmultidispctrlsvc`、`com.huawei.maps.car.app`、`com.huawei.hosauto.vehiclecontrol.*`、`cdc_framework.z.jar` 都是华为车机特定；不同车型/版本可能全失效，代码只是降级为 MISS 或空，不会崩溃。
3. **红绿灯日志格式脆弱**：正则绑死 `HmsMapApp_*_NaviRequest.java:<line>: <tid>_`、`-v epoch` 十位秒+三位毫秒；地图 App 一改 TAG/格式就失效。
4. **地图日志 `list[0]` 取主灯**：多灯路口只显示第一个，其他方向可能被忽略；没有更复杂的优先级判断。
5. **能量字段拼写**：`FuleRemainingMileage`、`EVCLTCRang` 是 OEM 实际拼写，不能纠正；不同域控可能用 alias，代码用别名表兼容了一部分。
6. **充电枪状态依赖 `Settings.Global` 键**：`pre_ac_gun_status` / `pre_dc_gun_status` 是车机全局设置；如果其它模块改了取值区间（比如 AC 5 表示某状态），`ac>=1&&ac<5` 的判断要重新核对。
7. **音频 session 选择**：`dumpsys audio` 解析假设只取第一个 started 的 `USAGE_MEDIA`；多播放器同时发声（导航提示 + 音乐）时可能选错，4 秒后回退 `Visualizer(0)`。
8. **`StarRingRouteLights` 与 `Light.YELLOW`/`STRAIGHT` 都是 8**：两个不同语义碰巧同值，复制代码时容易误用。
9. **`StarRingActivity` 自动恢复**：旧任务若被系统不带 Binder extras 恢复会拒绝并结束；这是有意防脏状态，但调试时会被“闪退”误判。
10. **源码 12 与线上 18 漂移**：源码 12 里 `EnergyTrip` 348 行、线上 DEX 约 475 行；能耗页字段、`positionInMiniMap`、`drawOdometerIcon` 等是 12 之后才有的。不要拿源码 12 的行为去推断当前车机 18 的全部 UI。

## 关联

- 总览：`xianguang-1-77-24-dissection`
- 权限与授权细节：`xianguang-version-auth-signing`
