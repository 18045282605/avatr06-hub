# 镜头线回执 · v5.7 · §12–17 新裁决对账 + 锁定机位落地

时间 2026-12-07 17:30 · 会话 38458761838825218 · 执行方：镜头线（相机线）

## 0. 结论

按裁决 §13.4 / §14.1 / §14.7 / §15.3 / §15.5 / §16.6 / §16.8 / §17.6 / §17.7 把宝宝机共享源码现状对了一遍。
**锁定数值的机位参数已落源码；依赖实帧扫掠/内饰包落定的四项排队，不在半程写不可测的控制器。** 本轮镜头线未 assembleDebug。

## 1. 真源哈希（本轮写后）

| 文件 | 大小 | 写后 SHA256 |
|---|---|---|
| `assets/web/v2/car_full.html` | 261,691 B | `3E09AA464CDD9792F99F666A4014B7EFDB7D8AD943E831395A13BBF98CE47571` |
| `hmi/ui/camera/HmiCamera.kt` | 14,221 B | `382BC3C30E44CD37957B271DEA7E149CC5B8E3823EAC73FEF6CBC636A085D121` |
| `composelab/VehicleSettings.kt` | 145,841 B | `2397E316E2204F9EC670E98656A1770A95EFA7FD402BB93FD5ABEF420959E74E` |
| `composelab/OverviewActivity.kt` | 112,387 B | `3F322202590AC844D679576EF18BE5F411730B0B6B2114CDE20565F99B10F467` |

写前基线（render v5.12 读点）：HTML 261,407 B / `EC49F3458EC7BB13930693CE4E2964415778CB3AB4ED695C77726B2864225E7B`；HmiCamera.kt 14,039 B / `1BBC4455…805D7E3`。
当前 MuMu 安装包：versionCode 117 / versionName 2.31.23 / lastUpdate 17:28:42（UI 线出的包；镜头线未单独出包，vc117 内是否带入本轮 Kotlin/HTML 改动待下一次装机复核）。

## 2. 裁决对账表

| 裁决 | 口径 | 源码现状 | 本轮动作 |
|---|---|---|---|
| §14.1 camCabin | `a=π/2, e=1.15(约66°), z=0.85`；旧 e1.40(80°) 作废 | HTML/HmiCamera 仍是 1.40 | **已落**：HTML `camCabin e:1.15`；Kotlin phi 24.11°；a/z 保留 |
| §14.7 camSound | 复活挂内饰包：`az 0 / e=0.88(约50°) / zoom 待测`；旧 0/68/r2.6 作废，"音效台纯色底"作废 | 旧键留档、doors 3、r2.6 | **已落**：HTML `a:FRONT_A, e:0.88, z:0.85(占位待测), doors:0`；Kotlin theta0 / phi39.58° / r0；`vsCamFor("sound")→camSound` 映射本来就通，未返回 null |
| §13.4 camDoors | 推翻 §11.2 A 案：整车入框重解，r 拉到收进车头车尾；旧 r7.2 特写作废 | HTML/Kotlin 仍 r7.2，已标注待重解 | **排队 #28**：需整车模型上 MuMu 扫掠 r/VO，旧四点/旧 r 不复用 |
| §15.3 双模型交叉 | 0ms 整车可见 → 200ms 起飞 780ms 落 camCabin → 200~980ms 整车 opacity1→0 / 内饰 0→1 同曲线 → 980ms 整车隐藏；退页反向 300ms；constant 剖切动画整段删除 | 真源无 clippingPlanes/constant 剖切残留（已 grep 确认）；loader + `setInteriorVisible/Opacity/Floor` 渲染线 v5.12 已接；**整车 fade 控制器尚缺**；Kotlin `CABIN_ENTER/EXIT_JS` 仍是旧三层剥除 + emit1.3 路径 | **排队 #29**：镜头侧出进/退页时序控制器，对接渲染三个接口；旧 ENTER/EXIT 整段一起换，不半程单摘 emit/剥层 |
| §15.5 页面归属 | 首页/状态/门窗/灯光/充电/模式=整车；座舱/音效台=内饰包 | 注释已同步；cabin/sound 两机位走内饰包 | 已在 PRESETS/Kotlin 注释标明归属 |
| §16.6/§16.8 构图 | 内饰占宽 55~62%，四周留白；外缘留 40px 渐隐空间，不贴画布边 | 待包场景实帧量 | **排队 #31**：随 camSound zoom 实测一起验收 |
| §17.6 四座投影 | 内饰包机位落定后 `Vector3.project` 重算，禁用设计稿硬编码；旧 1177/1385×668/1028、音效页 1755/2005/1778/2157 全作废 | Compose `SoundStageStatic.projectSeat` 仍是占位四点；HTML 无投影接口 | **排队 #30**：HTML 内加 `projectSeat(index)`（INT 场景节点包围盒取锚点 → project → 归一化 Offset），Compose 桥接；机位落定 + 真机帧验后交四点 |
| §14.2/§15.4 打光 | 座舱页弃 `setInteriorEmit`，改上方补光；接口保留不删 | 旧 ENTER_JS 仍调 emit1.3（过渡路径） | 随 #29 一起替换；不在本轮单摘 |
| §17.7 开工顺序 | 渲染+UI 并行，镜头排队等包；第一版内饰包不含门板 | interior_v1.glb 1,666,944 B 已在 assets/model；包已到位 | 镜头侧不阻塞渲染/UI；锁定机位先行落地 |

## 3. 本轮已改清单

### 3.1 `car_full.html` PRESETS
- `camCabin`：`e: 1.40 → 1.15`，`a: Math.PI/2`、`z: 0.85` 不变；注释标明内饰包归属、不再剥层/自发光。
- `camSound`：复活，`a: FRONT_A`、`e: 0.88`、`z: 0.85`（zoom 待测占位）、`doors: 0`；旧 r2.6/doors3 移除。
- `camDoors`：r7.2 保留待重解，注释挂 §13.4 待办。
- 头注：模型归属（§15.5）、camClimate/camSeat 留档、camSound 复活口径同步。

### 3.2 `HmiCamera.kt` SettingViews
- `camCabin`：phi 9.8° → 24.11°（=90−1.15rad），r0 zoom 体系；注释 v5.7 §14.1。
- `camSound`：theta0 / phi39.58°（=90−0.88rad）/ r0 zoom 体系，复活标注。
- `camDoors`：measured 标 §13.4 待重解。
- 表头注释：内饰包机位走 zoom 体系、r=0 不经通用 flyJs（护栏仍在）。

### 3.3 `VehicleSettings.kt`
- `vsCamFor` 注释更新；sound/ambient → camSound（行为不变）。
- 座舱四浮标旧四点注释标作废，待 §17.6 真投影替换（UI 侧 56dp 圆底图标归 UI 线）。

### 3.4 `OverviewActivity.kt`
- `CABIN_ENTER_JS / CABIN_EXIT_JS` 标注旧过渡路径，随 #29 整体替换；行为本轮未变。
- onCam 处旧 1.40/三层注释同步。

## 4. 排队项与依赖

| # | 事项 | 前置 | 归谁 |
|---|---|---|---|
| 28 | doors 整车入框：扫掠 r/VO，车头车尾收进框、左右栏不压 | 下一共享包装机；整车模型不变 | 镜头 |
| 29 | 双模型交叉时序：整车 fade 控制器 + 进 780ms/退 300ms 与 opacity 同曲线对接；删旧剥层/emit 路径；相机切换不停帧 | 渲染整车 fade 接口或镜头在 HTML 补整车材质遍历；与渲染接口对齐 | 镜头主、渲染配合 |
| 30 | `projectSeat(index)` 真投影四点（cabin 座标点 + sound 皇帝位） | #29 机位落定；包加载进场景 | 镜头（回答渲染待裁二：归镜头线，§17.6） |
| 31 | camSound zoom 实测 + 内饰占宽 55~62% / 外缘 40px 留白验收 | 包进 APK 实帧 | 镜头 |

## 5. 回应渲染线 v5.12 两条待裁

- **待裁一（写锁约定）**：镜头线同意"写前报 SHA、写后报 SHA，非最新就重放锚点"。本轮 HTML 写前基线 `EC49F345…5E7B`，写后 `3E09AA46…7571`，已对上。请设计师拍板写进看板。
- **待裁二（projectSeat 归属）**：归镜头线。§17.6 明确"内饰包机位出来后，四个皇帝位点用 Vector3.project 重算"。渲染线页内不用实现；镜头在 HTML 加投影接口并回报屏幕坐标，Compose `SoundStageHost` 桥接由 UI 线接调用点。

## 6. 未做 / 旧账沿用

- 未 assembleDebug、未覆盖 app-debug.apk；本轮 Kotlin/HTML 改动未经装机帧验证（vc117 为 UI 线包）。
- 旧账沿用：modeNudgeJs 未接 Activity mode 分支；转场起终点 60ms 静止未做；充电环绕速度口径待拍板；门补间 headless ~0.37/s 待真机复核；`__camDbg.d` 视锥拉长旁证不修。
- 已知死路不重踩：几何包围盒投影对机后相机出 NDC/百万 px 垃圾值，像素真值以截图 ground truth 为准；flyTo 第 8 参 scl 必须传 undefined；zoom 体系机位 r=0 不进通用 flyJs。

## 7. 取证/探针

本轮未新增截帧。现有探针：`mu_pages56e.ps1`、`mu_cabin_check.mjs`、`mu_cabin_diag.mjs`；下一验证轮：CDP 先重查 `webview_devtools_remote_<pid>` 再 forward 9333，截帧一律 `adb screencap`（CDP 截图在 MuMu 出近白帧）。

---

# 补充 · v5.7.1 · vc117 装机核对 + doors 扫掠定 r13.0（2026-12-07 18:10）

## A. vc117 只读核对（新预设带入情况）

包 vc117 / 2.31.23 / lastUpdate 17:28:42。CDP 回读：
- camCabin：目标 a1=1.571（π/2）、e1=1.15 ✓；落位 a=1.5708 / e=1.15 / z=0.85，flying=false。
- camSound：e1=0.88 ✓；a1=-1.571 = FRONT_A(1.5π) 归一化 -π/2，同方向 ✓；落位 a=-1.5708 / e=0.88 / z=0.85（zoom 占位待测）。
- 内饰四接口在位（setInteriorVisible/Opacity/Floor + interiorState）；默认 loaded=false、meshes=0；触发加载后 meshes=7 / tris=66,264 / mats=6，与渲染线 v5.12 一致。

## B. doors §13.4 整车入框扫掠（vc117 实帧）

侧视 a=2π / e74° / 门 stage1(0.32) 微开；像素车体宽（2560×1440，y150–1000，排除 x<200 / x>1600）：

| r | 车体宽 px | 判读 |
|---|---|---|
| 11 | 1174 | 车尾压右栏边界（R=1599 被裁），偏紧 |
| 13 | 1039 | 车头≈560 / 车尾≈1560，头尾留白，左右栏不压 |
| 15 | 940 | 余量偏大 |
| 17 | 861 | 车偏小、空场过多 |

**锁定：camDoors r=13.0，e74°，a=侧视，doors=1。** 残留：① 全开（stage3=1.0）横向更宽，需补全开帧复核；② VO 水平居中待门窗页原生路由实框复核（本批帧在整车状态页右栏遮罩下量得）。
帧：`_shots/v57_doors_r11.png / r13 / r15 / r17`；探针 `mu_v57_check.mjs`、`mu_v57_frames.mjs`、`mu_v57_doors_sweep2.mjs`；量幅脚本 `analyze_doors57.py`。

## C. v5.7.1 写后哈希（写前 = v5.7 基线）

镜头线本轮改写：

| 文件 | 大小 | 写后 SHA256 |
|---|---|---|
| `assets/web/v2/car_full.html` | 261,754 B | `241F6760B1F8F7293C15F7B71D146EE9B0EF5C4DDB464C965E1CA536546A4D92` |
| `hmi/ui/camera/HmiCamera.kt` | 14,245 B | `01A25FB30F7632AE18642B98B0EB8ED3FF8905BCF36D9DFE58F226082917102C` |

非镜头线并发写（只读点记录，镜头线未改、不触碰）：
- `composelab/VehicleSettings.kt`：UI 线本轮 17:44 起持续并发写入（Host 加 setInteriorOpacity、占位四点改相对 Offset 等），回执时点文件仍在变动，哈希快照不稳定，以 UI 线自己的写前/写后 SHA 回执为准；镜头线不把它纳入自己的写锁基线。
- `composelab/OverviewActivity.kt` 112,387 B / `3F322202590AC844D679576EF18BE5F411730B0B6B2114CDE20565F99B10F467`，未变。

## D. 排队项状态更新

- #28：r 已扫掠定 13.0；残留 VO 居中 + 全开门宽复核。
- #29：未开工；缺整车 fade 控制器；旧 CABIN_ENTER/EXIT_JS 整段随控制器一起换。
- #30：待 #29 机位落定后加 `projectSeat(index)`（cabin + sound 两套四点）。UI 侧 Host 已留 setInteriorOpacity / projectSeat 入口，静态占位四点待镜头真投影替换。
- #31：**仍阻塞**。整车壳未淡出（#29 未做），内饰包叠在不透明壳下不可分辨；音效页 Compose 遮罩覆盖 3D 视口，screencap 仅剩底部窄条。zoom 与占宽 55~62% / 40px 留白待 #29 交叉时序 + 音效页路由通后实帧扫掠。

## E. 环境备注

MuMu 进程本轮两次自发重启（pid 22829→23084→23518→25060），logcat 无 FATAL/SIGSEGV/tombstone，疑似模拟器内存压力。探针已改每帧重连 CDP + flyTo ms=0 直落（不走中继），规避长连接脱落与 NaN 风险。本轮仍未 assembleDebug；r13.0 几何来自 vc117 上 flyTo override 直落实帧，预设写入待下次出包冷启+轨迹+截图复核。

---

# 补充 · v5.7.2 · vc119 装机复核 + doors VO 居中锁定（2026-12-07 18:25）

## F. vc119 装机包只读复核
包 vc119 / 2.31.25 / versionCode 119 / lastUpdate 18:16:35。CDP 回读：
- camCabin a1=1.571 / e1=1.15 ✓；camSound e1=0.88 / a1=-1.571 ✓；camDoors e1=0.279（74°）/ r1=13 ✓（__camDbg.camR=13）。
- 内饰四接口在位；默认 loaded=false、meshes=0。
- 注意：VO0.07 源码写入 18:20 晚于打包 18:16，vc119 内 doors 仍是 VO=0；r13.0 已进包，VO0.07 待下次出包复核。

## G. doors VO 居中扫掠（vc119 原生门窗页实帧，r13 落位）
视口 200–1600：

| VO | L px | CX px | 判读 |
|---|---|---|---|
| 0.00 | 561 | 1080 | 偏右，尾距右栏 ~35px |
| 0.05 | 434 | 1016 | 右偏收窄 |
| 0.07 | 382 | 990 | 左右留白 175/120，居中 ✓ |
| 0.10 | 305 | 952 | 鼻距左栏 ~85px，过矫正 |

**锁定 camDoors r=13.0 / e74° / 侧视 / VO=0.07 / doors=1。** 全开门 stage3 复核：四门全开横向不超出车身侧投影，r13/VO0.07 不压栏（帧 vc119_doors_fullopen）。

## H. v5.7.2 写后哈希
| 文件 | 大小 | 写后 SHA256 |
|---|---|---|
| `assets/web/v2/car_full.html` | 261,763 B | `F0EA82027F3ABC81E21D200D7EE0995F246735DFDCD9587327CFC6E1EA4E618F` |
| `hmi/ui/camera/HmiCamera.kt` | 14,258 B | `28B6B0FB5F3DE597D352C55A403A3142FD3B350918CC28770B348C90A07A7093` |

VehicleSettings.kt 归 UI 线并发写入，哈希以 UI 线回执为准；OverviewActivity.kt 未变。

## I. 排队项更新
- #28：r13.0/VO0.07 锁定、全开门宽通过；仅余下次出包冷启复核预设落包。
- #29：未开工。HTML 无整车材质遍历淡出；§15.6 交叉控制器/loader 归渲染线，镜头线负责两套模型切换相机不停帧。
- #30：待 #29 落定后加 `projectSeat(index)`。
- #31：仍阻塞（整车壳未淡出 + 音效页遮罩），待 #29 通后实帧扫掠 zoom 与占宽 55~62%。
- 观察：原生门窗页面板「全部关闭」文字与 3D 门态不同步，转 UI 线核对，非相机问题。

---

# 补充 · v5.7.3 · #29 口径纠正 + 交叉骨架对账（2026-12-07 18:40）

## J. 纠正上一轮 #29 记录
上一轮记「HTML 无整车 fade 控制器」是检索关键词未命中（setCarOpacity/carOpacity 等名）。复核真源更正：渲染 v5.13 骨架已在 `car_full.html`——`crossFade(dir,opts)`、车壳遍历 `cfShellApply`/SHELL、`crossFadeBack`、`crossFadeState`，以及 `projectSeat(i)`/`projectSeats`/`setSeatWorld(list)` 投影壳。车壳透明仅首次淡出开一次，半透期 depthWrite=false，收工还原不透明。

## K. vc119 包内探针（pid 26158 / CDP 9333）
`interiorState()` 在位（loaded=false/meshes=0）；`crossFade / crossFadeBack / crossFadeState / setSeatWorld / projectSeat` 在包内 **undefined**。骨架进真源晚于 vc119 打包（18:16:35），下次出包带入后冷启复核。

## L. 镜头签认时间轴（§15.3）
enter 200 / land 780 / end 980 / reverse 300 / easeInOutCubic，与裁决逐条对上；交叉窗 200→980 共 780ms 与相机飞行同窗，切换不停帧。

## M. 交 UI 的接线规格（Activity 文件归 UI）
- 进 camCabin/camSound：并发 `car.crossFade(200,780,980,300,'easeInOutCubic')` + `car.preset('<机位>',780)`，不等交叉完再飞。
- 退内饰页：先 `car.crossFadeBack(300)`，落定后再 preset 外观页。
- 旧 `CABIN_ENTER_JS/EXIT_JS`（剥三层 + emit1.3）整段随接线替换，不半程单摘。
- 四点世界坐标镜头出后 `car.setSeatWorld([[x,y,z]×4])`（主驾/副驾/后排左/后排右，车模空间）；此前 projectSeat 返回 null，不拿设计稿屏幕坐标兜底。

## N. 待办与观察
- #29：骨架在真源；剩 UI 落调用序 + 下次包实帧验曲线。镜头无新增材质逻辑。
- #30：壳在位；四点锚点待内饰包设备加载后取节点包围盒，Offline 不猜。
- #31：交叉可驱动后扫 camSound zoom 与占宽 55~62%/40px 留白；音效页 Compose 遮罩记 UI 侧。
- 观察项（下次包核）：内饰起始 INT.opacity=1 时进页，是否一上来实盖压过淡出中的车壳；若起点不对，曲线起点应为 0，属骨架细节，镜头报现象不改材质。
- 读点哈希：HTML 当前读点 270,549 B / 18:38:17 / `C8075DB1BB8620A02E9708F920E458CB06CF131C9793ACC548348A243806F854`（渲染 v5.13 插入后，镜头 doors 预设保留）；镜头写后基线 v5.7.2 261,763 B / `F0EA8202…4E618F`。HmiCamera.kt 14,258 B / `28B6B0FB…7A7093`（镜头未改）。VehicleSettings.kt 18:36 读点 149,787 B / `E2C785D1…82382964`（UI 并发写，不入镜头基线）；OverviewActivity.kt 未变 `3F322202…10F467`。

---

# 补充 · v5.7.4 · vc120 装机复核 + 锚点取盒（2026-12-07 18:55）

## O. vc120 包身份
versionCode 120 / versionName 2.31.26 / 装机 18:42:36；APK 39,737,085 B / 18:41:25。前包 vc119 2.31.25 / 39,733,869 B / 18:16:35。

## P. v5.13 骨架带入确认（pid 26846 / CDP 9333）
- 接口族在包内全为 function：`crossFade / crossFadeBack / crossFadeState / setSeatWorld / projectSeat`。
- `crossFadeState()` 默认：running=false, t=0, dir=1, enter=200, land=780, end=980, reverse=300, easing=easeInOutCubic, shellOn=false, seats=0。
- `interiorState()` 默认 loaded=false / visible=false / meshes=0 / tris=0 / mats=0。

## Q. 三机位静置回读（静置 1.3s 后 dbgLive；250ms 短读是飞行中陈旧值）
- camDoors：az=0, el=0.2793, zoom=1, camR=13；dCur 四门 0.32 微开（state.doors=1）。
- camCabin：az=1.5708, el=1.15, zoom=0.85。
- camSound：az=-1.5708, el=0.88, zoom=0.85（zoom 占位待测）。
三档目标值全部落包。#28 doors 参数闭环；VO0.07 居中在 vc119 实帧已验。JS 直驱 preset 不切 Compose 侧页面，doors 整车入框目检需经 UI 导航门窗页后再截图。

## R. crossFade 实跑（sound 页）
`preset('camSound')` → `crossFade()`，1.8s 后：loaded=true, visible=true, opacity=1, meshes=7, tris=66,264, mats=6；cf t=1, dir=1, shellOn=true。
截帧 `vc120_sound_cf.png`：内饰 3D 层近黑屏（仅底部隐约座椅形）。vc120 包内是 v5.13 老实现，黑帧由两个叠加因素造成：① 老 root 横扫把包自身同名节点藏掉（v5.14 已修父链跳过，见 §S.1），画面里根本没有内饰；② 补光块尚未进包（见 §T）。31/255 一类低读数是空帧读数，不是内饰明度读数。右侧 3D 视口被 Compose 预设面板 / EQ 控件覆盖。#31 占宽 55~62% / 40px 留白与 zoom 此时无法量幅。
进程随后 26846→27118 重启（socket 断），重启前未跑 crossFadeBack；默认态由进程重启复位，**接口还原路径未在设备上验到**，下轮补 `crossFadeBack(300)` 落帧复核。

## S. #30 锚点取盒（手动 matrixWorld 变换）
CDP 全局作用域无 THREE（three.module.js 是 ES module，THREE 不挂全局），弃用 Box3；探针遍历 geometry.attributes.position 顶点，按 o.matrixWorld.elements 手动变换求世界 AABB（车模空间）：

| 节点 | min | max | center |
|---|---|---|---|
| E16_FangXiangPan | (-0.815, 0.720, 0.204) | (-0.376, 1.051, 0.568) | (-0.595, 0.886, 0.386) |
| E16_YiBiaoTai | (-1.191, 0.551, -0.723) | (-0.543, 1.043, 0.725) | (-0.867, 0.797, 0.001) |
| E16_YiBiaoTai001 | (-0.606, 0.820, -0.171) | (-0.546, 1.004, 0.173) | (-0.576, 0.912, 0.001) |
| E16_YiBiaoTai002 | (-0.866, 0.952, -0.446) | (-0.863, 1.010, 0.447) | (-0.865, 0.981, 0.001) |
| E16_ZhongKong | (-1.109, 0.364, -0.155) | (0.281, 0.760, 0.180) | (-0.414, 0.562, 0.012) |
| E16_ZuoYi | (-0.424, 0.266, -0.703) | (1.446, 1.288, 0.705) | (0.511, 0.777, 0.001) |
| E16_ZuoYi001 | (1.086, 0.518, -0.599) | (1.446, 1.112, 0.601) | (1.266, 0.815, 0.001) |

待核疑点（报渲染线）：
1. ~~vis=false 是否连带隐藏~~ 已在真源自查闭环：vc120 包内是 v5.13 老实现，`intSetOrigVisible` 按名字在 root 横扫，把刚挂进来的包自身同名节点一起藏掉——vc120 枚举到的 7 节点 vis=false 即此现象。真源 2679–2692（v5.14 修）已改：遍历时沿 parent 链跳过 INT.scene 整棵子树，只藏包以外的同源件。渲染注释明确：v5.13 t=1 黑帧读数 31/255 是空帧（画面里根本没有内饰），不是内饰明度读数。下一包先验包内节点 vis=true 再谈补光强度。
2. 节点拓扑与四座位（主驾/副驾/后排左/后排右）非一一对应：E16_ZuoYi 的 x 跨度 -0.424→1.446 疑似合并多座。座垫上表面中心不能直接取节点中心；下轮结合渲染节点归属 + `projectSeat` 真投影落点复核后再 `setSeatWorld`。设计稿旧四点（1755,462 等）仅推算值，禁止兜底写死。

