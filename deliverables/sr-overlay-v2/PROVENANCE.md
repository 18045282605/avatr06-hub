# deliverables/sr-overlay-v2 · 出处与接管说明

## 1. 来源

| 项 | 值 |
| --- | --- |
| 源仓库 | `avatr06-hub` |
| 源分支 | `trae/agent-1ea65f687bd53c01`（临时 agent 分支，**未删、未改**） |
| 源提交 | `266ad19`（2026-12-18 13:29 UTC+8，`traeagent` / "feat: update workspace"） |
| 源路径 | `deliverables/sr-overlay-v2/`（整目录） |
| 迁入目标 | `spec/d32-sr-overlay` 线 → 本分支 `chore/consolidation-v0` |
| 迁入方式 | `git checkout 266ad19 -- deliverables/sr-overlay-v2`（对象级复制，非重新导出） |
| 逐字节一致性 | 164 个文件全部为同一 git blob（未重编码、未压缩、未裁切、未改文件名） |
| 体量 | 164 files / 25.54 MB（其中 PNG 122 张、MP4 4 条、MD 13 份、JSON 10 份、SHA256 2 份、HTML 1 份） |

迁入动机：D-32 版式与状态表的**唯一真源**原先只挂在 71 条 `trae/agent-*` 临时分支之一，而 `spec/d32-sr-overlay` 只有引用没有实体（`content/entries/remote-screen/fs-info-layer.md` §4.10 / §7 第 52 条 / §11.7 与 `docs/overlay-implementation-brief.md` 均指向这些文件）。收口把实体搬进规格线，源分支保持不动，任何人仍可从 `266ad19` 复核。

## 2. 文件角色（谁是真源）

| 文件 | 角色 | 与规格的关系 |
| --- | --- | --- |
| `D-32-A-triple-v6-states.md` | **夜间版式与状态表定稿（A‴ v6）**：坐标/字号/间距/α/显隐矩阵 | `fs-info-layer.md` §4.10 的座标来源 |
| `D-32-day-A-triple-v6-states.md` | **日间正极性 v7 四小项收口**（仍标"未实车 / 色值待校准"） | §11.7 日间皮的色值来源 |
| `D-32-A-triple-states.md` … `-v5-states.md`、`D-32-A-prime*.md`、`D-32-increment-A-prime.md` | 历史版本链（v1→v5、A′、增量） | 只作演进证据，不作现行口径 |
| `D-32-sr-slot-overlay.md` | SR 槽覆盖（D-32）最早提案 | 历史证据 |
| `metrics-A-triple-v6.json` / `metrics-day-A-triple-v6.json` | 上述 v6 夜/日版的像素实测（bbox、列墨、对比度、带外） | 规格里"实测"列的出处 |
| 其余 `metrics-*.json`、`metrics.json` | 各历史版本实测 | 历史证据 |
| `film/*.mp4` + `*.sha256` + `film/*-notes.md` | 概念片（60fps 全幅 / 24fps、预览版）与编码备注 | 观感参考，**非成片**，不受冻结值约束 |
| `index.html` | 交付页（本地可开） | 索引 |
| `samples/`(47) `crops/`(51) `annotated/`(32) `assets/`(4) | 样张、裁切对照、标注图、底图/字体 | 目视复核用 |

**边界**：本目录**不是**规格正文。规格正文仍是 `content/entries/remote-screen/fs-info-layer.md`（§0 / §2.1 / §2.5 / §4.10 / §7 第 52 条 / §8 / §11.7）。两者冲突时以规格正文为准，并回改本目录对应 states 文件。

## 3. 文本件 sha256（迁入后实测，可与源分支对比）

