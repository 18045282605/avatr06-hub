# 20261215 · 新增远端屏副屏截图审计工具 shot-audit

## 改了什么

新增 3 个文件，未改动仓库里任何已有文件；`data/`、`llms.txt`、构建脚本均未动；未 commit、未 push。

| 文件 | 说明 |
| --- | --- |
| `scripts/verify/shot-audit.mjs` | 零依赖 Node ESM 截图审计工具 |
| `scripts/verify/README-shot-audit.md` | 用法、口径、阈值与已知局限 |
| `docs/changes/20261215-shot-audit.md` | 本文件 |

测试产物写在 `out/`（`.gitignore` 已忽略），包括合成夹具与逐张报告。

## 工具做什么

把「远端屏副屏截图」变成可复算的数字结论，直接给 PASS / FAIL：

1. 实际尺寸，是否等于 4032×284；不等直接报错退出（2）。
2. 四边黑边：逐行/逐列扫描，给出每条边连续纯黑/近黑的像素厚度；四角 3×3 均值。
3. 全图 ink 包围盒：min/max x、min/max y、ink 像素占比；核对是否落在 y48–236。
4. 三条保留区（车速块、左下条、上下系统带，共 4 个矩形）的 ink 占比、区域最大 luma、四边越界情况。
5. 给 `--ref` 时逐像素比 ΔRGB：max、mean、差异像素占比，并输出差异图 PNG。

输出固定文件名：`<out>.md`、`<out>.json`、`<out>-diff-x16.png`（仅参考图模式）。

## 阈值来源

| 阈值 | 默认 | 来源 |
| --- | --- | --- |
| 黑边 luma | ≤ 4 | 任务给定「默认 luma ≤ 4 视为黑」 |
| 内容带 | y48–236 | `render/surge/core.js`：「系统带 y 0–48 与 236–284 不可覆盖，内容全部收在 y 48–236」 |
| 保留区矩形 | speed 0,48,1042,236；left-bottom 0,200,600,236；top-band 0,0,4031,47；bottom-band 0,237,4031,283 | 任务给定口径，可用 `--region` 覆盖 |
| ink luma | > 24 | 建议值。8-bit 下 ≤4 为黑边；仓库真实渲染图背景/辉光实测到 luma 19 左右，取 24 避免把背景算成内容 |
| 保留区允许侵入率 | 0 | 建议值。保留区语义是「不可被内容占用」，默认零容忍 |
| 越界单侧 ink 下限 | 0 | 建议值。内外两侧 1px 线都有 ink 即算越界 |
| 差异像素 ΔRGB | > 8 | 建议值。仓库内没有冻结数值 |
| 差异像素占比上限 | 1% | 建议值 |
| max ΔRGB 上限 | 32 | 建议值 |
| 差异图增益 | ×16 | 建议值；与仓库既有 `diff-x16.png` 命名口径一致 |

报告和 JSON 里逐项标注 `default-suggestion` / `user`，并写明「默认值为建议值」。

## 合成夹具

夹具由 `/tmp` 下的一次性脚本生成，PNG 用工具自身的 `encodePng` 写出：

- 背景：4032×284 深色渐变，luma 约 6–11（低于 ink 阈值 24、高于黑边阈值 4，所以不会被判黑边或 ink）。
- 内容：三块亮块，均在 y48–236 内，且避开三块保留区。
- ① `clean.png`：干净满屏。
- ② `left-40.png`：整幅右移 40px，左侧 40px 纯黑。
- ③ `top-bottom-10.png`：上下各压 10px 纯黑，内容不动。
- ④ `content-down-20.png`：背景满幅，亮块整体下移 20px。
- ⑤ `ref-different.png`：在 clean 基础上把右下大块（x3000–3800、y150–230）改成纯黑，作为参考图。
- 额外 `clean-16bit.png`：同一画面的 16-bit RGB PNG，用来验证 16-bit 降位。

## 逐张输出

### ① 干净满屏

