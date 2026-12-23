# 两仓主屏/快照分支清理执行报告（2026-12-23）

## 一、结论摘要

- **实际删除远端分支：181 个**（hub 93 个，全部为 `trae/agent-*`；surge 88 个，其中 82 个 `trae/agent-*` + 6 个非 agent 分支）。
- **删除失败 / 因权限被拒：0 个**。
- **删前复核拦截跳过：0 个**。
- `main`、`next` 均未触碰，SHA 前后完全一致；远端屏非 agent 分支全部未删；开放 PR 分支全部未删；规则 4 点名保留分支全部未删。
- **远端 archive tag：共 81 个**，全部在删分支前推送到 GitHub 并在远端核验 tag SHA == 原分支 tip SHA（surge 另 1 个 `feat/linkage-sync` tag 也在其中）。
- **可恢复性核验：通过（100% 已删分支 tip 均可经 main/next、archive tag 或 PR ref 找回）**。

## 二、远端复核数字与冻结项核对

| 仓库 | 删前远端分支数 | 删后远端分支数 | `main` SHA 未变 | `next` SHA 未变 | 非目标保留分支 SHA 变化数 | 远端残留 `trae/agent-*` | archive tag 远端核验 |
|---|---|---|---|---|---|---|---|
| avatr06-hub | 150 | 57 | 是 | 是 | 0 | 0 | 56/56 |
| avatr06-surge | 118 | 30 | 是 | 是 | 0 | 0 | 25/25 |

- surge `refs/pull/1/head` 复核值：`839669264d4c484d88e19806c7807c3df654f146`（与已删 `feat/linkage-sync` tip `839669264d4c484d88e19806c7807c3df654f146` 完全一致）。
- 本地工作区分支未删、未切换 HEAD：
  - avatr06-hub 当前本地分支：`refs/heads/trae/agent-f79f23811d7cef3d`（本次仅清理 GitHub 远端分支；该本地分支名不在删前远端分支清单内）
  - avatr06-surge 当前本地分支：`refs/heads/trae/agent-b73e7e42d82a159b`（本次仅清理 GitHub 远端分支；该本地分支名不在删前远端分支清单内）

## 三、实际删除的非 `trae/agent-*` 分支（共 6 个，均在 avatr06-surge）

| 分支名 | tip SHA | 依据 | archive tag / 保留位置 |
|---|---|---|---|
| `feat/lean-ui` | `bab67d016fe99ee334e06228d088ab17799b4058` | 规则2a：主屏精简分支，已完全合入 main 与 next（Compare ahead_by 均为 0，独有提交 0） | `main` 与 `next` 均已包含该 tip |
| `feat/linkage-pr5-rebase` | `73e4df6ce7a09d2dbea41de16a3d755993e4c5a2` | 规则2a：主屏联动 PR #6 已合入 next，tip 同时为 main 与 next 祖先（ahead_by 均为 0，独有提交 0） | `main` 与 `next` 均已包含该 tip |
| `feat/main-debug-3d` | `d282fb0708d7d4a4e970bace72251165a26d77ba` | 规则2a：主屏净屏 PR #11 已合入 next，分支 tip 已完全包含于 next（相对 next ahead_by=0，独有提交 0） | `next` 已包含该 tip |
| `feat/single-apk-p0` | `ef04d8d6a4e016d9ba0efa4410d55592fb0a7706` | 规则2a：单 APK P0 主屏分支，已完全合入 main 与 next（ahead_by 均为 0，独有提交 0） | `main` 与 `next` 均已包含该 tip |
| `feat/single-apk-plan` | `43f25d1396cab83ff70f52baf68479ffb9a6e558` | 规则2a：单 APK 改造清单文档分支，已完全合入 main 与 next（ahead_by 均为 0，独有提交 0） | `main` 与 `next` 均已包含该 tip |
| `feat/linkage-sync` | `839669264d4c484d88e19806c7807c3df654f146` | 规则2c+规则3：tip 8396692 在已合并 PR #4 正文明确标注「作废，未合」；tip 与 refs/pull/1/head 完全一致（另加 archive tag 双保险） | `archive/feat/linkage-sync-20261223` |

## 四、实际删除的 `trae/agent-*` 快照分支（共 175 个，完整清单）

### avatr06-hub（93 个）