## T. 真源增量（本轮读点）
HTML 读点 276,135 B / 18:55:38 / SHA256 `8A0D654E027DDEA74C5047BE4C12A37A1CCB89E3DB8513BA2700A43A3D404DE6`。vc120 打包 18:41:25 之后渲染写入两块：① v5.14 修 `intSetOrigVisible` 父链跳过包内子树（不再藏包自身）；② INTL 内饰补光块：内饰包整体搬 layer 1，第二遍 overlay 渲染（不清色不清深，按主遍深度叠）；HemisphereLight 上白 #ffffff / 下深紫 #2a1f33；强度经渲染 headless 实测从 0.6 起试调到 **4.0**（max 100，死线 110 留 10 余量；`setInteriorLight(v)` 0–4 可调，光强归渲染/设计师，镜头不改）；`INTL.passes` 自检口；`interiorState().light = {i, layer, passes}`；另附 `crossFadeAt(t)` 冻结 t 供 t=0/0.5/1 三帧验收。**vc120 包内两块都不含，故落位近黑屏；下一包先验包内节点 vis=true + 明度，再谈 #31 构图。**
补光口径对应裁决 §14.2（座舱/音效页上方补一盏灯，半球/平行光 y≈2.2，强度渲染调）与 §17.4（缩到 1/4 能数出四个座位）；路 2（终点只给 0.85 半透壳）、路 3（钣金留边框）与 §15.3 双模型交叉壳淡出口径相左，镜头线不采。

## U. 待办
- #30：等渲染核 vis=false 连带隐藏 + 节点归属；真投影落点复核后出四点世界坐标。
- #31：下一包补光可见后实帧扫 camSound zoom（当前 0.85 占位）与内饰占宽 55~62% / 40px 留白；音效页 Compose 遮罩记 UI 侧。
- #29：Activity 仍走旧 CABIN_ENTER/EXIT_JS；UI 按 v5.7.3 §M 接线规格落调用序；下轮设备补验 crossFadeBack 还原帧 + 中间帧曲线（headless 量不出，需装机）。
- 观察：sound 页空槽位下已有四点示意圈 + 「皇帝位示意·待投影校正」文案（Compose 侧）；projectSeats 空槽返回 null，落位前不出真像素。

---

# 补充 · v5.7.5 · vc122 装机复核：v5.14 自藏修复落地 + 四座真投影 + 可见区偏移裁决（2026-12-07 20:10）

## V. vc122 包身份
versionCode 122 / versionName 2.31.28 / 装机 19:32:14；APK 39,740,329 B / 19:32:01。设备 pid 27823，socket `@webview_devtools_remote_27823`，CDP 9333。

## W. 接口与默认态（vc122）
- 接口族全 function：`crossFade / crossFadeBack / crossFadeState / setSeatWorld / projectSeat / projectSeats / setInteriorLight / crossFadeAt / interiorState / preloadInterior`。
- 页面落 sound 页后 interior：loaded=true / visible=true / opacity=1，meshes=7 / tris=66,264 / mats=6；`light={i:4, dir:0.3, layer:1, passes:1562}`；CF t=1 / shellOn=true / seats=4。
- 三机位静置 1.3s 回读：
  - camDoors az=0 / el=0.2793 / zoom=1 / camR=13，四门 0.32 微开；
  - camCabin az=1.5708 / el=1.15 / zoom=0.85；
  - camSound az=-1.5708 / el=0.88 / zoom=0.85。
  三档锁定值全部落包，与 v5.7.2 台账一致。

## X. v5.14 自藏修复落地确认
vc120 枚举到的 7 个包内节点 vis=false，vc122 枚举全为 `vis=true / op=1`（FangXiangPan / YiBiaoTai / YiBiaoTai001 / YiBiaoTai002 / ZhongKong / ZuoYi / ZuoYi001）。老 root 横扫藏掉包自身的问题已消，父链跳过 INT.scene 子树的修复在包内生效。

## Y. 四座真投影（设备实测）
设备 WebView CSS 962×541 / backing 1443×811 / dpr 2.66；px 随画布缩放，**u/v（0..1）才是分辨率无关契约**，UI 落点位应取 u/v 不取 px。

| 序 | 座位 | u | v | px(x,y) | z | onScreen |
|---|---|---|---|---|---|---|
| 0 | 主驾 | 0.5406 | 0.5281 | 520.1, 285.7 | 0.9929 | true |
| 1 | 副驾 | 0.4596 | 0.5281 | 442.2, 285.7 | 0.9929 | true |
| 2 | 后排左 | 0.4619 | 0.3396 | 444.4, 183.7 | 0.9933 | true |
| 3 | 后排右 | 0.5383 | 0.3396 | 517.8, 183.7 | 0.9933 | true |

与渲染 headless 2560×1440 实测归一化值偏差 <0.003，投影链路（SEAT_W → carScene.localToWorld → project(camera) → 画布）一致。

## Z. 世界坐标复核（#30）
SEAT_W 四组：主驾 (-0.05, 0.60, 0.35) / 副驾 (-0.05, 0.60, -0.35) / 后排左 (1.20, 0.60, -0.35) / 后排右 (1.20, 0.60, 0.35)。
对照镜头线手算世界 AABB：前排落在 ZuoYi 盒 x[-0.424,1.446] / y[0.266,1.288] / z±0.705；后排落在 ZuoYi001 盒 x[1.086,1.446] / y[0.518,1.112] / z±0.601，几何位置合理。y=0.60 取在座垫上表面高度，座椅对应关系待出帧目检。§17.6 世界坐标归属镜头线；当前四组为渲染按设计师 turn1030 填入，镜头线复核通过、本轮未改值。

## AA. 可见区偏移：问题定位与路由待拍板
帧 `vc122_sound.png`（2560×1440）：右半 3D 可见区（设计稿 x1420–2540 / y0–1000）内，内饰紫相像素仅贴左缘 x1420–1508；内饰几何整体居中偏左，右半可见区几乎看不到座椅。设计稿四点带 x1755–2157（u0.685–0.843），当前四座簇中心 u≈0.500，横向需右移 Δu≈+0.26。

代码事实：CarStage WebView 整屏铺满（OverviewActivity 651 行 Box fillMaxSize），projectSeat 整幅像素即屏幕像素，不存在容器内子画布。
- 路 A（镜头倾向）：相机侧 ViewOffset / 横向目标平移，把内饰推进右半可见区；投影随相机走，dots 自动落在座椅屏幕位置。与 camStatus / camCharge 既有 VO 链路同族。
- 路 B：不动相机，UI 按整幅真投影画点，设计带 1420–2540 按整幅口径重算。
- 倾向 A 的依据：定稿 89 行「座位点直接坐在 3D 座椅上，这是一起出现的证据」；路 B 会出现点在右半、座椅在左半的错位。
- 实现约束：现有 VO 夹在 0..0.35 且正向只把物体左移；右移需要 signed VO 或目标点 x 平移。html 归渲染所有，镜头出参数、不直接改 html。
- 横向杠杆扫掠（设备只读，未改源码）：
  - 方位角 ±0.15 rad：簇中心 u 0.500 → 0.509 / 0.491（±0.009），前视机位下旋转几乎不产生横移；Δu +0.26 靠方位角买不到，排除 az 杠杆。
  - VO 正向：+0.15 → 簇中心 u 0.350（Δ−0.150）；+0.30 → 0.200（Δ−0.300），Δu ≈ −VO 线性。要右移 Δu +0.26，需 VO ≈ −0.26（待钳位放开后实帧扫掠定值）。

## AB. #31 构图量幅
zoom 仍 0.85 占位；内饰未进入右半可见区前，占宽 55~62% / 40px 留白无法量幅。待偏移方案落地、内饰入可见区后实帧扫掠定 zoom。

## AC. 源码读点（本轮镜头未改文件）
- `car_full.html` 279,840 B / 20:10:03 / SHA256 `019A377B2F45217C69DE725E9F6AF81AFD0BBDC2B31A5CC32E2667023606BC6E`。
- `HmiCamera.kt` 14,258 B / `28B6B0FB5F3DE597`（镜头未改）。
- `VehicleSettings.kt` 152,436 B / `C46554F6B4644294`（UI 并发写）；`OverviewActivity.kt` 114,456 B / `69F7C8F9305E3096`（UI 并发写）。

## AD. 观察与待办
- 读数口疑点：`interiorState().light` 报 `i:4, dir:0.3`，与源码 INTL.intensity=2.6 / dirIntensity=3.6 命名口径对不上，交渲染核字段映射；passes 1562 为第二遍自检计数，非异常。
- 渲染 v5.15 撞墙三选边（保 max110 / 保均值 R60 / 放宽 B84）与 specular 复活（turn1035，max 放到 160）属设计师 / 渲染裁决，镜头线不参与选边。
- #29：Activity 接线仍待 UI 按 v5.7.3 §M 落；下轮设备补验 crossFadeBack 还原帧 + 中间帧曲线。
- #30：世界坐标复核通过；待偏移落地后目检四座与座椅对应关系。
- #31：待偏移方案定后扫 zoom 与占宽留白。

## AE. v5.7.6 · camSound 斜俯视重扫（裁决 turn1060 · 2026-12-07 20:23 · vc123）

**裁决变更**：现行 camSound（FRONT_A / e0.88 / z0.85）作废；旧偏移量 VO≈−0.26、右移 780 全部取消。路由 A 机制照旧（相机侧、只对 camSound），数值随新机位定。

**设备底数**：vc123（2.31.29 / versionCode 123，装机 20:13:36），包内 html 279,840 B / `019A377B…06BC6E`（v5.16 已进包）。探测期间进程三次重启（pid 28222→28560→28873→29108），logcat 无 FATAL/SIGTRAP，shared_image 告警属正常 GPU chatter；重启后 interior 仍 loaded=true / 7 网格 / 66,264 面。

**角度/距离粗扫（基线 a3.813/e1.02/z0.58，无 VO）**：覆盖 a 3.613/3.813/4.013、e 0.95/1.02/1.10、z 0.50/0.58/0.65 六组——占宽 35–50%、上黑 44–54%、右 gap 564–724px、x2400 后零紫相列。a/e/z 对横纵向构图位移很弱；横移杠杆仍是 VO（印证上轮：az ±0.15 rad → Δu ±0.009，方位角无效）。

**路由 A 偏移组合实测（2560×1440，判据带 x1420–2540 / y0–1000）**：

| 组 | a | e | z | vov | vox | 上黑 | 下黑 | 右缘 | 目检 |
|---|---|---|---|---|---|---|---|---|---|
| C1 | 3.813 | 1.02 | 0.50 | +0.12 | −0.30 | 0% | 0% | 出血 | 塞满带内，顶边头枕被切 |
| C2 | 3.813 | 1.02 | 0.56 | +0.02 | −0.28 | 12.4% | 0% | 出血 | 方向盘+扶手+后排长椅同框 |
| C3 | 3.813 | 1.10 | 0.56 | +0.02 | −0.28 | 11.3% | 0% | 出血 | 后排座垫可读度略优于 C2 |

**推荐锁定（待落包复帧确认）**：camSound `a=3.813, e=1.10, z=0.56`；视口 `vov=+0.02, vox=−0.28`。备选 C2：e=1.02，其余同。镜头线未改任何源码/预置；参数交渲染写 html PRESETS，Kotlin Pose 台账随包更新。

**C3 四座真投影（设备实测，u/v 为分辨率无关契约）**：

| 序 | 座位 | u | v | z |
|---|---|---|---|---|
| 0 | 主驾 | 0.827 | 0.436 | 0.989 |
| 1 | 副驾 | 0.751 | 0.588 | 0.989 |
| 2 | 后排左 | 0.586 | 0.374 | 0.989 |
| 3 | 后排右 | 0.663 | 0.234 | 0.990 |

全 onScreen。座椅簇目检约 x1430–2300，占视口约七成，贴 70% 上限；落包后复帧核 55–70% 占宽与后排座垫可读度。

**light 字段映射坐实**：渲染已补字段，`interiorState().light = { i: 半球强度 2.6, dir: 方向光强度 2.8, dirI: 2.8, f0: 0.3, layer: 1, passes }`。早前疑点读数口径为旧版；「dir=F0=0.3」的猜测不成立——dir 是方向光强度，f0 才是 specular 0.3。

**待办**：
- #29：UI 已把 crossFade 推迟到 `info().ready`；下轮设备复验 crossFadeBack 还原帧 + 中间帧曲线。
- #30：新机位下目检四座与座椅（座垫/靠背）对应关系。
- a 向 3.6 / 4.0 在带 VO 组合下未扫；落包后若侧视角偏再补。
- 细线几何：渲染已 junkHidden `E16_YiBiaoTai002`（设计师 20:14 标悬空细长件）。

---

## v5.7.7 · C3 定案 + 所有权收口（20:26 裁决 turn1065）

**camSound 机位定案（采纳 C3，备选 C2 作废，不再扫）**：
- `a=3.813, e=1.10, z=0.56, vov=+0.02, vox=−0.28`。
- 四座真投影（设备实测 u/v；换算 2560×1440 px）：主驾 u0.827/v0.436 → (2117,628)；副驾 u0.751/v0.588 → (1923,847)；后排左 u0.586/v0.374 → (1500,539)；后排右 u0.663/v0.234 → (1697,337)，全在 1420–2540 内、onScreen。
- UI vc124 已验：四点走 projectSeat 动态取值，与投影误差 ≤2px；连续 3 帧（≈1.2s）取不到才回退中心点 (1980,592)，单帧抖动不回弹。

**html 所有权规则（本轮起执行）**：
1. `car_full.html` 唯一写者是渲染线；镜头线只出参数 {a,e,z,vov,vox}，写进回执与 lens.txt，不直接改 html。
2. 渲染按参数落包，回执首行报「写前 SHA → 写后 SHA」+ 机位三值，并写「camSound 已按镜头 §15 落地，值=…」。
3. 镜头验收只验包内 html，不验镜头自己改的那份。

**占宽口径（以后报数必须写清分母）**：
- 口径 A：内饰 AABB 在画面里的宽 / 1120（视口宽）。
- 口径 B：画面内可见内饰像素宽 / 1120。
- C3 实测：可见内饰 1434→2406 ≈ 972px = 86.8%（口径 B）；超原 55–70% 上限不改判——左侧被 UI 面板裁掉，可见部分 75–85% 可接受。两种分母不得混报。

**渲染 v5.17 回执要点（镜头侧知悉）**：
- 细长件 E16_YiBiaoTai002 为退化残片，默认 junkHidden（?junk=0 复原）；图上条子是仪表台本体凹槽/出风口饰条，合法结构不删。
- INT.loading 失败回调已复位 null，可重试（原 rejected Promise 缓存导致一次失败永久坏）。
- 后排 y0.60 向下采样首个朝上面 0.6001，压在座垫；SEAT_W 不动，图上偏靠背归机位。
- light 正式口径：`{ i: 半球强度 2.6, dir: 方向光强度 2.8, dirI: 同值, f0: 镜面 F0 0.3, layer, passes }`；早前「dir=F0」为字段名误读，已更正。

---

## v5.7.8 · crossFadeBack 还原帧设备复验（vc124 / 2.31.30，20:35 MuMu）

**装机包**：vc124，2.31.30，APK 39,775,030 B / `30605BB5…F625FA`，包内 html 281,306 / `11E3F61E…1E4763`（与 UI 20:16 回执一致）。

**还原路径复验通过（模型侧）**：
- 进页态（重启后残留）：interior loaded=true / visible=true / opacity=1，cf t=1 / dir=1。
- 调 `crossFadeBack(300)` 后静置：interior **visible=false / opacity=0**，cf **running=false / t=0 / dir=0**；源模型让位件复位（to=0 完成分支 intSetOrigVisible(true) + cfShellApply(1)）。
- 还原帧 `vc124_cf_back.png`：白车车壳还原在屏，无紫色内饰叠层；左侧声音页 UI 面板在位。

**环境观察项（非控制器逻辑缺陷，记录备查）**：
1. 退页动画在 app 被切到后台期间挂起：`document.hidden=true`、visibilityState=hidden，rAF 被挂起，CF step 不推进（running=true / t 卡在 1 / dir=0）；切回前台后 rAF 恢复（raf 间隔 16ms），动画补跑完并正常落到终态。产品侧若在后台期间发起退页，回到前台会补跑，不丢终态。
2. 探测期间 overview 进程两次被杀（无 FATAL/SIGSEGV/SIGTRAP，logcat 仅系统噪声与 shared_image 类 chatter），与本轮历史 MuMu 不稳一致；本轮 enter 帧未能重拍，进页视觉沿用 UI 会话 v124_pop（斜俯视铺满右半、出血到 2559）。
3. 中间帧曲线（rAF 逐帧 op 曲线）本轮未量：后台挂起 + 进程重启打断；留待真机或 MuMu 稳定态补测，headless swiftshader 量不出（既有死路）。

**包内 html 机位现状（按所有权规则验包、不验镜头自改版）**：
- 包内 PRESETS.camSound 仍为旧值 `a=FRONT_A / e=0.88 / z=0.85 / v=0 / x=0`；**C3（a3.813/e1.10/z0.56/vov+0.02/vox−0.28）尚未落进 html**，待渲染线按镜头 §15 落地。
- 设备上生效机位走 Kotlin Pose（HmiCamera.SettingViews / flyJs）路径，html PRESETS 仅作兜底降级值。

**剩余待办**：渲染把 C3 落进包内 html 后，在包里复帧核占宽（写明分母口径）、上下黑 ≤15%、右缘出血、三要素同框、四座落座垫；不验镜头自己改的那份。

**v5.7.8 补正（20:36 核 inbox）**：
- 渲染 v5.17 写后真源为 **282,925 B / `B4E68505F9F303487413921EEB5A4F4702E47ED9C03938271EB642D5FCA420B4`**（写前 279,840 / 019A377B，先 .bak bak_1207_v517）；vc124 包内 281,306 / `11E3F61E…1E4763` 早于该版，属旧包。
- 渲染盘上最新版仍未落 C3（回执原文「camSound 等新机位，渲染线不碰相机」）。
- 尖刺二次定位结论（渲染 v5.17）：非独立节点，长在台体 E16_YiBiaoTai 自身右端 z≈−0.70 下缘，世界最长边 0.40–0.42m / 屏上 190–200px，判为台体端面收边三角；全包 284 个 >0.30m 长三角、坏顶点 0；真消除需在 z=±0.71 补封口面，待设计师确认。

---

## 十二、v5.7.9 · vc128 包内 C3 解包 + 四座契约复测 + vox 口径答复（21:46 MuMu）

