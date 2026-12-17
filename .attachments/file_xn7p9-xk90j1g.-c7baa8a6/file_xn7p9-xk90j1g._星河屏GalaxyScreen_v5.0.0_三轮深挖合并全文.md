# 星河屏 GalaxyScreen v5.0.0（vc 458）三轮深挖合并全文（供 AI 分析）

说明：下面按顺序原样拼接三轮报告。注意一处已知勘误：第二轮报告里写的 NativeLyricsHost oemMap "底部预留 0.56338×H" 是错的，正确是左侧排除区 +160px（284 高下），以第一轮和第三轮为准。

================================================================================
## 第一轮：全量逆向拆解报告
================================================================================

# 星河屏 GalaxyScreen v5.0.0（vc 458）全量逆向拆解报告 · 拆到底层版

> 拆解对象：`GalaxyScreen-1597.apk`（`com.example.galaxylyrics`，versionName 5.0.0 / versionCode 458）
> 拆解环境：云主机 Linux + jadx 1.5.7 + capstone/unicorn（原生库动态仿真）+ 全量解包
> 对照基线：v4.0.0（vc 401）同机全量拆解结果

---

## 0. 一句话结论

v5 不是小修：**授权/完整性体系整体下沉到 `libgalaxy_guard.so`（NativeVault，JNI_OnLoad 动态注册 + 字符串流密码 + 代码段 prologue 反 hook 探针）**，删除了 v4 的 Java 层 `RuntimeIntegrity`；业务面新增 **5 个内嵌 Web 资源库（字体/网络壁纸/电子宠物/锁车音效）**、**原生歌词叠层 `NativeLyricsHost`**、**转向/外部灯光直读**、**内存清理**、**STARTUP_PROBE 看门狗**、**壁纸日/夜定时**；对外接口从 5 个 JS 桥扩展到 **10 个**，Manifest 权限 39→42，新增 Activity 5 个。

| 维度 | v4.0.0 (vc401) | v5.0.0 (vc458) | 变化 |
|---|---|---|---|
| APK 大小 | 268,499,048 B | **204,310,593 B** | −64.2 MB（assets 1503→1354） |
| classes.dex | 2,041,460 B | **2,263,100 B** | +221,640 B |
| jadx 源码 | 1561 个 .java | **1655 个 .java / 215,959 行** | +94 文件；19 errors |
| 权限 | 39 | **42** | +3 |
| 自有 Activity | 3 | **8** | +5（全部 exported=false） |
| 自有 Service | 6 | **7** | 数量不变（清单见 §3） |
| JS 桥 | 5 | **10** | +5（GalaxyFont/Wallpaper/Pet/Sound + NativeLyricsDisplay） |
| SharedPreferences | 24 | **27** | +4（含 1 个看门狗 pref） |
| 日志 tag | 75 | **91** | +16 |
| libgalaxy_guard.so | 333,904 B（导出 Java_…nativeVerify） | **288,168 B（strip，仅 JNI_OnLoad）** | 完全重写 |
| libgalaxy_adb.so / karaoke.so | 5,142,600 / 459,736 | 同 md5 | 未变，adb 仍零引用 |
| libscenejni.so | 41,866,072 | 41,866,072 | 未变 |

---

## 1. 样本指纹与二进制对照

| 项 | 值 |
|---|---|
| 文件名 | `GalaxyScreen-1597.apk` |
| 大小 | 204,310,593 B |
| MD5 | `6acb9be4ce78cef4c02d9d17878cfbf1` |
| SHA-256 | `3a35883748b5544ffae47b13b8c0753bfa02449e3b46ea8289c572a8a4700387` |
| package | `com.example.galaxylyrics` |
| versionName / versionCode | 5.0.0 / 458 |
| compileSdk / minSdk / targetSdk | 35 / 28 / 30 |
| label | 星河屏 |
| allowBackup / fullBackupContent / extractNativeLibs | false / false / true |
| ZIP 条目 | 1744 文件；assets 1354 文件 209 MB；raw 解压 266 MB |

**lib（arm64-v8a）指纹：**

| 库 | 大小 | MD5 | 与 v4 对比 |
|---|---|---|---|
| libgalaxy_adb.so | 5,142,600 | `f87c4ccaf513125444c6124cfafdaca4` | 相同（Java 侧仍无任何 loadLibrary/引用） |
| libgalaxy_guard.so | 288,168 | `607c5fda24fd36c797494272565dcc14` | **重写**（v4 `3d9b7a93…` 333,904 B） |
| libgalaxy_karaoke.so | 459,736 | `7b78feaeb272d5d17f24f2a90df0d4a8` | 相同 |
| libscenejni.so | 41,866,072 | `5ff85205fd17f8a5c81101de51697557` | 同尺寸（Wallpaper Engine 场景库） |
| classes.dex | 2,263,100 | `f942e25db3eea2cdc7506ceb49354a36` | v4 `e378cf47…` 2,041,460 B |

**assets 结构（按目录文件数）**：games 499、materials 497、shaders 130、pets 62、packed 59、mineradio 33、sounds 21、fonts 20、licenses 10、models 8、scripts 4、scenario 3、video_wallpapers 2、dexopt 2、transfer 1、scene_wallpapers 1、resource_manager 1。
`assets/mineradio/` 含 lyrics 多套模板（desktop-lyrics.html、kinetic/lumiere/spatial/star-ring/typographic-lyrics.js 等）、`memory-diagnostic.js`（被 `ActivationProvider.performanceSnapshot` 读取）、`core.vault`、`charging-*.js`；`assets/transfer/upload.html` 为局域网备份/导入页。

---

## 2. v5 相对 v4 的变化总表

### 2.1 安全/授权（大改）
1. **删除** `com.example.galaxylyrics.license.RuntimeIntegrity`（v4 在 Java 层做 `/proc/self/maps` frida/xposed 扫描、TracerPid 检测、签名校验）。
2. **新增** `com.example.galaxylyrics.license.NativeVault`（66 行）：4 个 native 方法 `a/b/c/d` + 纯 Java `f(long)` 自校验。授权判定（签名摘要、包名、debug 状态、android_id + token JSON、SN 绑定）全部移入 `libgalaxy_guard.so`。
3. v4 的 `libgalaxy_guard.so` 导出 `Java_com_example_galaxylyrics_license_RuntimeIntegrity_nativeVerify`；v5 **全符号剥离**，仅导出 `JNI_OnLoad`，4 个 JNI 方法运行期 `RegisterNatives` 动态绑定，`.rodata` 字符串流加密，无任何明文关键字。
4. 完整性校验结果在 Java 侧做 2 级缓存：`C0338k5.p`（`C0455nn`，带时间戳）与 `Ir.g`（`C0366l0`，失败态 1 s 重试、成功态长缓存）；`activate` 时双缓存清零。

### 2.2 新权限（39→42）
- `ohos.permission.vehicle.EXTERIOR_LIGHTS_INFO`（外部灯光直读）
- `ohos.permission.vehicle.STEERING_WHEEL_INFO`（方向盘转角直读）
- `android.permission.KILL_BACKGROUND_PROCESSES`（内存清理）
- 另新增自定义权限声明 `com.example.galaxylyrics.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`（androidx 动态接收器用，同时 `<uses-permission>` 自用，不计入 42 外的增量）

### 2.3 新组件（全部 exported=false）
| 类型 | 名称 | 行数 | 职责 |
|---|---|---|---|
| Activity | `ui.FontWebLibraryActivity` | 413 | 内嵌 `https://www.miao3.cn/` 字体站，桥 `GalaxyFont` |
| Activity | `ui.NetworkWallpaperActivity` | 829 | 内嵌 `https://haowallpaper.com/` 壁纸站，桥 `GalaxyWallpaper`（分块 base64 写入） |
| Activity | `ui.PetWebLibraryActivity` | 352 | 内嵌 `https://petdex.dev/zh` 宠物站，桥 `GalaxyPet`（JS 注入“下载并添加”按钮） |
| Activity | `ui.SoundWebLibraryActivity` | ~350 | 内嵌 `https://suocheyinxiao.cn/` 锁车音效站，桥 `GalaxySound` |
| Activity | `ui.WallpaperHealTriggerActivity` | 27 | 透明触发页：onCreate 120 ms 后发消息（壁纸自愈触发） |

### 2.4 新 JS 桥（5→10）
| JS 名 | 实现类 | 方法 | 注册点 |
|---|---|---|---|
| `GalaxyFont` | `x.H8` | `downloadById(fontId,name)` / `downloadUrl(url,name)` / `toast(msg)` | FontWebLibraryActivity:231 |
| `GalaxyWallpaper` | `x.Ji` | `begin(name,mime,size):int` / `write(id,base64):boolean` / `finish(id)` / `toast(msg)` | NetworkWallpaperActivity:690 |
| `GalaxyPet` | `x.C0716vl` (`vl`) | `download(url,name)` / `toast(msg)` | PetWebLibraryActivity:227 |
| `GalaxySound` | `x.Uo` | `download(fileId,fileName)` / `toast(msg)` | SoundWebLibraryActivity:234 |
| `NativeLyricsDisplay` | `dev.skyline.parklyrics.NativeLyricsHost` | `update(String json)` | NativeLyricsHost:130 |
| （原有 5 个未变）`GalaxyTaikoOriginalBridge`/`GalaxyTaikoOriginalRemoteBridge`/`GalaxyTaikoBridge`/`GalaxyCardLayout`/`GalaxyGameBridge` | `Bq`/`Nq`/`Mq`/`D3`/`Rg` | 同 v4 | `Dq`/`Oq`/`Ph`/`Sg` |

### 2.5 新业务/新模块
- **原生歌词叠层** `dev.skyline.parklyrics.NativeLyricsHost`（725 行）：挂 `webView.getOverlay()` 的 Canvas 自绘歌词层，`NativeLyricsDisplay.update(json)` 驱动；与 Web 歌词卡二选一/兜底，由 `Ph`、`G0` 调 `setLyricsAvailable()` 控制；附 `onArtwork(webView,token,byte[])` 解码封面（≤4 MB、边长≤4096、采样到 ≤512 px）。
- **车辆直读**：`x.C0394ls`（838 行）反射 `com.huawei.hosauto.vehiclecontrol.LightManager`（左/右转向灯，get/subscribe `LeftTurnSignalSwitch`/`LeftTurnLampSwitchStatus` 等）与 `SteeringWheelManager`（`getRotationAngle`/`subscribeRotationAngle`），订阅成功走回调、失败退回 100 ms 轮询，再失败退回 logcat 解析；`x.C0361ks` 为 `GalaxySteeringCallback`（含 float/double/int 变更与错误回调）与 `GalaxyTransmissionGearCallback` 动态代理。
- **内存清理** `x.AbstractC0098ct`（238 行）：`ActivityManager.killBackgroundProcesses` + 白名单（`a` 22 条：android/systemui/bluetooth/phone/settings/networkstack/ime/webview/huawei./avatr./ohos./com.yinwang./hihonor./autonavi./baidu.baidumap/com.baidu.navi/com.tencent.wecar…）、音乐应用黑名单（`b`：qqmusic/cloudmusic/kugou/kuwo/spotify/ximalaya/music）、缓存目录白名单（`c`：font_web/pet_web/sound_web/network_wallpaper/lan_upload/http_cache/image_manager_disk_cache）；日志 tag `GalaxyMemoryClean`。
- **启动看门狗/保活** `x.AbstractC0588rp`（159 行）：激活后 `JobScheduler` 周期任务 **jobId 3147086**（`StartupJobService`，`setPersisted(true)`，最小周期）＋ `AlarmManager.setAndAllowWhileIdle(2, now+5000, PendingIntent.getForegroundService(…, 3148, intent action=com.example.galaxylyrics.STARTUP_PROBE → PlaybackMonitorService))`，pref `galaxy_startup_probe` key `trigger_at_elapsed`；另 `LOCK_SOUND_RETRY` 闹钟 requestCode 3149（`e(ctx, delay)`）；`f(reason,ctx)` 带 900 ms 合并去重启动 `PlaybackMonitorService`。
- **壁纸日/夜定时** `x.Sv`（514 行，tag `WallpaperSchedule`）：pref `galaxy_wallpaper_schedule`，键 `day`/`night`（JSON：`main`/`remote`/`theme`），另有 `main_fallback`/`remote_fallback`；锁屏/未解锁时延迟应用。
- **壁纸主题/原厂壁纸 prefs**：`galaxy_wallpaper_themes`（`C0338k5`）、`galaxy_oem_wallpaper`（`Lj`）、`galaxy_lyrics_settings`（`C0807yd`/`AbstractC0407m8` 字体等）、`galaxy_wallpaper_themes`。
- **硬件 H.264 转码** `Ir.a0(File,File,Pt,List,int,boolean,float,float)`：遍历 `MediaCodecList` 选硬件 H.264 编码器，输出 `.transcoding` 临时文件（tag `GalaxyVideoTranscoder`、`GalaxyTranscodeTex`）。
- **屏幕方向/直控回调/壁纸 GL/看门狗** 新 tag：`GalaxyLeftTurnCallback`、`GalaxyRightTurnCallback`、`GalaxySteeringCallback`、`GalaxyDirectControls`、`GalaxyMemoryClean`、`GalaxyOverlayMemClean`、`GalaxyNetWallpaperCommit`、`GalaxyWallpaperWatchdog`、`GalaxyLockSoundConfig`、`GalaxyWallpaperGL`、`GalaxyWallpaperGl60`、`GalaxyWallpaperWeb`、`GalaxyFont`、`GalaxyFontWeb`、`GalaxyPet`、`GalaxyPetWeb`、`GalaxySound`、`GalaxySoundWeb`。

### 2.6 新外网源
- 字体：`https://www.miao3.cn/`（Referer）；API `https://www.miao3.cn/home/index/download?id=<id>`（Referer `https://www.miao3.cn/detail?id=<id>`），返回 JSON `{code, zip_url, message}`，要求 `code==1` 且 `zip_url` 非空。
- 网络壁纸：`https://haowallpaper.com/`（WebView 载入，由站内 JS 调 `GalaxyWallpaper.*` 分块传输）。
- 电子宠物：`https://petdex.dev/zh`（Referer），JS 从页面 HTML 中抓 `https://assets.petdex.dev/…zip`，`/pets/` 路径才显示按钮。
- 锁车音效：`https://suocheyinxiao.cn/`（Referer；GET 预热 → POST `action=generate_token&file_id=<id>` 取 `encrypted_token` → `https://suocheyinxiao.cn/?action=download&id=…&name=…&token=…`）。
- 歌词源与 v4 同：QQ `c.y.qq.com`/`y.qq.com`、酷狗 `songsearch.kugou.com`/`lyrics.kugou.com`/`www.kugou.com`、酷我 `search.kuwo.cn/r.s` + `m.kuwo.cn/newh5/singles/songinfoandlrc`、网易 `music.163.com`、汽水 `api.qishui.com`/`www.qishui.com`/`music.douyin.com`、`lrclib.net`；K 歌站 `taiko.asia`（`/api/config`、`/api/songs`、`/cn`）与本地 `taiko.local`、`galaxy.local`（`/wallpaper/current|preview?id=`、`/pet/current?id=`）。

### 2.7 删除/收缩
- `RuntimeIntegrity` 类删除（Java 反篡改代码全部消失）。
- 未发现 Java 层 `Runtime.exec` 新命令；`exec_cmds` 只剩 2 个 `ProcessBuilder` 来源（`N0` 通用执行器、`RunnableC0403m4`），实际命令仍为：
  - `logcat -b main,system -v threadtime -T 500 [--regex <pat>]`（`C0751wn.N`）
  - `dumpsys hwIviManager displayPolicy enable|disable`（`C0535q4.h` / `RunnableC0436n4` / `RunnableC0469o4`）
- `libgalaxy_adb.so` 仍未加载（全源码 grep 无 `galaxy_adb` 引用）。

---

## 3. Manifest 全表

### 3.1 权限（42 条，按声明顺序）
`INTERNET`、`GET_TASKS`、`REORDER_TASKS`、`EXPAND_STATUS_BAR`、`QUERY_ALL_PACKAGES`、
`ohos.permission.vehicle.ATMOSPHERELAMP_INFO`、`ohos.permission.vehicle.CONTROL_ATMOSPHERELAMP`、
**`ohos.permission.vehicle.EXTERIOR_LIGHTS_INFO`（新）**、**`ohos.permission.vehicle.STEERING_WHEEL_INFO`（新）**、
`ohos.permission.vehicle.BATTERY_INFO`、`ohos.permission.vehicle.VEHICLE_POWER`、`ohos.permission.vehicle.CAR_MOVING_INFO`、`ohos.permission.vehicle.SPEED_INFO`、`ohos.permission.vehicle.READ_VEHICLE_SPEED_INFO`、`ohos.permission.vehicle.READ_VEHICLE_TRANSMISSION_INFO`、
`FOREGROUND_SERVICE`、`FOREGROUND_SERVICE_MEDIA_PLAYBACK`、`FOREGROUND_SERVICE_MICROPHONE`、`FOREGROUND_SERVICE_SPECIAL_USE`、`POST_NOTIFICATIONS`、`WAKE_LOCK`、**`KILL_BACKGROUND_PROCESSES`（新）**、
`RECEIVE_BOOT_COMPLETED`、`hmi.permission.KEEP_ALIVE`、`com.huawei.permission.provider.baseline`、`READ_LOGS`、`RUN_IN_BACKGROUND`、`RUN_ANY_IN_BACKGROUND`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`、`SYSTEM_ALERT_WINDOW`、`READ_EXTERNAL_STORAGE`（maxSdk 32）、`WRITE_EXTERNAL_STORAGE`（maxSdk 28）、`READ_MEDIA_IMAGES`、`READ_MEDIA_VIDEO`、`MANAGE_EXTERNAL_STORAGE`、`MODIFY_AUDIO_SETTINGS`、`MODIFY_AUDIO_ROUTING`、`RECORD_AUDIO`、`SET_WALLPAPER`、`WRITE_SECURE_SETTINGS`、`com.huawei.hmsauto.permission.audiocontrol.AUDIO_CONTROL`、
声明并自用 `com.example.galaxylyrics.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`。

### 3.2 组件
**Activity（8）**
| 名称 | exported | 备注 |
|---|---|---|
| `ui.MainActivity` | true | LAUNCHER，singleTask，landscape，9803 行 |
| `ui.GalaxyDisplayActivity` | true（`android.permission.DUMP`） | taskAffinity `.cluster`，singleTop，`Theme.Cluster`，1093 行（副屏 Presentation 宿主） |
| `ui.ScenarioPlaybackActivity` | false | 场景播放，540 行 |
| `ui.SoundWebLibraryActivity` / `NetworkWallpaperActivity` / `PetWebLibraryActivity` / `FontWebLibraryActivity` / `WallpaperHealTriggerActivity` | false | v5 新增 |

**Service（7 自有）**：`music.PlaybackMonitorService`（foregroundServiceType=specialUse，property `vehicle_music_log_monitor_and_remote_lyrics_display`）、`music.StartupJobService`（BIND_JOB_SERVICE）、`sound.ShoutOverlayService`（microphone）、`karaoke.KaraokeService`（microphone|mediaPlayback）、`wallpaper.VideoWallpaperService`（BIND_WALLPAPER，exported=true）、`wallpaper.WallpaperSwipeAccessibilityService`（BIND_ACCESSIBILITY_SERVICE，exported=true）、`music.SystemStartupBridgeService`（BIND_NOTIFICATION_LISTENER_SERVICE，exported=true；NotificationListenerService）。
**Receiver**：`music.StartupReceiver`（exported=true，16 个 action：BOOT_COMPLETED、LOCKED_BOOT_COMPLETED、PRE_BOOT_COMPLETED、USER_UNLOCKED/STARTED/FOREGROUND/INITIALIZE、MY_PACKAGE_REPLACED、USER_PRESENT、SCREEN_ON、ACTION_POWER_CONNECTED、QUICKBOOT_POWERON×2、huawei BOOT_COMPLETED×2、`com.example.galaxylyrics.WATCHDOG`，priority 1000）；另有 androidx `ProfileInstallReceiver`。
**Provider**：`license.ActivationProvider`（authority `com.example.galaxylyrics.activation`，exported=true，无权限，directBootAware=true）；`music.VehicleKeepAliveProvider`（authority `com.example.galaxylyrics.provider`，exported=true，无权限，directBootAware=true）；androidx `InitializationProvider`。
**queries（7）**：`com.avatr.ivi.pet`、`com.avatr.ivi.remotescreen`、`com.huawei.hwcarcontrolservice`、`com.huawei.hwcarcontrol`、`com.huawei.ivi.hmi.vehiclecontroller`、`com.huawei.ohos.photos`、`com.avatr.ivi.sceneworld`。

---

## 4. 对外接口

### 4.1 ActivationProvider（`content://com.example.galaxylyrics.activation`，exported，无调用权限）
`call(method, arg, extras)` 支持的 method：

