# 批次单 · 20261219 · 驾驶模式标移到接缝（fix/mode-label-seam）

- 批次单日：2026-12-19
- 输入 spec commit：`75261f4045f6b8f274f59ce1c5783a036647fca8`（`next`）
- 分支：`fix/mode-label-seam`（PR 目标 `next`；门禁全过后合并）
- 冻结值核对：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗 x≤300、y60–200 均未动；未改 `content/entries/**`、`data/**`、`llms.txt`、9 形态/时间轴与门禁阈值；未改红绿灯环心 781。
- 依据：创始人实车图 `IMG_1803` —— 驾驶模式标在接缝（右对齐 x≈1042，参考 bbox 约 `[900,141,1048,214]`），红绿灯在其左侧 SR 层 `781/802`。

## 改动什么·为什么

1. **模式标锚点移到接缝（右对齐 1042）**：
   - `render/surge/info/config.js`：新增唯一来源 `MODE_TAG = { seamX: 1042, yBig: 172, yMicro: 71, enDy: 32 }`。
   - `render/surge/info/sprites.js`：新增 `inkBoxRight(key,rightX,baseY)`（与 `drawRight` 同一右对齐口径并导出）。
   - `render/surge/info/main.js`：`modeAnchor(form)` 改为 `{x: seamX, y: micro?71:172}`（语义为右对齐接缝）；预览大标 zh/en 逐行 `drawRight`、微标单行 `drawRight`；遮挡盒同步用 `inkBoxRight`；导出 `modeGlyphMix` 供影片过渡复用。T2/T3/R 维持微标 20px 置顶 y=71（接缝中段 y111–151 被导航距离占据，避免叠墨）；T0/T1-nav/T1-cruise 用 36/16 大标 y=172。
   - 环心 `RING_CX=781`（config `RING.cxT1`）独立不变，模式标宽度/位置不参与环位。
2. **影片路径同步**：
   - `render/surge/main.js`：`filmModeAnchor(form)` 统一给出接缝锚点（T2/T1-nav 因影片 navCard 距离占 `[846,111,1017,151]` 用 20 微标 y=71；其余 36/16 大标 y=172）；`ops()` 的 `pos` 允许分支覆盖（此前 T3 迁移 pos 被覆盖失效）；T1→T2 用既有 180ms 位移 + 240ms 字形交叉淡变；T2→T1-nav 同为微标接缝无位移；T1-nav→T1-cruise 用 120ms 起 180ms 位移 + 240ms 字形淡变（与预览 T2>T1 同窗）；T3/回 T1-cruise 同为大标接缝无位移。影片模式标四档三角按 EN 墨框中心跟随并夹在接缝内；`makeInfoEnv` / `makeInfoGaps` / `drawPools` / `lockHairlineRow` 的旧 504/404 坑位改为接缝几何。
   - `render/surge/core.js`：`MODE_X` 504 → 978（接缝大标中心，模式涟漪/扩散前沿随模式标移到接缝）；`render/surge/field.js` 注释同步。
3. **门禁采样区更新（阈值不变）**：`scripts/check-visual-gates.mjs` B5 `modeTag` 采样区 `[430,570,120,210]` → `[900,1052,118,212]`（模式标接缝新位置），色相/饱和度阈值未改；红绿灯对比区仍为 `[759,95,803,121]`。

## 特别约束（形态差异）

| 形态 | 模式标版式 | 锚点/bbox（夜，diff>2） | 原因 |
| --- | --- | --- | --- |
| T1-cruise / T1-nav / T0（预览） | 36/16 大标，逐行右对齐 | 右缘 1042-1043；舒适 `[914,142,1043,203]` | 参考实车图；接缝区无其它元素 |
| T2 / T3 / R（预览） | 20 微标，单行右对齐 | `[1002,54,1041,73]` | 接缝中段 `[846,111,1017,152]` 有导航距离，微标置顶避让（竖向间距 37px，重叠 0） |
| T0 / T1-cruise / T3（影片） | 36/16 大标 + 四档三角 | 色墨含三角 `[914,127,1040,203]`（舒适） | 与影片既有大标风格一致；T3 无 navCard 不冲突 |
| T2 / T1-nav（影片） | 20 微标，单行右对齐 | `[1003,55,1040,73]` | 影片 `cardX=404` 使 `266/300m` 占 `[846,111,1017,151]`，大标会叠墨；微标置顶避让 |

## 产出（路径 / 大小 / sha256）

