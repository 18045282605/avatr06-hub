# scripts/verify/shot-audit.mjs

## 用途

审计「远端屏副屏截图」，把尺寸、黑边、内容带、保留区侵入、与参考图的像素差变成可复算的数值，直接给出 PASS / FAIL，不需要人盯着图看。

纯 Node ESM，零 npm 依赖：PNG 解码与差异图编码都用 `node:zlib` 自己做。脚本不参与 `scripts/build.mjs`，不影响站点构建与导出。

## 用法

```bash
node scripts/verify/shot-audit.mjs --input shot.png --out out/shot-audit
node scripts/verify/shot-audit.mjs --input shot.png --ref poster.png --json
node scripts/verify/shot-audit.mjs --input a.png --input b.png --out out/shot-audit
```

多张 `--input` 会写进同一份报告；多张时不能用 `--ref`（参考图只能对应单张截图）。

## 参数

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `--input <file>` | 必填 | 待审计 PNG，可重复 |
| `--ref <file>` | 无 | 可选参考图，与单张截图逐像素比 ΔRGB |
| `--out <base>` | `out/shot-audit` | 输出基名；写出 `<base>.md`、`<base>.json`，有 `--ref` 时另写 `<base>-diff-x16.png` |
| `--json` | 关 | 把完整 JSON 打印到 stdout（文件仍写出） |
| `--size <WxH>` | `4032x284` | 期望尺寸；实际不等直接报错退出（退出码 2） |
| `--black-threshold <n>` | `4` | 黑边判定：luma ≤ n 视为黑 |
| `--ink-threshold <n>` | `24` | ink 判定：luma > n 视为 ink |
| `--band <top>-<bottom>` | `48-236` | 内容带上下沿 |
| `--max-intrusion <ratio>` | `0` | 保留区允许的 ink 占比上限，0–1 |
| `--crossing-min-ink <n>` | `0` | 判定「越界」所需的单侧 ink 像素下限 |
| `--region <id=x0,y0,x1,y1>` | 见下 | 覆盖保留区矩形，可重复 |
| `--diff-pixel-threshold <n>` | `8` | 单像素 ΔRGB > n 才算差异像素 |
| `--max-diff-ratio <ratio>` | `0.01` | 允许的差异像素占比上限 |
| `--max-diff-delta <n>` | `32` | 允许的 max ΔRGB 上限 |
| `--diff-gain <n>` | `16` | 差异图亮度增益 |
| `-h` / `--help` | — | 帮助 |

**所有阈值的默认值都是工具建议值，不是仓库内已冻结的验收标准。** 报告与 JSON 里会以 `default-suggestion` / `user` 标注来源，并写明「默认值为建议值」。

## 保留区

矩形坐标含端点，默认值：

| id | 名称 | x0,y0,x1,y1 |
| --- | --- | --- |
| `speed` | 车速块 | 0,48,1042,236 |
| `left-bottom` | 左下条 | 0,200,600,236 |
| `top-band` | 顶部系统带 | 0,0,4031,47 |
| `bottom-band` | 底部系统带 | 0,237,4031,283 |

`top-band` / `bottom-band` 的宽度随 `--size` 走（`width-1`）；`speed` / `left-bottom` 保持上表固定值，换分辨率时请用 `--region` 覆盖。覆盖示例：

```bash
node scripts/verify/shot-audit.mjs --input shot.png --region speed=0,48,1208,236
```

## 输出与判定

固定写出两份文件：

- `<base>.md`：Markdown 摘要，含总表与每张图的逐项数值。
- `<base>.json`：全部逐项数值、阈值、保留区矩形、失败原因、命令与耗时。
- `<base>-diff-x<gain>.png`：仅 `--ref` 时输出，默认 `-diff-x16.png`。

逐项口径：

