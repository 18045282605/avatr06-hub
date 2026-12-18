# 20261218 · D-32 A++ v3 代码层三项（歌词局部暗衬 / 导航路线渐变+流光 / 能耗真数据）

- 仓库：`avatr06-hub`
- 分支：`feat/aplus-code-layer`（**远端已推** `46e3ff8`，2026-12-18 15:45；原文「本地分支，未 push」已过时，对账修正）
- 基准：`origin/trae/agent-f8042ecfe6fe3127` @ `0718144`（含 `deliverables/d32-v16-ab/` A++ v3 定稿排布与 `A-plusplus-final.json`）
- 交付目录：`deliverables/d32-v16-ab/`（渲染源 + `code-layer/` 改前改后样张与 metrics）

## 1. 改了哪些文件

| 文件 | 动作 | 说明 |
| --- | --- | --- |
| `deliverables/d32-v16-ab/render-v3.html` | 修改 | 三项代码层实现：歌词局部暗衬、导航路线渐变+流光+箭头内发光、能耗 `EnergySignalV1` 接口与「未接」占位；加静态帧缓存与逐帧流光；加 `?stress=band` / `?lyric=none` / `?scrim=off` / `?anim=1` / `?flow=` 验证钩子（默认输出不变） |
| `deliverables/d32-v16-ab/code-layer/*` | 新增 | 改前/改后全幅 4032×284 样张 8 张（夜/日/歌词最坏/亮带压字）+ 6 张 before-after 局部对照 + `metrics.json` |
| `deliverables/d32-v16-ab/index.html` | 修改 | 末尾新增 §6.4「代码层三项已补」小节，链到样张、实测与本文档；其余既有内容未动 |
| `docs/changes/20261218-info-layer.md` | 新增 | 本文件 |

**未改**：`deliverables/d32-v16-ab/handoff/*`（含 `A-plusplus-final.json`、定稿参数表、参考图、底图、zip）、`content/`、`data/*`、`llms.txt`、`render/surge/info/*`（旧 v14/v16 信息层渲染器不在本次范围）。未跑 `scripts/build.mjs`、未跑发布；分支已推远端（`46e3ff8`）。

## 2. 三项实现与实测

### 2.1 歌词局部暗衬

- 位置：`render-v3.html` 的 `SCRIM` / `computeLyricScrim()` / `drawLyricScrim()`；只在 `coex` 布局、歌词绘制之前生效。
- 门控：先用与 `drawLyrics` 完全相同的字体/字号/字距/基线生成字形蒙版，取字形行框外扩 `haloPx = 10px` 的邻域，按 WCAG 2.1 相对亮度计算正文色（夜 `#fff` / 日 `#0A111E`）对背景的最小对比度；**仅当 `< 4.5:1` 时启用**。
- 蒙版：目标对比度 `4.8:1`（留 0.3 余量），`maxAlpha 0.78`，按最坏像素二分求最小 alpha 并全量复核；横向平台外 40px 线性羽化、纵向顶部 15px / 底部 24px 线性羽化，峰值 alpha≈0.52–0.54，**无圆角矩形/卡片边**。
- 发丝线保护：`y ∈ [171,174)` 在门控与蒙版里强制清零，歌词区发丝线逐像素未变（diff 0）。
- 独立 PNG 复测（`?lyric=none&scrim=off` vs `?lyric=none`，取正文/邻域背景最亮像素算白字对比）：

| 场景 | 正文（字形核心）前 → 后 | 邻域（字形框+10px，去发丝线行）前 → 后 | 门控 alpha |
| --- | --- | --- | --- |
| 夜歌词最坏共存（12 字，现有底图亮带） | 8.08 → 14.60 : 1（JS 口径 14.51） | 1.21 → 4.85 : 1（JS 口径 4.80） | 0.523，启用 |
| 夜亮带压字压测（`?stress=band`，最亮带压在正文行） | 1.15 → 4.85 : 1（JS 口径 4.80） | 1.15 → 4.85 : 1 | 0.535，启用 |
| 深色底单测（无亮带） | 20.16 : 1 | 20.16 : 1 | 不启用（`needed=false`） |
| 日间极性合成单测（浅底+暗带压字） | 1.20 → 4.80 : 1 | 1.20 → 4.80 : 1 | 0.47，启用 |

> 结论：12 字最长歌词在亮带最亮处正文 ≥4.5:1（实测最坏 1.15→4.85，最坏共存 8.08→14.60）。日间定稿排布无歌词共存态，日间极性仅用合成暗带单测代码路径。

### 2.2 导航路线渐变 + 流光