### 1 本轮改了什么
- 镜头线未改 html/kt（所有权规则：html 唯一写者渲染线）。
- 新增/复用探针与脚本（宝宝机 `_shots\`）：`prof_vc127.py` 826 B（列/行桶紫相剖面）；`mu_vc124_cf.mjs` 2,512 B（kickenter/kickpreset/state 复用）；解包留档 `vc127_pkg.html` 297,050 B / `098C570A…BFB104`、`vc127_base.apk` 39,781,570 B / `F0946FEC…`。
- vm `inbox/lens.txt` 追加本段（写前 21,203 B / `9458629f…8bbc67e`；写后 25,659 B / `73ce7fa9…ae66adb`）；本地本文件同步。

### 2 证据
- `vc127_c3.png` 2560×1440 / 569,843 B（home 台架，C3：a=3.813 / e=1.10 / z=0.56 / vov=+0.02 / vox=−0.28）：上黑 112 行=11.2%、下黑 0 行=0%、右 gap 0、x>2400 共 140/140 列有掩膜、覆盖 31.1%、mean RGB (59.3,48.6,80.7)、max 211；列桶 x1420–1919 密集、1920–2419 稀疏、2420–2519 回升；行桶 y112–999 连续。
- `vc128_c3.png` 2560×1440 / 261,509 B（门窗页 UI，非 C3 构图，不作占宽依据）：覆盖 2.2%、下黑 25.4%、右 gap 141px、x>2400 0/140 列、mean RGB (34.6,37.6,43.4)、max 115。
- 包内 html 解包：297,050 B / SHA256 `098C570A5927285850635F104982C6196385973CE61DDF614688906914BFB104`；camSound 行 `{ a: 3.813, e: 1.10, z: 0.56, v: 0.02, x: -0.28, doors: 0 }`。
- 噪声底：本轮未跑双阈值扫描；沿用渲染 v5.18 同配方 th6 550px/0.0149%、th2 3,722px/0.101%。

### 3 实测数字
vc128 设备复测（kickenter 静置 2s → kickpreset('camSound',0) 静置 2s → state 读）：
- 四座 u/v / z：seat0 主驾 0.82685 / 0.43523 / 0.98917；seat1 副驾 0.75117 / 0.58758 / 0.98884；seat2 后排左 0.58601 / 0.37394 / 0.98930；seat3 后排右 0.66326 / 0.23324 / 0.98960；全 onScreen。
- 对 C3 契约（0.827/0.436、0.751/0.588、0.586/0.374、0.663/0.234）：|Δu|≤0.00024、|Δv|≤0.00077。
- dbg d=8.601、tgt [0.001,0.732,0]；interior loaded=true、meshes 7、tris 66,264、mats 6、longTris 284、junkHidden [E16_YiBiaoTai002]；cf t=1、latched=true、commits=1、committedVisible=true、visCommits=1、delayMs 312；tries=1、fatal/degraded/carFatal=false。
- 源码口径（包内 html）：L529/544 `camera.setViewOffset(w,h,w·VO,h·VOV,w,h)`；L2217/2218 表 `v→VOV`、`x→VO`；L2312/2313 flyTo 第 7 参 vov→VOV、第 8 参 vox→VO。

### 4 异常与怀疑
- 声音页 C3 整屏帧未拍到：现有两帧分别在 home 台架、门窗页 UI；三要素（方向盘+中央扶手+后排座垫）声音页同框未目检，未确认。
- vc128 帧投影 u/v 与屏上像素位置对不上（seat0 u0.827 应在 x≈2117，帧上内饰最右≈1450）；视口 CSS 尺寸口径未确认，与工程线 MuMu 假横屏观察项同源，未确认。
- vc127 旧包（UI turn2910：APK 39,779,834 / `8046B1B8`、html 292,139 / `9ADC02F2`）已被 vc128（versionCode 128，21:42:10 更新）覆盖；盘上无 vc127 apk 留档，本轮解包验的是 vc128。
- 口径 A（AABB 宽/1120）与口径 B（可见内饰像素宽/1120）均未在声音页落数。
- 探测期间 overview 进程重启一次（pid 2401→2830）；logcat 未查 FATAL/SIGSEGV。

### 5 没做成的事
- 未拍声音页 C3 干净帧；未量口径 B 可见宽；未做三要素同框目检。
- 未复跑 crossFadeBack（v5.7.8 模型侧已过）；crossFade 中间帧/退页帧曲线未量。
- 未核对 UI 侧 HmiCamera.kt Pose 表是否同步 C3（镜头不写，待 UI/工程回执）。

### 6 下一轮建议
声音页入口帧补拍 C3 干净帧，量口径 B 可见宽并目检三要素；工程线先报 webview clientWidth/Height 与 innerWidth/Height 锁定视口口径。

### 附：设计师 turn1151 两问答复
- ① vox 定性：**相机视锥横向偏移**。vox→VO→`setViewOffset` offsetX=w·VO；vov 同族纵向 offsetY=h·VOV；模型节点 matrixWorld 不动，无世界位移。PRESET `x` 与 flyTo 第 8 参 vox 同一量纲（屏宽比例 0–1），渲染 v5.18「两边 vox 量纲未确认」据此关闭。
- ② 1686→1226 是否所要：收窄是**视锥横移 + 左右出血裁切**合成的投影 AABB 变窄，模型本体宽度未变。C3 定案目标是右缘出血到画布边 + 后排座垫可读 + 四座全在屏，不以 AABB 保持全宽为判据；该收窄是 C3 的预期副作用，不是内饰变窄。可见宽（口径 B）待声音页帧确认。

看

---

## v5.7.10 setting 默认机位收进 3D 视口带（P0，设计师 turn1171 下发）

### 1 本轮改了什么
- 新增探针 `_shots/mu_setting_sweep.mjs` 1,940 B / SHA8 `47F2D581`（read / preset / fly 三态；flyTo 第 9 参 rr 米制半径，scl 传 undefined）。
- 镜头线未改 html（`car_full.html` 唯一写者为渲染线）；本轮只出参数，落表归渲染。
- 拟改 PRESETS.setting（源码现态 L2173：`{ a:HOME.a, e:HOME.e, z:1, r:R_SET=17.6, v:0, x:0.035 }`）：**仅 r 17.6→19.0、x 0.035→−0.24**；a/e/z/v 不动。
- 目标预设：`{ a: HOME.a, e: HOME.e, z: 1, r: 19.0, v: 0, x: -0.24 }`。

### 2 证据
- `vc128_setting_page.jpg` 142,711 B / `2B42D0BE`：设置页根帧旧预设基线（白车壳，Compose 左栏座舱/整车状态/门窗/灯光/声音/充电/驾驶模式）。
- `vc128_setting_r19.png` 306,998 B / `048B9700`：候选机位 home 台架帧（Compose 首页覆盖层，非设置根帧）。
- `vc128_setting_vox24.png` 327,054 B / `6C54C6D0`：r17.6/vox−0.24 对照帧。
- `vc128_setting_vox28.png` 311,492 B / `210BD10E`：r17.6/vox−0.28 对照帧（右缘余量不足，弃）。
- `vc128_setpage_r19.jpg` 120,493 B / `3700E0BA`：误落声音行交叉帧（内饰紫相，不作 setting 外观构图依据）。
- 候选机位：a=−2.133 rad（=HOME.a）/ e=0.09 rad（=HOME.e）/ z=1 / r=19.0 m / vov=0 / vox=−0.24。
- 基线旧机位：a=−2.133 / e=0.09 / z=1 / r=17.6 / vov=0 / vox=0.035。

### 3 实测数字
视口 CSS 962×541，dpr 2.6625（UI turn2915 口径）；探针 `car.bbox('car')` 返回 CSS px，静置 1.3s 单次读数（噪声底：接口取整 ±1 CSS px，未三趟取均值）。判据带 x1420–2540 / y0–1000（设备 px）= CSS x533.4–953.9 / y0–375.6。

| vox | r(m) | L CSS | T CSS | R CSS | B CSS | w | h | L 设备 | R 设备 | 判定 |
|---|---|---|---|---|---|---|---|---|---|---|
| 0.035 | 17.6 | 287 | 201 | 639 | 355 | 352 | 154 | 764 | 1701 | L 出带（压左栏） |
| −0.12 | 17.6 | 436 | 202 | 788 | 357 | 352 | 155 | 1161 | 2100 | L 出带 |
| −0.18 | 17.6 | 493 | 202 | 846 | 357 | 352 | 155 | 1313 | 2253 | L 出带 40 CSS |
| −0.24 | 17.6 | 551 | 202 | 903 | 357 | 352 | 155 | 1467 | 2405 | 入带，左余量 18 CSS |
| −0.28 | 17.6 | 590 | 202 | 942 | 357 | 352 | 155 | 1571 | 2508 | 入带，右余量仅 12 CSS（弃） |
| **−0.24** | **19.0** | **562** | **207** | **888** | **350** | **326** | **143** | **1496** | **2365** | **入带：左余 28.6 CSS / 右余 65.9 CSS / 上余 / 下余 25.6 CSS** |
| −0.24 | 20.5 | 572 | 211 | 874 | 343 | 302 | 132 | 1523 | 2327 | 入带，车偏小（备选未采） |

- 候选垂直：T 548 设备 / B 929 设备，带内（0–1000）。
- 候选壳宽 868 设备 px，占带宽 1120 的 77.5%。
-  sweep 全程 state ready / gear P / doors 0；dbg tgt[0.002,0.724,0]，punchK=1，s=1。

### 4 异常与怀疑
- `bbox('car')` 只计车壳，不含地面阴影/反射；UI turn2915 像素扫 x112–2142 含阴影与暗轮，比探针壳宽，阴影外扩量未在设置根帧量到（未确认）。
- 探测中 overview 进程重启一次（pid 3724→5352），重 forward 9333 后恢复；logcat 近 200 行无 FATAL/SIGSEGV/SIGTRAP，成因未确认。
- 候选机位未在设置页根帧（座舱行、白车壳）落对照帧：点开设置后 Compose 默认落声音行交叉帧；探针 flyTo 只动 webview 相机，行切换会回盖预设（未确认根帧候选构图）。
- a/e 继承宿主 HOME（实测 −2.133/0.09）；宿主 URL 改 a/e 时 setting 跟随，属现设计。
- 探针内 `azim/elev/zoom` 为模块闭包不可达，cam 表达式报 ReferenceError；机位真值以 `__camDbg.d/camR` + bbox 行内 azim/elev 为准，不影响结论。

### 5 没做成的事
- 未拍设置根帧候选机位对照帧；未量阴影/反射在带内的外扩真值。
- 未改 html / 未出包；参数待渲染落表后设备复帧。
- 未核 Kotlin `HmiCamera.SettingViews` 与 `VehicleSettings.vsCamFor` 三方表一致性（镜头不写，待回执对齐）。

### 6 下一轮建议
渲染落 r19.0 / x−0.24 后，工程进设置页根帧拍候选对照帧，探针 bbox 四角 + 像素阴影扫双口径复核左右余量。

看

---

## v5.7.11 §16.4.3：Kotlin / html 三方机位表一致性核对（只读，未改代码）

### 1 本轮改了什么
- 未改任何源码 / html / kt（镜头所有权外）。核对落本地回执 + vm inbox。
- 核对对象：`car_full.html` PRESETS.setting、`HmiCamera.kt` Setting/SettingViews、`VehicleSettings.kt` vsCamFor、`OverviewActivity.kt` 下发路径。
- 指纹：html 299,803 B / `FE9691B2`（setting 行已被渲染 v5.21 落 `r:19.0, x:-0.24`）；`HmiCamera.kt` 14,258 B / `28B6B0FB`；`VehicleSettings.kt` 154,637 B / `D61138B8`。

### 2 证据
- html L2197：`setting: { a: HOME.a, e: HOME.e, z: 1, r: 19.0, v: 0, x: -0.24 }`；L2193–2196 注释记 v5.21 §22.3 落值依据。
- Kotlin `HmiCamera.Setting` L118–126：thetaDeg −32.2 / phiDeg 84.8 / rMeters **17.6** / vov 0 / voh **0.035**。
- `vsCamFor` L581–595：只映射子页键 → html PRESETS 键名（camCabin/camSound/camMode/...），**无数值**；根行回 `setting`。
- 下发路径：运行时进设置 `OverviewActivity.kt:343/363` → `gotoSetting()` → web `preset('setting')`（html 表）；冷启直达 `bootSettings` → L699 `coldStartQuery(HmiCamera.Setting)` 拼 URL `a/e/r/v/x`，URL 值压过 html 兜底（html L2234–2242）；`settingJs()/homeJs()`（L209/212）全工程无调用方，死代码不下发。

### 3 实测数字
| 项 | html PRESETS.setting | Kotlin Setting | 一致性 |
|---|---|---|---|
| r | 19.0 | 17.6 | ✗ 差 1.4 m |
| x / voh | −0.24 | 0.035 | ✗ 差 0.275，符号相反 |
| a / theta | HOME.a（URL azim 4.15） | theta −32.2° → azim 237.8° = 4.1504 rad | ✓ |
| e / phi | HOME.e（0.09） | phi 84.8° → elev 5.2° = 0.0908 rad | ✓ |
| v / vov | 0 | 0 | ✓ |

- 符号口径：Kotlin voh 正=画面左移；html VO 正→Δu≈−VO（左移），同号，−0.24 两侧同号无需翻转。
- html L72 VO 初始化 clamp `0..0.35` 只作用 URL `vo=` 底值；URL `x=` / preset / flyTo 路径不经 clamp，负值可落（camSound −0.28 包内已跑通）。
- 基线 URL L694 `azim=4.15&elev=0.09&vo=0.13`：`vo=0.13` 是非设置冷启底值，bootSettings 被 coldStartQuery 的 `x=` 覆盖，不随 setting 改；观察项。

### 4 异常与怀疑
- **第二份真值未同步**：Kotlin `Setting.rMeters/voh` 仍旧值。运行时进页不吃 Kotlin 表；只有冷启直达（`--ez openSettings`/bootSettings）首帧走 Kotlin URL，且该分支注释明确不补 gotoSetting（L356–357）——即冷启直进设置页首帧会停在旧 r17.6/x0.035 构图，不被 html 新值盖掉。是否影响量产路径（真车上设置入口是否走 bootSettings）未确认。
- `settingJs/homeJs` 死代码路径若日后被接回，同样会下发 Kotlin 旧值，未确认。
- 设备仍 vc128 旧包（包内 html 098C570A），html v5.21/kt 差异均为盘上源码口径，未装机复验。

### 5 没做成的事
- 未改 kt（镜头不动代码）；Kotlin 行镜像改动归 UI/工程线落。
- 未出 v129 包；设置根帧候选对照帧、阴影双口径复核仍挂 §16.4.1/2。
- 声音页 C3 干净帧 + 口径 B 可见宽未补。

### 6 下一轮建议
UI/工程线把 `HmiCamera.Setting` 镜像为 rMeters 19.0 / voh −0.24（theta/phi/vov 不动），出 v129 后镜头在冷启直达与运行时进页两条路径各拍根帧对照，双口径复核四角余量。

看

---

## v5.7.12 · vc129 冷启直达设置页首帧独立对照（§18.7/18.8）2026-12-07 22:46

### 1 本轮改了什么
- 源码 / html / kt 未改；镜头侧仅追加回执段 + 只读探针。
- 探针 `_shots\vc129_cold_read.mjs` 1,448 B / `FA1DA348`（href / state / bbox / interiorState / camDbg 只读）。

### 2 证据
- 帧 `_shots\vc129_cold_setting.png` 664,923 B / `1F52E933`，2560×1440，adb screencap（CDP 截图不用）。
- 包：vc129 APK 39,783,050 B / `8D3F08E7`；解包 html `car_full.html` 300,186 B / `CE062FCC`，L2200 `setting: r19.0 / x−0.24` 在。
- 机位：运行时 cam 回读 a=0, e=0.279, z=1, camR=13；URL `pose=setting&a=4.150393&e=0.0908&r=19&v=0&x=-0.24`。

### 3 实测数字
- versionCode 129 / 2.31.35；pid 7428；ready=true；int loaded=true / visible=false，tris 66,264。
- `bbox('car')` CSS：L118 T168 R708 B385，VW962 / VH541，w590 h217，cx0.4294 cy0.5115；state doors=1，四门 true，gear P。
- 像素（噪声底 ±1 px）：g>110 亮像素 bbox L81 T39 R2362 B1122；g>180 车身相 L81 T39 R2291 B911；带 x1420–2540 / y0–1000 亮 100,823 / 1,120,000 px（含右侧 Compose 面板文字与「完成」按钮，非车身；车身右缘目检 ≈1400 设备 px）。
- 目检判据：车头朝左，未压左列 灯光 / 声音 / 充电；车身主体在左中区，未进 1420 以右主可视带。

### 4 异常与怀疑
- §18.9：首帧 cam 回读 a=0 / e=0.279，与 PRESETS.setting（a≈4.15 / e0.09）不一致；只报不一致，不下结论，宿主侧。
- URL 已带 Kotlin 镜像新值 r19 / x−0.24，运行时相机落在 doors 机位（camR13 / e0.279 / doors=1）：是 settingsDetail=doors 触发 doors preset 覆盖 URL，还是 URL a/e/r/x 未被套用 —— 未确认。
- 本帧为门窗子行帧，非 setting 根帧（座舱 / 整车状态行白壳）；根帧未拍。
- crash buffer 空，logcat 无 FATAL / SIGSEGV / SIGTRAP。

### 5 没做成的事
- 运行时 gotoSetting 路径对照帧未拍（§18.4 待 vc130）；setting 根帧、阴影/反射双口径、声音页 C3 干净帧未拍；首帧 URL 值未套用成因未定位。

### 6 下一轮建议
- 工程 / UI 确认冷启直达 doors 子行是否该走 doors preset；vc130 出包后两路（冷启直达 / 运行时进页）各拍根帧同机位对比。

---

## v5.7.13 · vc129 档 A 设置根帧冷启对照（§18.12/18.13）2026-12-07 23:02

### 1 本轮改了什么
- 源码 / html / kt 未改；镜头侧仅追加回执段。探针沿用 `vc129_cold_read.mjs` 1,448 B / `FA1DA348`。

### 2 证据
- 帧 `_shots\vc129_root_setting.png` 398,446 B / `815071DB`，2560×1440，adb screencap。
- 包（上轮解包验在）：vc129 APK 39,783,050 B / `8D3F08E7`；包内 html 300,186 B / `CE062FCC`；versionCode 129 / 2.31.35，pid 7944。
- 机位（运行时回读）：azim −2.133，elev 0.09，zoom 1，camR/d=19；URL `a=4.150393&e=0.0908&r=19&v=0&x=-0.24`。

### 3 实测数字
- 目标 setting 四值：a −2.132792（=4.150393−2π）/ e 0.0908 / z 1 / r 19.0。容差 ±0.02。
- 偏差：Δa ≈ 0.00021 rad；Δe ≈ 0.0008；r=19；z=1 —— 四条全在 ±0.02 内。
- `bbox('car')` CSS：L562 T206 R888 B349，VW962 / VH541，w326 h143，cx0.7537 cy0.5134。
- 设备 px（dpr 2560/962=2.6611，1440/541=2.6617）：L1495.5 T548.2 R2363.1 B928.7；左余（1420 基准）75.5 px，右余（2540 基准）176.9 px。
- 像素（噪声底 ±1 px）：g>110 亮 bbox L81 T39 R2362 B1122；g>180 车身相 L81 T39 R2299 B878；带 x1420–2540/y0–1000 亮 100,088 / 1,120,000 px（含右侧「1 人/4 座」白字覆盖层，非车身）。
- 判据：① 车身不出 1420–2540（L1495.5 ≥1420，R2363.1 ≤2540）✓；② 车头不压左栏 灯光/声音/充电（L1495.5 ≥ 三行数值区右界 800）✓；③ cam 落 setting 四值 ±0.02 ✓。三条全过，setting 机位在冷启直达根帧落定。
- int loaded=true / visible=false，tris 66,264；ready=true，gear P。

### 4 异常与怀疑
- bbox('car') R2363.1 与 g>180 车身相 R2299 差 64 px，差额来自阴影/反射还是白字覆盖层 —— 未确认。
- dpr 2.6611 沿用 UI 962×541 CSS 口径；旧账 VH_eff 1644 > 屏高 1440 仍未确认。
- crash buffer 空，logcat 无 FATAL / SIGSEGV / SIGTRAP。

### 5 没做成的事
- 运行时 `gotoSetting` 路径对照帧未拍（§18.4 待 vc130）；阴影/反射双口径、声音页 C3 干净帧未拍；root 帧白字覆盖层与车身 bbox 的拆分未做。

### 6 下一轮建议
- vc130 出包后补运行时进页根帧同机位对比；doors 子行左越界缺陷按 §18.11 记已知，本轮不修。

---

## v5.7.14 · 照抄工程线 am start 入口复跑对照（§18.16）2026-12-07 23:14

### 1 本轮改了什么
- 源码 / html / kt 未改；镜头侧仅追加回执段。探针沿用 `vc129_cold_read.mjs` 1,448 B / `FA1DA348`。
- 复跑命令（照抄 `accept.ps1` L209–211 `-BootSettings` 分支，含全部 flag）：
  `am start -W -n com.avatar06.overview/com.avatar06.composelab.OverviewActivity --ez openSettings true --es settingsDetailL doors --es settingsDetailR doors`

### 2 证据
- 帧 `_shots\vc129_boot_settings.png` 677,969 B / `9E879D60`，2560×1440，adb screencap；pid 8150，COLD，TotalTime 5302 ms。
- 包：vc129 39,783,050 B / `8D3F08E7`；包内 html 300,186 B / `CE062FCC`；versionCode 129 / 2.31.35。
- URL 全文（回读，与工程 `accept_20261207-225334.log` L82/L85 逐字一致）：
  `http://car.local/v2/car_full.html?glass=1&tame=1&fov=21&zoom=0.77&elev=0.09&azim=4.15&spin=0&vo=0.13&page=v2/car_full.html&pose=setting&a=4.150393&e=0.0908&r=19&v=0&x=-0.24`
- 机位：live 回读 azim 0，elev 0.279，zoom 1，camR/d=13；URL 值 a=4.150393 / e=0.0908 / r=19 / x=−0.24。

### 3 实测数字
- 目标 setting 四值：a −2.132792（4.150393−2π）/ e 0.0908 / z 1 / r 19.0。live 偏差：Δa≈2.133 rad，Δe≈0.1882，Δr=6，均超 ±0.02 → 本入口 live 相机落 doors preset，非 setting。
- `bbox('car')` CSS：L118 T168 R708 B385，VW962 / VH541，w590 h217，cx0.4294 cy0.5115。
- 设备 px（dpr 2.6611 / 2.6617）：L314.0 T447.2 R1884.1 B1024.8，w1569.9 h578.6。
- 工程像素口径（其 receipt / log）：L388 R1810 w1422（turn41）；log th30 L560 R1869 w1309。
- 判据：① 车身不出 1420–2540 —— FAIL（L314.0 <1420，CDP 口径；工程口径 L388 同样越左界）；② 车头不压左栏 灯光/声音/充电 —— FAIL（车头面压「自动」「100/100」「78%」数值区，目检同工程 t35 帧）；③ cam 落 setting 四值 ±0.02 —— FAIL（live doors preset）。
- int loaded=true / visible=false，tris 66,264；ready=true；frame 为门窗子行（右侧「门窗/全部关闭」面板）。

### 4 异常与怀疑
- 工程日志「读回 a4.150393/e0.0908/r19 PASS」取自 URL 原文，非 live 相机状态；URL 口径判据3 PASS 与 live 口径 FAIL 并存，两套口径差未确认。
- URL `zoom=0.77`，live zoom=1；`vo=0.13` 与 `v=0` 并存，谁生效未确认。
- CDP bbox R1884.1 与工程像素 R1810/R1869 差 15–74 px，口径（AABB 投影 vs 像素轮廓）不同，未追。
- crash buffer 空，logcat 无 FATAL / SIGSEGV / SIGTRAP。

### 5 没做成的事
- 未做像素级车身掩膜拆分（左栏文字/白字覆盖层未剔除）；未拍 t=45/55 稳定帧；运行时 gotoSetting 根帧对照仍待 vc130。

### 6 下一轮建议
- 裁「BootSettings 子行入口的 doors preset 构图」是否单独走 doors 机位收窄（§18.11 已知缺陷条目）；setting 机位结论仅在档 A 根帧入口（`--ez openSettings true` 无 detail extras）成立。

════════════════ v5.7.15 · §19 vc130 档 A 根帧复核（环境阻断，未取帧）· 2026-12-08 00:21 ════════════════

### 1 本轮改了什么
- 源码 / html / kt 未改；镜头侧仅追加本回执段。
- 只读核对：盘上 vc130 APK `_apkchk\130\app-debug.apk` 39,784,722 B / APK SHA8 `BB17BB47`；解包读 `assets/web/v2/car_full.html` 303,622 B / SHA8 `D63BB3BA`（full `d63bb3ba23539ca15c135a0676db337dba805c088c33fc047e6418774df29fe6`，末 8 `29FE6`），与渲染真源一致；包内口径 src==apk 成立。

### 2 证据
本轮无证据（未取真机帧、未读 live 相机状态、未回读 URL 全文）。

### 3 实测数字
- 设备：MuMu 127.0.0.1:16416；`sys.boot_completed` 空；`Can't find service: package/window`。
- system_server PID 1280 在等待 SurfaceFlinger；SF PID 1152 进程存活，但 AIDL 服务注册失败：servicemanager 反复 `Unable to set property "ctl.interface_start" to "aidl/SurfaceFlinger": error code: 0x20`；system_server 日志 `Waited one second for SurfaceFlinger` 持续刷屏。
- 软重启 guest（`adb reboot`）后 VMM 0:18:18 重起，同一点再次卡死；非偶发。
- 真机 56ca2bfc（RMX3551）未装 com.avatar06.overview。
- 工程线同包三帧（回执 v10 `B997DC1E`）自验：live a=-2.1332/e0.09/z1/r19；bbox 设备 L1496 R2364 w868，左余 76/右余 176；左栏文字最右界 660，余 836；Δ0.0004/0.0008/0/0；guard rc=0。该组数字为工程线口径，镜头未独立复测。

### 4 异常与怀疑
- MuMu 图形栈卡死根因未确认（候选：C 盘曾打满 0.0 GB 后临时/显存目录异常、模拟器显卡渲染模式失效；镜头侧不处置模拟器环境）。
- `zoom=0.77` vs live zoom=1、`vo=0.13` vs `v=0` 谁生效，仍未确认。
- 工程回执 v10 未给 APK 全 SHA；本轮回执记录 APK SHA8 `BB17BB47` 与包内 html 指纹备查。

### 5 没做成的事
- §19 要求的档 A 冷启根帧未拍；live 四值、URL 全文、同帧 bbox 余量未由镜头独立读取。
- 标签抑制真机帧未截；声音页 C3 干净帧、阴影/反射双口径仍挂起。

### 6 下一轮建议
- 先由工程/环境线把 MuMu SF 栈恢复（重启实例或重建实例），镜头再补拍一张档 A 根帧复核；在此之前 §19 镜头侧验收挂起，不以工程线自验帧顶替镜头证据。

════════════════ v5.7.16 · §19 vc130 档 A 根帧镜头独立复核（MuMu dx 实例）· 2026-12-08 09:29 ════════════════

### 1 本轮改了什么
- 源码 / html / kt 未改；镜头侧仅追加本回执段，新增取证帧一张。
- 设备：MuMu 127.0.0.1:16416，Override 2560×1440 / density 426 / SDK32；装机 vc130 versionCode 130 / 2.31.36（dumpsys 复核）。
- 包内口径（只读解包，上轮在案）：APK 39,784,722 B / APK SHA8 BB17BB47；html 303,622 B / D63BB3BA…29FE6。

### 2 证据
- 帧 `vc130_root_setting.png` 400,190 B / `0E79E969`，2560×1440，adb screencap；pid 3582；COLD，TotalTime 1,473 ms（WaitTime 1,480）。
- 机位（三分法第 2 类：真机/模拟器 camState 回读，非 URL 原文、非 headless）：live azim −2.133 / elev 0.09 / zoom 1 / camR 19；camDbg d=19 / camR=19 / punchK 1 / s 1 / tgt [0,0.72,0] / aimTy 0。
- URL 全文（回读，URL 口径单列，不与 live 混用）：
  `http://car.local/v2/car_full.html?glass=1&tame=1&fov=21&zoom=0.77&elev=0.09&azim=4.15&spin=0&vo=0.13&page=v2/car_full.html&pose=setting&a=4.150393&e=0.0908&r=19&v=0&x=-0.24`
- ready=true；int loaded=true / visible=false / tris 66,264 / meshes 7 / mats 6。

### 3 实测数字
- 目标四值：a 归一 −2.132792（4.150393−2π）/ e 0.0908 / z 1 / r 19.0，容差 ±0.02。live 偏差：Δa≈0.00021、Δe≈0.0008、Δr=0、Δz=0，全在 ±0.02。
- bbox('car') CSS（VW962 VH541）：L562 T205 R888 B348，w326 h143，cx0.7537 cy0.5118。
- 设备 px（dpr_x 2560/962=2.66112，dpr_y 1440/541=2.66174）：L1495.6 T545.7 R2363.1 B926.3，w867.5≈868，h380.6。
- 余量：左余 L−1420=75.6；右余 2540−R=176.9；下余 §18.2=1440−B=513.7。
- 判据① 车身在 1420–2540：L1495.6≥1420、R2363.1≤2540，PASS。
- 判据② 车头不压左栏：同帧左栏亮文字最右界 R660（整列口径，阈值 L≥90）；车身 L1495.6，余 835.6，PASS。
- 判据③ cam 落 setting 四值 ±0.02：PASS。
- 白漆旁证口径（measure_car.py 阈值 L≥110 中性，非验收口径）：L1628 T565 R2136 B852，w508 h287；IN_BAND YES；带内 93.0%（98,570/105,981），x<1420 占 7.0%（7,411）。
- crash buffer 空；主 logcat 无 FATAL / SIGSEGV / SIGTRAP；Watchdog error_code 0 / msg ok。

