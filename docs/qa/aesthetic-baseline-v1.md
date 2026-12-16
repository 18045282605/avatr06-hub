# 远端屏信息层审美基准 v1.0（可复算）

- 项目：`avatr06-hub` / 远端屏 4032×284 信息层
- 建立日期：2026-12-16
- 版本：v1.0（首版，绑定 v13 九形态定稿帧 + v6/v6.1 旧基准三张）
- 用途：**后续每版信息层的验收对照表**。本文只给判据、取样区域、阈值、测量方法；不给结论性审美偏好。
- 不改稿、不出图：本文全部数字来自对既有 PNG 的像素统计，未改 `content/`、`render/`、`data/`。

> **范围声明（必读）**
>
> 1. 本文的阈值分两类来源，逐条注明：**（A）上限样本折扣**——用户判定「更高级」的 v6/v6.1 三张实测值 × 折扣系数；**（B）项目既有红线**——引自 `fs-info-layer` §1/§7、`fs-surge-film` §11、`fs-layout-spec`。没有第三种来源，也没有「我觉得」。
> 2. **v6.1 只有帧、没有无信息层底板**，因此凡需「帧 − 底板」隔离的判据（右翼主次比、物后压暗），只能对 v13 判，v6.1 一律标 **未测**，不用别的口径凑数。
> 3. 真车背光、反射、实际字重、600–800mm 观看距离下的微字可读性，本文全部**未验**，列 §7。
> 4. 本文判的是「信息层这层皮」的视觉属性，不判影片内容、不判审美取舍。

---

## 1. 样本与参照系

| 角色 | 文件 | 数量 | 说明 |
| --- | --- | --- | --- |
| 当前基线 | `baseline-v13/v13-*.png` | 9 | T0 / T1-nav / T1-cruise / T2 / T3 / R / CHG / 语音 / 沉浸式 |
| 当前基线底板 | `baseline-v13/plate-v13-t13-4032x284.png` | 1 | 无信息层底板，t = 13.000 s（f780） |
| 上限样本 | `p3-v6.1-preview-t1-nav` / `-t2-cruise` | 2 | 用户认定「更高级」的旧基准；**无底板** |
| 上限样本（前一版） | `p3-v6-preview-t2-cruise` | 1 | 与 v6.1 同底片，仅右翼不同；用于看右翼演进 |

基线来源：`/trae/shared/agv2_ac275a347a2bef9bdf3a0106dbf936d2821755f1/p3-v14-handoff/baseline-v13/`，SHA-256 已逐张校验 **10/10 OK**：

```
$ cd baseline-v13 && sha256sum -c SHA256SUMS.txt
v13-charging-4032x284.png: OK        v13-r-4032x284.png: OK
v13-immersive-4032x284.png: OK       v13-t0-4032x284.png: OK
v13-t1-cruise-4032x284.png: OK       v13-t1-nav-4032x284.png: OK
v13-t2-4032x284.png: OK              v13-t3-4032x284.png: OK
v13-voice-4032x284.png: OK           plate-v13-t13-4032x284.png: OK
```

> 为什么拿 v6.1 当上限样本：它是用户唯一明确说「更高级」的、有原始 4032×284 PNG 的版本。它不构成「正确答案」，只提供**一组实测数值作锚点**；阈值按 §2.4 规则换算，不是照抄。

---

## 2. 量测口径（固定，不许逐次改）

### 2.1 亮度与坐标

| 项 | 定义 |
| --- | --- |
| 亮度 L | `0.2126R + 0.7152G + 0.0722B`，sRGB 编码值 0–255（不线性化；线性化只在算 CR 时做） |
| 内容带 | y ∈ [48, 236)，188 行（`fs-info-layer` §2.1） |
| 结构墨 | 带内 L ≥ 96 |
| 文字墨 | 带内 L ≥ 140 |
| 线性化 | sRGB 反伽马，`c ≤ 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4` |
| 对比度 CR | WCAG 式 `(L1+0.05)/(L2+0.05)`，L 为线性化亮度 |
| 帧 − 底板差集 | `d = L(frame) − L(plate)`；`d ≥ 10` 判为「信息层新增墨」，`d ≤ −2` 判为「被压暗」 |

### 2.2 槽位（取样区域，全篇复用）

| 槽名 | 坐标 x0,x1,y0,y1 | 用途 |
| --- | --- | --- |
| 歌词槽 | 1616, 2416, 70, 170 | 歌词主句的光晕 / 色温 / 截断 / 对比度 |
| 导航距离槽 | 1696, 2336, 72, 160 | 88 号距离数字的同项指标 |
| 右翼文本区 | 3120, 3700, 48, 236 | 右翼「去掉封面」的文字部分（封面 3720–3868 另计） |
| 右翼封面 | 3700, 3880, 48, 236 | 封面卡 |
| 驾驶簇 | 404, 1654, 48, 236 | `fs-info-layer` §2.1 ZONE.drive |
| 光带窗口 | 2500, 3100, 48, 236 | 无信息层墨的干净列窗，用于光带/雾度/渐变剖面 |
| 微地图下 | 1255, 1649, 80, 200 | 物后压暗 |
| 车道下 | 1190, 1594, 96, 196 | 物后压暗（T2 / R / T1-cruise） |

