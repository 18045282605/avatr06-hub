# 分支存废清单（2026-12-18 抓取时点 · 只列不删）

**方法**：`git fetch origin '+refs/heads/*:refs/remotes/origin/*'` + `gh api repos/…/branches`；`ahead` 用 `git rev-list --left-right --count origin/main…<br>`。
**时点**：hub `main=fbddf16`（31 提交，最后一提交 12-16 18:30）；surge `main=da5edda`（1 提交，12-14 init）。
**本清单不改任何分支**，删除动作需协调会话另行批准。

分类口径：

| 类 | 含义 |
| --- | --- |
| **真源** | 有未进 main 的独有内容，且被规格/交付/代码引用；删了就丢东西 |
| **可弃** | 已合入 main、或被后续分支完全覆盖、或只有 `feat: update workspace` 空壳 |
| **待定** | 内容有价值但归属/基线不明，需人裁 |

---

## 一、hub 非 agent 分支（28 条，含 main 与本轮 `chore/consolidation-v0`）

| 分支 | tip | 日期 | ahead/behind | 类 | 依据 |
| --- | --- | --- | --- | --- | --- |
| `main` | fbddf16 | 12-16 | — | 主干 | 31 提交；内容条目 78 条；`fs-info-layer.md` 停在 v15 |
| `spec/nav-contract-v0.1` | c27ec27 | 12-16 | 已合 | 可弃 | tip 是 main 祖先（merge 合入） |
| `spec/immersive-c` | afcf169 | 12-16 | 已合 | 可弃 | 同上 |
| `spec/info-layer-v14` | f145bbe | 12-16 | 已合 | 可弃 | 同上（PR#4） |
| `p3/v15-work` | 6070149 | 12-16 | 已合 | 可弃 | 同上 |
| `ci/redlines-gate` | ba3152e | 12-16 | +2/-14 | 可弃 | PR#3 已 squash 入 main（`1cb7fa5`）；tip 多 2 仅一次 merge main |
| `content-entries-fix-2` | 5503717 | 12-15 | +3/-28 | 可弃 | PR#1 已合；tip 剩 3 提交为 CI 收尾 |
| `p3/info-layer-v10.1` | 9cbc544 | 12-16 | +3/-18 | 可弃 | PR#2 已 squash 入 main（`92f66f6`） |
| `content-entries-fix` | 42c366b | 12-15 | +1/-28 | 可弃 | 只导出 `.patch`，内容已在 main |
| `p3-edge-cases` | d9c3ca3 | 12-16 | +3/-16 | 可弃 | 3 提交 `update workspace`，早于 v15，被覆盖 |
| `spec/info-layer-v14-local` | 605d433 | 12-16 | +1/-12 | 可弃 | 被 `spec/info-layer-v14` 取代 |
| `local/info-layer-v14` | 7fee086 | 12-16 | +2/-10 | 可弃 | 同上，且 `feat: update workspace` |
| `fix/spec-writeback` | 3ff9ea5 | 12-15 | +5/-19 | 可弃 | 5 提交 `update workspace`，落后 main 19 |
| `handoff/v8-review-20261217` | 8a98f4b | 12-17 | +2/-31 | 待定 | v8 评审包（历史交付），建议打 tag 后弃 |
| `spec/info-layer-v16` | 11e6a4d | 12-18 | +16 | **真源** | D-25 `MAP_LANE_MODE` / D-26 284 全高、门禁分层判定 |
| `spec/d32-sr-overlay` | 2cb0c2d | 12-18 | +18 | **真源** | D-32 规格 §4.10/§7-52/§11.7 + `docs/overlay-implementation-brief.md` |
| `feat/aplus-code-layer` | 46e3ff8 | 12-18 | +17 | **真源** | A++ v3 代码层三项 + `deliverables/d32-v16-ab/` 全套样张与 metrics |
| `feat/linkage-sync` | bf6f332 | 12-18 | +42 | **真源** | VehState v2 契约（35/35）+ 7 联动 + `render/surge/info/**` + PR#5 |
| `feat/ideas-p1` | 331d110 | 12-18 | +39 | **真源** | 灵感 v0.2 P0+P1（已含 p0，`feat/ideas-p0` 为子集） |
| `feat/ideas-p0` | 6a5bc73 | 12-17 | +37 | 可弃 | 被 `feat/ideas-p1` 完全包含（已验祖先） |
| `render/film-info-unify` | 66c4ea4 | 12-17 | +26 | **真源** | D-22 A 版日间底 + T1-cruise 静帧 |
| `render/lane-arrow-v3` | 70afc62 | 12-17 | +41 | **真源** | 车道/箭头 v3 渲染（与 film-info-unify 冲突 1 文件，见合并单） |
| `fix/d18-align` | c5af926 | 12-17 | +38 | **真源** | D-18 落影片、黄灯无数字、D-20 箭头去跳变 |
| `lab/day-bg-v2` | 0d522b5 | 12-17 | +1 | **真源** | 日间背景 v2 A/B 样张 + `docs/qa/day-bg-v2.md`（全项 PASS） |
| `render/film-lanes` | b4c3517 | 12-16 | +2 | 待定 | 与 film-info-unify 冲突 3 文件，疑似已被其覆盖；需人确认 |
| `review/pr5-linkage-fix` | a361b27 | 12-18 | +41 | 待定 | 与 `feat/linkage-sync` 分叉，冲突 10 文件；需定谁是 PR#5 基线 |
| `ci/redlines-gate-v2` | eaddbf7 | 12-16 | +4/-14 | 待定 | 安全修复（机器 token 移出公开正文），但与 main 冲突 7 文件（`data/*`、`llms.txt`、`scripts/check-redlines.mjs`） |
| `chore/consolidation-v0` | 本轮 | 12-18 | 基于 `2cb0c2d` | **真源（本轮）** | 收口包 v0 |

