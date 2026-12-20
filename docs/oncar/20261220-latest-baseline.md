# 2026-12-20 · 最新基线对账（远端屏 / 主屏）

> **只对账**：不改代码、不合并、不实车。
> **基线口径**：远端屏**代码**以 surge `integ/overlay-hud-signals-20261220` 为最新（代码 `d45b736`，文档 tip `c5a4b82`）；**规格 / 测试卡**以 hub `next@86f5f4` + PR #28（`77a2221`）为准。**`main` 不作基线。**
> 引用约定：hub 路径相对 `avatr06-hub`；`surge:` 前缀相对 `avatr06-surge`；`@xxxxxxx` 为该行所属 commit 短 SHA。

## 0. 结论速览

- **远端屏最新代码**：surge `integ/overlay-hud-signals-20261220` — 代码 head `d45b736`，文档 head `c5a4b82`；产物 `dist/sr-overlay-proto-debug.apk`，**57,794 B**，sha256 `ddcf13de7a00eff071c248209ee341ac3c2c66d178f6b8df75f3684eee817d3f`（`surge:docs/changes/20261220-remote-elements.md:5-8`）。**未实车。**
- **主屏最新代码**：surge `integ/main-debug-3d-signals-20261220` — `3b37437`（#11 + #13 集成）；产物 `avatr06-main-integration-vc173.apk`，vc173 / 2.31.73，**39,089,281 B**，sha256 `a09db9619b30e03d72e458cbe3c3fb98dfe55d2aa7182ff480571f3c0c21a38c`（`docs/oncar/20261220-install-card.md:14 @77a2221`）。**代码不在仓库内，仅 GitHub Release；本轮不测。**
- **规格 / 测试卡最新**：hub `next@86f5f4` 的 `content/entries/**` + PR #28 `77a2221` 的 `docs/oncar/20261220-install-card.md`。
- **两条 `main` 均为旧线，不能当基线**：hub `main@82b90fd` 落后 `next` 7 个提交且无测试卡；surge `main@da5edda`（2026-12-14）仍是 1920×1080 卡片墙，**完全没有 overlay-proto**。
- **必须防回灌的旧值**：① 当前规格仍残留模式标 `cx1110`（`fs-info-layer.md:1053,1080`、`overlay-implementation-brief.md:89`）；② 叠层代码日间接缝起点仍是旧色 `rgb(232,235,237)` / `#E8EBED`（规格 `#E8EAEE`）；③ `next` 上旧测试卡仍写主屏 `1920×1080`；④ 旧 `1012/1153/1104` 环位只应留在历史文档；⑤ `fov=28` 兜底与遗留 `HeroStage` 仍在主屏代码里（非活跃路径）。

---

## 1. 分支 / PR 表

日期为 head commit 时间（+08:00）。状态：`main` / `next` / `集成` / `OPEN`。

| 仓库 | 分支 / PR | head SHA | 日期 | 状态 | 备注 |
| --- | --- | --- | --- | --- | --- |
| hub | `main` | `82b90fd94945e02d4a6869d3f8307be35ae9ffe1` | 2026-12-19 16:44:17 | main | 非基线；无 `docs/oncar/20261219-install-card.md` |
| hub | `release-main-20261219` | `0aa5be094cc825110752ce92125f2617890c1314` | 2026-12-19 17:24:25 | 发布分支 | 比 `main` 多 1 个 `feat: update workspace`，未进 `main`；团队不碰 |
| hub | `next` | `86f5f442cd9a460d22f6f6413b914d28334db458` | 2026-12-19 17:36:35 | next | 规格/真源基线 |
| hub | PR #28 `docs/oncar-install-card-20261220` | `77a22210cd257cf45142d954002040f03b1687ae` | 2026-12-20 10:08:13 | OPEN → next | 只加 `docs/oncar/20261220-install-card.md`；测试卡基线；标题仍写旧包 `3351b35f` |
| hub | PR #27 `render/b-20261219-handoff-ingest` | `8dc1471a2b77cc5718b6a17f76b7bfd00c2b9f7a` | 2026-12-20 00:10:26 | OPEN → next | 交接文档入库 + `scripts/build.mjs` 中文附件修复 + 生成物 |
| hub | PR #26 `render/b-20261219-3d-mining` | `ade1a787cb8d6675e0a63eefdc559979634358fe` | 2026-12-19 23:59:21 | OPEN → next | 3D 车模知识卡 / 元素减法清单 + 生成物 |
| hub | PR #14 `docs/render-batch-protocol-founder` | `60cf96444a0e8d9c72bc7e76f04fe3737d97d6a3` | 2026-12-19 11:34:37 | OPEN → next | 老分支，远落后 `next`，非本轮基线 |
| surge | `main` | `da5edda679adb2dd1d5b3bfa8acbc6e761f93490` | 2026-12-14 22:15:12 | main | 旧 1920×1080 卡片墙；**无 overlay-proto**，非基线 |
| surge | `next` | `5fe984591307e632a3d172d116fa2d23f35839de` | 2026-12-19 17:32:23 | next | 两集成分支的共同起点 |
| surge | PR #10 `fix/overlay-hud-20261219` | `9969c2ad5451e272435bc3a8fcf42dd5841a1e73` | 2026-12-19 20:18:17 | OPEN → next | 已并入集成分支（merge `66df2ae`） |
| surge | PR #11 `feat/main-debug-3d` | `82c0874ead1986e148d554c97e0d0d73b0b86c92` | 2026-12-19 23:54:43 | OPEN → next | 已并入主屏集成分支（merge `f21a708`） |
| surge | PR #12 `feat/overlay-signals-20261220` | `3bf1bff9d6911316c14f772aea1249fca9882d1c` | 2026-12-20 00:30:58 | OPEN → next | head **不是**集成分支祖先（集成里 cherry-pick 为 `3f03ad1`） |
| surge | PR #13 `feat/signals-wire-20261220` | `ee530a90547b7ed8accb89cf34522e85ac59fffd` | 2026-12-20 00:52:46 | OPEN → next | head **不是**主屏集成祖先（集成里 cherry-pick 为 `459f4b2`） |
| surge | `integ/overlay-hud-signals-20261220`（文档 tip） | `c5a4b82f26ac5c07e36b23152264cab6d1566b8d` | 2026-12-20 10:04:22 | 集成 | **远端屏最新基线**；只比代码 head 多一份文档 |
| surge | `integ/overlay-hud-signals-20261220`（代码 head） | `d45b7365aaa0fbd21716afda063f7048a200c10b` | 2026-12-20 10:03:44 | 集成 | 构建 `remote-ddcf13de`（57,794 B） |
| surge | `integ/main-debug-3d-signals-20261220` | `3b37437882aef49f3726332a6c2a1b66d250db13` | 2026-12-20 01:00:12 | 集成 | **主屏最新基线**（#11 + #13 + 文档）；构建 vc173 |