```bash
node scripts/verify/shot-audit.mjs \
  --input out/shot-audit-fixtures/clean.png \
  --out out/shot-audit-tests/clean
```

```text
PASS  images=1  edge=ok  ink=ok  reserved=ok
  clean.png: 4032×284  ink 10.265%  edges 0/0/0/0  PASS
exit=0
```

| 项 | 数值 |
| --- | --- |
| 尺寸 | 4032×284 |
| 黑边厚度 上/下/左/右 | 0 / 0 / 0 / 0 px |
| 四角 3×3 均值 左上/右上/左下/右下 | 6 / 6 / 10.94 / 10.94 |
| ink 像素 / 占比 | 117,543 / 10.265% |
| ink bbox | x 1200–3800，y 60–230 |
| 是否在 y48–236 | 是 |
| 保留区 4 块 | 均为 0 px / 0.000% / max luma 7–10.94 / 无越界 / PASS |
| 结论 | **PASS** |

### ② 左边 40px 黑边

```bash
node scripts/verify/shot-audit.mjs \
  --input out/shot-audit-fixtures/left-40.png \
  --out out/shot-audit-tests/left-40
```

```text
FAIL  images=1  edge=bad  ink=ok  reserved=ok
  left-40.png: 4032×284  ink 10.265%  edges 0/0/40/0  FAIL
exit=1
```

| 项 | 数值 |
| --- | --- |
| 黑边厚度 上/下/左/右 | 0 / 0 / **40** / 0 px |
| 四角 3×3 均值 左上/右上/左下/右下 | 0 / 6 / 0 / 10.94 |
| ink 像素 / 占比 | 117,543 / 10.265% |
| ink bbox | x 1240–3840，y 60–230（随整体右移 40） |
| 保留区 | 4 块均 PASS |
| 失败项 | 四边黑边厚度 > 0：left=40px |
| 结论 | **FAIL** |

### ③ 上下各 10px 黑边

```bash
node scripts/verify/shot-audit.mjs \
  --input out/shot-audit-fixtures/top-bottom-10.png \
  --out out/shot-audit-tests/top-bottom-10
```

```text
FAIL  images=1  edge=bad  ink=ok  reserved=ok
  top-bottom-10.png: 4032×284  ink 10.265%  edges 10/10/0/0  FAIL
exit=1
```

| 项 | 数值 |
| --- | --- |
| 黑边厚度 上/下/左/右 | **10 / 10** / 0 / 0 px |
| 四角 3×3 均值 | 0 / 0 / 0 / 0 |
| ink 像素 / 占比 | 117,543 / 10.265% |
| ink bbox | x 1200–3800，y 60–230 |
| 保留区 | 4 块均 PASS |
| 失败项 | 四边黑边厚度 > 0：top=10px / bottom=10px |
| 结论 | **FAIL** |

### ④ 内容整体下移 20px

```bash
node scripts/verify/shot-audit.mjs \
  --input out/shot-audit-fixtures/content-down-20.png \
  --out out/shot-audit-tests/content-down-20
```

```text
FAIL  images=1  edge=ok  ink=bad  reserved=bad
  content-down-20.png: 4032×284  ink 10.265%  edges 0/0/0/0  FAIL
exit=1
```

| 项 | 数值 |
| --- | --- |
| 黑边厚度 | 0 / 0 / 0 / 0 px |
| ink 像素 / 占比 | 117,543 / 10.265% |
| ink bbox | x 1200–3800，**y 80–250** |
| 是否在 y48–236 | **否** |
| 底部系统带 | 11,214 px / 5.918% / max luma 242.09 / 越界边 top / FAIL |
| 车速块、左下条、顶部系统带 | 均 0 px / PASS |
| 失败项 | ink bbox 超出内容带；底部系统带侵入 5.918%；底部系统带 top 越界 |
| 结论 | **FAIL** |

### ⑤ 不同参考图触发差异

```bash
node scripts/verify/shot-audit.mjs \
  --input out/shot-audit-fixtures/clean.png \
  --ref out/shot-audit-fixtures/ref-different.png \
  --out out/shot-audit-tests/diff-ref
```