## 二、hub `trae/agent-*`（71 条）

| 分支 | tip | 日期 | 类 | 依据 |
| --- | --- | --- | --- | --- |
| `trae/agent-1ea65f687bd53c01` | 266ad19 | 12-18 13:29 | **真源（已迁出）** | `deliverables/sr-overlay-v2/` D-32 A‴ v6 + 日间 v7 + metrics；已复制进 `chore/consolidation-v0`，**合并确认后再弃** |
| `trae/agent-f8042ecfe6fe3127` | 0718144 | 12-18 15:19 | 待定 | `feat/aplus-code-layer` 的基准（已在其历史内），可随 aplus 合并后弃 |
| `trae/agent-a61cf9edd8d94cc0` | d457d01 | 12-16 | 待定 | 独有 `docs/changes/20261216-nav-contract-v0.2.md`（导航契约 v0.2 记录） |
| 其余 68 条 | 各见 `git for-each-ref` | 12-14 ~ 12-18 | 可弃 | tip subject 均为 `feat: update workspace`；无独有交付目录（按 subject + tip 判定，未逐条 diff） |

<details>
<summary>68 条名单（点击展开）</summary>

```text
trae/agent-01590c5cd5621a2c 5908fdc 12-16    trae/agent-01d66c2a00611295 fbddf16 12-16
trae/agent-02e5e6d6140ef669 700d01d 12-16    trae/agent-0ff56a3622ecf131 2de0a58 12-15
trae/agent-104b95735ba7e8f2 35f4d9e 12-16    trae/agent-11c6387ba6bf7cc3 dcb6e91 12-14
trae/agent-12eff04eda23ba7b 86a3240 12-16    trae/agent-14af16ae612525c0 6a23d3f 12-15
trae/agent-1658e8fb1c6550ec 1f32098 12-16    trae/agent-17c83ea8b6d7dd6c 076014e 12-16
trae/agent-1933bcd307083e1a fbddf16 12-16    trae/agent-1b418b3dd0362781 fe0509e 12-17
trae/agent-1dd4d2f02d42a25b 9f09d54 12-16    trae/agent-1e2935a9538756e9 5517277 12-17
trae/agent-21b7576bac356a12 45f9da0 12-16    trae/agent-2240259d98991ecb 1e1cf9b 12-15
trae/agent-2e3524795bdc1a9f fbddf16 12-16    trae/agent-347cda8c0c67537c 7cdef4d 12-18
trae/agent-39c537a2d13a09ef cb87ece 12-15    trae/agent-4020e5beb343d13c 03599b7 12-15
trae/agent-40922efed74b3dcb fbddf16 12-16    trae/agent-4247891200acb9f4 c53e210 12-15
trae/agent-44d9d6a7497ded48 fbddf16 12-16    trae/agent-4d1762391a675d73 dac2d89 12-15
trae/agent-53c8136021865c9c 0164804 12-15    trae/agent-541d10cfa7241efc f1d197e 12-16
trae/agent-59e2a091a89ecc23 c3034e5 12-16    trae/agent-5a6a4671c6c0067d d539e9e 12-15
trae/agent-5cc8cde815259e58 fbddf16 12-16    trae/agent-5dd068179dd7a644 fbddf16 12-16
trae/agent-6174ac8e57d9c9cf 587d295 12-16    trae/agent-69f57c3e8a4a6c0c fbddf16 12-16
trae/agent-6d27539acac327b4 c3571aa 12-16    trae/agent-76e874d536fbd877 fbddf16 12-16
trae/agent-7d50587f16cbdb18 0a7d37d 12-16    trae/agent-890a4a537eb56f49 0ee850e 12-17
trae/agent-8943a510e340d000 d99f605 12-18    trae/agent-97437391fbb1cc65 fbddf16 12-16
trae/agent-9794c9064b74da7e ca35d42 12-15    trae/agent-9cc56573ea58e9d7 fbddf16 12-16
trae/agent-a26cc83035ebfa6a fbddf16 12-16    trae/agent-a6a9de0804524a8f 76d9dd4 12-15
trae/agent-aaec408b6901782f fbddf16 12-16    trae/agent-b3f7bd10158e4c5f 2169547 12-15
trae/agent-b49520dd8029e8e3 fbddf16 12-16    trae/agent-b4dd36ae7ad35d7a 12c76a7 12-16
trae/agent-b841e7614241ed99 fbddf16 12-16    trae/agent-b8e2bbeeb6c83192 d080f9d 12-16
trae/agent-baf02d328c168dbf e6fc07a 12-16    trae/agent-bfb8d349575587ff 57975d8 12-16
trae/agent-c722db825325937a 6134246 12-15    trae/agent-c7fcaf3ff1633fbc 8d78766 12-18
trae/agent-cd027339d682c5ed fbddf16 12-16    trae/agent-ce0063ae86b8a09d 03fb334 12-17
trae/agent-ce60e62b35885133 10334e9 12-15    trae/agent-d201b952a1965bfc 8bda7a3 12-16
trae/agent-d20e7c968f6f5c03 3290ab1 12-15    trae/agent-dd4c28812fb420e6 1cb7fa5 12-16
trae/agent-df6f6871bbde6b22 d5ecdb5 12-15    trae/agent-e1524340c146ed72 b686971 12-18
trae/agent-e5e125f384025fce fbddf16 12-16    trae/agent-e619dbd9d3a1d3b6 fbddf16 12-16
trae/agent-ea0b5fd5d075871a fbddf16 12-16    trae/agent-ea39b0527579fd64 e00586c 12-16
trae/agent-f1c820c7974346cc fbddf16 12-16    trae/agent-f2b11012920dc9e4 95212fb 12-18
trae/agent-f541454e2cc46f56 f46af83 12-15    trae/agent-fe6c6dcfc1409b19 f29fd93 12-15
trae/agent-fff6ba3670cbb6c4 be04a1e 12-16
```