**APK 对照（实测 sha256 / 字节）**

| 来源 | 大小 | sha256 前 16 位 | 说明 |
| --- | --- | --- | --- |
| surge `next@5fe9845` | 49,541 B | `4576a3a05f5dafec` | 与旧实车回滚包同尺寸同哈希；无 #10/#12 修复 |
| PR #10 `9969c2a` | 49,602 B | `64399e11a9914fe9` | 仅 #10 |
| PR #12 `3bf1bff` | 49,541 B | `1039c02d26b69adb` | 仅 #12；不含 #10 的 idle 灯环门控 / drawBackground |
| 集成旧包（`65c7bca`） | 53,698 B | `3351b35fcc80ea3f` | `docs/changes/20261220-overlay-integration.md:9`；PR #28 标题仍引用此旧哈希 |
| **集成最新 `d45b736`** | **57,794 B** | **`ddcf13de7a00eff0`** | **远端屏当前最新包**（`remote-ddcf13de`） |

---

## 2. 远端屏最新布局 / 元素表（只统计「做」的项）

列口径：**main** = surge `main@da5edda` 代码 + hub `main@82b90fd` 规格；**next** = surge `next@5fe9845` 代码 + hub `next@86f5f4` 规格；**集成分支** = surge `integ/overlay-hud-signals-20261220@d45b736` 代码 + hub PR #28 `@77a2221` 测试卡；**最新 APK** = `remote-ddcf13de`（57,794 B / `ddcf13de…`，由 `d45b736` 构建，dex 已检出 `ui_retarget` / `overlay_frame_probe_start` 等标记）。