| method | 参数/约束 | 返回 |
|---|---|---|
| `inspectStart` / `inspectStop` | 仅 `Binder.getCallingUid()==2000` 返回 `status=inspection_build_disabled`；否则 `unauthorized` | Bundle(status, expiresAtElapsedMs=0) |
| `performanceSnapshot` | 仅 uid 2000；**主线程调用报 `main_thread_not_supported`**；读取 `assets/mineradio/memory-diagnostic.js` 在主线程 WebView 执行，3 s 超时 | JSON 字符串：`schema=1,status(elapsed|complete|javascript_timeout|main_queue_timeout|interrupted),elapsedMs,rendererCount,completedRenderers,javaHeapUsedBytes,javaHeapMaxBytes,settings,renderers[]` |
| `deviceInfo` | 无 | 未授权：`activated=false,message`；已授权：`android_id, package` |
| `wallpaperStatus` | 无 | `enabled, selected_id, selected_name, built_in, playback_status`（读 `galaxy_video_wallpaper`） |
| **`setRemoteLaunchMode`（新）** | arg 字符串忽略大小写：`legacy`/`old`/`2.0`/`2.0.0`/`4.x` → `remote_legacy_launch=true`；`modern`/`new` → false；写 `galaxy_display_settings` | `{ok:true, mode:"legacy"|"modern"}`；否则 `{ok:false,message:"不支持的上屏模式"}` |
| `activate` | bundle `token` 或 arg base64（`Base64.decode(arg,11)`）；清 `Ir.g`/`C0338k5.p` 缓存 → `Ir.A(ctx,true)`（native 完整性）→ 校验 JSON → 写 device-protected pref `vehicle_activation/activation_token` → `Ir.Y(ctx)` 复核，失败即 remove | `{activated, message}` |
| 其它 | — | `{activated:false, message:"不支持的授权操作"}` |

`query/insert/update/delete/getType` 均为空实现；`onCreate` 返回 true。

### 4.2 JS 桥（10 个，详见 §2.4）
- 原有：`GalaxyTaikoOriginalBridge`(Bq: draw/error/performance/ready/state/userIntent)、`GalaxyTaikoOriginalRemoteBridge`(Nq: error/ready/reply)、`GalaxyTaikoBridge`(Mq: error/monotonicMs/paused/ready/state)、`GalaxyCardLayout`(D3: themeFailed/themeReady/visualReady)、`GalaxyGameBridge`(Rg: error/paused/ready/state)。
- 新增：`GalaxyFont`(H8)、`GalaxyWallpaper`(Ji)、`GalaxyPet`(C0716vl)、`GalaxySound`(Uo)、`NativeLyricsDisplay`(NativeLyricsHost)。

### 4.3 NativeLyricsDisplay.update(json) 协议（NativeLyricsHost）
输入 JSON 字段（全部 `opt*` 容错）：`visible, playing, safeLeft, physicalWidth, physicalHeight, oemMap, track, title, artist, artworkToken, cardVisible, previous, current, next, progress(0..1), duration, position, start, wordsSame, words[[t0,t1,?,?]…≤4096], speed(0..8), scale(0.46..1.0), shift(-0.34..0.34), effects, doubleLine, color, night, background`。
行为：`update()` → handler.post → `lambda$update$3` 更新字段→`layout()`（按 `safeLeft/physicalWidth/physicalHeight/oemMap` 算安全区：`oemMap` 时预留 `round(physicalHeight*0.56338)`，左侧排除；`excludedLeft>=physicalWidth` 时隐藏）→ 可见则 `run()` 每帧：200 ms 无状态即隐藏，WebView 不可见时 200 ms 重试，66 ms 重试布局，`web.postOnAnimation` 自驱动刷新 `C0675ud` 自定义 View（Canvas/Paint/Typeface，含封面 Bitmap 缓存）；透明层 `addView(getOverlay())` 不拦截触摸（clickable=false/focusable=false）。
- 附加静态方法：`attach(webView)` / `detach(webView)`；`onArtwork(webView, token, bytes)`：非主线程解码，≤4 MB，`inJustDecodeBounds` 校验 ≤4096，最大边 >512 时 2 倍 `inSampleSize`；token 匹配才写入缓存。
- `setLyricsAvailable(false)` 时全部暂停绘制并隐藏（歌名/歌词含空白或 133 码点时也隐藏）。
- 偏好：device-protected `galaxy_display_settings` 的 `native_lyrics_layout`（int，默认 1）；常量 `ADAPTIVE_LAYOUT_KEY="lyric_adaptive_layout"`。
- 宿主：`GalaxyDisplayActivity:595/700`、`PresentationC0343ka:398/584`、`Ph:378/663/712`、`G0:82`。