</details>

---

## 三、surge 非 agent 分支（15 条，含 main 与本轮分支）

| 分支 | tip | 日期 | ahead | 类 | 依据 |
| --- | --- | --- | --- | --- | --- |
| `main` | da5edda | 12-14 | — | 主干 | **自 init 起零合并**；只有 `_cardwall` 骨架 + `src/` 旧实现 |
| `feat/overlay-proto` | 4459dec | 12-18 | +1 | **真源** | 叠层原型壳（`overlay-proto/`） |
| `feat/overlay-ui` | 284f4c3 | 12-18 | +2 | **真源** | D-32 A‴ v6 正式叠层 UI + 4 个实车脚本 + `overlay-proto/evidence/`（20 件模拟器证据） |
| `feat/readonly-probe` | 5b899a2 | 12-18 | +7 | **真源** | 只读探针 APK、实车清单、第三轮补测单、信号挖掘单 + `probe/evidence/` 3 组模拟器证据 |
| `feat/lean-ui` | bab67d0 | 12-18 | +7 | **真源** | 精简主屏（车模+场景）+ 设置三项 |
| `feat/lean-linkage` | 1def5cd | 12-18 | +14 | **真源** | ⊃ lean-ui；P0-1…P1-6 联动 + 交叉审查修复，叠层切 60fps |
| `feat/single-apk-plan` | 43f25d1 | 12-17 | +3 | **真源** | 单 APK 改造清单（文档） |
| `feat/single-apk-p0` | ef04d8d | 12-18 | +7 | **真源** | 单 APK P0 骨架 + AIDL 只读订阅 |
| `feat/linkage-sync` | 65caf75 | 12-18 | +9 | **真源** | 契约 v2 镜像 + 主屏近光/逐门/充电镜像 + 预演（PR#1） |
| `docs/ideas-v0.2` | c5b1d5b | 12-17 | +2 | **真源** | 灵感 v0.2 + 车内信号需求表 |
| `trae/infolayer-live-blocks` | b02bcc5 | 12-17 | +11 | **真源** | 信息层数据块（黄灯无数字）；快照曾记"未推"，现已推 |
| `trae/infolayer-settings` | c0c1ed6 | 12-17 | +7 | 待定 | 设置页 + 远端屏预览，是否被 lean-ui 收敛未定 |
| `trae/infolayer-p0-fix` | 7fb1d50 | 12-16 | +5 | **真源** | `Display.getRealSize` 取真实像素（API33 兼容） |
| `trae/door-speedlimit-switch` | 306bfc6 | 12-17 | +6 | 待定 | 车门并入 InfoSignalV1 / 限速开关默认关，与 lean-linkage 是否重复未验 |
| `chore/consolidation-v0` | 本轮 | 12-18 | 基于 `5b899a2` | **真源（本轮）** | 契约镜像对齐 + 证据索引 |