| 元素 | 最新值 | 来源（文件:行 @ commit） | main | next | 集成分支 | 最新 APK |
| --- | --- | --- | --- | --- | --- | --- |
| 画布 | `4032×284`，display1 全屏；冻结值不动 | `surge:overlay-proto/src/com/avatar06/overlay/OverlayRenderer.java:26 @d45b736`；`content/entries/remote-screen/fs-info-layer.md:994 @86f5f4`；`docs/oncar/20261220-install-card.md:6-7 @77a2221` | surge ❌ 无叠层；hub ✅ 规格同值 | surge ✅ `OverlayRenderer.java:24 @5fe9845`；hub ✅ | ✅ | ✅ |
| 洞 `[0,0,1042,284]` | hole：x `0–1041` 全高透明，x `1042–4031` 铺底；可见 SR `220–803` 零 ink，`803–1042` 仅允许模式标；solid：整屏不透明底 + 完整正式 UI | `surge:OverlayRenderer.java:26,352-397 @d45b736`；`hub:fs-info-layer.md:995 @86f5f4`；`hub:docs/oncar/20261220-install-card.md:96-97,107-111 @77a2221`；`surge:docs/changes/20261220-remote-elements.md:74 @c5a4b82` | surge ❌；hub ✅ 规格 | surge ✅ 仅 hole（`OverlayRenderer.java:24,136 @5fe9845`）；无 solid 完整 UI 分支；hub ✅ | ✅（hole + solid） | ✅ |
| 红绿灯环 `781,72` / 右缘 `802` | 环心 `(781,72)`、r20、轨 3.6 / 弧 4.0、12 点缺口 24°、336° 弧域；墨框约 `[759,50,802,117]`，右缘 `802≤803`；旧 `1012/1042` 作废 | `hub:fs-info-layer.md:28,1013 @86f5f4`；`hub:docs/oncar/20261220-install-card.md:98,121 @77a2221`；`surge:OverlayRenderer.java:40,932-967 @d45b736` | surge ❌；hub ✅（含纠偏） | surge ✅ `OverlayRenderer.java:38,681-715 @5fe9845`；hub ✅ | ✅（几何）；代码实现见下注 | ✅（当前实现，无光晕） |
| 模式标 `1042` / `y172·y71` | `MODE_CX=1042` 右对齐接缝；大标基线 `172`，英文行 `+32`，微标基线 `71`；原 `1110` 居中作废 | `hub:fs-info-layer.md:29,999 @86f5f4`；`hub:docs/oncar/20261220-install-card.md:99 @77a2221`；`surge:OverlayRenderer.java:28-31,510-531 @d45b736` | surge ❌；hub ⚠️ 有 1042 纠偏，但正文 `1053/1080` 仍残留 `1110` | surge ✅ `OverlayRenderer.java:28,275-295 @5fe9845`；hub ⚠️ 同残留 | surge ✅；hub PR28 卡 ✅（未清旧行） | ✅ |
| 发丝线 | `y=172`，1px，`x1042→3944`，两端 40px 淡入，nav 态断口 `x1886–2307`；洞内不落墨；夜 `rgba(255,255,255,.12)`，日 `rgba(11,18,32,.52)` | `hub:fs-info-layer.md:221,999,1012,1026 @86f5f4`；`surge:OverlayRenderer.java:27,481-501 @d45b736` | surge ❌；hub ✅ | surge ✅ `OverlayRenderer.java:25,246-264 @5fe9845`；hub ✅ | ✅ | ✅ |
| 背景 z0 / z1 | z0：底色（含氛围低 α 染色）+ 极光 + 地平线 + 湿地面镜像；z1：量程刻度 + 光流 + 光斑 + 模式涟漪 + 速度线（`speedKph≥20`）；统一 clip `x≥1042`（hole）/整屏（solid），接缝最后画。**未实现：闪电、v15 沉浸氛围层**；涟漪画在舞台中心 `2537,132`（未按规格 `504,172`） | `hub:fs-info-layer.md:162-163 @86f5f4`；`hub:docs/oncar/20261220-install-card.md:109-110 @77a2221`；`surge:docs/changes/20261220-remote-elements.md:74-78,127 @c5a4b82`；`surge:OverlayRenderer.java:235-397 @d45b736` | surge ❌；hub ✅ 规格 | surge ❌ 纯色底 + 信息层（`OverlayRenderer.java:128-162 @5fe9845`）；PR #10 仅加接缝 + 模式色光带/柔光 | ⚠️ 已实现 z0/z1 主体；闪电、沉浸层未实现 | ⚠️ 含已实现部分；缺闪电/沉浸 |
| RGY | 红/黄/绿三态；绿/红有倒计时数字，**黄灯无数字**；无灯不落墨；`idle` 直接给 `light=` 也出环（`targetChanged` 重定向）；颜色 `红(255,107,107) / 黄(255,209,102) / 绿(96,226,190)`（夜），日间语义色同规格 | `hub:fs-info-layer.md:232,482,626 @86f5f4`；`hub:docs/oncar/20261220-install-card.md:117-123 @77a2221`；`surge:OverlayView.java:356-385,514 @d45b736`；`surge:OverlayRenderer.java:137-141,932-967 @d45b736`；`surge:docs/changes/20261220-remote-elements.md:17-29 @c5a4b82` | surge ❌；hub ✅ 规格 | surge ⚠️ 有灯环代码但 `base[I_LIGHT]=idle?0:1`（`OverlayView.java:470 @5fe9845`），且无 `targetChanged` → idle 给灯不出环；PR #10 修了门控但**仍无 `targetChanged`**；PR #12 同 next | ✅ | ✅ |
| 日夜 | 夜：底 `#0A0C10`、主文字白 100%、次级白 76%；日：底 `#E8EAEE`、主文字 `#0A111E`、次级 `#232F40`、模式标 `#23211E`；`auto`：`MODE_NIGHT_YES(2)→night`、`MODE_NIGHT_NO(1)→day`；手动 `day/night` 优先；光感/隧道未接 | `hub:fs-info-layer.md:1002-1032 @86f5f4`；`hub:docs/oncar/20261220-install-card.md:150-151 @77a2221`；`surge:OverlayRenderer.java:81-117 @d45b736`；`surge:OverlayService.java:138-158 @d45b736` | surge ❌；hub ✅ 规格 | surge ⚠️ 色值在，但 `auto` 映射反向（`OverlayService.java:147-148 @5fe9845`）；PR #10 / #12 修正为正向 | ✅ | ✅ |
| 字体 / 发光 | 规格字号档 `96/60·36/20·16`（信息层白名单：16/20/25/28/30/34/36/42/60/66/88/96/100）；叠层代码用系统 `sans-serif / sans-serif-medium / sans-serif-light`，实际字号 36/25/22/20/16 等；**发光白名单：仅主文字（blur 18/24/34）与灯环亮弧（blur 14），次级一律 0** | `hub:fs-info-layer.md:286-288,1477-1478,1485 @86f5f4`；`surge:OverlayRenderer.java:61-63,425,437,526,961,966 @d45b736` | surge ❌；hub ✅ 规格 | surge ✅ 规格；代码同现（无光晕） | ⚠️ 规格在；代码 `setShadowLayer(0)`（`:425,437`）、灯环无 `shadowBlur`，**发光未实现** | ⚠️ 当前实现无发光 |
| 接缝 | x=1042 首列纯色 → `x1042–1082` 40px 线性过渡到底色（`1–41px`），洞内不画，最后画；夜同底色；日起点 **`rgb(232,234,238)` / `#E8EAEE`** | `hub:fs-info-layer.md:998,1021 @86f5f4`；`hub:docs/oncar/20261220-install-card.md:150 @77a2221`；`surge:docs/changes/20261220-remote-elements.md:51,74 @c5a4b82`；`surge:OverlayRenderer.java:86,388-397 @d45b736` | surge ❌；hub ✅ 规格 | surge ❌（`next` renderer 无接缝）；PR #10 才加接缝 | ⚠️ 过渡 ✅；代码起点仍是旧色 `rgb(232,235,237)`（`:86`） | ⚠️ 含旧接缝起点色 |
| 上电 / READY / 挂档 | 规格：上电仪式序列 `暗场→迎宾→READY→P→D→O` 属上电与挂档态，不在信息层四态；`fs-ritual-sequence.md:68` 明确「不写 READY 字样」（横线一次性提亮），`fs-info-layer.md:1427,1442` 另记 `fs-surge-film` 有 READY 56 / 挂档 D 60（两处口径不一致，叠层未实现上电序列）；叠层口径：READY 只作上电态判定，**叠层不画 READY 文字**；P/D 原车 SR 同槽，叠层不画 P/D 挡位字；R 档：叠层 `r` 态，R 字 + 提示语，其余压 0.28；代码只判 `gear=="R"`，`ready` 仅解析未参与状态/绘制 | `hub:fs-info-layer.md:869-890,1427,1442 @86f5f4`；`hub:content/entries/remote-screen/fs-ritual-sequence.md:44-107 @86f5f4`；`hub:docs/overlay-implementation-brief.md:87-89 @86f5f4`；`surge:OverlayView.java:356-361 @d45b736`；`surge:VehState.java:510-516 @d45b736`；`surge:OverlayInput.java:21-23 @d45b736`；`surge:OverlayRenderer.java:1042-1055 @d45b736` | surge ❌；hub ✅ 规格（两处 READY 口径不一致） | surge：R ✅ `OverlayView.java:331,791 @5fe9845`；READY/P/D 同现状（不画） | R ✅；READY 仅解析无可见/状态效果；P/D 不画；上电序列未实现 | R ✅；READY/P/D 无可见元素 |

