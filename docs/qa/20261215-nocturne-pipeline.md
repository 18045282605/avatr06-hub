# NOCTURNE 840 帧自渲染 + 逐像素 ΔE 复跑（2026-12-15）

一句话结论：**840 帧在 Linux + Chrome 157 + Noto Sans SC 上完整渲出、无缺帧、尺寸全对**；与母版做 CIEDE2000 比对得到 **max 70.68 / p95 2.58 / mean 1.15**，149/150 抽样帧的「单帧 max」超过工具建议阈值 2.0 —— 但超阈像素占比 0.02%–0.04%，且全部落在文字笔画边缘与暖色点光源的 4:2:0 色度上，不是内容差异。

## 1. 环境与版本

| 项 | 版本 / 标识 | 来源 |
| --- | --- | --- |
| 系统 | Debian 13（容器，用户 trae，非 root） | `whoami` / `id -u`=1000 |
| Node | v22.23.4 | `node -v`（满足脚本全局 WebSocket/fetch 要求） |
| 浏览器 | Google Chrome 157.0.8103.38 | `/opt/google/chrome/chrome --version` |
| ffmpeg / ffprobe | 7.1.5-0+deb13u1 | `ffmpeg -version` |
| 中文字体 | Noto Sans SC（variable，17,772,300 B）<br>sha256 `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`<br>来源 `https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf` | 装到 `~/.fonts/` 后 `fc-match "Noto Sans SC"` → `NotoSansSC.ttf` |
| 验证工具 | pixel-diff 0.1.0，sha256 `8a9bec0eda408c68e938274a307f884f4fffb21f3357d2ea776d09ce5fcbc24a` | 取自共享盘 `verify-tool/`，与任务给的摘要一致 |
| 仓库 | `https://github.com/18045282605/avatr06-hub.git` @ `588f649`（`feat(hmi): add nav/light data-routing spec; rebuild data index`） | `git log --oneline -1` |

注：`/usr/local/bin/chromium`、`google-chrome` 都是沙箱的 `trae-browser` 包装脚本，不接受 Chrome 启动参数（报 `Browser entrypoint accepts URLs/files, not Chrome launch flags`）。真正可用的二进制是 `/opt/google/chrome/chrome`，通过 `EDGE_PATH` 指过去。

## 2. 渲染 840 帧

```bash
cd repo
EDGE_PATH=/opt/google/chrome/chrome node render/capture-film.mjs \
  --page nocturne-film.html --all --from 0 --to 14 --out out/nocturne-frames
```

- `--probe` 先过：`INIT {"wide600":81.1,"norm600":66.6,"wide300":79.7,"cjk":100,"letterSpacing":true,"cell":127,"camEnd":11717,"strips":11,"masts":11,"mid":21}`
  - `wide600/norm600 = 81.1/66.6 = 1.2178`，与 Windows 侧记录的 81.1 / 66.6 逐位一致 → Saira 变量字体（wdth 125% / 100%）在 Linux 上渲染结果与渲染机相同。
  - `cjk=100` → 中文按 1 em = 100 px 命中 Noto Sans SC，未回落。
- 输出：**840 张，`frame_00000.png` – `frame_00839.png`，缺失 0**；逐张 IHDR 校验 **4032×284**（抽 f0 / f420 / f839）。
- 耗时 156.4s（0.186 s/frame），目录 1.3 GB（黑场 22 KB/张，满细节 1.5 MB/张）。
- 实际路径：`/tmp/nocturne/repo/out/nocturne-frames`（临时，已清理，见 §6）。

## 3. 逐像素 ΔE

```bash
# 母版解码（与工具的 --video 分支走同一条 ffmpeg→PNG 链路）
ffmpeg -i content/files/remote-screen/20261214/nocturne-master-4032x284.mp4 \
  -fps_mode passthrough -start_number 0 /tmp/nocturne/dec/frame_%05d.png   # 840 帧 / 546 MB / 21.3 s

node scripts/verify/pixel-diff.mjs \
  --frames out/nocturne-frames --decoded-dir /tmp/nocturne/dec \
  --step 10 --transition 564-636 --out out/pixel-diff/nocturne
```

抽样口径：f0–f839，每 10 帧取 1，**转场段 f564–636 全量**（NOCTURNE 的夜→晓区间；工具默认的 `1240-1430` 是 SURGE 2052 帧片的区间，对 840 帧片超出范围）。计划 150 帧，实际比对 150 帧，两侧缺失各 0。

| 指标 | 值 |
| --- | --- |
| 全局 max ΔE | **70.6822**（f400） |
| 全局 p95 ΔE | **2.58** |
| 全局 mean ΔE | **1.1543** |
| 比较帧数 | 150 |
| 超阈值帧（阈值 2.0，工具建议值、未冻结） | **149 / 150** |
| 唯一达标帧 | f0（全黑，ΔE = 0） |
| 退出码 | 1（存在超阈值帧） |

最差 10 帧（按单帧 max）：

