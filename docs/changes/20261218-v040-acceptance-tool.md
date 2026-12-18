# 20261218 · 本地模型 v0.4.0 十张图验收工具

## 交付物

| 文件 | 说明 |
| --- | --- |
| `tools/qa/accept-v040.mjs` | 零 npm 依赖（Node 22，`node:zlib` 自解 PNG）验收脚本，版本 0.1.0 |
| `docs/changes/20261218-v040-acceptance-tool.md` | 本文件 |

分支：`feat/qa-v040-acceptance-tool`（从 `trae/agent-1bbe2c2429df2e47` 切出，未碰 `main`）。

工具每次运行写出两份产物到 `--out` 目录（默认 `out/qa-v040/`，`out/` 已被 `.gitignore` 忽略，不随提交）：

- `report.html`：一页总览 PASS/FAIL 表 + 逐图明细 + 失败项坐标（自包含，无外部依赖）。
- `report.json`：完整指标、阈值、失败项坐标（含采样像素列表）。

退出码：`0` 全部 PASS；`1` 存在 FAIL 或 SKIP（未完成验收）；`2` 参数 / 输入错误。

## 调用命令

```bash
# 单张或目录（目录取顶层 *.png，按文件名排序）
node tools/qa/accept-v040.mjs --input <png或目录> [--out out/qa-v040]

# 十张图正式验收（示例：给出底图、主/次级文字区域）
node tools/qa/accept-v040.mjs \
  --input deliverables/map-lane-284 \
  --base <未画发丝线的底图.png> \
  --primary-region x0,y0,x1,y1 \
  --secondary-region x0,y0,x1,y1 \
  --out out/qa-v040/run1
```

阈值与区域全部可换，`--help` 列出完整参数。默认值即本次验收口径：

| 检查 | 默认口径 | 关键参数 |
| --- | --- | --- |
| 1 尺寸与格式 | 精确 4032×284；PNG 8-bit、colorType=2（RGB）、无 `tRNS`、非隔行 | 无（冻结尺寸内置） |
| 2 内容 bbox | 洞区 `[0,0,1042,284)` 内按 L>40 求墨迹 bbox，对照期望 `[220,0,803,277]`，各边容差 ±2px；同时报告整图 bbox、与洞边界的贴合 / 越界 | `--ink-luma`、`--expected-bbox`、`--bbox-scope hole\|full`、`--bbox-tol`、`--hole` |
| 3 语音形态 C 接点 | 中段中心 2493、端点 `[2408,2578]`（含端点）、左右接点各 29 列；列墨迹 ≥2 的连续列定实际段，接点带在中段纵向墨迹范围内逐列检查无缺墨 | `--voice-center`、`--voice-span`、`--voice-joint`、`--voice-tol`、`--voice-min-col-ink` |
| 4 对比度 | WCAG 相对亮度，p95（文字）/ p50（底）；主文字 ≥6.73:1、次级文字 ≥8.89:1；区域由 `--primary-region` / `--secondary-region` 指定（含端点） | `--primary-threshold`、`--secondary-threshold`、`--primary-region`、`--secondary-region` |
| 5 禁区 | 5a 洞区内期望 bbox±容差之外无非预期墨迹；5b 洞外 `x≥1042` 在内容带 `y∈[48,236)` 之外无墨；5c 发丝线 y=172 最右差异列恰为 3943；5d `x≥3944` 与底图逐像素相等 | `--band`、`--hairline-y`、`--hairline-end`、`--right-boundary`、`--hairline-diff`、`--base-tol`、`--base` |

工具内部口径：

- L 用 Rec.709：`0.2126R + 0.7152G + 0.0722B`（与 `scripts/verify/shot-audit.mjs` 一致）；墨迹判定 `L > 40`。
- 坐标均为像素坐标、含端点；洞区 / 内容带为半开区间（洞 `x=0..1041, y=0..283`；带 `y=48..235`）。
- 接点带按「中段两端各内收 29 列」取 `[2408,2436]` 与 `[2550,2578]`；这是对「左右各 29px」的落地口径，若真图定义不同用参数改。
- 未给 `--base` 时 5c/5d 记 SKIP；未给文字区域时第 4 项记 SKIP；存在 SKIP 时总判定为 `INCOMPLETE`、退出码 1，不冒充 PASS。

## 自测（2026-12-18）

任务提到的 `deliverables/map-lane-284/` 与 `docs/qa/assets/20261217/v9b-forms/` 在本工作区不存在（`docs/qa/assets/` 只有 `20261215/`），因此改用仓库现有 4032×284 静帧，并另造一张合成夹具验证全 PASS 路径。

### 1. 现有 RGB 静帧（应测出失败并给坐标）

```bash
node tools/qa/accept-v040.mjs \
  --input content/files/remote-screen/20261213/remote-screen-p-gear-v3-render-4032x284.png \
  --primary-region 2805,128,2962,165 --secondary-region 2805,171,3036,195 \
  --out out/qa-v040/selftest-pgear
```