**规格 vs 当前叠层代码差异（只记录，不改代码）**

- 灯环：规格 `r20 / 轨 3.6 / 弧 4.0 / shadowBlur 14`；代码 `r=19.5 / 线宽 3.4 / 无 shadowBlur`，倒计时 `20px`（规格 25/500）、标签 `22px medium`（规格 20/400）（`OverlayRenderer.java:936-966 @d45b736` vs `fs-info-layer.md:28 @86f5f4`、`docs/changes/20261220-remote-elements.md:29 @c5a4b82`）。
- R 档字：规格主角位居中 `2016`、Saira `60/500`；代码舞台中心 `STAGE_CX=2537`、`88px medium`、提示语 `25px`、基线 `96/152`（`OverlayRenderer.java:1044-1052 @d45b736` vs `fs-info-layer.md:875,885 @86f5f4`）。叠层沿用 D-32 舞台中心口径，但字级与规格未对齐。
- 日间接缝起点色：代码 `(232,235,237)` vs 规格 `(232,234,238)`（见 §3）。
- 发光：规格允许主文字/灯环光晕，当前叠层代码全部 `shadowBlur=0`。
- 背景缺口：闪电、v15 沉浸氛围层未实现；模式涟漪按 D-32 移至舞台中心 `2537,132`，未按规格环心 `504,172`（`docs/changes/20261220-remote-elements.md:78,127 @c5a4b82`）。

---

## 3. 旧值残留表

区分：**「当前规格仍在用」**= 仍在最新规格/测试卡正文里、可能被当现行口径引用；**「当前代码仍在用」**= 最新代码/最新 APK 仍生效；**「历史文档引用」**= 只应作变更记录，不作现行口径。

