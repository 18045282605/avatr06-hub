# avatr06-hub

## verify/verify-frames.mjs（SURGE 帧序列校验）

来源：渲染接手包 `surge-render-handoff-source.zip`（sha256 `73ef97115154b9b433d4e4579b14293018870ed3b52aa452fb7d720df06674fb`）内的 `verify/verify-frames.mjs`，**逐字节原样入库**（sha256 `749ba9dcad6fef7a5e8f46c7a86b20e836541c735499576bf2620c1df48ea0ca`，14336 字节）；同包的 `verify/sample-sha256.json` 一并收入作默认抽样对照表。

用途：校验 SURGE 成片 PNG 帧序列（冻结值 `4032×284 / 60fps / 34.20s / 2052 帧`，`frame_00000.png`–`frame_02051.png`）。Node.js ESM、零依赖、跨平台（2026-12-19 本机 Node v22.23.4 实测）。不参与站点构建，不改 `data/` 与 `llms.txt`。

```bash
# 全量验收
node verify/verify-frames.mjs <帧目录> --json verify-result.json

# 只抽 3 帧冒烟（不代替全量验收；可用 --from/--to 指定帧号范围）
node verify/verify-frames.mjs <帧目录> --from 720 --to 722

# 要求抽样帧逐字节复现（默认抽样 SHA 不一致只 WARN，不阻断）
node verify/verify-frames.mjs <帧目录> --strict-sha
```

选项：`--from <帧号>` / `--to <帧号>`（默认 0..2051）、`--json <文件>`、`--strict-sha`、`--samples <文件>`（默认 `verify/sample-sha256.json`）、`--help`。

退出码：`0` PASS（含告警）；`1` FAIL（缺帧/多帧/命名、PNG 尺寸或完整性、时长、抽样帧缺失等）；`2` 参数错误或帧范围非法。部分范围会打印「部分范围冒烟，不代替全量验收」告警。

自检（2026-12-19，仓库内 3 张 4032×284 PNG 重命名为 `frame_00720..00722.png` 作临时冒烟夹具）：

```text
$ node verify/verify-frames.mjs /tmp/vf-smoke --from 720 --to 722
=== SURGE 帧序列校验 ===
帧目录：/tmp/vf-smoke
模式：部分范围冒烟（720..722，不代替全量验收）
冻结值：4032×284 / 60fps / 34.20s / 2052 帧
帧数：3 / 3 PASS（缺 0，超范围 0）
命名与缺帧：PASS（非预期条目 0）
PNG 尺寸与完整性：PASS（已检 3 帧，异常 0）
时长：0.05s（3 / 60），期望 0.05s PASS
抽样帧 SHA256：WARN（对照 1 帧：匹配 0，不一致 1，缺失 0，范围外跳过 4）
  f0720 frame_00720.png  MISMATCH  expected d700bdf46b75d30e… actual 5a7ffb67fd34ae7e…
WARN：当前为部分范围冒烟（720..722，3 帧），不能代替全量 2052 帧验收。
WARN：抽样帧 SHA256 不一致 1 帧（浏览器/字体/系统渲染差异会导致字节不同；对照帧：720）；默认不阻断，如要求逐字节复现请加 --strict-sha
RESULT：PASS（含告警）
$ echo $?
0
```

说明：接手包 `source` 里不含渲染出的 PNG 帧序列；上例用仓库内 4032×284 静帧作结构冒烟，故样本 SHA 与包内参考帧不一致（默认 WARN）。真实全量验收需用渲染输出目录跑第一条命令。