```text
FAIL  images=1  edge=ok  ink=ok  reserved=ok  diff=bad
  clean.png: 4032×284  ink 10.265%  edges 0/0/0/0  FAIL
exit=1
```

| 项 | 数值 |
| --- | --- |
| 黑边 / ink / 保留区 | 全部 PASS |
| max ΔRGB | 255 |
| mean ΔRGB | 14.4484 |
| 差异像素数 / 占比 | 64,881 / 5.666% |
| 差异像素判定阈值 | ΔRGB > 8 |
| 失败项 | 差异像素占比 5.666% > 1%；max ΔRGB 255 > 32 |
| 差异图 | `out/shot-audit-tests/diff-ref-diff-x16.png`（4032×284） |
| 结论 | **FAIL** |

同图自比作为对照：`diff-self` 输出 max ΔRGB 0、mean 0、差异占比 0，退出码 0。

### 额外：16-bit RGB

```bash
node scripts/verify/shot-audit.mjs \
  --input out/shot-audit-fixtures/clean-16bit.png \
  --out out/shot-audit-tests/clean-16bit
```

```text
PASS  images=1  edge=ok  ink=ok  reserved=ok
  clean-16bit.png: 4032×284  ink 10.265%  edges 0/0/0/0  PASS
exit=0
```

16-bit 夹具的 ink 像素数、bbox、四角均值与 8-bit 版本完全一致，说明降位路径没有错算。另用同画面的 16-bit RGBA 夹具复跑，同样 PASS，数值一致。

另用 37×13 小图逐行轮流使用 PNG 行过滤器 0–4，解码结果与原始像素逐字节对拍，0 字节差异。

## 真实图

线上地址在当前沙箱里取不到（`fetch failed`，网络受限），因此使用仓库内已有的真实 PNG（任务允许「仓库或线上的一张真实图」）：

`content/files/remote-screen/20261214/surge-v6-composite-poster-4032x284.png`（RGBA，4032×284，1.4 MB）。

```bash
node scripts/verify/shot-audit.mjs \
  --input content/files/remote-screen/20261214/surge-v6-composite-poster-4032x284.png \
  --out out/shot-audit-real
```

```text
FAIL  images=1  edge=bad  ink=bad  reserved=bad
  surge-v6-composite-poster-4032x284.png: 4032×284  ink 39.165%  edges 13/23/0/0  FAIL
exit=1
```

| 项 | 数值 |
| --- | --- |
| 尺寸 | 4032×284 |
| 黑边厚度 上/下/左/右 | **13 / 23** / 0 / 0 px |
| 四角 3×3 均值 左上/右上/左下/右下 | 1.07 / 1.26 / 0.39 / 0.59 |
| ink 像素 / 占比 | 448,476 / 39.165% |
| ink bbox | x 62–4031，y 13–260 |
| 是否在 y48–236 | **否** |
| 车速块 | 79,036 px / 40.094% / max luma 245.07 / 越界 right、bottom |
| 左下条 | 55 px / 0.247% / max luma 235 / 越界 top、bottom |
| 顶部系统带 | 1,773 px / 0.916% / max luma 185.63 / 无越界 |
| 底部系统带 | 2,441 px / 1.288% / max luma 235 / 越界 top |
| 结论 | **FAIL** |

这张图是「合成海报」，画布外围有纯黑留边（上 13px、下 23px），内容带上下都溢出，且左段车速区被大量内容占用；按当前口径判 FAIL 是符合数值的。若要把它当作「允许辉光/允许系统指示器」的样本复跑，可放宽 `--ink-threshold`、`--max-intrusion`，或用 `--region` 改矩形；工具不会替用户猜意图。

另跑了一张仓库真实渲染图作对照：

`content/files/remote-screen/20261213/remote-screen-p-gear-v3-render-4032x284.png`

```text
FAIL  images=1  edge=ok  ink=ok  reserved=bad
  remote-screen-p-gear-v3-render-4032x284.png: 4032×284  ink 1.666%  edges 0/0/0/0  FAIL
exit=1
```