- 位置：`NAV_ROUTE` / `drawNavFlow()` / `routeGradient()` / `drawNavBlockStatic()`；仍在 500×114 合并块内，路线几何（起 `(286,100)` → 上 → 圆角 r10 → 东至 `(470,44)`）、箭头 56×56、`266` 64px/`m` 26px、暗衬 0.58、无道路名全部未动。
- 渐变描边：单条路径 + 线性渐变（起点→终点），无分段接缝、无硬边、无断点。
  - 夜：`rgba(255,236,210,.72) → rgba(255,246,230,.96) → rgba(170,224,255,.98) → #7ED7FF`
  - 日：`rgba(10,17,30,.58) → rgba(10,17,30,.86) → rgba(10,17,30,.96)`（深墨线系）
- 流光：6s 周期、64px 拖尾、匀速，单路径 + 沿线线性渐变（每帧固定 2 次描边），只有 `?anim=1` 时起 rAF；静态样张取相位 `u=0.45`。
  - 连续性实测（`__infoLayer.flowDebug()`，361 样本）：头部步进 `1.01 px/帧`（期望 `1.01`）、加速度 `0`、周期端点可见 α=`0`、拐点前后连续性误差 `0.1 px`。
  - 性能实测（本沙箱 headless Chrome 157，`--disable-gpu`）：
    - 同步 240 帧：平均 `0.015 ms/帧`，p95 `0.1 ms`，max `0.5 ms`；
    - `?anim=1` rAF 420 帧：绘制均值 `0.079 ms/帧`（p95 `0.2 ms`，max `4.8 ms`），rAF 间隔 p50 `16.7 ms` / p95 `16.8 ms` / max `16.8 ms`，`60 fps`。
    - 因全帧静态缓存，逐帧只做 1 次 4032×284 `drawImage` + 2 次短路径描边。
- 箭头内发光：夜仅 `rgba(190,216,255,.30)` + `shadowBlur 4`，裁在 56×56 盒内，不扩墨框；日间无柔光。

### 2.3 能耗真数据

- **信号清单核查**（`avatr06-surge/assets/seed.txt` 124 项 + `src/com/avatar06/cardwall/SignalEngine.java` 的 VEHICLE_SIGNAL / VSS / Tuanjie 驾驶模式三条通道 + `_cardwall/数据接口规格_v1.0_页面与卡片定义.md`）：
  - **没有** `kWh/100km`、瞬时电耗、累计电耗或能耗曲线通道；
  - 仅有 `BATTERY_CAPACITY 41.6`、`BATTERY_CHARGING_REAL_TIME_CURRENT_1000MS`、`..._VOLTAGE`、`BATTERY_DISCHARGE_STATUS`、`BATTERY_TOTAL_REMAINING_RANGE 388`、`BATTERY_FUEL_REMAINING_RANGE 323`、`CUSTOM_Drivetrain_..._DisCharge_OutputCurrent/Voltage` 等，均不是百公里能耗真值，不能直接当作 `kWh/100km` 使用。
  - 结论：**落明确数据接口 + 渲染「未接」占位，不编造数值**。
- 接口（`render-v3.html` 顶部 `INFO_DATA` / `readEnergySignal()` / `setInfoData()`）：
  ```js
  window.INFO_DATA = { energy: {
    schema: 'EnergySignalV1',
    status: 'connected',
    value: 12.8,               // number，有限，0..100，单位 kWh/100km
    unit: 'kWh/100km',
    curve: [12.1, 12.4, 12.9]  // 可选，number[]，≥2 点才画曲线，最多保留末 64 点
  } };
  window.setInfoData({ energy: {...} }); // 写入后重建静态帧并重绘
  ```
- 校验与回退实测：`bad-schema` / `bad-status` / `NaN` / `Infinity` / 负数 / 字符串数字 / `null` 全部返回 `{connected:false}` 并回退「未接」；合法数字 `12.8` 返回 `{connected:true, value:12.8, ...}` 且可渲染数值+曲线（仅测试注入，默认样张不含任何数值）。
- 默认渲染（夜/日）：`能耗` 20px + `未接` 34px + `kWh/100km` 16px；曲线区为中性虚线基线（明确不代表数据，非折线）+ `能耗曲线 · 未接` 15px；**原参考贴片的 `14.2` 与占位折线已从夜/日渲染中移除**（`buildNightLayered` 清掉旧能耗贴片内容；`drawDay` 不再贴旧能耗 patch）。模块外框/位置（布局盒 x、y92–234）、字号档、行位保持定稿口径；发丝线行按旧贴片同 dx/同像素贴回。

## 3. 验证了什么

- **改前基线**：修改前 `render-v3.html` 输出与仓库既有 `night-nav-Aplusplus-4032x284.png` / `day-nav-Aplusplus-4032x284.png` / `night-nav-coex-worst-4032x284.png` 逐像素一致（0 diff）。
- **改后 diff（改前 vs 改后，全幅 RGB）**：

