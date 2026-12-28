---
id: guangmu-beta2-lyrics-fonts-navi
title: 光幕座舱 v1.0.0-beta2 增量：光幕歌词三风格、中控全屏拆字、9 套字体与导航距离平滑
module: general
type: reference
tags: [光幕座舱, v1.0.0-beta2, RemoteCastMode, RemoteLyricStyle, 光幕歌词, 天际幻彩, 极光光幕, 星河流光, ConsoleLyricActivity, 避让地图, 字体, HorizonRemoteNaviOverlay]
summary: 光幕座舱 beta2 增量拆解：远端屏新增主题/歌词双投送模式、3 套歌词舞台（天际幻彩/极光光幕/星河流光）、中控全屏拆字、避让地图羽化切口；字体 4→10 项；导航叠加层新增 ElasticDistance + DisplayDistanceFilter 距离稳定化。
source: 光幕座舱 v1.0.0-beta2 增量拆解 2026-12-28
status: ready
created: 2026-12-28
updated: 2026-12-28
files: [content/files/general/20261228/光幕座舱v1.0.0-beta2_增量拆解_20261228.md]
---

## 1. 先回答：Gitee 仓库里没有源码

- `https://gitee.com/cloudslook/avatr-horizon` 只有 `README.md`、`LICENSE`（MulanPSL-2.0）、`docs/INSTALL.md`、`releases/v1.0.0-beta2/` 压缩包、Windows/macOS ADB 授权工具 zip；**没有 Java/Kotlin/AOSP 源码**。
- 作者声明「仅供学习交流，禁止售卖和用于任何商业用途」；本库只收文本拆解，不上传 APK、字体文件或反编译源码。
- beta2 APK：`avatr-horizon-1-0-0-beta-2.apk`，40,948,698 B，SHA-256 `8d89aad964432e19b3294ad7a2be8dba3ee73f433ac982e1947029418f00b1a2`；versionName `1.0.0 beta2`，versionCode 仍为 1；同 `CN=horizon` 签名证书（SHA-256 `fb06647ce4541faa0730f5c38b73f3d38981dca46e3ae0128801aa8a4cb9958a`）。旧先锋版 23,365,967 B，无源码包可 diff，本文为功能/清单级增量。

## 2. beta2 新增内容一览

| 项 | 变化 |
|---|---|
| 类 | 新增 14 个顶层类，全部围绕歌词：`RemoteCastMode`、`RemoteLyricStyle`、`ConsoleLyricActivity`、`ConsoleSplitLyricView`、`RemoteSkylineLyricView`、`RemoteLyricCurtainView`、`RemoteStarstreamLyricView` + 7 个 `starstream` 辅助类 |
| Prefs | 64 个 key，新增 `remote_cast_mode`（默认 `theme`）、`remote_lyric_style`（默认 `yu7_skyline`）、`remote_lyric_console_enabled`（false）、`remote_lyric_avoid_map`（false） |
| 字体 | 4 项 → 10 项枚举 / 9 个 ttf（新增寒蝉全圆体、霞鹜漫黑、问藏书房、站酷文艺体、志莽行书、朱雀仿宋）；assets 字体约 48 MB |
| Manifest | 权限 67 → 71；Activity 4 → 5（新增 `ConsoleLyricActivity`，exported=false、singleTop、横屏） |
| 导航叠加层 | `HorizonRemoteNaviOverlay` 5,964 → 13,971 行：距离两级稳定化、布局平滑、车标/字形/测量缓存（详见 `guangmu-navi-distance-smoothing`） |
| 授权工具 | 7 条 ADB 命令未变；Windows exe 19,067,904 B（zip 8,244,003 B / SHA-256 `76a29380…`），Mac zip 24,410,950 B（SHA-256 `38473d0a…`） |
| 不变 | 投屏仍走 `castActivityToClusterDisplayAsUser` 反射 + 2032/2038 浮窗；车辆 SDK/氛围灯/导航与歌词 logcat 采集链路未换 |

## 3. 远端屏「光幕主题 / 光幕歌词」双模式