```text
trae/agent-01590c5cd5621a2c -> 5908fdc23c6667e9ab657320cc06cb4500aeb428  (tag: archive/trae/agent-01590c5cd5621a2c-20261223)
trae/agent-01d66c2a00611295 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-02e5e6d6140ef669 -> 700d01dd130bceecdae281576c7bc4226c02a077  (tag: archive/trae/agent-02e5e6d6140ef669-20261223)
trae/agent-0ff56a3622ecf131 -> 2de0a58093017dcfe1589306eb12ae089a49a00e  (tag: archive/trae/agent-0ff56a3622ecf131-20261223)
trae/agent-104b95735ba7e8f2 -> 35f4d9e556bbe10d485f632546f2d4f6ea5fa4b3  (tag: archive/trae/agent-104b95735ba7e8f2-20261223)
trae/agent-11c6387ba6bf7cc3 -> dcb6e91414127a808ee28694418f3591c7197373  (tag: archive/trae/agent-11c6387ba6bf7cc3-20261223)
trae/agent-12eff04eda23ba7b -> 86a3240741a03005ca72beeacf91df8aa1da2ab3  (tag: archive/trae/agent-12eff04eda23ba7b-20261223)
trae/agent-14af16ae612525c0 -> 6a23d3ff05abcbca4b9b29634fc7295765ae1447  (tag: archive/trae/agent-14af16ae612525c0-20261223)
trae/agent-15a7753dde09669c -> 151666e2bb0399df1f7f9ad18c4721fae9590fdf  (tag: archive/trae/agent-15a7753dde09669c-20261223)
trae/agent-1658e8fb1c6550ec -> 1f320986285820677d68c6e5eeb91c37be069b9d  (tag: archive/trae/agent-1658e8fb1c6550ec-20261223)
trae/agent-17c83ea8b6d7dd6c -> 076014eff9664b15965999775b13e700436f9d8f  (tag: archive/trae/agent-17c83ea8b6d7dd6c-20261223)
trae/agent-1832c5ee7a9c37b9 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-1933bcd307083e1a -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-1b418b3dd0362781 -> fe0509e940d420d2fa68b807876fd08d925eb8c4  (tag: archive/trae/agent-1b418b3dd0362781-20261223)
trae/agent-1dd4d2f02d42a25b -> 9f09d54e4ed94049c1221085d89f0d0ba1750b3e  (tag: archive/trae/agent-1dd4d2f02d42a25b-20261223)
trae/agent-1e2935a9538756e9 -> 5517277a6e2c0bd38a68944f24907688f9f89350  (tag: archive/trae/agent-1e2935a9538756e9-20261223)
trae/agent-1ea65f687bd53c01 -> 266ad1926273ee169b4dbbf8b70173f9ceda789e  (tag: archive/trae/agent-1ea65f687bd53c01-20261223)
trae/agent-21b7576bac356a12 -> 45f9da036612527f9f0f3cb8bfe7821688bfafc9  (tag: archive/trae/agent-21b7576bac356a12-20261223)
trae/agent-2240259d98991ecb -> 1e1cf9b84f7059a3a3c96155a7106265b79509ca  (tag: archive/trae/agent-2240259d98991ecb-20261223)
trae/agent-22d9b265ada40dbd -> c0d8af521f4e73c9f3ff56e3a24a670d254c3287  (tag: archive/trae/agent-22d9b265ada40dbd-20261223)
trae/agent-2e3524795bdc1a9f -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-347cda8c0c67537c -> 7cdef4df9bac86f1fc1a1d165a5fe15c915ad65c  (tag: archive/trae/agent-347cda8c0c67537c-20261223)
trae/agent-39c537a2d13a09ef -> cb87ece3114a9a269805ec3d39187d7f2fb5e968  (tag: archive/trae/agent-39c537a2d13a09ef-20261223)
trae/agent-3cc5bbb30804ed89 -> 6d34cdc6cecb0c28371f4950c0d6b6278c1c3fa6  (tag: archive/trae/agent-3cc5bbb30804ed89-20261223)
trae/agent-4020e5beb343d13c -> 03599b72435a9835826f9bcb60b0345aca2badb8  (tag: archive/trae/agent-4020e5beb343d13c-20261223)
trae/agent-403b730e684a7e2d -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-40922efed74b3dcb -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-4247891200acb9f4 -> c53e210c41cd9e62bf69c09af958800c53a4e5eb  (tag: archive/trae/agent-4247891200acb9f4-20261223)
trae/agent-44d9d6a7497ded48 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-4a3ad96d4a7edae6 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-4bc341dd8f186942 -> 82b90fd94945e02d4a6869d3f8307be35ae9ffe1  (已在 main 或 next 中，无需 tag)
trae/agent-4d1762391a675d73 -> dac2d89db496f97d305dc9a3d416e713a5547aae  (tag: archive/trae/agent-4d1762391a675d73-20261223)
trae/agent-53c8136021865c9c -> 0164804bc9b72d270707b2468d4cc913b90cd37f  (tag: archive/trae/agent-53c8136021865c9c-20261223)
trae/agent-541d10cfa7241efc -> f1d197e8a197eb94581ffe62742b082948c7a261  (tag: archive/trae/agent-541d10cfa7241efc-20261223)
trae/agent-542304506578ac05 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-5903a9478d69793e -> 22379f1c4ec8e87d22ceaa72bd265cf64472cebe  (tag: archive/trae/agent-5903a9478d69793e-20261223)
trae/agent-59e2a091a89ecc23 -> c3034e5a40b0f6a79ffa70bd9a903cb1066292bf  (tag: archive/trae/agent-59e2a091a89ecc23-20261223)
trae/agent-5a6a4671c6c0067d -> d539e9ef1b4eb97b0746f87fdadd4534ca85aed1  (tag: archive/trae/agent-5a6a4671c6c0067d-20261223)
trae/agent-5cc8cde815259e58 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-5dd068179dd7a644 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-6104b74a86d25c02 -> 0d794f2ad3d21fa9d15a7e1057eea50d9cd81d07  (tag: archive/trae/agent-6104b74a86d25c02-20261223)
trae/agent-6174ac8e57d9c9cf -> 587d295d2a6929de0b19162b9af84e3f8204d9cc  (tag: archive/trae/agent-6174ac8e57d9c9cf-20261223)
trae/agent-69f57c3e8a4a6c0c -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-6b52dc3c80c8e569 -> bb7f076a5db7fa7b62d57a54ea7551a9668ba0da  (tag: archive/trae/agent-6b52dc3c80c8e569-20261223)
trae/agent-6d27539acac327b4 -> c3571aaa4f9fc03d85fcd9d4d20bb6e6e516e9ac  (tag: archive/trae/agent-6d27539acac327b4-20261223)
trae/agent-726c4456bdb28057 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-76e874d536fbd877 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-7aa892bc7e3239dc -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-7d50587f16cbdb18 -> 0a7d37d66eb18b36baf1d03a1b649334db66f665  (tag: archive/trae/agent-7d50587f16cbdb18-20261223)
trae/agent-7fde65d7dc32224a -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-890a4a537eb56f49 -> 0ee850e409ed1798a4b2a20622eda8762c67b399  (tag: archive/trae/agent-890a4a537eb56f49-20261223)
trae/agent-8943a510e340d000 -> d99f60550ec6089f62b24c886ca356a671206830  (tag: archive/trae/agent-8943a510e340d000-20261223)
trae/agent-906cdcd9b1377cdb -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-97437391fbb1cc65 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-9794c9064b74da7e -> ca35d42107e757efafbd0e1c8a510c8d07ccc7ef  (tag: archive/trae/agent-9794c9064b74da7e-20261223)
trae/agent-9cc56573ea58e9d7 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-a26cc83035ebfa6a -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-a61cf9edd8d94cc0 -> d457d01167106c1c6e7ea2b75cd4e98af94a102d  (tag: archive/trae/agent-a61cf9edd8d94cc0-20261223)
trae/agent-a6a9de0804524a8f -> 76d9dd4c25ae6b5761f81535655ec59bde924fc0  (tag: archive/trae/agent-a6a9de0804524a8f-20261223)
trae/agent-a8b48a752023beb5 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-aaec408b6901782f -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-b3f7bd10158e4c5f -> 21695475785c87d6b81cbb1fe727599a7d1ca028  (tag: archive/trae/agent-b3f7bd10158e4c5f-20261223)
trae/agent-b49520dd8029e8e3 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-b4dd36ae7ad35d7a -> 12c76a79387f347e9da99975a1abef7d13140e27  (tag: archive/trae/agent-b4dd36ae7ad35d7a-20261223)
trae/agent-b841e7614241ed99 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-b8e2bbeeb6c83192 -> d080f9d64cd5a8f0a8d5209a48ecd146b2243920  (tag: archive/trae/agent-b8e2bbeeb6c83192-20261223)
trae/agent-ba315fb83e7d71b8 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-baf02d328c168dbf -> e6fc07a4a2e2463379bed0742e8f922774ad1ee7  (tag: archive/trae/agent-baf02d328c168dbf-20261223)
trae/agent-bfb8d349575587ff -> 57975d8a44262fc10e2fc09e952b6a4003222936  (tag: archive/trae/agent-bfb8d349575587ff-20261223)
trae/agent-c335773d0feb1fd6 -> 8486159f31e2fdbef8bd7a0eac343b1b9280529f  (tag: archive/trae/agent-c335773d0feb1fd6-20261223)
trae/agent-c6e9701a823c34bf -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-c722db825325937a -> 613424628061e432e336772ba9edc71aabba7b4f  (tag: archive/trae/agent-c722db825325937a-20261223)
trae/agent-c7fcaf3ff1633fbc -> 8d78766ac31740eeb46e9103e48831519ebefd7d  (tag: archive/trae/agent-c7fcaf3ff1633fbc-20261223)
trae/agent-cd027339d682c5ed -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-ce0063ae86b8a09d -> 03fb33472760b334f890c4bfe3118de4fe5c2c22  (tag: archive/trae/agent-ce0063ae86b8a09d-20261223)
trae/agent-ce60e62b35885133 -> 10334e97d4e36bb8f003f0c1b1e16c707fa60fcd  (tag: archive/trae/agent-ce60e62b35885133-20261223)
trae/agent-d201b952a1965bfc -> 8bda7a35b3dabcc6f5f490194ae58c428bea726e  (已在 main 或 next 中，无需 tag)
trae/agent-d20e7c968f6f5c03 -> 3290ab1133c2b6b592bc18cadc20a26b7e7a555f  (tag: archive/trae/agent-d20e7c968f6f5c03-20261223)
trae/agent-d77b66add47dee0b -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-dd4c28812fb420e6 -> 1cb7fa5147effdeec5d22b73cb5384a962938d75  (已在 main 或 next 中，无需 tag)
trae/agent-df6f6871bbde6b22 -> d5ecdb5d62909f15001482e207064757d9b61e0b  (tag: archive/trae/agent-df6f6871bbde6b22-20261223)
trae/agent-e0f5c18067b71591 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-e1524340c146ed72 -> b68697104fd6fbde314ba34bd746ee9f236a30ec  (tag: archive/trae/agent-e1524340c146ed72-20261223)
trae/agent-e5e125f384025fce -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-e619dbd9d3a1d3b6 -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-ea0b5fd5d075871a -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-ea39b0527579fd64 -> e00586cc8a7fb65a6aa222d7dd553962134c2552  (tag: archive/trae/agent-ea39b0527579fd64-20261223)
trae/agent-f1c820c7974346cc -> fbddf1678b365e2e0e572eefc119c594703f3b2c  (已在 main 或 next 中，无需 tag)
trae/agent-f2b11012920dc9e4 -> 95212fb7b45e8f4efe581f4a61da94f9a389c9e2  (tag: archive/trae/agent-f2b11012920dc9e4-20261223)
trae/agent-f541454e2cc46f56 -> f46af833a5fe42aaf2d0ade054981ffef747382a  (tag: archive/trae/agent-f541454e2cc46f56-20261223)
trae/agent-f8042ecfe6fe3127 -> 0718144f75f79630837863f844a0f15cbd9ffcbe  (已在 main 或 next 中，无需 tag)
trae/agent-fe6c6dcfc1409b19 -> f29fd9370bc685e5640d631f82c3ec70be39cae1  (tag: archive/trae/agent-fe6c6dcfc1409b19-20261223)
trae/agent-fff6ba3670cbb6c4 -> be04a1eda1698cc2206c459b7a9860dd400288f1  (tag: archive/trae/agent-fff6ba3670cbb6c4-20261223)
```