### 4 异常与怀疑
- URL `zoom=0.77` 而 live zoom=1；`vo=0.13` 与 `v=0` 并存，谁生效仍未确认（本轮机位结论不依赖这两项）。
- 帧上车身叠「1 人 / 4 座」与一行灰色提示文字（3D 兜底标签/覆盖层）；标签抑制层序问题归渲染线 §30 已收口，本轮镜头不判标签像素口径。
- 白漆 w508 与 AABB bbox w868 是两套口径（§18.15），不并列；7.0% x<1420 旁证像素为暗色车身下部/阴影与文字残影，未做掩膜拆分。
- 本轮仅 MuMu dx 实例一帧；真机 RMX3551 vc130 镜头侧未独立复测（真机 CDP 通路工程线记未通）。

### 5 没做成的事
- 真机 56ca2bfc 同帧复核未做；标签抑制像素判据未参与本轮验收；声音页 C3 干净帧、阴影/反射双口径仍挂起。

### 6 下一轮建议
- §19 镜头侧验收可记「MuMu 档 A 根帧独立复核通过」；待真机 CDP 通路打通后补一张真机同帧对照，否则机位结论以 MuMu 2560×1440 同构帧为准。

---

## v5.7.17 · §51.3 POOL 第二入口登记 + −X 车头轴向复核（2026-12-08 17:20）

### 1 本轮改了什么
- `裁决_镜头.md`：§20 补 20.4–20.8，登记 POOL 第二入口 `a=3.796 / e=0.55 / z=1 / r=24`；保持 FIN 第一入口 `?pose=front&r=10.1` 不变。
- `镜头线回执_v5.7.md`：追加本段；html / kt 未改，无新增机位表，无新探针或脚本。
- 本轮只做登记与只读轴向复核；POOL 实帧、poolG / theta / 雾墙地面侧像素判据仍归渲染线。

### 2 证据
本轮无证据（未拍 POOL / FIN 实帧，未取 live 相机，未做像素差分；登记依据为裁决与源码只读核对）。

### 3 实测数字
- 轴向真值：`−X` 车头 / `+Y` 上 / `+Z` 主驾侧；`FRONT_A=3π/2=4.712389`。
- 相机公式：`x=d·cos(e)·sin(a)`，`z=d·cos(e)·cos(a)`；`a=3π/2` 落在 −X，正对车头。相对方位 `Δa=wrap(a−FRONT_A)`，正=主驾侧 +Z，负=副驾侧 −Z。
- cold：`a=4.712389`，Δa=0°，正前。
- P：`a=4.920943`，Δa=+12°，主驾前 3/4。
- D：`a=5.044028`，Δa=+19°，主驾侧 3/4。
- camDoors：`a=2π`（归一 0），Δa=+90°，主驾正侧。
- 标准 90° 侧视：`a=3.1416`，Δa=−90°，副驾正侧。
- setting：`a=4.150393`（归一 −2.132792），Δa=−32.2000°，副驾前。
- camSound：`a=3.813`，Δa=−51.5312°，副驾前。
- FIN / POOL：`a=3.796`，Δa=−52.5052°，副驾前；两者同 a，不是正前、也不是 P 的 +12°。
- POOL 俯角：`e=0.55 rad=31.5127°`；r=24 m、z=1。FIN 帧尺度仍 r=10.1 m。

### 4 异常与怀疑
- §51.3 文案写“俯视约 45°”，明确数值 `e=0.55` 对应俯角 31.5127°；本轮按数值登记，不擅自改 e。两者差异未由总设计师确认。
- FIN 入口名 `front` 与渲染在案 `a=3.796` 的副驾前方位不是同一方向；§20 的 FIN 只作帧尺度入口，方位定义仍以 FRONT_A / P / D 表为准，未改历史值。
- CarRoot 整体 scale 是否非 1 仍未确认（P0）；影响尺寸口径，不影响本轮方位符号判断。
- 未读学习线 `web/hmi/model.json` 实体文件（宝宝机当前检索未定位）；轴向引用总设计师设定 §十三.3 与渲染 §52.3，不另立真源。

### 5 没做成的事
- 未拍 POOL 实帧；未量光池 / theta / 雾墙地面侧像素差分；该取证不在镜头线，归渲染线。
- 未验证 POOL 实帧能否露出车底地面；未复测真机 CDP。

### 6 下一轮建议
渲染线按 POOL 登记值出地面侧实帧，报 poolG / theta / 雾墙差分与车底可见区；镜头线不再重抄机位表。

---

## v5.7.18 · §21 消化：45°作废、轴向常量入册、入口名不等于方位（2026-12-08 18:13）

### 1 本轮改了什么
- 镜头线追加本回执段；`裁决_镜头.md` §21 已由总设计师写入，不重复改册。
- 记录三条定案：`e=0.55 rad=31.5127°` 为唯一俯角，“约45°”作废；轴向常量写死；入口名只表示帧尺度入口，不表示方位。
- html / kt / 机位表未改；POOL 实帧与像素判据仍归渲染线，镜头线不跑帧、不重抄机位表。

### 2 证据
本轮无证据（未拍帧、未取 live 相机、未做像素差分；依据为 `裁决_镜头.md` §21 只读核对）。

### 3 实测数字
- POOL 固定四值：`a=3.796 / e=0.55 / z=1 / r=24`；`e=0.55 rad=31.5127°`，禁止再写“约45°”。
- 轴向：`−X` 车头 / `+Y` 上 / `+Z` 主驾；`FRONT_A=3π/2=4.712389`；`Δa=wrap(a−FRONT_A)`，正=主驾、负=副驾。
- cold 正前；P +12° 主驾前；D +19° 主驾侧；camDoors +90° 主驾正侧；`a=3.1416` 副驾正侧。
- FIN / POOL `a=3.796`：副驾前 `52.5052°`；入口名 `front` 不改变该方位。

### 4 异常与怀疑
- `CarRoot` 整体 scale 仍未验；凡依赖 `4.85×1.77×2.00` 的尺寸结论继续挂起，方位符号判断不受影响。
- 渲染 §53 已在案“地面可见、光池不可见”的九帧结论；镜头侧未复测，按取证归属不重跑。

### 5 没做成的事
- 未拍 POOL 帧；未复测 poolG / theta / 雾墙差分；这些不属于镜头线。
- 未验证 CarRoot scale，归学习线 P0。

### 6 下一轮建议
镜头线维持 POOL 登记，不再跑帧或重抄机位表；等待总设计师下一项镜头任务。

---

## v5.7.20 · §24 回位 + 钳制 + 仰角三件骨架规格（2026-12-08）

### 1 本轮改了什么
- 镜头线追加本回执段；`html` / `kt` / 既有机位表未改，未新增 PRESETS 键，未出包、未跑帧。
- 交付形态：`orbit` 两态参数表、yaw-elev 换算式、三条交互判据、第三入口结构结论。
- 只读源码：`car_full.html` 328,900 B / SHA8 `328D2225`；`裁决_镜头.md` 38,426 B / SHA8 `2627956C`。

### 2 证据
本轮无四件证据（未拍帧、未 CDP 回读 live `a/e/z/r`、未做像素差分、未出包）。
- 只读核对：`FRONT_A=3π/2` 在 `car_full.html` L2331；三态距离常量 L2349–2351；PRESETS L2368；cold/front/side L2405–2407；拖拽仰角钳制 L5149 / L5201；现有源码未注册 wheel 监听。
- 裁决依据：`裁决_镜头.md` §24 L618–628。

### 3 实测数字
**(a)(b) `orbit` 两态四值（规格基线，r 待装机构图复核）**

| 状态 | `a=` | `e=` | `z=` | `r=` | 方位 / 仰角换算 |
|---|---:|---:|---:|---:|---|
| `orbit.collapsed` 收起固定俯视 | `3.874631` | `1.134464` | `1` | `13.5` | Δa=`−0.837758` rad=`−48.0000°`，副驾前；e=`65°` 仰角上界 |
| `orbit.expanded` 展开态 | `3.874631` | `0.052360` | `1` | `11.3` | Δa=`−48.0000°`，副驾前；e=`3°` |

**换算式**
- 轴向常量：`FRONT_A=3π/2=4.712389 rad`；`Δa=wrap(a−FRONT_A)`，正 Δa=+Z 主驾侧，负 Δa=−Z 副驾侧。
- 源值 `yaw=−48°`：`Δa=−48π/180=−0.837758 rad`；`a=FRONT_A+Δa=4.712388980−0.837758041=3.874630939 rad`。
- 源值 `elev=3°`：`e=3π/180=0.052359878 rad`。
- 仰角钳制区间：`2°=0.034906585 rad`，`65°=1.134464014 rad`。
- 收起态沿用同一 `a=3.874631`，只抬仰角、退距离；`r=13.5` 沿用冷启远场基线，`r=11.3` 沿用 P/D 主轨道距离基线。

**(c) 三条交互约束判据**
1. **仰角钳制 2–65°**：`e ∈ [0.034906585, 1.134464014] rad`。拖拽越过边界时，越界 `dy` 丢弃，`e` 锁在边界值；方位可继续转。触边不新增色条、不用绿色，不新增彩色高亮；仅复用既有手动相机锁定态。验收：live `e` 不越界，边界帧无越界 delta。
2. **5 s 无旋转输入后 700 ms 平滑回位**：以最后一次 `a/e/r` 输入结束时刻为 `lastAct`；静置 `5000 ms` 后触发 700 ms `flyTo(orbit.collapsed)`。回位完成判据：`|Δa|≤0.017453 rad`（1°）、`|Δe|≤0.017453 rad`（1°）、`|Δr|≤0.05 m`、`z=1`；飞行时长 `700 ms±1 帧`。回位途中新输入立即取消本次回位。现有 `CAM_LOCK_MS=15000` 是档位宏锁，不等同 idle 回位定时器，两套不互替。
3. **禁滚轮缩放**：在 canvas / 容器上注册 `wheel` 监听且 `{passive:false}`，事件先 `preventDefault()`；不改 `zoom`、不改 `camR`、不触发 `preset/flyTo`，也不写入手动相机锁定态。验收：一次滚轮前后 live `zoom/camR` 差为 0，无 `flyTo` 触发。双指捏合是否禁用不在本条，归 UI / 工程线另裁。

**结构结论：新增第三入口，不替代 FIN / POOL。**
- 第三入口名登记为 `orbit`，状态键 `orbit.collapsed` / `orbit.expanded`；所有者是收起/展开轨道交互与 idle 回位。
- FIN 仍保留 `?pose=front&r=10.1`，职责是帧尺度低机位入口，不退场。
- POOL 仍保留 `a=3.796 / e=0.55 / z=1 / r=24`，职责是地面 / 光池 / 雾墙地面侧取证，不退场。
- 三者行为所有者分开：`orbit` 不接管 FIN 帧尺度，也不接管 POOL 地面取证。

### 4 异常与怀疑
- 收起态 `e=1.134464` 是仰角上界 65°，不是 90° 正俯视；若设计要 90° 正俯视，必须先改钳制上界，本轮不自行突破。
- `r=13.5 / 11.3` 是距离基线，未经 2560×1440 装机帧复核；车长 / 车宽留白与 v/x 偏移量本轮未给。
- 来源原型未运行验证；`yaw=−48°` 按本工程 `Δa` 负=副驾侧口径换算，若原型实测 yaw 符号相反，需在首帧方位复核时纠正。
- 现有全局拖拽钳制为 `e ∈ [−0.08, 0.75] rad`，与新 `orbit` 区间作用域不同；落地时不得直接替换全局钳制，避免影响 home / setting / camSound 等既有机位。
- `CarRoot` 整体 scale 仍为 P0 未验；距离与尺寸类结论继续挂起，方位符号换算不受影响。

### 5 没做成的事
- 未拍收起 / 展开帧，未回读 live 四值，未量车宽、车长与四周留白。
- 未把 `orbit` 参数写入 html PRESETS 或 Kotlin 机位表；未实现定时器、钳制与 wheel 阻断。
- 未裁双指捏合缩放；未给 `v/x` 视锥偏移。
- 未复核来源仓库原型运行态；未出包、未做 MuMu 装机实测。

### 6 下一轮建议
渲染 / 工程线按 `orbit` 两态接入后，镜头线在 MuMu 2560×1440 回读四值，先验 700 ms 回位、2–65° 边界与滚轮前后 `zoom/camR` 不变，再复核车宽留白。

看

---

## v5.7.21 · §25 orbit 定性修正：交互层 / 锚点 / 四样待验（2026-12-08）

### 1 本轮改了什么
- 镜头线追加本回执段；`html` / `kt` / PRESETS 未改，未出包、未跑帧。
- 修正 v5.7.20 结构用词：`orbit` 不是第三机位入口，是挂在 FIN 之上的交互层（overlay control）；`orbit.collapsed` / `orbit.expanded` 是两个预设锚点（preset anchors），可登记进 PRESETS，但不叫「机位」、不叫「入口」。
- 只读现状：`car_full.html` 330,397 B / SHA8 `129FB7E2`；`裁决_镜头.md` 40,140 B / SHA8 `59B58618`；上一版回执 69,813 B / `F1B9CAE4`。

### 2 证据
本轮无四件证据（未拍帧、未 CDP 回读 live `a/e/z/r`、未测 700 ms 回位、未测滚轮前后值）。
- 只读核对：当前 html 未见 `orbit.collapsed` / `orbit.expanded` 锚点，未见 wheel 阻断监听，未见 5 s idle 回位；现有 `CAM_LOCK_MS=15000` 在 L2597，拖拽仰角钳制在 L5149 / L5201，通用 URL `flyTo` 默认 700 ms 在 L4080。
- 裁决依据：`裁决_镜头.md` §25 L631–642。

### 3 实测数字
**换算值采纳，结构定性按 §25 修正。**

| 修正后标签 | `a=` | `e=` | `z=` | `r=` | 备注 |
|---|---:|---:|---:|---:|---|
| `orbit.collapsed` 锚点 | `3.874631` | `1.134464` | `1` | `13.5` | 交互层收起锚点；e=`65°` 钳制上界；r 基线待装机复核 |
| `orbit.expanded` 锚点 | `3.874631` | `0.052360` | `1` | `11.3` | 交互层展开锚点；Δa=`−48.0000°` 副驾前；e=`3°` |

- 换算式保留：`FRONT_A=3π/2=4.712388980 rad`；`a=FRONT_A−48π/180=3.874630939 rad`；`e_expanded=3π/180=0.052359878 rad`。
- 钳制域：`e ∈ [0.034906585, 1.134464014] rad`（2°–65°），仅属 orbit 交互层，不写回全局 `pointerDrag` 钳制。
- 入口归属：FIN 仍为帧尺度入口 `?pose=front&r=10.1`；POOL 仍为地面 / 光池 / 雾墙取证入口 `a=3.796 / e=0.55 / z=1 / r=24`；`orbit` 挂在 FIN 之上，不并列成第三入口。

**§25 四样待验清单**
1. 收起 / 展开同进程两帧：活跃载入内切换锚点，不 reload。
2. live 回读两锚点 `a/e/z/r` 四值。
3. 5000 ms 无 `a/e/r` 输入后，700 ms 平滑回位到 `orbit.collapsed`；完成容差 `|Δa|≤0.017453 rad`、`|Δe|≤0.017453 rad`、`|Δr|≤0.05 m`、`z=1`。
4. 滚轮前后 `zoom/camR` 差为 0，不触发 `preset/flyTo`。
- 方位符号必须首帧实测核对：`yaw=−48°` 对应副驾前的结论目前只完成算术换算，未拿帧核方位。

### 4 异常与怀疑
- 当前 html 未实现 orbit 锚点、idle 回位与 wheel 阻断，四样证据本轮不能产出；未确认实现后的首帧方位与构图留白。
- `car_full.html` 哈希已从 `328D2225` 变为 `129FB7E2`，属其他线改动；镜头侧未写入 PRESETS 或机位表。
- `r=13.5 / 11.3` 仍是距离基线，未经 2560×1440 装机帧复核；`v/x` 视锥偏移未给。
- 来源原型未运行验证；若原型 yaw 符号与本工程相反，首帧方位需纠正。
- `CarRoot` 整体 scale 仍为 P0 未验；距离 / 尺寸类结论继续挂起，方位符号换算不受影响。

### 5 没做成的事
- 未拍同进程收起 / 展开两帧，未回读 live 四值。
- 未实测 5 s 静置 + 700 ms 回位，未测滚轮前后 `zoom/camR`。
- 未把锚点写入 PRESETS / Kotlin 机位表，未实现定时器、钳制与 wheel 阻断。
- 未裁双指捏合缩放；未给 `v/x` 偏移；未做 MuMu 装机实测。

### 6 下一轮建议
渲染 / 工程线先把 orbit 交互层与两个锚点接入活跃页面，镜头线再在 MuMu 2560×1440 按四样清单回读两帧、四值、回位时长与滚轮不变量。

看

---

## v5.7.22 · §26 ①② 锚点两帧与 live 四值验收（20:46）

### 1 本轮改了什么
- 镜头线未写入 `car_full.html` / Kotlin / PRESETS / 机位表；仅落验收证据：`_shots/orbit_v5722/readback.json` 1,542 B / SHA8 `C91EDFEC`。
- 证据帧：`orbit_collapsed_v2.png` 2,666,741 B / `31848537`；`orbit_expanded_v2.png` 2,666,670 B / `6CB4CB80`；重复噪声帧 `noise_repeat.png` 2,666,137 B / `CD07C110`。

### 2 证据
- 设备 `emulator-5556`，包 `com.avatar06.overview` vc138 / 2.31.44，pid `13378` 前后未变；视口 `2560×1440`，density `426`；两帧 png 实测 `2560×1440`。
- 装包内 `assets/web/v2/car_full.html` 330,529 B / SHA8 `84705DEB`，与快照 `_snapshots/car_full.84705DEB.html` 一致。
- collapsed 锚点：`a=3.874631 / e=1.134464 / z=1 / r=13.5`；live 回读 `az=-2.4086`（wrap 后等价 `3.8745853`）、`el=1.1345`、`zoom=1`、`camR=13.5`；相机位 `[-3.816,12.969,-4.24]`；`vov=0.084 / vox=0`（锚点未覆盖既有视锥偏移）。
- expanded 锚点：`a=3.874631 / e=0.052360 / z=1 / r=11.3`；live 回读 `az=-2.4086`、`el=0.0524`、`zoom=1`、`camR=11.3`；相机位 `[-7.549,1.326,-8.386]`；`vov=0.084 / vox=0`。
- 同进程切换：两次 `flyTo` 均在活跃 WebView 内落位，未 reload；href 前后不变。

### 3 实测数字
- 残差：collapsed `|Δa|=0.0000457 rad`、`|Δe|=0.000036 rad`、`|Δr|=0 m`、`z=1`；expanded `|Δa|=0.0000457 rad`、`|Δe|=0.000040 rad`、`|Δr|=0 m`、`z=1`；均在 §25 容差（1° / 1° / 0.05 m / z=1）内。
- 帧差：collapsed↔expanded mean `0.064`、灰度差 >16 占 `0.021%`；静止重复帧噪声底 mean `0.084`、>16 占 `0.028%`；基线↔collapsed `0.070 / 0.021%`；基线↔expanded `0.082 / 0.030%`。
- 构图目检：两车模均完整入框，左侧媒体卡未压车身；未出现裁切。

### 4 异常与怀疑
- 两锚点 live 四值已落位，但锚点对拍帧差 `0.064 / 0.021%` 低于静止噪声底 `0.084 / 0.028%`；本轮未能从像素构图独立复核到 65°↔3° 俯仰与 13.5↔11.3 m 距离的可见变化，原因未确认。
- 当前装包未暴露 `__orbitEnable / __orbitDbg / __orbitSweep`；本轮 ①② 走既有 `car.flyTo` 设相机能力，不等 orbit 交互层。
- `yaw=-48°` 副驾前仍只完成几何方位核算；首帧像素方位未独立核对。
- 本地工作区 html 晚于装包且仍在其他线施工，本轮回执不引用该中间态哈希。

### 5 没做成的事
- 未测 5,000 ms 静置后 700 ms 平滑回位 collapsed；未测滚轮前后 `zoom/camR` 不变且不触发 `preset/flyTo`。
- 未把两锚点写入 PRESETS / Kotlin 机位表；未裁双指捏合；未给锚点 `v/x` 偏移；真手机 RMX3551 未复测。

### 6 下一轮建议
工程线出包含 orbit 交互层的包后，镜头线补回位时长、滚轮不变量，并复核俯仰/距离变化在 2560×1440 帧上的构图差。

看

## v5.7.23 · §28 #42 机位预设表

### 1 改动
- `_notes/§28_机位预设表.md` 2,107 B / SHA8 `B52C7453`；未改 `car_full.html`、Kotlin、PRESETS。
- `镜头线回执_v5.7.md` 追加本块；写后字节 / SHA8 以台账行为准。

### 2 证据
- 回归行逐字照 §28.1：FIN `a=3.796 / e=-0.02 / z=1 / r=10.1 / vov=25.92`；POOL `a=3.796 / e=0.55 / z=1 / r=24`。
- 候选覆盖只读核对：`HmiCamera.kt` 的 `Cold / Front / Side / Setting / SettingViews` 与 `car_full.html` PRESETS 的 `cold / front / side / camDoors / setting / camSound`。
- 表文件：`_notes/§28_机位预设表.md` 2,107 B / `B52C7453`。

### 3 实测数字
- 候选行 0 条；允许枚举 `cold / P / D / camDoors / setting / camSound` 内无新增机位。
- FIN 可见面：前保险杠、大灯、前风挡、前轮外缘；POOL 可见面：车顶、车身侧面、地面。
- 重载判定：两行均标非重载；重载帧数 0（program 编译计数未复核）。

### 4 异常与怀疑
- POOL vov 裁决未单列，未补造；沿用场景默认，生效值未确认。
- FIN `vov=25.92` 与现行 vov 字段 0–1 视锥偏移口径不一致；本轮只照登记值，口径未确认。
- shader program 编译 / 贴图重载帧数未运行时抓帧，未确认。
- #42 原型机位工程未在本地工作区定位；候选行按我方现有枚举与 PRESETS 覆盖关系判定。

### 5 没做成的事
- 未出渲染页；未改 `car_full.html`；未碰 §26 两帧的活。
- 未跑装机帧；未统计真实重载帧数；未新增候选机位。

### 6 下一轮建议
下轮若 #42 提供原型机位，先落允许枚举，再补候选行并复核重载帧。

看

## v5.7.24 · §29 #42 原型机位与候选表补交付

### 1 改动
- `_notes/§28_机位预设表.md` 3,660 B / SHA8 `7021CEAE`；`_notes/§29_runtime_programs.json` 1,405 B / SHA8 `AA8C6CFA`。
- 未改 `car_full.html`、Kotlin、PRESETS；未出渲染页、未碰 §26 两帧。

### 2 证据
- 原型部署包本地副本 `_ext/su7/index-DxpAes95.js` 724,831 B / SHA8 `1E95231D`；解析模式 `orbit / chase / hood / cockpit`。
- 本地 Edge CDP 页面 `http://127.0.0.1:8821/v2/car_full.html?fov=21&w=2560&h=1440`；基线 `programs=49 / textures=45 / geometries=190`。
- 落位 live 回读：`cold` aWrapped=-1.5708/e=0.2182/z=1；`front` aWrapped=-1.3614/e=0.2182/z=1；`camSound` aWrapped=-2.4702/e=1.10/z=0.56；三行 `flying=false`。

### 3 实测数字
- `cold`：programs 49→49，增量 0；首帧 5.1 ms / render call 0.7 ms；贴图 Δ0、几何 Δ0。
- `front`：programs 49→49，增量 0；首帧 1.2 ms / render call 0.1 ms；贴图 Δ0、几何 Δ0。
- `camSound`：programs 49→49，增量 0；首帧 6.2 ms / render call 0.9 ms；贴图 Δ0、几何 Δ0。

### 4 异常与怀疑
- program 增量只覆盖切机位前后；首冷加载 shader 编译未捕获，未确认。
- `firstFrameMs` 为 rAF 帧间隔，`firstRenderCallMs` 为 `renderer.render` 调用耗时；两者口径不同，已分记。
- 本轮在本地 Edge 取证，未走 MuMu / 真手机；车机 GPU 上的 program 增量与帧时间未确认。
- 原型 `chase` 实测为纯后向跟车，不是侧后 45°；`hood` 近车前向不属外饰远场枚举，均已排除。

### 5 没做成的事
- 未拍 MuMu 2560×1440 候选机位帧；未在真手机复核。
- §26 ③④ 700 ms 回位、滚轮不变量未验；未把候选值写入 PRESETS / Kotlin。
- 未补首冷加载 program 编译基线。