| 旧值 | 出现在哪 | 性质 / 风险 | 处理建议 |
| --- | --- | --- | --- |
| 旧红绿灯 `1012 / 1042 / 1153 / 1104`（另有 `1000`） | `hub:docs/oncar/20261219-install-card.md:89`、`docs/oncar/20261220-install-card.md:98`（作废声明）；`hub:docs/changes/20261219-traffic-light-rgy.md:19`；`hub:docs/changes/20261219-ring-cx-781.md:13-14`；`hub:docs/qa/day-bg-v2.md:6`（旧样张口径：环心 `1153,172`、模式标 `504`）；`hub:docs/decisions/20261216-info-layer-v16-decisions.md:19,79` | **历史文档引用**。**当前代码/当前 D-32 规格均无**：1012/1153/1104 不再作为灯环位置；`1042` 仅作为**洞右缘/接缝/模式标**现行值（不是灯环）。风险：中低——旧 QA/决策文档仍在仓库，易被误引 | 保留历史记录；旧 QA/决策文档标题加「历史/已作废，现行见 fs-info-layer §4.10 D-32」；评审时以 `fs-info-layer.md:28`、PR28:98、代码 `LIGHT_CX=781/LIGHT_CY=72` 为准 |
| 模式标 `cx1110` | **当前规格仍在用**：`hub:content/entries/remote-screen/fs-info-layer.md:1053`（bbox 表「cx 1110」）、`:1080`（状态表「cx1110」）；`hub:docs/overlay-implementation-brief.md:89`（brief 第 89 行仍写模式标 `cx1110`）；`next` / PR #28 / `main` 均含。代码仅 `surge:OverlayRenderer.java:28 @d45b736` 注释「原 1110 居中作废」，无生效 `1110` | **当前规格残留，风险高**：与同文件顶部纠偏 `:29`、PR28:99、代码 `MODE_CX=1042` 直接冲突，最易回灌旧布局（bbox `[1049,140,1164,203]` 也是按 1110 算的） | 下一 docs PR 把 `fs-info-layer.md:1053,1080` 按 D-32 重算为 1042 右对齐 bbox，并把 `overlay-implementation-brief.md:89` 改 1042；修正前一律以 `:29` + PR28:99 + 代码为准 |
| 模式标旧布局 `504 / 404–604`（信息层 v16 影片布局） | **当前规格正文仍在**：`hub:content/entries/remote-screen/fs-info-layer.md:154,204,585` 等（模式标框 `404–604` / 固定 `504,172`）；`hub:docs/qa/day-bg-v2.md:6` | **当前规格残留（有作用域）**：属信息层 v16 **影片路径**布局；D-32 叠层纠偏为 `1042`，代码用 `1042`。风险：中——若不看作用域直接抄正文会回灌旧模式标位 | 在 §4.2/§4.4 相关段落加「影片路径；叠层/远端实车见 §4.10 D-32 `1042`」作用域提示；叠层评审只认 D-32 |
| 旧主屏分辨率 `1920×1080` | **当前规格仍在用**：`hub:docs/oncar/20261219-install-card.md:3`（`next` 上旧测试卡，PR #28 未删）；历史语境：`hub:content/entries/remote-screen/fs-surge-film.md:332`（旧卡片墙跑 1920×1080）；`surge:main` `_cardwall/README_接入说明.md:3`（旧主线） | **当前测试卡残留，风险高**：操作者可能照旧卡按 1920×1080 判主屏；新卡 PR28:6 已改 **2560×1440 / 426dpi**（UI 画布 2474×1184） | 合入 PR #28 时把 `20261219-install-card.md` 标「已废止，见 20261220-latest-baseline / 20261220-install-card」或直接修正首行；实车以 2560×1440 为准 |
| 旧相机 `r7.3 / phi76 / fov28` | `r7.3`：当前两仓活跃代码**未检出**（仅作废口径）；`phi76`：仅历史注释/警告 `surge:single-apk/.../car_full.html:2982,2985 @3b37437`、`HmiCamera.kt:31,64 @3b37437`（现行变量名 `PHI76 = (90-77.5)` 值实为 `77.5`）；`fov28`：**当前代码仍有兜底** `car_full.html:293`（`qnum('fov', 28)`）+ **死代码** `HmiCamera.kt:96-107,189-224`（`HeroFront/HeroShow/DriveShow`，`fovDeg=28.00`，`r=10.4/10.1/8.8`，仅 HmiCamera 内部自引用，`OverviewActivity` 不调用） | **当前代码残留（兜底/死代码），风险中低**：现行活跃值为 `R_COLD=13.5 / R_MAIN=11.3 / phi=77.5 / fov=21`（`car_full.html:3002-3004`、`HmiCamera.kt:130-146`；宿主 `OverviewActivity.kt:611` 固定 `fov=21`、`car_full.html:2992`）。若宿主 URL 丢参数会落回 `fov=28`；若误复活 `HeroStage` 会回旧机位 | 本轮不改；下次代码 PR 可把 JS fallback `28→21`、删除或标注 `HeroStage` 死代码、变量 `PHI76` 改名；评审禁止引用旧 `r7.3/phi76/fov28` |
| 旧颜色：日间接缝起点 `#E8EBED` / `rgb(232,235,237)` | **当前代码仍在用**：`surge:overlay-proto/src/com/avatar06/overlay/OverlayRenderer.java:86 @d45b736`（PR #10 `:85` 同；`next` / PR #12 无接缝、无 `cSeam`）；**当前规格残留**：`hub:docs/overlay-implementation-brief.md:42,65 @86f5f4`；最新规格已改 `rgb(232,234,238)`：`hub:content/entries/remote-screen/fs-info-layer.md:1021 @86f5f4`、`docs/oncar/20261220-install-card.md:150 @77a2221`；`surge:docs/changes/20261218-overlay-ui.md:39` 已注明旧色不再使用 | **当前代码 + 当前 brief 仍在用，风险中**：差 1–3 级，肉眼几乎不可见，但接缝首列与底色不一致，像素门禁/规格对不上 | 下一代码 PR 把 `cSeam` 改为 `Color.rgb(232, 234, 238)`，并同步 brief:42,65；本轮不改，测试卡按 `#E8EAEE` 记录差异 |
| 旧 y / 旧导航锚点：`arrowX 594`、`navLabel 702`、`cy172`、`r36`、箭头 `y128` | `arrowX 594 / navLabel 702`：仅 **hub `main`** 仍保留在 `fs-info-layer.md` 表格（`next` 已按 A-01 改 `428/544`：`fs-info-layer.md:29,663-665 @86f5f4`）；`cy172/r36` 仅 `fs-info-layer.md:28`、`traffic-light-rgy.md:19` 作废声明；箭头 `y128` 仅 `fs-info-layer.md:622` 历史修订说明（现行 `77`） | **旧布局只在 hub main / 历史说明**；`next`/PR28 已修正。风险：低（若有人继续用 `main` 当基线则高） | 继续禁止用 hub `main` 当基线；评审以 `next`/PR28 的 `428/544`、`y172` 发丝线、`y77` 箭头为准 |
| 旧叠层包 `49,541 B / 4576a3a0…`、`49,602 B / 64399e11…`、`53,698 B / 3351b35f…` | `next@5fe9845` APK = 49,541 B / `4576a3a0`（与旧实车回滚包同）；PR #10 = 49,602 B / `64399e11`；旧集成 `docs/changes/20261220-overlay-integration.md:9-10` = 53,698 B / `3351b35f`；**PR #28 标题仍写 `3351b35f`**；PR28:33,238 将 49,541 / 4576a3a0、vc172、vc367 标为回滚参照 | **历史/回滚参照 + PR 标题过期**，风险中：可能误下 53,698 旧包（transfr 旧链）而非 57,794 新包 | 更新 PR #28 标题/正文为 `remote-ddcf13de`；旧集成文档顶部加「已被 20261220-remote-elements 取代」；测试卡只认 §0 的 `remote-ddcf13de` |
| 旧主屏包 `vc172 / 38,925,197 B / d84906ec…`、对方线 `vc367 / 2.31.78 / 40,433,430 B / 33e92b4e…` | 仅 `docs/oncar/20261220-install-card.md:32-33,238,243 @77a2221` 明示为回滚参照/他线版本 | **历史/回滚参照**，已隔离；风险低 | 保持现状；实车先记录车上版本，不混版本线 |

---

## 4. 只在分支上、还没进 `next` / `main` 的改动

### 4.1 远端屏（surge）

全部未进 `next` / `main`；`next@5fe9845` 不含以下任何一条。

- **PR #10 `9969c2a`（OPEN）**
  - `OverlayRenderer.drawBackground()`：hole/solid 分支、接缝 `1042–1082` 40px、模式色光带 + 舞台柔光（`surge:OverlayRenderer.java:183-223 @9969c2a`）。
  - `OverlayView`：`idle` 且无灯不落墨、SIM 给灯仍出环（`OverlayView.java:463 @9969c2a`）；`OverlayService`：`auto` 日夜映射修正（`OverlayService.java:147-149 @9969c2a`）；HUD/solid/seed/上车脚本与 `docs/changes/20261219-overlay-hud.md`。
  - APK 49,602 B / `64399e11…`。