### 4.4 Intent / Action / 闹钟 / Job（新）
| 项 | 值 |
|---|---|
| `com.example.galaxylyrics.STARTUP_PROBE`（新） | AlarmManager.setAndAllowWhileIdle(2, now+5000, PendingIntent.getForegroundService(ctx, 3148, Intent → PlaybackMonitorService))；pref `galaxy_startup_probe/trigger_at_elapsed` |
| `com.example.galaxylyrics.LOCK_SOUND_RETRY` | requestCode 3149，PendingIntent → PlaybackMonitorService；`AbstractC0588rp.e(ctx, delayMs)` |
| Job `3147086` | `StartupJobService`，`setPersisted(true).setPeriodic(JobInfo.getMinPeriodMillis())` |
| 原有 | 16 个 StartupReceiver action、`RELOAD_VIDEO_WALLPAPER`、`SHOW/HIDE/REFRESH_SHOUT_OVERLAY`、`karaoke.START/STOP`、`ohos.intent.action.choose`（`com.huawei.ohos.photos`，type=image/*，`support-multipick-items`、`remainingOfWallpapers=1`）、`sceneworld://com.avatr.ivi.sceneworld/squarecontrol?type=alwaysOnMode`（`ModePreActivity`）、`android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS`、`MANAGE_OVERLAY_PERMISSION`、`CLOSE_SYSTEM_DIALOGS` 等 |

### 4.5 反射系统接口（车辆/音频/系统，v5 当前有效）
- **车辆控制（HOS Auto）**：`com.huawei.hosauto.vehiclecontrol.LightManager`（转向灯 get/subscribe：`getLeftTurnSignalSwitch`/`getLeftTurnLampSwitchStatus`/`getRightTurnSignalSwitch`/`getRightTurnLampSwitchStatus`，subscribe/unsubscribe × 4）、`SteeringWheelManager`（`getRotationAngle`/`subscribeRotationAngle`/`unsubscribeRotationAngle`）、`DrivingModeManager`、`BatteryManager`、`SpeedManager`/`VehicleSpeedManager`（`hoscockpit.vehicleservice.control.*` 备选类名）、`TransmissionManager`/`VehicleTransmissionManager`、`VehicleExtensionManager`、`setcallback.SetCallback`；类加载器从 `com.avatr.ivi.remotescreen`、`com.huawei.hwcarcontrol`、`com.huawei.hwcarcontrolservice`、`com.huawei.ivi.hmi.vehiclecontroller`（及 `com.android.settings`、`com.huawei.hwdiagnosis`）里找。
- **原厂音频/音效**：`com.huawei.hmsauto.audiocontrol.AudioControlManagerAdvanced`、`advanced.KaraokeManager`、`advanced.ExternalSoundManager`、`basic.LockedMusicManager`、`basic.RdaLockedSoundManager`（`setLockSoundEnable`，`C0021ak`/`C0115dc`）、`basic.MicLoopManager`、`common.feature.LockedMusic`；`com.huawei.hosauto.audio.audiozone.MultiZoneManager`（`getTargetAudioZoneByDisplayId`、`getOutCarAudioZoneId`）、`audiopolicy.MultiZonePolicyManager`；`ohos.sysability.samgr.SysAbilityManager` + `ohos.rpc.MessageParcel/MessageOption` 直写 `IAudioControlService`（`com.huawei.hmsauto.audiocontrol.ipc.IAudioControlService`）。
- **副屏/原厂 UI**：`com.avatr.ivi.remotescreen.RemoteScreenActivity`（ActivityInfo/Resources 取尺寸、任务栈检测）、`com.huawei.android.launcher.cockpit.core.CockpitHomeLauncher`、`com.android.systemui.provider.baseline.ex`（与权限 `com.huawei.permission.provider.baseline` 一起做基线校验）、`Settings.Secure` 键 `com.huawei.dte.openecology.theme.wallpaperengine`（读写）。
- **命令通道**：logcat（main,system，`-T 500`，`--regex`）解析车控信号；`dumpsys hwIviManager displayPolicy enable|disable` 恢复/关闭原车显示策略。

### 4.6 本地局域网服务（2 个）
| 类 | 方式 | 说明 |
|---|---|---|
| `x.C0106d3` | `ServerSocket` bind `0.0.0.0:0`（随机端口） | 备份导出：页面 `星河屏 · 导出备份`（内嵌 HTML，引用 `assets/transfer/upload.html`），下载 `GalaxyScreen-backup.zip`（含壁纸/字体/音效/个性化设置），会话闲置 10 分钟关闭 |
| `x.Oa` | `ServerSocket` bind `0.0.0.0:0` | 局域网导入/上传服务：HTTP + WebSocket（校验 `Sec-WebSocket-Version: 13`、`Origin: http://<host>:<port>`、无 `Sec-WebSocket-Protocol`，101 升级），CSP `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' ws:` |

---

## 5. 授权与完整性的最底层拆解

### 5.1 调用链（Java 侧）
```
NativeVault.<clinit> → System.loadLibrary( e(60,{…}) )  // 解密得 "galaxy_guard" → c=true
C0338k5.h(ctx)
   ├─ !NativeVault.c → C0488on(256,false)
   ├─ j(pkg,ctx): PackageManager.getPackageInfo(pkg,134217728).signingInfo
   │     → apkContentsSigners[0].toByteArray() → SHA-256 → hex(小写)  (N2.h0(..., C0191fl(12)))
   ├─ nativeVault.a(pkg, signerSha256hex, (flags&2)!=0, Debug.isDebuggerConnected()||waitingForDebugger())
   │     int 返回码：0=通过；非 0 失败（外抛异常 → 1024）
Ir.A(ctx, force):
   缓存 C0338k5.p (C0455nn(结果, 时间戳), 带 TTL 判定 C0338k5.z) → 失败返回 "安装包完整性校验失败"
Ir.Y(ctx):
   A(ctx,false) → 缓存 Ir.g (C0366l0: 结果/时间) → 未授权态每 ≥1000 ms 重查 C0115dc.c()；授权态直接复用
C0115dc.c() case 0:
   NativeVault.c? 否 → e(23)= "安装包完整性校验失败"
   Settings.Secure.android_id → toLowerCase(ROOT)
   读 device-protected SharedPreferences("vehicle_activation").getString("activation_token")
   JSON.optString("sn_hash") → AbstractC0687up.u0(10, ...) 截取前 10 位展示
   nativeVault.b(androidIdLower, tokenJson) → 码表见 §5.3
Ir.q(ctx):
   Y(ctx).a && nativeVault.f(elapsedRealtime ^ 3549216002486605715L)
   失败清 Ir.g.b 后复验 Y(ctx).a && f(elapsedRealtime ^ 2817045651140218949L)
```
**自校验 `NativeVault.f(long j)`**：
`x=j^0x6A09E667F3BCC908`；`mix=(x^(x>>>30))*0xBF58476D1CE4E5B9`；`mix=(mix^(mix>>>27))*0x94D049BB133111EB`；期望 `c(j) == (mix^(mix>>>31)) + 0xBB67AE8584CAA73B`（均为 64 位有符号补码常量：`7640891576956012808L`、`-4658895280553007687L`、`-7723592293110705685L`、`-4942790177534073029L`）。`NativeVault.c==false` 时 `f()` 直接 false。
调用点：
- `x.Ph`（`l(List)` 每 64 帧）：`f(f0 ^ 2246800662264969608L)`，失败直接 `return`（丢该帧歌词刷新）。
- `x.gw.i()`（GL 渲染循环每 1800 帧，即 60 fps 约 30 s）：`G0 = !f(nanoTime ^ 5357995466833955L)`，失败后停止 `glClear/glViewport/绘帧/eglSwapBuffers`（冻结画面）。
- `x.Z9.k()`：`NativeVault.c && !Ir.q(ctx)` → 关闭副屏入口（“停车授权过期/实体副屏失效”路径）。
- `Dd` / `Be`（K 歌等入口）：“功能完整性校验失败，该入口已停用”。

### 5.2 Native 层（libgalaxy_guard.so v5）解剖
- ELF：AArch64 DYN；`.text 0x15f90..0x436f8`；`.rodata 0x9bf0..0xd136`；无导出业务符号，`dynsym` 仅 `JNI_OnLoad`（`0x36838`）。链接 libc++ 静态异常/解栈（libunwind、`__cxa_*`）、liblog、libm。
- **JNI_OnLoad @ `0x36838` 流程（unicorn 仿真复现）**：
  1. `(*JavaVM)->GetEnv(vm, &env, JNI_VERSION_1_6)`（JavaVM vtable +0x30）。
  2. 对 `0x2c(44)` 字节密文按 SplitMix64 密钥流（`0x9E3779B97F4A7C15`/`0xBF58476D1CE4E5B9`/`0x94D049BB133111EB`）解密，`FindClass("com/example/galaxylyrics/license/NativeVault")`。
  3. 依次解密方法名与签名（1 字节 ×4 方法名；41/39/4/6 字节签名），用 `GetMethodID` 取 `jmethodID`，最后 `(*env)->RegisterNatives(clazz, table, 4)`（JNIEnv vtable +0x6B8），`DeleteLocalRef`。
  4. **注册表（仿真实测）**：

| Java 声明 | JNI 签名 | 实现地址（文件偏移=VA） | 行为摘要（由反汇编+Java 调用确认） |
|---|---|---|---|
| `int a(String,String,boolean,boolean)` | `(Ljava/lang/String;Ljava/lang/String;ZZ)I` | `0x36f70` | 包名/签名 SHA-256/FLAG_DEBUGGABLE(Debug.isDebuggerConnected 等)/调试器连接 → 授权完整性判定（返回值 int，0 通过） |
| `int b(String,String)` | `(Ljava/lang/String;Ljava/lang/String;)I` | `0x3718c` | android_id + token JSON 校验（SN 绑定/激活状态/哈希）→ 0/-2/-3/-4/-5/其它 |
| `long c(long)` | `(J)J` | `0x38e00` | 自校验探针：先做 `.data` 完整性 + 代码段反 hook 检查；正常返回 `splitmix64(seed^0x6A09E667F3BCC908)+0xBB67AE8584CAA73B`；探针失败走降级分支返回 `splitmix64(seed^0xDEAD5EED12345678) ^ 0x55AA55AA55AA55AA`（与 Java `f()` 期望不符 → false） |
| `byte[] d(byte[])` | `([B)[B` | `0x39010` | 要求输入长度 ≥32（`GetArrayLength`）；先走同款 `.data` 完整性校验，再做带密钥字节变换（Java 侧未见调用点） |

- **反篡改/反调试实现细节**：
  - 字符串与常量不出现在明文（全量 `strings` 无 `frida/xposed/TracerPid/galaxy/example` 等）。
  - `c()` 在每次调用时读取 4 个 native 方法入口首条指令（`ldr w,[x8]`）：若命中 `ldr x16,#imm` 族（`0x58000050` 类，典型 PLT/跳板改写）或 `0xd4200000` 掩码族（`BRK/B` 类改写）即判被 hook，转降级路径；同时校验 `.data.rel.ro` 中两组 16 字节 `全局密钥 ^ 0x5B93E7C14A208D6F` 经 SplitMix 混合后的自洽值（`0x49000+0x820` 与 `0x49000+0x860` 处），不一致同样降级。
  - `a()/b()/c()/d()` 开头均 `0x16c54`（全局一致性检查/初始化，含 `pthread_once`/`__cxa_guard` 路径）。
  - v4→v5：v4 导出 `Java_com_example_galaxylyrics_license_RuntimeIntegrity_nativeVerify`（且带大量未剥离 C++ 符号）；v5 删除了该 JNI 入口，只保留单 `JNI_OnLoad` 自注册。
- **定位**：`a/b/c/d` 的行为判定（包名、签名摘要、debuggable、调试器、android_id、token）均在 native 黑盒中完成，Java 侧只负责取参数与码表文案。

### 5.3 授权返回码与文案（`C0115dc.c()`）
| native `b()` 返回码 | Java 侧提示文案（`NativeVault.e(n, 混淆字节数组)` 解密） | 结果 |
|---|---|---|
| `0` | `已授权`（109/115 字节组） | `C0148ec(已授权, sn10, true)` |
| `-2` | `此安装包未绑定车辆SN` | 失败 |
| `-3` | `尚未授权` | 失败 |
| `-4` | `授权SN码与您车辆不一致` | 失败 |
| `-5` | `授权文件校验失败` | 失败 |
| 其它（含 `-1` 异常、完整性失败 256/512/1024） | `安装包完整性校验失败` | 失败 |

解密函数 `NativeVault.e(i, b[])`：`k=(i&255); for idx: k=((k*73)+41+idx)&255; out[idx]=b[idx]^k; UTF-8`。已解出关键明文：`galaxy_guard`、`vehicle_activation`、`activation_token`、`安装包完整性校验失败`、`此安装包未绑定车辆SN`、`尚未授权`、`授权SN码与您车辆不一致`、`授权文件校验失败`、`授权文件格式错误`、`已授权`。`NativeVault.b` 为 20 字节常量（`{-71,-9,87,8,48,97,75,-2,47,93,-42,-66,-68,-111,-27,109,-115,-13,29,1}`），Java 侧未见直接引用。
`Ir.o` = `授权文件格式错误`（`ActivationProvider` 在 token 非 JSON 时返回）。

### 5.4 完整性结果缓存结构
- `C0338k5.p : C0455nn(C0488on 结果, 时间戳)`；`C0338k5.z(c0455nn, now)` 控制复用/重取；`Ir.A(ctx,true)` 强制刷新；`activate` 时 `C0338k5.p=null`。
- `Ir.g : C0366l0`（`a` 时间、`b` 结果）；`Y()` 对失败结果 1 s 内复用、超时重查；`activate`、`Ir.q` 失败、`Dd` 等路径会把 `g.b=null` 失效缓存。

---

## 6. 新增与保留业务模块（按功能域）

### 6.1 字体库（FontWebLibraryActivity）
- 入口 WebView `https://www.miao3.cn/`；注入 JS（`D` 常量）把站内“下载”按钮改为调 `GalaxyFont.downloadById(id,name)`（或页面直接 `downloadUrl(url,name)`）。
- `H8.downloadUrl(url,name)` → `E8` case 0 → `AbstractC0746wi.b(ctx,url,name)`；`downloadById(id,name)` → 校验 `^\d{1,12}$` → GET `https://www.miao3.cn/home/index/download?id=<id>`（Referer `…/detail?id=<id>`），解析 `code==1` 的 `zip_url` 再下载。
- 完成后 `FontWebLibraryActivity.y(name, callback)` → `C0807yd.a.f(ctx, zipPath, name)` 安装并应用（`C0741wd` 返回名），Toast `已添加并应用字体：<名>`；同时通过 `window.__galaxyFontResult(ok,msg)` 回传页面；单任务 `AtomicBoolean` 防重入（提示“上一个字体仍在下载解压中，请稍候”）。
- 新 prefs：`galaxy_lyrics_settings`（字体/歌词设置）；字体缓存目录 `font_web`（被内存清理白名单单独保护）；日志 `GalaxyFontWeb`/`GalaxyFont`；内置字体在 `assets/fonts`（20 个文件）+ `materials/fonts`。

### 6.2 网络壁纸（NetworkWallpaperActivity）
- WebView `https://haowallpaper.com/`；`GalaxyWallpaper` 协议：
  - `begin(name, mime, size)`：`size` 必须在 `(0, 256MB]`；清理 `cacheDir/wallpaper_web` 下超过 24 h 旧文件；建会话目录 `s_<ts>_<seq>`，返回会话 id（失败 -1）。
  - `write(id, base64)`：Base64(0) 解码后写入 `BufferedOutputStream`，累计 ≤ 256 MB 才写，返回 boolean。
  - `finish(id)`：flush/close 后在 `B`/`K` 线程池处理：`mv`（视频）/`lv`（静态图）双通道（`Ov.o`/`Ov.p` 解析）；若是双屏主题对（`Li.b`/`Li.c`）保留两文件配对，否则单壁纸导入。
  - 校验：文件非空、`ki.d == file.length()`（写入完整性）；`w()` 判断主/远端屏；视频需走“动态壁纸”；失败 Toast 并回执 `window.__galaxyWallpaperResult(ok,msg)`。
  - 成功：`Pu.a.j(ctx, path, true)` + `Pu.C(ctx, true)` 设为壁纸并重启 `VideoWallpaperService`；双屏主题走 `Ov` 配对（`Gr(mv,lv,bitmap)`）→ 预览裁剪对话框（`AbstractC0813yj.G(..., "视频"/"图片", …)`）→ 最终 `NetworkWallpaperActivity.y(x,y,…)` 按比例应用；视频类型还会写 `galaxy_video_wallpaper` 的播放状态。
- 日志 `GalaxyWallpaperWeb`；pref `galaxy_wallpaper_themes`（`C0338k5:526`）、`galaxy_oem_wallpaper`（`Lj`）。

### 6.3 电子宠物库（PetWebLibraryActivity）
- WebView `https://petdex.dev/zh`；页面加载注入 `D`（`window.__galaxyPetInit`）：仅在 `/pets/` 详情页显示浮动按钮“下载并添加”，从 DOM 中抓取 `https://assets.petdex.dev/…zip`（优取含 slug 的 URL）；点击调 `GalaxyPet.download(url, name)`（`C0716vl` → `v(url,name)`）。
- `Ir.k(...)`（或 `v`）下载 ZIP（上限与 ZIP 结构校验：必须含 `manifest.json`，“下载内容不是有效的宠物 ZIP”），保存 `pet_<ts>_<name>.zip`，解压/导入宠物库；Toast 提示“上一个宠物仍在下载，请稍候”。
- 缓存目录 `pet_web`（内存清理白名单）；内置宠物资源 `assets/pets`（62 个文件，含内置示例电子宠物）；日志 `GalaxyPetWeb`。

### 6.4 锁车音效库（SoundWebLibraryActivity）
- WebView `https://suocheyinxiao.cn/`；注入 JS（`D`）隐藏 `.btn-share`/`.float-btn`、双列布局、把站内 `downloadFile(fileId,fileName)` 按钮劫持为 `GalaxySound.download(fileId,fileName)`，回执 `window.__galaxySoundResult`。
- `Uo.download` → `J6` case → `AbstractC0779xi`：`cacheDir/sound_web` 清理 24 h 旧文件；先 GET 站点预热（取 Cookie），再 POST `action=generate_token&file_id=<id>` 拿 `encrypted_token`，拼 `https://suocheyinxiao.cn/?action=download&id=…&name=…&token=…` 下载；保存为 `web_<ts>.<ext>` 后交 `ShoutOverlayService`/喊话音效（`vehicle_shout_sounds`）或锁车音效选择器。
- 日志 `GalaxySoundWeb`；缓存目录 `sound_web`。

### 6.5 内存清理（`AbstractC0098ct`、`GalaxyMemoryClean`）
- 入口：主界面/悬浮清理（tag `GalaxyOverlayMemClean` 见 `F0:63`）。
- 逻辑：读 `ActivityManager.MemoryInfo`；遍历 `getRunningAppProcesses()`，`importance >= 400` 且包名不在白名单 `a` 的前台服务进程 → 候选；再枚举已安装应用排除白名单/黑名单 `b`（音乐类不杀）；最后 `activityManager.killBackgroundProcesses(pkg)`；同时清理 `c` 白名单缓存目录（font_web/pet_web/sound_web/network_wallpaper/lan_upload/http_cache/image_manager_disk_cache）与过期文件；输出 `clean done trimmed=… freedRam=… clearedCache=… avail=…/…`。
- 权限依赖：`KILL_BACKGROUND_PROCESSES`（v5 新增）。

### 6.6 车辆直读：转向灯 / 方向盘 / 档位
- `C0394ls`（`GalaxyDirectControls`）：
  - 候选类加载器 `F = {com.avatr.ivi.remotescreen, com.huawei.hwcarcontrol, com.huawei.hwcarcontrolservice, com.huawei.ivi.hmi.vehiclecontroller}`；
  - 转向灯：`LightManager`（方法名候选数组 `z/A` 取值对 `getLeftTurnSignalSwitch`/`getLeftTurnLampSwitchStatus`、`B/C` 订阅、`D/E` 取消订阅）；通过 `subscribe*` 传入 `Proxy`（`GalaxyLeftTurnCallback`/`GalaxyRightTurnCallback`，处理 `onBoolean/onInteger(Change|Error)Signal`）；不可订阅则 100 ms 轮询；再不行回落 logcat 解析（`RunnableC0403m4`，`direct turn-signal read unavailable; logcat fallback remains active`）。
  - 方向盘：`SteeringWheelManager.getRotationAngle`/`subscribeRotationAngle`（代理 `C0361ks` case 0：`onFloat/onDouble/onIntegerChangeSignal` → `Kt.a.b(value)`），失败 100 ms 轮询或 logcat 兜底（`direct steering API error; retrying in 2000ms`）。
- 档位：`C0428mt`（`GalaxyTransmissionGearCallback`，`com.huawei.hosauto.vehiclecontrol.TransmissionManager` 等候选；订阅失败 → `GalaxyMotionSound` logcat 兜底）。
- 权限依赖：`EXTERIOR_LIGHTS_INFO`、`STEERING_WHEEL_INFO`、`READ_VEHICLE_TRANSMISSION_INFO`。

### 6.7 启动看门狗 / 保活（`AbstractC0588rp` + `StartupReceiver`/`StartupJobService`/`PlaybackMonitorService`）
- `GalaxyLyricsApp.h()`（应用启动主路径）：`AbstractC0588rp.f("application", this)` 启动 `PlaybackMonitorService`（start_reason=application；900 ms 合并去重）→ `AbstractC0588rp.c(this)`：仅 `Ir.C(ctx)`（已授权）才：
  1. `JobScheduler.schedule(JobInfo.Builder(3147086, StartupJobService).setPersisted(true).setPeriodic(900000).build())`；结果≠1 复位；日志 `persistent startup job result=…`。
  2. 距上次 `trigger_at_elapsed` 不在 `(1..60000)` ms 时，设 `setAndAllowWhileIdle(2, now+5000, PendingIntent.getForegroundService(…, 3148, action=com.example.galaxylyrics.STARTUP_PROBE))` 并写 `galaxy_startup_probe.trigger_at_elapsed`。
- `PlaybackMonitorService` 收到 `STARTUP_PROBE` 后清 `trigger_at_elapsed`；`e(ctx,delay)` 设 `LOCK_SOUND_RETRY`（3149）用于锁车音效重试；`b(ctx)` 在 onDestroy/停用时取消 STARTUP_PROBE 闹钟并删 prefs。
- `StartupReceiver` 收到 16 个 action（含 `com.example.galaxylyrics.WATCHDOG`）→ `AbstractC0588rp.f(action, ctx)`。
- 新 pref：`galaxy_startup_probe`。日志 `GalaxyLyrics`。

### 6.8 壁纸日/夜定时与主题（`x.Sv`、`WallpaperSchedule`）
- pref `galaxy_wallpaper_schedule`；`q(ctx)` 读 `day`/`night` 各自 JSON（`main`/`remote`/`theme`）；未解锁（user locked）延迟；应用失败有限重试并记 `wallpaper schedule remains stale after bounded retry`；额外 `main_fallback`/`remote_fallback` 记录切换前壁纸以便回退。
- `WallpaperHealTriggerActivity`：透明 Activity，onCreate 后 120 ms 触发 `RunnableC0139e3(26, this)`（壁纸自愈恢复）；`VideoWallpaperService` 与 `WallpaperSwipeAccessibilityService` 仍为原厂动态壁纸 + 桌面滑动切换入口。

### 6.9 视频转码与壁纸渲染
- `Ir.a0(...)`：`s(list)` 列举 `MediaCodecList` 硬解 H.264 编码器（“当前车机没有可用的硬件 H.264 视频转码器”），输出 `<name>.transcoding` 再改名；`AbstractC0214gb`/`AbstractC0308j8`/`AbstractC0190fk` 走 MediaCodec `start()` → MediaMuxer 封装；日志 `GalaxyVideoTranscoder`、`GalaxyTranscodeTex`。
- GL 渲染（`x.gw`）：`GalaxyWallpaperGL`/`GalaxyWallpaperGl60`；`i()` 主循环 1800 帧跑一次 `NativeVault.f(nanoTime ^ 5357995466833955L)`（失败 `G0=true` 冻结渲染）；`Ph` 中 64 帧跑一次 `f(f0 ^ 2246800662264969608L)`。

### 6.10 锁车/解锁/哨兵/低速/倒车/喊话音效、氛围灯、K 歌（保留）
- 保留 `C0021ak`/`C0115dc case 1`（`GalaxyOriginalLockSound`）：反射 `RdaLockedSoundManager.setLockSoundEnable(0)` 关闭原厂锁车音，配合 `vehicle_lock_sound`/`pending`、`vehicle_unlock_sound`、`vehicle_sentry_sound`(pending)、`vehicle_low_speed_sound`、`vehicle_reverse_sound`、`vehicle_charging_sounds`、`vehicle_shout_sounds`、`vehicle_light_controller`、`ambient_color_cycle`（65 色定时换色、与原厂灯光设置同步）等 prefs。
- K 歌：`KaraokeService` + `NativeKaraokeEngine`（loadLibrary `galaxy_karaoke`），`karaoke_settings`、`usb_microphone_restriction`、`media_outside_audio`、`outside_live_talk`。
- 场景/车型：`galaxy_scenario_settings`、`galaxy_charging_animation_settings`、`galaxy_native_oem_weather_cache`、`galaxy_taiko_v1`。

### 6.11 备份/迁移（局域网）
- `C0106d3`：备份导出页（随机端口 + 会话 id），下载 `GalaxyScreen-backup.zip`；`Oa`：导入/上传（HTTP + WebSocket，校验 Origin/Version，CSP 严格）；日志 `GalaxyBackup`、`GalaxyLanUpload`；`W0` 中按 `app`/`device` 分类 prefs 决定哪些进备份（如 `galaxy_video_wallpaper`/`vehicle_light_controller` 在 app 组）。

---

## 7. SharedPreferences 全清单（27）

| pref | 归属/用途 |
|---|---|
| `vehicle_activation`（device-protected） | 激活 token（`activation_token`，native 校验） |
| `galaxy_display_settings`（device-protected） | 副屏/显示：`remote_legacy_launch`、`native_lyrics_layout`、字体等 |
| `galaxy_lyrics_settings`（新） | 歌词/字体设置（`C0807yd`/`AbstractC0407m8`） |
| `galaxy_wallpaper_themes`（新） | 壁纸主题库（`C0338k5`） |
| `galaxy_oem_wallpaper`（新） | 原厂壁纸同步（`Lj`） |
| `galaxy_wallpaper_schedule`（新） | 日/夜定时壁纸（`Sv`） |
| `galaxy_startup_probe`（新，看门狗） | `trigger_at_elapsed` |
| `galaxy_video_wallpaper` | 动态壁纸：`playback_status` 等（`ActivationProvider` 读） |
| `galaxy_scenario_settings` | 场景模式 |
| `galaxy_charging_animation_settings` | 充电动画 |
| `galaxy_native_oem_weather_cache` | 原厂天气缓存 |
| `galaxy_taiko_v1` | 太鼓玩法存档 |
| `vehicle_unlock_pending` / `vehicle_unlock_sound` | 解锁音效 |
| `vehicle_lock_sound` / `vehicle_lock_sound_pending` | 锁车音效（含 native_lock_chain_*） |
| `vehicle_sentry_sound` / `vehicle_sentry_sound_pending` | 哨兵音效 |
| `vehicle_low_speed_sound` / `vehicle_reverse_sound` | 低速/倒车音效 |
| `vehicle_charging_sounds` | 充电音效 |
| `vehicle_shout_sounds` | 喊话音效 |
| `vehicle_light_controller` | 灯光控制 |
| `vehicle_signal_state` | 车辆信号状态 |
| `ambient_color_cycle` | 氛围灯 65 色定时循环 |
| `usb_microphone_restriction` | USB 麦克风限制 |
| `media_outside_audio` / `outside_live_talk` | 车外音/车外对讲 |
| `karaoke_settings` | K 歌设置 |
| `vehicle_light_controller` 等（共 27，含上表） | — |

---

## 8. 日志 tag（91 个；v4 75 → v5 91）

新增 16 个：`GalaxyDirectControls`、`GalaxyLeftTurnCallback`、`GalaxyRightTurnCallback`、`GalaxySteeringCallback`、`GalaxyMemoryClean`、`GalaxyOverlayMemClean`、`GalaxyNetWallpaperCommit`、`GalaxyWallpaperWatchdog`、`GalaxyLockSoundConfig`、`GalaxyWallpaperGL`、`GalaxyWallpaperGl60`、`GalaxyWallpaperWeb`、`GalaxyFont`、`GalaxyFontWeb`、`GalaxyPet`、`GalaxyPetWeb`、`GalaxySound`、`GalaxySoundWeb`、`GalaxyTranscodeTex`、`GalaxyVideoTranscoder`（其中部分为族内新增子 tag，按 91 去重计）。
保留核心：`GalaxyLyrics`、`GalaxyBackup`、`GalaxyLanUpload`、`GalaxyResourceImport`、`GalaxyResourceManager`、`GalaxyOriginalLockSound`、`GalaxyLockSound`、`GalaxyUnlockSound`、`GalaxySentrySound`、`GalaxyKaraoke`、`GalaxyVideoWallpaper`、`GalaxyWallpaperPlayer`、`GalaxyWallpaperHandoff`、`GalaxyOemWallpaper`、`GalaxyThemeWallpaper`、`GalaxyThemeSync`、`GalaxyChargingAnimation`、`GalaxyChargingPreview`、`GalaxyNightMode`、`GalaxyScenario`、`GalaxyScenarioAudio`、`GalaxyMotionSound`、`GalaxyMediaOutside`、`GalaxyOutsideHms`、`GalaxyOutsideLiveTalk`、`GalaxyOutsideRoute`、`GalaxyShoutOverlay`、`GalaxyUsbMicrophone`、`GalaxyTaikoDraw/Perf`、`GalaxyBrawl`、`GalaxyMario`、`GalaxyImageWallpaper`、`WallpaperSchedule`、`NativeLyrics` 等。

---

## 9. 反编译质量与代码结构

- jadx 1.5.7：**1655 个 .java / 215,959 行**，结束报 `finished with errors, count: 19`（多为控制流/switch 还原失败，如 `ActivationProvider.call` 的 switch、`Dd`/`Be` 的个别方法回退 smali 片段；不影响接口枚举）。
- 包结构：`x/` 1592（全混淆工具类/业务类）、`com/example` 22（`R.java` 1090 行、`MainActivity` 9803 行、Activity/Service/Karaoke/license）、`androidx` 31、`io/wallpaperengine` 5、`dev/skyline/parklyrics` 1、`android` 3、`kotlin` 1。
- 混淆特点：a/b/c 单字母前缀 `x/Cxxxx` 类名为编译器生成（大量 `AbstractC…`/`Cxxxx` 静态工具类），类名与 v4 不一一对应；**跨版本判断请按字符串/行为定位**（如 `NativeVault`、`ActivationProvider` 为保留原名）。

---

## 10. 结论与可用性判断

1. **授权模型已变成“签名 + 包名 + android_id + SN 绑定 token”四要素 + native 自校验**：只改 APK/重签会触发 `C0338k5.h()` 失败（256/512/1024 → “安装包完整性校验失败”）；`DEBUGGABLE`/调试器状态由 `a()` 判别；`b()` 在 native 里比对 token。`RuntimeIntegrity` 的 Java 旁路已不存在。
2. **运行期反 hook 探针**：`c()`（64 帧 / 1800 帧两次调用）会检测 4 个 native 入口首指令与 `.data` 自洽值；失败时 `f()` 为 false → `Ph` 丢帧、`gw` 停渲染、`Z9` 关副屏入口。`d([B)` 与 `core.vault`、`.rodata` 流密码同属 native 保护面。
3. **新增外网依赖**：字体站 `miao3.cn`、壁纸站 `haowallpaper.com`、宠物站 `petdex.dev`、音效站 `suocheyinxiao.cn`（均走 HTTPS + WebView JS 桥回传），断网时只影响对应资源库。
4. **新增车控能力**：依赖 `ohos.permission.vehicle.EXTERIOR_LIGHTS_INFO` / `STEERING_WHEEL_INFO`，通过 `LightManager`/`SteeringWheelManager` 订阅或 100 ms 轮询直读，失败自动回退 logcat（因此 v5 上旧 logcat 通道仍是兜底）；`KILL_BACKGROUND_PROCESSES` 为内存清理提供系统弹窗式清理能力。
5. **保活升级**：`STARTUP_PROBE` 闹钟（5 s）+ 持久化 JobService（jobId 3147086）+ `STARTUP_PROBE/LOCK_SOUND_RETRY` 双 PendingIntent（3148/3149）+ `StartupReceiver` 16 action + `WATCHDOG`，仅已授权状态下启用。
6. **v4 结论仍成立的项**：`libgalaxy_adb.so` 未加载；`dumpsys hwIviManager displayPolicy enable/disable` 与 `logcat --regex` 仍是系统交互两条硬通道；副屏 `GalaxyDisplayActivity`（DUMP 权限，exported）+ `NativeLyricsHost` 叠层构成本版歌词显示的新底座。

---

## 11. 产物与入库记录

- 云主机工作区：`/home/user/Doubao/chats/38457956350243586/galaxy_v5_re/`（`raw/` 全量解包、`jadx_out/sources` 1655 java、`jadx_out/resources/AndroidManifest.xml`、`zh_strings_v5.txt`、`iface_v5.json`、`emu_guard.py` / `disasm_guard.py`、`src_sources_v5.zip`）。
- 宝宝机项目目录：`C:\Users\hjklu\Doubao\chats\2026-12-17\new-chat\星河屏GalaxyScreen_v5.0.0_全量逆向拆解报告.md`、`galaxy_full_re_v5\src_sources.zip`。
- 知识库 DB：`C:\Users\hjklu\Doubao\chats\2026-12-04\new-chat-2\阿维塔座舱知识库.db`（追加 `api` 批次 `GalaxyScreen-1597.apk v5.0.0/vc458` 与 `note` 总结）。

================================================================================
## 第二轮：功能全景与实车价值分析
================================================================================

# 星河屏 GalaxyScreen v5.0.0 —— 功能全景解读 & 阿维塔 06 实车价值分析

> 配套文档：《星河屏GalaxyScreen_v5.0.0_全量逆向拆解报告.md》（组件/接口/授权链/NativeVault 底层）
> 本文回答三件事：**这 App 到底都是些什么功能 → 技术上是怎么做出来的 → 哪些东对我们这台 06 实车（HarmonySpace / AVATR OS，中控 2560×1440 + 远端屏 cluster_panel）真有用、怎么验证。**

---

## 0. 一句话定性

星河屏 GalaxyScreen 是一套**装在车机里的第三方"远端屏/中控桌面壳层"**：它不替换 Launcher，而是靠 **通知监听 + 无障碍 + 悬浮窗 + 系统级权限（READ_LOGS / WRITE_SECURE_SETTINGS / DUMP / ohos 车辆权限）+ 反射原厂 HOS 车控/音频服务 + dumpsys 显示策略开关**，把原车远端屏变成自己的 WebView 画布：歌词、壁纸、氛围灯、宠物、小游戏、锁车音效全都挂在这块布上。v5 又加了 4 个资源站（字体/壁纸/宠物/音效）和 1 个原生叠层歌词渲染器，权限 42 条、自有 Activity 8 个、JS 桥 10 个、WebView 前端可调用的 `GalaxyVehicleBridge` 方法 52 个。

---

## 1. 功能全景表（用户能感知到的东西 → 背后的实现）

| 功能域 | 用户看到什么 | 核心类 / 入口 | 关键权限 / 外部依赖 |
|---|---|---|---|
| **远端屏歌词桌面** | 远端屏整块变成歌词卡/动态主题；支持空间、动态、逐字等歌词皮肤，白天/夜间两种背景 | `GalaxyDisplayActivity`(1093行) + `Ph`(歌词状态机) + `PresentationC0343ka`(Presentation 回退) + `assets/mineradio/*`(desktop-lyrics.html、kinetic/lumiere/spatial/typographic/star-ring-lyrics.js、song-info-card.js、standby-clock-weather.js) | `android.permission.DUMP`(仅 Activity 声明)、`SYSTEM_ALERT_WINDOW`、`READ_LOGS`、`WRITE_SECURE_SETTINGS` |
| **原生歌词叠层**（v5 新增） | 在 WebView 之上再叠一层 Canvas 自绘歌词，不打断 Web/动画，可逐帧刷新 | `dev.skyline.parklyrics.NativeLyricsHost`(725行)：`WebView.getOverlay().add(view)`；JS 接口 `NativeLyricsDisplay.update(json)`（字段见 §2.5） | 无额外权限；随宿主 WebView 存活 |
| **歌词来源与播放识别** | 自动识别正在播放的歌（QQ/酷狗/酷我/网易/汽水/本地），匹配并滚动歌词 | `SystemStartupBridgeService`(NotificationListenerService) + MediaSession 轮询 + logcat 兜底；外网歌词源 6 家；酷我新增 `search.kuwo.cn/r.s?all=` | 通知使用权、`READ_LOGS`、联网 |
| **动态壁纸 / 场景壁纸 / 双屏主题** | 主屏、远端屏都能换图/视频/场景壁纸；支持主题一键切换、左右/上下滑动换壁纸 | `VideoWallpaperService`(WallpaperService, exported) + `WallpaperSwipeAccessibilityService`(无障碍, exported) + `x.gw`(GL 渲染主循环) + `io.wallpaperengine`(libscenejni 41.8MB，Wallpaper Engine 场景) + `assets/scene_wallpapers`、`video_wallpapers` | `BIND_WALLPAPER`、无障碍服务授权、`SET_WALLPAPER`、`MANAGE_EXTERNAL_STORAGE` |
| **壁纸日/夜定时 & 自愈** | 白天/夜间自动切主屏+远端屏壁纸；壁纸进程挂了自动拉起 | `x.Sv`(514行，pref `galaxy_wallpaper_schedule` day/night JSON) + `WallpaperHealTriggerActivity`(27行，120ms 触发) | 无（内部） |
| **网络壁纸库**（v5 新增） | 打开壁纸站选图，圈选区域后设为壁纸，支持视频和双屏配对 | `NetworkWallpaperActivity`(829行, WebView→`https://haowallpaper.com/`) + JS 桥 `GalaxyWallpaper`(begin/write/finish，base64 分块，≤256MB) + `x.C8`(提交校验/应用) | 联网、`SYSTEM_ALERT_WINDOW`/`WRITE_SECURE_SETTINGS` 应用壁纸 |
| **字体库**（v5 新增） | 在线下字体一键安装并套用到歌词 | `FontWebLibraryActivity`(413行, `https://www.miao3.cn/`) + `GalaxyFont`(downloadById/downloadUrl) + `x.E8`/`AbstractC0746wi` + `C0807yd`(解压 TTF/OTF 并应用) | 联网；字体缓存 `cacheDir/font_web`；pref `galaxy_lyrics_settings` |
| **电子宠物** | 屏幕上养宠物（悬浮宠物/双屏宠物），可在线下载宠物包 | `PetWebLibraryActivity`(352行, `https://petdex.dev/zh`) + `GalaxyPet` + 内置 `assets/pets`(62 个，含内置示例)；原厂通道 `com.avatr.ivi.pet.IRemotePet`（transact 1 投两块 32×8 Surface 给原厂渲染，transact 6 写 rhythm_select/music_switch） | 联网；原厂宠物服务需 binder 可达 |
| **锁车/解锁/哨兵/低速/倒车/充电音效** | 自定义锁车音、哨兵音、倒车提示音、充电枪插拔音，可关闭原厂锁车音 | `RdaLockedSoundManager.setLockSoundEnable(0)`(反射) + `ShoutOverlayService`/`PlaybackMonitorService` 播放；pref `vehicle_lock_sound*`、`vehicle_unlock_sound`、`vehicle_sentry_sound*`、`vehicle_low_speed_sound`、`vehicle_reverse_sound`、`vehicle_charging_sounds`、`assets/sounds`(21 个) | `com.huawei.hmsauto.permission.audiocontrol.AUDIO_CONTROL`（ohos 侧） |
| **锁车音效库**（v5 新增） | 在线搜索音效并一键设为锁车声 | `SoundWebLibraryActivity` + `GalaxySound` + `x.AbstractC0779xi`（预热→generate_token→带 token 下载 `suocheyinxiao.cn`） | 联网；缓存 `cacheDir/sound_web` |
| **车外喊话 / 车外音 / 车外对讲** | 车外扩音喊话、车外媒体外放、对讲 | `ShoutOverlayService`(前台服务, microphone, exported actions SHOW/HIDE/REFRESH_SHOUT_OVERLAY) + 反射 `ExternalSoundManager`、`LockedMusicManager`、`MicLoopManager`；pref `media_outside_audio`、`outside_live_talk`、`vehicle_shout_sounds` | `RECORD_AUDIO`、`FOREGROUND_SERVICE_MICROPHONE`、`MODIFY_AUDIO_ROUTING`、ohos AUDIO_CONTROL |
| **K 歌** | 车内 K 歌，实时人声效果（混响/降噪）、打分、MV 歌词 | `KaraokeService` + `libgalaxy_karaoke.so`(459KB，内嵌 speexdsp) + 反射 `KaraokeManager` + Harmony SA `SysAbilityManager.getSysAbility(4551).sendRequest(53,…)`；pref `karaoke_settings`、`usb_microphone_restriction` | `RECORD_AUDIO`、ohos 音频权限、USB 麦克风 |
| **氛围灯 & 主题联动** | 65 色定时换色、与原厂灯光设置同步、歌词/壁纸联动氛围灯 | 反射 `ohos.permission.vehicle.ATMOSPHERELAMP_INFO`/`CONTROL_ATMOSPHERELAMP`、`Vehicle.Cabin.Lights.AtmosphereLamp.Colour` 日志；pref `ambient_color_cycle`、`vehicle_light_controller`；WebView 桥 `setAmbientLightControlEnabled`、`setAmbientLyricLinkageByTime`、`setSpatialAmbientColor` | ohos 车辆灯光权限、`WRITE_SECURE_SETTINGS` |
| **车控信号（灯/转向/方向盘/档位/速度/充电/门锁/驾驶模式）** | 转向灯、方向盘角度驱动歌词/特效；车速/档位/充电状态驱动壁纸与音效；充电枪插拔提示 | **v5 直读**：`x.C0394ls` 反射 `com.huawei.hosauto.vehiclecontrol.LightManager`(4 对 get/subscribe) + `SteeringWheelManager`(get/subscribeRotationAngle)；`x.C0428mt` 反射 `TransmissionManager`；`x.C0361ks` 动态代理回调；**兜底**：100ms 轮询 → logcat 正则（`x.C0751wn`/`RunnableC0403m4`） | `ohos.permission.vehicle.EXTERIOR_LIGHTS_INFO`、`STEERING_WHEEL_INFO`、`READ_VEHICLE_TRANSMISSION_INFO`、`SPEED_INFO`、`BATTERY_INFO`、`CAR_MOVING_INFO`、`READ_LOGS` |
| **小游戏 / 太鼓 / 街机** | 在车机上玩太鼓达人、拳皇/马里奥/冒险岛/泡泡堂等 Web 小游戏，支持手柄 | `assets/games`(499 文件：taiko/contra/mario/nes/adventureisland/mitsume/abstractbrawl) + JS 桥 `GalaxyTaikoOriginalBridge`、`GalaxyTaikoOriginalRemoteBridge`、`GalaxyTaikoBridge`、`GalaxyGameBridge`、`GalaxyCardLayout`；pref `galaxy_taiko_v1` | 无（触摸/手柄）；部分游戏或需联网 |
| **主题/卡片/歌词 UI 下发** | Java 侧批量把歌词、主题色、夜景、卡片样式、宠物、壁纸状态推给 WebView | `GalaxyVehicleBridge` Java→JS 方法 **52 个**（见 §2.4 分组），`Ph`/`Ah`/`C0129dr`/`Fh` 等通过 `evaluateJavascript` 注入 | 无 |
| **资源导入 / 备份 / 局域网传输** | 手机扫码传壁纸/字体/音效到车机；导出整机备份 zip | `x.C0106d3`(ServerSocket(0)，备份导出页 `assets/transfer/upload.html` → `GalaxyScreen-backup.zip`)；`x.Oa`(HTTP+WebSocket 上传，校验 Origin/Sec-WebSocket-Version/CSP)；`x.W0` 按 app/device 分组 prefs 备份 | 同网段 Wi-Fi；随机端口 |
| **启动保活 / 看门狗** | 开机自启、被系统杀掉后自动回来 | `StartupReceiver`(16 action，priority=1000) + `StartupJobService`(JobScheduler id=3147086，persisted，15min) + `PlaybackMonitorService`(前台服务，STARTUP_PROBE 闹钟 3148 + LOCK_SOUND_RETRY 3149) + `SystemStartupBridgeService` 重绑 + `VehicleKeepAliveProvider.call("startProc")` + `AbstractC0588rp` | 自启动/后台权限、通知使用权、`RECEIVE_BOOT_COMPLETED`、`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` |
| **内存清理 / 转码 / 性能诊断** | 一键清理后台释放内存；导入视频自动硬转码 H.264；导出渲染性能快照 | `AbstractC0098ct`(KILL_BACKGROUND_PROCESSES + 白名单) + `Ir.a0`(MediaCodecList 硬编 H.264) + `ActivationProvider.call("performanceSnapshot")`(uid2000 专属，跑 `memory-diagnostic.js`) | `KILL_BACKGROUND_PROCESSES`；诊断仅 shell(uid 2000) |
| **远端屏策略 / 上屏模式** | 自动接管原厂远端屏；可切"旧版 4.x 上屏"或"现代模式" | `x.C0535q4` + `RunnableC0469o4`/`RunnableC0436n4`：`dumpsys hwIviManager displayPolicy disable|enable` + `ActivityOptions.setLaunchDisplayId` + WindowContext overlay；开关 `setRemoteLaunchMode` 写 `galaxy_display_settings.remote_legacy_launch` | DUMP / shell 级 `dumpsys`、`SYSTEM_ALERT_WINDOW`；`GalaxyDisplayActivity` 需 DUMP |
| **授权 / 完整性（NativeVault）** | 未授权会提示"尚未授权/此安装包未绑定车辆SN/授权SN码与您车辆不一致/安装包完整性校验失败" | `NativeVault` + `libgalaxy_guard.so`（JNI_OnLoad 动态注册 a/b/c/d；`c()` splitmix64 自校验探针每 64/1800 帧；`Ir.A/Y/q` 缓存；`ActivationProvider` 7 个 call） | 见配套《全量逆向拆解报告》§5 |

**v4 → v5 功能增量（用户可感知）**：① 在线**字体库**（miao3.cn）；② 在线**网络壁纸**（haowallpaper.com，支持视频/双屏主题）；③ 在线**宠物库**（petdex.dev）；④ 在线**锁车音效库**（suocheyinxiao.cn）；⑤ **原生歌词叠层**（NativeLyricsHost）；⑥ **转向灯/方向盘/档位直读**（新 ohos 权限）；⑦ **内存清理**；⑧ **STARTUP_PROBE 看门狗 + 壁纸日/夜定时**；⑨ 授权/完整性整体迁入 native（Java 侧不再有反调试代码）；⑩ 5 个新 JS 桥（GalaxyFont/GalaxyWallpaper/GalaxyPet/GalaxySound/NativeLyricsDisplay）。

---

## 2. 技术路线拆解（它是怎么做到的）

### 2.1 远端屏接管：三条路径 + 恢复环

```
Ph/C0535q4 (cluster 上屏调度，读 pref remote_legacy_launch)
 ├─ 默认 modern 路径（remote_legacy_launch=false）
 │    RunnableC0469o4:
 │      1) ProcessBuilder: dumpsys hwIviManager displayPolicy disable   // 放开 cluster_panel 对本 app 的可见性
 │      2) DisplayManager 找唯一 powered 的 cluster_panel display
 │      3) ActivityOptions.makeBasic().setLaunchDisplayId(displayId)
 │         startActivity(GalaxyDisplayActivity.class)  (addFlags 805371904)
 │      4) 收到首帧回调后 ProcessBuilder: dumpsys hwIviManager displayPolicy enable  // 恢复原厂策略
 │      5) 失败/超时：Generation 计数 + RunnableC0436n4 keeper 兜底重试；失败回退 PresentationC0343ka
 ├─ legacy 路径（remote_legacy_launch=true，4.x 旧模式）
 │    直接 setLaunchDisplayId + startActivity，不碰 displayPolicy；后台时要求 canDrawOverlays 或 Presentation
 └─ 画面附着双方案（GalaxyDisplayActivity）
      方案 A（Activity 窗口）：Activity 本身在 display 1 渲染 WebView（默认）
      方案 B（Full-panel overlay，代码里优先尝试）：
        DisplayContext = createDisplayContext(display)
                        → createWindowContext(2038 /*TYPE_APPLICATION_OVERLAY*/, null)
        WindowManager.addView(FrameLayout, LayoutParams(w, h, 2038, 16779032, -1))  // title "GalaxyLyricsFullPanel"
        失败 → removeViewImmediate → 回退方案 A，日志 "overlay_attach_failed"
