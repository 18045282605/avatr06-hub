# surge 线独有提交与文件 · 只读清单（2026-12-18）

**性质**：只读清单，不 cherry-pick、不改分支、不删分支、不合并。
**依据**：`docs/plan/20261218-merge-order.md` 顶部裁决第 5 条（解冻后第一步）。
**对照基线**：hub `feat/linkage-sync@0da48f9`（`b17bdad` 为前序）+ `review/pr5-linkage-fix@157f990` 的 P0/P1 代码修复。
**surge 线范围**：surge 仓 `feat/linkage-sync@eab98db`（PR#1，只读参考）与 `feat/lean-linkage@1def5cd`，共同起点 surge `main@da5edda`。
**抓取时点**：2026-12-18 21:30 左右（`git fetch` 全量后）。

---

## 0. 一句话结论

- surge 线相对 `main` 共 **17 个提交**（去重）、**111 个文件**（两分支并集）；**全部为 Android 侧**（`single-apk/**` 104 文件 + `docs/**` 6 文件 + `.gitignore`），hub 基线是 JS 信息层（`render/surge/info/*.js`）+ 契约 + 规格，**没有可跨仓 cherry-pick 的代码**。
- 唯一与 hub 有直接交集的是契约镜像 `docs/双屏联动契约_VehState_v2.md`（`eab98db` 已对齐 v2.1，与 hub 权威同正文），**无需搬运**。
- 行为层面（模式色、日夜、档位同拍、迎宾/近光、补能静默、速度光场）hub 契约 v2.1 与规格已覆盖（对照见 §3）；surge 侧是对应的 Android 实现。
- **建议：cherry-pick 到 hub 基线 0 条；17 个提交全部"留在 surge 线"或"丢弃（hub 已覆盖）"**。若后续要整合 Android 实现，属 surge 侧独立合入，不在本清单范围。

---

## 1. 提交清单（17 条，按组）

### 1.1 两分支共享底座（7 条，`feat/linkage-sync` 与 `feat/lean-linkage` 都有）

| sha | 时间 | 提交 | 文件 | 与 hub 基线关系 | 建议 |
| --- | --- | --- | --- | --- | --- |
| `6f23f22` | 12-17 22:00 | `feat: update workspace`（新增 `docs/主屏3D-HMI接入评估_v0.1.md`，441 行） | 1 | surge-only 评估文档，hub 无对应 | **留在 surge**（参考文档，不搬） |
| `c180693` | 12-17 22:19 | `feat: update workspace`（新增 `docs/单APK改造清单+联动映射_v0.1.md`，679 行） | 1 | surge-only 改造清单 | **留在 surge** |
| `43f25d1` | 12-17 22:26 | `docs: 单APK改造清单与联动映射（只做车控，砍 SysProbe/MediaListener/米家）` | 1 | 同上（修订） | **留在 surge** |
| `3bce320` | 12-18 00:07 | `feat(single-apk): 合并 HMI 与 surge 为单 APK P0 骨架` | 105（+95,716 行） | surge-only Android 工程（Kotlin/Java/AIDL/assets），hub 基线无 Android 代码 | **留在 surge**（不 cherry-pick 到 hub；技术栈不同） |
| `e52f9d7` | 12-18 01:48 | `feat: update workspace`（`ClusterService.java`、`SHA256SUMS.txt`） | 2 | surge-only | **留在 surge** |
| `7b3d50c` | 12-18 02:06 | `feat(app): 声明并启动时请求 POST_NOTIFICATIONS，Android 13+ 常驻通知可见` | 4 | surge-only（Android 权限/通知） | **留在 surge** |
| `bab67d0` | 12-18 09:31 | `feat(lean-ui): 主屏精简为 3D 车模+场景，设置页仅保留三项远端联动` | 20（+866 / −10,374） | surge-only（主屏 UI；hub 无 3D 主屏） | **留在 surge** |

### 1.2 仅 `feat/linkage-sync`（PR#1，3 条）

| sha | 时间 | 提交 | 文件 | 与 hub 基线关系 | 建议 |
| --- | --- | --- | --- | --- | --- |
| `dde2ae8` | 12-18 15:35 | `feat(linkage): VehState v2 时间戳/开关预演 + 主屏近光/逐门/充电镜像` | 15（+3,177 / −140） | 行为条款在 hub 契约 v2.1（`switches`/`switchesPreview*`/`timestamps`/近光镜像/充电联动）；Android 实现 surge-only；含旧版契约镜像与 `docs/主屏联动操作串_v2.md` | **丢弃（不搬 hub）**：hub 已覆盖；surge 侧保留作参考 |
| `65caf75` | 12-18 15:57 | `feat: update workspace`（8 个 Android 文件） | 8 | surge-only Android 修订 | **丢弃（不搬 hub）** |
| `eab98db` | 12-18 20:47 | `docs(linkage): 契约镜像对齐 v2.1（与 hub 同正文，BODY-SHA256 2b32047e…30a9abc）` | 1 | **与 hub 权威同正文**（`docs/vehstate-linkage-contract-v2.md`） | **无需搬运**：镜像已对齐，保留为镜像即可 |

### 1.3 仅 `feat/lean-linkage`（7 条）