- **PR #12 `3bf1bff`（OPEN）**
  - `SignalMap` + `SignalMapTest` 45/45；`VehState` 键映射修正（turn / ACC-NCA-ADAS / charging / ambient / odo / energy / nav / door）；`OverlayInput.adasStatus/adasActive` 只读诊断；氛围灯低 α 染色 `ambientBg`；`OverlayService` auto 修正；`docs/changes/20261220-overlay-signals.md`；APK 49,541 B / `1039c02d…`。
  - 注意：#12 head 不在集成分支祖先链上，集成以 `3f03ad1` cherry-pick + 冲突融合；**只合 #10+#12 不会带上 `d45b736`**。
- **`d45b736`（仅在 `integ/overlay-hud-signals-20261220`，无独立 PR）**
  - RGY 真修复：`OverlayView.stepAnimations()` 增加 `targetChanged`，同态内 `lightColor 0→1/2/3` 也会重定向（`OverlayView.java:369-385 @d45b736`），日志 `ui_retarget`。
  - 背景 z0/z1：极光 / 地平线 / 湿地面镜像 / 量程刻度 / 光流 / 光斑 / 模式涟漪 / 速度线（`OverlayRenderer.java:226-397 @d45b736`）。
  - `clear` 复位兼容：gear / weather / energy / hvac 全复位、不残留 R 档/天气/能耗/HVAC（doc `20261220-remote-elements.md:83-90`）。
  - 脚本强校验：`am start -S` 假成功识别、`am display move-stack` 回退、HDB 直装后 `base.apk` sha256/lastUpdateTime 校验、`pm uninstall --user 12` 重装（`overlay-proto/scripts/*`、doc `:92-107`）。
  - `overlay_fps` 周期探针、APK **57,794 B / `ddcf13de…`**。
  - 未实现/缺口：闪电、v15 沉浸式氛围层、转向箭头、ACC/NCA 小标（`docs/changes/20261220-remote-elements.md:78,127`；`20261220-overlay-signals.md:39-46`）。
- **`c5a4b82`（仅在集成分支）**：`docs/changes/20261220-remote-elements.md`。

### 4.2 主屏（surge）

全部未进 `next` / `main`。

- **PR #11 `82c0874`（OPEN）**
  - 调试面板 SIM 覆盖（挡位/车速/模式/充电/灯光/车门+尾箱+前备箱、恢复真信号）；3D 单主光（`rim=null`，rim/hemi/fill/side 撤）；自由镜头（`touch-action:none`、`camLocked/camUnlock`、不回弹、充电不绕车）；日夜皮调试；`docs/changes/20261219-main-debug-3d.md`（提交信息 `feat(main): 调试面板 SIM 覆盖 + 3D 单主光 + 车模自由镜头`）。
- **PR #13 `ee530a9`（OPEN）**
  - `SignalEngine` 第三条导航日志通道 + `parseNavLine`；`VehState` 扩展转向 / ADAS / 氛围灯 / 里程 / HVAC 细项 / 导航（防抖 + 5s stale）；`VehBus` 投影/覆盖；`MainLinkageHud` 可见 HUD（转向 ◀▶◆、导航卡、ACC/NCA 诊断卡、氛围/空调/里程）；`DebugActivity` 信号调试页；`single-apk/tools/signals-wire/run.sh` **51 checks ALL PASS**（`docs/changes/20261220-main-integration.md:42-43`）；`docs/changes/20261220-signals-wire.md`。
- **`integ/main-debug-3d-signals-20261220@3b37437`（集成）**
  - `5fe9845` → merge #11 `f21a708` → cherry-pick #13 `459f4b2` → 文档 `3b37437`。
  - 冲突处理：`VehBus.kt`（sim 字段并集、override 方法并集、`memberGood` 5 参口径）与 `VehState.java`（`canonicalOverrideKey` 白名单并集），见 `docs/changes/20261220-main-integration.md:15-35`。
  - 测试包 `avatr06-main-integration-vc173.apk`（vc173 / 2.31.73，39,089,281 B / `a09db961…`）**仅在 GitHub Release，不在仓库**；PR28:4 明确本轮不测。

### 4.3 文档 / hub（全部 OPEN，未进 `next` / `main`）

- **PR #26 `ade1a78`**：`content/entries/hmi/hmi-car3d-knowledge.md`、`hmi-car3d-elements.md`（77 项 → 留 31 / 隐 16 / 删 30）、`docs/changes/20261219-3d-mining.md`、生成物 `data/entries.json` / `dist/entries.json` / `llms.txt`。
- **PR #27 `8dc1471`**：`hmi-handoff-20261219.md`、`hmi-render-philosophy-20261219.md`、`docs/changes/20261219-handoff-ingest.md`、`scripts/build.mjs` 中文附件路径修复（`quotePath=false` + 固定 `en` 排序）、附件与生成物。
- **PR #28 `77a2221`**：`docs/oncar/20261220-install-card.md`（新测试卡；主屏 2560×1440、远端 `remote-ddcf13de`、本轮只测远端叠层）。PR 标题仍写旧叠层 `3351b35f`。
- **PR #14 `60cf964`**：老的渲染批次协议/交接文档分支；落后 `next` 多提交，非本轮基线，合前需重定基与裁决。
- **surge 文档**：`20261219-overlay-hud.md`（#10）、`20261220-overlay-signals.md`（#12）、`20261220-overlay-integration.md`（`65c7bca`，旧包 53,698）、`20261220-remote-elements.md`（`c5a4b82`）、`20261219-main-debug-3d.md`（#11）、`20261220-signals-wire.md`（#13）、`20261220-main-integration.md`（`3b37437`）。