```text
486fed64c80575b7543feaca1d6732f6a0d4e2aa801d24ae482523c877c2d07d  D-32-A-prime-v2-states.md
bc9166cde5785638addc869200a113c43c180c8a5fe3ff82e5672f2651d32684  D-32-A-triple-states.md
931fb5ac200db5a250cff336c1fc4b878d4f2834b1e02d0f41595315c7d53432  D-32-A-triple-v2-states.md
8ec8d5cd72827a9c5e55dc197cdc0d6084815014885b2eae43628e2c44c193c1  D-32-A-triple-v3-states.md
a30a25683db96b34ca1fef93db78aa6f4a4d0691bf1a78349307663630e6af09  D-32-A-triple-v4-states.md
eefb75ab7a4517ff19f0ee3463a371d0492fc6fdcf3ea5b4507121864a7327c1  D-32-A-triple-v5-states.md
68e112150ebd0ff073a86bc02eb8a96a4a13c8815505072ec716465807cd6be3  D-32-A-triple-v6-states.md
9d5a80e376b9bb4c5a5e628cb9aa5ef53919e7e10505f244b5aaab7b8df12781  D-32-day-A-triple-v6-states.md
8ca18b3d0771d6639aa59757f569ba9ee97e18451258c4aeb670818d52e8d083  D-32-increment-A-prime.md
4fda912f756525748b2a0352e48465c41d990c69ee28578e3232c84e101ec28f  D-32-sr-slot-overlay.md
4993144e530da9eb70091b7ee9eecbb0c5da65f739b18143b299db62853b0f63  metrics-A-prime.json
d57b23883a80b86e274212b2dcc9c09596c44cc5aebbf5ef2c3f556833680218  metrics-A-prime-v2.json
b8fcee36825313e7578105bd8ff377aa53bc4f56e1483c540f8d18b2da02e028  metrics-A-triple.json
d41210e57d306114b892100f18e889ad1ee449c58ef1e3e9ad29f603608fa720  metrics-A-triple-v2.json
7eb4c43c1a57589a3908f1aacc92d6be83672f19d7db196fea79a39027338907  metrics-A-triple-v3.json
3b1bff3bb763360293a9ac2b2b0da913c0fbc88a545c23c8a83f698881dc1512  metrics-A-triple-v4.json
05ea364d1ab596e38086c226296fecf25665454d43bdfe832efb500f294b42c4  metrics-A-triple-v5.json
a67e1da834ade8a1f612ddba31772d5d4f5a7819f46680147d893c9f708b8ed4  metrics-A-triple-v6.json
b6939d39372c973453fcff0fb8e6849250c6f3e421449217f895b01c710d0900  metrics-day-A-triple-v6.json
6632233bdbf6ecf72d94595187707e9b604a39e8e6dde59638c42cd41857510d  metrics.json
d3997a5fc0264fdf5ed265f10e279fbf637ab5ac631d18d58cb469c6ec1cbaaa  film/D-32-film-v1-60fps-notes.md
0d12994e60dda558ea0c0f58afb8004d12e3cf2c564807e3bdd84fc39a173434  film/D-32-film-v1-notes.md
47636cb2de57bfc4b25845612ba6bebb6d01920c27789757e01d14eb5f8c7b9c  film/sr-overlay-concept-v1-60fps.sha256
d7824922d44289330e111fd009364d393bae059adac6d5d2da11f57f8eab8b7e  film/sr-overlay-concept-v1.sha256
```

PNG / MP4 未改，校验请直接对比 blob：`git diff --stat 266ad19 chore/consolidation-v0 -- deliverables/sr-overlay-v2` 应为空（除本文件与后续新增）。

## 4. 维护规则

1. 本目录只增不改历史版本：新版式另起 `D-32-...-vN-states.md`，旧版保留。
2. 坐标/字号/色值/间距的任何改动，必须同时改 `content/entries/remote-screen/fs-info-layer.md` 对应小节，并在 `docs/changes/` 留一条变更记录。
3. 冻结值（4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧）不得在此目录被改写；`film/` 里的 24fps 只是叠层预览，不替代成片口径。
4. 日间 v7 的"未实车 / 色值待校准"标记**在实车校准前不得删除**。
