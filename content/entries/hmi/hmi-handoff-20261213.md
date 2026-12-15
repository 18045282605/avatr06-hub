---
id: hmi-handoff-20261213
title: 阿维塔06 交接包 2026-12-13：百度整窗与 skybar 叠层
module: hmi
type: reference
tags: [HMI, 交接包, 百度改包, skybar, 副屏]
summary: 两条巡航路线的现状与判死记录：百度地图整窗投副屏做底图、skybar WebView 做半透明叠层，附完整工程源码、装机授权、像素常量与四条待取证。
source: 2026-12-13 三机交接包（宝宝机 / 旧笔记本 / 云主机）
status: ready
created: 2026-12-13
updated: 2026-12-15
files:
  - content/files/hmi/20261213/avatr06_handoff_20261213.zip
---

# 阿维塔06 交接包 2026-12-13

附件：`content/files/hmi/20261213/avatr06_handoff_20261213.zip`（99 个文件，含 MANIFEST.sha256）。

## 车机事实

| 项 | 值 |
| --- | --- |
| 设备 | R3258H241597，Android 12 / SDK 31，活跃 user 12，无 root |
| 主屏 | `control_panel` 2560×1440 / 426dpi |
| 副屏 | `cluster_panel` 4032×284 / 320dpi，app 可用高 188 |

## 两条路线

### 路线 A：原厂 ADS 巡航，不动百度包

- 巡航底图用原车华为 ADS SR，仪表左侧一段窄条，不是全屏。
- 我方只把红绿灯、车道指引浮层叠在 SR 上方，不抢 ADS 的层。
- 待取证：原车 SR 的包名 / Activity、在仪表屏的层级与位置范围。

### 路线 B：覆盖原厂 ADS，百度整窗（当前主线）

- 百度地图汽车版整窗投到 display 1 当巡航底图；skybar WebView 做半透明叠层，内容为速度簇、限速、转向箭头加距离、ETA、卡片墙。
- 车道线、红绿灯归百度原生图层，WebView 不自绘主图层，**禁止两层叠影**。
- 双实例分屏暂不做，搁置。

## skybar 叠层现状

- 包 `com.avatar06.skybar`，versionCode 20 / versionName 2.9，minSdk 31 / targetSdk 31。
- 双形态：卡片墙 `skybar_cards_host.html`、极简 `skybar_minimal_host.html`，由 `skybar.html` 按 `localStorage.skybar_mode` 路由；中控控制台 `console.html` 在主屏 display 0。
- 原生桥 `Bridge.java` 推送 `setSpeed` / `setGear` / `setPower` / `setTire` / `setTrip` / `setWeather` / `setCharging` / `setMedia` / `setNav` / `setEta` / `setScene` / `setTheme` / `setStyle` / `setBg` / `setCardOrder` / `setCardHidden` / `setMapFrame` / `setCruise` / `setLight` / `setLane` / `setPet` / `popCard`。
- 装完必须两条授权，覆盖安装会重置 appops：

```text
pm grant --user 12 com.avatar06.skybar android.permission.READ_LOGS
cmd notification allow_listener com.avatar06.skybar/.MediaListener
```

## 像素常量（副屏 4032 宽）

- 卡片态地图窗：`left 1120` / `width 2180` / `height 188`。
- 沉浸态地图窗：`left 0` / `width 4032` / `height 284`。
- 舞台高度：卡片态 188，沉浸态 284。
- `.mini` 卡：高 108、min-width 190；`pvRow` gap 22；padding `0 52`。

## 包内结构

| 目录 | 内容 |
| --- | --- |
| `01_百度改包/` | 交接规格、PatchV6 节拍器补丁、smali/Manifest 探针、投屏打法全史、百度整窗三张证据图 |
| `02_skybar天际屏/` | 口径说明、完整工程源码（Manifest + Java + assets + keystore + dist 补丁）、v20 四态截图、旧 web 快照 |
| `03_技能副本/` | 8 个技能 md 与脚本：navigation-mods、remote-panel-overlay、build-verify、apktool-kit、car-sr-handoff、car-apk-build、hard-boundaries、kb-governance |
| `04_未入包材料.md` | 留在宝宝机与旧笔记本的历史 APK、原始 trial 日志、工具链路径 |

## 待取证（别当已完成）

1. 原车华为 ADS SR 的包名 / Activity；地图态与 SR 态的 `topResumedActivity` 对比探法见 `car-sr-handoff`。
2. 原车车模 `com.huawei.ivi.hmi.instrument/.CarModelActivity` 在 display 1 的层级，是否抢层。
3. 原厂 remotescreen 仍是 `disable-user`，副屏兜底时钟未恢复。恢复命令：

```text
pm enable --user 12 com.avatr.ivi.remotescreen
am start --user 12 --display 1 -n com.avatr.ivi.remotescreen/.RemoteScreenActivity
```

4. skybar 巡航真实数据通道（车道数 / 自车车道 / 灯色读秒）：通道已核实、未实测（`hmi-baidu-guide-signals`），字段语义与回调时机待探针确认，接入方案见 `hmi-traffic-light-render`；前端演示循环暂不替换。

## 工作纪律

- 所有 `pm` / `am` / `input` / `settings` / `appops` 带 `--user 12`。
- `adb install` 在这台车必被拦（`INSTALL_FAILED_ABORTED`），走 HDB 直装，必须见 `params/session/write-called/commit-called` 四行。
- 改百度包只认基座 `out_sr18.apk`；SlashActivity 在 `classes.dex`，v6 补丁在 `classes2.dex` 且原样保留；改哪个 dex 都要重算头部 SHA-1（偏移 32）与 Adler32（偏移 8）；包名不改。
- 打包 skybar 必须显式带 `-KeyAlias skybar`，keystore 口令 `android`。
- 无真车时用模拟器给替代方案，不挂「等真车」，但模拟器不作运镜 / 3D / 帧率结论。
- 不囤历史 APK；WebView 不用 `backdrop-filter`；低饱和高级绿只做环境色，不做大面填充。
- 控车走无障碍点原车面板，不逆向车控协议。

## 指派

- 渲染线：读 `02_skybar天际屏/口径说明.md` 的像素常量与桥方法表，作为 1:1 渲染器的对齐基准。
- 素材线：读 `02_skybar天际屏/证据截图/` 四态图与墨刀稿，产出视觉基线与图标清单。
- 主控：把上面四条待取证挂起，等车机在线再排，不排进离线轮次。