```
- 关键实现类反编译完整度：`C0535q4`（上屏器 + restore）、`RunnableC0469o4`（首帧等待/回滚/恢复）、`RunnableC0436n4`（keeper）、`C0848zl`（主题/壁纸快照）、`Ph`（歌词卡状态机与 WebView 桥）、`PresentationC0343ka`（Presentation 宿主/副屏兜底）。
- **和我们已知的实车结论的关系**：我们之前实测第三方 `am start --display 1` 被 `DisplayControlPolicy` 拦（result=102），最后走 `am display move-stack <rootTaskId> 1` 绕开。星河屏这套「**先 `dumpsys hwIviManager displayPolicy disable` → `setLaunchDisplayId` 起自己的 Activity → 首帧后 `displayPolicy enable`**」是另一条路，且它把「恢复」做成幂等+重试+keeper；值得在我们车上实测对比（见 §4 清单第 1 条）。
- 另一个可借鉴点：它在远端屏上除了 Activity，还尝试用 **display context + WindowContext(type=2038) + WindowManager.addView** 全屏浮层（失败自动回退 Activity），正好对应我们「副屏浮窗必换 WM、display1 上下文取 window 写回」的经验。

### 2.2 歌词/画面渲染：WebView 主题引擎 + 原生叠层

- **WebView 端**：`assets/mineradio/` 里有 6 套歌词/桌面模板（desktop-lyrics.html、kinetic-lyrics.js、lumiere-lyrics.js、spatial-lyrics.js、typographic-lyrics.js、star-ring-lyrics.js）+ 歌曲卡 `song-info-card.js` + 待机时钟天气 + 充电流体动画 + 壁纸页。Java 侧 `Ph` 把状态整理成 JS 调用，经 `GalaxyVehicleBridge`（52 个方法）下发；同时用 `beginBatch/endBatch` 批量刷状态避免多次重排。
- **原生叠层（v5）**：`NativeLyricsHost` 把自定义 View 加到 `webView.getOverlay()` 上，由 JS 侧 `NativeLyricsDisplay.update(json)` 喂状态；按 `safeLeft/physicalWidth/physicalHeight/oemMap` 算安全区（`oemMap` 模式底部预留 `0.56338×H`），WebView 不可见/暂停时 200ms 重试，`postOnAnimation` 自驱动，`doubleLine/night/effects/scale/shift` 控制样式；封面 `onArtwork(bytes)` ≤4MB、长边≤512 采样。可做到"Web 动画归 Web、歌词归原生"，两边互不抢帧。
- **歌词/媒体识别**：通知监听（`SystemStartupBridgeService`）+ MediaSession 轮询做「非日志歌词源」；logcat 做兜底；`C0751wn` 订阅 main,system 的 `logcat -T 500 --regex …`；外网歌词源见 §1 表。

### 2.3 车控/音频反射清单（v5 实车相关最密的部分）

| 目标 | 反射类 / 接口（包名） | 方法/字段 | 用法 |
|---|---|---|---|
| 转向灯 | `com.huawei.hosauto.vehiclecontrol.LightManager` | `getLeftTurnSignalSwitch` / `getLeftTurnLampSwitchStatus` / `getRightTurnSignalSwitch` / `getRightTurnLampSwitchStatus` + `subscribe*/unsubscribe*` ×4 | `C0394ls` 反射 + Proxy 回调（`onBoolean/onInteger(Change|Error)Signal`），失败 100ms 轮询，再失败 logcat |
| 方向盘转角 | `com.huawei.hosauto.vehiclecontrol.SteeringWheelManager` | `getRotationAngle` / `subscribeRotationAngle` / `unsubscribeRotationAngle` | `C0361ks` 动态代理回调（float/double/int），失败 100ms 轮询 + logcat 兜底（`+2000ms` 重试） |
| 档位 | `TransmissionManager` / `VehicleTransmissionManager`（多候选包） | `getTransmissionGear` / `getGearPosition` / `getGear` | `C0428mt`；失败 → `GalaxyMotionSound` 兜底 |
| 车速/电池/功率/充电 | `SpeedManager` / `VehicleSpeedManager` / `BatteryManager` / `PowerMode`（`hoscockpit.vehicleservice.control.*` 候选） | getValue/getFloatValue/getIntValue/getSpeed/getGear… | 类加载器挂 6 个原厂 APK 路径（Settings/HwCarControl/HwDiagnosis/VehicleController/VehicleAudioService 等） |
| 灯光开关 | 反射 `LightManager`/车辆灯光控制；pref `vehicle_light_controller`；日志 `Vehicle.Cabin.Lights.AtmosphereLamp.Colour` | — | 氛围灯 65 色定时循环 + 同步原厂 |
| 原厂音频/锁车音 | `com.huawei.hmsauto.audiocontrol.basic.RdaLockedSoundManager`、`LockedMusicManager`、`advanced.KaraokeManager`、`advanced.ExternalSoundManager`、`basic.MicLoopManager` | `setLockSoundEnable(0)`、`setKaraokeStreamSwitch`… | `C0021ak`/`C0115dc`；权限 `com.huawei.hmsauto.permission.audiocontrol.AUDIO_CONTROL` |
| 多音区 | `com.huawei.hosauto.audio.audiozone.MultiZoneManager`、`audiopolicy.MultiZonePolicyManager` | `getTargetAudioZoneByDisplayId`、`getOutCarAudioZoneId` | 多音区路由 |
| 鸿蒙 SA | `ohos.sysability.samgr.SysAbilityManager.getSysAbility(4551)` → `IAudioControlService` | `MessageParcel.writeInt` + `sendRequest(53, …)` | K 歌音频流开关（与 KaraokeManager 并行） |
| 屏幕/策略 | `dumpsys hwIviManager displayPolicy enable|disable`（shell 通道） | — | 远端屏上屏前后开关 |
| 车机桌面 | `com.huawei.android.launcher.cockpit.core.CockpitHomeLauncher` | MAIN/HOME Intent | 回桌面/壁纸同步 |
| 相册选图 | `ohos.intent.action.choose` + `setPackage("com.huawei.ohos.photos")` | `support-multipick-items=true, remainingOfWallpapers=1, type=image/*` | 选壁纸/情景图 |

### 2.4 `GalaxyVehicleBridge` 52 个 Java→JS 方法（分组）

| 组 | 方法 |
|---|---|
| 歌词数据/时钟 | `setLyrics`、`setLyricTimeline`、`setPlaybackClock`、`restoreMediaState`、`resetTrack`、`pause`、`refreshSongArtwork`、`setNight`、`setRuntimeSuspended` |
| 歌词样式/布局 | `setLyricModes`、`setLyricColors`、`setLyricFont`、`setLyricFontSize`、`setLyricHorizontalPosition`、`setLyricDayBackgroundMode`、`setLyricNightBackgroundMode`、`setLyricDissolveSettings`、`setLyricEffectsActive`、`setDoubleLineLyrics`、`setLyricsVisible`、`setLyricLinkageEnabled`、`setSongInfoCardEnabled`、`setSongCardStyle`、`setSafeArea`、`setOemMapEnabled` |
| 环境/联动 | `setAmbientLightControlEnabled`、`setAmbientLyricLinkageByTime`、`setGalaxyBackgroundAmbientLinkageEnabled`、`setThemeColor`、`setDashboardEdgeColor`、`setSpatialAmbientColor`、`setGalaxyScreenEnabled`、`setSteering`、`setDriveControls`、`setPetOverlayMode`、`setElectronicPetEnabled`、`setElectronicPetPackage`、`setWallpaperEnabled`、`setWallpaperSource`、`setChargingAnimation` |
| 主题壁纸切换（批量/转场） | `beginBatch`、`endBatch`、`prepareThemeWallpaper`、`commitThemeWallpaper`、`cancelThemeWallpaper`、`previewThemeWallpaperSwipe`、`cancelThemeWallpaperSwipe`、`startThemeWallpaperCurtain` |
| 视频/性能 | `resumeWallpaperVideo`、`isVisualReady`、`isChargingVisualReady`、`trimMemory` |

（`Ph`/`Ah`/`C0129dr`/`Fh`/`Oh` 等 `evaluateJavascript("GalaxyVehicleBridge.xxx(...)")` 注入；JS 侧 `window.GalaxyVehicleBridge`。）

### 2.5 `NativeLyricsDisplay.update(json)` 字段（v5 新增）

`visible, playing, safeLeft, physicalWidth, physicalHeight, oemMap, track, title, artist, artworkToken, cardVisible, previous, current, next, progress(0..1), duration, position, start, wordsSame, words[[t0,t1,?,?]…≤4096], speed(0..8), scale(0.46..1.0), shift(-0.34..0.34), effects, doubleLine, color, night, background`；另 `setLyricsAvailable(bool)` 全局启停、`onArtwork(webView, token, bytes)` 封面。

### 2.6 logcat VSS 正则（v5 中提取的可用信号）

| 信号 | 匹配关键字/正则（节选） |
|---|---|
| 车速 | `Vehicle.Body.Speed, Read Value: <num>`；备用 `VehicleBodySpeed/vehicleSpeed/currentSpeed/displaySpeed/SpeedManager … value|speed` |
| 档位 | `The gear changed, value is <n>`；`Vehicle.Drivetrain.Transmission.Gear … Read Value` |
| 驾驶模式 | `DRIVINGMODE_MODE_DRIVE_MODE|DriveMode|Drivetrain_Transmission_DriveMode … Read Value <n>` |
| 功率模式 | `Vehicle.Drivetrain.PowerMode, Read Value: <n>` |
| 电池电量 | `BatteryCapacity|BATTERY_CAPACITY|BATTERY_REMAIN_PERCENTAGE` |
| 充电枪/口盖 | `AC_GUN_STATUS`、`DC_GUN_STATUS`、`ChargingInlet`、`ChargingPortLid/BATTERY_CHARGING_PORT_LID_SWITCH`、`CHARGING_PLUG_STATUS` |
| 车门锁 | `Vehicle.Cabin.Door.LockReason, Read Value: <n>` |
| 氛围灯颜色 | `Vehicle.Cabin.Lights.AtmosphereLamp.Colour, Read Value: <n>` |

### 2.7 保活链路（v5 实际代码）

```
开机/系统广播 → StartupReceiver(16 action, priority 1000) → AbstractC0588rp.f(reason, ctx)
  → PlaybackMonitorService.startForeground(3147)（specialUse；monitor 模块：vehicle_log/lock_sound/unlock_wake/sentry/outside_audio/watchdog/shout_overlay…）
  → AbstractC0588rp.c(ctx)：仅已授权(Ir.C)才调度
       JobScheduler.schedule(JobInfo(3147086, StartupJobService).setPersisted(true).setPeriodic(15min))
       AlarmManager.setAndAllowWhileIdle(2, now+5000, PendingIntent.getForegroundService(req=3148, action=STARTUP_PROBE))
       LOCK_SOUND_RETRY alarm req=3149（e(ctx, delay)）
  → 另：VehicleKeepAliveProvider.call("startProc", reason)（任意 App/厂商调用）→ 同一 f()
  → SystemStartupBridgeService（通知监听连接时触发保活；断连 requestRebind）
  → WallpaperSwipeAccessibilityService（无障碍，监听桌面滑动与窗口变化）
```
- 启动源枚举 `x.Zr.b`：`application, vendor_provider_create, vendor_start_proc, system_startup_bridge_create, system_startup_bridge_connected, accessibility_connected, user_started, user_foreground, user_initialize` 等；重试节奏 `400/800/1200/1800/2500/3000 ms`。

### 2.8 局域网/备份/资源库协议

- 备份导出：`x.C0106d3` 随机端口 + 内嵌 HTML（引用 `assets/transfer/upload.html`），下载 `GalaxyScreen-backup.zip`，会话闲置 10 分钟自动关。
- 导入/上传：`x.Oa` ServerSocket(0)，HTTP + WebSocket 升级（校验 `Sec-WebSocket-Version: 13`、`Origin: http://<host>:<port>`、拒绝带 `Sec-WebSocket-Protocol`），CSP `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' ws:`。
- 资源站协议：字体（miao3.cn JSON `{code,zip_url}` → TTF/OTF 解压应用）；网络壁纸（haowallpaper.com JS 分块 base64 `begin/write/finish`，≤256MB，双屏主题配对）；宠物（petdex.dev 页面抓 `assets.petdex.dev/*.zip`，ZIP 必须含 `manifest.json`）；音效（suocheyinxiao.cn 先 GET 预热 → POST `action=generate_token&file_id=` → 带 token 下载）。

---

## 3. 对我们这台实车（阿维塔 06）到底有什么用

> 前提：我们车机与星河屏目标系统同代（HarmonySpace/AVATR OS，HOS Auto 车辆服务 + `com.avatr.ivi.*` 原厂包）；下面按**对我们现有工程线的直接价值**排序。

### A. 远端屏 / 副屏投送 / SR 叠层（最高价值）

**可直接验证/借鉴的 3 件事：**
1. **`dumpsys hwIviManager displayPolicy disable|enable` 窗口期上屏**。我们已知第三方 `am start --display 1` 被 `DisplayControlPolicy` 拦（result=102），现有兜底是 `am display move-stack <rootTaskId> 1`。星河屏给出另一条可能更"正规"的路：先 `disable` 放开策略 → `ActivityOptions.setLaunchDisplayId(1)` 启动自己的 Activity（或 Activity 内 `WindowContext` overlay）→ 收到首帧后立刻 `enable` 恢复，失败/超时回滚重试。**若在我们车上成立，可替代 move-stack 的 hack 路径，且恢复原厂策略后可继续用原厂仪表/SR。**
2. **`WindowManager` 全屏 overlay on display 1**：`createDisplayContext(display).createWindowContext(2038, null)` + `addView(FrameLayout, LayoutParams(w,h,2038,16779032,-1))`；对应我们「副屏浮窗必换 WM」的已验证经验，可作为我们浮窗/卡片/整窗的参考实现与参数（title、gravity、flags、失败回退 Activity）。
3. **原生叠层思路 `webView.getOverlay().add(view)`**：如果我们的 SR/歌词叠层是 WebView 或 3D 渲染，用 overlay 挂自绘 Canvas View 可以不动主渲染线程、不截触摸；`NativeLyricsHost` 的 66ms 重排/200ms 可见性重试/oemMap 安全区算法可直接用于我们 4032×284 远端屏的"原厂地图/仪表让位"场景。

**实车可执行验证（详见 §4 #1–#3）**：
- 只读探测：`adb shell dumpsys hwIviManager displayPolicy`（看策略现状/是否支持 disable）；`adb shell dumpsys display | grep -i cluster` 找 displayId；`adb shell pm list packages | grep galaxylyrics` 看星河屏是否已装（若已装，可直接用它的导出入口做小白鼠：`adb shell content call --uri content://com.example.galaxylyrics.activation --method setRemoteLaunchMode --arg modern`、`adb shell am start --user 12 --display 1 -n com.example.galaxylyrics/.ui.GalaxyDisplayActivity` —— shell 持 DUMP 可拉起）。
- 受控实验：记录原策略 → `adb shell dumpsys hwIviManager displayPolicy disable` → `adb shell am start --user 12 --display 1 -n <我们的Activity>` → 观察是否成功上屏 → `adb shell dumpsys hwIviManager displayPolicy enable` 恢复（必须成对、写死恢复脚本、先准备 `am display move-stack` 回退；若 `dumpsys` 命令在我们车不存在或返回无权限，则结论为不可用，不影响现有 move-stack 路线）。
- 浮窗：确认我们 app 的 `SYSTEM_ALERT_WINDOW` 已通过 `appops set <pkg> SYSTEM_ALERT_WINDOW allow` 打开后，用 display context + WM addView 测试；注意 flags 16779032 = `0x1000718`（需核对：`FLAG_NOT_FOCUSABLE|FLAG_NOT_TOUCH_MODAL|FLAG_LAYOUT_NO_LIMITS?` 自行按 AOSP flags 解读，实际以我们已有副屏浮窗配方为准）。

### B. 车控信号直读（高价值，和我们 SR/灯语/3D HMI 直接相关）

- **新增两条直读通路**：
  - **转向灯**：反射 `com.huawei.hosauto.vehiclecontrol.LightManager` → `getLeftTurnSignalSwitch/getLeftTurnLampSwitchStatus/getRightTurnSignalSwitch/getRightTurnLampSwitchStatus` + 订阅回调（`subscribe*` 代理 `onBoolean/onInteger(Change|Error)Signal`）；权限 `ohos.permission.vehicle.EXTERIOR_LIGHTS_INFO`。可直接用于我们的 SR 浮层左右转向提示/灯语，不必等 logcat。
  - **方向盘转角**：`SteeringWheelManager.getRotationAngle/subscribeRotationAngle`，权限 `ohos.permission.vehicle.STEERING_WHEEL_INFO`；我们 3D 车模方向/随动、SR 画面都能用。`TransmissionManager` 档位同样可反射。
  - 注意：这些 `com.huawei.hosauto.vehiclecontrol.*` 类在我们车机 framework 是否存在、ohos 权限是否可获（`pm list permissions | grep EXTERIOR_LIGHTS_INFO` 或直接反射 try）需实测；星河屏自己也是"试不通就 100ms 轮询/ logcat 兜底"，说明并非所有车型都有这些类。
- **VSS logcat 正则池**（§2.6）可直接补进我们的 `car-media-lyrics`/`avartr06-vehicle-signals` 信号探针：尤其 `DriveMode`、`PowerMode`、`ChargingPlug/PortLid`、`AtmosphereLamp.Colour`、`Door.LockReason` 这些我们库里未必覆盖的正则写法。
- **类加载器挂原厂 APK 路径的反射方式**（`PathClassLoader` 挂 `/hw_product/app/HwCarControl/...` 等 6 个路径）也可作为我们反射失败时的备选加载方式。

### C. 媒体识别 / 歌词卡 / QQ 音乐桌面卡（中高价值）

- **非日志媒体识别**：`NotificationListenerService` + MediaSession 轮询读取任意音乐 App 的曲名/歌手/进度（星河屏日志 `GalaxyNonLogLyricLookup`、`non-log MediaSession access restored`）。我们做 QQ 音乐 Dock 媒体卡/歌词时可直接复用同思路：通知使用权 + `MediaSessionManager.getActiveSessions` 或 `MediaController`。
- **歌词源 API 清单**（QQ/酷狗/酷我/网易/汽水/lrclib）与酷我新端点 `https://search.kuwo.cn/r.s?all=`，可用于我们歌词服务；注意各接口可能限流/加密，需单独验证。
- **WebView 歌词状态机协议**（`GalaxyVehicleBridge` 52 方法 + `beginBatch/endBatch`）是很好的"Java 状态 → JS 渲染"接口范本；做我们自己的歌词卡 WebView 时可照抄批量提交流程（避免 60fps evaluateJavascript 重排）。

### D. 常驻 / 保活（中价值）

- `JobScheduler` persisted 15min（jobId 3147086）+ `AlarmManager.setAndAllowWhileIdle` 5s 首探（STARTUP_PROBE）+ `LOCK_SOUND_RETRY` 重试 + `StartupReceiver` 16 action + NotificationListener 自恢复 + AccessibilityService：可直接拼进我们自己的壳层保活方案（`avartr06-shell-lifecycle`/`car-app-shell` 线的补充）。
- 注意别与我们的 HMI/音乐 App 抢同一个前台服务通知槽（id 3147）或重复 Job 调度；`VehicleKeepAliveProvider` 的 `content call startProc` 是可被任意 App 调用的唤醒口，我们的常驻服务也可以照此暴露一个自带 reason 的唤醒 Provider（但需评估安全边界）。

### E. 音频 / 多音区 / 锁车音效 / K 歌（中高价值）

- 反射清单很有参考意义：`RdaLockedSoundManager.setLockSoundEnable(0)`（关闭原厂锁车音）、`KaraokeManager`、`ExternalSoundManager`、`LockedMusicManager`、`MicLoopManager`、`MultiZoneManager`/`MultiZonePolicyManager`、`SysAbilityManager.getSysAbility(4551).sendRequest(53,…)`（`IAudioControlService`）。这些与我们音频 DSP/多音区/外放项目直接相关，可逐条在我们车上 probe（`pm list permissions | grep AUDIO_CONTROL`、反射类是否存在、`dumpsys` 对应服务）。
- 音效资源与触发点（锁车/解锁/哨兵/低速/倒车/充电枪插拔/喊话）可作我们音效注入（Viper/空间音频/车外音）的产品功能参考；别直接搬 assets 里的 mp3/字体（涉及授权/版权）。

### F. 资源库 / 局域网 / 备份（中价值）

- 「WebView 套壳资源站 + JS 桥分块传输 + ZIP 校验 + 缓存目录白名单」是成熟模板，做我们的主题/壁纸/字体/音效商店或手机传车机可以照结构落地（包括它的 CSP/Origin 校验与 256MB 限制、ZIP 必须含 manifest 的约束）。
- `ServerSocket(0)` 随机端口 + 生成二维码让手机扫码上传、以及备份 zip（按 app/device 分组 prefs）——我们 `avartr06-*` 的配置导出/迁移可参考。

### G. 授权 / 完整性 NativeVault（参考价值）

- 它是一个"native 黑盒 + splitmix64 自校验 + 反 hook 探针"的样本：JNI_OnLoad 字符串流密码、RegisterNatives 动态绑定、代码段首指令检测、`c()` 正常/降级双分支。对我们自研插件/主题资源的防篡改签名设计有借鉴意义（我们不建议也不会去改它/绕它；只作为设计参考与逆向样本）。

---

## 4. 实车落地验证清单（按优先级，可直接照着做）

| # | 验证项 | 命令 / 方法 | 判断标准 | 风险/备注 |
|---|---|---|---|---|
| 1 | 我们车是否支持 `dumpsys hwIviManager displayPolicy` | `adb shell dumpsys hwIviManager displayPolicy`（只读）；`adb shell dumpsys display | grep -iE 'cluster|panel'` | 有输出且能看到策略状态/命令用法 | 先只读；不直接改策略 |
| 2 | 受控实验：`displayPolicy disable → am start --display 1 → enable` | 先写恢复脚本；`dumpsys hwIviManager displayPolicy disable`；`am start --user 12 --display 1 -n <测试Activity>`；成功后 `dumpsys hwIviManager displayPolicy enable` | 第三方 Activity 能在 display 1 显示；`enable` 后原厂仪表/远端屏恢复 | **中等风险**：若中途未恢复可能仪表/远端屏黑屏；必须在场可 adb 恢复；如失败退回现有 `am display move-stack` 路线 |
| 3 | 星河屏是否已装在车上 / 其导出入口是否可用（只读） | `adb shell pm path com.example.galaxylyrics`；`adb shell dumpsys package com.example.galaxylyrics | head`；`adb shell content call --uri content://com.example.galaxylyrics.activation --method wallpaperStatus` | 包存在且 Provider 可返回 | 只读，不改它的状态（不要调 setRemoteLaunchMode/activate） |
| 4 | 新权限/新反射类是否存在 | `adb shell pm list permissions | grep -E 'EXTERIOR_LIGHTS_INFO|STEERING_WHEEL_INFO'`；在车机上写 5 行反射 probe `Class.forName("com.huawei.hosauto.vehiclecontrol.LightManager")` / `SteeringWheelManager` | 类/权限存在且可调 → 接入 SR 转向/方向盘直读 | 无权限时反射 get 会抛 SecurityException，记下错误码即可 |
| 5 | VSS 日志信号 regex 补全 | 用 §2.6 正则做 `adb shell logcat -b main,system -v threadtime --regex '…'` 抓 60s，核对字段是否出现 | 字段出现 → 加入我们 `avartr06-vehicle-signals` 探针 | 只读日志 |
| 6 | MediaSession/通知监听读歌 | 参考 §2.2；在我们 QQ 音乐卡工程里给通知使用权后跑 `MediaSessionManager.getActiveSessions` | 能读到曲名/播放态/进度 | 需要 `adb shell settings put secure enabled_notification_listeners` 或 UI 授权 |
| 7 | 转录/导出/备份/局域网模板 | 复用 §2.8 的协议结构做 POC | 手机局域网传文件/导出备份成功 | 注意加 CSP/Origin/大小校验 |
| 8 | 音频/多音区/锁车音反射 | probe `RdaLockedSoundManager`/`KaraokeManager`/`MultiZoneManager`/`SysAbilityManager 4551` | 可反射实例化并调用 | 需 ohos 侧权限，先在模拟器/adb 验权限；勿在生产车机乱改原厂锁车音 |

---

## 5. 边界与风险（实车落地必须知道）

1. **权限门槛**：`READ_LOGS`、`WRITE_SECURE_SETTINGS`、`DUMP`、`KILL_BACKGROUND_PROCESSES`、`SYSTEM_ALERT_WINDOW` 以及 ohos 车辆权限不是普通三方 APK 默认有的；星河屏能跑通说明其部署环境给了（系统签名/priv-app/用户 adb 授权/原厂允许）。我们自研 App 若拿不到，只能退化用 adb shell 命名管道/Shizuku 式 helper（或走我们现有 HDB/adb 方案），不要假设进程内可直接调 `dumpsys`/反射全通。
2. **`displayPolicy disable` 是全局显示策略开关**，失败或进程被杀可能不恢复 → 必须成对执行 + 重启恢复 + 看门狗；上车验证前务必准备 `enable` 恢复命令。
3. **保活/Job/Alarm 冲突**：星河屏 jobId 3147086、alarm 3148/3149、前台通知 3147 都是它自己的号；我们接入时避免同 id 冲突；两套保活同时抢前台服务可能被系统弹通知/限权。
4. **内存清理白名单**：星河屏的清理会杀 `importance>=400` 且不在白名单/音乐黑名单的进程——可能误伤我们自己的 HMI/工具进程；我们若借其清理逻辑要把自己的包加白名单。
5. **内容版权**：`assets/fonts`、`assets/sounds`、`assets/games`、`assets/mineradio` 里的第三方素材（字体/音乐/游戏 ROM）有各自授权限制，**只借鉴架构与协议，不要直接拷贝素材进我们的产品**。
6. **授权/签名**：不要去改星河屏 APK 或绕它的 NativeVault；它对我们只是"参考实现 + 现成在车入口（Providers/Activity）"。我们自己的东西用我们自己的签名体系。

---

## 6. 本轮继续往下挖新增了什么（对比上一份报告）

1. **`GalaxyVehicleBridge` 完整枚举**：52 个 Java→JS 方法（§2.4），之前只统计到"45 方法"（v4 口径），v5 实际 52 个。
2. **远端屏投送的完整时序**：`dumpsys hwIviManager displayPolicy disable → setLaunchDisplayId → 首帧 → enable` + `RunnableC0469o4/RunnableC0436n4` 的 generation/重试/keeper/回滚，以及 `WindowContext(2038)` 的 full-panel overlay 备选方案（§2.1）。
3. **v5 logcat VSS 正则池**：车速/档位/驾驶模式/功率模式/电池/充电枪/口盖/门锁/氛围灯（§2.6）。
4. **保活完整链路**：`StartupReceiver → AbstractC0588rp → Job 3147086 + alarm 3148/3149 + PlaybackMonitorService foreground 3147 + NotificationListener/Accessibility/KeepAliveProvider`（§2.7）。
5. **assets 资源明细**：games 499（taiko/contra/mario/nes/adventureisland/mitsume/abstractbrawl）、materials 497（particle/fonts/models/gradient/cookie/editor…）、pets 62、sounds 21、fonts 20、mineradio 33（6 套歌词主题 + 歌曲卡 + 充电/时钟）、packed 59、shaders 130、transfer 1。
6. **资源库/局域网细节**：4 个资源站协议参数、CSP/Origin 校验、ZIP 校验、备份 zip 与上传页（§2.8）。
7. **`VehicleKeepAliveProvider`**：`call("startProc", reason)` 任意调用者可唤醒 `GalaxyLyricsApp.i(true)+f()+c()`，`onCreate` 也自触发 `vendor_provider_create`。
8. **`WallpaperSwipeAccessibilityService`**：监听窗口切换/桌面滚动（`launcher scroll direction/selected wallpaper`），实现桌面左右/上下滑换壁纸，并与原厂 Huawei Launcher `CockpitHomeLauncher` 协作。

---

## 7. 结论

- **它是什么**：一台装在车机上的第三方"远端屏/桌面魔改套件"——把原厂远端屏当画布，做歌词、壁纸、氛围灯、宠物、音效、小游戏、K 歌和资源库；靠原厂反射 + logcat + dumpsys 显示策略 + 通知/无障碍/悬浮窗权限把车机能力"借"出来。
- **对 06 实车的价值**：
  - **立即可验证的高价值三点**：`displayPolicy disable` 窗口期上屏路线、display1 上的 `WindowContext(2038)` 全屏浮层、`LightManager/SteeringWheelManager` 转向/方向盘直读（+ 配套 VSS logcat 正则池）。
  - **可复用架构**：`WebView.getOverlay()` 原生叠层、52 方法 `GalaxyVehicleBridge` 的状态批量下发协议、MediaSession/通知监听读歌、资源库 WebView+JS 桥下载校验、随机端口备份/上传、Job+Alarm+Receiver 组合保活。
  - **需先确认的前提**：车机是否给得到 DUMP/READ_LOGS/WRITE_SECURE_SETTINGS 和 ohos 车辆权限；`dumpsys hwIviManager displayPolicy` 在我们车机是否有实现；`com.huawei.hosauto.vehiclecontrol.LightManager/SteeringWheelManager` 类是否存在。按 §4 清单先在实车/模拟器逐条探测，再决定哪些进入我们的主线（推荐：先 #1 #3 #4 #5 只读探测，再做 #2 受控实验）。

---

*配套：`星河屏GalaxyScreen_v5.0.0_全量逆向拆解报告.md`（v5 底层全量拆解）、`阿维塔座舱知识库.db`（v5 批次 73 条 api + note #274；本轮新增 note #275 功能全景与实车分析）。*

================================================================================
## 第三轮：第三轮深挖 · 车控数据与接口补遗
================================================================================

# 星河屏 GalaxyScreen v5.0.0 · 第三轮深挖：车控数据台账 / 原厂双屏数值 / 音频与氛围灯接口补遗

> 样本：GalaxyScreen-1597.apk（204,310,593 B，versionName 5.0.0 / versionCode 458，包名 `com.example.galaxylyrics`）
> 本文只写前两份报告没有写透、写错或可以继续落地的部分。前两轮已交付：《全量逆向拆解报告》（46,505 B）、《功能全景与实车价值分析》（38,141 B）。

---

## 0. 本轮一句话 & 勘误

**一句话：v5 的所有"本车数据"其实分三层——① 直接反射 HOS Auto 的 `com.huawei.hosauto.vehiclecontrol.*`（电池/充电/驾驶模式/车速/档位/转向灯/方向盘/氛围灯）；② 原厂 `Settings.Global` / `SharedPreferences` 里的状态缓存；③ `logcat` 正则兜底。三层同时存在、互相校验，任何一层失败自动降级。另外它的 4032×284 远端屏布局数值是硬编码在 284 基线上的，还直接跨包读取原厂 `com.avatr.ivi.remotescreen` 的 dimen 来避让原厂地图。**

**勘误（前报告）**：`NativeLyricsHost.layout()` 里 `oemMap=true` 时加的是 `round(physicalHeight * 0.5633803)`（284 高下 = 160 px），作用在**左侧排除区 `excludedLeft`** 上（`ceil((safeLeft + (oemMap ? 160 : 0)) * webWidth / physicalWidth)`），是**左边让位**，不是第二份报告 §2.2/§2.5 写的"底部预留"。`0.5633803 = 160/284`，与视口函数 `AbstractC0780xj.B()` 里减掉的 `h*0.5633803` 同源。两份旧报告以本文为准。

---

## 1. 本车数据面全景（三层，带精确方法/映射/周期）

### 1.1 第一层：HOS Auto 反射直读

所有类通过 `Context.createPackageContext` / `PathClassLoader` 从 `com.avatr.ivi.remotescreen`、`com.huawei.hwcarcontrol`、`com.huawei.hwcarcontrolservice`、`com.huawei.ivi.hmi.vehiclecontroller`（部分加 `com.android.settings`、`com.huawei.hwdiagnosis`）的 ClassLoader 里找。`C0428mt` 还会直接 `new PathClassLoader(path, parent)` 挂 6 个原厂 APK 路径：

```
/hw_product/app/Settings/Settings.apk
/hw_product/app/HwCarControl/HwCarControl.apk
/hw_product/app/HwDiagnosis/HwDiagnosis.apk
/hw_product/app/VehicleController/VehicleController.apk
/system/app/VehicleAudioServiceHm/VehicleAudioService.apk
/system/app/VehicleController/VehicleController.apk
```

| 管理器类 | 方法（全部无参） | 轮询周期 | 业务用途 |
|---|---|---|---|
| `BatteryManager` | `getInstance()`；`getCapacity()`（Float %）、`getChargingStatus()`（Int）、`getAcGunStatus()`、`getDcGunStatus()`、`getChargingPortLidSwitch()`、`getVehiclePowerMode()` / `getPowerMode()` | 400 ms（枪/盖）；250 ms（功率模式）；500 ms（充电动画） | 充电动画、充电盖/枪插拔音、锁车/解锁音、哨兵联动 |
| `DrivingModeManager` | `getInstance()`；`getDriveMode()`（Int） | 600 ms | `GalaxyScenario` 驾驶模式场景动画（Sport 等） |
| `SpeedManager` / `VehicleSpeedManager`（另有 `hoscockpit.vehicleservice.control.*` 备选） | `getBodySpeed()` / `getVehicleSpeed()` / `getCurrentSpeed()` / `getSpeed()`；也兼容 `getValue()` / `getFloatValue()` / `getIntValue()` 与 `SpeedUnitType` 枚举参数 | 50 ms | 低速行驶音（1.0–30.0 km/h）、驻车校验、歌词/视频安全 |
| `TransmissionManager` / `VehicleTransmissionManager`（同上备选） | `getTransmissionGear()` / `getGearPosition()` / `getGear()`；`unsubscribeTransmissionGear()` | 50 ms | 倒车提示音、P/R/N/D 判定、低速音门控 |
| `LightManager` | `getLeftTurnSignalSwitch` / `getLeftTurnLampSwitchStatus` / `getRightTurnSignalSwitch` / `getRightTurnLampSwitchStatus` + `subscribe*/unsubscribe*` ×4；另有 `getAtmosphereLampStatus` / `getAtmosphereLampSwitch`、`getAtmosphereLampMode`、`getAtmosphereLampBrightness`、`getAtmosphereLampColor`、`getAtmosphereLampMusicRhythmMode` 等取值候选 | 订阅失败 → 100 ms 轮询 → logcat | 转向灯特效/灯语、氛围灯读取 |
| `SteeringWheelManager` | `getRotationAngle()`；`subscribeRotationAngle(callback)`；`unsubscribeRotationAngle()` | 订阅失败 → 100 ms 轮询 → logcat | 方向盘转角驱动歌词/车模随动 |
| `VehicleExtensionManager` | `getCustomProperty(Class,String)` / `getCustomProperty(String)`；`setCustomProperty(String,int[,SetCallback])` 等多签名 | 由 `Ns` 同步调用 | 氛围灯全部状态/控制（见 §4.1） |
| `setcallback.SetCallback` | 动态代理接口：`onError(Integer…)` 等回调（具体方法名运行时打印 `SetCallback.<name>`） | — | 接收车机拒绝设置原因（`车辆拒绝设置：…`） |

**驾驶模式归一化映射**（`AbstractC0094cp.a(int)`）：原始 `1→2`、`2→1`、`3→0`、`5→3`，其它返回 null。logcat 兜底正则：
- `drive\s+mode\s+([0-3])\s*,\s*isEnable\s*=\s*true`（匹配即直接带"已启用"标记）
- `driveMode\s+onChange[^0-9-]{0,80}(-?\d+)`
- `(?:path=.*(?:DRIVINGMODE_MODE_DRIVE_MODE|DriveMode|DrivingMode)|setSignalValue.*DRIVE_MODE|Drivetrain_Transmission_DriveMode)(?![A-Za-z0-9_])[^\r\n]*(?:Read Value|value)\s*[:=]\s*(-?\d+)`

**档位字符串→内部值**（`C0751wn`）：`P`/`PARKING`→1，`N`→2，`R`/`REVERSE`→3，`D`/`DRIVING`→4；数字型 logcat 另有一套 `1→1, 2→3, 3→2, 4→4` 的换位。`EnumC0461nt` 只有三态：`NONE=0, LOW_SPEED=1, REVERSE=2`。

**低/倒车音判定**（`Dk.c()`）：倒车（`G` 为真）且倒车音开关开 → REVERSE 优先；否则未倒车、低速音开、车速 `1.0 ≤ v ≤ 30.0` → LOW_SPEED；否则 NONE。

**直读 API 的硬门槛**：权限清单里的 `ohos.permission.vehicle.ATMOSPHERELAMP_INFO`、`CONTROL_ATMOSPHERELAMP`、`EXTERIOR_LIGHTS_INFO`、`STEERING_WHEEL_INFO`、`BATTERY_INFO`、`VEHICLE_POWER`、`CAR_MOVING_INFO`、`SPEED_INFO`、`READ_VEHICLE_SPEED_INFO`、`READ_VEHICLE_TRANSMISSION_INFO`；以及 `com.huawei.hmsauto.permission.audiocontrol.AUDIO_CONTROL`、`hmi.permission.KEEP_ALIVE`、`com.huawei.permission.provider.baseline`。这些不是普通三方应用默认可拿的权限（需要厂商签名/priv-app/白名单或 adb 特批），所以我们自己落地时务必先探测再依赖。

### 1.2 第二层：系统 Settings / 应用缓存

| 键 | 位置 | 含义 / 用法 |
|---|---|---|
| `pre_ac_gun_status` | `Settings.Global`（Int，默认 -1） | 交流枪状态兜底：`0`=未插，`1..4`=已插，其它=未知（`Ni.C`） |
| `pre_dc_gun_status` | `Settings.Global`（Int，默认 -1） | 直流枪状态兜底：`0`=未插，`1` 或 `4`=已插，其它=未知 |
| `boot_count` | `Settings.Global`（Int） | 冷启动判定之一；取不到时退化用 `(System.currentTimeMillis() - elapsedRealtime) / 60000` 当 bootId（`Wr`） |
| `com.huawei.dte.openecology.theme.wallpaperengine` | `Settings.Secure`（String） | **原厂主题壁纸引擎配置**：JSON `{"className":"…","packageName":"…"}`；`L6` 写前要 `WRITE_SECURE_SETTINGS`，写后回读校验，用于把动态壁纸引擎交给/收回原厂桌面 |
| `vehicle_signal_state` | device-protected SharedPreferences | 持久化 `last_power_mode`(Int)、`last_power_mode_at`、`last_power_mode_event_id`、`last_charging_cover_open`、`last_gun_connected` 等，重启后 10 min 内的陈旧基线会丢弃 |
| `galaxy_charging_animation_settings` | device-protected SharedPreferences | `charging_animation_enabled`(默认 false)、`charging_animation_effect`(0/1/2) |
| `vehicle_light_controller` | app SharedPreferences | `preferred_music_rhythm`(0..3) |
| `ambient_color_cycle` | device-protected SharedPreferences | `enabled`(默认 false)、`interval_seconds`(1..30，默认 5) |
| `galaxy_display_settings` | device-protected SharedPreferences | `remote_legacy_launch`、`oem_remote_map_enabled`、`immersive_remote_screen`、`ambient_light_control_enabled`(默认 true) 等 |
| `galaxy_native_oem_weather_cache` | device-protected SharedPreferences | `oem_snapshot_v1`：Base64 URL 编码的 `oem-weather-v1` 5 行文本（时间戳、温度、condition、location 编码），缓存有效期校验后给待机时钟/天气用 |

**powerMode 语义**：`0` = 休眠/锁车态，非 0 = 活跃/解锁态；`非0→0` 触发锁车音，`0→非0` 触发解锁音；锁车音另有 `Vehicle.Cabin.Door.LockReason` 的 `3` 作为第二证据（去抖/防重放）。熄火后数据 10 分钟内有效，超时丢弃基线。

### 1.3 第三层：logcat 正则池（全部列过一遍）

启动参数：`logcat -b main,system -v threadtime -T 500`（可加 `--regex`）。正则池（`x.Us`、`x.Ys`、`x.AbstractC0094cp`、`x.K3`、`x.T3`）：

| 信号 | 关键正则 / 日志特征 |
|---|---|
| 车速 | `Vehicle\.Body\.Speed,\s*Read Value:\s*([-+]?\d+(?:\.\d+)?)`；`HosautoSpeedController…display onFloatChangeSignal propValue:`；`(?:subscribeBodySpeed\|onBodySpeedChanged)…`；以及 140 字符窗口内 `VehicleBodySpeed/bodySpeed/vehicleSpeed/currentSpeed/displaySpeed/SpeedManager … value\|speed` 的宽匹配 |
| 档位 | `The gear changed, value is\s*(-?\d+)`；`(?:Vehicle\.Drivetrain\.Transmission\.Gear\|TRANSMISSION_TRANSMISSION_GEAR)…(?:Read Value\|value)\s*[:：=]?\s*(-?\d+)`；`\bvehicleInfo\.gear\s*[:=]\s*(-?\d+)`；`(?:gearPosition\s*=\s*\[?\|newGearPosition\s*[:=]\s*)(REVERSE\|DRIVING\|PARKING\|INVALID\|[PRND])`；`HosautoTransmissionGear…`（`C0361ks` 代理另接） |
| 驾驶模式 | 见 §1.1 三条正则 |
| 功率模式 | `Vehicle\.Drivetrain\.PowerMode,\s*Read Value:\s*(\d+)` |
| 电池容量 | `BatteryCapacity\|BATTERY_CAPACITY\|BATTERY_REMAIN_PERCENTAGE`（`K3` 兼容日志） |
| AC/DC 枪 | `(?:AcGunStatus\|AC_GUN_STATUS)…(?:Read Value\|Change Value\|onChange\|onGetValue\|value)\s*[:：=]?\s*(-?\d+)`；`(?:DcGunStatus\|DC_GUN_STATUS)…`；`(?:Vehicle\.Drivetrain\.BatteryManagement\.ChargingInlet\|Drivetrain_BatteryManagement_ChargingInlet)…` |
| 充电口盖 | `(?:Vehicle\.Drivetrain\.BatteryManagement\.ChargingPortLid(?:[._]Switch)?\|BATTERY_CHARGING_PORT_LID_SWITCH)…Read Value\s*[:=]\s*(-?\d+)`；`charging accept signal:\s*BATTERY_CHARGING_PORT_LID_SWITCH\s+value\s*[:=]\s*(-?\d+)` |
| 插枪/枪状态 | `(?:Vehicle\.Drivetrain\.Customized\.BatteryManagement\.PlugStatus\|CUSTOM_Drivetrain_Customized_BatteryManagement_PlugStatus\|Customized_BatteryManagement_PlugStatus\|CHARGING_PLUG_STATUS)…`；`(?:updatePowerValue\s+)?gunStatus(?:\s+onChange)?\s*[:：=]\s*(-?\d+)`；`charging accept signal: …` |
| 门锁 | `Vehicle\.Cabin\.Door\.LockReason,\s*Read Value:\s*(-?\d+)`（`reason=3` 当作锁车） |
| 氛围灯颜色 | `Vehicle\.Cabin\.Lights\.AtmosphereLamp\.Colour,\s*Read Value:\s*(\d+)` |
| 哨兵模式 | `CVMSGuardCallback.*receive event,\s*level\s*=\s*1(?:\D\|$)`；`RemoteControlManager.*sendAlarmEventMsg\s+level\s*=\s*2(?:\D\|$)`；`SentryMode_app[^\r\n]*?eventLevel\s*=\s*(-?\d+)\s*,\s*lastEventLevel\s*=\s*(-?\d+)`；`SentryMode_app[^\r\n]*?openSentryModeDialog\s+entry,\s*2(?:\D\|$)`；`SentryModeState\s+eventLevel\s*=\s*(-?\d+)(?:\D\|$)` |

> 备注：这些日志 tag/格式是原厂 HOS 车控服务打出来的。如果我们车机上某些 tag 不存在，说明该版本车控服务日志格式变了；以 A/B 实测为准。最稳的还是优先走反射直读，logcat 只做兜底。

### 1.4 这套数据对我们 06 的直接价值

- **我们把 `VehicleSignalHub`（信号总线）做成单例**最合适：按上表顺序 `反射订阅 → 轮询(50ms/100ms/250ms/400ms/600ms) → logcat 正则` 三级降级，对外统一吐 `speed/gear/powerMode/driveMode/acGun/dcGun/chargeLid/chargingStatus/capacity/lockReason/turnSignal/steeringAngle/ambientColor/sentryLevel` 的不可变快照 + 变化回调。GalaxyScreen 已经把这套"降级矩阵"验证过了，我们直接抄设计即可，省得每接一个信号写一套。
- 与我们的 SR/3D HMI 最相关的 5 个：`转向灯`（左右 Switch/Staus）、`方向盘转角`、`档位`、`车速`、`驾驶模式`。这些都能驱动我们 3D 车模/灯光/SR 指示。
- `powerMode 0↔非0` + `LockReason` + `充电盖/枪` + `哨兵 eventLevel` 是"迎宾/锁车/补能/守护"四条场景动画的天然触发器，可用来做 06 的迎宾灯语/锁车动画/充电动画/哨兵提示。

---

## 2. 原厂双屏布局的硬数值（对我们 4032×284 最有价值）

### 2.1 远端屏识别：`cluster_panel` 的硬条件

`C0535q4.c()` 遍历 `DisplayManager.getDisplays()`，只保留同时满足：
- `displayId > 0`、`isValid()`、`getState() == 2`（STATE_ON）
- `name.equalsIgnoreCase("cluster_panel")`，且**不是** `Instrument_map`、**不含** `parallel`
- `physicalWidth ≥ 3000`、`240 ≤ physicalHeight < 901`、`width / height ≥ 8.0`
- **必须恰好 1 块**

`d()`（legacy 模式）放宽名字：只要 displayId≠0、on/valid、非 `Instrument_map`、非 parallel、≥3000×240..900、宽高比≥8 即可。

**屏幕评分 `Ni.g(display)`**（`Ni.q(display) = g(display) ≥ 70` 才算"安全屏"）：`cluster_panel` +70、名字带 `cluster` +55、带 `remote` +45；宽≥3000 +35 / ≥1800 +20；宽高比≥8 +35 / ≥4.2 +25 / ≥2.4 +10；高 180..1080 +15；`displayId==1` +15。→ **我们 06 的 4032×284 屏得分 = 70+35+35+15+15 = 170**，稳过 70 分线；4032/284=14.197，也满足宽高比。也就是说这套判定**就是按 06 这块屏写的**（`screen_height` 默认 284 作为所有换算的基线）。

### 2.2 窗口参数与 flags 解码

**GalaxyDisplayActivity 的启动 flags**（`C0535q4`/`RunnableC0469o4`/`RunnableC0436n4` 三处相同）：
- `805371904` = `0x30010000` = `FLAG_ACTIVITY_NEW_TASK | FLAG_ACTIVITY_SINGLE_TOP | FLAG_ACTIVITY_NO_ANIMATION`
- `ActivityOptions.makeBasic().setLaunchDisplayId(displayId)` 随 Intent 一起启动。
- 重拉（`w()`）用 `537067520` = `0x20030000` = `SINGLE_TOP | FLAG_ACTIVITY_REORDER_TO_FRONT | NO_ANIMATION`（把已经在副屏的 Activity 拉到前面，不新建）。

**Activity 窗口**：`addFlags(131072=0x20000)`；`clearFlags(2)`（去 DIM_BEHIND）；`setDimAmount(0)`；`setFormat(-3)`（TRANSLUCENT）；背景透明；`decorView.setSystemUiVisibility(5894=0x1706)`（`LAYOUT_STABLE|HIDE_NAVIGATION|FULLSCREEN|LAYOUT_HIDE_NAVIGATION|LAYOUT_FULLSCREEN|IMMERSIVE_STICKY` 六件套——和我们车机沉浸式三栏是同一套）；根布局两层 `FrameLayout`，`normalViewport` 用 `J()`、WebView 用 `I()` 处理左侧偏移（见 §2.3）。

**全屏 overlay（`v()`，`immersive_remote_screen` 或原厂地图交接/充电动画保留时走这条）**：
```java
Context c = createDisplayContext(display).createWindowContext(2038, null); // 2038 = TYPE_APPLICATION_OVERLAY
WindowManager wm = (WindowManager) c.getSystemService(WindowManager.class);
WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
    mode.getPhysicalWidth(), mode.getPhysicalHeight(),
    2038,          // type
    16779032,      // 0x01000718
    -1);           // PixelFormat.TRANSLUCENT