1. **尺寸**：实际宽高 vs 期望；不等直接报错退出（2），不进入后续检查。
2. **四边黑边**：从画面外沿向内逐行/逐列扫描；整行或整列所有像素 luma ≤ `black-threshold` 才算 1px，遇到任一非黑像素即停。四条边的厚度 > 0 即 FAIL。另给四角 3×3 区域的平均 luma（仅数值，不单独判 FAIL）。
3. **ink 包围盒**：luma > `ink-threshold` 的像素计入 ink；输出 min/max x、min/max y、ink 像素数与占全图比例。包围盒 y 必须落在 `--band` 内，否则 FAIL；没有 ink 也 FAIL。
4. **保留区**：每个矩形输出 ink 像素数、占比、区域最大 luma；四边各取「内侧 1px 线」和「外侧 1px 线」，两侧 ink 数都 > `--crossing-min-ink` 就记该边越界。区域 ink 占比 > `--max-intrusion` 或存在越界边即 FAIL。贴画面外沿的一侧没有外侧线，不参与越界判定。
5. **参考图差异**：尺寸必须与截图一致，否则报错退出（2）。ΔRGB 取 `max(|ΔR|, |ΔG|, |ΔB|)`；输出 max ΔRGB、mean ΔRGB、差异像素数/占比。差异像素占比 > `--max-diff-ratio` 或 max ΔRGB > `--max-diff-delta` 即 FAIL。差异图是 `ΔRGB × --diff-gain` 的红色伪彩图，**16× 指亮度增益，不是空间放大**；与仓库既有 `diff-x16.png` 的命名口径一致。

## 退出码

| 码 | 含义 |
| --- | --- |
| `0` | 全部检查通过 |
| `1` | 至少一个 FAIL 项 |
| `2` | 参数 / 文件错误：缺参数、尺寸不符、PNG 不支持、参考图尺寸不一致等 |

## PNG 支持

- 支持 8-bit / 16-bit、非隔行、RGB(2) / RGBA(6)。
- 16-bit 取高字节降到 8-bit（等价 `>> 8`）；alpha 忽略。
- 灰度(0)、灰度+Alpha(4)、调色板(3)、隔行 PNG 明确报错，不静默错算。
- 不读 ICC / 色彩配置，按 sRGB 8-bit 直接算 Rec.709 luma：`0.2126R + 0.7152G + 0.0722B`。
- 不校验 PNG chunk CRC（解码结果以 zlib 与行过滤器为准）。

## 默认值来源

- 内容带 `y 48–236`：`render/surge/core.js` 注明「系统带 y 0–48 与 236–284 不可覆盖，内容全部收在 y 48–236」。
- 保留区矩形：按本次审计任务给定的口径（车速块、左下条、上下系统带）。
- `ink-threshold=24`：8-bit luma 下 ≤4 为黑边；仓库里的真实渲染图背景/辉光实测可到 luma 19 左右，取 24 可避免把背景算成内容。该值仍是建议值。
- 其余阈值：仓库内没有冻结数值，默认值只是工具建议值。

## 已验证

- 合成夹具：干净满屏 PASS；左边 40px 黑边报 left=40；上下各 10px 黑边报 top=10 / bottom=10；内容下移 20px 报 ink bbox 超出 y48–236、底部系统带侵入；不同参考图触发差异 FAIL；同图自比差异 PASS。
- 16-bit RGB 与 16-bit RGBA 夹具、真实 RGBA 截图均可解码，数值与 8-bit 版本一致。
- PNG 行过滤器 0–4 合成对拍：解码结果与原始像素逐字节一致（0 字节差异）。
- 尺寸不符、灰度 PNG、非 PNG、参考图尺寸不一致均以退出码 2 明确报错。
- 详细数字与命令见 `docs/changes/20261215-shot-audit.md`。

## 已知局限

- 黑边按「整行/整列全黑」判定。内容贴边但只有个别亮像素时不会算黑边；纯黑画风（设计上就是 0–4 luma）的整块背景会被判成黑边。
- 四角 3×3 均值只给数值，没有单独阈值；角落黑边由四边厚度覆盖。
- 保留区越界只看边界两侧 1px 线，不追踪形状；细线斜穿边界时可能只在部分边命中。
- ink 阈值对「暗底 + 低亮装饰」敏感；辉光、渐变、OEM 系统指示器都可能被算成 ink，必要时用 `--ink-threshold` / `--max-intrusion` / `--region` 调整。
- ΔRGB 是通道最大绝对差，不做 gamma / Lab 感知均匀化；与 `pixel-diff.mjs` 的 ΔE 口径不同。
- 不识别 alpha 合成后的最终显示效果，也不处理 ICC / HDR。
- 差异图是亮度增益伪彩图，不是空间放大；16× 空间放大会产生 64512×4544 的巨图，未采用。