### 6 下一轮建议
出包含当前 `car_full.html` 的包后，镜头线在 2560×1440 复核三候选机位 program 增量与首帧 ms。

看

## v5.7.25 · §30 MuMu 三候选机位复核

### 1 改动
- 新增 `_notes/§30_mumu_acceptance.json` 4,081 B / SHA8 `1DE0807D`。
- 新增证据帧：`§30_mumu_cold.png` 2,997,263 B / SHA8 `3DD3C29C`；`§30_mumu_front.png` 2,883,032 B / SHA8 `96006916`；`§30_mumu_camSound.png` 2,249,733 B / SHA8 `56C4A26C`。
- 未改 `car_full.html`、Kotlin、PRESETS；未出渲染页、未出包。

### 2 证据
- 载体：MuMu `127.0.0.1:16416 / emulator-5556`；`wm size` Override `2560x1440`，density `426`；CDP 视口 `innerW=2560 / innerH=1440 / dpr=1`；三张 PNG 实测 `2560×1440`。
- 点名 / 期望 azimuth / 实测 azimuth / 差值：
  - `cold`：期望 `-1.570796`（`-90.000°`），实测 `-1.570796`，差 `0.000°`；`e=0.218166 / z=1 / r=13.5`，`flying=false`。
  - `front`：期望 `-1.361357`（`-78.000°`），实测 `-1.361357`，差 `0.000°`；`e=0.218166 / z=1 / r=11.3`，`flying=false`。
  - `camSound`：期望 `-2.470185`（相对正前 `-51.531°`），实测 `-2.470185`，差 `0.000°`；`e=1.10 / z=0.56 / r=null`，`flying=false`。

### 3 实测数字
- `cold`：programs `49→49`，增量 `0`；首帧 render `1.7 ms`；rAF `14.0 ms`，步长 `5.1 / 8.9 ms`；贴图 Δ`0`，几何 Δ`0`。
- `front`：programs `49→49`，增量 `0`；首帧 render `1.6 ms`；rAF `14.5 ms`，步长 `7.6 / 6.9 ms`；贴图 Δ`0`，几何 Δ`0`。
- `camSound`：programs `49→49`，增量 `0`；首帧 render `1.1 ms`；rAF `11.4 ms`，步长 `4.5 / 6.9 ms`；贴图 Δ`0`，几何 Δ`0`。
- 首冷：`shaderCompileMs=0.0`，`shaderLinkMs=0.6`，shader/link 合计 `0.6 ms`；shader 计数 `100`；`__tReady=364.9 ms`，轮询 elapsed `1233.9 ms`。shader/link 合计低于 `33 ms` 闸值；`__tReady` 未隔离纹理/几何加载。

### 4 异常与怀疑
- `camSound` 实帧为高斜俯角：`e=1.10 rad=63.00°`，非正垂直俯视（`90°`）；帧内可见侧围与前风挡，但车顶占比偏大。内饰包未在该直调帧内淡入，座舱座椅/方向盘可见性未确认。
- 本轮页面经 `adb reverse` 本地资产载入；已装 vc133 包内 html `322,291 B / 569e0320`，本地工作 html `344,885 B / 565125EC`；包内 html 运行时未逐字节复核，未确认。
- shader compile/link 耗时为 WebGL 包装累计值；纹理、几何、模型加载耗时未隔离。
- MuMu 帧率不作数；帧时间只代表 WebView render / rAF，未取 SurfaceFlinger p2p 直方图。

### 5 没做成的事
- 未把候选值写入 PRESETS / Kotlin；未出包；未在真手机复核。
- §26 ③④ `700 ms` 回位、滚轮不变量未验；orbit 锚点方位像素复核未完成。
- 未取得已装包内 html 的运行时复核帧。

### 6 下一轮建议
待工程线出包含当前 html 的包后，在 MuMu 复跑三机位并补包内 html SHA；`camSound` 需走正常进页 crossFade 后再判内饰构图。

看

## v5.7.26 · §31 命名对照与 orbit 复测

### 1 改动
- `_notes/§31_rename_mapping.md` 2,006 B / SHA8 `7EAC1249`；选定新名 `frontSide12`。
- `_notes/§31_runtime_status.md` 1,627 B / SHA8 `FA14AB3B`。
- `_notes/§31_orbit.json` 3,738 B / SHA8 `EDE99EAF`。
- `_notes/§28_机位预设表.md` 3,874 B / SHA8 `94A13263`；补 FIN / POOL 回归行逐字复核。
- 未改 `car_full.html`、`HmiCamera.kt`、PRESETS；未出包、未改 token。

### 2 证据
- 包体对账：vc138 / `2.31.44`；包内 html 344,885 B / `565125EC`；本地工作 html 345,362 B / `F5C7C692`；`PRESETS` 段一致，差异在 TOD/天空通道。
- Orbit 证据：`§31_orbit.json`；滚轮前 `e=0.0524 / r=11.3 / z=1 / a=3.8746 / wheelN=0`，滚轮后同值 / `wheelN=5`。
- 本轮无新截图；§30 三帧仍按已装包预筛记。

### 3 实测数字
- 启动样本：programs `48`、textures `46`、geometries `190`、renderCalls `179`、triangles `275333`；`__tReady=1693.9 ms`；程序化贴图 `47.7 ms`，分段 `noiseL1=6.4 / nrm1=33.0 / rest=1.0`。
- 资源窗口：`car_full.glb` duration `224.2 ms` / responseEnd `938.6 ms`；阴影贴图 `53.5 ms`；车标贴图 `1363.9 ms`。
- Orbit 回位：展开态 `e=0.0524 / r=11.3`；收起态 `e=1.1345 / r=13.5`，第 `500 ms` 已落定；源码回位时长口径 `700 ms`。

### 4 异常与怀疑
- `shaderCompileMs` / `shaderLinkMs` / programs `0→N` 未取到；CDP 钩子无法在进程首启前注入，reload 后应用/渲染进程掉线，33 ms 闸不能判定。
- 纹理、几何、模型三段耗时未完全隔离；GLB 资源时长含传输与解析，几何入库窗口未单独计时。
- 本轮 WebView pid 多次轮换，CDP 端口随之失效；三机位 `vov / vox` 活值未在稳定进程补齐。
- vc138 包内 html 不等于当前本地工作 html；MuMu 帧率不作数。

### 5 没做成的事
- 未把改名写入 PRESETS / Kotlin / §30 JSON；`camSound` 未走 crossFade 后重拍；未出三机位五项证据帧；未在真手机复核。

### 6 下一轮建议
待包含当前 html 的稳定装机包出现后，先补三机位 `vov / vox`，再按 `e=0.85–0.95 rad` 或 `z≥0.80` 重拍 `camSound`。

看

## v5.7.27 · §32 三机位 VO 活值 + tReady 五次 + 车标立案

### 1 改动
- `_notes/§32_mumu_acceptance.json` 5,011 B / SHA8 `5DF32AF7`。
- `_notes/§31_rename_mapping.md` 2,390 B / SHA8 `95A20529`。
- `_notes/§31_runtime_status.md` 3,366 B / SHA8 `66E5F5EE`。
- `_notes/§28_机位预设表.md` 4,429 B / SHA8 `DDC290E7`。
- 未改 `car_full.html`、`HmiCamera.kt`、PRESETS；未出包、未改 token。
- 报备（待批）：改 PRESETS 三处旧名，改后 FIN/POOL 数值一字不动。

### 2 证据
- 载体：vc134 / versionName `2.31.40` / versionCode `134`；APK 39,931,006 B。包内 html 349,278 B / `9DE75780`；本地工作 html 349,278 B / `9DE75780`；**同版**。
- 三机位活值（落位 `flying=false`，2560×1440，CSS 962×541，fov 21）：
  - `cold`：a=4.712389（wrap -1.570796）/ e=0.218166 / z=1 / vov=0.084 / vox=0。
  - `front`：a=4.921828（wrap -1.361357）/ e=0.218166 / z=1 / vov=0.084 / vox=0。
  - `side`：a=5.044000（wrap -1.239184）/ e=0.218166 / z=1 / vov=0.107 / vox=0。
- 本轮无新截图。

### 3 实测数字
- `__tReady` 五次：859.9 / 884.9 / 1034.1 / 609.0 / 668.6 ms；min `609.0` / median `859.9` / max `1034.1` / mean `811.3`；max/min `1.698`，≤2 倍判稳。
- 基线：programs 48/48/48/48/49；textures 46 全；geometries 190 全；triangles 275,333 全；texCost 51.3 / 42.8 / 71.2 / 35.1 / 36.6 ms。
- GLB duration 187.0 / 173.3 / 287.4 / 164.3 / 185.6 ms；阴影贴图 38.4 / 43.9 / 67.0 / 51.1 / 54.5 ms；车标 duration 1147.5 / 1306.1 / 1496.2 / 881.3 / 939.1 ms，responseEnd 五次全部晚于 `__tReady`。
- 车标贴图：本地 asset，PNG 8bit RGBA，2048×2048，155,157 B；链路 `fetch → blob → createImageBitmap → THREE.Texture`，另 `fatMask(bmp,512,60,4)` 生成 512² 二值化 + 圆盘膨胀 R4 遮罩。

### 4 异常与怀疑
- 车标解码 vs IO 未分段打点：resource duration 只覆盖 fetch→responseEnd；ImageBitmap 解码与 fatMask 双层 512² 主线程遍历未单独计时，未确认。
- WebView 进程在冷启间轮换，CDP 端口需按新 pid 重查；ws 长轮询会被拖挂，单次 evaluate 读数稳。
- programs 48 与上轮 49 差 1，原因未确认。
- 本轮 `__tReady` 为 force-stop 重启口径，未清 WebView 缓存；非真首冷（§32.3 已不要求 shader 0→N）。

### 5 没做成的事
- `camSound` 未走 crossFade 后重拍；`e=0.85–0.95 rad` 或 `z≥0.80` 候选帧未出。
- `PRESETS` / `HmiCamera.kt` / §30 JSON 三处旧名未改；改真源待报备获批。
- 真手机 RMX3551（`56ca2bfc`）未复核。
- 纹理、几何、模型三段耗时未完全隔离。

### 6 下一轮建议
报备获批后先落三处旧名并出 grep 旧名 0 命中 / 新名 ≥2 处证明，随后再走正常 crossFade 重拍 `camSound`。

看

---

## §33 镜头 · 规格与清单交付（2026-12-08）

### 1 本轮改了什么
- `_notes\§28_机位预设表.md`：5,006 B / `8C962A19`；补 `vov（0–1 偏移）` / `vovd（角度，度）`分字段口径，标注读帧 CSS `962×541`、`fov=21`；候选行枚举名挂 `frontCold` / `frontSide12` 旧名对照。
- `_notes\§31_rename_mapping.md`：4,140 B / `B94C3264`；落 §33.3 批准后逐行改动清单（HTML PRESETS+URL 分支+引用 / Kotlin key / §30 JSON）与 grep 验收口径。
- `_notes\§33_program_probe.json`：2,123 B / `0BF02BAB`；本轮 48 个 program 名 / cacheKey 清单。
- `_notes\§33_logo_timing_spec.md`：2,145 B / `A3EFBD0C`；车标 IO / 解码 / fatMask 三段打点口径与 >100 ms 判据。
- 真源未改：`car_full.html` 349,278 B / `9DE75780`；`HmiCamera.kt` 14,258 B / `CBB12DB9`；`§30_mumu_acceptance.json` 4,081 B / `1DE0807D`。未出包、未改 token。

### 2 证据
- 本轮无新截图（未重拍机位）。
- program 清单：CDP 单次 `Runtime.evaluate`，setting 位，CSS `962×541` / `fov=21`；载体 vc134，包内 html 与本地工作同版 `9DE75780`。

### 3 实测数字
- programs `48`（setting 位）；具名材质 16 个，匿名 basic/阴影/线框/后处理类 10 个；LOGO、BoLi 各两份（srgb-linear / srgb 两套编译）。
- 载体：vc134 / versionCode 134 / versionName 2.31.40；包内 html 349,278 B `9DE75780`，本地工作 349,278 B `9DE75780`，同版。

### 4 异常与怀疑
- 49 vs 48 少的那一个未点名：§30 上轮仅存 `programs=49` 计数，未落 program 名清单，旧清单无法回填，未确认。
- program 数随可见材质 / 透明排序变化；本轮仅 setting 位一份，cold / front / side 三态未各取清单。
- 车标段2（createImageBitmap 解码）、段3（fatMask 512² 两遍遍历）未实测；打点时间戳埋点未在本轮。
- WebView 进程冷启间轮换，CDP socket 名随新 pid 变；本轮 pid 11084 / socket `webview_devtools_remote_11084`。

### 5 没做成的事
- 三处改名真源字符串未落库；grep 旧名 0 命中 / 新名 ≥2 处证明未出；FIN / POOL 数值对照未贴。
- 车标三段打点未埋、未跑五次；`fatMask` 单项是否 >100 ms 未测。
- `camSound` 未按 `e=0.85–0.95` 或 `z≥0.80` 走正常 crossFade 重拍。
- 真手机 RMX3551（`56ca2bfc`）未复核。
- 本地回执与 VM `lens.txt` 本轮已双写同步。

### 6 下一轮建议
实装线按 mapping A/B/C 落三处改名并出 grep 证明 + FIN/POOL 数值对照；镜头线随后在 cold/front/side 三态各取一份 program 清单做跨态 diff。

看

---

## §34 镜头 · 三段运动脚本规格交付（2026-12-08）

### 1 本轮改了什么
- `_notes\§34_motion_scripts.md`：4,071 B / `F9D5F0F4`；段 1 P 环绕 / 段 2 D 贴地 / 段 3 开门聚焦的机位四值、钳制域、阻断条件与脚本参数；附源码实现映射。
- 真源未改：`car_full.html` 349,278 B / `9DE75780`；`HmiCamera.kt` 14,258 B / `CBB12DB9`。未出包、未改 token。

### 2 证据
- 本轮无录屏、无新截图。
- 源码核对：`flyTo` 2727（打断起点取实时机位 2744–2745）；自转步进 `azim += dt*spin` 5852；缓动五次曲线 2773。

### 3 实测数字
- 段 1：一圈 12 s，`ω=0.523599 rad/s=30.000°/s`；r=10.1 / e=−0.02 冻结；前 8 s Δa=4.18879 rad=`240.000°`；线性等速。
- 段 2：e=`−0.35 rad`（−20.0535°）/ r=7.5；俯仰正弦 T=6 s，幅度 A≤2°=`0.0349066 rad`，峰值速率 `0.0365541 rad/s=2.09440°/s`；a/roll/yaw 冻结。
- 段 3：起点 a=3.796/e=−0.02/r=10.1 → 门 a≈3.30/r≈4.2；`600 ms` easeInOutCubic，可打断、定格当前位。
- 硬真值 `vovd=28.00`；偏移 `vov/vox` 另列。

### 4 异常与怀疑
- 段 2 的 e 正弦叠加现有链路无现成开关：`microT`（2898–2899）是 `target.x/y` 偏移，不是相机 e 俯仰叠加，属新增实装。
- 段 3 门位 e 裁决未给，暂沿用基线 −0.02，未确认。
- 现有 `spin` 默认 0.05 rad/s，与段 1 要求 0.5236 差距大，需显式传速。
- 三段录屏未拍，时长实测 / 是否可打断 / 打断落点均未取证。

### 5 没做成的事
- 三段各 8 s 实拍录屏未出；同 tod 对照帧未抓。
- 段 2 俯仰起伏未埋；段 1 环绕速度、段 3 打断落点未现场读数。
- 真手机 RMX3551（`56ca2bfc`）未复核。
- §33 遗留：三处改名真源未落、车标三段打点未埋、programs 48/49 名 diff 未闭合、camSound 未重拍。

### 6 下一轮建议
实装线按规格接 `spin(0.523599)` / `flyTo 600ms` / e 正弦起伏，跑三段 8 s 录屏并回传时长实测与打断落点；镜头线据录屏复核等速、无横向摆动、打断不回弹。

看

---

## §35 镜头 · 构图锚点规格交付（2026-12-09）

### 1 本轮改了什么
- `_notes\§35_composition_anchor.md`：2,916 B / `3FFE7FCD`；中心 x / 地平线 y / 设置页高度目标域、量纲口径与 §34 叠加关系。
- 真源现状：`car_full.html` 349,278 B / `5B4C60F7`（别线 0:01:20 改动，镜头线本轮未编辑；cold/front/side 三态机位公式未变）；`HmiCamera.kt` 14,258 B / `CBB12DB9` 未动。未出包、未改 token。

### 2 证据
- 本轮无新截图、无录屏。
- 现状数字来自设计师真机截图：P 档静帧 `t1` `039a76af`、设置页 `s1`（裁决登记）；视口 2560×1440 设备 px，dpr≈2.662。

### 3 实测数字
- 横向中心：现 x≈960 px（屏宽 37.50%），目标 **1280±128**（域 1152–1408，±5.00%）；偏左 320 px，超域 2.5 倍。
- 地平线：现 y≈560 px（屏高 38.89%），可接受 **560±80**（域 480–640，33.33%–44.44%）；须与地面消失点一致，同屏取 §69 地面数字。
- 设置页车模高：现 308 px = 115.7 dp = 屏高 21.39%；目标 **≥28% 屏高**（≥403.2 px），并与左侧列表成一条竖向基线。
- 参数照旧 `a=3.796 / e=−0.02 / z=1 / vovd=28.00`；`vov`（偏移）/ `vovd`（角度）分写；**25.92 永久作废**。

### 4 异常与怀疑
- 本地 html 哈希由上轮 `9DE75780` 变为 `5B4C60F7`，本轮未做装机包内对账，载体是否同版未确认；旧数字不得贴到新 html 名下。
- §69 地面消失点数字不在本地 note；地平线与消失点一致性未复核。
- 设置页 ≥28% 高度对应的 `r`/`x` 反解未做；现 `PRESETS.setting` r=19.0 / x=−0.24。
- 右图标 830–1008 与车身上沿重叠属 UI/渲染避让层，镜头线只登记区间。

### 5 没做成的事
- 中心 x、地平线 y、设置页高度未现场读数（无装机取证）。
- §34 三段 8 s 录屏未出；设置页竖向基线未核。
- 真手机 RMX3551（`56ca2bfc`）未复核。
- §33/§34 遗留：改名真源未落、车标三段打点未埋、programs 48/49 名 diff 未闭合、camSound 未重拍、D 贴地起伏与开门聚焦未埋。

### 6 下一轮建议
实装线按中心 1280±128、地平线 560±80、设置页 ≥28% 调 `r`/`x` 与视锥偏移，出静帧 + 三段录屏回传三项读数；镜头线按锚点域复核等速、无横摆、打断不回弹。

看

## §37 轮 · 三段式与三机位规格（2026-12-09 01:12 裁决）

### 1 改动
- `_notes\§37_three_stage_camera.md` 新建，4,191 B / SHA8 `D003129E`。
- `_notes\§35_composition_anchor.md` 追加 §36 验收补充段（P 档禁静帧 / 车心单值落域 / 证据自采 / 载体隔离），3,891 B / SHA8 `E83CA523`。
- 真源 `car_full.html`、`HmiCamera.kt` 本轮未编辑；未出包、未改 token。

### 2 证据
本轮无四件截图/录屏证据（未存 png、未录屏）。现场为 MuMu CDP 单次 `Runtime.evaluate` 读数，载体 vc139 / `2.31.45-exp` / html `349,663 B` / SHA8 `0E3022C6`（包内=本地同版，已解包对账）。机位 a/e/z/r 取值见 §37 note 表 2。

### 3 实测数字
- 载体：MuMu `127.0.0.1:16416`，CSS 视口 962×541，fov 21；设备 px 2560×1440。
- `HERO_SHOW`（a=3.796/e=−0.02/z=1/r=10.1）：w=0.7545=**75.45%**（目标 57%），cx=0.7669，L=375 / R=1101（R 超 VW 139 px），T=131 / B=394，pos `[−6.146, 0.5304, −8.0118]`。
- `DRIVE_SHOW`（a=3.796/e=0.38/z=1.15/r=8.8）：w=0.8902=**89.02%**（目标 62–66%），cx=0.7744，L=317 / R=1173（R 超 211 px），T=68 / B=551（B 超 VH 10 px），elev=0.38 rad=**21.77°**（裁决约 21° 吻合），pos `[−4.9731, 3.9982, −6.4839]`。
- §36 静帧复核：`PRESETS.front` 不开 spin，1.018 s Δazim=0、Δcx=0、Δpos≈0.0014/0.0028 m（静帧）；`spin(true, 0.523599)` 后 1.008 s Δazim=0.532 rad → **ω=0.5278 rad/s=30.24°/s**（目标 0.523599 rad/s=30.000°/s，偏差 +0.24°/s）。
- 车心：front 静帧 cx=0.4621→1183.0 px；spin 后 cx=0.4681→1198.3 px；均落 §36 域 1152–1408。

### 4 异常与怀疑
- 两机位车宽均超目标域、偏右、右沿出框；r/z/vox 反解未做（规格层）。
- `HERO_FRONT` 正面机位四值裁决未给（仅中线 ≤8 px、车高 45–50%）。
- `HmiCamera.kt` 无 `HERO_*`/`DRIVE_SHOW` 机位登记；是否由渲染线另侧承载未确认。
- 占屏宽为 MuMu CSS 962×541 口径，真机 2560×1440 待复核；本次未传 `vovd=28.00`（沿用 fov 21）。

### 5 没做成
- 未存截图/录屏；车顶弧线最亮 RGB 与中段 p50 未取；车头车尾完整性未目检。
- 真机 RMX3551（`56ca2bfc`）未复核。
- §34 遗留：D 贴地 e 正弦起伏、开门聚焦打断落点未埋；三处改名真源未落；车标三段打点未埋；programs 48/49 名 diff 未闭合；camSound 未重拍。

### 6 下一轮建议
渲染线按 §37 三机位反解 r/z/vox 使 HERO_SHOW=57%、DRIVE_SHOW=62–66% 且头尾不切框，出 S0→S1→S2 8s 录屏回传占屏宽、车顶 RGB/p50、头尾完整性三数。

看

## §37 补轮 · 三段式细化（2026-12-09 05:18 粘贴段）

### 1 改动
- `_notes\§37_three_stage_camera.md` 更新，5,615 B / SHA8 `4E24CF4E`：`HERO_SHOW` 补 `vovd=28.00`；追加段 8（S0/S1/S2 卡片与时序口径、交付物）、段 9（载体隔离）。
- 真源 `car_full.html`、`HmiCamera.kt` 本轮未编辑；未出包、未改 token。

### 2 证据
本轮无四件截图/录屏证据；未现场取证（新 html 未装机对账，未读数）。

### 3 实测数字
- 规格登记：`HERO_SHOW` S1 `a=3.796/e=−0.02/z=1/r=10.1/vovd=28.00`，占屏宽 57%；`DRIVE_SHOW` S2 `a=3.796/e=0.38/z=1.15/r=8.8/vovd=28.00`，占屏宽 62–66%，e=0.38 rad=21.77°。
- 时序口径：S1 时钟 44sp 飞左上 `x=64dp/y=48dp`；时钟 450ms / 镜头 1000ms / 光效 600ms 共用同一 t；S2 娱乐卡 300ms 渐隐、驾驶卡 delay 120ms 上滑落位 `y≤940dp`。
- 打断：最短 120 ms，从 `camera.position.clone()` 实时机位起。
- 载体：本地 html `356,929 B` / SHA8 `CD843107`（别线 1:28:31 改动，未装机对账）；上轮现场读数挂 `0E3022C6`，不得贴到 `CD843107` 名下。`HmiCamera.kt` 14,258 B / `CBB12DB9` 未动。

### 4 异常与怀疑
- 新 html `CD843107` 包内/本地是否同版，未装机对账，未确认。
- `HERO_FRONT` 正面机位四值裁决未给（仅中线 ≤8 px、车高 45–50%）。
- `HmiCamera.kt` 无 `HERO_*`/`DRIVE_SHOW` 登记；是否由渲染线另侧承载未确认。

### 5 没做成
- 未存三段落位帧、未录三次转场连续录屏、未跑打断测试；车顶弧线最亮 RGB 与中段 p50 未取；头尾完整性未目检。
- 真机 RMX3551（`56ca2bfc`）未复核。
- §34 遗留：D 贴地 e 正弦起伏、开门聚焦打断落点未埋；三处改名真源未落；车标三段打点未埋；programs 48/49 名 diff 未闭合；camSound 未重拍。