| 样张 | 差异像素 | bbox | SR 洞 `x<1042` | 带外 `y<48 / y≥236` | 发丝线 y=172 |
| --- | ---: | --- | ---: | ---: | --- |
| 夜导航 | 9,822 | `[1260,87,2216,234]` | 0 | 0 / 0 | 仅 nav 块内 4px（路线）；块外 0 |
| 日导航 | 9,351 | `[1260,87,2214,234]` | 0 | 0 / 0 | 仅 nav 块内 4px（路线）；块外 0 |
| 夜歌词最坏共存 | 222,079 | `[1097,48,3406,235]` | 0 | 0 / 0 | 仅 nav 块内 4px；歌词区 rows 171–173 = 0 |
| 亮带压字（仅暗衬开关） | 229,012 | `[1931,48,3406,235]` | 0 | 0 / 0 | 0（rows 171–173 全 0） |

  - 差异仅落在能耗区、导航块、歌词暗衬区（+ index/样张文件本身）；冻结点坐标/字号/间距/四态计算函数未改。
  - 能耗区发丝线因旧贴片已移除，按旧贴片同 dx 贴回原像素行；day/coex 的 y=172 行在能耗区与 nav 块外均为 0 diff。
- **对比度**：见 §2.1（页面 `__infoLayer.metrics()` + 独立 Python 从 PNG 复算一致，正文均 ≥4.5:1）。
- **流光**：`flowDebug` 连续性与 `bench` / `?anim=1` rAF 实测见 §2.2。
- **能耗接口**：schema/status/类型/有限性/越界校验与合法注入渲染验证通过（见 §2.3）。
- **门禁**：`node scripts/check-redlines.mjs` → `5 PASS / 0 FAIL`；`data/` 与 `llms.txt` 未改。
- **样张**：`deliverables/d32-v16-ab/code-layer/` 下 8 张全幅 before/after + 6 张局部对照 + `metrics.json`（全部 4032×284 sRGB RGB PNG）。

## 4. 没验什么

- **实车 / 真机 60fps 长稳**：性能数字来自本沙箱 headless Chrome（`--disable-gpu`），未在车机 overlay / WebView / 真机上测；未测多图层同跑与长稳。
- **本地模型最终背景**：共享盘底图仍为占位底板；暗衬门控是在现有底图亮带 + `?stress=band` 合成亮带上实测，尚未在本地模型最终渲染背景（可能更亮/更宽亮带）上复测。
- **日间歌词共存**：`A-plusplus-final.json` 只定义 `nav_day` 与 `coex_worst`，没有日间共存排版；日间暗衬极性仅做合成暗带单测，未出日间歌词样张。
- **真实能耗通道**：`EnergySignalV1` 只验证了接口与回退；没有真实 `kWh/100km` 信号可接，未在实车验证数据到达频率/单位/异常值。
- **观感验收**：路线渐变配色、流光速度/亮度、箭头内发光强度未给用户圈选；灯光环/导航块/能耗的整体观感未做真机背光检查。
- **App/叠层业务源码**：本次只改 A++ 定稿渲染源 `deliverables/d32-v16-ab/render-v3.html`（及交付页/样张/文档），未改 `render/surge/info/*` 与 Android 叠层工程；从原型页迁入正式叠层渲染器未做。
- 未跑发布 / 部署 / push；未验证 GitHub CI（分支未推远端）。

## 5. 破坏性变更与已知残留

- **契约层无破坏性变更**：4032×284、60fps、内容带 `y∈[48,236)`、发丝线 `y=172.5` 1px、SR 洞 `[0,0,1042,284]` / `900→940` 40px 羽化、四态布局坐标/字号/间距/颜色均未改；`A-plusplus-final.json` 未改。
- **可见变化（按任务要求）**：
  1. 能耗模块不再显示 `14.2` 与占位折线，改为 `未接` + 中性虚线基线 + `能耗曲线 · 未接`（禁止编造数值）。
  2. 合并导航块路线由单色改为渐变描边，叠加慢流光；夜箭头加克制内发光（裁在 56×56 内，不扩墨框）；日箭头不变。
  3. 夜歌词最坏共存/亮带压字时启用局部暗衬（alpha≈0.52–0.54，软羽化、无卡片边，发丝线行不压）。
- **新增公开接口/钩子**：`window.INFO_DATA.energy`、`window.setInfoData()`、`window.__infoLayer`（metrics / renderAt / flowDebug / bench）；查询参数 `?stress=band`、`?lyric=none`、`?scrim=off`、`?anim=1`、`?flow=<秒>` 仅用于验证，默认 `?mode=night|day|coex` 行为与之前一致（除上述三项变化）。
- **已知残留**：
  1. `index.html` §6.2 逐元素表仍保留定稿时的「14.2 / 占位曲线」描述（历史基线），§6.4 已注明代码层替换；未回改旧表。
  2. 能耗模块区发丝线按旧贴片同像素贴回；其余区域发丝线未动。
  3. 夜景歌词暗衬在现有底图上由「邻域（字形框+10px）最小对比 1.21:1」触发；若后续最终背景把亮带移出邻域，门控会自动不启用（深色底单测已验）。