---

## 5. 不做 / 仅信号清单（不纳入 §2 总表，不计缺口）

总表（§2）只统计「做」的可见布局/元素；以下为**原车自带、只做信号接入验证**的项，一律标 **「不做 UI」**，不作为远端屏元素缺口。

| 项 | 归属 / 原车能力 | 口径 | 理由 | 当前代码/规格检查（是否误当远端屏 UI / 是否预留布局） |
| --- | --- | --- | --- | --- |
| ACC | 原车自带巡航（`VSS.Vehicle.ADAS.InfoAssist.ACCFunctionStatus`，3=激活） | **不做 UI**；仅信号接入验证 | 原车 SR/仪表已有状态显示；叠层重画会重复占位、与 SR/车控抢位 | **远端屏**：无可见元素、无坐标常量；`SignalMap.java:18-21,61-72 @d45b736` 只解析，`VehState.java:349-376` 只写 `OverlayInput.java:31-36`，`OverlayRenderer` / `OverlayView` 无引用（grep 0）。**规格**：`hub:docs/overlay-implementation-brief.md:92-93 @86f5f4`「不新增独立卡片」；`fs-info-layer.md:92,950 @86f5f4` 明确车控层项「不实现、不预排坐标」；PR28:175-179 标本轮不测且「叠层无可见 ACC/NCA 小标（提案未实施）」。**唯一疑似**：`surge:docs/changes/20261220-overlay-signals.md:39-46 @c5a4b82` §3 有「ACC/NCA 小标 x1042 右对齐、基线 y104、20px」**提案，未实施、未进代码、无坐标常量**，不算当前布局/预留（建议后续标「不做 UI/不实施」）。**主屏**：`MainLinkageHud.kt:203-214 @3b37437` 有「巡航态 · ACC/NCA」**诊断卡**（显示激活态与原始值），仅 PR #13/integ 分支，不是远端屏元素，也不是正式设计 UI；建议按调试/验证口径管理 |
| NCA | 原车自带智驾（`NICAFunctionStatus`，6=激活前态、10=激活） | **不做 UI**；仅信号接入验证 | 同 ACC；且 NCA 退出/接管属车控层安全覆盖 | 同 ACC：`SignalMap.java:18-21,66-72`、`VehState.java:349-376`、`OverlayInput.java:31-36`；远端屏无绘制/无布局；hub `brief:92` 只作「智驾态标识/导引增强、不新增独立卡片」，`fs-info-layer.md:950` 不预排坐标；主屏 `MainLinkageHud.kt:203-214` 为诊断卡；验证见 `docs/changes/20261220-main-integration.md:43`（含 ACC/NCA/DMS） |
| DMS | 原车驾驶员监测告警（DMS 非 0 仅保留原值，不猜） | **不做 UI**；仅信号接入验证 | 驾驶员监测属原车安全告警链，结论归原车/车控层，叠层不复制告警 | 远端屏代码**未接 DMS**（overlay 源码 grep 无），无元素/无布局；主屏仅 `DebugActivity.kt:251-253 @3b37437` SIM 档位（NCA/ACC/DMS/关）与 `MainLinkageHud.kt:211` 原始值行；PR28:176-178 只验原始值；无独立 UI/坐标 |
| 接管请求（智驾退出 / 请接管） | 车控层 | **不做 UI**；本层不实现 | 安全关键覆盖由车控层绘制，本层不与其争位 | `hub:content/entries/remote-screen/fs-info-layer.md:92,950 @86f5f4`：「车控层；本层不实现、不预排坐标；收到接管信号 140ms 退净」；代码无对应元素 |
| 跟车时距 | 原车 ACC 时距（未采到） | **不做 UI**；仅原值显示 `MISSING` | 数据源未采到，不编造、不占位 | `docs/oncar/20261220-install-card.md:178 @77a2221`「跟车时距恒 MISSING 明示」；仅主屏诊断卡 note 行，无远端元素 |
| TSR 限速 | 用户 2026-12-18 明确跳过 | **不接 / 不做** | 用户裁决跳过，不计缺口 | `surge:docs/changes/20261220-overlay-signals.md:27 @c5a4b82`「不接（不做）」；hub `overlay-implementation-brief.md:256 @86f5f4` 列未接；代码无元素/无布局 |

**检查结论**：当前最新基线（surge 叠层集成 + hub PR28）**没有**把 ACC/NCA/DMS 当作远端屏 UI 元素，也**没有**为它们预留坐标/布局。仅两处需注意、但均不构成现行远端屏布局：① `20261220-overlay-signals.md:46` 的 ACC/NCA 小标提案（未实施）；② 主屏集成分支的诊断卡（主屏验证用途，不在 `next`/`main`）。

---

## 6. 建议合并顺序（只写建议，不执行）

前提：全部只进 `next`，不碰 `main`；合并权归创始人；合并前记 head/base；冲突 >3 文件即停。

1. **hub 文档批**：`#26` → `#27` → 重建生成物；`#28` 待远端叠层合并后再落（避免测试卡指向 `next` 尚不存在的包）。
   - `#26`、`#27` 都改 `data/entries.json` / `llms.txt`，预期生成物冲突：先合 `#26`，将 `#27` rebase 到新 `next` 后跑 `node scripts/build.mjs` 统一重建；`#27` 含 build 脚本跨 locale 修复，合后必须重建一次。
   - `#28` 只加 `docs/oncar/20261220-install-card.md`，无冲突；合前顺手改 PR 标题 `3351b35f` → `remote-ddcf13de`。
   - `#14` 单独挂起：老分支落后多提交，先重定基/裁决，不与本批混。