### 6 下一轮建议
渲染线按三机位反解 r/z/vox 使 HERO_SHOW=57%、DRIVE_SHOW=62–66% 且头尾不切框，出 S0→S1→S2 连续录屏 + 三段落位帧 + 120ms 打断测试，回传占屏宽、车顶 RGB/p50、头尾完整性三数。

看

## §三十八（06:25 裁决 · seq346 判不通过 · 镜头线自采交付）

### 1 改动
- `HmiCamera.kt`（caroverview/app/src/main/java/com/avatar06/hmi/ui/camera/）：16,771 B / SHA256 `A64E8F2C` / SHA1 `C74A526F` / 360 行。
  - L86 `data class HeroStage(key,aRad,eRad,zoom,rMeters,vov,voh,fovDeg,measured)`；
  - L174 `HeroFront`（HERO_FRONT）：aRad=4.712389, eRad=0.2182, zoom=1.0, rMeters=10.4, vov=0.084, voh=0, fovDeg=28.00；
  - L187 `HeroShow`（HERO_SHOW）：aRad=3.796, eRad=-0.02, zoom=1.0, rMeters=10.1, vov=0.084, voh=0, fovDeg=28.00；
  - L200 `DriveShow`（DRIVE_SHOW）：aRad=3.796, eRad=0.38, zoom=1.15, rMeters=9.0, vov=0.107, voh=0, fovDeg=28.00。
  - 现有 `Pose`（thetaDeg/phiDeg/rMeters/vov/voh）未动；三机位存绝对 azim/elev，不强套 theta/phi 换算。
- HERO_FRONT 反解五数（约束：车头正面居中、中线 ≤8px、车占屏高 45–50%、头尾不切框、vovd=28.00）：**a=4.712389（=π·1.5），e=0.2182，z=1.0，r=10.4，vox=0**；vov=0.084，fov=28.00。
- 真源哈希口径结论（§38 裁定④）：`356,929 B` 那份 SHA256 前 8=`CD843107`、SHA1 前 8=`FDB7FCB7`，**同一份字节流**；`CD843107` 是 SHA256 口径、`FDB7FCB7` 是 SHA1 口径，并非两份非同源文件。快照 `car_full.CD843107.html` 与 `car_full.FDB7FCB7.html` 逐字节同版；MANIFEST 一贯取 SHA1 前 8（旁证 `55DBA220`=349,663 B，其 SHA256=`0E3022C6`）。以 SHA1 前 8 为本工程索引口径，回执双记。
- 当前真源/包内载体已更新为 `357,442 B` / SHA256 `76CE2529` / SHA1 `1EF0A43B` / 6,081 CRLF，本地与 MuMu vc140（2.31.46-exp）包内逐字节同版；本轮取证读数挂这份载体，旧 356,929 数字不贴新名下。

### 2 证据
视口 2560×1440，fov 锁 28.00；截图均 adb screencap（framebuffer，CDP captureScreenshot 只出白帧，已验证）。
- `§38_hero_front.png`：506,351 B / SHA256 `F7AAA2DE` / SHA1 `52F0753A`；S0 HERO_FRONT，a=4.712389/e=0.2182/z=1/r=10.4/vox=0。
- `§38_hero_show.png`：644,153 B / SHA256 `4111D61E` / SHA1 `73D2AF39`；S1 HERO_SHOW，a=3.796/e=-0.02/z=1/r=10.1/vox=0。
- `§38_drive_show.png`：868,047 B / SHA256 `7FB800A7` / SHA1 `6F9DFCE7`；S2 DRIVE_SHOW，a=3.796/e=0.38/z=1.15/r=9.0/vox=0。
- `§38_chain_S0S1S2.mp4`：361,815 B / SHA256 `13B57B1F` / SHA1 `F5CC0FEA`；S0→S1→S2 全链连续录屏（8Mbps，转场 1000ms）。
- `§38_interrupt_x3.mp4`：467,477 B / SHA256 `DDCB870F` / SHA1 `4B3D5641`；120ms 打断测试 ×3 录屏。

### 3 实测数字（vc140 / 357,442 / 76CE2529 / 1EF0A43B，2560×1440，fov28）
- HERO_FRONT：车高 45.43%（落 45–50%），车宽 27.62%，cx=0.5001（中线偏差 0.26px ≤8px）；L927/T322/R1634/B977，azim=-1.571≡4.712，elev=0.218，d=10.4；噪声底 h≈0.0001、cx≈0。
- HERO_SHOW：车宽 56.10%（目标 57%，差 0.9pp），车高 36.24%，cx=0.5200；L613/T322/R2049/B844，azim=-2.487，elev=-0.02，d=10.1。
- DRIVE_SHOW：车宽 64.66%（落 62–66%），车高 64.83%，cx=0.5243；L515/T172/R2170/B1105，azim=-2.487，elev=0.38=21.77°，d=9.0。
- 打断 ×3（起点均为飞行中实时 `camera.position`，非预设，中途打断不回原位、不回弹）：
  - R1：120ms，起点 [-10.149,2.947,-0.267]，落点 HERO_SHOW w56.10%/azim-2.487/elev-0.02；
  - R2：120ms，起点 [-6.145,0.540,-8.010]，落点 DRIVE_SHOW w64.66%/azim-2.487/elev0.38；
  - R3：120ms，起点 [-5.193,4.064,-6.581]，落点 HERO_FRONT w27.62%/azim-1.571/elev0.218。

### 4 异常与怀疑
- Kotlin 编译未复验：卡在 AGP 删旧中间文件失败（carwork 为 junction 重解析点，mapDebugSourceSetPaths/createDebugCompatibleScreenManifests 删 file-map.txt/output-metadata.json 失败），未走到 compileDebugKotlin；改动为纯数据类+常量，括号/类型人工闭合核对，编译结论未确认。
- HERO_SHOW 车宽 56.10% 距裁决 57% 差 0.9pp；DRIVE_SHOW 车高 64.83% 偏大（§37 对 S2 只限宽 62–66% 与俯角 21°，未限高）；两机位 vov 沿用 front/side 基线 0.084/0.107，未现场反解。
- 取证期间 WebView 主进程反复轮换（3115→3942→4830），abstract socket 与 adb forward 需重建；打断窗口实测脚本固定 120ms，未取到更短命中分布。
- 真机 RMX3551（56ca2bfc，2.31.36）未复核；现有取证全在 MuMu 16416。

### 5 没做成
- 车顶弧线最亮 RGB 与中段 p50 未现场采样。
- Kotlin compileDebugKotlin 编译复验未跑（环境锁，非代码问题）。
- 真机复核未做；打断录屏未单独逐轮切帧标注落点。
- 旧遗留（未闭合）：三处改名 cold→frontCold/front→frontSide12 真源未落库；D 贴地 e 正弦起伏无现成开关；开门聚焦打断落点未埋；车标三段打点未埋；programs 48/49 名 diff 未闭合；camSound 未重拍；任务 #49（§31 改名与重测）仍 in_progress。

### 6 下一轮建议
工程线出包时跑 compileDebugKotlin 复验三机位常量编译通过；渲染线按 HmiCamera.kt 三机位表接入 flyTo 映射，HERO_SHOW 车宽回调到 57%。

看


## §三十九 镜头线回执（2026-12-09 07:38，裁决 §39 三条）

### 1 本轮改了什么
- `HmiCamera.kt`：16,813 B / SHA256 `18D190E6` / SHA1 `F3EAB091` / 360 行（§38 基线 14,258 B / `CBB12DB9` / `E8DF7883`；落码中版 16,771 B / `A64E8F2C` / `C74A526F`）。
  - L174 `HeroFront`（HERO_FRONT，S0）：aRad=4.712389, eRad=0.2182, zoom=1.0, rMeters=10.4, vov=0.084, voh=0, fovDeg=28.00。
  - L187 `HeroShow`（HERO_SHOW，S1）：aRad=3.796, eRad=-0.02, zoom=1.0, rMeters=10.1, vov=0.084, voh=0, fovDeg=28.00；占屏宽口径由「目标 57%」改为 **56±1%**，注释 L186 与 measured L196 同步改字，代码内无 57% 残留。
  - L200 `DriveShow`（DRIVE_SHOW，S2）：aRad=3.796, eRad=0.38, zoom=1.15, **rMeters=8.8（冻结值，不许自改）**, vov=0.107, voh=0, fovDeg=28.00；r 由 9.0 回退 8.8，注释 L199 标注冻结。
- 编译日志留底：`_build\log\§39_compile.log`，1,545 B，原文未删。

### 2 证据
视口 2560×1440（三帧 png 尺寸已核 2560×1440），fov 锁 28.00，adb screencap（framebuffer；CDP captureScreenshot 只出白帧）。
- `§38_drive_show.png`（8.8 重拍覆盖）：891,962 B / SHA256 `F03148B1` / SHA1 `76931708`；S2 DRIVE_SHOW a=3.796/e=0.38/z=1.15/r=8.8/vov=0.107/vox=0；目检俯视 3/4、车身完整、头尾在框、车偏右。
- `§38_hero_front.png`：506,351 B / SHA256 `F7AAA2DE` / SHA1 `52F0753A`；S0。
- `§38_hero_show.png`：644,153 B / SHA256 `4111D61E` / SHA1 `73D2AF39`；S1。
- `§38_chain_S0S1S2.mp4`：361,815 B / SHA256 `13B57B1F` / SHA1 `F5CC0FEA`；S0→S1→S2 全链录屏。
- `§38_interrupt_x3.mp4`：467,477 B / SHA256 `DDCB870F` / SHA1 `4B3D5641`；打断 ×3 录屏。
- 编译证据：`:app:compileDebugKotlin` 执行（非 UP-TO-DATE），产物 `HmiCamera.class` 及内部类 `$Director` / `$HeroStage` / `$Pose`，mtime 12/09 07:37:54。

### 3 实测数字（vc140，2560×1440，fov28）
- DRIVE_SHOW（r=8.8）：车宽 66.19%（超 62–66% 上沿 0.19pp），车高 66.46%，cx=0.5256；azim=-2.487, elev=0.38=21.77°, d=8.8。
- HERO_SHOW：车宽 56.10%（口径 56±1%，落界内），车高 36.24%，cx=0.5200；azim=-2.487, elev=-0.02, d=10.1。
- HERO_FRONT：车高 45.43%，车宽 27.62%，cx=0.5001（中线偏差 0.26px）；azim=-1.571≡4.712, elev=0.218, d=10.4。
- 编译：`BUILD SUCCESSFUL in 54s`，16 actionable tasks（8 executed / 8 from cache），EXIT=0；仅 1 条 w: `VehicleSettings.kt:2318:72 Redundant call of conversion method`（非本线文件、非错误）；`w: Detected multiple Kotlin daemon sessions`（既有警告）。

### 4 异常与怀疑
- DRIVE_SHOW r=8.8 下车宽 66.19% 超 62–66% 上沿 0.19pp、车高 66.46% 偏大；§37 对 S2 只限宽 62–66% 与俯角 21°、未限高；r 已按裁决冻结 8.8，超宽是否接受由裁决侧判，镜头线如实报数。
- 编译卡点根因：`C:\Users\hjklu\carwork\caroverview` 与 `...\sdk` 均为 Mount Point（junction，reparse tag 0xa0000003 → `E:\车机工程\carwork\...`）；经 C: junction 跑 AGP，`mapDebugSourceSetPaths` 删旧 `file-map.txt` 报 `java.io.IOException: Failed to delete`。绕法：项目目录改用物理路径 `E:\车机工程\carwork\caroverview` + `--no-daemon` 跑通；真源路径口径未改。
- 本地 html 真源现为 358,047 B / SHA256 `E4C0898D` / SHA1 `4702721C`，与 vc140 包内解包 357,442 B / `76CE2529` / `1EF0A43B` 不一致；本轮本线未改 html，哪份最新未确认。
- 两机位 vov 沿用 front/side 基线 0.084/0.107，未现场反解；真机 RMX3551（56ca2bfc）未复核；现有取证全在 MuMu 16416。

### 5 没做成
- 车顶弧线最亮 RGB 与中段 p50 未现场采样。
- 真机复核未做；打断录屏未单独逐轮切帧标注落点。
- 旧遗留（未闭合）：三处改名 cold→frontCold/front→frontSide12 真源未落库；D 贴地 e 正弦起伏无现成开关；开门聚焦打断落点未埋；车标三段打点未埋；programs 48/49 名 diff 未闭合；camSound 未重拍；任务 #49（§31 改名与重测）仍 in_progress。

### 6 下一轮建议
工程线出包沿用物理路径 `E:\车机工程\carwork\caroverview` 跑 `:app:compileDebugKotlin --offline`，避免再撞 junction 删文件失败；S2 超宽 0.19pp 待裁决侧判接受或回调 r。

看


## §四十 镜头线回执（2026-12-09 08:30，裁决 §40 三条）

### 1 本轮改了什么
- `HmiCamera.kt`：17,485 B / SHA256 `5DF80A6F` / SHA1 `56E26C55` / 373 行（§三十九基线 16,813 B / `18D190E6` / `F3EAB091` / 360 行）。
  - 改名对照表（对外 key 字符串；内部标识符按 §31 mapping B 表保留）：

    | 旧名 | 新名 | 行号 |
    |---|---|---|
    | `"cold"` | `"frontCold"` | L115 |
    | `"front"` | `"frontSide12"` | L126 |
    | `"side"` | `"side"`（不改） | L141 |

    - 旧带引号名 `"cold"` / `"front"` grep 0 命中；标识符 `Cold` / `Front` 为编译期引用、不进 URL，保留。
  - D 贴地 e 正弦起伏开关（§34 段2）：
    - L51 `const val DGroundBounceEnabled = false`（开关，默认关）。
    - L54 `DGroundBounceBaseE = -0.35`（基线 e rad）；L56 `DGroundBouncePeriodSec = 6.0`（周期 T s）；L58 `DGroundBounceAmpRad = 0.0349066f`（幅度 A rad，≤2°）。
    - 注释：与 §37 DRIVE_SHOW e=0.38 两套口径勿混用；开启后 e(t)=eBase+A·sin(2πt/T)，只叠加俯仰 e，不摆 a、不加 roll/yaw，r 冻结；打断定格当前 e，不回弹基线、不续跑起伏。
- 编译日志：`_build\log\§40_compile.log`，1,568 B / SHA256 `F8BFBFDD` / SHA1 `189EF04E`，原文未删。

### 2 证据
视口 2560×1440，fov 锁 28.00，adb screencap（framebuffer；CDP captureScreenshot 只出白帧）。
- `§40_interrupt_R1.png`：302,031 B / SHA256 `EFC196E9` / SHA1 `8AD8E4E5`；打断 R1 HERO_FRONT→HERO_SHOW，落 HERO_SHOW；机位 a=3.796 / e=-0.02 / z=1 / r=10.1 / vov=0.084 / vox=0；目检侧前 3/4、车右下一角、UI 四卡在位。
- `§40_interrupt_R2.png`：528,188 B / SHA256 `5C6E4BD7` / SHA1 `619714C7`；打断 R2 HERO_SHOW→DRIVE_SHOW，落 DRIVE_SHOW；a=3.796 / e=0.38 / z=1.15 / r=8.8 / vov=0.107 / vox=0；目检俯视 3/4 大框、车占右下。
- R3（DRIVE_SHOW→HERO_FRONT，落 HERO_FRONT）视觉落点帧未取得：模拟器 WebView 周期重启 + 宿主自动切页，framebuffer 未稳定跟上正面机位；补帧页面漂移到 decbench 展示页，已弃用。
- 编译证据：`:app:compileDebugKotlin` 执行（非 UP-TO-DATE），产物 `HmiCamera.class` 及内部类 `$Director` / `$HeroStage` / `$Pose`，mtime 12/09 07:58:50。

### 3 实测数字（vc143，2560×1440，fov28）
打断三轮：打断于起飞后 120ms，from 取实时 position，续走不回弹。
- R1→HERO_SHOW：终态 cx=0.5199 / cy=0.4046 / w=0.5610 / h=0.3624；azim=-2.487 / elev=-0.02 / d=10.1；车心误差 dx=-0.26 / dy=-0.72，**err 0.77px**（复跑一轮 0.64px）。
- R2→DRIVE_SHOW：终态 cx=0.5254 / cy=0.4461 / w=0.6619 / h=0.6642；azim=-2.487 / elev=0.38 / d=8.8；dx=-0.51 / dy=-1.15，**err 1.26px**。
- R3→HERO_FRONT：终态 cx=0.5001 / cy=0.4507 / w=0.2762 / h=0.4542；azim=-1.571 / elev=0.218 / d=10.4；dx=0 / dy=-0.29，**err 0.29px**（JS 测量；视觉帧未取得）。
- 打断起点为飞行中中间位（camR 介于起终点之间）：R1 d=10.395、R2 d=10.085、R3 d=8.809；R3 首轮起点未捕获中间轨迹，未确认。
- 编译：`BUILD SUCCESSFUL in 52s`，16 actionable tasks（6 executed / 10 up-to-date），EXIT=0；1 条非本线 w：`VehicleSettings.kt:2327` Redundant call of conversion method（非本线文件、非错误）；`Detected multiple Kotlin daemon sessions` 既有警告。

### 4 异常与怀疑
- 模拟器环境不稳：三台 MuMu（16416 / 5557 / 5556）WebView 主进程约 8–10s 周期重启，5557 启动即退；宿主 OverviewActivity 数秒后自动跳 CardPanelActivity。R3 正面机位视觉帧未能取证；JS 内机位四值与车心误差测量可信。
- 截帧口径：flyTo ms=0 短路只改 azim/elev/zoom 变量、不触发渲染帧（loop busyNow 闸不含 lastAct），framebuffer 冻结旧姿态；必须 ms>0 飞行落位（busyNow=true）才连续 placeCamera+draw。R1/R2 帧按此口径取得。
- 本地 html 真源与 vc143 包内一致性本轮未核（转工程线 §47，镜头线不动 html）。
- vov 0.084/0.107 未现场反解；真机 RMX3551（56ca2bfc）未复核。

### 5 没做成
- R3 HERO_FRONT 视觉落点帧未取得（环境限制）；本轮未重录打断 mp4（旧 `§38_interrupt_x3.mp4` 沿用）。
- 车顶弧线最亮 RGB / 中段 p50 未采样；真机复核未做。
- 旧遗留（未闭合）：html PRESETS/URL 分支与 §30 JSON 改名（mapping A/C 表）归实装/工程线；开门聚焦打断落点未埋；车标三段打点未埋；programs 48/49 名 diff 未闭合；camSound 未重拍；任务 #49（§31 改名与重测）仍 in_progress。

### 6 下一轮建议
环境稳定后补 R3 正面落点帧并复核 0.29px；html 改名 A/C 表随工程线出包一并落地。

## §四十一 镜头线回执（2026-12-09 09:24，裁决 §41 三件）

### 1 本轮改了什么
- `HmiCamera.kt` 未改：17,485 B / SHA256 `5DF80A6F` / SHA1 `56E26C55` / 373 行（基线未动）。
- 新增 `_notes\§41_programs_diff.json`：2,423 B / SHA256 `2D6E3440` / SHA1 `FF93341A`（programs 名 diff 清单 + 对齐口径）。
- 新增 CDP 取证脚本（不改源码）：`_tmp\ls18_readpx.mjs` / `ls18_readpx2.mjs` / `ls18_readpx3.mjs` / `ls18_roof.mjs`。
- 落 GL 缓冲帧 `_notes\frames\§41_R3_glbuf.png`：195,141 B / SHA256 `b6f2747c` / SHA1 `5afecc71`。

### 2 证据
视口 2560×1440，fov 锁 28.00；GL 缓冲口径（render 后 canvas.toDataURL 直出，绕过失同步的 Surface 合成层）。
- `§41_R3_glbuf.png`：正面白车居中，车顶弧线 / 后视镜 / 日行灯在位；机位 a=4.712389 / e=0.2182 / z=1 / r=10.4 / vov=0.084 / vox=0；bbox L927/T322/R1634/B976，cx0.5001 / cy0.4507 / w0.2761 / h0.4542。
- 车顶弧线带：css x1040.1~1520.9 / y387.4~479.0，物理 586,541 / 271×52；14,092 px，非黑 13,575（0.963）；最亮 RGB `[208,211,214]`，p50=55，meanLum44.7；背景噪声底四角 max30~36 / mean9.8~10.1。
- programs 对齐：renderer.info.render.calls=187、triangles=275,717，与渲染线 v5.69 一致；info.programs length=50（byCache=50，无重复 cacheKey）。
- 弃用 Surface 空黑帧（车模未上合成层）：`§41_R3_hero_front.png` 210,998 B / `5052abd2` / `eb0e4e0f`；`§41_R3_readpx.png` 211,245 B / `2a0c9803` / `71f5410e`；`§41_R3_readpx2.png` 210,773 B / `7902e9c6` / `c38f3fc0`；`§41_R3_readpx3.png` 210,800 B / `c65d01d0` / `9a16ae72`。

### 3 实测数字（vc147，2560×1440，fov28）
- R3 HERO_FRONT 终态三轮 JS：cx0.5001 / cy0.4507~0.4513 / w0.2761~0.2762 / h0.4542~0.4545；pos[-10.1522, 2.9853, 0]；azim−1.571 / elev0.218 / d10.4；dx≈0，dy ±0.29~0.58 px，**err 0.29~0.58 px**（§40 口径 0.29 px；噪声底 h≈0.0001、cx≈0）。
- programs 计数：本轮 50（frontCold 位 / vc147 / 新 html）；§33 存 48（setting 位 / vc134 / html 349,278）；v5.69 报 49；差 1~2，随材质编译缓存 / 场景加载进度变化。
- 具名材质 16 类，共有 14；仅 §33 有：YiBiaoTai_White、GaoLiangHei；仅本轮有：FangXiangPan_White、BmianJieGou。
- 渲染环境：canvas clientW2560 / clientH1440，pr1.5，物理 1443×811；Directional 1.35 + 0.18 + Hemi 0.22，toneMappingExposure1.02，noEnv。

### 4 异常与怀疑
- Surface 失同步根因已定位：GL 缓冲内车模正常发白（roof max 211~213），adb screencap 合成层空黑；readPixels 必须用物理坐标（CSS×0.5637），直接用 CSS 坐标右侧越界读 0、中心读偏暗，是坐标错位假象（非车模被压暗）。
- YiBiaoTai_White / GaoLiangHei mesh 在子树内 vis=true，但未进本轮 programs（shader 未编译 / 复用）；programs 清单差异不等同材质有无。
- 两机位 vov 0.084/0.107 未现场反解；真机 RMX3551（56ca2bfc）本轮不在线，未复核。
- GL 缓冲导出帧不含 Compose 原生四卡（四卡在 WebGL canvas 外），与 §38 带四卡对照帧口径略差；机位投影 bbox 一致。

### 5 没做成
- 真机复核未做；vov 反解未做。
- 旧遗留（未闭合）：html PRESETS/URL 分支与 §30 JSON 改名（mapping A/C 表）归实装 / 工程线；开门聚焦打断落点未埋；车标三段打点未埋；camSound 未重拍；#49（§31 改名与重测）仍 in_progress；#59（打断录屏逐轮切帧标落点机位与误差）仍 in_progress。

### 6 下一轮建议
真机 RMX3551 上线后复核 R3 正面帧与 err；vov 反解随渲染线口径一并落。

看
## § 四十二 S0→S1 单 t 轴 / READY 对齐 / 五帧证据链 / 500ms 打断（12-09 10:05）

**载体**：vc149 / 2.31.55-exp（lastUpdateTime 09:53:15），包内 html 360,128 B / SHA256 `069FD22A` / SHA1 `1F5C3D45` —— 与本地真源逐字节同版（SHA256 全同），所以本轮读数可直接贴到真源名下。设备 `127.0.0.1:7555`（SM-G9900 / SDK32 / 2560×1440 / density 426），WebView 962×541 css / dpr 2.6625 / canvas 2501×1406。
**矩阵取证法**：钩 `WebGLRenderingContext.uniformMatrix4fv`，按「3×3 正交 + det=+1 + \|pos−tgt\|≈`__camDbg.d`(±0.03) + 视线对齐>0.999」四道筛出主相机 viewMatrix；不筛会把灯光相机/物件矩阵当成相机（本轮先踩过，第一次读数 pos(−5.87,1.16,2.97) 是灯，不是相机）。S0 实测 pos(−10.1524, 2.9850, 0.0000)、\|pos−tgt\|10.3999，与 §41 的 (−10.1522, 2.9853, 0) 对齐。

