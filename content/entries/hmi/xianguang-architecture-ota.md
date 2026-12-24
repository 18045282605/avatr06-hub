---
id: xianguang-architecture-ota
title: 弦光进程架构、跨进程通信与动态功能包 OTA
module: hmi
type: reference
tags: [弦光, Xianguang, 架构, 动态DEX, InMemoryDexClassLoader, OTA, 功能包]
summary: 弦光用主进程、:star_ring、:feature_update 三进程；功能更新走 RSA 验签清单 + SHA-256 DEX + InMemoryDexClassLoader + 文件锁原子切换，失败自动回退。
source: 弦光 1.77.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 3. 进程与组件架构

### 3.1 进程

| 进程 | 内容 | 目的 |
|---|---|---|
| 主进程 | `PreviewActivity`、`VideoWallpaperService`、`MusicAccessService`、`ExternalSoundOverlayService`、`ExternalTalkService`、`LockSoundService`、`MusicSettingsProvider`、各种 receiver | 设置 UI、壁纸引擎、音频、浮层、通知监听、车机信号 |
| `:star_ring` | `StarRingActivity` | 单独承载星环屏的 Activity、视频/GL/歌词渲染，隔离重负载与崩溃 |
| `:feature_update` | `FeatureUpdateActivity` | 先杀掉旧进程再加载新功能包，避免热替换时旧类残留 |

`Application` 是 `local.codex.videowallpaper.update.FeatureApplication`，`appComponentFactory` 是 `FeatureComponentFactory`。`instantiateClassLoader()` 会先查 `FeatureStore`：有可加载的已安装功能包就返回 `InMemoryDexClassLoader` + `HostParent` 的 ClassLoader，使后续 Application 和所有业务组件都从功能 DEX 实例化；否则回退宿主内置类。`FeatureApplication.attachBaseContext()` 若发现当前跑的是功能包（`loadedVersion != 0`），会给线程装 `UncaughtExceptionHandler`：业务进程未捕获崩溃时调用 `FeatureStore.reportCrash()` 标记回滚并杀掉 App 进程，下次启动自动落回上一版。

### 3.2 主要运行组件

| 组件 | 类型 | 作用 |
|---|---|---|
| `PreviewActivity` | 启动 Activity | 壁纸/星环裁剪/音效/歌词/车外喊话/锁车/能耗/权限/更新设置总入口 |
| `StarRingActivity` | `:star_ring` Activity | 星环屏画面：壁纸视频、TERRAIN/SONIC、RAIN 舞台、歌词、红绿灯徽标、档位、全屏浮层切换 |
| `VideoWallpaperService` | 系统 WallpaperService | 中控动态壁纸引擎；可切 `WALLPAPER/TERRAIN/RAIN`，支持左右滑切壁纸、点按触发陨石 |
| `MusicAccessService` | NotificationListenerService | 监听媒体通知与 MediaSession，补充 QQ 音乐车机版缺失的元数据 |
| `MusicSettingsProvider` | 私有 ContentProvider | `MusicSettingsProvider` 的 `call()` 跨进程同步歌曲、歌词、频谱和设置；`local.codex.videowallpaper.music-settings` 不导出 |
| `ExternalSoundOverlayService` | 前台服务 | 主屏左侧边缘 56×140 悬浮把手 + 560 宽快捷面板；托管星环读数浮窗、星环充电动画、车外音效 |
| `ExternalTalkService` | 前台服务（microphone） | 车外喊话 / 无麦 K 歌，低延迟采集与指定总线播放 |
| `LockSoundService` | 前台服务（specialUse） | 以 400ms 轮询 + 12000 行日志回读监控车辆电源由 non-zero → 0，触发锁车音效 |
| `AgentAuthorizationProvider` | 导出 Provider（DUMP 保护） | 只允许 UID 2000（adb shell）且持 DUMP 调用，授权 PC 端壁纸代理端口与 32 字节 key |
| `QuickPanelStartupReceiver` / `UnlockReceiver` | 广播接收器 | 开机、覆盖安装、亮屏、解锁后恢复壁纸/星环/锁车/悬浮窗 |
| `FeatureUpdateActivity` | `:feature_update` Activity | 功能包安装/回滚的进程重启壳 |

### 3.3 跨进程通信