### avatr06-surge（82 个）

```text
trae/agent-02a3ed742df1d54e -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-0674855fa8058680 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-07fa866e4fa4c10a -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-09a88048d374a846 -> b1d39e3e4283d0aef3d75af3262c681f5780c2f4  (tag: archive/trae/agent-09a88048d374a846-20261223)
trae/agent-0bc4372b6a6ae7c4 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-1002ca3a9e71c371 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-119cd213700174f1 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-159494c5989664b5 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-19ccb3c41c33e6bf -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-19e2b7d5577545c8 -> 0733a2aae78eee4a113181cff664b9d1b064808d  (tag: archive/trae/agent-19e2b7d5577545c8-20261223)
trae/agent-1ae01c03a001b124 -> 771c194c1c317e67865b93d344798a4ee14ba021  (tag: archive/trae/agent-1ae01c03a001b124-20261223)
trae/agent-1b06ef1beac0c01c -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-1bd5834e4f158bd7 -> 703bc541fb3000a00e53c33d6c668e4af98d51ec  (tag: archive/trae/agent-1bd5834e4f158bd7-20261223)
trae/agent-1c03a73a12165a96 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-1d888c2903706f77 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-1e594720b698aedb -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-1fd749337eb31d9b -> bfc924720ba0efc7b09e2100f4a4d5e27171df15  (tag: archive/trae/agent-1fd749337eb31d9b-20261223)
trae/agent-27776abe69928e49 -> dfeed09b042992cf25dd6169ee62d34cf93ec73e  (tag: archive/trae/agent-27776abe69928e49-20261223)
trae/agent-2a077637fd00abb5 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-2a0c605b2b5c7337 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-2ac14acded48f0d4 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-2b9d3e5070af845c -> af853eb8910d20365b8dda20dc249a5b86a67494  (tag: archive/trae/agent-2b9d3e5070af845c-20261223)
trae/agent-2e7b8e942d89100c -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-32903278abdb79cd -> bd25e101ebbf03e84b01c70c9c1da70ad095bc0d  (已在 main 或 next 中，无需 tag)
trae/agent-35406322e853dfe7 -> c180693e7683a06daa0ae855d89fc0fad4d4fd48  (已在 main 或 next 中，无需 tag)
trae/agent-3930342b50808b96 -> f1b615413f2e6380aefb43ed4c4899d9077e2382  (tag: archive/trae/agent-3930342b50808b96-20261223)
trae/agent-3a36a97acb7efcc3 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-3aa2b3552dd90037 -> 1e862a5dd91f77f636b188eedb8000c43edf7366  (tag: archive/trae/agent-3aa2b3552dd90037-20261223)
trae/agent-3fb11affc8ec278f -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-4334a884bebc4f9c -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-46e3602624e30a88 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-4fa4acecb6e8fc7e -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-56116de517bcb49c -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-591235e7786be137 -> 94c9737d042f230865ce389c2a05202aee9ce5db  (tag: archive/trae/agent-591235e7786be137-20261223)
trae/agent-5a8c45f572f3f55a -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-5ab29ce78473bbef -> 9631e612db619b9c5dae9b945b54b77bde1213dc  (tag: archive/trae/agent-5ab29ce78473bbef-20261223)
trae/agent-5b072c4f61385940 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-5be8a7c87e7c03d0 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-5c6d2f263834e086 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-5f7cf0fd9f76978e -> 43d0d7ca2d65fbfb479329104304469f435914ef  (tag: archive/trae/agent-5f7cf0fd9f76978e-20261223)
trae/agent-616774922b8e48ec -> 502c4f62ddf848a6fecf80dfa1ed2bec2246b8fa  (tag: archive/trae/agent-616774922b8e48ec-20261223)
trae/agent-631c4ac1367e0693 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-662b6f9e9ff23757 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-66ff2a2dc1d1ebb9 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-6a48516c056dc5a5 -> aa6c96e9670e174e70b8a53e627d300d53a22d99  (tag: archive/trae/agent-6a48516c056dc5a5-20261223)
trae/agent-75d0c33b8f2acaef -> c06691a3219032f70950a619b66d3ab28252c113  (tag: archive/trae/agent-75d0c33b8f2acaef-20261223)
trae/agent-7ccf076b40b64a33 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-7dba1018619d2719 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-803d281ec1a4b6f7 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-851769964541f996 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-8847c3fdc88a9e0b -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-8ac289766efdeaae -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-909cdd9e0db7e9d2 -> 389f9bae7117bf00107007cb11ab48e177833aab  (tag: archive/trae/agent-909cdd9e0db7e9d2-20261223)
trae/agent-90c9b8f5855e1c8e -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-9672c3c253f0c0ba -> 3cd71e9ff2fce0f10310f2d7163634295c0ef6b8  (tag: archive/trae/agent-9672c3c253f0c0ba-20261223)
trae/agent-977ee96de1544e2c -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-9909e128897165f1 -> ede1b22e9ada2215fe3c864faf59dacd8a9febc0  (tag: archive/trae/agent-9909e128897165f1-20261223)
trae/agent-9951393af165445e -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-9a0932aa465ae0c9 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-9df51e77004acbd1 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-a5d86e199e4733f4 -> 709c92018b5546cb3773abd9c9464d5d3d7ea29b  (tag: archive/trae/agent-a5d86e199e4733f4-20261223)
trae/agent-aab9f240ee28e4b7 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-acfc14f9bf0890b3 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-af77e76c9efb7ad2 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-b093e098f046edc0 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-b1e3013016922f90 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-b844a9f4864c6c6f -> 3259c29e12b0141ae83a1b93f2acfe383986cd0d  (tag: archive/trae/agent-b844a9f4864c6c6f-20261223)
trae/agent-b883d38743051a91 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-be3d0d2ae222c59c -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-c16430d39a864ed6 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-c2304ef6b7ffa0fe -> 7c9576aea2d1ddd75925bb2a8345fd0c93a613b7  (tag: archive/trae/agent-c2304ef6b7ffa0fe-20261223)
trae/agent-c919bbc45c5806ee -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-cc70849ec4b47026 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-d8baf7a857749f3c -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-df42321915f7d1a6 -> e5d504b75b337c1e355d2b4c43fe9ea8fb908440  (tag: archive/trae/agent-df42321915f7d1a6-20261223)
trae/agent-e5628bfdc0781e8c -> fd87b7c537efdd44df440a4792488eb31b31ecc1  (已在 main 或 next 中，无需 tag)
trae/agent-e70f1c04691756ee -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-e9d4349338af394a -> fd87b7c537efdd44df440a4792488eb31b31ecc1  (已在 main 或 next 中，无需 tag)
trae/agent-ea3fce85bf5a7868 -> c38f9654cdc21723c6e532a6000e7f22836237d4  (tag: archive/trae/agent-ea3fce85bf5a7868-20261223)
trae/agent-eb6ef79e3349a78e -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
trae/agent-f0ffa9728cc903fd -> 795a4f5a166982e0cb1d05c6afb72ec7e438a583  (tag: archive/trae/agent-f0ffa9728cc903fd-20261223)
trae/agent-fbf4a4be85f65894 -> da5edda679adb2dd1d5b3bfa8acbc6e761f93490  (已在 main 或 next 中，无需 tag)
```