lp.gravity = 8388659; lp.x = 0; lp.y = 0;
lp.setTitle("GalaxyLyricsFullPanel");
wm.addView(container, lp);
```
`0x01000718` 解码：`FLAG_HARDWARE_ACCELERATED(0x01000000) | FLAG_LAYOUT_IN_SCREEN(0x100) | FLAG_LAYOUT_NO_LIMITS(0x200) | FLAG_LAYOUT_INSET_DECOR(0x400) | FLAG_NOT_FOCUSABLE(0x8) | FLAG_NOT_TOUCHABLE(0x10)` → 硬件加速、全屏无边、**不拿焦点、不拦触摸**。失败则 `removeViewImmediate` 回退 Activity 窗口并记 `overlay_attach_failed`。
- 启动前还要检查 `Settings.canDrawOverlays(this)`；没有悬浮窗权限直接回退 Activity 窗口（`full-panel overlay permission missing; using Activity window`）。
- `createWindowContext(2038, null)` 要求 API ≥ 30（Android 11+），并校验 `Ni.i(context) == displayId` 防窗口上下文被解析回主屏（`full-panel window context resolved away from remote display`）。

**GalaxyDisplayActivity 的 Manifest 保护**：`exported="true"` + `android:permission="android.permission.DUMP"`，`taskAffinity=".cluster"`、`excludeFromRecents`、`singleTop`、`screenOrientation="landscape"`。→ 意义：**只有 shell（持有 DUMP）或系统能直接 `am start` 它**。我们在 06 上可以直接 `adb shell am start --display 1 -n com.example.galaxylyrics/.ui.GalaxyDisplayActivity` 试（若已装该 app），但它内部还会校验 `P3.c.b()` 与授权，不一定能绕过。

### 2.3 视口偏移三态（决定歌词/画面从哪一列开始）

`GalaxyDisplayActivity.H()` / `C0849zm.l(display)`：

| 状态 | 条件（`C0209g6`） | 左侧排除宽度 `H`（px） |
|---|---|---|
| ① 原厂地图共存 | `oem_remote_map_enabled=true`（以及充电动画"保留原厂地图"过渡态） | `AbstractC0780xj.B(ctx, w, h)` |
| ② 沉浸副屏 | `immersive_remote_screen=true`（或无 OEM 地图） | `0` |
| ③ 默认全屏 | 其它 | `AbstractC0780xj.t(ctx, w, h)` |

**默认 `t()` 公式**（要求 w≥3000、240≤h<901、宽高比≥4.2）：
```
marginStart = clamp(int(h * 3.669014), int(0.18*w), min(w-1400, int(0.36*w)))
```
4032×284 代入：`int(284*3.669014)=1041`，下界 `725`，上界 `min(2632, 1451)=1451` → **H = 1041 px**；WebView 可用区域 = `x∈[1041, 4032]`（宽 2991 px）。

**OEM 地图共存 `B()` 公式**（会先尝试跨包读原厂 dimen）：
```java
Resources res = ctx.createPackageContext("com.avatr.ivi.remotescreen", 2 /*CONTEXT_IGNORE_SECURITY*/).getResources();
int marginStart = getDimension("base_map_layout_margin_start", 默认 t());
int mapWidth    = getDimension("base_map_layout_width", 默认 int(h*3.2042253));
int H = clamp(marginStart + mapWidth - int(h*0.5633803), 0, w-1);
```
- 所有 dimen 都会用原厂 `screen_height`（缺失时默认 284）按 `px * 当前屏高 / screen_height` 缩放（`AbstractC0780xj.E`）。
- 4032×284 的默认常数：`h*3.2042253 = 909`（原厂地图宽）、`h*0.5633803 = 160`（让位重叠）、`H=1041` 反推 `marginStart=292`。即**原厂地图约占 x=292..1201，星河屏内容从 H≈1041 起并压在它的 160 px 淡出区上，右边约 2991 px 归歌词/卡片**。
- 另有 `card_layout_margin_left` 作为 fallback 名之一。
- **对我们 06 的直接用法**：我们完全可以在自己的车机 HMI 里 `createPackageContext("com.avatr.ivi.remotescreen", CONTEXT_IGNORE_SECURITY)` 直接读这 4 个 dimen，拿到原厂实车精确布局（省得猜 1041 是否在当前版本/主题下变化）；并把右侧内容的安全起点放在 `H`。若读权限被 SELinux 拦（`createPackageContext` 抛 SecurityException/NameNotFoundException），退回 `t()` 的 1041（或我们实测的 06 数值）。

### 2.4 原生叠层 `NativeLyricsHost` 的安全区（正确版）

`layout()` 用 `web.getWidth()`/`getHeight()` 与 JS 传入的 `safeLeft, physicalWidth, physicalHeight, oemMap`：
```
excludedPx = ceil((safeLeft + (oemMap ? round(physicalHeight * 0.5633803) : 0)) * webWidth / physicalWidth);
if (excludedPx >= webWidth) -> 隐藏;
else viewport = { visible, left=excludedPx, width=webWidth-excludedPx }
```
即 `oemMap` 时**左侧再让 160 px**（284 高下）。`onArtwork` 解码 ≤4 MB、长边 >512 则 2 倍降采样；`C0675ud` 是画在 `webView.getOverlay()` 上的自定义 View（Canvas/Paint/Typeface），透明、`clickable=false/focusable=false`，由 `postOnAnimation` 自驱动（66 ms 重排/200 ms 可见性重试/200 ms 无状态隐藏）。

### 2.5 displayPolicy 现代路线的完整时序（补前报告）

1. `P3.c.b()` 若为真（充电动画活跃/探测中）或授权无效 → 不启动。
2. 已有一个 cluster Activity → 直接前置；3000 ms 冷却期内不重拉；上次失败还没到 `j`（退避时间）→ 跳过。
3. 找到唯一 `cluster_panel` → generation++ → 投递 `RunnableC0469o4` 到单线程 executor。
4. 子线程 `ProcessBuilder` 执行 `dumpsys hwIviManager displayPolicy disable`，必须读到返回里包含 `"Displays Policy disable"` 类确认（`C0454nm` 有 exit/timeout/stderr 三字段）。
5. `ActivityOptions.makeBasic().setLaunchDisplayId(displayId)` + flags `0x30010000` 启动 `GalaxyDisplayActivity`。
6. 首帧回调后才 `dumpsys hwIviManager displayPolicy enable`；若失败再重试一次（`displayPolicy restore attempt failed generation=…; retrying once`）。
7. 首帧超时/失败 → keeper（`RunnableC0436n4`）保持 disable 状态重试 Activity；还不行 → Presentation（`C0343ka`）回退；最终不行 → 放弃并恢复。
8. `remote_legacy_launch=true` → 不做 disable/enable，直接 `setLaunchDisplayId` 启动（它假定原厂允许）。

**我们落地的关键疑问**：`dumpsys` 从 app uid 调需要 `android.permission.DUMP`；这个 APK 的 manifest 并没有声明 DUMP（只有 GalaxyDisplayActivity 用 DUMP 保护导出），它却能跑 `dumpsys hwIviManager`——说明它靠的是车机 ROM 对该应用的权限放行/自定义白名单，或它在 06 上是被系统签过名的应用。**我们的自制 HMI 不一定有同样待遇**，所以这条路线要在实车先做只读验证：`adb shell dumpsys hwIviManager displayPolicy` 看是否存在；再从我们的 app 进程 `Runtime.exec("dumpsys hwIviManager displayPolicy")` 看返回（大概率被 SecurityException 拒）；若拒则维持我们已有的 `adb shell am display move-stack <rootTaskId> 1` 或后续做 shell 侧 helper。不要直接让 HMI 调 disable 以免恢复不了：一旦 disable 后进程被杀，能恢复原厂显示策略的只有 `dumpsys ... enable` 或重启。

---

## 3. 音频 / 麦克风 / 氛围灯 全链路（我们 DSP、多音区最有用）

### 3.1 氛围灯：完整可调用面 + 64 色盘

`x.Ns` 同时持 `LightManager` 与 `VehicleExtensionManager`，设值前先调用 `e()` 确保氛围灯电源开（读 `Cabin_Customized_Lights_AtmosphereLamp_State`，0 则 `setAtmosphereLampStatus(true)` / `setAtmosphereLampSwitch(1)` / `setCustomProperty(...,1)`）。`SetCallback` 代理拿到 `onError` 时记 `车辆拒绝设置：…`，`c()` 返回 false 抛 `车辆未接受该灯光控制命令`。

| 功能 | 首选（custom property，读/写） | fallback（LightManager 方法） | 值域 |
|---|---|---|---|
| 总开关/状态 | `Cabin_Customized_Lights_AtmosphereLamp_State` | `getAtmosphereLampStatus` / `getAtmosphereLampSwitch`；`setAtmosphereLampStatus(bool)` / `setAtmosphereLampSwitch(int)` | 0..2 |
| 模式/灯效 | `Cabin_Customized_Lights_AtmosphereLamp_Mode` | `getAtmosphereLampMode` / `getLightsAtmosphereLampMode`；`setLightsAtmosphereLampMode` / `setAtmosphereLampMode` | 1,2,3（`Ns.k`） |
| 主题色模式 | `Cabin_Customized_Lights_AtmosphereLamp_ThemeModeSwitch` | `setAtmosphereLampColorModeSelect` / `setAtmosphereLampColorMode` | 0/1 |
| 颜色（索引） | `Cabin_Lights_AtmosphereLamp_Colour` | `getAtmosphereLampColour` / `getAtmosphereLampColor`；`setAtmosphereLampColour` / `setAtmosphereLampColor` | **1..64**（65 非法），0 表示不变/关闭；读回 0..64 |
| 亮度 | — | `getAtmosphereLampBrightness` / `getAtmosphereLampBrightnessLevel`；`setAtmosphereLampBrightness` / `setAtmosphereLampBrightnessLevel` | 1..10；兼容 11..100 时按 `/10` 归一成 1..10 |
| 音乐律动模式 | `Cabin_Customized_Lights_AtmosphereLamp_MusicRhythmMode`、`Cabin_Lights_AtmosphereLamp_MusicRhythm`、`Cabin_Customized_Lights_AtmosphereLamp_MusicRhythmEnable` | `getAtmosphereLampSyncedToMusicMode` / `getAtmosphereLampMusicRhythmMode`；`setAtmosphereLampSyncedToMusicMode` / `setAtmosphereLampMusicRhythmMode`；`setAtmosphereLampSyncedToMusicSwitch` / `setAtmosphereLampMusicRhythmSwitch` | 0..3 |
| 定时换色 | `ambient_color_cycle.enabled`, `interval_seconds` | 后台 `ScheduledThreadPoolExecutor` 每 N 秒（1..30）推下一个色号 | 默认关/5s |

**64 色号 → hex 对照（`AbstractC0164es.d` 原样）**：

```
 1 #004BFC   2 #4648F3   3 #7242E2   4 #953BCC   5 #AC35B9   6 #BE2FA7   7 #CC2996   8 #D92384
 9 #EA1863  10 #F4104A  11 #FC0423  12 #FF0000  13 #FF2500  14 #FF5300  15 #FF7100  16 #F88A00