| 产物 | 大小 bytes | sha256 |
| --- | --- | --- |
| `render/surge/main.js` | 29,364 | `9830effe9d65de911375fcb2fdee243a59eaf95aa7c402142b1eabd974c60d12` |
| `render/surge/core.js` | 19,130 | `911694a9bab88b7e787956029a0352dd9711aa6cab7fecf50648713e141c87f3` |
| `render/surge/field.js` | 35,742 | `f0e0ddfe718433b5f27892c4aa7a4252a873f53d240df2169d998a7f2ddee0cf` |
| `render/surge/info/main.js` | 99,560 | `b682670b2b80a3a8aedcfbc7e655d6101c657d08a26cf3d4bba0548e396c9374` |
| `render/surge/info/sprites.js` | 14,195 | `a9b6c944f8ec9d150a427142de3fa92c0aabe270b8bcbd4a916199d107911cde` |
| `render/surge/info/config.js` | 12,848 | `d7d0fffc9ed4c6f6c5b482fe638ae0cc83d8a7cf2168ebbb1d0bb3e26ce25245` |
| `scripts/check-visual-gates.mjs` | 46,001 | `f7f0cfc2c3514479614f5c27f51e12ce658c2c032679b01a5ea4166d19c9e953` |
| `deliverables/mode-tag-seam/four-mode-compare-preview.png` | 444,538 | `f61d6e101c60c8c5abc1f7a068a05a1971f831251db6ac6a5831b4371e93ee00` |
| `deliverables/mode-tag-seam/forms-spotcheck-preview.png` | 962,329 | `b9c53b0515824d63783a197565787652649f2ba7d554b82487aa71494e969869` |
| `deliverables/mode-tag-seam/film-spotcheck.png` | 746,332 | `4f1db5844e76d32f66c24974f59d42d5c8f5d20ecab4fc825abb083eda357ebe` |
| `deliverables/mode-tag-seam/reference-vs-result.png` | 127,064 | `159d34ac8aabdf86f3db44eafea467c44695e9a409f9d9a2271862e4916bdad8` |
| `deliverables/mode-tag-seam/t1-cruise-night.png` | 913,750 | `06db39fa9e2e4549ea15b4575d6343822c67647a10e8ac53adfe496fffa9adb7` |
| `deliverables/mode-tag-seam/t1-cruise-day.png` | 788,738 | `abcc3d31b0cc2c218c62f4c1e3eaf0a8460009852e04026eed72c297588320bf` |
| `deliverables/mode-tag-seam/measurements.json` | 12,193 | `d344e1935b64e5e16e879f64c975de5487174a03df43d9be85e72eba002c3e60` |
| `deliverables/mode-tag-seam/full-preview/`（8 张 4032×284） | 8 个 | 逐文件落盘 |

## 验收结果

- **预览 T1-cruise 四模式（`surge-info.html?form=T1-cruise&skin=night|day&mode=…&t=13`，vs 无信息层 diff>2）**：
  - 夜环 bbox 四模式均 **`[759,50,802,117]`**；日环 bbox 四模式均 **`[756,49,802,121]`**（核心墨 `[759,50,802,116]`）；环心 x=**781** 不随模式标移动；
  - 夜模式标 bbox：舒适 `[914,142,1043,203]`、运动 `[955,143,1043,203]`、节能 `[967,142,1043,203]`、智能 `[951,142,1043,203]`；日：舒适 `[914,142,1041,203]`、运动 `[955,143,1041,203]`、节能 `[969,142,1039,203]`、智能 `[951,142,1041,203]`；
  - 最小间距：模式标左缘 914 − 环右缘 802 = **112px**，重叠 **0px**；右缘 ~1042（夜 AA 1043）。
- **各形态抽查（预览夜/日 + 影片夜）**：T0/T1-nav/T1-cruise 大标 `[914,142,1043,203]` 接缝右对齐；T2/T3/R 微标 `[1002,54,1041,73]` 接缝置顶（避开导航距离 `[846,111,1017,152]`，竖向间距 37px，重叠 0）；影片 T2/T1-nav 微标 `[1003,55,1040,73]`（避开 266/300m `[846,111,1017,151]`）；影片 T0/T1-cruise/T3 大标含三角 `[914,127,1040,203]`；影片环绿像素 bbox 四模式一致 `[761,51,802,116]`（抗锯齿内缘；几何同 781/802）。
- **过渡**：影片 T1→T2 180ms 位移 (172→71) + 240ms 字形淡变；T1-nav→T1-cruise 120–300ms 位移 + 240ms 字形淡变；其余形态切换锚点相同（1042,172 或 1042,71），无跳位/硬切。
- `node scripts/check-redlines.mjs`：**11 PASS / 0 FAIL**。
- `node scripts/check-visual-gates.mjs`：**5 PASS / 0 FAIL**（含 B5 新采样区）。
- `node scripts/build.mjs`：**仅时间戳变化**（`data/{entries,files,index,manifest}.json` + `llms.txt` 共 5 文件各 1 行，已还原）。

## 未验 / 待补

- 未实机验证；未涉及 APK / surge 仓库 / 3D / 联动开关；实车红绿灯信号仍「未接」。
- 影片 `?skin=day` 信息层皮肤为既有行为，本批次未改；模式标接缝版式在日间影片未单独出图（预览四模式已含日间）。
- 模式标参考实车字形略宽（参考 bbox `[900,141,1048,214]`，本分支 `[914,142,1043,203]`），本次仅按指令移动锚点/重排右对齐，未改字号/字距。