## 五、哪些没删、为什么没删（权限 / 规则 / 保守保留）

### 5.1 因权限或远端保护未删

- **无**。两仓 token 均为 admin/push 权限，计划删除的 181 个分支全部删除成功，没有遇到 branch protection 拦截或 403/422。

### 5.2 按明确规则保留（未删）

- `main`、`next`（两仓共 4 个分支指针）一律不动。
- 规则 4 点名保留且远端存在的分支：
  - avatr06-hub：`docs/oncar-install-card-20261220`, `docs/oncar-latest-baseline-20261220`, `main`, `next`（SHA 均未变）
  - avatr06-surge：`feat/imitate-matrix-20261223`, `feat/lean-linkage`, `integ/main-debug-3d-signals-20261220`, `main`, `next`, `trae/3d-carmodel-handoff`（SHA 均未变）
- 所有开放 PR 分支（规则 4）：hub 7 个（PR #14/#26/#27/#28/#29/#30/#31），surge 1 个（PR #22 `docs/signalmap-field-verification-20261222`），全部保留且 SHA 未变。

### 5.3 远端屏相关分支（按「远端屏分支一律不动」保留）

- **hub 非 agent 分支共 57 个，除 main/next 外全部保留**（含已 0 独有提交的 `spec/*`、`p3*`、`render/*`、`feat/traffic-light-*`、`fix/ring-cx-781`、`fix/baseline-visible-sr-781-802`、`feat/day-skin-close`、`feat/aplus-code-layer`、契约类 `feat/linkage-pr5-rebase` 与装车卡 `docs/oncar-install-card-20261219` 等）。
- surge 的叠层/远端信息层/SR 分支保留：`feat/overlay-*`（含纯别名 `feat/overlay-r5-inputs`，它与保留的 `feat/lean-linkage` 同 SHA `1def5cd181`，为避免触碰叠层线分支仍保留）、`feat/quality-pass-v040`、`fix/overlay-*`、`fix/baseline-visible-sr-781-802`、`fix/oncar-gaps-20261219`、`integ/overlay-hud-signals-20261220`、`trae/infolayer-*`、`trae/door-speedlimit-switch` 等。