| 帧号 | max ΔE | p95 | mean |
| --- | --- | --- | --- |
| f400 | 70.6822 | 2.47 | 1.0841 |
| f470 | 68.3549 | 2.48 | 1.1095 |
| f410 | 68.1482 | 2.48 | 1.1078 |
| f490 | 67.2685 | 2.55 | 1.1254 |
| f440 | 67.2392 | 2.51 | 1.1221 |
| f390 | 67.1430 | 2.47 | 1.0953 |
| f550 | 66.8168 | 2.46 | 1.0993 |
| f500 | 65.9047 | 2.20 | 1.0177 |
| f420 | 65.2115 | 2.48 | 1.1052 |
| f520 | 65.1563 | 2.38 | 1.0864 |

完整报告：[20261215-nocturne-e03.pixel-diff.md](20261215-nocturne-e03.pixel-diff.md) / [.json](20261215-nocturne-e03.pixel-diff.json)。

### 3.1 高 ΔE 的像素在哪（自写像素级定位，不替代工具结论）

| 帧 | mean ΔE | ΔE>5 | ΔE>10 | ΔE>20 | 最大 ΔE 像素 | 参考 PNG | 解码帧 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| f400 | 1.08 | 5,585 | 999 | 185 | (2054,158) | rgb(203,206,213) 文字白 | rgb(22,26,34) 背景 |
| f420 | 1.11 | 5,843 | 1,320 | 459 | (1965,53) | rgb(202,206,214) | rgb(38,43,56) |
| f660 | 1.23 | 11,135 | 1,534 | 344 | (1976,78) | rgb(221,213,210) | rgb(74,69,102) |
| f839 | 0.00 | 0 | 0 | 0 | — | 纯黑 | 纯黑 |

- 全画幅 1,145,088 像素，ΔE>20 的只有 185–459 个（0.016%–0.040%），坐标集中在 x≈1965–2054、y≈53–158，即 `77`/`06:12` 与 `km/h` 的笔画边缘 —— 一侧是白字、另一侧是暗背景，属 1px 抗锯齿 + 4:2:0 色度下采样的典型边界误差。
- 6 帧目检（f84/f100/f210/f240/f400/f660）与母版逐格对齐：构图、建筑、雨丝、光弧、文字位置、中文副标字形全部一致；唯一可见差别是解码侧略软（chroma）。对照图见 [20261215-nocturne-e03.f400-ref-vs-decoded.png](20261215-nocturne-e03.f400-ref-vs-decoded.png)（上=渲染 PNG，下=mp4 解码）。
- 中文副标带（y168–212）单独统计：mean ΔE 1.08–1.70，两侧 ink 像素数 2766/3076、1598/1869、5773/5734 —— 字形与位置一致，不存在字体替换或豆腐块。

结论口径：**工具按「单帧 max > 2」判 FAIL 成立**，但该阈值是工具标注的 `suggested-unconfirmed`（E-03 原文只有「ΔE 在阈值内」，没有冻结数值）。用分布看，本片是「均值 1.15、p95 2.58、离群点全在文字边缘」的编码级差异，不具备内容级偏差特征。

## 4. 卡点（原样）

`--video` 分支直接跑会失败：

```
ERROR ffmpeg 退出码 244：[AVFilterGraph @ 0x5575aa3d3380] Error initializing filters
Error opening output file /tmp/pixel-diff-YYkWuf/frame_%05d.png.
Error opening output files: Cannot allocate memory
```

根因定位：工具把抽样帧号拼成一个 `select=eq(n\,0)+eq(n\,10)+…` 表达式（pixel-diff.mjs:280-288），ffmpeg 的表达式解析器扛不住长表达式。定界实验（同一母版、同一组参数）：

| `eq(n,·)` 项数 | 结果 |
| --- | --- |
| 3 | 正常，输出 3 帧 |
| 60 | 正常，输出 60 帧 |
| 100 | 正常，输出 100 帧 |
| 120 | `[Parsed_select_0] Error while parsing expression ...` → `Cannot allocate memory`，0 帧 |
| 150（本次实际计划） | 同上，0 帧 |

→ 建议修法：分片抽帧（每 ≤100 项一批）或改用 `select='not(mod(n,10))+between(n,564,636)'` + 帧号重映射。本报告未改动工具，改用其自带的 `--decoded-dir` 通道（`pixel-diff.mjs:721-725`）喂等价的 ffmpeg 解码帧：PNG 解码、Lab 转换、CIEDE2000、直方图 p95、阈值判定全部是同一条代码路径，只有「帧怎么落盘」不同，且两侧帧号一一对应（840 帧顺序导出，0–839）。

## 5. 与上次「只能用户跑」的差别

上次的 6 条用户决策里，第 3 条（编码机 ffmpeg 版本）之外的执行类缺口，本轮在沙箱里补上了：Chromium 用 `/opt/google/chrome/chrome`、中文字体装 Google Fonts 的 Noto Sans SC、840 帧与 ΔE 都实跑。仍留在用户侧的只剩：编码机 ffmpeg 版本号（母版字节不可复现）、远端屏实机播放、封面选帧、TY-04 阈值取 10:1 还是 12:1、以及是否把 NOCTURNE 对齐到 SURGE 的 34.2s/2052。

## 6. 清理

- 已删除：`/tmp/nocturne/repo/out/nocturne-frames`（840 帧 PNG，1.3 GB）、`/tmp/nocturne/dec`（840 帧解码，546 MB）、对照裁图临时文件。
- 保留：本报告 + pixel-diff 的 MD/JSON + 1 张对照图（合计约 550 KB）。