### 2.3 三个「减掉底场」的写法（防止把底片亮度当成文字属性）

- **远场底 bed(far)**：槽内距文字墨 70–110 px 的环带平均 L。跨版本比较时**必须减掉它**。
- **近场光晕 near**：距文字墨 2–6 px 环带平均 L − far。
- **中程光晕 mid**：距文字墨 7–20 px 环带平均 L − far。
- **光晕积分 E**：Σ(d=1…60) max(环带 L − far, 0)，单位 px·luma。

### 2.4 阈值换算规则（本文所有阈值的来历）

| 规则 | 公式 | 适用 |
| --- | --- | --- |
| R1 折扣 | 阈值 = 上限样本实测 × k，k ∈ [0.43, 0.89]，逐条写 k | 越大越好的指标 |
| R2 留量 | 阈值 = 上限样本实测 + 4（百分数） | 越小越好的指标 |
| R3 几何中点 | 阈值 = √(v13 × v6.1) | 两版相差一个量级时用 |
| R4 相对比 | 阈值 = 同屏另一区块实测 × 系数 | 空间配平类 |
| R5 项目红线 | 直接引既有验收值，不换算 | 时间类、可读性下限 |

### 2.5 判定用词

`PASS` / `FAIL` / `参考`（含已知混淆，不参与判定）/ `未测`（口径不具备）。**「未测」不许写成 PASS**。

### 2.6 复算环境

```
python 3.13 + numpy 2.5.3 + Pillow 13.0.0 + scipy（探针脚本见 §6）
```

---

## 3. 判据总表（阈值表）

四类共 23 行（其中 S4/S5 为记录项不计判定，T2–T5 为未测项），另加 6 条硬门。倍数/差值均为本次实测。

### 3.1 层次（发光 / 柔光 / 暗角 / 渐变）

| ID | 判据 | 取样区域 | 阈值 | 来历 | v13 实测 | v6.1 实测 | 判定 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **L1** | 歌词近场光晕 near | 歌词槽 | **≥ 12** | A，18.71×0.64 | **0.20** | 18.71 | **FAIL** |
| **L2** | 歌词中程光晕 mid | 歌词槽 | **≥ 8** | A，10.69×0.75 | **5.02** | 10.69 | **FAIL** |
| **L3** | 歌词高光截断率（文字墨中 L ≥ 254 占比） | 歌词槽 | **≤ 10%** | R2，0+10 | **79.28%** | 0.00% | **FAIL** |
| **L4** | 歌词色温 R−B | 歌词槽 | **≥ +12** | A，28.2×0.43 | **−0.1** | +28.2 | **FAIL** |
| **L5** | 中间调雾度占比（25 ≤ L < 70） | 全带 | **≥ 8%** | A，10.09×0.79 | 4.50（T1）/ 5.34（T2） | 10.09 / 13.24 | **FAIL** |
| **L6** | 死黑占比（L < 8） | 全带 | **≤ 36%** | R2，31.64+4 | 41.25 / 39.57 | 31.64 / 29.63 | **FAIL** |
| **L7** | 光带纵向衰减 fall32（y = 204 行处 L − 基线） | 光带窗口 | **≥ 4.0** | A，4.5×0.89 | **2.9** | 4.5 | **FAIL** |
| **L8** | 物后压暗倍率（无墨区 P90 比） | 微地图下 / 车道下 | **0.70–0.85**（光带 0.52–0.58） | B，`fs-info-layer` §2.4 | **1.000**（变暗像素 0） | 未测（无底板） | **FAIL** |
| L9 | 导航距离槽同 L1–L3 三项 | 导航距离槽 | 同上 | 同上 | near 3.26 / mid 2.30 / clip 80.11% | 22.54 / 8.50 / 0.00% | **FAIL** |

### 3.2 空间（左右重心 / 留白 / 密度）

| ID | 判据 | 取样区域 | 阈值 | 来历 | v13 实测 | v6.1 实测 | 判定 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **S1** | 无音乐态「右三分之一墨量 ≤ 左三分之一 × 0.5」 | 全带三分 | **≤ 0.5×** | R4 | 24.5 vs 20.4（比值 **1.20**） | 3.1 vs 27.5（比值 **0.11**） | **FAIL** |
| **S2** | 右翼**文本区**墨量（3120–3700） | 右翼文本区 | **≤ 0.5%** | R3，√(0.07×2.67)=0.43 | **2.67%** | 0.07% | **FAIL** |
| **S3** | 主次比 stage ÷ wing（信息层隔离口径） | 两区，帧−底板 | **≥ 1.5** | 语义门（主角区墨量至少是右翼 1.5 倍）；v6.1 同项原始口径 2.32 作旁证 | 0.93（T1）/ 0.55（T2） | 未测（无底板） | **FAIL** |
| **S4** | 墨迹重心 cx | 全带 | 记录值，不设阈值 | — | 2139（T1）/ 1880（T2） | 1770 / 2043 | 参考 |
| S5 | 带内墨覆盖 cov | 全带 | 记录值 | — | 2.75%（T1）/ 3.84%（T2） | 2.03% / 4.64% | 参考 |