17 #EDA000  18 #DFB400  19 #FFFF00  20 #AADC00  21 #86EC00  22 #46FA00  23 #00FF00  24 #00FC31
25 #00F163  26 #00E580  27 #00D997  28 #00CBAA  29 #00BDBB  30 #00ACCA  31 #0099D8  32 #0083E6
33 #0066F3  34 #005AF7  35 #6E6DE4  36 #8E67D2  37 #A261C2  38 #B25DB2  39 #BF58A4  40 #C95495
41 #D25186  42 #D94D77  43 #E04A67  44 #E64755  45 #EA5851  46 #E96E55  47 #E68258  48 #DF955B
49 #D6A55D  50 #FDF07E  51 #F7F77F  52 #ADCD62  53 #95DB64  54 #73E865  55 #51ED6E  56 #50E483
57 #4FDB95  58 #4FD1A4  59 #4EC6B2  60 #4EBBBE  61 #4DAECA  62 #4CA1D5  63 #4C97DC  64 #FFFFFF
```

**想法**：我们 3D HMI 的"专辑封面主色 → 氛围灯"可以直接把封面取色后映射到这 64 个色号里最近的一个，再走 `setAtmosphereLampColour(code)`；HMI 里的环境色/仪表高亮也用同一个色号，就能做到车机界面 ↔ 实车氛围灯完全同色（或直接用 `AbstractC0164es.a(code)` 的 rgb 回调来让歌词发光颜色跟着实车氛围灯走）。`vehicle_light_controller.preferred_music_rhythm` 存"用户偏好的律动档位"，每次发色后自动重新套用，避免设色把律动顶掉。

### 3.2 外放/多音区：锁车音、车外音效、无麦 K 歌

**核心类**：`com.huawei.hosauto.audio.audiozone.MultiZoneManager`、`com.huawei.hosauto.audio.audiopolicy.MultiZonePolicyManager`、`com.huawei.hmsauto.audiocontrol.*`、`com.huawei.hmsauto.audiocontrol.ipc.IAudioControlService`。

| 接口 | 签名/用法 | 说明 |
|---|---|---|
| `MultiZoneManager.getTargetAudioZoneByDisplayId(int displayId)` | 静态，传 `0` 得主屏默认音区 id（`w`） | 失败/返回异常 → 负数 |
| `MultiZoneManager.getOutCarAudioZoneId()` | 静态，得车外音区 id（`f7x`） | 车机未返回 → 抛 `车机未返回车外音区` |
| `MultiZonePolicyManager.audioZoneSwitch(int,int,String,int)` | 切音区：`E()` 传 `(w, f7x, 包名, Process.myUid())`；`D()` 恢复时传 `(f7x, w, 包名, uid)` | 需 `MODIFY_AUDIO_ROUTING` 等权限；切完播放结束必须恢复 |
| `AudioManager.getDevices(2)` | 找 `type == 21` 且 `address == "bus301_external_emergency"`（A5 集合还有 `bus302_external_system`） | 车外扬声器总线；找到后 `AudioRouting.setPreferredDevice(device)` 生效才播 |
| 外放播放属性 | `new AudioAttributes.Builder().setUsage(13).setContentType(4).build()`（`USAGE_ASSISTANCE_SONIFICATION` / `CONTENT_TYPE_SONIFICATION`）；`AudioFocusRequest.Builder(3).setWillPauseWhenDucked(false)`（`GAIN_TRANSIENT_MAY_DUCK`） | 锁车音/车外音效通用；喊话用 `Builder(4)`（`GAIN_TRANSIENT_EXCLUSIVE`）、`setWillPauseWhenDucked(true)` |
| 原厂锁车音静音 | `com.huawei.hmsauto.audiocontrol.basic.RdaLockedSoundManager.setLockSoundEnable(0)` | 失败有 `setLockSoundEnable(0) rejected: <retCode/retMessage>`；同类还有 `LockedMusicManager.getLockedMusicInfo/getPresetFilePath/getName/setLockedMusic`、`common.feature.LockedMusic`（反射构造/设字段写自定义锁车音） |
| 外部音效模式 | `com.huawei.hmsauto.audiocontrol.advanced.ExternalSoundManager` 或 `AudioControlManagerAdvanced.setExternalSoundPlayMode(…)` | `C0191fl` 逐级找 |
| 多区/音效 IPC | `SysAbilityManager.getSysAbility(4551)` → proxy `sendRequest(53, in, reply, MessageOption(0))` | 详见 §3.3 |

**业务时序**（锁车音 `Dk`）：`setLockSoundEnable(0)` 静音原厂锁车音 → 切音区 `audioZoneSwitch(w→f7x)` → 优先路由到 `bus301_external_emergency` → 播 `assets/sounds/sound_lock.wav`（或用户自定义）→ `audioZoneSwitch(f7x→w)` 恢复 → 释放 focus。路由/播放失败按 `Dk.N = {500, 1500, 3000, 6000} ms` 退避、最多 4 次重试（`lock sound route retry=n delayMs=…`）；其它关键提示音重试档位为 `A5.b = {3000, 10000, 30000, 120000, 300000} ms`；有 `critical sound active` 时锁车音 deferred。车外音效资源：`charge_cover_open/close.mp3`、`charge_gun_connect/disconnect.mp3`、`sound_daoche.mp3`（倒车）、`sound_sentry.wav`（哨兵）、`sound_lock.mp3`、`sound_unlock.wav`；喊话内置 `wo_ta_ma_lai_la.wav`、`baicai_dui_wo_xiao.wav`、`gei_wo_ca_pixie.wav`、`wo_yao_yan_pai.wav`、`xiao_hei_zi_ni_gan_ma.wav` 等（含 README.txt）。

**想法**：我们 25 扬声器 7.1.4 如果要"车外音效/锁车音"，这套就是清晰的参考：先查 `getDevices(2)` 里有没有 type 21 的 external bus 和对应 address；再查 `MultiZoneManager` 两方法是否返回正数。注意 `audioZoneSwitch` 的第一个参数顺序在代码里观察为"先 w 后 f7x 切到外放、先 f7x 后 w 恢复"，实测时不要照抄名字，直接以"切换前 getRoutedDevice 是车内、切换后是车外"为准。

### 3.3 Harmony SA 4551 / request 53（解除 USB 麦克风限制）

```java
Class<?> samgr = Class.forName("ohos.sysability.samgr.SysAbilityManager", true, ctx.getClassLoader());
Object proxy = samgr.getMethod("getSysAbility", int.class).invoke(null, 4551);
Class<?> parcel = Class.forName("ohos.rpc.MessageParcel", true, ctx.getClassLoader());
Class<?> option = Class.forName("ohos.rpc.MessageOption", true, ctx.getClassLoader());
Object in = parcel.getMethod("obtain").invoke(null);
Object out = parcel.getMethod("obtain").invoke(null);
Object opt = option.getConstructor(int.class).newInstance(0);
// 写接口 token + int 开关
parcel.getMethod("writeInterfaceToken", String.class).invoke(in, "com.huawei.hmsauto.audiocontrol.ipc.IAudioControlService");
parcel.getMethod("writeInt", int.class).invoke(in, enable ? 1 : 0);
proxy.getClass().getMethod("sendRequest", int.class, parcel, parcel, option)
     .invoke(proxy, 53, in, out, opt);
