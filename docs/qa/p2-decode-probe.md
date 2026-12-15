# P2 解码探针 · 取数报告（不是合格判定）

> **定位**：本文只记录一次探针跑出来的**原始数据与环境**，**不是 PASS/FAIL 判定**，不构成「60fps 是否达标」的结论。任何门槛对照仅作参照，判定另行以真车实测为准。

- 日期：2026-12-15
- 探针目的：确认母版视频能否解码、能否上屏、是否 1:1
- 数据来源：一次模拟器探针运行；所有数字按原始日志与原始统计照抄，未改写、未重算
- 结论见 §5（三段）

---

## 1. 环境（原样记录）

| 项 | 值 |
| --- | --- |
| 系统 | Android Automotive 模拟器 API 32 |
| AVD | `surge` |
| `ro.build.type` | `user` |
| `ro.debuggable` | `0`（`adb root` 被拒） |
| 运行 user | **user 0** |
| 显示载体 | **overlay 虚拟屏，displayId 7** |
| 建屏命令 | `settings put global overlay_display_devices 4032x284/120` |
| 取文件路径 | **app 私有目录本地文件** |
| 与冻结值一致的项 | 分辨率、密度、解码器 |
| 与预期不同的项 | 载体（overlay 虚拟屏，非真实副屏）、取文件路径（app 私有目录，非 `/sdcard/Movies`）、user（0，非 10） |

### 1.1 偏差声明

本次**不是** user 10 + 真实副屏 + `/sdcard/Movies` 的组合，而是 **user 0 + overlay 虚拟屏 displayId 7 + app 私有目录本地文件**。分辨率、密度、解码器与冻结值一致，差异只在**载体**与**取文件路径**。

**因此这组数据不构成真车副屏通路的数据**，不能用来推断真车副屏的解码与呈现表现。

---

## 2. 输入核对

| 项 | 大小 | sha256 | 备注 |
| --- | ---: | --- | --- |
| 母版 | 7,875,462 B | `34826386eac70bae747ce24b58ca65336c84abeffeac2613d53a1aefc35e11b0` | 设备上三处副本与该哈希一致 |
| APK（重签后） | 1,389,304 B | `47884f0b78af56e6ba2b847284705fcde2214f139e9e8492463c2f75bd8894f2` | 因签名变更，先 uninstall 再安装 |

---

## 3. 日志原文（照抄，未改写）

```
P0_SIGNAL_PROBE CODEC #1 name=c2.goldfish.h264.decoder hw=true swOnly=false width=[96, 4096] height=[96, 4096] fps@4032x284=[1.0, 457.14285714285717] supports4032x284=true
P0_SIGNAL_PROBE CODEC #2 name=c2.android.avc.decoder hw=false width=[2, 4080] fps@4032x284=[2.204585537918871E-4, 433.4391534391534] supports4032x284=true
P0_SIGNAL_PROBE CODEC #3 name=OMX.google.h264.decoder hw=false width=[2, 4080] supports4032x284=true
P0_SIGNAL_PROBE VIDEO track mime=video/avc width=4032 height=284 fps=60 durationUs=34200000 decoder=c2.goldfish.h264.decoder hw=true
P0_SIGNAL_PROBE VIDEO surface=4032x284
P0_SIGNAL_PROBE VIDEO size=4032x284 surface=4032x284
P0_SIGNAL_PROBE VIDEO preparedMs=88 video=4032x284
P0_SIGNAL_PROBE VIDEO firstFrameMs=879
```

---

## 4. 帧时间

- 层：`SurfaceView[com.avatr.hub.p0/com.avatr.hub.p0.HubActivity](BLAST)#0`
- 采样窗：68.7 s，2046 帧

| 指标 | 实测 | 手册门槛 |
| --- | ---: | --- |
| p95 呈现间隔 | 47.97 ms | — |
| >16.7 ms 占比 | 99.951% | ≤1% |
| 最大连续掉帧 | 1861 帧 | 不允许 ≥3 |
| ≥50 ms 帧数 | 82 | 0 |
| avg / min / max | 35.27 / 3.51 / 246.57 ms | — |

备注：以上数字按原始统计照抄；帧数、时长与 avg 三者**自洽**——2046 帧 / 72,133.6 ms 得平均间隔 35.25 ms，与记录的 avg 35.27 ms 一致（差 0.02 ms 来自首帧），avg 换算 28.35 fps，与「软解跑不满 60」自洽。门槛列取自 `docs/plan/p2-dynamic-lightfield.md` §3.2（门槛 A · 呈现间隔），**仅作对照，不作判定**。

---

## 5. 结论

1. 通路成立：能解码、能上屏、1:1、无 VIDEO ERROR、firstFrameMs 有值。

2. 性能不成立，但**不作数**：解码器是 `c2.goldfish`，日志的 `hw=true` 是模拟器假象，实际为宿主软解；这组数只证明「软解跑不满 60fps」，不能推断真车。

3. 60fps 结论仍需真车实测；本报告不构成 PASS/FAIL。

---

## 6. 环境坑（供真车部署复用）

- APK 未声明 `android.permission.INTERNET`，HTTP 取流全部失败（`NuCachedSource2: source returned error -1`），只能走文件路径。
- mediaserver 读不了 `/data/local/tmp`（`avc: denied ... shell_data_file`），文件必须落在 app 私有目录。
- user 10 无外部存储（`/storage/emulated/` 下只有 0 和 obb），`/sdcard/Movies` 对 user-10 app 不可见。
- `com.android.emulator.multidisplay` 只对前台 user 10 生效，切 user 0 后静默失效。

---

## 7. 产物清单

| 文件 | 大小 | sha256 | 位置 |
| --- | ---: | --- | --- |
| `p2-video-frame.png`（截图） | 381,459 B | `54ac549a44b018e9ce7832a5113d6e5a6cc6938a61e753b4aa8d3ac9a3474b2c` | 探针机 `out/`，未入库 |
| `p2-sf-raw.txt`（原始逐帧） | 328,380 B | — | 探针机 `out/`，未入库 |
| `p2-sf-stats.txt`（统计） | 236 B | — | 探针机 `out/`，未入库 |
| `p2-video-logcat.txt`（日志原文） | 2,155 B | — | 探针机 `out/`，未入库 |