| sha | 时间 | 提交 | 文件 | 与 hub 基线关系 | 建议 |
| --- | --- | --- | --- | --- | --- |
| `14b0a7e` | 12-18 15:23 | `feat(linkage): 前置底座 + P0-1 模式同色` | 21（+5,026 / −179） | surge-only：AIDL 单一源、`LinkSettings` 投影、D-32 叠层挂 display 1、`LinkPolicy`；主屏模式色属 Android 侧 | **留在 surge**（不搬 hub） |
| `e64b2c5` | 12-18 15:24 | `feat(linkage): P0-2 日夜同屏` | 3 | surge-only：主屏 skin + 远端日夜同屏；hub 日间皮为远端信息层规格（另一层） | **留在 surge** |
| `811326f` | 12-18 15:25 | `feat(linkage): P0-3 档位同拍` | 1 | surge-only：`ClusterStateMapper.java`；同拍规则 hub 契约 §5-10 已有 | **留在 surge** |
| `afecc65` | 12-18 15:25 | `feat(linkage): P1-4 上电迎宾与真实近光` | 2 | hub 契约已有 上电唤醒（5）/ 近光镜像（8） | **丢弃（不搬 hub）**：行为已覆盖 |
| `a427dbe` | 12-18 15:26 | `feat(linkage): P1-5 补能静默` | 2 | hub 契约已有 充电联动（10）/ CHG 静默 | **丢弃（不搬 hub）**：行为已覆盖 |
| `09e6714` | 12-18 15:27 | `feat(linkage): P1-6 速度光场` | 3 | hub 契约 §5-8 车速光场（6）已有 | **丢弃（不搬 hub）**：行为已覆盖 |
| `1def5cd` | 12-18 15:59 | `fix(linkage): 修复交叉审查 H1-H8/M1/M2/M4/M7/M9，叠层切 60fps` | 11（+298 / −243） | surge-only：Android 叠层 60fps、`ClusterStateMapper`/`OverlayRenderer`/`VehState` 修订；**提交自标"未验：所有真机/实车行为与 60fps 功耗/撕裂/长稳"** | **留在 surge**（不搬 hub） |

---

## 2. 文件清单（111 个，两分支并集）

| 目录 / 类别 | 文件数 | 说明 |
| --- | --- | --- |
| `single-apk/app/**` | 79 | Android 应用：`app/src/**` 78（Kotlin/Java、AIDL 客户端、assets、res、web 3D 车模）+ `app/build.gradle.kts` 1 |
| `single-apk/cluster/**` | 16 | `:cluster` 服务：`cluster/src/**` 15（`VehState.java`、`ClusterStateMapper/Cache/Client/Service`、`LinkPolicy`、`LinkSettingsSnapshot`、`OverlayInput/Renderer/View`、AIDL）+ `cluster/build.gradle.kts` 1 |
| `single-apk/` 根构建文件 | 5 | `build.gradle.kts`、`settings.gradle.kts`、`gradle.properties`、`gradlew`、`gradlew.bat` |
| `single-apk/gradle/wrapper/**` | 2 | wrapper jar + properties |
| `single-apk/licenses/` | 1 | `miuix-APACHE-2.0.txt` |
| `single-apk/dist/` | 1 | `SHA256SUMS.txt` |
| `docs/*.md` | 4 | `主屏3D-HMI接入评估_v0.1.md`、`单APK改造清单+联动映射_v0.1.md`、`主屏联动操作串_v2.md`、`双屏联动契约_VehState_v2.md` |
| `docs/screenshots/` | 2 | `lean-ui-home.png`、`lean-ui-settings.png` |
| `.gitignore` | 1 | 仓库根 |

**与 hub 基线有交集的唯一文件**：`docs/双屏联动契约_VehState_v2.md`（hub 侧权威为 `docs/vehstate-linkage-contract-v2.md`，正文 `BODY-SHA256` 相同）。

**清理候选（只列不删）**：`single-apk/` 内 4 个备份/旧文件——`OverviewActivity.kt.bak.1207-v51`、`VehBus.kt.old`、`VehicleSettings.kt.bak.1207-v51`、`HmiCamera.kt.bak.1207-v51`。

---

## 3. 行为覆盖对照（hub 基线 vs surge 线）

| surge 侧提交 | 行为 | hub 基线对应 | 判定 |
| --- | --- | --- | --- |
| `afecc65` P1-4 | 上电迎宾 / 近光 | 契约 §4-5 上电唤醒、§4-8 近光镜像 | hub 已覆盖 |
| `a427dbe` P1-5 | 补能静默 | 契约 §4-10 充电联动、CHG 静默 | hub 已覆盖 |
| `09e6714` P1-6 | 速度光场 | 契约 §5-8 车速光场（6） | hub 已覆盖 |
| `811326f` P0-3 | 档位同拍 | 契约 §5-10 同拍（8） | hub 已覆盖 |
| `14b0a7e` P0-1 | 模式同色（主屏/洞外背景） | 契约 `mode` 字段 + v16 规格模式色（远端层） | Android 侧独有，不搬 |
| `e64b2c5` P0-2 | 日夜同屏（主屏 skin） | hub 日间皮为远端信息层规格 | Android 侧独有，不搬 |
| `dde2ae8` | 时间戳/开关预演、近光/逐门/充电镜像 | 契约 §2 时间戳、§3 设置即预演、§4 联动 | hub 已覆盖（JS 侧） |
| `1def5cd` | 叠层 60fps、交叉审查修复 | — | Android 侧独有，不搬 |

---

## 4. 说明与未做

- 本清单**未执行任何 cherry-pick、未改任何分支、未删任何分支**；仅新增本只读文档（hub `docs/plan/20261218-surge-only-inventory.md`），surge 仓零改动。
- 两仓技术栈不同（hub：JS 信息层/静态站；surge：Android single-apk），"cherry-pick" 只在行为/条款层面有意义；如需把 surge 的 Android 实现合入，应走 surge 侧独立 PR，不属本清单。
- surge `feat/linkage-sync` 远端 tip 为 `eab98db`（20:47，契约镜像对齐 v2.1）；`feat/lean-linkage` 仍 `1def5cd`。