| 项 | 数值 |
| --- | --- |
| 黑边 | 0 / 0 / 0 / 0 px |
| 四角 3×3 均值 | 0 / 0 / 0 / 0 |
| ink 像素 / 占比 | 19,080 / 1.666% |
| ink bbox | x 136–3587，y 102–199 |
| 车速块 | 5,907 px / 2.997% / max luma 255 / 无越界 / FAIL |
| 左下条、上下系统带 | 均 0 px / PASS |
| 结论 | **FAIL**（仅车速块侵入） |

这张图说明 ink 阈值 24 的效果：底部系统带背景 luma 最高 19.36，没有被误判成内容；唯一失败项是车速块里确实有 2.997% 的亮像素。

## 参数 / 文件错误路径

| 输入 | 输出 | 退出码 |
| --- | --- | --- |
| 100×50 PNG | `ERROR 尺寸不符：shot-wrong-size.png 实际 100×50，期望 4032×284` | 2 |
| 灰度 PNG（颜色类型 0） | `ERROR shot-gray.png 为颜色类型 0（灰度），仅支持 RGB(2) / RGBA(6)` | 2 |
| 非 PNG 文件 | `ERROR notpng.png 不是合法的 PNG 文件` | 2 |
| 不存在的文件 | `ERROR --input 文件不存在：/tmp/nope.png` | 2 |
| 参考图尺寸不一致 | `ERROR 参考图尺寸不一致：参考 100×50，截图 4032×284；必须同尺寸才能逐像素比` | 2 |
| 多张 `--input` + `--ref` | `ERROR 多张 --input 时不能使用 --ref（参考图只能对应单张截图）` | 2 |

## 与任务字面要求的一处取舍

任务写「输出一张 16× 放大的差异图 PNG」。16× **空间**放大在 4032×284 上会得到 64512×4544（约 2.93 亿像素），单张 RGB 原始数据约 880 MB，不适合零依赖脚本常规运行；仓库既有 `remote-screen-p-gear-v3-diff-x16.png` 也是 4032×284，说明 `x16` 在本仓库指差异增益。因此实现为 **ΔRGB × 16 的亮度增益**，输出仍是 4032×284，README 与 JSON 都明确标注「不是空间放大」。`--diff-gain` 可改增益。

## 已知局限

- 黑边按「整行/整列全黑」判定；纯黑画风会被判黑边，内容贴边但只有个别亮像素则不会被判黑边。
- 四角 3×3 均值只给数值，不单独判 FAIL。
- 保留区越界只看边界两侧 1px 线，不追踪形状；细线斜穿边界可能只命中部分边。
- ink 阈值对暗底低亮装饰敏感；辉光、渐变、OEM 系统指示器都可能被算成 ink。
- ΔRGB 是通道最大绝对差，不做 Lab / gamma 感知均匀化，与 `pixel-diff.mjs` 的 ΔE 口径不同。
- 不读 ICC / HDR，alpha 忽略；不支持灰度、调色板、隔行 PNG。
- 不校验 PNG chunk CRC。
- 差异图是增益伪彩图，不是空间放大。

## 复跑

```bash
node scripts/verify/shot-audit.mjs --input <shot.png> --out out/shot-audit
node scripts/verify/shot-audit.mjs --input <shot.png> --ref <poster.png> --out out/shot-audit
node scripts/verify/shot-audit.mjs --input <shot.png> --json
```

完整报告：

- `out/shot-audit-tests/clean.md`
- `out/shot-audit-tests/left-40.md`
- `out/shot-audit-tests/top-bottom-10.md`
- `out/shot-audit-tests/content-down-20.md`
- `out/shot-audit-tests/clean-16bit.md`
- `out/shot-audit-tests/clean-16bit-rgba.md`
- `out/shot-audit-tests/diff-ref.md`
- `out/shot-audit-tests/diff-self.md`
- `out/shot-audit-real.md`
- `out/shot-audit-real2.md`