## 四、surge `trae/agent-*`（46 条）

26 条 tip = `da5edda`（与 main 同一提交，空壳）；其余 20 条 tip subject 全为 `feat: update workspace`。

| 类 | 条数 | 依据 |
| --- | --- | --- |
| 可弃 | 46 | 无独有交付；26 条等于 main，20 条只有 workspace 提交（按 subject + tip 判定，未逐条 diff） |

<details>
<summary>46 条名单（点击展开）</summary>

```text
trae/agent-0674855fa8058680 da5edda 12-14   trae/agent-07fa866e4fa4c10a da5edda 12-14
trae/agent-0bc4372b6a6ae7c4 da5edda 12-14   trae/agent-119cd213700174f1 da5edda 12-14
trae/agent-19ccb3c41c33e6bf da5edda 12-14   trae/agent-19e2b7d5577545c8 0733a2a 12-18
trae/agent-1bd5834e4f158bd7 703bc54 12-17   trae/agent-1c03a73a12165a96 da5edda 12-14
trae/agent-1d888c2903706f77 da5edda 12-14   trae/agent-1fd749337eb31d9b bfc9247 12-16
trae/agent-27776abe69928e49 dfeed09 12-17   trae/agent-2b9d3e5070af845c af853eb 12-18
trae/agent-35406322e853dfe7 c180693 12-17   trae/agent-3a36a97acb7efcc3 da5edda 12-14
trae/agent-3aa2b3552dd90037 1e862a5 12-17   trae/agent-3fb11affc8ec278f da5edda 12-14
trae/agent-4334a884bebc4f9c da5edda 12-14   trae/agent-46e3602624e30a88 da5edda 12-14
trae/agent-56116de517bcb49c da5edda 12-14   trae/agent-5a8c45f572f3f55a da5edda 12-14
trae/agent-5ab29ce78473bbef 9631e61 12-17   trae/agent-5b072c4f61385940 da5edda 12-14
trae/agent-5be8a7c87e7c03d0 da5edda 12-14   trae/agent-5c6d2f263834e086 da5edda 12-14
trae/agent-5f7cf0fd9f76978e 43d0d7c 12-18   trae/agent-631c4ac1367e0693 da5edda 12-14
trae/agent-66ff2a2dc1d1ebb9 da5edda 12-14   trae/agent-75d0c33b8f2acaef c06691a 12-15
trae/agent-7ccf076b40b64a33 da5edda 12-14   trae/agent-7dba1018619d2719 da5edda 12-14
trae/agent-803d281ec1a4b6f7 da5edda 12-14   trae/agent-851769964541f996 da5edda 12-14
trae/agent-909cdd9e0db7e9d2 389f9ba 12-17   trae/agent-90c9b8f5855e1c8e da5edda 12-14
trae/agent-9672c3c253f0c0ba 3cd71e9 12-18   trae/agent-977ee96de1544e2c da5edda 12-14
trae/agent-9951393af165445e da5edda 12-14   trae/agent-9df51e77004acbd1 da5edda 12-14
trae/agent-aab9f240ee28e4b7 da5edda 12-14   trae/agent-af77e76c9efb7ad2 da5edda 12-14
trae/agent-b1e3013016922f90 da5edda 12-14   trae/agent-be3d0d2ae222c59c da5edda 12-14
trae/agent-c919bbc45c5806ee da5edda 12-14   trae/agent-d8baf7a857749f3c da5edda 12-14
trae/agent-e70f1c04691756ee da5edda 12-14   trae/agent-eb6ef79e3349a78e da5edda 12-14
trae/agent-fbf4a4be85f65894 da5edda 12-14
```

</details>

---

## 五、删除前置条件（建议，未执行）

1. **先合真源**：`spec/d32-sr-overlay`、`spec/info-layer-v16`、`feat/linkage-sync`、`feat/overlay-ui`、`feat/readonly-probe` 进 main 后，才能弃对应临时分支。
2. `trae/agent-1ea65f687bd53c01` 必须等 `chore/consolidation-v0`（含 `deliverables/sr-overlay-v2/` 全量）合入 main 后再弃。
3. `review/pr5-linkage-fix` / `render/film-lanes` / `trae/infolayer-settings` / `trae/door-speedlimit-switch` 属"待定"，未裁决前不删。
4. 46 + 71 条 agent 分支建议**统一打 `archive/20261218-<name>` tag 后批量删**，不直接删（保留可达）。