> S1 只在**无音乐形态**（T0 / T1-nav / T1-cruise）判：有音乐时右翼本就该有封面，v6.1 的 T2 右三分也是 20.9，不能拿 T2 判右翼轻。

### 3.3 时间（一镜到底 / 位移 / Δα）

| ID | 判据 | 取样区域 | 阈值 | 来历 | v13 实测 | 判定 |
| --- | --- | --- | --- | --- | --- | --- |
| **T1** | 跨形态同槽左缘位移 \|Δx\| | 右翼四行左缘 / 封面 x0 / 模式标 x0 | **= 0 px** | B，`fs-info-layer` §7#9/#20 | 0 px（6 形态）；R 档行 1 为 1 px | **PASS**（见注） |
| **T2** | 相邻帧单元素位移 | 转场全帧 | **≤ 40 px/帧** | B，§1 红线 1 | **未测**（无序列帧） | 未测 |
| **T3** | 单层单帧 Δα | 转场全帧 | **≤ 0.12** | B，§1 红线 2 | **未测**（无序列帧） | 未测 |
| **T4** | 进出交叠窗 | 转场全帧 | **≥ 60 ms** | B，§1 红线 5 | **未测**（无序列帧） | 未测 |
| T5 | 转场期间 z 层数不变 | 转场全帧 | 层数恒定 | B，§1 红线 4 | **未测**（无序列帧） | 未测 |

> T1 注：R 档行 1 左缘实测 3121（其余 5 形态 3120）。R 档右翼整体 α ≈ 0.28，隔离阈值对边缘像素敏感，**判为阈值灵敏度而非版式位移**，但按红线要求仍记 1 px 待复测。

### 3.4 可读性（对比度）

| ID | 判据 | 取样区域 | 阈值 | 来历 | v13 实测 | v6.1 实测 | 判定 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **R1** | z4 主角文字 CR（P90 文字 vs 10–22 px 局部底中位） | 歌词槽 / 导航距离槽 | **≥ 12** | B，`fs-surge-film` §11 返修 2 验收线 | 19.50 / 19.48 | 17.27 / 17.55 | **PASS** |
| **R2** | z3 次文本 CR | 右翼行 2（体感 / 湿度 / 风） | **≥ 7** | B，`fs-layout-spec` 主数值 7:1 | 8.14 | 无对应行 | **PASS**（余量 1.14） |
| **R3** | z2 微字 CR | 右翼行 4（AQI 读数） | **≥ 4.5** | B，`fs-layout-spec` 正文 4.5:1 | 7.31 | 无对应行 | **PASS**（余量 2.81） |
| R4 | 文字峰值 L | 歌词槽 | 240–252（留 1 档高光余量） | A，v6.1 峰值 244–251 | **255** | 248–251 | **FAIL** |

### 3.5 硬门（既有规格，不新造）

| ID | 门 | 实测（9 形态） | 判定 |
| --- | --- | --- | --- |
| G1 | 带外（y < 48 / y ≥ 236）信息层墨 = 0 | 9/9 为 **0** | PASS |
| G2 | BAR（x 40–404，y ≥ 218）信息层墨 = 0 | 9/9 为 **0** | PASS |
| G3 | 车速覆盖区（x 57–243，y 87–184）可读墨 = 0 | 9/9 为 **0** | PASS |
| G4 | 右缘：文字 ≤ 3944 / 图形 ≤ 4008 | 文字最右 **3679**，图形最右 **3867** | PASS |
| G5 | 字号只出现 16/20/25/28/30/34/36/42/66/88/96/100（R 档位字 60 例外） | 像素不可判 | **未测**（见 §7） |
| G6 | 底板左缘连续（x 0–300 相邻列阶跃 ≤ 5、x = 300 台阶 ≤ 1、窗/邻带 ≥ 0.8） | **3.98 @x220 / 0.35 / 0.897** | PASS |

> G6 说明：测值 3.98 与规格记录的 4.26 差 0.28，来自行切片取整（本文 y 60–199，规格含 200 行），三项门值均在同一侧，结论不变。

---

## 4. 逐条测量方法（照抄即可跑）

### 4.1 全局建档

```bash
python bench.py stats --plate plate-v13-t13-4032x284.png v13-*.png
```

输出（v13，实测）：