结果：`1格式 PASS`、`2bbox FAIL`、`3语音C FAIL`、`4对比 FAIL`、`5禁区 FAIL`、总判定 FAIL，退出码 1。

- 1：4032×284、8-bit、colorType=2 RGB、无 `tRNS`、非隔行 → PASS。
- 2：洞区 bbox `[136,102,840,199]` vs `[220,0,803,277]`，偏差 `[-84,102,37,-78]` → FAIL。
- 3：中段中心列 x=2493 墨迹列像素数 0，期望段 2408–2578 无墨 → FAIL。
- 4：主文字（曲名框）对比度 **19.69:1** ≥ 6.73 → PASS；次级文字（副标题框）**3.43:1** < 8.89 → FAIL，坐标 `[2805,171,3036,195]`。
- 5：洞区预期外墨迹 1173 px，bbox `[136,102,840,182]`，已列采样坐标；带外（x≥1042 系统带）0 px；未给 `--base` 故发丝线与 x≥3944 两项 SKIP。

### 2. 现有 RGBA 静帧（验证 alpha 拦截）

```bash
node tools/qa/accept-v040.mjs \
  --input content/files/remote-screen/20261214/surge-v6-poster-4032x284.png \
  --out out/qa-v040/selftest-v6poster
```

结果：总判定 FAIL，退出码 1。第 1 项报「含 alpha（colorType=6 RGBA）」与「色彩模式 RGBA 要求 8-bit RGB」；第 2 项洞区 bbox `[309,60,1041,194]` 越界不符；第 3 项实际段 309–4031（中心 2170）与接点断墨坐标已列；第 4 项 SKIP（未给区域）；第 5 项洞区非预期 17860 px、bbox `[806,60,1041,193]`。

### 3. 合成夹具（验证全 PASS 路径与 `--base`）

在 `out/qa-v040/selftest-synth/` 生成 `base-4032x284.png` 与 `target-4032x284.png`（不入库）：RGB 8-bit、洞内内容 bbox 精确 `[220,0,803,277]`、语音中段 `[2408,2578]` 整列实心、主/次级文字块、发丝线 y=172 到 3943、x≥3944 与底图逐字节相同。

```bash
node tools/qa/accept-v040.mjs \
  --input out/qa-v040/selftest-synth/target-4032x284.png \
  --base out/qa-v040/selftest-synth/base-4032x284.png \
  --primary-region 3200,60,3400,130 --secondary-region 3200,150,3400,210 \
  --out out/qa-v040/selftest-synth/report
```

结果：5 项全 PASS、总判定 PASS、退出码 0。实测：bbox `[220,0,803,277]`（偏差全 0，withinHole=true，仅顶边接触 y=0 共 584 px）；语音实际段 `[2408,2578]` 中心 2493、左右接点缺墨均 0；主文字 17.25:1、次级 10.66:1；洞区非预期 0 px、带外 0 px、发丝线最右差异列 3943、x≥3944 差异 0 px。

另验：去掉 `--base` 与文字区域时总判定 `INCOMPLETE`、退出码 1；不存在的输入路径退出码 2。

## 哪些项要等真图才能验

- 1–5 全部检查在真实十张图上的结论（目前只证明工具逻辑与现有静帧上的判别能力）。
- 第 2 项 `--bbox-scope hole` 与 ±2px 容差是否符合真图生成口径；工具同时输出整图 bbox 与洞边接触计数供对照。
- 第 3 项「左右各 29px」的接点带位置（当前按中段两端各内收 29 列），以及真图语音形态 C 的纵向范围。
- 第 4 项主/次级文字区域坐标，以及 p95/p50 口径在真图底上的适用性（需按真图版式传 `--primary-region` / `--secondary-region`）。
- 第 5 项需要配套的「未画发丝线底图」`--base` 才能验 5c/5d 的逐像素相等；若底图本身已含发丝线，5c 会报最右差异列异常（已用现有两版 poster 复现：最右差异列 164）。
- 真图的 10 张图文件本身（尺寸、alpha、内容 bbox、语音 C、对比度、禁区）尚未到货。

## 未验与风险

- 未跑真车 / 真渲染，只跑现有仓库静帧与合成夹具。
- PNG 解码仅支持 8-bit 非隔行（灰度 / RGB / 灰度+Alpha / RGBA / 调色板）；16-bit、隔行、非 PNG（JPEG/WebP）会在第 1 项判 FAIL 并把后续项记 SKIP。
- 发丝线判定依赖 `--base` 与 `--hairline-y 172`；若真图发丝线不在 y=172 或底图不是同一底板，需要改参数。
- 对比度沿用仓库既有 p95/p50 相对亮度法，不计算局部逐字底；区域给错会直接影响结果。

## 约束遵守

- 只在功能分支 `feat/qa-v040-acceptance-tool` 提交；未碰 `main`。
- 未改冻结值（4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 让位窗等）。
- 未动 `content/entries/**`、`data/`、`llms.txt`；未运行 `scripts/build.mjs`。
- 未创建 `package.json`，保持仓库零依赖约定。
