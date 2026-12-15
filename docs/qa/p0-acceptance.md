# P0 阶段验收文档（Android 模拟器）

- 项目：`avatr06-hub`
- 阶段：P0（副屏上屏链路最小闭环）
- 验证日期：2026-12-15
- 验证载体：Android 模拟器（AVD，`android-32` 镜像），多用户环境 user 10

> **范围声明（必读）**
>
> 本文全部结论来自 **Android 模拟器真机运行**，不是静态推断、也不是代码走读。
> 但**只到模拟器为止，没有上真车**：真车上的显示、系统服务、权限、信号源均未验证，
> 相关项统一列在「[10. 未验证](#10-未验证)」，不与已验收结论混写。

## 1. 结论摘要

六步验收全部 PASS，最小链路成立：**建 AVD → 启动并复核副屏 → 构建 → 安装 → 授权并验证 → 注入信号 + 探针四项**。

| # | 步骤 | 结果 | 判定依据 | 详见 |
| --- | --- | --- | --- | --- |
| 1 | 建 AVD | PASS | AVD 创建成功，可被 `emulator -avd <name>` 启动 | [12. 复现步骤](#12-复现步骤) |
| 2 | 启动并复核副屏 | PASS | `displayId=4`、`real 4032 x 284`、density 120、state ON、owner `com.android.emulator.multidisplay`、FLAG_PRIVATE | [4](#4-副屏)、[5](#5-冷启动与副屏注册) |
| 3 | 构建 | PASS | `assembleDebug` 退出码 0，APK 26,064 字节，sha256 `f73392a698c0e8a079e3b0adcf978839a71f9833d3789727826a8e23e9c3052b` | [3](#3-环境与构建) |
| 4 | 安装 | PASS | 包 `com.avatr.hub.p0` 落在 user 10，`uid u10a153` / `userId=10153` | [6.1](#61-安装落点) |
| 5 | 授权并验证 | PASS | `READ_LOGS` 在 user 镜像上生效：`checkSelfPermission` 返回 granted，且实际读到注入日志行 | [6.2](#62-read_logs-在-user-镜像上生效) |
| 6 | 注入信号 + 探针四项 | PASS | 探针输出 `RESULT ok=true`，四项（副屏尺寸 / 权限 / logcat 解析 / 回调上屏）均成立 | [7](#7-内置探针契约)、[8](#8-探针四项判定) |

P1 静态上屏另行完成设备侧验证（`view=4032x284`、`FIT_XY`、`bitmap density=0`、截图逐像素相同），见 [9](#9-p1-静态上屏状态设备侧已验证)。

## 2. 记录口径

1. 每条结论固定三段：**现象**（实际看到什么）、**命令**（怎么复现）、**判定依据**（凭什么算 PASS）。
2. 数值一律照实记录，不做四舍五入或换算改写；换算是附加说明，会单独标注。
3. 命令中的机器相关值用占位符：`<id>` 为副屏 displayId、`<name>` 为 AVD 名称、`<apk>` 为构建产物路径。
4. 标记为**（归纳）**的命令/配置：原始记录只给出了现象或部分命令，形式是按同一现象补全的，未逐字固化；其余为原文照抄。
5. 未验证项不进结论，集中放在第 10 节。

## 3. 环境与构建

### 3.1 成功组合

以下版本组合实测可完成 `assembleDebug`：

| 项 | 版本 |
| --- | --- |
| JDK | Temurin 17.0.21.1+2 |
| Gradle | 8.2.1 |
| Android cmdline-tools | 12.0 |
| platform-tools | 37.0.3 |
| platforms | android-32 |
| build-tools | 33.0.1 |
| AGP | 8.1.4 |
| compileSdk | 32 |
| targetSdk | 32 |
| minSdk | 29 |

**判定依据**：该组合下构建成功；版本号即上表，未做额外替换实验。

### 3.2 Gradle 代理配置

**现象**：仅设置 `HTTP_PROXY` 环境变量时，AGP 插件解析失败；Gradle 不读该环境变量。

**命令**（在 `~/.gradle/gradle.properties` 中配置，键名按 `systemProp.*.proxyHost/Port` 形式归纳）：

```properties
systemProp.http.proxyHost=<host>
systemProp.http.proxyPort=<port>
systemProp.https.proxyHost=<host>
systemProp.https.proxyPort=<port>
```

**判定依据**：配置 `systemProp.*` 后插件可正常解析；只设环境变量时失败。这是「必须走 JVM 系统属性」的直接证据。

### 3.3 构建产物

**现象**：`assembleDebug` 通过，产出单 APK。

**命令**：

```bash
./gradlew assembleDebug
```

```bash
# 体积
stat -c %s <apk>
# 校验
sha256sum <apk>
```

**判定依据**：

| 项 | 实测值 |
| --- | --- |
| 命令退出码 | 0 |
| APK 体积 | 26,064 字节 |
| APK sha256 | `f73392a698c0e8a079e3b0adcf978839a71f9833d3789727826a8e23e9c3052b` |

## 4. 副屏

### 4.1 实测参数

| 参数 | 值 |
| --- | --- |
| displayId | 4 |
| 分辨率 | `real 4032 x 284` |
| density | 120 |
| state | ON |
| owner | `com.android.emulator.multidisplay` |
| flags | FLAG_PRIVATE |

**判定依据**：副屏在系统显示列表中可见且 state 为 ON，参数与上表逐项一致；`am start --display <id>` 能把 Activity 真正放上去（见 4.5）。

### 4.2 displayId 必须动态获取

**现象**：本次为 4，但 displayId 跨机器不保证稳定。

**约束**：脚本不得硬编码 4，必须动态获取；取法是按「`real 4032 x 284`」这一特征在系统显示信息里匹配出对应 displayId，并赋给 `<id>`。

**判定依据**：同一台机器上 4 可用，但该值不具跨机稳定性，硬编码在换机后必然失效，因此视为缺陷而非可接受实现。

### 4.3 density 只能用 120

**现象**：把该副屏 density 设为 160 被系统拒绝，报错原文：

```text
Display width and height should be >= 320dp
```

**原因**（换算说明）：4032×284 在 160dpi 下，高度 284px = 284dp，小于系统要求的 320dp 下限。降到 120 后高度约 378.7dp，通过校验，而物理像素仍是 4032×284。

**命令**（设 160 的失败形式为原文照抄；设 120 的命令按同一形式归纳）：

```bash
# 失败：density 160
adb shell wm density 160 -d <id>

# 通过：density 120
adb shell wm density 120 -d <id>
```

**判定依据**：160 时返回上述错误且 density 未生效；120 时可设置成功，显示参数仍为 4032×284。

**推论**（重要）：120 下 1dp = 0.75px。按 dp 写的 UI 会整体缩到 3/4 并留黑边，因此**该屏 UI 必须全部用 px**。

### 4.4 UI 尺寸必须用 px

**要求**：

- 尺寸、字号全部按 px 书写；`setTextSize` 必须用 `TypedValue.COMPLEX_UNIT_PX`。
- 不读 `getDisplayMetrics().density` 做 dp→px 换算（在 120 下会把界面缩小）。

**判定依据**：已用 `aapt dump xmltree` 复核编译后 APK 内的尺寸单位为 px，而非 dp/sp。

### 4.5 FLAG_PRIVATE 与 am start 副作用

**现象**：FLAG_PRIVATE 的虚拟屏仍可用 `am start --display <id>` 把 Activity 放上去，上屏成功。

**已知副作用**：Gboard 在该屏崩溃，报 `Display must not be null`。该崩溃与应用本身无关，不影响探针结论。

**判定依据**：探针 Activity 能在 `<id>` 上运行并输出完整日志（见第 7 节），说明私有标记不阻断 `am start --display`。

## 5. 冷启动与副屏注册

### 5.1 快照损坏的症状

**现象**：AVD 快照损坏会进入 `system_server` 崩溃循环，伴随：

- `DeadSystemException`
- `IAudioFlinger timeout abort`
- `Zygote ... Connection refused`

后果是 `pm` 服务起不来，安装/授权全部不可用。

**判定依据**：上述三条日志同时出现且 `pm` 不可用时，判定为快照损坏，必须冷启动，不能继续在热启动状态下排查应用侧问题。

### 5.2 冷启动命令

```bash
emulator -avd <name> -no-snapshot-load -no-snapshot-save -no-audio -gpu swiftshader_indirect -no-boot-anim -port 5554
```

**判定依据**：加 `-no-snapshot-load -no-snapshot-save` 后不再复现 5.1 的崩溃循环，`pm` 服务可用。

### 5.3 副屏注册需要手动补播

**现象**：开机时模拟器自动发出的 `com.android.emulator.multidisplay.START` 广播因系统未就绪**全部失败**；系统起来后副屏并未注册。

**命令**（系统就绪后手动补播一次）：

```bash
adb shell am broadcast -a com.android.emulator.multidisplay.START -n com.android.emulator.multidisplay/.MultiDisplayServiceReceiver
```

**判定依据**：补播后副屏才出现在显示列表中（4.1 的参数可观测），未补播时不可见。

## 6. 安装与权限

### 6.1 安装落点

**现象**：安装在 user 10。

| 项 | 值 |
| --- | --- |
| 包名 | `com.avatr.hub.p0` |
| uid | `u10a153` |
| userId | 10153 |

**命令**（安装命令按常规 `adb install` 归纳，落点以查询结果为准）：

```bash
adb install -r <apk>
adb shell pm list packages --user 10 com.avatr.hub.p0
adb shell dumpsys package com.avatr.hub.p0 | grep userId
```

**判定依据**：查询结果中 userId=10153、uid=u10a153，且在 `--user 10` 下可见该包。若查询显示落点不是 user 10，安装时须显式带 `--user 10`。

### 6.2 READ_LOGS 在 user 镜像上生效

**现象**：`READ_LOGS` 在本 user 镜像上**能生效**——应用内 `checkSelfPermission` 返回 granted，并且实际读到了注入的日志行（非仅权限位为真）。

**命令**：

```bash
adb shell pm grant --user 10 com.avatr.hub.p0 android.permission.READ_LOGS
```

**判定依据**：

1. 探针输出 `P0_SIGNAL_PROBE PERM READ_LOGS=granted`；
2. 探针输出 `P0_SIGNAL_PROBE LOGCAT ok=true`，且解析出注入行 `P0_SIGNAL_SOURCE: speed=77 gear=R`；
3. 若权限无效，第 2 条不可能成立——这是「实际读到」与「仅声明」的区分点。

**口径冲突（必须标注）**：这与某份交接文档中「production 镜像运行时不生效」的结论**相反**。

**推断（非实测）**：差异大概率来自「冷启动后的干净状态 + 正确带 `--user 10` 授权」。本条为推断，未做对照实验，不能当作已证结论；交接文档结论也未因此作废，需按第 12 节复测后再统一口径。

### 6.3 迭代安装：签名变更导致 `-r` 失败

**现象**：换构建环境后直接覆盖安装失败，报错原文：

```text
INSTALL_FAILED_UPDATE_INCOMPATIBLE: Package com.avatr.hub.p0 signatures do not match previously installed version; ignoring!
```

**原因**：APK 签名密钥变了，不是包名冲突。当前每次构建都会新建 debug keystore，换环境后签名必然不同，因此 `adb install -r` 无法覆盖旧包。

**处理（三步，顺序不能换）**：

```bash
# 1) 卸载旧包（授权与数据一并清除）
adb uninstall com.avatr.hub.p0

# 2) 按 user 10 重新安装
adb install -t --user 10 <apk>

# 3) 重新授权（授权随卸载丢失）
adb shell pm grant --user 10 com.avatr.hub.p0 android.permission.READ_LOGS
```

**判定依据**：三步后 `pm list packages --user 10` 可见该包，且探针输出 `PERM READ_LOGS=granted`（见 6.2）。

**预防**：若要保持 `-r` 可覆盖，构建时必须固定使用同一个 keystore；当前每次新建 debug keystore，所以 `-r` 不能作为迭代安装手段。

## 7. 内置探针契约

### 7.1 契约定义

| 项 | 约定 |
| --- | --- |
| 入口 | `HubActivity` |
| 触发开关 | `getBooleanExtra("probe", false)` |
| 超时 | 12 秒 |
| 信号正则 | `speed=([0-9.]+).*?gear=([PRND])` |
| 日志源 | 引擎读取 `/system/bin/logcat` |
| 探针日志 tag | `P0HubActivity`（`P0_SIGNAL_PROBE` 只是消息前缀） |
| 注入 tag | `P0_SIGNAL_SOURCE` |

### 7.2 触发与注入

```bash
# 1) 在副屏上启动探针（12 秒窗口开始）
adb shell am start --display <id> -n com.avatr.hub.p0/.HubActivity --ez probe true

# 2) 12 秒内注入信号
adb shell log -t P0_SIGNAL_SOURCE -p V "speed=77 gear=R"

# 3) 读取探针输出（tag 是 P0HubActivity）
adb logcat -d -s P0HubActivity
```

**`P0_SIGNAL_PROBE` 是消息前缀，不是 tag**：用它做 `-s` 过滤器抓不到任何行。

**判定依据**：注入发生在 12 秒窗口内时，第 3 步能看到从 BEGIN 到 RESULT 的完整序列；超窗时按契约走 12 秒超时分支（该分支本身未单独实测）。

### 7.3 实测输出原文

以下为模拟器实测输出，原样保留，未做格式调整（下列为消息体，省略了时间戳、pid 与 tag 前缀；完整行形态见第 9 节的两条日志）：

```text
P0_SIGNAL_PROBE BEGIN package=com.avatr.hub.p0
P0_SIGNAL_PROBE DISPLAY id=4 width=4032 height=284 density=120
P0_SIGNAL_PROBE PERM READ_LOGS=granted
P0_SIGNAL_PROBE LOGCAT ok=true lines=0
P0_SIGNAL_SOURCE: speed=77 gear=R
P0_SIGNAL_PROBE SNAPSHOT speed=77 gear=R synthetic=false source=logcat:P0_SIGNAL_SOURCE
P0_SIGNAL_PROBE UI speed=77 gear=R
P0_SIGNAL_PROBE RESULT ok=true
```

**判读要点**：

- `LOGCAT ok=true lines=0` 表示引擎启动时历史行为 0，随后注入行才出现——读取是实时的，不是预置数据。
- `synthetic=false` 指**不是代码内造假**（解析确实来自外部注入的日志），但注入本身是合成信号，见第 10 节。

## 8. 探针四项判定

| # | 探针项 | 现象 | 判定依据 |
| --- | --- | --- | --- |
| 1 | 副屏尺寸 | `DISPLAY id=4 width=4032 height=284 density=120` | 与 4.1 实测参数逐项一致，说明 Activity 确实跑在副屏 |
| 2 | 权限 | `PERM READ_LOGS=granted` | 授权在 user 10 下生效（见 6.2） |
| 3 | logcat 解析 | `SNAPSHOT speed=77 gear=R synthetic=false source=logcat:P0_SIGNAL_SOURCE` | 正则从真实日志行解析出 speed=77、gear=R，来源 tag 正确 |
| 4 | 回调上屏 | `UI speed=77 gear=R` + `RESULT ok=true` | 解析结果已回到 UI 层，整体探针判定成功 |

## 9. P1 静态上屏状态（设备侧已验证）

P1 静态上屏已完成设备侧验证，原始日志为：

```text
12-15 10:39:40.841 16205 16205 I P0HubActivity: P0_SIGNAL_PROBE FRAME asset=p1_frame.png bitmap=4032x284 density=0
12-15 10:39:41.209 16205 16205 I P0HubActivity: P0_SIGNAL_PROBE FRAME view=4032x284 scaleType=FIT_XY
```

| 项 | 实测值 |
| --- | --- |
| view 尺寸 | `view=4032x284` |
| scaleType | `FIT_XY` |
| bitmap density | 0 |
| 截图 vs 内置图 | 18,144 采样点，mean delta = 0、max delta = 0（逐像素相同） |

**判定依据**：`view=4032x284` 与副屏物理分辨率一致，`FIT_XY` 无留白，`bitmap density=0` 不做密度缩放；截图与内置图逐像素相同，说明**像素通路正确，无缩放、无偏移**。

三处保留区的量化结论另见 `docs/qa/` 下的 P1 报告（仍在产出，本文件不预写数值）。

## 10. 未验证

以下各项**未验证**，不构成结论；不要引用为「已支持」。

| # | 未验证项 | 当前状态 | 影响 | 下一步 |
| --- | --- | --- | --- | --- |
| 1 | 真车环境（全部） | 未验证 | 副屏参数、系统服务、权限模型、信号源是否与模拟器一致均未知 | 上真车后按第 12 节整套重跑，逐条替换预期值 |
| 2 | `adb shell wm density 160 -d <id>` | 未验证 | 模拟器上 160 被拒；真实设备是否同样拒绝、是否有其他可用值未知 | 真车上实测，记录返回值与是否生效 |
| 3 | 信号真实性 | 未验证 | 探针用的是**注入的合成信号**：`synthetic=false` 只表示「不是代码内造假」，不代表车辆真实信号 | 接真实车辆信号源复测，核对字段与量纲 |
| 4 | P1 遮挡核对 | 未验证（静态上屏已验收，见 9 节） | 多窗口/遮挡场景下的上屏表现未知 | 按 P1 计划执行 |
| 5 | P2 帧时间 | 未开始 | 刷新与渲染时序无数据 | 按 P2 计划执行 |
| 6 | 真实车辆信号字段 | 未开始 | 现只验证 `speed` / `gear` 两个字段的正则解析，真实字段集未对齐 | 与车辆信号文档对齐字段表后补测 |
| 7 | P1 三处保留区量化结论 | 进行中 | 本文件不预写数值 | 见 `docs/qa/` 下的 P1 报告 |

## 11. 遗留风险与口径冲突

1. **displayId 不稳定**：4 只是本次观测值，任何硬编码都会在换机后失效；脚本必须动态匹配。
2. **density 锁死 120**：该屏不能用 160，UI 只能按 px 写；一旦有人按 dp 实现，界面会缩到 3/4 并留黑边，且不会报错——属于静默退化，需在评审时卡住。
3. **READ_LOGS 结论与交接文档相反**：本文记录「生效」，交接文档记录「production 镜像运行时不生效」。当前只有单侧实测 + 推断，未做对照，交接文档不应据本文直接改口径。
4. **Gboard 崩溃**：`Display must not be null`，发生在副屏，判定与本应用无关；上真车后需确认是否复现，避免被误判为应用缺陷。

## 12. 复现步骤

按顺序执行即可复现第 1 节的六步验收。`<id>`、`<name>`、`<apk>` 为占位符，按实际值替换；**`<id>` 不得写死**。

命令来源：冷启动命令、补播广播、`am start`、`log -t` 为记录原文；`avdmanager create`、`dumpsys display` 取值、`wm density 120`、`adb install`、`pm grant`、`sha256sum` 为按对应现象归纳的形式，见第 2 节第 4 条。

**0）准备环境与代理**

- 安装并切换：JDK Temurin 17.0.21.1+2、Gradle 8.2.1、Android cmdline-tools 12.0、platform-tools 37.0.3、`platforms;android-32`、`build-tools;33.0.1`。
- 工程侧：AGP 8.1.4、compileSdk 32、targetSdk 32、minSdk 29。
- 在 `~/.gradle/gradle.properties` 写入 `systemProp.*.proxyHost/Port`（见 3.2），否则 AGP 插件解析失败。

**1）建 AVD**

```bash
avdmanager create avd -n <name> -k "system-images;android-32;<tag>;<abi>"
```

**2）冷启动模拟器**

```bash
emulator -avd <name> -no-snapshot-load -no-snapshot-save -no-audio -gpu swiftshader_indirect -no-boot-anim -port 5554
```

必须带 `-no-snapshot-load -no-snapshot-save`；出现 `DeadSystemException` / `IAudioFlinger timeout abort` / `Zygote ... Connection refused` 且 `pm` 不可用时，说明快照损坏，重来一次冷启动。

**3）等系统就绪后补播副屏注册广播**

```bash
adb shell am broadcast -a com.android.emulator.multidisplay.START -n com.android.emulator.multidisplay/.MultiDisplayServiceReceiver
```

**4）动态获取副屏 displayId 并复核参数**

```bash
adb shell dumpsys display
```

按 `real 4032 x 284` 匹配出本条记录的 displayId，记为 `<id>`；确认 state 为 ON、owner 为 `com.android.emulator.multidisplay`、FLAG_PRIVATE。

**5）把 density 设为 120**

```bash
adb shell wm density 120 -d <id>
```

不要用 160：会被拒并报 `Display width and height should be >= 320dp`（见 4.3）。

**6）构建并校验产物**

```bash
./gradlew assembleDebug
stat -c %s <apk>
sha256sum <apk>
```

预期：体积 26,064 字节；sha256 `f73392a698c0e8a079e3b0adcf978839a71f9833d3789727826a8e23e9c3052b`。

**7）安装到 user 10 并核对落点**

```bash
adb install -r <apk>
adb shell pm list packages --user 10 com.avatr.hub.p0
adb shell dumpsys package com.avatr.hub.p0 | grep userId
```

预期：包名 `com.avatr.hub.p0`；uid `u10a153`；userId 10153。若报 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`，说明签名变了，按 6.3 三步重装，不要反复重试 `-r`。

**8）授权并跑探针**

```bash
adb shell pm grant --user 10 com.avatr.hub.p0 android.permission.READ_LOGS
adb shell am start --display <id> -n com.avatr.hub.p0/.HubActivity --ez probe true
```

在 12 秒内另开终端注入：

```bash
adb shell log -t P0_SIGNAL_SOURCE -p V "speed=77 gear=R"
```

读取输出（tag 是 `P0HubActivity`，不是 `P0_SIGNAL_PROBE`）：

```bash
adb logcat -d -s P0HubActivity
```

预期看到完整序列：`BEGIN` → `DISPLAY` → `PERM READ_LOGS=granted` → `LOGCAT ok=true` → 注入行 → `SNAPSHOT`（`synthetic=false`，`source=logcat:P0_SIGNAL_SOURCE`）→ `UI speed=77 gear=R` → `RESULT ok=true`。逐字内容见 7.3。