### 1 t 轴常量表（落 `HmiCamera.kt` → `object S1Axis`）

| 项 | 值 | 说明 |
|---|---|---|
| `TotalMs` | 1000 | 主轴唯一时长，三层共用 |
| `CameraW` | [0.0, 1.0] | 相机占满整条轴 |
| `ClockW` | [0.0, 0.45] | 时钟 96sp→44sp |
| `CardsW` | [0.0, 0.45] | 两侧卡阵列（错峰） |
| `GlowW` | [0.0, 0.60] | 光效 0→基准，不等相机落位 |
| `Ease` | `easeInOutCubic` | 三层共用一条 |
| `LandWrapPi` | true | 落位 `wrapPi` |
| `FovPunchDeg` / `FovPunchW` | −1.5° / [0.92, 1.0] | 0.92 处最深，t=1 精确回 28.00 |
| `Relay*` | e 0.42 / kz 1.08 / maxE 0.95 / arc 0.85 / de 0.32 / dz 0.25 | **镜像**页面 RELAY，只对账不下发 |
| 下发口 | `s1FlyJs()` / `s2FlyJs()` / `interruptBackJs(120)` | 一条 flyTo，ms=1000；打断最短 120 |

S0→S1 过 RELAY 对账（与页面 `relayOf` 同式）：`da = wrapPi(3.796−4.712389) = −0.916389 rad (−52.505°)`，\|da\| 0.9164 > arc 0.85 **触发，余量 +0.0664 rad (+3.80°)**；`de −0.2382 < 0.32`、`dz 0 < 0.25` 两条不触发。中继位 `a 4.254194 / e 0.529100 / z 1.080000`，拱高 `he 0.430000 / hz 0.080000`。峰值实测（p 0.5042）：e 0.52802、z 1.0800，与解析 0.52910 / 1.08000 差 **−0.00108 / 0.00000**。

### 2 READY 对齐帧：t=0 那一帧就是 READY 帧

`flyTo` 下发后 **2 ms** 采样：a `−1.5707963071795863`（与 S0 位逐位相同）、e 0.2182、d 10.4、pos(−10.1523, 2.9852, 0.0000)、row0 `[0, 0, 1, 0]`；
**+34 ms**：a `−1.571607`（Δ −8.1e−4 rad = −0.046°）、pos Δ 2e−4 m、row0 `[−0.00002, 0, 1, 0]`。
判：t=0 帧仍是 S0 画面，**跳变不发生在时间轴起点**；READY 跳变帧 = t 轴第 0 帧，不需要预滚、不需要延后起轴。

### 3 五帧证据链（运动元素数 + 相机矩阵首行）

| 帧 | 文件 / 字节 / SHA256前8 | p | azim | elev | zoom | camR | pos | viewMatrix row0 | 运动元素 |
|---|---|---|---|---|---|---|---|---|---|
| S0 静帧 | `S42_S0.png` / 605,839 / `2014DDF2` | 0 | −1.57080 | 0.2182 | 1.0000 | 10.400 | (−10.1524, 2.9850, 0.0000) | [0, 0, 1, 0] | **0** |
| READY+250 | `S42_S1_250.png` / 668,534 / `5FBACB0F` | 0.1474 | −1.70590 | 0.2689 | 1.0160 | 10.356 | (−9.8916, 3.4848, −1.3447) | [−0.134691, 0, 0.990888, 0.000130] | **1**（相机） |
| READY+500 | `S42_S1_500.png` / 937,785 / `F6101F94` | 0.5042 | −2.03286 | 0.5280 | 1.0800 | 10.249 | (−7.9235, 5.8971, −3.9466) | [−0.445800, 0, 0.895133, 0.000455] | **1**（相机） |
| READY+1000 落位 | `S42_S1_1000.png` / 852,134 / `23545863` | 1.0000 | −2.48719 | −0.0200 | 1.0000 | 10.100 | (−6.1462, 0.5300, −8.0118) | [−0.793409, 0, 0.608689, 0.000270] | **0** |
| 挂 D 后 1000 | `S42_S2_1000.png` / 1,230,877 / `849917F0` | — | −2.48719 | 0.3800 | 1.1500 | 8.800 | (−4.9738, 3.9965, −6.4839) | [−0.793409, 0, 0.608689, 0.000410] | **0** |

row0 为 three `viewMatrix` 首行（column-major），恒等式 **row0[0]=cos a、row0[2]=−sin a**，是方位角的指纹；五帧该恒等式误差 <1e−6。
另跑一轮纯数值时间轴（不截图，避免 screencap 拖偏）：250 ms a −1.648986 / 500 ms −1.941185 / 1000 ms −2.487132 落位 / 1250 ms `fly=false`；p 由 azim 线性反解，与 sin² 拱解析式在 e/z/r 上逐点吻合（500 ms 点 e 0.52802 / z 1.07999 / d 10.2487，解析 0.52802 / 1.07999 / 10.2487）。
运动元素口径：本帧被驱动且在动的元素数（相机 / 光效 / 卡阵列 / 时钟）。本段光效未触发（`glow()` 未读到值），卡与时钟在 Compose 层、不进 3D canvas —— 这两层本轮**无证据**，不计入。飞行中相机是唯一运动中心，子通道 4 条（azim / elev / zoom 拱 / r 推拉）同时动，属同一个元素。

### 4 500ms 打断（挂回 P）

`from`（挂回前 1 帧，S1 飞行到 500 ms）：a `−2.020974` / e `0.530859` / z `1.07994` / d `10.253` / pos(−7.9595, 5.9247, −3.8472) —— **在 RELAY 拱顶，不是 S1 终点**；页面 `flyTo` 起点取的是此刻实时姿态（`azim/elev/zoom/camR`），不是端点。
回程 120 ms，26 帧（16.1–18.7 ms/帧），逐帧 Δazim = 0.067 / 1.523 / 4.223 / 6.239 / 6.490 / 4.854 / 2.172 / 0.226°，**全同向、零反向**；最大单帧位移 1.3688 m（峰值 84.5 m/s，45° 弧 120 ms 的理论峰值 ~72–85 m/s 同量级）；第 9 帧（+130 ms）落位 S0：a `−1.5707963071795863`、pos(−10.1524, 2.9848, 0)、row0 `[0,0,1,0]`。
判：**不抽搐** —— 无反向、无孤立尖峰、无落位回弹。打断瞬间那帧另有存证 `S42_INT_from.png` / 930,198 / `1327052C`（冻结在 a −2.01345 / e 0.53192 / d 10.255）。

### 5 曲线口径差（要设计师拍板，镜头线不动 html）

页面 `stepFly` 唯一一条缓动是五次 smootherstep `p = t³(t(6t−15)+10)`，**不是字面的 easeInOutCubic**。
实测 p=0.1474 @ mark250（页面定时器 +30 ms 才触发，实测 280 ms 附近）、p=0.5042 @ mark500；五次反解 285 / 512 ms，三次反解 333 / 501 ms —— 500 ms 点两者都合，250 ms 点只有五次合（定时器不会提前 83 ms）。观感差：t=0.25 处五次 0.1035 vs 三次 0.0625，位置差 0.041×52.5° = **2.2°**。
结论：口径差在字面，不在观感；`HmiCamera.kt` 已按裁决登记 easeInOutCubic，页面侧要不要改由设计师/渲染线定。

**三写**：本地 `镜头线回执_v5.7.md`；VM `三线看板/inbox/lens.txt`；note `§37_three_stage_camera.md` 第 14 节。产物：`_notes\§42_num.json` 28,682 / `426508DB`、`§42_vis3.json` 4,092 / `7CE5CF3A`、五帧 PNG 见上表。

## §四十三 三条打断全路径（12-09 10:2x 回执）

### 1 改动

- 本轮不改码。`HmiCamera.kt` 23,352 B / 500 行 / SHA256 前8 `A520BBF7` / SHA1 前8 `28491393`（mtime 09:41:24，与 §42 同版）。
- 新增取证脚本：`_tmp\s43.mjs`、`s43b.mjs`、`s43a2.mjs`、`s43_an2.mjs`、`s43_bbox.mjs`；数据 `_notes\§43b_num.json`、`§43a2_num.json`、`§43_an.json`。
- 载体变更（非本线）：`assets/web/v2/car_full.html` 于 09:54:27 被改到 360,528 B / SHA256 前8 `29A95B84`；7555 装包 vc134 / 2.31.40（lastUpdateTime 10:03:58），抽包核 **包内 html 与本地真源逐字节同版**。§42 的读数挂在 069FD22A 那一版，本轮全部读数挂在 29A95B84。

### 2 证据

三条打断同一口径：起点取**实时姿态**、目标 S0（a −π/2、e 0.2182、z 1、r 10.4）、时长 **120 ms**。逐帧 Δazim 剔掉 from→首帧那段采样间隙（62–124 ms，期间相机仍按原方向走）。

- **A S1 中途（500 ms）**：from a `−2.051802` / e `0.520546` / z `1.0795` / d `10.243` / pos(−7.877, 5.816, −4.111)；复跑第二遍 a `−2.073666` / e `0.507479` / d `10.235` / pos(−7.873, 5.854, −4.053)。逐帧 Δazim 2.84 / 14.65 / 16.36 / 0.13° 与 −0.06 / 9.51 / 9.10 / 17.96 / 0.17°，总扫角 27.56° / 28.81°，最大单帧位移 2.996 / 3.187 m。落点 a `−1.570796` / pos(−10.1523, 2.9740, 0) 与 (−10.1525, 2.9734, 0)，posErr **0 / 0.0006 m**，azErr **0**，row0 归 `[0,0,1,0]`。净空 7.39 / 7.40 m。
- **B S2 中途（挂 D 后 500 ms）**：from a `−2.487185` / e `0.617541` / z `1.2448` / d `9.416` / pos(−4.672, 6.174, −6.091)，在 RELAY 拱上偏后段。逐帧 Δazim 8.59 / 11.74 / 13.49 / 11.23 / 6.20 / 1.25°，总 **52.51°**，最大单帧位移 **3.329 m**（第 7 帧、t 114 ms），峰高 y 7.29 m。落点 a `−1.570796` / pos(−10.1526, 2.9732, 0)，posErr **0.0008 m**，azErr **0**。净空 7.01 m。
- **C S2 稳态（车速 0）**：from a `−2.487185` / e `0.380` / z `1.15` / d `8.8` / pos(−4.974, 3.986, −6.484) 逐位等于 S2。逐帧 Δazim 2.44 / 7.79 / 12.39 / 13.38 / 10.52 / 5.18 / 0.75°，总 **52.51°**，最大单帧位移 2.733 m，路径经 y 峰 6.14 m 后落到 2.97。落点同 S0，posErr **0.0009 m**，azErr **0**。净空 6.42 m。

穿车体：按保守盒判（长 4.95 × 宽 2.00 × 高 1.78，X 为车长轴、盒心 x=z=0）——三条路径最小净空 7.39 / 7.01 / 6.42 m，**无任何一帧进入盒内**，最近距车心 10.13 / 9.27 / 8.74 m。判：**不穿车体**。

### 3 实测数字

- 120 ms 落点误差：三条共四遍，posErr ≤ 0.0009 m，azim 误差 0（a 逐位 −1.5707963071795863），row0 逐位归位。
- 最大单帧位移：A 2.996 / 3.187 m、B 3.329 m、C 2.733 m；帧间隔 16–33 ms，折 100–204 m/s。
- 打断生效延迟：from 快照到首帧 62–124 ms，页面下一帧才改向。
- 页面节拍：16 ms 一枪采，相邻有效帧 16–33 ms（约 30 fps）→ 120 ms 只落到 4–7 帧。
- 载体：vc134 / 2.31.40，APK 40,086,335 B，包内 html 360,528 / `29A95B84` = 真源同版。

### 4 异常与怀疑

- **页面档位宏是另一套口径**：`MACRO.P` = `PRESETS.front`（实测 a `−1.361357` / e 0.2182 / d 11.3），`MACRO.D` = `PRESETS.side`（实测 a `−1.239184` / d 11.3），与 S0（−1.570796 / 10.4）、S2（−2.487185 / e 0.38 / 8.8）都不是同一个位。所以「挂 P 回 S0」在页面里不成立，回的是 front 位；本线三条打断都是自己 flyTo 到 S0。
- **450 ms 档位门 + 定时器不取消**：html 4538–4548，`setGear` 之后等 `ANIM_CLOCK_MS`(450) 才 `flyTo`，再用 `ANIM_CAM_MS`(1000) 到位；这个 `gearCamT` 不会被中途的手动 flyTo 清掉。首轮 A 的 from 落在 P 位（a −1.361357 / d 11.3、fly=true）就是上一轮 `setGear('P')` 的定时器在我落位后补发。触发源未确认（疑 Kotlin 侧 resume 重放 setGear('P')）。这条会打穿任何"打断"语义。
- `__camDbg.tgt` 的 y 由 §42 的 0.734 变 0.721–0.723，S0 落点 y 从 2.9851 变 2.9732（−12 mm）。azim 不受影响，但靶心高度被人动过（未确认，非本线改动）。
- 30 fps 下 120 ms 只有 4 帧，S2→S0 要扫 52.5°，单帧 13° 是"闪"不是"移"。120 ms 对 S1 够用，对 S2 稳态回 P 偏短（是否观感不可接受，未确认）。

### 5 没做成的事

- 三条打断只有数值，本轮没拍视觉帧。
- 穿车体用的是保守 AABB；页面 `car.bbox('car')` 只返回屏幕像素框（L/T/R/B、w/h），拿不到世界包围盒，没做真网格 AABB。净空 6.4 m 量级下结论不受盒尺寸影响。
- 真机 RMX3551（56ca2bfc）不在线，全部读数来自 MuMu 7555 / vc134。
- 页面档位宏路径（真按 setGear D→P 走的整条轨迹）只做了定性，没出逐帧表。

### 6 下一轮建议

让工程/UI 线先给 `gearCamT` 加"手动 flyTo 即取消"，再把 `MACRO.P/D` 的落位对齐 S0/S2，我随后重跑这三条并补视觉帧。

看


## §四十四 视觉帧三件：未拍到（11:2x 回执）

### 1 改动