- 控制台「屏幕显示」页（7 页结构不变）新增：
  - **光幕主题**：「在 35.4 寸远端屏呈现当前光幕主题、车况与导航」；
  - **光幕歌词**：「在 35.4 寸远端屏全景显示沉浸式光幕歌词」；
  - 风格：**天际幻彩**（`yu7_skyline`）/ **极光光幕**（`aurora_curtain`）/ **星河流光**（`starstream`）；
  - **中控全屏拆字**：非 D/R 才可开，开启后中控全屏播放拆字动效，双击退出；
  - **避让地图**：D/R 行车时隐藏右侧浮字，主歌词与光效右移，左侧透出官方地图导航。
- 状态机：`remote_cast_enabled && mode==THEME` 显示旧 `stripView`（+ Neo）；`mode==LYRICS` 时只显示三选一的歌词视图；`remote_cast_enabled=false` 且无氛围灯条时 `ClusterActivity.finish()`。
- 歌词数据仍取 `HorizonTelemetry.currentLyric/nextLyric`（旧四路合流），无新采集协议。无歌词时使用 `custom_idle_quotes`，超过 1 条按 **9000 ms** 轮播；星河流光无语录回退 `DEFAULT_IDLE_TEXT="星河流光"`，并跳过以「等待」开头的媒体标题。
- 歌词模式下 Neo 隐藏；中控浮条等其它链路未变。

## 4. 三套歌词舞台（可借用的视觉模块）

| 风格 | 实现要点 | 可借鉴 |
|---|---|---|
| 天际幻彩 `RemoteSkylineLyricView`（2,405 行） | 主/前/后三行滚动（`ROLL_DURATION_MS=520ms`），`easeOutCubic` + `springEase(45/582.4ms)`；主行宽 0.44→0.42 wf，中心 x 50%→70% wf；频谱极光雾带 + 两侧浮字 + 底部 track signature | 三行歌词纵深受焦、频谱雾带、中心 50%→70% 平移避让 |
| 极光光幕 `RemoteLyricCurtainView`（3,586 行） | 5 行幕布 + 76 采样飘带 + 2 行冰面倒影 + 24 星点 + 浮动 wing glyph；`GLYPH_ENTER_MS=640 / EXIT=760`，最多 36 字 / 14 活跃 / 最近 5 行；`saveLayer` 左侧羽化切口 | `saveLayer` 羽化切口、幕布+倒影氛围、逐字入场位移/错峰 |
| 星河流光 `RemoteStarstreamLyricView`（2,047 行 + 7 辅助 3,594 行） | `StarstreamGlyphLayout` 1/2 行自适应（96 单元、2 行最大 0.62、单行最小 0.7）；`StarstreamBloomCache` 0.5x 字形图集（1024 宽上限、tight/wide 双 blur）；`StarstreamGlyphLight` API 33+ AGSL `RuntimeShader`（prism crest/色散）否则 LinearGradient；`StarstreamHorizon` 120 采样光带；粒子 3 模式（dissolve/converge/burst，4 alpha 级/12 桶）；星野 3 层（速度 8/18/36，alpha 0.32/0.52/0.78）；`StarstreamVocalClock` 静默 0.25s、最大偏移 12%、追赶 τ 0.9s | 字形图集预渲染、辉光注入、粒子/星野低开销批绘、人声时钟；注意 API 33 门槛 |

## 5. 避让地图：beta2 最值得抄的几何算法

触发：`remote_lyric_avoid_map=true` 且 D/R（`instrumentGear`）；展开 **880 ms** / 收回 **920 ms**，`smootherstep` 缓动。