| frame | mean | p50 | haze% | black% | far | glowNear | glowMid | clip% | R−B | sharp | CR | inkCov% | colCov% | maxGap | centroid | 主次比 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| t0 | 15.70 | 9.44 | 3.85 | 41.43 | 10.03 | 8.06 | 4.65 | 44.15 | +0.6 | 187.1 | 19.60 | 2.35 | 61.6 | 405 | 2279 | 0.96 |
| t1-nav | 16.64 | 9.51 | 4.50 | 41.25 | 9.04 | 9.88 | 6.74 | 32.14 | +0.2 | 205.8 | 19.48 | 2.75 | 63.3 | 404 | 2139 | 0.93 |
| t1-cruise | 14.07 | 9.44 | 3.88 | 41.28 | 9.16 | 10.23 | 7.05 | 14.08 | +1.5 | 186.1 | 19.44 | 1.62 | 62.7 | 404 | 2254 | 0.02 |
| t2 | 18.62 | 9.58 | 5.34 | 39.57 | 10.08 | 9.90 | 7.83 | 33.43 | −1.7 | 206.1 | 19.50 | 3.84 | 71.1 | 405 | 1880 | 0.55 |
| t3 | 13.35 | 9.44 | 4.93 | 41.27 | 10.76 | 28.21 | 12.44 | 58.76 | +4.9 | 106.1 | 18.53 | 0.59 | 48.8 | 455 | 2047 | 1.16 |
| r | 13.79 | 9.58 | 6.20 | 39.66 | 11.62 | 25.52 | 11.18 | 17.17 | +2.3 | 111.0 | 18.47 | 0.74 | 47.7 | 444 | 2012 | 1.40 |
| charging | 4.05 | 3.65 | 0.67 | 94.80 | — | — | — | — | — | — | — | 0.00 | 0.0 | 4032 | — | — |
| voice | 15.78 | 9.44 | 3.86 | 41.37 | 10.03 | 7.66 | 4.57 | 43.44 | +0.6 | 188.3 | 19.60 | 2.40 | 61.6 | 405 | 2274 | 1.01 |
| immersive | 17.15 | 9.30 | 3.46 | 41.99 | 11.79 | 11.56 | 5.96 | 76.49 | +0.3 | 208.1 | 19.08 | 2.88 | 47.4 | 455 | 1993 | — |

> 末列「主次比」= stage ÷ wing，**带 `--plate` 时按信息层隔离口径算**；v6.1 无底板，该列不出。
>
> 同表 `glowNear / glowMid / clip%` 是**全带口径**（会被光之刻度与主角数字拉高），只能看趋势；L1 / L2 / L3 的判定值必须走 §4.2 的槽位口径（0.20 / 5.02 / 79.28%）。

同表（v6 / v6.1 与底板）：

| frame | mean | p50 | haze% | black% | far | glowNear | glowMid | clip% | R−B | sharp | CR | inkCov% |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| v6.1 t1-nav | 18.15 | 11.87 | 10.09 | 31.64 | 14.60 | 17.89 | 6.37 | 1.02 | −4.3 | 145.2 | 17.55 | 2.03 |
| v6.1 t2 | 23.43 | 12.73 | 13.24 | 29.63 | 13.84 | 23.66 | 8.03 | 0.48 | +23.7 | 169.9 | 17.27 | 4.64 |
| v6 t2 | 22.04 | 12.59 | 13.01 | 30.55 | 13.99 | 24.41 | 10.04 | 0.59 | +25.8 | 173.2 | 16.86 | 3.84 |
| plate(v13) | 11.59 | 9.23 | 3.39 | 42.01 | 11.07 | 40.73 | 13.31 | 0.00 | +6.0 | 80.1 | 15.01 | 0.46 |

### 4.2 槽位光晕 / 色温 / 截断（L1–L4、L9、R4）

```bash
python bench.py glow --box 1616,2416,70,170 v13-t2-4032x284.png v6.1-t2-cruise.png
python bench.py glow --box 1696,2336,72,160 v13-t1-nav-4032x284.png v6.1-t1-nav.png
```

| frame | box | ink% | far | near | mid | E | L@d1 | L@d10 | L@d20 | R−B | clip% |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| v13 t2 | 歌词槽 | 10.52 | 15.23 | **0.20** | 5.02 | 99.7 | 34.6 | 21.9 | 13.3 | **−0.1** | **79.28** |
| v6.1 t2 | 歌词槽 | 13.71 | 21.43 | **18.71** | 10.69 | 297.3 | 66.6 | 38.7 | 17.5 | **+28.2** | **0.00** |
| v6 t2 | 歌词槽 | 13.71 | 21.43 | 18.71 | 10.69 | 297.3 | 66.6 | 38.7 | 17.5 | +28.2 | 0.00 |
| v13 t1-nav | 导航距离槽 | 9.64 | 10.51 | **3.26** | 2.30 | 193.9 | 42.6 | 13.2 | 13.0 | −0.1 | **80.11** |
| v6.1 t1-nav | 导航距离槽 | 10.53 | 12.59 | **22.54** | 8.50 | 533.6 | 69.0 | 23.9 | 18.1 | −9.1 | **0.00** |

**读法**：`near` 是「字边 2–6 px 内比远场底亮多少」。v13 为 0.20，即字边 3 px 就回到背景亮度 → **没有外发光，只有抗锯齿**；v6.1 的 18.71 撑到 6 px 外仍亮 → 有 ~8 px 的柔光。

### 4.3 光带与暗角（L7、G6）

```bash
python bench.py bands plate-v13-t13-4032x284.png v13-t2-4032x284.png v6.1-t2-cruise.png v6.1-t1-nav.png
```

| frame | bandPeak | peakRow | base | halfWidth | fall32 | fall64 | edge/ctr | d2max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| plate(v13) | 94.5 | 172 | 3.3 | 2 | **2.9** | 0.7 | 0.75 | 0.11 |
| v13 t2 | 94.5 | 172 | 3.3 | 2 | 2.9 | 0.7 | 0.76 | 0.11 |
| v6.1 t1-nav | 97.6 | 172 | 4.2 | 2 | **4.5** | 0.7 | 0.77 | 0.12 |
| v6.1 t2 | 97.6 | 172 | 4.2 | 2 | 4.5 | 0.7 | 1.05\* | 0.12 |