parcel.getMethod("readException").invoke(out);
int ret = (Integer) parcel.getMethod("readInt").invoke(out);   // ret != 0 视为成功，==0 抛"车机拒绝切换"
```
失败回退 `KaraokeManager.getInstance().setKaraokeStreamSwitch(boolean)` 或 `AudioControlManagerAdvanced`，再失败提示。成功后写 `usb_microphone_restriction.restriction_removed=true`。日志 tag `GalaxyUsbMicrophone` / `GalaxyOutsideHms` / `GalaxyOutsideRoute`。这就是它"无麦 K 歌 / 去除 USB 麦克风限制"的底牌；普通用户 UI 上是给 K 歌场景用的，不是给外设调试的。

### 3.4 喊话/无麦 K 歌录音端

`Pk`：
- `AudioManager.getDevices(1)`（INPUTS）里找 `type == 15`（`TYPE_BUILTIN_MIC`）且 `address` 包含 `"bottom"` 的设备（主驾/底部麦克风）。
- `AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION=7, sampleRate, CHANNEL_IN_MONO=16, ENCODING_PCM_16BIT=2, bufferSize)`；优先 16000 Hz + 选中的设备，失败退 8000 Hz 不限设备；`setPreferredDevice(mic)` 被拒会抛 `主驾麦克风拒绝指定路由`。
- `AudioEffect`：`AcousticEchoCanceler.create(audioSessionId)` + `NoiseSuppressor.create(audioSessionId)`，打开后校验 `getEnabled()`，未生效则停喊话防啸叫；`outside_live_talk.volume_gain` 允许 0.2–3.0 倍（默认 1.0）。
- 使用 `AudioFocusRequest.Builder(4)`（transient exclusive）并 `setWillPauseWhenDucked(true)`。
**对我们的用法**：做车内语音助手/录音时，主驾麦克风可按 `type 15 + address contains "bottom"` 选设备（比默认听筒/阵列更准）；AEC+NS 的用法也可复用，但要注意与我们的 25 扬声器播放同时开时的回路增益，`volume_gain` 上限 3.0 会啸叫。

---

## 4. 歌词/视觉引擎与媒体识别补遗

### 4.1 歌词渲染：开源 Folia/Lumière + 4 个自研 Canvas 引擎

`assets/mineradio/` 下是两套东西：
- **Folia 移植**（AGPL-3.0）：`folia/folia.iife.js`（1.47 MB）+ `folia/SOURCE.zip`（4.2 MB 完整源码）+ BUILD.json；upstream `https://github.com/chthollyphile/folia-major`，commit `8e8320ad316973f662a60e1eb73c20541547330b`；`NOTICE.md` 写有 6 个 renderer：classic/cadenza/fume/cappella/tilt/diorama（移除 id 5 和 10）；由 `kinetic-lyrics.js` facade 调用。
- **Lumière 移植**（AGPL-3.0）：`folia-lumiere/lumiere.iife.js`（1.09 MB）+ SOURCE.zip + NOTICE.md；只取 `lumiere/text/** + lumiere/light/** + scene/program`；运行时依赖 pixi.js 8.21.0（MIT）、@chenglou/pretext 0.0.9；`lumiere-lyrics.js` facade 调用，全局 `GalaxyLumierePort`。
- **法务红线**：AGPL-3.0 是强 copyleft；带 `SOURCE.zip` 是合规但**不能直接塞进我们闭源 HMI 交付**，只能读它的算法/参数思想，或自己按公开资料重写。要商用/闭源就别复制代码或 bundle。
- **自研 4 个**：`spatial-lyrics.js`（空间环绕歌词，含 `ease = t*t*(3-2t)` 缓动；21 KB）、`typographic-lyrics.js`（排版歌词，43 KB，默认字体 `"HarmonyOS Sans SC","Noto Sans SC","Microsoft YaHei"`，默认色 `[142,234,255]`）、`star-ring-lyrics.js`（星环歌词，16 KB，`LAYER_COUNTS=[186,168,154,142,128]` 五层粒子）、`star-ring-background.js`（星环背景，38 KB，`COUNTS=[2300,1900,2000]`、`BURST_COUNT=720`、6 个流星起点、多层轨道）；另有 `desktop-lyrics.html`（56 KB，CSS 变量 `--lyric-primary:#f6fdff; --lyric-secondary:#a8f6ff; --lyric-highlight:#fff0b8; --lyric-glow:#9cffdf; --lyric-letter-spacing:0; --lyric-edge-width:92px` 等）、`charging-liquid.js`（9 KB，**可直接拿的 THREE 着色器**：`PWR liquid renderer`，只需外部传入 THREE renderer，不自己创 WebGL 上下文/循环；顶点着色器 `vUv` 映射，片元着色器做"缓慢流动的液面边缘 + 一个白色脉冲穿过绿色主体"）、`charging-wallpaper.js`（2D canvas 充电壁纸，按 type/percent/focusX/Y 重绘）、`standby-clock-weather.js`（待机时钟/天气，`Intl.DateTimeFormat('zh-CN', {hour:'2-digit',minute:'2-digit',hour12:false})`）、`song-info-card.js`（歌名卡片，`width:clamp(228px,12vw,348px)`、右侧 `right:clamp(14px,1vw,36px)`）、`wallpaper.html`。
- **想法**：我们的 3D 车机 HMI 已经有 THREE.js r160 口径；`charging-liquid.js` 这种"调用方传 renderer，只提供材质/shader"的写法可以直接融入我们的充电/能量流场景，且不抢主循环。`star-ring-lyrics` 的 5 层粒子计数与 `star-ring-background` 的 3 条 2300/1900/2000 轨道数可以作为我们"轻量 Canvas 粒子层"性能预算参考。