### 5.4 官方明确写「分支保留」或「拿不准就留」的分支

- surge 关闭 PR 评论明确写「分支保留」的 4 条，全部未删：
  - `docs/qa-pipeline-20261221`（PR #15 评论：「分支 docs/qa-pipeline-20261221 保留，需要时可按分支取文档」）
  - `feat/signals-wire-20261220`（PR #13 评论：「分支 feat/signals-wire-20261220 保留，主屏线需要时可重开 PR」）
  - `fix/overlay-hud-20261219`（PR #10 评论：「分支 fix/overlay-hud-20261219 保留作历史参考，需要时可取回」）
  - `feat/overlay-signals-20261220`（PR #12 评论：「分支 feat/overlay-signals-20261220 保留作历史参考」）
- hub `feat/traffic-light-rgy`（PR #18）与 hub `feat/linkage-sync`（PR #5）：虽有关闭/取代评论，但属于远端屏方向且评论写的是「PR 不合并 / 旧口径」，未对分支 tip 写明确作废，保守保留。
- hub `handoff/v8-review-20261217`：与 `main` 无共同祖先（Compare API 返回 `No common ancestor`），属孤儿历史分支，保守保留。
- 其余有独有提交（ahead main 与 ahead next 均 >0）且无官方作废证据的非 agent 分支（如 `chore/next-rebuild`、`ci/redlines-gate-v2`、`content-entries-fix`、`docs/handoff-final-20261218`、`feat/ideas-p0/p1`、`feat/linkage-sync`（hub）、`fix/d18-align`、surge `docs/ideas-v0.2`、`docs/oncar-kit-20261219`、`docs/handoff-20261218` 等），均保守保留。