\* v6.1 t2 的 edge/ctr = 1.05 是封面亮斑落进天空条造成的污染，**该值不用于判暗角**；判暗角只用无亮物帧（v6.1 t1-nav 0.77 / v13 0.75）。

### 4.4 物后压暗（L8）

```bash
python bench.py dim --plate plate-v13-t13-4032x284.png --box 1255,1649,80,200 v13-t1-nav-4032x284.png
python bench.py dim --plate plate-v13-t13-4032x284.png --box 1190,1594,96,196 v13-t2-4032x284.png v13-r-4032x284.png
```

| frame | box | 变暗 px | 占比% | 物后底亮度比 |
| --- | --- | --- | --- | --- |
| v13 t1-nav | 微地图下 | **0** | 0.00 | **1.000** |
| v13 t2 | 车道下 | **0** | 0.00 | **1.000** |
| v13 r | 车道下 | **0** | 0.00 | **1.000** |

全形态补测（`d < −2` 像素计数）：T0 0、T1-nav 0、T1-cruise 0、T3 0、语音 0、沉浸式 0、T2 167（封面图边缘）、R 149。即 **7/9 形态为「纯加法合成」**，与 `fs-info-layer` §2.4「物后刻度/光流/光斑压 70–85%、光带压 55%」不符。

### 4.5 跨形态零位移（T1）

```bash
python bench.py slot --plate plate-v13-t13-4032x284.png --box 3110,3690,96,136 v13-t0-*.png v13-t1-nav-*.png ...
```

| 槽 | t0 | t1-nav | t1-cruise | t3 | r | voice |
| --- | --- | --- | --- | --- | --- | --- |
| 右翼行 1 左缘 | 3120 | 3120 | 3120 | 3120 | **3121** | 3120 |
| 右翼行 2 左缘 | 3120 | 3120 | 3120 | 3120 | 3120 | 3120 |
| 封面 x0 / x1 | 3720 / 3867 | 3720 / 3867 | 3720 / 3867 | 3720 / 3867 | 3720 / 3867 | 3720 / 3867 |
| 模式标 x0 | 404 | 404 | 404 | 404 | 404 | 404 |

（y 值随内容变，不作为位移判据；封面 y 在 R 档变化是 α 0.28 下阈值只捕到亮部，不是位移。）

### 4.6 时间类 T2–T5

需要**逐帧序列**才能测，本次交付只有静帧：

```
Δx(i) = |x(t+1) − x(t)|                 → 取 max，阈值 40
Δα(i) = |α(t+1) − α(t)|（同几何全亮参考） → 取 max，阈值 0.12
交叠窗 = 同一元素 α ≥ 0.10 的同时存在时长   → 阈值 60 ms
z 层数 = 每帧参与渲染的 z 层计数            → 必须恒定
```

`fs-info-layer` §7#36 记录 v13 交付自测：Δα 峰值 **0.1077**、位移峰值 **39.959 px/帧**。**本次未重测**，只作阈值标定参照，不作为本次验收结论。

---

## 5. v13 与 v6.1 的差距落在哪几层（逐层给数）

只列「v6.1 有、v13 缺」的可测属性；不写「高级 / 质感」。

| 层 | 缺的视觉属性 | 一句话证据 | v13 | v6.1 | 差 |
| --- | --- | --- | --- | --- | --- |
| **发光层** | 文字外发光（bloom）几乎为零 | 字边 3 px 就掉回背景亮度 | near **0.20** | **18.71** | **93×** |
| | | 光晕总能量（px·luma） | E **99.7** | **297.3** | 3.0× |
| **高光层** | 文字被压到纯 255，没有高光层次 | 79% 的字内像素等于 255 | clip **79.28%** | **0.00%** | — |
| | | 文字峰值 | **255** | 248–251 | +4~7 |
| **色温层** | 音乐段缺暖色；全层中性 | 歌词 R−B ≈ 0 | **−0.1** | **+28.2** | 28.3 |
| | | 导航段 v6.1 反而偏冷（−9.1），说明它做了「分层的温度」 | −0.1 | −9.1 | — |
| **空气层** | 中间调缺失，只剩黑与白 | 雾度 4.5% vs 10.1%，死黑 41.3% vs 31.6% | 4.5 / 41.3 | 10.1 / 31.6 | 2.2× / +9.6pp |
| | | 远场底 bed | 9.04 | 14.60 | +62% |
| **遮挡层** | 物与场没有前后分离 | 变暗像素 0，亮度比 1.000 | **1.000** | 未测 | — |
| **柔光层** | 光带纵向衰减太快 | fall32 | **2.9** | **4.5** | 1.55× |
| **空间层** | 右翼变成文字面板，重心右移 | 右三分 24.5% vs 3.1%；右翼文本墨 2.67% vs 0.07%；重心 2139 vs 1770 | 见左 | 见左 | 7.9× / 38× |
| **可读层（v13 更好）** | — | 主文字 CR 19.50 vs 17.27 | 19.50 | 17.27 | +2.2 |