- 天际幻彩：`centerX = wf*(0.5 + 0.2*avoid)`；主行最大宽 `0.44→0.42 wf`；频谱雾带 `0.15+0.26*avoid` 到 `0.85+0.14*avoid`。
- 极光光幕：`cutEnd = clamp(adasFrac + 0.1965, 0.36, 0.42)`，即 4032 宽约 1552 px；羽化带额外 `0.095 + 0.01*avoid` wf；`adasFrac` 优先 `instrumentWidthPx/width`（760/4032=0.18849206，若 View 给值则 clamp 0.14~0.28）。
- 星河流光：舞台宽 `STAGE_SPAN_NORMAL=0.48 wf` → `STAGE_SPAN_AVOID=0.42 wf`，`STAGE_Y_FRAC=0.44`，`MAP_EXTRA_FRAC=0.1965`，`ADAS_OPEN/CLOSE=920/960ms`。
- 左缘不是硬矩形：先 `canvas.saveLayer`，再用带 alpha 渐变的 `applyFeatheredAvoidanceCut` / `drawBackdrop` 拉出羽化透明带。

> 对我们的价值：地图模式/歌词叠层避开原厂地图或 SR 时，直接复用「羽化切口 + 880/920ms 非对称过渡 + ADAS 实测安全区」，比硬切或纯矩形遮罩更干净。

## 6. 中控全屏拆字 ConsoleLyricActivity

- 启动路径 3 处：控制台「中控全屏拆字」开关打开（D/R 被拒并 Toast「行车 D/R 挡不支持中控全屏拆字」）、点选光幕歌词模式、打开远端屏投送（mode=LYRICS + console enabled + 非 D/R）。
- 生命周期：`onResume` 调 `RemoteOverlayWindowManager.hideForConsoleIntro()` 返回恢复闭包；`onPause`/`onDestroy` 恢复中控浮条；`FLAG_KEEP_SCREEN_ON` + 隐藏状态栏/导航栏；退出 = 返回键 / 双击（400 ms）/ D/R / 开关关闭 / 切回主题模式。
- `ConsoleSplitLyricView`：1920×1080 参考，56 字池、20 活跃、5 行幕布、76 采样、28 星点、2 行倒影，入 680 ms / 出 820 ms，9 秒待机语录轮播。
- 注意：重启后不会自动恢复全屏拆字页（没有启动自动拉起路径），属临时沉浸页。

## 7. 字体 4 → 10 项

`global_font` 现在支持：`default` 系统默认、`smiley_sans` 得意黑、`lxgw_wenkai` 霞鹜文楷、`fusion_pixel` 缝合像素、`lxgw_marker_gothic` 霞鹜漫黑、`wencang_shufang` 问藏书房、`zcool_wenyi` 站酷文艺体、`zhi_mang_xing` 志莽行书、`zhuque_fangsong` 朱雀仿宋、`chill_round_f` 寒蝉全圆体。

- 全部走 `HorizonFontManager.sans()` + `fontVersion` 缓存刷新，切换全局字体不需要遍历 View 树重建。
- 字体资产 48 MB 是 beta2 APK 从 23.4 MB 涨到 40.9 MB 的主因；**不要整套照搬**。
- 推荐候选：朱雀仿宋（时钟/标题，8.5 MB）、站酷文艺体（歌词/副标题，3.8 MB）、霞鹜文楷（正文，14 MB 需子集化）。
- 仓库未逐项附字体许可证；引入前核对各自开源许可，不要把 ttf 直接当项目资产分发。

## 8. 复用清单（beta2 增量）

- **P0**：避让地图羽化切口 + 880/920 ms smootherstep；距离双层稳定化（见 `guangmu-navi-distance-smoothing`）；全屏页 `hideForConsoleIntro` + onPause 恢复 + D/R 自动退出。
- **P1**：星河流光模块化渲染（glyph 图集/AGSL 降级/粒子/星野/人声钟）；挑 1~2 套字体；主题/歌词/巡航多模式下的左右转向边缘共存。
- **P2**：`remote_cast_mode + remote_lyric_style + 独立开关` 的配置拆法；待机语录回退链（当前歌词 → 自定义语录 → 默认标题）。
- **不照搬**：借 `com.huawei.cariclauncher.dashboard` 包名、48 MB 全套 ttf、把 API 33 AGSL 当唯一渲染路径、期待全屏页开机自恢复。

完整参数、代码路径与未验证项见原报告。未实车验证 beta2 安装/投屏/字体性能。