2. **surge 远端屏批（优先于主屏）**：建议直接以 `integ/overlay-hud-signals-20261220@c5a4b82`（代码 `d45b736`）开新 PR 进 `next`，合后关闭/标注取代 `#10`、`#12`。
   - 原因：`#10` 与 `#12` 各自都不含 `d45b736`（RGY `targetChanged`、完整背景 z0/z1、clear、脚本、57,794 B APK）；且 `#10` 与 `#12` 在 `OverlayRenderer` / `OverlayView` / `OverlayService` / `OverlayInput` / `dist` 多处重叠（冲突 >3 文件），集成分支已完成融合（`66df2ae` → `3f03ad1` → `d45b736`）。
   - 若必须按 PR 合：`#10` → `#12`重建（接受 `3f03ad1` 融合口径）→ 再为 `d45b736` 开补丁 PR；否则会丢掉 RGY 修复与新背景。
3. **hub `#28` 落 `next`**（此时 `next` 的代码/规格/测试卡对齐：`remote-ddcf13de` + 1042/781 口径）。
4. **surge 主屏批（等远端屏实车通过后再排）**：建议直接以 `integ/main-debug-3d-signals-20261220@3b37437`（或先 `#11` → 再 `#13` rebase 接受 `459f4b2` 融合）开 PR 进 `next`。
   - 原因：`#11` 与 `#13` 在 `VehBus.kt` / `VehState.java` 有 2 处文本冲突 + 1 处 `memberGood` 语义冲突，集成分支已按 `docs/changes/20261220-main-integration.md:15-35` 解决；直接合两个 PR 需人工复现同一解法。
   - 主屏 vc173 本轮不实车（PR28:4）；合并后仍须另行安排实车与主副屏联动验证。
5. **收尾文档小修（另开 docs PR，不阻塞合并）**：清理 §3 残留（`fs-info-layer.md:1053,1080` 的 `1110`、`brief:89`、`brief:42,65` 旧接缝色、旧测试卡 `1920×1080` 标废止）；叠层代码 `cSeam` 颜色另开代码 PR。

---

## 7. 给创始人审的结论

- **最新是哪一版**：
  - 远端屏最新 = surge `integ/overlay-hud-signals-20261220`（代码 `d45b736`，文档 `c5a4b82`）→ 包 `remote-ddcf13de`（57,794 B / `ddcf13de…`）。**尚未进 `next`、尚未实车。**
  - 主屏最新 = surge `integ/main-debug-3d-signals-20261220`（`3b37437`，#11+#13）→ vc173 / 2.31.73（39,089,281 B / `a09db961…`，仅 Release、不在仓库）。**本轮不测。**
  - 规格/测试卡最新 = hub `next@86f5f4` + PR #28（`77a2221`）。`main` 两条都是旧线，不能当基线。
- **已确认的值**：`4032×284`、洞 `[0,0,1042,284]`、环心 `(781,72)` / 右缘 `802`、模式标 `1042` / `y172·y71`、发丝线 `y172`、背景 z0/z1 分区、RGY 三色与黄灯无数字、auto 日夜正向映射（`YES→night / NO→day`）、接缝 40px、R 档叠层 `r` 态。以上在集成代码 + 最新 APK 成立；其中 `next` 分支本身尚未包含（`next` 无接缝/背景 z0z1、auto 反向、RGY idle 不出环）。
- **哪些旧值还在**：
  1. **规格正文仍残留**：模式标 `cx1110`（`fs-info-layer.md:1053,1080`、`overlay-implementation-brief.md:89`，风险最高）；模式标旧布局 `504/404–604`（影片段落，未标作用域）。
  2. **当前代码仍残留**：日间接缝起点旧色 `rgb(232,235,237)`（`OverlayRenderer.java:86`，规格 `#E8EAEE`）；`fov=28` 兜底（`car_full.html:293`）与死代码 `HeroStage`（`HmiCamera.kt:189-224`，当前活跃值 `r13.5/11.3、phi77.5、fov21`）。
  3. **当前测试卡仍残留**：`docs/oncar/20261219-install-card.md:3` 主屏 `1920×1080`（旧卡仍在 `next`，与 PR #28 新卡 `2560×1440` 并存）。
  4. **仅历史引用（不生效）**：旧红绿灯 `1012/1153/1104`、`cy172/r36`、hub `main` 的 `arrowX594/navLabel702`；旧包 `49,541/4576a3a0`、`49,602/64399e11`、`53,698/3351b35f` 只作回滚/历史（PR #28 标题仍写 `3351b35f`，建议改）。
- **哪些改动只在分支上**：远端屏 `#10`（HUD/背景门控/auto/seed/脚本）→ `#12`（信号映射/氛围/ACC-NCA 只读）→ `d45b736`（RGY targetChanged、z0/z1 背景、clear、脚本强校验、57,794 B 包）全在集成分支未进 `next`；主屏 `#11`（调试面板/单主光/自由镜头）+ `#13`（转向/导航/ADAS/氛围/里程/HVAC 信号接线与 HUD）全在主屏集成分支未进 `next`；hub `#26/#27/#28` 文档 PR 全部 OPEN；`#14` 老分支另挂。
- **不做 UI 的项**：ACC / NCA / DMS / 接管请求 / 跟车时距 / TSR 均不做远端屏 UI，仅信号接入验证；当前叠层代码无元素、无坐标预留，规格亦无布局预留（唯一 ACC/NCA 小标提案 `20261220-overlay-signals.md:46` 明确未实施）；主屏「巡航态 · ACC/NCA」卡是分支内验证诊断卡，不是远端屏元素，不计缺口。
- **建议**：先按 §6 合远端屏集成批 → hub #28 → （远端实车通过后）主屏集成批；`#26/#27` 先合并重建生成物；另开 docs/代码小修清 `1110`、旧接缝色、旧测试卡与 PR 标题。