- 主进程 ↔ `:star_ring`：双向 `Messenger`。
  - 控制端 → 星环（`CLOSE_PROJECTION=1`、`SET_FULL_WALLPAPER=2`、`SET_MUSIC_FRAME=3`、`SET_TERRAIN_FRAMING=4`、`SET_RESERVE_MINI_MAP=5`、`SET_CONTENT=6`、`SET_SONIC_SETTINGS=7`、`RESUME_PLAYBACK=8`）。
  - 星环 → 控制端（`PROJECTION_STARTED=1`、`PROJECTION_CLOSED=2`、`PROJECTION_HIDDEN=3`、`LYRIC_BEAT_DEMAND=4`、`PROJECTION_REJECTED=5`）。
  - 每次连接带 `projection_revision`，旧 revision 的回报被丢弃；`binder.linkToDeath` 监听星环进程死亡。
- 主进程内部：`MusicSpectrum` / `MusicRepository` 单例 + `SharedPreferences` + `Listener` 集合；`VideoWallpaperService.setStageMode()` 静态通知当前壁纸模式。
- 跨进程设置：`MusicSettingsProvider.call()` 提供 `read`、`read-terrain`、`playback`、`rain` 四个方法，用 `ContentResolver.call(URI, method, arg, extras)` 取 Bundle；`read*` 带 `trackId` 和上次结果取星环偏好，`playback`/`rain` 带 `lyricsRevision` 与 `includeWordTiming` 增量取播放/歌词快照，`rain` 还会顺手写入 `RainStageSettings` 帧数据。

## 10. 在线更新：功能包 OTA 与整包更新

### 10.1 功能包（动态 DEX）

`FeaturePackage` / `FeatureStore` / `FeatureUpdates` / `FeatureComponentFactory`：

1. 从 `FeatureHostBuild.FEED` 下载清单（上限 16 KiB）；
2. 清单是 JSON envelope：

```json
{"manifest":"<base64 内的 JSON>","signature":"<base64 RSA-SHA256>"}
```

3. 用硬编码在 APK 里的公钥验证 `signature` 对 `manifest` 原始字节的 `SHA256withRSA`；
4. 校验清单：`schema=1`、`package`、`host` 与当前底座一致、`version` 1..999,999,999、`size` 112..8 MiB、`sha256` 64 位小写十六进制、`notes` 1..1200 字、`dex` 文件名必须等于 `xianguang-feature-<version>.dex`；
5. 依清单 `dex` 文件名下载 DEX，检查长度、magic `dex\n`、SHA-256；
6. 校验通过后编码成 `AtomicFile`（4 字节清单长度 + 清单 + DEX），写到设备保护目录 `features-<hostId>/<version>.package`，并在 `stage()` 阶段先用 `FeatureComponentFactory.load()` 校验 14 个组件类都能从新 DEX 加载；
7. `FeatureStore` 用 `state.lock` 串行化状态读写，`state.json` 原子写入 `active/previous/pending/highest/rolledBack`；进程运行期间持有 `live.lock` 共享锁；
8. `applyAfterStopping()` 先停掉所有业务进程，再尝试拿 `live.lock` 独占锁（最多等 5 秒），确认旧进程都退出后把 `pending` 提升为 `active`、旧 `active` 变成 `previous`，写回 `state.json`；
9. 重启 `:feature_update` 进程，新进程在 `FeatureComponentFactory.instantiateClassLoader()` 里用 `InMemoryDexClassLoader(dex, HostParent)` 加载；
10. `HostParent` 明确拒绝旧业务类（除 `update.*` 与 `R.*`），防止新旧代码混跑；14 个组件类必须都来自新 ClassLoader，否则整包拒绝加载，加载失败自动回退到 `previous`/内置版。

这个设计比一般“下载 APK 安装”轻，比无校验的热修复安全得多；关键点是公钥内置、清单签名、DEX 哈希、清单和 DEX 路径都白名单化、以及“在独立进程切换后用原子文件提交”。

### 10.2 整包更新

`AppUpdate`：

- `app_update.xml` 提供更新源；源码分享版为空，所以源码构建不检查整包更新；
- 下载 APK 到私有目录，校验同证书签名与版本号；
- 通过 `PackageInstaller` / `REQUEST_INSTALL_PACKAGES` + `AppUpdateInstallReceiver` 安装；
- 更新后 `QuickPanelStartupReceiver` 检测 `MY_PACKAGE_REPLACED`，恢复锁车监听、通知监听、悬浮窗、桌面和星环屏。

## 关联

- 总览：`xianguang-1-77-24-dissection`
- 版本与签名：`xianguang-version-auth-signing`