## 六、备份、存档与 tag 落点

### 6.1 `/workspace/branch-cleanup-20261223/`（按你的要求直接放 `/workspace` 下）

| 文件 | 内容 |
|---|---|
| `avatr06-hub-all-remote-branches-20261223.txt` | hub 删前全部 150 个远端分支 `分支名 -> sha` |
| `avatr06-surge-all-remote-branches-20261223.txt` | surge 删前全部 118 个远端分支 `分支名 -> sha` |
| `all-repos-branches-sha-20261223.txt` | 两仓合计 268 个远端分支 `分支名 -> sha` 汇总 |
| `deleted-branches-archive-20261223.md` | 181 个已删分支逐条存档：tip SHA、作者/时间、完整提交说明、关联 PR 号/状态/URL/`refs/pull/N/head` SHA、tag 名、恢复命令 |
| `avatr06-hub-trae-agent-full-list-20261223.md` | hub 93 个 `trae/agent-*` 删前完整清单（含 ahead 数与对应 archive tag） |
| `avatr06-surge-trae-agent-full-list-20261223.md` | surge 82 个 `trae/agent-*` 删前完整清单（含 ahead 数与对应 archive tag） |
| `protected-branches-20261223.md` | 点名保留与开放 PR 分支保护清单 |
| `archive-tags-remote-verified-20261223.txt` | 删后远端实际核验到的 81 个 archive tag 及 SHA |
| `*-all-remote-branches-after-20261223.txt` | 两仓删后远端分支快照 |
| `cleanup-results.json` / `cleanup-report-20261223.md` | 机器可读删除结果与本报告 |

### 6.2 工作区镜像副本（用于直接点击预览）

- `/workspace/avatr06-hub-ikjeb6w2/branch-cleanup-20261223/`（同一套文件的完整镜像，未提交进任何 git 分支）。

### 6.3 GitHub 远端 tag 命名规则与恢复方法

- 规则：`archive/<原分支名>-20261223`，例如：
  - `archive/feat/linkage-sync-20261223` -> `839669264d4c484d88e19806c7807c3df654f146`
  - `archive/trae/agent-01590c5cd5621a2c-20261223` -> `5908fdc23c6667e9ab657320cc06cb4500aeb428`
- 恢复单个已 tag 分支：在对应仓库执行 `git fetch origin <tag名> && git push origin refs/tags/<tag名>:refs/heads/<原分支名>`。
- 恢复未打 tag 的已删分支：其 tip 已在 `main` 或 `next` 中（可用删前 txt 中的 SHA 直接 `git push origin <SHA>:refs/heads/<原分支名>` 恢复）。