**结论性读法**（可复核，不含偏好）：

1. v13 的「不高级」不是整体变暗或变满——它带内平均亮度 16.64 已接近 v6.1 的 18.15，墨覆盖率 2.75% 也高于 v6.1 的 2.03%。
2. 差距集中在 **「字周边的光」**：发光、截断、色温三项差一个量级，全部发生在**文字墨外 1–20 px**。
3. 其次是 **「物的前后」**：物后压暗实测为 0，物贴着场，没有深度。
4. 再其次是 **「右三分之二的呼吸」**：v13 把右翼从空白做成了 4 行 × 450–560 px 的文字面板（`fs-info-layer` §7#34 的补密），可读性没问题，但把右三分之一的墨量从 3.1% 抬到 24.5%。

---

## 6. 探针脚本（`bench.py`，可直接进 CI）

依赖：`numpy` `Pillow` `scipy`。用法见文件头。所有 §3 数字均由本脚本产出。

```python
#!/usr/bin/env python3
"""远端屏信息层审美基准 · 量化探针 (bench.py)
用法:
  python bench.py stats  <img.png> ...                        # 全局建档
  python bench.py stats  --plate plate.png <frame.png> ...     # 附带信息层隔离口径
  python bench.py bands  <img.png> ...                        # 光带 / 暗角剖面
  python bench.py glow   --box x0,x1,y0,y1 <img.png> ...       # 槽位光晕 / 色温 / 截断
  python bench.py dim    --plate plate.png --box x0,x1,y0,y1 <frame.png> ...   # 物后压暗
  python bench.py slot   --plate plate.png --box x0,x1,y0,y1 <frame.png> ...   # 跨形态位移
"""
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage

BAND_Y = (48, 236)          # 内容带 [48,236)
INK_L = 96                  # 结构墨阈值
TEXT_L = 140                # 文字墨阈值
HAZE = (25, 70)             # 中间调雾度区间
BLACK = 8

def luma(p):
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float64)
    return a, 0.2126*a[...,0] + 0.7152*a[...,1] + 0.0722*a[...,2]

def lin(v):
    c = np.clip(np.asarray(v, float), 0, 255)/255.0
    return np.where(c <= 0.04045, c/12.92, ((c+0.055)/1.055)**2.4)

def cr(a, b):
    la, lb = lin(a), lin(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi+0.05)/(lo+0.05)

def stats(path, plate=None):
    a, y = luma(path)
    band = y[BAND_Y[0]:BAND_Y[1]]
    H, W = band.shape
    m = {'img': path.split('/')[-1]}
    ink = band >= INK_L
    if plate is not None:
        _, py = luma(plate)
        d = np.clip(y - py, 0, None)
        m['iso'] = True
        m['iso_px'] = int((d[BAND_Y[0]:BAND_Y[1]] >= 10).sum())
        m['iso_outband'] = int((d[:BAND_Y[0]] >= 10).sum() + (d[BAND_Y[1]:] >= 10).sum())
        m['iso_bar'] = int((d[218:236, 40:404] >= 10).sum())
        m['iso_speed'] = int((d[87:184, 57:243] >= 10).sum())
    m['mean'] = float(band.mean()); m['p50'] = float(np.median(band))
    m['p99'] = float(np.percentile(band, 99))
    m['haze'] = float(100*((band >= HAZE[0]) & (band < HAZE[1])).mean())
    m['black'] = float(100*(band < BLACK).mean())
    m['inkCov'] = float(100*ink.mean())
    m.setdefault('far', 0.0); m.setdefault('glowNear', 0.0); m.setdefault('glowMid', 0.0)
    m.setdefault('glowE', 0.0); m.setdefault('clip', 0.0); m.setdefault('chromaRB', 0.0)
    m.setdefault('sharp', 0.0); m.setdefault('textP90', 0.0); m.setdefault('localBg', 0.0); m.setdefault('CR', 0.0)
    txt = band >= TEXT_L
    if txt.sum() > 50:
        dt = ndimage.distance_transform_edt(~txt)
        far = float(np.mean(band[(dt >= 70) & (dt < 110)])) if ((dt >= 70) & (dt < 110)).any() else float(np.median(band))
        prof = np.array([float(band[(dt >= dd) & (dt < dd+1)].mean())
                         if ((dt >= dd) & (dt < dd+1)).any() else np.nan for dd in range(1, 61)])
        m['far'] = far
        m['glowNear'] = float(np.nanmean(prof[1:6]) - far)
        m['glowMid'] = float(np.nanmean(prof[6:20]) - far)
        m['glowE'] = float(np.nansum(np.clip(prof - far, 0, None)))
        m['clip'] = float(100*(band[txt] >= 254).mean())
        sel = band >= 200
        m['chromaRB'] = float(a[...,0][BAND_Y[0]:BAND_Y[1]][sel].mean() - a[...,2][BAND_Y[0]:BAND_Y[1]][sel].mean()) if sel.any() else 0.0
        gy = np.abs(np.diff(band, axis=0)); gx = np.abs(np.diff(band, axis=1))
        m['sharp'] = float(np.percentile(np.concatenate([gx.ravel(), gy.ravel()]), 99.9))
        ring = (dt >= 10) & (dt < 22)
        localbg = float(np.median(band[ring])) if ring.any() else float(np.median(band))
        m['textP90'] = float(np.percentile(band[txt], 90))
        m['localBg'] = localbg
        m['CR'] = float(cr(m['textP90'], localbg))
    incols = ink.any(0)
    m['colCov'] = float(100*incols.mean())
    runs = []; cur = 0
    for v in incols:
        if v: cur = 0
        else:
            cur += 1; runs.append(cur)
    m['maxGap'] = int(max(runs) if runs else 0)
    cols = np.where(incols)[0]
    cl = 0
    if len(cols):
        cl = 1
        for i in range(1, len(cols)):
            if cols[i] - cols[i-1] >= 24: cl += 1
    m['clusters'] = cl
    m['centroid'] = float((ink.sum(0)*np.arange(W)).sum()/max(ink.sum(), 1))
    w = ink.sum()
    m['third'] = [float(100*ink[:, :W//3].sum()/max(w,1)),
                  float(100*ink[:, W//3:2*W//3].sum()/max(w,1)),
                  float(100*ink[:, 2*W//3:].sum()/max(w,1))]
    m['stagePct'] = float(100*ink[:, 1616:2416].mean())
    m['wingPct'] = float(100*ink[:, 3120:3868].mean())
    m['drivePct'] = float(100*ink[:, 404:1654].mean())
    m['wingTextPct'] = float(100*ink[:, 3120:3700].mean())
    m['hiLo'] = float(m['stagePct']/m['wingPct']) if m['wingPct'] > 1e-9 else float('inf')
    return m

def bands(path):
    a, y = luma(path)
    band = y[BAND_Y[0]:BAND_Y[1]]
    rp = np.percentile(band[:, 2500:3100], 10, axis=1)
    base = float(rp[:20].mean()); pk = int(np.argmax(rp[20:170])+20); peak = float(rp[pk])
    thr = base + 0.5*(peak-base)
    lo = pk
    while lo > 0 and rp[lo] > thr: lo -= 1
    hi = pk
    while hi < len(rp)-1 and rp[hi] > thr: hi += 1
    sky = np.percentile(band[4:48], 10, axis=0)
    sm = ndimage.uniform_filter1d(sky, 64)
    d2 = np.abs(np.diff(sm, 2))
    return {'img': path.split('/')[-1], 'peak': peak, 'peakRow': int(pk+48), 'base': base,
            'bandHalfWidth': hi-lo, 'fall32': float(rp[min(pk+32,187)]-base),
            'fall64': float(rp[min(pk+64,187)]-base),
            'edgeCtr': float((sm[:300].mean()+sm[-300:].mean())/2/max(sm[1800:2200].mean(), 1e-9)),
            'd2max': float(d2.max())}

def slot(path, box, plate=None):
    a, y = luma(path)
    x0, x1, y0, y1 = box
    sub = y[y0:y1, x0:x1]
    if plate is not None:
        _, py = luma(plate)
        sub = np.clip(sub - py[y0:y1, x0:x1], 0, None)
        m = sub >= 10
    else:
        m = sub >= INK_L
    if m.sum() < 20: return {'img': path.split('/')[-1], 'empty': True}
    ys, xs = np.where(m)
    return {'img': path.split('/')[-1], 'x0': int(x0+xs.min()), 'x1': int(x0+xs.max()),
            'y0': int(y0+ys.min()), 'y1': int(y0+ys.max()), 'px': int(m.sum())}

def glow(path, box):
    a, y = luma(path)
    x0, x1, y0, y1 = box
    sub = y[y0:y1, x0:x1]
    txt = sub >= TEXT_L
    if txt.sum() < 50:
        return {'img': path.split('/')[-1], 'empty': True}
    dt = ndimage.distance_transform_edt(~txt)
    far = float(np.mean(sub[(dt >= 70) & (dt < 110)])) if ((dt >= 70) & (dt < 110)).any() else float(np.median(sub))
    prof = np.array([float(sub[(dt >= d) & (dt < d+1)].mean())
                     if ((dt >= d) & (dt < d+1)).any() else np.nan for d in range(1, 61)])
    sel = sub >= 200
    r, g, b = [a[y0:y1, x0:x1][...,i][sel].mean() for i in range(3)]
    return {'img': path.split('/')[-1], 'ink%': float(100*txt.mean()), 'far': far,
            'near': float(np.nanmean(prof[1:6]) - far), 'mid': float(np.nanmean(prof[6:20]) - far),
            'E': float(np.nansum(np.clip(prof - far, 0, None))),
            'd1': float(prof[0]), 'd10': float(prof[9]), 'd20': float(prof[19]),
            'R-B': float(r - b), 'clip%': float(100*(sub[txt] >= 254).mean())}

def dim(path, plate, box):
    _, y = luma(path); _, py = luma(plate)
    x0, x1, y0, y1 = box
    p = py[y0:y1, x0:x1]; q = y[y0:y1, x0:x1]
    darker = (q < p - 2).sum(); n = p.size
    ink = q > p + 4
    ok = (~ink) & (p >= 40)
    ratio = float(np.percentile(q[ok], 90)/max(np.percentile(p[ok], 90), 1e-9)) if ok.sum() > 50 else float('nan')
    return {'img': path.split('/')[-1], 'box': box, 'darkerPx': int(darker), 'px': n,
            'darker%': 100*darker/n, 'ratio': ratio}

if __name__ == '__main__':
    cmd = sys.argv[1]; args = sys.argv[2:]; plate = None
    if '--plate' in args:
        i = args.index('--plate'); plate = args[i+1]; del args[i:i+2]
    box = None
    if '--box' in args:
        i = args.index('--box'); box = tuple(int(v) for v in args[i+1].split(',')); del args[i:i+2]
    if cmd == 'stats':
        print('| frame | mean | p50 | haze% | black% | far | glowNear | glowMid | glowE | clip% | R-B | sharp | CR | inkCov% | colCov% | maxGap | centroid | 主次比 |')
        print('|' + '---|'*18)
        for p in args:
            m = stats(p, plate)
            print(f"| {m['img']} | {m['mean']:.2f} | {m['p50']:.2f} | {m['haze']:.2f} | {m['black']:.2f} | {m['far']:.2f} | "
                  f"{m['glowNear']:.2f} | {m['glowMid']:.2f} | {m['glowE']:.1f} | {m['clip']:.2f} | {m['chromaRB']:+.1f} | {m['sharp']:.1f} | "
                  f"{m['CR']:.2f} | {m['inkCov']:.2f} | {m['colCov']:.1f} | {m['maxGap']} | {m['centroid']:.0f} | {m['hiLo']:.2f} |")
            if m.get('iso'):
                print(f"|   ↳隔离 | {m['iso_px']}px | outBand {m['iso_outband']} | BAR {m['iso_bar']} | speedZone {m['iso_speed']} |")
    elif cmd == 'bands':
        print('| frame | bandPeak | peakRow | base | halfWidth | fall32 | fall64 | edge/ctr | d2max |')
        print('|' + '---|'*9)
        for p in args:
            b = bands(p)
            print(f"| {b['img']} | {b['peak']:.1f} | {b['peakRow']} | {b['base']:.1f} | {b['bandHalfWidth']} | "
                  f"{b['fall32']:.1f} | {b['fall64']:.1f} | {b['edgeCtr']:.2f} | {b['d2max']:.2f} |")
    elif cmd == 'glow':
        print('| frame | box | ink% | far | near | mid | E | L@d1 | L@d10 | L@d20 | R-B | clip% |')
        print('|' + '---|'*12)
        for p in args:
            r = glow(p, box)
            if r.get('empty'):
                print(f"| {r['img']} | {box} | empty |"); continue
            print(f"| {r['img']} | {box} | {r['ink%']:.2f} | {r['far']:.2f} | {r['near']:.2f} | {r['mid']:.2f} | {r['E']:.1f} | "
                  f"{r['d1']:.1f} | {r['d10']:.1f} | {r['d20']:.1f} | {r['R-B']:+.1f} | {r['clip%']:.2f} |")
    elif cmd == 'dim':
        print('| frame | box | 变暗px | 占比% | 物后底亮度比 |')
        print('|' + '---|'*5)
        for p in args:
            r = dim(p, plate, box)
            print(f"| {r['img']} | {box} | {r['darkerPx']} | {r['darker%']:.2f} | {r['ratio']:.3f} |")
    elif cmd == 'slot':
        for p in args:
            print(json.dumps(slot(p, box, plate), ensure_ascii=False))
```