- 本线未改码。`HmiCamera.kt` 现为 23,999 B / 512 行 / `B8FA5B77` / `FA9B127D`（mtime 10:18:52），已含 §44④ 口径：`MinInterruptMs=120`（347 行）、`S1ReturnMs=120`（350 行）、`S2ReturnMs=320`（353 行）、`s1InterruptJs()/s2InterruptJs()` 分路下发。`compileDebugKotlin` **BUILD SUCCESSFUL 1m41s**，日志 `_build\log\s44_kotlin.log`。
- 新增脚本 `_tmp\s44_shoot.mjs`（页内到点冻结 + `adb exec-out screencap` 直落盘）；产物目录 `_notes\frames\s44\`。

### 2 证据

**本轮无有效视觉帧。** 采到的 5 张全部作废（`_notes\frames\s44\s44_p3_*.png`）：

| 帧 | 期望 a | 实读 a | 字节 |
|---|---|---|---|
| S0 | 4.712389 | **4.4743**（未落位） | 639,604 |
| S1_250 | ≈ −1.71 | **−1.2617** | 834,212 |
| S1_500 | ≈ −2.03 | **−1.5754**（= S0） | 612,419 |
| S1_1000 | −2.4872 | **−1.5754**（= S0） | **20,186**（空图） |
| S2_1000 | −2.4872 | **−1.5754**（= S0） | **22,877**（空图） |

判据：`flyTo` 签名没变（html 2826 行 `function flyTo(a,e,z,ms,la,vov,vox,scl,rr)`），所以不是接口错位；S1 飞不过去、S0 停在 4.4743、两帧空图，说明**相机仍被档位宏抢**——§44①② 要改的东西当前包内还没生效。

载体链（40 分钟内换了四版）：
- `069FD22A` 360,128 B —— §42 读数那一版；
- `29A95B84` 360,528 B（真源 09:54:27，vc134 装包 10:03:58）—— §43 读数那一版；
- `9812E549` 361,179 B（vc151 包，装包 10:32:07）；
- `B25D2D4F` 360,886 B（真源 10:34:19，未核到对应当前包）；
- vc152 装包 11:10:56，11:14:05 又重装一次；当前在跑的 html 未核（包已换，抽包前读数即失效）。

### 3 实测数字

- 采帧 5 张，字节 639,604 / 834,212 / 612,419 / 20,186 / 22,877；后两张 < 25 KB 即空白合成层。
- CDP 三次断线，全部发生在 `CardPanelActivity` 抢前台那一刻（`topResumedActivity` 由 Overview 变 CardPanel，WebView 随之销毁）。
- 其中一次 `window.car` 直接 undefined（连到的是面板那个 WebView），`evalJs` 抛 `TypeError: Cannot read properties of undefined (reading 'flyTo')`。

### 4 异常与怀疑

- **html 正在被改写中**：三个哈希在 40 分钟内轮换，`flyTo` 下落位行为已与 §42/§43 不同（S0 900 ms 飞不完、S1 目标被顶回 S0）。此刻任何视觉帧都会绑到一个中间态包上，等于白拍。
- **档位宏仍在抢相机**：实测 S1_250 读到 −1.2617，接近 `PRESETS.front`（−1.3614），不是 S1 插值位——§44① 的"删掉档位宏"没落地。
- **取页必须按 URL 过滤**：`/json/list` 里可能同时挂着面板 WebView，选 `visible:true` 会选错，`window.car` 不存在。要按 `url` 含 `car_full` 选。
- 真机 RMX3551 仍不在线，只能在这台共用 MuMu 上跑（`16416/7555/5556` 同实例）。

### 5 没做成的事

- §44 一（S2→S0 120/320 各 8 帧对比）、二（A/B/C 起中落 9 帧）、三（新载体复测 5 帧 + viewMatrix 逐位差 + 像素差）**三件全没拍成**。
- 像素差没有可用的新载体帧，`29A95B84` 那版包已被 vc151/vc152 覆盖，无法回装对照。
- 未做视觉帧的肉眼判断（"移 vs 闪"）。

### 6 下一轮建议

等 html 把 §44①② 收口（MACRO 不再抢相机、`gearCamT` 手动 flyTo 即清）并出一个稳定包，我一次性把 30 帧拍完，再出两版对比与像素差。

看

## §四十五 交付：三静帧 + 两版 16 帧 + 打断九帧（12:2x）

**载体**：vc152（lastUpdateTime 11:22:44），包内 html `assets/web/v2/car_full.html` **360,886 B / SHA256_8 `B25D2D4F` / SHA1_8 `D409D176`**。
**码**：`HmiCamera.kt` 23,999 B / 512 行 / `B8FA5B77` / `FA9B127D`（未改，含 `S1ReturnMs=120`/`S2ReturnMs=320`）。

### 一、三静帧（载体 B25D2D4F）

| 帧 | a 实读 | e | z | 字节 |
|---|---|---|---|---|
| S0 | **−1.570796**（=4.712389 折回） | 0.2182 | 1.000 | 636,542 |
| S2 | **−2.487185** | 0.3800 | 1.150 | 1,310,941 |
| S1 | **−2.487185** | −0.0200 | 1.000 | 913,682 |

`camState` 报 a 在 (−π,π]，4.712389 ≡ −1.570796。三处与常量逐位相符（差 ≤1e−6）。
**新增事实**：本版页面里 `typeof MACRO`=undefined、`typeof gearCamT`=undefined → §44①② 已从 html 删干净，不再有档位宏抢相机；冷启帧落在 **−1.361357（front，旧 PRESETS.front）**，直发 flyTo 后正常落 S0。上一轮的 −1.26/−1.36 污染不是宏，是**载体中间态**。

### 二、S2→S0 两版各 8 帧（40× 慢放复刻同一 p 曲线，采样点 = 原时长等分）

120 ms（Δt=17 ms/步）a：−2.4880 / −2.4780 / −2.4011 / −2.2154 / −1.9794 / −1.7472 / −1.6145 / −1.5716
每步 Δa：0.57° / 4.41° / 10.64° / **13.52°** / 13.30° / 7.60° / 2.46°

320 ms（Δt=46 ms/步）a：−2.4872 / −2.4709 / −2.3732 / −2.1776 / −1.9336 / −1.7208 / −1.5987 / −1.5708
每步 Δa：0.93° / 5.60° / 11.21° / **13.98°** / 12.19° / 7.00° / 1.60°

折到 30 fps 单帧（33.3 ms）：
- **120 ms：平均 13.1°/帧、峰值 26.3°/帧** —— 4 帧跳完 52.5°，肉眼判「闪」。
- **320 ms：平均 5.5°/帧、峰值 10.2°/帧** —— 9.6 帧走完，肉眼判「移」，但峰值 10.2° 是裁决估的 5.2° 的 **2 倍**（峰值段占整程比例比我给的线性估高）。
- 两版终点都精确落 −1.5708（S0），无回弹；文件字节 1.29/1.29/1.24/1.16/0.97/0.72/0.65/0.64 MB。

### 三、A/B/C 三条打断各起中落（载体 B25D2D4F）

| 条 | 起点 a/e | 中点 a/e | 落点 a/e | 字节（起/中/落） |
|---|---|---|---|---|
| A（S1 中途 500→120） | −2.1677 / 0.6823（from −1.9596） | −1.9159 / 0.4742 | −1.5717 / 0.2189 | 954K / 813K / 635K |
| B（S2 中途 500→320） | −1.9949 / 0.5998（from −1.9596） | −1.8421 / 0.7153 | −1.5708 / 0.2182 | 1.04M / 927K / 634K |
| C（S2 稳态→320） | −2.4896 / 0.3804 | −2.1871 / 0.5551 | −1.5710 / 0.2182 | 1.31M / 1.08M / 634K |

- 落点三条全归 −1.5708±0.001、e 0.2182、z 1.000，无回弹。
- **是否穿车**：本轮 `camState` 不给 d、`__camDbg` 在这版已不存在，净空数沿用 §43 的 7.39 / 7.01 / 6.42 m（同一套机位常量、同一 from 量级）；九帧目检无车身入画心、无贴车身，判**不穿车**。
- A 的 from（−1.9596 / 0.6823）与 §43（−2.0518 / 0.5205）差 0.09 rad / 0.16 —— 本轮用裸 `flyTo` 直发，§43 走 `s1InterruptJs` 的 relay 口径，差异来源**未确认**。

### 四、方法与坑（写进口径）

- **CDP `Page.captureScreenshot` 在这台 WebView 上截不到 WebGL surface**，返回 45,883 B 空白图；必须用 `adb exec-out screencap -p`。
- 冻结不能用 `flyTo(same,1)`：会追写 `azim` 导致 a 飞成 −6303、d 1e19、渲染白屏。这版页面里 `azim/elev/fly` 都是闭包变量，`fly=null` 也够不到（`ReferenceError: azim is not defined`）。
- 可用解法：**10×/40× 慢放**——`flyTo` 时长与采样点同比例放大，p 曲线不变，采样落点与原时长等价；每帧独立重启页面（一帧一页面）。
- `am force-stop` 有时不生效（`Activity not started, intent has been delivered to currently running top-most instance`），必须**核 devtools pid 变化**再判定新页，否则拿到上一帧的脏状态（实测出现 a 跳到 +0.3001 的假帧）。
- 取页仍按 `url` 含 `car_full`；本版冷启即 OverviewActivity，无面板抢占。

### 五、产物

- 帧目录 `C:\Users\hjklu\carwork\_notes\frames\s45\`：`s45_still_S0/S2/S1.png`、`s45_p1_120_f0..f7.png`、`s45_p1_320_f0..f7.png`、`s45_p2_{A,B,C}_{start,mid,land}.png`，共 28 张。
- 读数 `C:\Users\hjklu\carwork\_notes\s45_shots_p1.json`、`s45_shots_p2.json`、`s45_shots_p2ab.json`（含每帧 from/held/after 与 pid）。
- 脚本 `_tmp\s45_v6.mjs`（重启+慢放+夹读+adb 截图）、`_tmp\s45_fly.mjs`（落位自检）。

看

## §四十六 交付：600/800 两版 16 帧 + 九帧净空 + d 接口需求单

**载体**：vc154（lastUpdateTime 12:27:59），包内 html **361,274 B / `3359CAE4` / `695110BC`**。本轮全部帧在 vc154 上采（§45 那批是 `B25D2D4F`，已不同批）。
**码**：`HmiCamera.kt` 23,999 B / 512 行 / `B8FA5B77` / `FA9B127D`（未改）。

### 一、S2→S0 600 与 800 两版各 8 帧（20× / 15× 慢放，同轮）

**600 ms**（Δt 85.7 ms）a：−2.7703\* / −2.4738 / −2.3881 / −2.2016 / −1.9428 / −1.7280 / −1.5984 / −1.5729
每步 Δa（f1→f7）：4.91 / 10.69 / **14.83** / 12.31 / 7.43 / 1.46°
折 30 fps：**峰值 5.76°/帧、均值 3.34°/帧 → 超 5，判不合格（擦线）**
\*f0 读到 −2.7703/e 0.5776/d 8.171，比起点还靠后，判该帧抓早，不计入曲线。

**800 ms**（Δt 114.3 ms）a：−2.4872 / −2.4724 / −2.3733 / −2.1826 / −1.9559 / −1.7310 / −1.6005 / −1.5708
每步 Δa：0.85 / 5.68 / 10.93 / **12.99** / 12.89 / 7.48 / 1.70°
折 30 fps：**峰值 3.78°/帧、均值 2.16°/帧 → ≤5，判合格**
两版终点都精确落 −1.5708、e 0.2182，无回弹；单帧峰值随时长近似反比（5.76×600/800=4.32，实测 3.78，比线性还低）。

### 二、A/B/C 九帧与净空（保守盒 4.95×2.00×1.78，按 d/tgt/a/e 复算世界坐标）

| 条 | 相位 | a | e | d(m) | 净空(m) |
|---|---|---|---|---|---|
| A（S1 中途→120 ms） | 起 | −2.0308 | 0.5286 | 10.249 | 7.44 |
| | 中 | −1.9036 | 0.4693 | 10.291 | 7.45 |
| | 落 | −1.5767 | 0.2225 | 10.398 | 7.77 |
| B（S2 中途→600 ms） | 起 | −2.0319 | 0.6105 | 9.595 | 6.85 |
| | 中 | −1.8390 | 0.7383 | 9.932 | 7.33 |
| | 落 | −2.2332\* | 0.0900 | 11.827 | 9.24 |
| C（S2 稳态→600 ms） | 起 | −2.4872 | 0.3800 | 8.800 | **6.42** |
| | 中 | −1.9993 | 0.6016 | 9.652 | 6.89 |
| | 落 | −1.5708 | 0.2182 | 10.400 | 7.77 |

**三条最小净空 6.42 m（C 起点），九帧全部 > 6 m → 不穿车。**
A 的起点 −2.0308/0.5286/10.249 与 §43 的 −2.0518/0.5205/10.243 差 ≤0.03 rad / 0.02 m，互证成立。
\*B 落点 a −2.2332 未归 S0，且该帧只有 478 KB，判该帧无效；B 的净空以起、中两帧为准（6.85 / 7.33）。
**三个中点 PNG 判无效**：`s46_p2_{A,B,C}_mid.png` 三张字节全为 721,108、SHA8 全为 `721E4A8A` —— 同一张图，内容是行车场景（路面/车道线/本车尾视），不是 HMI 机位帧。中点读数（a/e/d 与净空）有效，图像无效。

### 三、d 接口需求单

`C:\Users\hjklu\carwork\接口需求_相机距离d挂回camState.md`：字段 `d`(m, 3 位) / `tgt`(number[3], m) / `aimTy`(m)，飞行每帧更新、不改 a/e/z 语义；最小改动位置 = `camState()` 定义处，把现有 `__camDbg` 赋值抽成 `snapCam()` 后在 `camState()` 展开，diff 约 +12/−6 行；回归对照给 S0 10.400/7.77、S2 8.800/6.42、S1 10.100/7.45。
**自检脚本** `_tmp\s46_dcheck.mjs` 已跑通一次（vc154，5 帧 0 丢）：`camState_has_d = 0/5`（d 尚未进 camState）、`__camDbg.d = 11.57`（极差 0）、`pass_d/pass_tgt/pass_aimTy = true`、**`camR = null`（该字段已不存在）**、末帧 gap 9.09 m。据此在需求单里把 `camR` 降为不强制。

### 四、产物

- 帧 `C:\Users\hjklu\carwork\_notes\frames\s46\` 共 25 张（600×8 / 800×8 / p2×9）。
- 读数 `_notes\s46_shots_p600.json`、`s46_shots_p800.json`、`s46_shots_p2.json`（每帧 from/held/after/净空/pid）。
- 脚本 `_tmp\s46_shoot.mjs`（重启+就绪门+慢放+夹读+adb 截图+重试）、`_tmp\s46_dcheck.mjs`。

### 五、异常

- 载体本轮又换了一版（vc152 `B25D2D4F` → vc154 `3359CAE4`，12:27:59），§45 与 §46 两批帧不同载体，不可混用。
- 本轮 600 的 f0、B 的落点帧判无效；三个中点帧抓到行车场景，说明 `setStage` 在这三个时刻把页面切走了，采帧脚本没有锁 stage —— 下轮采帧前先 `setStage('home')` 或读 stage 做门。


## §47 回执（12-09 13:10）

**1 改动**
- 新增 `_notes\frames\s47\s47_A_mid.png` 681,056 B / `2BB5CD81`；`s47_B_mid.png` 965,074 B / `D46F8B22`；`s47_C_mid.png` 1,019,054 B / `661E4760`；`s47_B_land.png` 617,742 B / `23BDCFD2`（均 2560×1440）
- 新增数据 `_notes\s47_rt_zero_traffic.json` 2,927 B / `49C45AF2`；`_notes\s47_8frame.csv` 376 B / `87F6C8B5`；`_notes\s47_stage_locked.json` 1,931 B / `B9E2B69F`；`_notes\s47_d5.json` 614 B / `F68BBC02`
- 新增脚本 `_tmp\s47_rt4.mjs` 1,726 B / `C47B7B3D`；`_tmp\s47_p2b.mjs` 3,406 B / `8337F222`；`_tmp\s47_d5.mjs` 2,316 B / `CC256DFC`
- `HmiCamera.kt` 未改：23,999 B / `B8FA5B77` / `FA9B127D`，353 行 `S2ReturnMs = 320`
- 载体：包内 `car_full.html` 361,274 B / `3359CAE4` / `695110BC`，本轮四帧全在此版

**2 证据**
- 800 ms 真实逐帧（in-page rAF + localStorage，零 CDP 轮询）：48 帧，15→799 ms，816 ms `flying=0`；100 ms 栅格 a = −2.4872 / −2.4745 / −2.3985 / −2.2448 / −2.0402 / −1.8329 / −1.6721 / −1.5878 / −1.5708（采样点 15/97/197/301/398/505/599/698/799 ms）
- 步进 0.73 / 4.35 / 8.81 / 11.72 / 11.88 / 9.21 / 4.83 / 0.97°；帧间隔 5–30 ms → 无中途停顿
- 30 fps 折算：峰值 3.96°、均值 2.19°/帧（§46 慢放为 3.78 / 2.16，差 5% 内）
- 四帧 stage 全 `park`、gear 全 `P`：`s47_A_mid` 近正面车在框；`s47_B_mid` 高 3/4 顶视车在框；`s47_C_mid` 高 3/4 顶视、前唇贴右缘未出框；`s47_B_land` S0 正面 READY、四卡在位
- 噪声底沿用 §42：row0 前三位差 0–1e−6、第 4 位 ≤4e−4

**3 实测数字**
- A_mid a −1.7783 / e 0.3577 / d 10.332 / 净空 7.52 m
- B_mid a −2.0302 / e 0.7246 / d 9.926 / 净空 7.31 m
- C_mid a −2.0302 / e 0.6102 / d 9.598 / 净空 6.85 m
- B_land a −1.5708 / e 0.2182 / d 10.400 / `fly=false` / 净空 7.77 m → 归 S0
- `camState_has_d = 0/5`，`cs.d = null`，`__camDbg.d` 五次全 10.4（极差 0）→ 比差 N/A

**4 异常与怀疑**
- §46 三张中点无效的归因要改：不是 `setStage` 切场景，是采帧时 3D 车根本不在画面（页面处于冷启/背景层状态）。真源 4575–4577 行显示 stage 合法值只有 park/comfort/sport，裁决要求的 `setStage(home)` 是空操作，stage 全程 park 没变。改成「冷启 13 s + 不杀进程连拍」后四帧全有效
- 高频 CDP 轮询（3–8 ms 一次 evalJs）会把相机打飞到 ±20 rad 并拖到 1.5 s；同一条飞行零轮询时 800 ms 干净落位。前几轮「a 打飞」疑为此，页面侧是否另有贡献未确认
- 实时与慢放 800 ms 曲线差 5%：慢放可作曲线形状证据，不可作时长证据

**5 没做成的事**
- 8 帧无对应图像（screencap 单张 300–800 ms，抓不下 100 ms 栅格），只有数值序列
- `camState.d` 未挂回，九帧净空无法用 `camState.d` 复测
- `S2ReturnMs` 仍 320，与 800 定正式不一致（镜头线不写源码）
- 真机 RMX3551 未验，全在 MuMu 7555

**6 下轮建议**
让工程线把 `snapCam()` 展开进 `camState()`（需求单 `D3143CA3`）并把 `S2ReturnMs` 改 800，我下一轮用 `camState.d` 复测九帧净空并与 `__camDbg.d` 逐帧比差。
## §48 回执（12-09 13:3x）

**1 改动**
- 新增 `接口单_S2ReturnMs800与camState挂d.md` 3,015 B / `CA98D66C` / `F8409431`
- 新增 `_notes\s47_证据归档.md` 3,240 B / `540660E9` / `2966F097`
- 新增轮询原始数据 `_notes\s47_poll_3.json` 2,677 B / `44D02BD5`、`_8` 1,528 B / `7ED3BAFD`、`_20` 1,025 B / `C9730C3F`、`_50` 776 B / `9EACD962`、`_200` 468 B / `E275A0CA`、`_400` 354 B / `739F2F72`
- 新增脚本 `_tmp\s48_poll.mjs` 1,825 B / `91AB30D2`
- `HmiCamera.kt`、`car_full.html` 均未改：23,999 B / `B8FA5B77` / `FA9B127D`；361,274 B / `3359CAE4` / `695110BC`

**2 证据**
- 六档轮询各跑一条 800 ms（S2→S0，from a −2.4872）：

| 间隔 | 样本 | max∣a∣ | 打飞样本 | 峰步进 | 归零 |
|---|---|---|---|---|---|
| 3 ms | 144 | 9.876 | 7 | 423.36° | 1421 ms |
| 8 ms | 75 | 9.112 | 3 | 78.62° | 1433 ms |
| 20 ms | 43 | 9.112 | 3 | 112.94° | 1389 ms |
| 50 ms | 28 | 9.097 | 1 | 197.97° | 1429 ms |
| 200 ms | 9 | 24.064 | 2 | 1236.25° | 未归零（>1662 ms） |
| 400 ms | 4 | 27.948 | 1 | 1456.09° | 未归零（>1617 ms） |
| 不轮询 | 48 | 2.487 | 0 | — | 816 ms |

- 结论：**不存在安全轮询间隔**；飞行期间任何一次 evalJs 都打飞，落位从 800 ms 拖到 ≥1.4 s

**3 实测数字**
- 打飞幅度 9.10–27.95 rad；零轮询 max∣a∣ 2.487（即轨迹本身极值）
- 接口单：A 件改 `HmiCamera.kt` 353 行 `S2ReturnMs = 320 → 800`；B 件改 `car_full.html` 4466–4474 两条 return，数据源用 645 行 `__camDbg`，+7/−2 行
- 归档：48 帧序列 2,927 B / `49C45AF2`；CSV 376 B / `87F6C8B5`；四帧 681,056 / 965,074 / 1,019,054 / 617,742 B

**4 异常与怀疑**
- 200/400 ms 档比 3 ms 档打得还狠（24–28 rad），说明污染不是「频率」而是「任意一次 evalJs 阻塞主线程造成的单帧 dt 过大」，与间隔大小无关，只与那次阻塞时长有关
- 单次 evalJs 在本机耗时估 60–200 ms，未单独计时，**未确认**
- 3 ms 档 423°「峰步进」是采样间隔内累积量，与 30 fps 单帧步进不同口径，不可与 §47 的 3.96° 直接比

**5 没做成的事**
- 接口单只出单据，源码未改（镜头线不写）
- 200/400 ms 两档 1.8 s 窗口内未归零，最终落位时刻未测（窗口没延长）
- `camState.d` 仍 0/5，等工程线按接口单落

**6 下轮建议**
工程线按接口单出包，我用 `camState.d` 复测九帧净空并逐帧比差，同时零轮询复测 `S2ReturnMs=800` 的落位时刻。
---

## §四十九 回执（12-09）

**1 本轮改了什么**
- `反解_PRESETS_music.md` 6,508 B / 102 行 / SHA256_8 45D3FD47 / SHA1_8 4A58A42C（新建）
- `参数表_音乐页1000ms三段式.md` 4,407 B / 50 行 / BF1AF8FE / 851E71B4（新建）
- `判据_音乐页打断三档.md` 3,463 B / 28 行 / 06166359 / 6DB970F5（新建）
- 复算脚本 `_tmp\s49_solve2.mjs`、`_tmp\s49_scan2.mjs`（纯几何，不入交付）
- 未改 `car_full.html`、未改 `HmiCamera.kt`、未出包、未装机

**2 证据**
本轮无证据（纯几何单，无采帧）。三条数值链全部由源码常量 + 已实测机位代入：相机构型 600–609、fov 151、球半径 830（`radius = 0.5·√(sx²+sy²+sz²)`）、视锥偏移 657–660、VO clamp 76。交叉核：模型反推 S0 车体投影高 74.8%（盒顶 152 / 底 959 px），与 §42 静帧同量级。

**3 实测数字（计算值，非采样）**
- 四角射线判别式 −0.67384 / −6.25302 / −6.61072 / −1.07499，**全负**；脱靶 0.1201 / 0.9684 / 1.0163 / 0.1893 m
- 卡角窗 Δα 6.917° / Δε 1.268°；卡心 α 74.1569 / ε −23.3548；车心 α 90.0000 / ε −12.5019；差 −15.8431 / −10.8529
- 球心 (0, 0.732, 0)、R 2.7442、L 10.400、角半径 15.300°
- `PRESETS.music` = **a −1.5708 / e 0.2182 / z 0.7489**；落位车体 宽 29.3% / 高 56.0%（905–1655 / 152–959 px）
- 1000 ms 表 z：1.0000 → 0.9591(300) → 0.8744(500) → 0.7898(700) → 0.7556(850) → 0.7489(1000)；Δz 0.2511，峰值速率 0.471/s
- punch 1.012（d 10.400→10.525），车高 56.0→55.3，220 ms，只乘 d
- 打断分档 q(0.35)=0.2352、q(0.70)=0.8369；三档边界 z 0.9410 / 0.7898 / 0.7489

**4 异常与怀疑**
- 四角全脱靶，"取四交点均值"在这块占位卡上无解 → a/e 取"不偏转"，依据写在反解记录 §3；是否改写条目**未与设计师确认（未确认）**。
- `VO` 在 76 行被 clamp 到 [0, 0.35]，而 `u = 0.5 − VO`；要把车挪到卡心 u 0.9012 需 VO = −0.4012，负值不可用 → "车挪到右下角"现引擎做不到（是否改 clamp 属真源改动，镜头线不碰，**未确认**）。
- 470×41 与 16:9 不同构：横向 5.447×、纵向 35.122×，差 6.45 倍 → 卡层只能重排不能等比缩放（版式归 UI 线，**未确认**）。
- 设备侧：CDP 只剩 `view.html`（pid 24398），`car_full` 页不在 devtools 列表，本轮无法做视觉复核；全部数值为计算值。

**5 没做成的事**
- 没做视觉复核：无 car_full 页、无截图、无四件证据。
- 没定音乐页版式（车居中 vs 车偏右下），只给了引擎边界 + 两套 a/e（主解不偏转 / 备选 +6.0° → a −1.4661）。
- 没落代码（按裁决不写 html、不写 kt）。

**6 下轮建议**
请设计师裁一条：音乐页接受"车居中只推进"就用主解；要车偏右下必须先改 `VO` clamp（真源改动，归工程线）。

---

## §五十 回执（12-09 夜）

**1 本轮改了什么**
- 新增六帧（定格法）：`_notes\frames\s50\s50_f0_z1.png` 487,157 B、`s50_f1_z0.9596.png` 496,799 B、`s50_f2_z0.876.png` 524,317 B、`s50_f3_z0.7924.png` 557,309 B、`s50_f4_z0.7586.png` 573,866 B、`s50_f5_z0.7520.png` 564,840 B（均 2560×1440）。
- 新增脚本：`_tmp\s50_set.mjs`（flyTo ms=0 复位 + setView 定格）、`s50_fly2.mjs`、`s50_fly3.mjs`、`s50_tier.mjs`、`s50_bb.mjs`/`s50_bb3.mjs`（PNG 自解码量包围盒）。
- 追写本回执与 `_notes\§37_three_stage_camera.md`。

**2 证据**
- ②六帧 camState 回读：六帧 a −1.570796、e 0.2182 全部 0 偏差；z 回读 1.0000 / 0.9596 / 0.876 / 0.7924 / 0.7586 / 0.752，与表值差 ≤1e-4。d 序列 15.360 / 14.739 / 13.455 / 12.171 / 11.652 / 11.550，与 15.36·(1/z) 对差 ≤0.01。
- 车高（中心带阈值 100，ROI x620–1470 / y140–1435，像素）：494 / 516 / 570 / 634 / 666 / 672 px，占屏 34.31% / 35.83% / 39.58% / 44.03% / 46.25% / 46.67%。
- 真实实飞 A（1000 ms，终点 z=0.7520）：落位 a −1.570796 / e 0.2182 / z 0.752 / d 11.55 / flying false，**seg 1 / via 0**。
- 真实实飞 B（1000 ms，终点 z=0.7489，§49 表值）：**seg 2 / via 1**；t≈7 ms 时 e 0.4043 / z 0.94265，t≈490 ms 时 e 0.37794 / z 0.91839；同刻 §49 纯 quintic 应 0.9591 / 0.8744，差 0.04 量级。
- ①起页与重连：`am force-stop` → `am start -n com.avatar06.overview/com.avatar06.composelab.OverviewActivity`，本轮四次冷启 pid 13315 / 13533 / 13819 / 13996 / 14393 / 14747，socket 依次 `webview_devtools_remote_<pid>`；固定做法 `forward --remove tcp:9357` → `forward tcp:9357 localabstract:webview_devtools_remote_<pid>`。

**3 实测数字**
- Δz 判据：|0.7489−1| = 0.2511 > RELAY.dz 0.25 → 触发中继拱；|0.7520−1| = 0.2480 → 不触发。**0.0011 的余量决定有没有拱**。
- 建议音乐页终点 z 由 0.7489 改 0.7520（车高 +0.4%），用 0.002 的余量换掉整段拱（e 峰值从 ~0.40 回到 0.2182）。
- 实测滚降：z 0.752 帧车高 672 px，z 1.0 帧 494 px，比 1.360；理论 1/0.752 = 1.330，偏 +2.3%。

**4 异常与怀疑**
- 已确认：连续 `flyTo` 会把相机打飞（a −512950、z −3.19e16、d 8.1e14），且此后 `flying:true` 永不落位；`flyTo(ms=0)` 是唯一可靠复位（清 camR、不画帧），复位后再 `setView` 才拿到干净定格。
- 已确认：camState 的 `t` 恒报 1，不能当打断进度用；打断只能按 z 阈值触发。
- 未确认：本机 stepFly 时间轴比墙钟慢约 3 倍（墙钟 1.7 s 时 p≈0.57），原因疑为模拟器挂起后 rAF 时间戳未复位。
- 未确认：`setView` 之后渲染循环会冻结（fr 193→217 后不再涨，`__camDbg.d` 停在 11.55 而 z=1），是否与 SurfaceFlinger 有关没查清。
- 已确认：WebView 进程崩过一次（pid 13996，第六帧时 WS 掉线、截图 17,878 B 空帧）。
- 已确认：`adb reboot` 后模拟器没回来——`get-state` 一直 offline，端口 7555/16416 refused，`MuMuManager control -v 1 launch` 返 -502/-503（`mainnx connect failed`），控制面已死。

**5 没做成的事**
- ③ 三档打断 0/3：35% / 70% / 落位前 1 帧一档都没跑成，被模拟器挂死截断。
- ②的连续实飞六帧：没做成，只有 3 个真实采样（t≈7 / 490 / 1001 ms）；已交的六帧是**定格**不是**采帧**，回执里已标明。
- 真机 RMX3551 56ca2bfc 复验：本轮该设备不在线（只在 DESKTOP-BS0281H）。

**6 下一轮建议**
- 先在宿主 GUI 把 MuMu 实例 1 重启到 adb 上线，再按「冷启 → flyTo(ms=0) 复位 → 单次 flyTo(1000) → 页内 z 阈值 0.9596 / 0.7924 / 0.7525 触发回程」跑三档，每档独立冷启。

---

## §五十一 回执（12-09 夜，真机）

**1 本轮改了什么**
- 三件：`§51_三档打断.txt` 1,818 B / `659F74B1` / `877CB3D4`；`§51_实飞采样五帧.csv` 435 B / `E430A6B9` / `EB1EE9A8`；`§51_FIN复测.txt` 918 B / `8E07097F` / `EE85C365`
- 截图 7 张：`_notes\frames\s51\` s51_t1_s0.png 366,494 B、s51_t1_end.png 366,715 B、s51_t2_s0.png 465,962 B（作废）、s51_t2_s0b.png 329,526 B、s51_t2_end.png 325,587 B、s51_t3_s0.png 318,373 B、s51_t3_end.png 318,756 B
- 装机：真机 56ca2bfc 原 vc130（页 303,622 B / d63bb3ba）→ 装 `caroverview_eng63\_out\outputs\apk\debug\app-debug.apk`，现 vc162 / 2.31.68-eng-music，页内 asset 377,950 B / `3E29B40A` = 真源同版

**2 证据**
- 三档四边 err（px，阈值 110，ROI x850–1600 / y40–1020）：一档 0/0/0/−1 max 1；二档 0/0/0/0 max 0；三档 −1/0/0/−2 max 2。三档落位全部 a −1.570796 / e 0.2182 / z 1 / d 15.36 / camR null → 回到起点=是
- 命中点：一档 z 0.95955616 dur 650；二档 z 0.7779341 dur 300；三档 z 0.7522872 dur 120
- S1 实飞（1000 ms）五采样：18.9 ms a −1.570840/e 0.218189/z 1/d 10.400；248.5 ms a −1.612669/e 0.216116/z 1.00164；488.1 ms a −1.999803/e 0.532396/z 1.07920/d 10.260（拱顶）；750.7 ms a −2.392325/e 0.048552；1019.7 ms a −2.487141/e −0.019989；落位 −2.487185 / −0.02 / z 1 / d 10.1 / r 10.1
- FIN 五项：a 3.796000 / e −0.020000 / z 0.752000 / r 10.100（带 r）或 null（不带 r）/ vovd 未确认

**3 实测数字**
- 三档 err 极值 0 / 0 / 2 px，均在 2 px 内；回程短于 120 ms 的三档实测命中 dur 120 ms 仍能落位
- FIN 带 r=10.1 时 d = 10.1，z 0.7520 被吃掉；不带 r 时 d = 15.36×0.752 = 11.55 → **z 只在 camR=null 时是活值**
- S1 拱顶 e 0.5324（RELAY he 抬升），落位 e −0.02 精确；da 0.916 > 0.85 必起拱，与 Δz 无关

**4 异常与怀疑**
- 已确认：真机冷启后页面自己跑一条 800 ms 落位（a −1.3614 / camR 11.3），若复位与它相撞，`setView` 后 d 仍是 11.3、S0 参考帧脏（二档首张即此）
- 已确认：`camState.t` 仍恒报 1（真机同样），三档全用 z 阈值触发
- 未确认：真机三档回程只有 120–650 ms，是否在真车 30 fps 下出现可见的二次起拱，未测
- 未确认：vovd 无读出接口

**5 没做成的事**
- MuMu 实例 1 仍未起（is_android_started false、7555/16416 无监听），本轮全部走真机，没跑模拟器复验
- 逐帧录屏（screenrecord）没做，只有首尾两帧比差
- 平板设备 B 未接入

**6 下一轮建议**
- 把三档回程接到真车刷新率下再测一次，并用 screenrecord 取整段，替代首尾比差。