### 4.2 媒体识别 & 歌词源

- `Zg` 用包名/标签关键字判定媒体类型：
  - 音乐：`qqmusic, qq.music, qishui, netease, cloudmusic, kugou, kuwo, spotify, applemusic, amazonmusic, hifiman, ximalaya, ting.android, musicplayer, music`
  - 视频：`douyin, tiktok, bilibili, iqiyi, youku, tencentvideo, kuaishou, youtube, netflix, video, videoplayer, wallpaper, gallery, camera, shortvideo, mediaplayer`
  视频类遇到前台时歌词行为不同（截图/隐藏），我们自己的"你正在放视频"判断可直接用这份词表。
- 歌词源（`C0384li` 等）：
  - 酷我：搜索 `https://search.kuwo.cn/r.s?all=<q>&ft=music&itemset=web_2013&client=kt&pn=0&rn=10&rformat=json&encoding=utf8`（Referer `https://www.kuwo.cn/`）；歌词 `https://m.kuwo.cn/newh5/singles/songinfoandlrc?musicId=<id>`。
  - 网易云：搜索 `POST https://music.163.com/api/search/get/web`，body `s=<q>&type=1&limit=10&offset=0`；歌词 `https://music.163.com/api/song/lyric?id=<id>&lv=-1&kv=-1&tv=-1&yv=-1&rv=-1`；Referer `https://music.163.com/`。
  - 汽水：`https://api.qishui.com/luna/pc/search/track?q=<q>&cursor=0&search_method=input&aid=386088&device_platform=web&channel=pc_web`（Referer `https://www.qishui.com/`）。
  - QQ 音乐：`c.y.qq.com/soso/fcgi-bin/client_search_cp?p=1&n=10&w=<q>`、`c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=`、`c.y.qq.com/qqmusic/fcgi-bin/lyric_download.fcg`、`y.qq.com`。
  - 酷狗：`songsearch.kugou.com`、`lyrics.kugou.com`、`www.kugou.com`。
  - lrclib：`https://lrclib.net/api/search?track_name=`。
- 非日志歌词（`non_log_lyrics_enabled`）：用通知监听/媒体会话而非日志抓播放状态；`lyric_source_v2` 选择歌词源。我们做"歌词卡片"时这套接口和 Referer 头就是现成参考。

### 4.3 内存清理白名单（一个可能误伤我们的坑）

`AbstractC0098ct`：用 `KILL_BACKGROUND_PROCESSES` 清 `importance >= 400` 的进程，并遍历已安装应用清非持久化后台包；白名单**前缀匹配**：`android, com.android.systemui, com.android.bluetooth, com.android.phone, com.android.providers., com.android.settings, com.android.networkstack, com.android.inputmethod, com.android.webview, com.google.android.webview, com.huawei., com.avatr., hos., ohos., com.yinwang., com.hihonor., com.autonavi., com.baidu.baidumap, com.baidu.navi, com.tencent.wecar`；另外**含 `dvr/camera/navi/map` 字样的一律保护**；正在放音乐时保护 `qqmusic/cloudmusic/kugou/kuwo/spotify/ximalaya/music` 关键字包；缓存清理只清 `font_web, pet_web, sound_web, network_wallpaper, lan_upload, http_cache, image_manager_disk_cache, font_zip_*, upload_*` 且 3 分钟前的文件。**风险**：如果我们的自研 HMI 包里不含 `com.avatr.` / `hos.` / `ohos.` 前缀，且进程 importance≥400 又不在白名单，它一键清理时会试图 kill 我们的进程。所以要么我们的包名/进程名放进被保护前缀（比如反域名叫 `com.avatr.xxx` 或 `hos.xxx`），要么实车别与它同开内存清理，或者用高优先级前台服务保住 importance<400。

---

## 5. 对 06 的后续想法（按投入产出比排序）

1. **做一个 `VehicleSignalHub`（只读）**：复制 §1 的三级降级；先只接 `BatteryManager`（充电/枪/盖/powerMode）→ `DrivingModeManager` → `Speed/Transmission` → `Light/Steering`。这是 3D 车模、SR、迎宾/充电/哨兵动画的共同底座。
2. **氛围灯同步（64 色表）**：封面取色 → 最近色号 → `LightManager`/`VehicleExtensionManager`；把 HMI 环境色与实车氛围灯绑定。先在 06 上 `probe` 这两个类/方法是否存在 + `ohos.permission.vehicle.ATMOSPHERELAMP_INFO`/`CONTROL_ATMOSPHERELAMP` 能否授权。
3. **外放音效 Demo**：查 `AudioManager.getDevices(2)` 是否含 `type 21 / bus301_external_emergency`；用 `MultiZoneManager` 的 `getTargetAudioZoneByDisplayId(0)`、`getOutCarAudioZoneId()`；如果通，就做锁车/充电/倒车提示音，并记着用 `audioZoneSwitch` 来回切、播完即恢复。
4. **麦克风/语音助手**：`type 15 + address contains "bottom"` 选主驾麦 + `VOICE_COMMUNICATION` + AEC/NS 的配方，直接搬进我们的语音/录音模块；`SA 4551/53` 先只做"读 1 次不写"的探测，避免影响原车 K 歌状态。
5. **副屏布局数值直接读原厂包**：`createPackageContext("com.avatr.ivi.remotescreen", 2).getResources()` 读 `base_map_layout_margin_start / base_map_layout_width / card_layout_margin_left / screen_height`；用它替代我们硬编码的 1041，做"原厂地图在左、我们的内容在右"的共存模式；同时在 UI 上提供"全屏/右侧让位/带 OEM 地图"3 档（对应 `immersive_remote_screen` / `oem_remote_map_enabled`）。
6. **displayPolicy 只读探针**：先只在 adb shell 里 `dumpsys hwIviManager displayPolicy` 看输出是否存在、格式是什么；只有确认存在且我们有办法恢复（或只是拿来做实验）时才考虑 disable/enable 窗口期，不在日常 HMI 里自动调。
7. **轻量视觉件**：`charging-liquid.js` 的 shader 思路用于我们的 3D 充电流体/能量条；`star-ring-lyrics.js` 的 5 层 Canvas 粒子做歌词高亮/音频可视化，不依赖 WebGL；别搬 AGPL 的 folia 源码。
8. **歌词/媒体源**：`Zg` 的包名关键词表用于"当前是音乐/视频"判断；酷我/网易/汽水/QQ 的 URL 模板抄接口结构（实际用要处理版权/风控/Referer，优先用官方 SDK 或本地文件）。

---

## 6. 实车 / 模拟器探针清单（只读优先，能回滚）

```bash
# 0. 基础屏幕（确认 4032x284 cluster_panel 与 displayId）
adb shell dumpsys display | grep -E "DisplayDeviceInfo|mDisplayId|cluster_panel|real [0-9]+ x [0-9]+|current [0-9]+ x [0-9]+" | head -40

# 1. 原厂显示策略（只读）
adb shell dumpsys hwIviManager displayPolicy

# 2. 原厂 hud/车控包与权限
adb shell pm list packages | grep -E "avatr|huawei.*(car|vehicle|audio|diagnosis)|galaxylyrics"
adb shell pm list permissions | grep -E "ohos.permission.vehicle|hmsauto.permission.audiocontrol|hmi.permission.KEEP_ALIVE"
adb shell ls -l /hw_product/app/HwCarControl/HwCarControl.apk /hw_product/app/HwDiagnosis/HwDiagnosis.apk /hw_product/app/VehicleController/VehicleController.apk /system/app/VehicleAudioServiceHm/VehicleAudioService.apk 2>&1

# 3. 充电枪设置键（只读）
adb shell settings get global pre_ac_gun_status
adb shell settings get global pre_dc_gun_status
adb shell settings get global boot_count
adb shell settings get secure com.huawei.dte.openecology.theme.wallpaperengine

# 4. 原厂 remotescreen dimens（若已装；用 app_process 或直接在车机上写 5 行 probe，见下）
# 5. logcat 现网格式（确认哪些信号真的在打）
adb shell "logcat -b main,system -v threadtime -d -T 500 | grep -E 'Vehicle\.Body\.Speed|The gear changed|DRIVE_MODE|DriveMode|PowerMode|AcGunStatus|DcGunStatus|ChargingPortLid|LockReason|AtmosphereLamp|SentryMode|CVMSGuard|RemoteControlManager' | head -40"

# 6. 若已装 GalaxyScreen：用 shell（有 DUMP）直接拉它的副屏 Activity 试试（仅实验，先确保可恢复）
adb shell am start --user 12 --display 1 -n com.example.galaxylyrics/com.example.galaxylyrics.ui.GalaxyDisplayActivity
adb shell dumpsys activity activities | grep -E "galaxylyrics|GalaxyDisplayActivity" | head
```

**Java 反射 probe（车机 app 进程里跑，先只 `get` 不 `set`）**：
```java
String pkg = "com.avatr.ivi.remotescreen"; // 依次换 com.huawei.hwcarcontrol / hwcarcontrolservice / ivi.hmi.vehiclecontroller
Context pc = createPackageContext(pkg, CONTEXT_INCLUDE_CODE | CONTEXT_IGNORE_SECURITY);
ClassLoader cl = pc.getClassLoader();
for (String cn : new String[]{
  "com.huawei.hosauto.vehiclecontrol.BatteryManager",
  "com.huawei.hosauto.vehiclecontrol.DrivingModeManager",
  "com.huawei.hosauto.vehiclecontrol.SpeedManager",
  "com.huawei.hosauto.vehiclecontrol.VehicleSpeedManager",
  "com.huawei.hosauto.vehiclecontrol.TransmissionManager",
  "com.huawei.hosauto.vehiclecontrol.LightManager",
  "com.huawei.hosauto.vehiclecontrol.SteeringWheelManager",
  "com.huawei.hosauto.vehiclecontrol.VehicleExtensionManager"}) {
  try { Class<?> c = cl.loadClass(cn); Log.i("Probe", cn+" OK "+c.getDeclaredMethods().length); }
  catch (Throwable t) { Log.i("Probe", cn+" NO: "+t); }
}
```
- 电池：`BatteryManager.getInstance().getCapacity()/getChargingStatus()/getAcGunStatus()/getDcGunStatus()/getChargingPortLidSwitch()/getVehiclePowerMode()`；
- 驾驶模式：`DrivingModeManager.getInstance().getDriveMode()`；
- 车控：`LightManager.getInstance().getLeftTurnSignalSwitch()`；`SteeringWheelManager.getInstance().getRotationAngle()`；
- 屏幕资源：`createPackageContext("com.avatr.ivi.remotescreen", 2).getResources().getIdentifier("base_map_layout_margin_start","dimen",pkg)` 打印 `getDimensionPixelSize` 与 `screen_height`；
- 音频：`AudioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)` 打出每个 `type/address/id`，看有没有 `21 / bus301_external_emergency`；`Class.forName("com.huawei.hosauto.audio.audiozone.MultiZoneManager").getMethod("getOutCarAudioZoneId").invoke(null)`；`MultiZonePolicyManager.audioZoneSwitch` 只做 `getDeclaredMethod` 存在性检查，不调用。

**风险提示（必须遵守）**：
- 不要对 `MultiZonePolicyManager.audioZoneSwitch` 连续试错；每次切了必须 `finally` 恢复（原对照代码即 `D()`）。
- 不要动 `RdaLockedSoundManager.setLockSoundEnable(0)` 除非确定退出前会恢复 `1`，否则原厂锁车音被静音后可能"没声音"。
- `dumpsys ... displayPolicy disable` 是全局显示策略开关，没有确认恢复手段前不要在我们的 HMI 里调用。
- `Settings.Secure` 的 wallpaperengine 写入会影响原厂桌面动态壁纸，写完要回读校验并在退出时清空。
- 我们的包若不在内存清理白名单中，避免与 GalaxyScreen 同时常驻大量后台进程。

---

## 7. 结论

星河屏 v5 对 06 的参考价值不在 UI，而在它替我们做完了"**HOS 车控信号 → 降级链**"与"**原厂双屏布局 → 让位换算**"的实车验证：4032×284、宽高比 14.2、得分 170、左侧让位 1041 px（OEM 模式 160 px 重叠）、`WindowContext(2038)` 全屏不拦触摸、0x1706 沉浸六件套、原生 overlay 绘制、64 色氛围灯表、外放总线 `bus301_external_emergency`、多音区切换以及 `SA 4551/53`。这些都可以拆成我们自己的 `VehicleSignalHub` / `AmbientLightKit` / `ExternalSoundKit` / `RemotePanelLayout` 四个只读 probe 逐项在 06 上验证，通过一项落一项。
#（注：内容由AI生成）