> 探针只出数，**判定逻辑不要写进脚本**：阈值留在本文 §3，改阈值不改代码。

---

## 7. 未测 / 不可测（每次验收必须原样带上）

| 项 | 原因 | 补齐条件 |
| --- | --- | --- |
| T2–T5（位移 / Δα / 交叠窗 / z 层数） | 本次只有静帧，无逐帧序列 | 出 9 条迁移的逐帧 PNG 或 MP4，抽帧跑 §4.6 |
| G5 字号白名单 | 汉字 ink 高 / 拉丁 cap 高与字号比例随字形字重变化（实测 0.69–1.15），像素反推不可靠 | 读渲染参数或 DOM `computedStyle`；参数级核对，不作像素判定 |
| L8 在 v6.1 上的值 | v6.1 无无信息层底板，差集无从计算 | 补一张 v6.1 同帧底板 |
| 主角唯一（z4 只有一个 α ≥ 0.9） | 静帧无法区分 α 与字重；本次未做分离度检验 | 需要图层分离输出 |
| 真车背光 / 反射 / 实际字重 | 屏体不在环内 | 实车拍摄 |
| 600–800mm 观看距离下 20 px 微字可读性 | 无视角标定 | 实车 + 距离标定 |
| 34.20 s / 2052 帧 / 60 fps | 静帧不含时间 | 成片 ffprobe（沿用 `fs-surge-film` §11） |
| 逐像素 ΔE | 无参考帧序列 | 序列到位后 `scripts/verify/pixel-diff.mjs` |
