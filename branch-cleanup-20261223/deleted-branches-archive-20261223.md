# 待删/已删分支存档（2026-12-23）

生成于删除前；每条记录包含分支名、tip SHA、tip 提交说明、关联 PR（含 PR ref 保留情况）、主线包含关系及恢复方式。


## 汇总

| 仓库 | 删除前远端分支数 | 计划删除总数 | 其中 `trae/agent-*` | 非 agent 删除 | 需新建 archive tag 数 |
|---|---|---|---|---|---|
| avatr06-hub | 150 | 93 | 93 | 0 | 56 |
| avatr06-surge | 118 | 88 | 82 | 6 | 25 |

### `avatr06-hub` :: `trae/agent-01590c5cd5621a2c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`5908fdc23c6667e9ab657320cc06cb4500aeb428`
- tip 作者/时间：traeagent / 2026-12-16T00:37:40+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-01590c5cd5621a2c-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-01590c5cd5621a2c-20261223:refs/heads/trae/agent-01590c5cd5621a2c`

---

### `avatr06-hub` :: `trae/agent-01d66c2a00611295`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-01d66c2a00611295`

---

### `avatr06-hub` :: `trae/agent-02e5e6d6140ef669`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`700d01dd130bceecdae281576c7bc4226c02a077`
- tip 作者/时间：traeagent / 2026-12-16T02:36:03+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-02e5e6d6140ef669-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-02e5e6d6140ef669-20261223:refs/heads/trae/agent-02e5e6d6140ef669`

---

### `avatr06-hub` :: `trae/agent-0ff56a3622ecf131`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`2de0a58093017dcfe1589306eb12ae089a49a00e`
- tip 作者/时间：traeagent / 2026-12-15T09:44:22+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-0ff56a3622ecf131-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-0ff56a3622ecf131-20261223:refs/heads/trae/agent-0ff56a3622ecf131`

---

### `avatr06-hub` :: `trae/agent-104b95735ba7e8f2`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`35f4d9e556bbe10d485f632546f2d4f6ea5fa4b3`
- tip 作者/时间：traeagent / 2026-12-16T08:10:35+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-104b95735ba7e8f2-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-104b95735ba7e8f2-20261223:refs/heads/trae/agent-104b95735ba7e8f2`

---

### `avatr06-hub` :: `trae/agent-11c6387ba6bf7cc3`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`dcb6e91414127a808ee28694418f3591c7197373`
- tip 作者/时间：traeagent / 2026-12-14T23:29:17+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-11c6387ba6bf7cc3-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-11c6387ba6bf7cc3-20261223:refs/heads/trae/agent-11c6387ba6bf7cc3`

---

### `avatr06-hub` :: `trae/agent-12eff04eda23ba7b`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`86a3240741a03005ca72beeacf91df8aa1da2ab3`
- tip 作者/时间：traeagent / 2026-12-16T13:18:20+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-12eff04eda23ba7b-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-12eff04eda23ba7b-20261223:refs/heads/trae/agent-12eff04eda23ba7b`

---

### `avatr06-hub` :: `trae/agent-14af16ae612525c0`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`6a23d3ff05abcbca4b9b29634fc7295765ae1447`
- tip 作者/时间：traeagent / 2026-12-15T07:39:48+08:00
- 相对 main / next 独有提交数（ahead_by）：3 / 3
- 恢复 tag：`archive/trae/agent-14af16ae612525c0-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-14af16ae612525c0-20261223:refs/heads/trae/agent-14af16ae612525c0`

---

### `avatr06-hub` :: `trae/agent-15a7753dde09669c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`151666e2bb0399df1f7f9ad18c4721fae9590fdf`
- tip 作者/时间：traeagent / 2026-12-20T11:08:27+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 2
- 恢复 tag：`archive/trae/agent-15a7753dde09669c-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-15a7753dde09669c-20261223:refs/heads/trae/agent-15a7753dde09669c`

---

### `avatr06-hub` :: `trae/agent-1658e8fb1c6550ec`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`1f320986285820677d68c6e5eeb91c37be069b9d`
- tip 作者/时间：traeagent / 2026-12-16T18:02:17+08:00
- 相对 main / next 独有提交数（ahead_by）：3 / 3
- 恢复 tag：`archive/trae/agent-1658e8fb1c6550ec-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-1658e8fb1c6550ec-20261223:refs/heads/trae/agent-1658e8fb1c6550ec`

---

### `avatr06-hub` :: `trae/agent-17c83ea8b6d7dd6c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`076014eff9664b15965999775b13e700436f9d8f`
- tip 作者/时间：traeagent / 2026-12-16T11:13:09+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-17c83ea8b6d7dd6c-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-17c83ea8b6d7dd6c-20261223:refs/heads/trae/agent-17c83ea8b6d7dd6c`

---

### `avatr06-hub` :: `trae/agent-1832c5ee7a9c37b9`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-1832c5ee7a9c37b9`

---

### `avatr06-hub` :: `trae/agent-1933bcd307083e1a`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-1933bcd307083e1a`

---

### `avatr06-hub` :: `trae/agent-1b418b3dd0362781`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`fe0509e940d420d2fa68b807876fd08d925eb8c4`
- tip 作者/时间：traeagent / 2026-12-17T12:40:29+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-1b418b3dd0362781-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-1b418b3dd0362781-20261223:refs/heads/trae/agent-1b418b3dd0362781`

---

### `avatr06-hub` :: `trae/agent-1dd4d2f02d42a25b`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`9f09d54e4ed94049c1221085d89f0d0ba1750b3e`
- tip 作者/时间：traeagent / 2026-12-16T00:05:36+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-1dd4d2f02d42a25b-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-1dd4d2f02d42a25b-20261223:refs/heads/trae/agent-1dd4d2f02d42a25b`

---

### `avatr06-hub` :: `trae/agent-1e2935a9538756e9`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`5517277a6e2c0bd38a68944f24907688f9f89350`
- tip 作者/时间：traeagent / 2026-12-17T20:29:22+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-1e2935a9538756e9-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-1e2935a9538756e9-20261223:refs/heads/trae/agent-1e2935a9538756e9`

---

### `avatr06-hub` :: `trae/agent-1ea65f687bd53c01`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`266ad1926273ee169b4dbbf8b70173f9ceda789e`
- tip 作者/时间：traeagent / 2026-12-18T13:29:01+08:00
- 相对 main / next 独有提交数（ahead_by）：18 / 18
- 恢复 tag：`archive/trae/agent-1ea65f687bd53c01-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-1ea65f687bd53c01-20261223:refs/heads/trae/agent-1ea65f687bd53c01`

---

### `avatr06-hub` :: `trae/agent-21b7576bac356a12`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`45f9da036612527f9f0f3cb8bfe7821688bfafc9`
- tip 作者/时间：traeagent / 2026-12-16T22:08:01+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-21b7576bac356a12-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-21b7576bac356a12-20261223:refs/heads/trae/agent-21b7576bac356a12`

---

### `avatr06-hub` :: `trae/agent-2240259d98991ecb`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`1e1cf9b84f7059a3a3c96155a7106265b79509ca`
- tip 作者/时间：traeagent / 2026-12-15T21:18:39+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-2240259d98991ecb-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-2240259d98991ecb-20261223:refs/heads/trae/agent-2240259d98991ecb`

---

### `avatr06-hub` :: `trae/agent-22d9b265ada40dbd`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`c0d8af521f4e73c9f3ff56e3a24a670d254c3287`
- tip 作者/时间：traeagent / 2026-12-19T23:50:09+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 2
- 恢复 tag：`archive/trae/agent-22d9b265ada40dbd-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-22d9b265ada40dbd-20261223:refs/heads/trae/agent-22d9b265ada40dbd`

---

### `avatr06-hub` :: `trae/agent-2e3524795bdc1a9f`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-2e3524795bdc1a9f`

---

### `avatr06-hub` :: `trae/agent-347cda8c0c67537c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`7cdef4df9bac86f1fc1a1d165a5fe15c915ad65c`
- tip 作者/时间：traeagent / 2026-12-18T16:27:38+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-347cda8c0c67537c-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-347cda8c0c67537c-20261223:refs/heads/trae/agent-347cda8c0c67537c`

---

### `avatr06-hub` :: `trae/agent-39c537a2d13a09ef`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`cb87ece3114a9a269805ec3d39187d7f2fb5e968`
- tip 作者/时间：traeagent / 2026-12-15T13:13:54+08:00
- 相对 main / next 独有提交数（ahead_by）：6 / 6
- 恢复 tag：`archive/trae/agent-39c537a2d13a09ef-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-39c537a2d13a09ef-20261223:refs/heads/trae/agent-39c537a2d13a09ef`

---

### `avatr06-hub` :: `trae/agent-3cc5bbb30804ed89`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`6d34cdc6cecb0c28371f4950c0d6b6278c1c3fa6`
- tip 作者/时间：traeagent / 2026-12-18T22:10:58+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-3cc5bbb30804ed89-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-3cc5bbb30804ed89-20261223:refs/heads/trae/agent-3cc5bbb30804ed89`

---

### `avatr06-hub` :: `trae/agent-4020e5beb343d13c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`03599b72435a9835826f9bcb60b0345aca2badb8`
- tip 作者/时间：traeagent / 2026-12-15T22:17:57+08:00
- 相对 main / next 独有提交数（ahead_by）：5 / 5
- 恢复 tag：`archive/trae/agent-4020e5beb343d13c-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-4020e5beb343d13c-20261223:refs/heads/trae/agent-4020e5beb343d13c`

---

### `avatr06-hub` :: `trae/agent-403b730e684a7e2d`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-403b730e684a7e2d`

---

### `avatr06-hub` :: `trae/agent-40922efed74b3dcb`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-40922efed74b3dcb`

---

### `avatr06-hub` :: `trae/agent-4247891200acb9f4`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`c53e210c41cd9e62bf69c09af958800c53a4e5eb`
- tip 作者/时间：traeagent / 2026-12-15T14:40:48+08:00
- 相对 main / next 独有提交数（ahead_by）：8 / 8
- 恢复 tag：`archive/trae/agent-4247891200acb9f4-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-4247891200acb9f4-20261223:refs/heads/trae/agent-4247891200acb9f4`

---

### `avatr06-hub` :: `trae/agent-44d9d6a7497ded48`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-44d9d6a7497ded48`

---

### `avatr06-hub` :: `trae/agent-4a3ad96d4a7edae6`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-4a3ad96d4a7edae6`

---

### `avatr06-hub` :: `trae/agent-4bc341dd8f186942`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`82b90fd94945e02d4a6869d3f8307be35ae9ffe1`
- tip 作者/时间：架构师 / 2026-12-19T16:44:17+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 1
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> Merge commit '82f97cac848958808644ed6917586dd4c551c2a1' into release-main-20261219

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin 82b90fd94945e02d4a6869d3f8307be35ae9ffe1 && git push origin 82b90fd94945e02d4a6869d3f8307be35ae9ffe1:refs/heads/trae/agent-4bc341dd8f186942`

---

### `avatr06-hub` :: `trae/agent-4d1762391a675d73`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`dac2d89db496f97d305dc9a3d416e713a5547aae`
- tip 作者/时间：traeagent / 2026-12-15T19:34:09+08:00
- 相对 main / next 独有提交数（ahead_by）：13 / 13
- 恢复 tag：`archive/trae/agent-4d1762391a675d73-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-4d1762391a675d73-20261223:refs/heads/trae/agent-4d1762391a675d73`

---

### `avatr06-hub` :: `trae/agent-53c8136021865c9c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`0164804bc9b72d270707b2468d4cc913b90cd37f`
- tip 作者/时间：traeagent / 2026-12-15T10:59:32+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-53c8136021865c9c-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-53c8136021865c9c-20261223:refs/heads/trae/agent-53c8136021865c9c`

---

### `avatr06-hub` :: `trae/agent-541d10cfa7241efc`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`f1d197e8a197eb94581ffe62742b082948c7a261`
- tip 作者/时间：traeagent / 2026-12-16T00:25:11+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-541d10cfa7241efc-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-541d10cfa7241efc-20261223:refs/heads/trae/agent-541d10cfa7241efc`

---

### `avatr06-hub` :: `trae/agent-542304506578ac05`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-542304506578ac05`

---

### `avatr06-hub` :: `trae/agent-5903a9478d69793e`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`22379f1c4ec8e87d22ceaa72bd265cf64472cebe`
- tip 作者/时间：traeagent / 2026-12-18T21:26:01+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-5903a9478d69793e-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-5903a9478d69793e-20261223:refs/heads/trae/agent-5903a9478d69793e`

---

### `avatr06-hub` :: `trae/agent-59e2a091a89ecc23`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`c3034e5a40b0f6a79ffa70bd9a903cb1066292bf`
- tip 作者/时间：traeagent / 2026-12-16T09:48:49+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-59e2a091a89ecc23-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-59e2a091a89ecc23-20261223:refs/heads/trae/agent-59e2a091a89ecc23`

---

### `avatr06-hub` :: `trae/agent-5a6a4671c6c0067d`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`d539e9ef1b4eb97b0746f87fdadd4534ca85aed1`
- tip 作者/时间：traeagent / 2026-12-15T00:19:04+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-5a6a4671c6c0067d-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-5a6a4671c6c0067d-20261223:refs/heads/trae/agent-5a6a4671c6c0067d`

---

### `avatr06-hub` :: `trae/agent-5cc8cde815259e58`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-5cc8cde815259e58`

---

### `avatr06-hub` :: `trae/agent-5dd068179dd7a644`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-5dd068179dd7a644`

---

### `avatr06-hub` :: `trae/agent-6104b74a86d25c02`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`0d794f2ad3d21fa9d15a7e1057eea50d9cd81d07`
- tip 作者/时间：traeagent / 2026-12-19T10:58:47+08:00
- 相对 main / next 独有提交数（ahead_by）：4 / 4
- 恢复 tag：`archive/trae/agent-6104b74a86d25c02-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-6104b74a86d25c02-20261223:refs/heads/trae/agent-6104b74a86d25c02`

---

### `avatr06-hub` :: `trae/agent-6174ac8e57d9c9cf`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`587d295d2a6929de0b19162b9af84e3f8204d9cc`
- tip 作者/时间：traeagent / 2026-12-16T10:30:46+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-6174ac8e57d9c9cf-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-6174ac8e57d9c9cf-20261223:refs/heads/trae/agent-6174ac8e57d9c9cf`

---

### `avatr06-hub` :: `trae/agent-69f57c3e8a4a6c0c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-69f57c3e8a4a6c0c`

---

### `avatr06-hub` :: `trae/agent-6b52dc3c80c8e569`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`bb7f076a5db7fa7b62d57a54ea7551a9668ba0da`
- tip 作者/时间：traeagent / 2026-12-19T14:55:32+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-6b52dc3c80c8e569-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-6b52dc3c80c8e569-20261223:refs/heads/trae/agent-6b52dc3c80c8e569`

---

### `avatr06-hub` :: `trae/agent-6d27539acac327b4`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`c3571aaa4f9fc03d85fcd9d4d20bb6e6e516e9ac`
- tip 作者/时间：traeagent / 2026-12-16T07:23:59+08:00
- 相对 main / next 独有提交数（ahead_by）：3 / 3
- 恢复 tag：`archive/trae/agent-6d27539acac327b4-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-6d27539acac327b4-20261223:refs/heads/trae/agent-6d27539acac327b4`

---

### `avatr06-hub` :: `trae/agent-726c4456bdb28057`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-726c4456bdb28057`

---

### `avatr06-hub` :: `trae/agent-76e874d536fbd877`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-76e874d536fbd877`

---

### `avatr06-hub` :: `trae/agent-7aa892bc7e3239dc`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-7aa892bc7e3239dc`

---

### `avatr06-hub` :: `trae/agent-7d50587f16cbdb18`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`0a7d37d66eb18b36baf1d03a1b649334db66f665`
- tip 作者/时间：traeagent / 2026-12-16T00:08:08+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-7d50587f16cbdb18-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-7d50587f16cbdb18-20261223:refs/heads/trae/agent-7d50587f16cbdb18`

---

### `avatr06-hub` :: `trae/agent-7fde65d7dc32224a`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-7fde65d7dc32224a`

---

### `avatr06-hub` :: `trae/agent-890a4a537eb56f49`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`0ee850e409ed1798a4b2a20622eda8762c67b399`
- tip 作者/时间：traeagent / 2026-12-17T14:12:46+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-890a4a537eb56f49-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-890a4a537eb56f49-20261223:refs/heads/trae/agent-890a4a537eb56f49`

---

### `avatr06-hub` :: `trae/agent-8943a510e340d000`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`d99f60550ec6089f62b24c886ca356a671206830`
- tip 作者/时间：traeagent / 2026-12-18T07:07:56+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-8943a510e340d000-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-8943a510e340d000-20261223:refs/heads/trae/agent-8943a510e340d000`

---

### `avatr06-hub` :: `trae/agent-906cdcd9b1377cdb`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-906cdcd9b1377cdb`

---

### `avatr06-hub` :: `trae/agent-97437391fbb1cc65`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-97437391fbb1cc65`

---

### `avatr06-hub` :: `trae/agent-9794c9064b74da7e`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`ca35d42107e757efafbd0e1c8a510c8d07ccc7ef`
- tip 作者/时间：traeagent / 2026-12-15T19:33:11+08:00
- 相对 main / next 独有提交数（ahead_by）：14 / 14
- 恢复 tag：`archive/trae/agent-9794c9064b74da7e-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-9794c9064b74da7e-20261223:refs/heads/trae/agent-9794c9064b74da7e`

---

### `avatr06-hub` :: `trae/agent-9cc56573ea58e9d7`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-9cc56573ea58e9d7`

---

### `avatr06-hub` :: `trae/agent-a26cc83035ebfa6a`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-a26cc83035ebfa6a`

---

### `avatr06-hub` :: `trae/agent-a61cf9edd8d94cc0`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`d457d01167106c1c6e7ea2b75cd4e98af94a102d`
- tip 作者/时间：traeagent / 2026-12-16T23:46:59+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-a61cf9edd8d94cc0-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-a61cf9edd8d94cc0-20261223:refs/heads/trae/agent-a61cf9edd8d94cc0`

---

### `avatr06-hub` :: `trae/agent-a6a9de0804524a8f`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`76d9dd4c25ae6b5761f81535655ec59bde924fc0`
- tip 作者/时间：traeagent / 2026-12-15T10:26:22+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-a6a9de0804524a8f-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-a6a9de0804524a8f-20261223:refs/heads/trae/agent-a6a9de0804524a8f`

---

### `avatr06-hub` :: `trae/agent-a8b48a752023beb5`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-a8b48a752023beb5`

---

### `avatr06-hub` :: `trae/agent-aaec408b6901782f`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-aaec408b6901782f`

---

### `avatr06-hub` :: `trae/agent-b3f7bd10158e4c5f`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`21695475785c87d6b81cbb1fe727599a7d1ca028`
- tip 作者/时间：traeagent / 2026-12-15T23:29:35+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-b3f7bd10158e4c5f-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-b3f7bd10158e4c5f-20261223:refs/heads/trae/agent-b3f7bd10158e4c5f`

---

### `avatr06-hub` :: `trae/agent-b49520dd8029e8e3`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-b49520dd8029e8e3`

---

### `avatr06-hub` :: `trae/agent-b4dd36ae7ad35d7a`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`12c76a79387f347e9da99975a1abef7d13140e27`
- tip 作者/时间：traeagent / 2026-12-16T06:51:16+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-b4dd36ae7ad35d7a-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-b4dd36ae7ad35d7a-20261223:refs/heads/trae/agent-b4dd36ae7ad35d7a`

---

### `avatr06-hub` :: `trae/agent-b841e7614241ed99`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-b841e7614241ed99`

---

### `avatr06-hub` :: `trae/agent-b8e2bbeeb6c83192`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`d080f9d64cd5a8f0a8d5209a48ecd146b2243920`
- tip 作者/时间：traeagent / 2026-12-16T00:27:44+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-b8e2bbeeb6c83192-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-b8e2bbeeb6c83192-20261223:refs/heads/trae/agent-b8e2bbeeb6c83192`

---

### `avatr06-hub` :: `trae/agent-ba315fb83e7d71b8`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-ba315fb83e7d71b8`

---

### `avatr06-hub` :: `trae/agent-baf02d328c168dbf`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`e6fc07a4a2e2463379bed0742e8f922774ad1ee7`
- tip 作者/时间：traeagent / 2026-12-16T07:10:39+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-baf02d328c168dbf-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-baf02d328c168dbf-20261223:refs/heads/trae/agent-baf02d328c168dbf`

---

### `avatr06-hub` :: `trae/agent-bfb8d349575587ff`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`57975d8a44262fc10e2fc09e952b6a4003222936`
- tip 作者/时间：traeagent / 2026-12-16T00:22:31+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-bfb8d349575587ff-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-bfb8d349575587ff-20261223:refs/heads/trae/agent-bfb8d349575587ff`

---

### `avatr06-hub` :: `trae/agent-c335773d0feb1fd6`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`8486159f31e2fdbef8bd7a0eac343b1b9280529f`
- tip 作者/时间：traeagent / 2026-12-19T13:34:47+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-c335773d0feb1fd6-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-c335773d0feb1fd6-20261223:refs/heads/trae/agent-c335773d0feb1fd6`

---

### `avatr06-hub` :: `trae/agent-c6e9701a823c34bf`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-c6e9701a823c34bf`

---

### `avatr06-hub` :: `trae/agent-c722db825325937a`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`613424628061e432e336772ba9edc71aabba7b4f`
- tip 作者/时间：traeagent / 2026-12-15T21:39:25+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-c722db825325937a-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-c722db825325937a-20261223:refs/heads/trae/agent-c722db825325937a`

---

### `avatr06-hub` :: `trae/agent-c7fcaf3ff1633fbc`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`8d78766ac31740eeb46e9103e48831519ebefd7d`
- tip 作者/时间：traeagent / 2026-12-18T08:37:21+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-c7fcaf3ff1633fbc-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-c7fcaf3ff1633fbc-20261223:refs/heads/trae/agent-c7fcaf3ff1633fbc`

---

### `avatr06-hub` :: `trae/agent-cd027339d682c5ed`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-cd027339d682c5ed`

---

### `avatr06-hub` :: `trae/agent-ce0063ae86b8a09d`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`03fb33472760b334f890c4bfe3118de4fe5c2c22`
- tip 作者/时间：traeagent / 2026-12-17T19:54:37+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-ce0063ae86b8a09d-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-ce0063ae86b8a09d-20261223:refs/heads/trae/agent-ce0063ae86b8a09d`

---

### `avatr06-hub` :: `trae/agent-ce60e62b35885133`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`10334e97d4e36bb8f003f0c1b1e16c707fa60fcd`
- tip 作者/时间：traeagent / 2026-12-15T13:33:56+08:00
- 相对 main / next 独有提交数（ahead_by）：4 / 4
- 恢复 tag：`archive/trae/agent-ce60e62b35885133-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-ce60e62b35885133-20261223:refs/heads/trae/agent-ce60e62b35885133`

---

### `avatr06-hub` :: `trae/agent-d201b952a1965bfc`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`8bda7a35b3dabcc6f5f490194ae58c428bea726e`
- tip 作者/时间：traeagent / 2026-12-16T12:12:38+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin 8bda7a35b3dabcc6f5f490194ae58c428bea726e && git push origin 8bda7a35b3dabcc6f5f490194ae58c428bea726e:refs/heads/trae/agent-d201b952a1965bfc`

---

### `avatr06-hub` :: `trae/agent-d20e7c968f6f5c03`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`3290ab1133c2b6b592bc18cadc20a26b7e7a555f`
- tip 作者/时间：traeagent / 2026-12-15T23:02:44+08:00
- 相对 main / next 独有提交数（ahead_by）：4 / 4
- 恢复 tag：`archive/trae/agent-d20e7c968f6f5c03-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-d20e7c968f6f5c03-20261223:refs/heads/trae/agent-d20e7c968f6f5c03`

---

### `avatr06-hub` :: `trae/agent-d77b66add47dee0b`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-d77b66add47dee0b`

---

### `avatr06-hub` :: `trae/agent-dd4c28812fb420e6`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`1cb7fa5147effdeec5d22b73cb5384a962938d75`
- tip 作者/时间：18045282605 / 2026-12-16T07:17:30+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> ci: 增加项目红线门禁检查 (#3)
> 
> 新增 scripts/check-redlines.mjs，覆盖冻结值一致性、迁移峰值≤40px/帧、字号白名单、生成物纪律、左右禁区条款存在性；CI 在构建产物校验后运行该门禁。
> 
> Co-authored-by: trae-solo-agent <solo-agent@trae.ai>
> Co-authored-by: 18045282605 <18045282605@users.noreply.github.com>

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin 1cb7fa5147effdeec5d22b73cb5384a962938d75 && git push origin 1cb7fa5147effdeec5d22b73cb5384a962938d75:refs/heads/trae/agent-dd4c28812fb420e6`

---

### `avatr06-hub` :: `trae/agent-df6f6871bbde6b22`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`d5ecdb5d62909f15001482e207064757d9b61e0b`
- tip 作者/时间：traeagent / 2026-12-15T22:28:46+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-df6f6871bbde6b22-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-df6f6871bbde6b22-20261223:refs/heads/trae/agent-df6f6871bbde6b22`

---

### `avatr06-hub` :: `trae/agent-e0f5c18067b71591`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-e0f5c18067b71591`

---

### `avatr06-hub` :: `trae/agent-e1524340c146ed72`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`b68697104fd6fbde314ba34bd746ee9f236a30ec`
- tip 作者/时间：traeagent / 2026-12-18T08:22:25+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-e1524340c146ed72-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-e1524340c146ed72-20261223:refs/heads/trae/agent-e1524340c146ed72`

---

### `avatr06-hub` :: `trae/agent-e5e125f384025fce`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-e5e125f384025fce`

---

### `avatr06-hub` :: `trae/agent-e619dbd9d3a1d3b6`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-e619dbd9d3a1d3b6`

---

### `avatr06-hub` :: `trae/agent-ea0b5fd5d075871a`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-ea0b5fd5d075871a`

---

### `avatr06-hub` :: `trae/agent-ea39b0527579fd64`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`e00586cc8a7fb65a6aa222d7dd553962134c2552`
- tip 作者/时间：traeagent / 2026-12-16T09:49:20+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-ea39b0527579fd64-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-ea39b0527579fd64-20261223:refs/heads/trae/agent-ea39b0527579fd64`

---

### `avatr06-hub` :: `trae/agent-f1c820c7974346cc`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fbddf1678b365e2e0e572eefc119c594703f3b2c`
- tip 作者/时间：18045282605 / 2026-12-16T18:30:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: 合入 spec/nav-contract-v0.1（HMI 导航信号契约）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fbddf1678b365e2e0e572eefc119c594703f3b2c && git push origin fbddf1678b365e2e0e572eefc119c594703f3b2c:refs/heads/trae/agent-f1c820c7974346cc`

---

### `avatr06-hub` :: `trae/agent-f2b11012920dc9e4`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`95212fb7b45e8f4efe581f4a61da94f9a389c9e2`
- tip 作者/时间：traeagent / 2026-12-18T16:57:48+08:00
- 相对 main / next 独有提交数（ahead_by）：7 / 7
- 恢复 tag：`archive/trae/agent-f2b11012920dc9e4-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-f2b11012920dc9e4-20261223:refs/heads/trae/agent-f2b11012920dc9e4`

---

### `avatr06-hub` :: `trae/agent-f541454e2cc46f56`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`f46af833a5fe42aaf2d0ade054981ffef747382a`
- tip 作者/时间：traeagent / 2026-12-15T08:06:14+08:00
- 相对 main / next 独有提交数（ahead_by）：13 / 13
- 恢复 tag：`archive/trae/agent-f541454e2cc46f56-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-f541454e2cc46f56-20261223:refs/heads/trae/agent-f541454e2cc46f56`

---

### `avatr06-hub` :: `trae/agent-f8042ecfe6fe3127`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`0718144f75f79630837863f844a0f15cbd9ffcbe`
- tip 作者/时间：traeagent / 2026-12-18T15:19:39+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin 0718144f75f79630837863f844a0f15cbd9ffcbe && git push origin 0718144f75f79630837863f844a0f15cbd9ffcbe:refs/heads/trae/agent-f8042ecfe6fe3127`

---

### `avatr06-hub` :: `trae/agent-fe6c6dcfc1409b19`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`f29fd9370bc685e5640d631f82c3ec70be39cae1`
- tip 作者/时间：traeagent / 2026-12-15T23:27:34+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-fe6c6dcfc1409b19-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-fe6c6dcfc1409b19-20261223:refs/heads/trae/agent-fe6c6dcfc1409b19`

---

### `avatr06-hub` :: `trae/agent-fff6ba3670cbb6c4`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`be04a1eda1698cc2206c459b7a9860dd400288f1`
- tip 作者/时间：traeagent / 2026-12-16T13:08:49+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-fff6ba3670cbb6c4-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-fff6ba3670cbb6c4-20261223:refs/heads/trae/agent-fff6ba3670cbb6c4`

---

### `avatr06-surge` :: `trae/agent-02a3ed742df1d54e`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-02a3ed742df1d54e`

---

### `avatr06-surge` :: `trae/agent-0674855fa8058680`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-0674855fa8058680`

---

### `avatr06-surge` :: `trae/agent-07fa866e4fa4c10a`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-07fa866e4fa4c10a`

---

### `avatr06-surge` :: `trae/agent-09a88048d374a846`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`b1d39e3e4283d0aef3d75af3262c681f5780c2f4`
- tip 作者/时间：traeagent / 2026-12-22T10:54:13+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 2
- 恢复 tag：`archive/trae/agent-09a88048d374a846-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-09a88048d374a846-20261223:refs/heads/trae/agent-09a88048d374a846`

---

### `avatr06-surge` :: `trae/agent-0bc4372b6a6ae7c4`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-0bc4372b6a6ae7c4`

---

### `avatr06-surge` :: `trae/agent-1002ca3a9e71c371`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-1002ca3a9e71c371`

---

### `avatr06-surge` :: `trae/agent-119cd213700174f1`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-119cd213700174f1`

---

### `avatr06-surge` :: `trae/agent-159494c5989664b5`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-159494c5989664b5`

---

### `avatr06-surge` :: `trae/agent-19ccb3c41c33e6bf`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-19ccb3c41c33e6bf`

---

### `avatr06-surge` :: `trae/agent-19e2b7d5577545c8`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`0733a2aae78eee4a113181cff664b9d1b064808d`
- tip 作者/时间：traeagent / 2026-12-18T07:38:10+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-19e2b7d5577545c8-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-19e2b7d5577545c8-20261223:refs/heads/trae/agent-19e2b7d5577545c8`

---

### `avatr06-surge` :: `trae/agent-1ae01c03a001b124`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`771c194c1c317e67865b93d344798a4ee14ba021`
- tip 作者/时间：traeagent / 2026-12-19T17:20:08+08:00
- 相对 main / next 独有提交数（ahead_by）：3 / 3
- 恢复 tag：`archive/trae/agent-1ae01c03a001b124-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-1ae01c03a001b124-20261223:refs/heads/trae/agent-1ae01c03a001b124`

---

### `avatr06-surge` :: `trae/agent-1b06ef1beac0c01c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-1b06ef1beac0c01c`

---

### `avatr06-surge` :: `trae/agent-1bd5834e4f158bd7`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`703bc541fb3000a00e53c33d6c668e4af98d51ec`
- tip 作者/时间：traeagent / 2026-12-17T23:42:51+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 2
- 恢复 tag：`archive/trae/agent-1bd5834e4f158bd7-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-1bd5834e4f158bd7-20261223:refs/heads/trae/agent-1bd5834e4f158bd7`

---

### `avatr06-surge` :: `trae/agent-1c03a73a12165a96`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-1c03a73a12165a96`

---

### `avatr06-surge` :: `trae/agent-1d888c2903706f77`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-1d888c2903706f77`

---

### `avatr06-surge` :: `trae/agent-1e594720b698aedb`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-1e594720b698aedb`

---

### `avatr06-surge` :: `trae/agent-1fd749337eb31d9b`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`bfc924720ba0efc7b09e2100f4a4d5e27171df15`
- tip 作者/时间：traeagent / 2026-12-16T14:12:18+08:00
- 相对 main / next 独有提交数（ahead_by）：3 / 3
- 恢复 tag：`archive/trae/agent-1fd749337eb31d9b-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-1fd749337eb31d9b-20261223:refs/heads/trae/agent-1fd749337eb31d9b`

---

### `avatr06-surge` :: `trae/agent-27776abe69928e49`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`dfeed09b042992cf25dd6169ee62d34cf93ec73e`
- tip 作者/时间：traeagent / 2026-12-17T23:16:12+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-27776abe69928e49-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-27776abe69928e49-20261223:refs/heads/trae/agent-27776abe69928e49`

---

### `avatr06-surge` :: `trae/agent-2a077637fd00abb5`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-2a077637fd00abb5`

---

### `avatr06-surge` :: `trae/agent-2a0c605b2b5c7337`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-2a0c605b2b5c7337`

---

### `avatr06-surge` :: `trae/agent-2ac14acded48f0d4`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-2ac14acded48f0d4`

---

### `avatr06-surge` :: `trae/agent-2b9d3e5070af845c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`af853eb8910d20365b8dda20dc249a5b86a67494`
- tip 作者/时间：traeagent / 2026-12-18T09:47:24+08:00
- 相对 main / next 独有提交数（ahead_by）：5 / 5
- 恢复 tag：`archive/trae/agent-2b9d3e5070af845c-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-2b9d3e5070af845c-20261223:refs/heads/trae/agent-2b9d3e5070af845c`

---

### `avatr06-surge` :: `trae/agent-2e7b8e942d89100c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-2e7b8e942d89100c`

---

### `avatr06-surge` :: `trae/agent-32903278abdb79cd`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`bd25e101ebbf03e84b01c70c9c1da70ad095bc0d`
- tip 作者/时间：18045282605 / 2026-12-22T12:34:33+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 57
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> merge: promote rc/overlay-founder-20261221 to main (seam 900 smooth, #19/#21, single rc package)

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin bd25e101ebbf03e84b01c70c9c1da70ad095bc0d && git push origin bd25e101ebbf03e84b01c70c9c1da70ad095bc0d:refs/heads/trae/agent-32903278abdb79cd`

---

### `avatr06-surge` :: `trae/agent-35406322e853dfe7`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`c180693e7683a06daa0ae855d89fc0fad4d4fd48`
- tip 作者/时间：traeagent / 2026-12-17T22:19:19+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin c180693e7683a06daa0ae855d89fc0fad4d4fd48 && git push origin c180693e7683a06daa0ae855d89fc0fad4d4fd48:refs/heads/trae/agent-35406322e853dfe7`

---

### `avatr06-surge` :: `trae/agent-3930342b50808b96`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`f1b615413f2e6380aefb43ed4c4899d9077e2382`
- tip 作者/时间：traeagent / 2026-12-19T09:15:51+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-3930342b50808b96-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-3930342b50808b96-20261223:refs/heads/trae/agent-3930342b50808b96`

---

### `avatr06-surge` :: `trae/agent-3a36a97acb7efcc3`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-3a36a97acb7efcc3`

---

### `avatr06-surge` :: `trae/agent-3aa2b3552dd90037`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`1e862a5dd91f77f636b188eedb8000c43edf7366`
- tip 作者/时间：traeagent / 2026-12-17T22:32:14+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-3aa2b3552dd90037-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-3aa2b3552dd90037-20261223:refs/heads/trae/agent-3aa2b3552dd90037`

---

### `avatr06-surge` :: `trae/agent-3fb11affc8ec278f`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-3fb11affc8ec278f`

---

### `avatr06-surge` :: `trae/agent-4334a884bebc4f9c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-4334a884bebc4f9c`

---

### `avatr06-surge` :: `trae/agent-46e3602624e30a88`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-46e3602624e30a88`

---

### `avatr06-surge` :: `trae/agent-4fa4acecb6e8fc7e`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-4fa4acecb6e8fc7e`

---

### `avatr06-surge` :: `trae/agent-56116de517bcb49c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-56116de517bcb49c`

---

### `avatr06-surge` :: `trae/agent-591235e7786be137`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`94c9737d042f230865ce389c2a05202aee9ce5db`
- tip 作者/时间：traeagent / 2026-12-20T19:20:24+08:00
- 相对 main / next 独有提交数（ahead_by）：14 / 14
- 恢复 tag：`archive/trae/agent-591235e7786be137-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-591235e7786be137-20261223:refs/heads/trae/agent-591235e7786be137`

---

### `avatr06-surge` :: `trae/agent-5a8c45f572f3f55a`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-5a8c45f572f3f55a`

---

### `avatr06-surge` :: `trae/agent-5ab29ce78473bbef`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`9631e612db619b9c5dae9b945b54b77bde1213dc`
- tip 作者/时间：traeagent / 2026-12-17T23:50:22+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-5ab29ce78473bbef-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-5ab29ce78473bbef-20261223:refs/heads/trae/agent-5ab29ce78473bbef`

---

### `avatr06-surge` :: `trae/agent-5b072c4f61385940`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-5b072c4f61385940`

---

### `avatr06-surge` :: `trae/agent-5be8a7c87e7c03d0`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-5be8a7c87e7c03d0`

---

### `avatr06-surge` :: `trae/agent-5c6d2f263834e086`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-5c6d2f263834e086`

---

### `avatr06-surge` :: `trae/agent-5f7cf0fd9f76978e`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`43d0d7ca2d65fbfb479329104304469f435914ef`
- tip 作者/时间：traeagent / 2026-12-18T16:24:22+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-5f7cf0fd9f76978e-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-5f7cf0fd9f76978e-20261223:refs/heads/trae/agent-5f7cf0fd9f76978e`

---

### `avatr06-surge` :: `trae/agent-616774922b8e48ec`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`502c4f62ddf848a6fecf80dfa1ed2bec2246b8fa`
- tip 作者/时间：traeagent / 2026-12-21T08:38:31+08:00
- 相对 main / next 独有提交数（ahead_by）：2 / 3
- 恢复 tag：`archive/trae/agent-616774922b8e48ec-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-616774922b8e48ec-20261223:refs/heads/trae/agent-616774922b8e48ec`

---

### `avatr06-surge` :: `trae/agent-631c4ac1367e0693`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-631c4ac1367e0693`

---

### `avatr06-surge` :: `trae/agent-662b6f9e9ff23757`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-662b6f9e9ff23757`

---

### `avatr06-surge` :: `trae/agent-66ff2a2dc1d1ebb9`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-66ff2a2dc1d1ebb9`

---

### `avatr06-surge` :: `trae/agent-6a48516c056dc5a5`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`aa6c96e9670e174e70b8a53e627d300d53a22d99`
- tip 作者/时间：traeagent / 2026-12-22T10:29:13+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 2
- 恢复 tag：`archive/trae/agent-6a48516c056dc5a5-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-6a48516c056dc5a5-20261223:refs/heads/trae/agent-6a48516c056dc5a5`

---

### `avatr06-surge` :: `trae/agent-75d0c33b8f2acaef`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`c06691a3219032f70950a619b66d3ab28252c113`
- tip 作者/时间：traeagent / 2026-12-15T23:47:52+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-75d0c33b8f2acaef-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-75d0c33b8f2acaef-20261223:refs/heads/trae/agent-75d0c33b8f2acaef`

---

### `avatr06-surge` :: `trae/agent-7ccf076b40b64a33`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-7ccf076b40b64a33`

---

### `avatr06-surge` :: `trae/agent-7dba1018619d2719`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-7dba1018619d2719`

---

### `avatr06-surge` :: `trae/agent-803d281ec1a4b6f7`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-803d281ec1a4b6f7`

---

### `avatr06-surge` :: `trae/agent-851769964541f996`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-851769964541f996`

---

### `avatr06-surge` :: `trae/agent-8847c3fdc88a9e0b`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-8847c3fdc88a9e0b`

---

### `avatr06-surge` :: `trae/agent-8ac289766efdeaae`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-8ac289766efdeaae`

---

### `avatr06-surge` :: `trae/agent-909cdd9e0db7e9d2`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`389f9bae7117bf00107007cb11ab48e177833aab`
- tip 作者/时间：traeagent / 2026-12-17T23:12:27+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-909cdd9e0db7e9d2-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-909cdd9e0db7e9d2-20261223:refs/heads/trae/agent-909cdd9e0db7e9d2`

---

### `avatr06-surge` :: `trae/agent-90c9b8f5855e1c8e`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-90c9b8f5855e1c8e`

---

### `avatr06-surge` :: `trae/agent-9672c3c253f0c0ba`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`3cd71e9ff2fce0f10310f2d7163634295c0ef6b8`
- tip 作者/时间：traeagent / 2026-12-18T15:00:00+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-9672c3c253f0c0ba-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-9672c3c253f0c0ba-20261223:refs/heads/trae/agent-9672c3c253f0c0ba`

---

### `avatr06-surge` :: `trae/agent-977ee96de1544e2c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-977ee96de1544e2c`

---

### `avatr06-surge` :: `trae/agent-9909e128897165f1`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`ede1b22e9ada2215fe3c864faf59dacd8a9febc0`
- tip 作者/时间：traeagent / 2026-12-19T12:43:43+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-9909e128897165f1-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-9909e128897165f1-20261223:refs/heads/trae/agent-9909e128897165f1`

---

### `avatr06-surge` :: `trae/agent-9951393af165445e`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-9951393af165445e`

---

### `avatr06-surge` :: `trae/agent-9a0932aa465ae0c9`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-9a0932aa465ae0c9`

---

### `avatr06-surge` :: `trae/agent-9df51e77004acbd1`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-9df51e77004acbd1`

---

### `avatr06-surge` :: `trae/agent-a5d86e199e4733f4`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`709c92018b5546cb3773abd9c9464d5d3d7ea29b`
- tip 作者/时间：traeagent / 2026-12-21T10:37:08+08:00
- 相对 main / next 独有提交数（ahead_by）：6 / 7
- 恢复 tag：`archive/trae/agent-a5d86e199e4733f4-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-a5d86e199e4733f4-20261223:refs/heads/trae/agent-a5d86e199e4733f4`

---

### `avatr06-surge` :: `trae/agent-aab9f240ee28e4b7`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-aab9f240ee28e4b7`

---

### `avatr06-surge` :: `trae/agent-acfc14f9bf0890b3`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-acfc14f9bf0890b3`

---

### `avatr06-surge` :: `trae/agent-af77e76c9efb7ad2`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-af77e76c9efb7ad2`

---

### `avatr06-surge` :: `trae/agent-b093e098f046edc0`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-b093e098f046edc0`

---

### `avatr06-surge` :: `trae/agent-b1e3013016922f90`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-b1e3013016922f90`

---

### `avatr06-surge` :: `trae/agent-b844a9f4864c6c6f`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`3259c29e12b0141ae83a1b93f2acfe383986cd0d`
- tip 作者/时间：traeagent / 2026-12-18T21:02:34+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-b844a9f4864c6c6f-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-b844a9f4864c6c6f-20261223:refs/heads/trae/agent-b844a9f4864c6c6f`

---

### `avatr06-surge` :: `trae/agent-b883d38743051a91`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-b883d38743051a91`

---

### `avatr06-surge` :: `trae/agent-be3d0d2ae222c59c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-be3d0d2ae222c59c`

---

### `avatr06-surge` :: `trae/agent-c16430d39a864ed6`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-c16430d39a864ed6`

---

### `avatr06-surge` :: `trae/agent-c2304ef6b7ffa0fe`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`7c9576aea2d1ddd75925bb2a8345fd0c93a613b7`
- tip 作者/时间：traeagent / 2026-12-20T11:08:27+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-c2304ef6b7ffa0fe-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-c2304ef6b7ffa0fe-20261223:refs/heads/trae/agent-c2304ef6b7ffa0fe`

---

### `avatr06-surge` :: `trae/agent-c919bbc45c5806ee`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-c919bbc45c5806ee`

---

### `avatr06-surge` :: `trae/agent-cc70849ec4b47026`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-cc70849ec4b47026`

---

### `avatr06-surge` :: `trae/agent-d8baf7a857749f3c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-d8baf7a857749f3c`

---

### `avatr06-surge` :: `trae/agent-df42321915f7d1a6`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`e5d504b75b337c1e355d2b4c43fe9ea8fb908440`
- tip 作者/时间：traeagent / 2026-12-19T13:42:29+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-df42321915f7d1a6-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-df42321915f7d1a6-20261223:refs/heads/trae/agent-df42321915f7d1a6`

---

### `avatr06-surge` :: `trae/agent-e5628bfdc0781e8c`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fd87b7c537efdd44df440a4792488eb31b31ecc1`
- tip 作者/时间：18045282605 / 2026-12-20T17:27:57+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 1
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> docs: 新增根 README —— 卡片墙开发 / 接口 / 使用 / 接入总结（v2.0.1）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fd87b7c537efdd44df440a4792488eb31b31ecc1 && git push origin fd87b7c537efdd44df440a4792488eb31b31ecc1:refs/heads/trae/agent-e5628bfdc0781e8c`

---

### `avatr06-surge` :: `trae/agent-e70f1c04691756ee`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-e70f1c04691756ee`

---

### `avatr06-surge` :: `trae/agent-e9d4349338af394a`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`fd87b7c537efdd44df440a4792488eb31b31ecc1`
- tip 作者/时间：18045282605 / 2026-12-20T17:27:57+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 1
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> docs: 新增根 README —— 卡片墙开发 / 接口 / 使用 / 接入总结（v2.0.1）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin fd87b7c537efdd44df440a4792488eb31b31ecc1 && git push origin fd87b7c537efdd44df440a4792488eb31b31ecc1:refs/heads/trae/agent-e9d4349338af394a`

---

### `avatr06-surge` :: `trae/agent-ea3fce85bf5a7868`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`c38f9654cdc21723c6e532a6000e7f22836237d4`
- tip 作者/时间：traeagent / 2026-12-20T01:00:57+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-ea3fce85bf5a7868-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-ea3fce85bf5a7868-20261223:refs/heads/trae/agent-ea3fce85bf5a7868`

---

### `avatr06-surge` :: `trae/agent-eb6ef79e3349a78e`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-eb6ef79e3349a78e`

---

### `avatr06-surge` :: `trae/agent-f0ffa9728cc903fd`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（独有提交先打 archive tag）
- 分类：`rule5-agent-batch`
- tip SHA：`795a4f5a166982e0cb1d05c6afb72ec7e438a583`
- tip 作者/时间：traeagent / 2026-12-19T09:16:18+08:00
- 相对 main / next 独有提交数（ahead_by）：1 / 1
- 恢复 tag：`archive/trae/agent-f0ffa9728cc903fd-20261223`（删除前先推送并核对）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git push origin archive/trae/agent-f0ffa9728cc903fd-20261223:refs/heads/trae/agent-f0ffa9728cc903fd`

---

### `avatr06-surge` :: `trae/agent-fbf4a4be85f65894`
- 计划删除原因：规则5：trae/agent-* 快照整批删除（tip 已包含于 main 或 next，无独有提交）
- 分类：`rule5-agent-batch`
- tip SHA：`da5edda679adb2dd1d5b3bfa8acbc6e761f93490`
- tip 作者/时间：18045282605 / 2026-12-14T22:15:12+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> init: 阿维塔06 卡片墙工程（源码 + 接口规格 + 构建脚本）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490 && git push origin da5edda679adb2dd1d5b3bfa8acbc6e761f93490:refs/heads/trae/agent-fbf4a4be85f65894`

---

### `avatr06-surge` :: `feat/lean-ui`
- 计划删除原因：规则2a：主屏精简分支，已完全合入 main 与 next（Compare ahead_by 均为 0，独有提交 0）
- 分类：`rule2a-merged-zero-ahead`
- tip SHA：`bab67d016fe99ee334e06228d088ab17799b4058`
- tip 作者/时间：HMI Architect / 2026-12-18T09:31:52+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> feat(lean-ui): 主屏精简为 3D 车模+场景，设置页仅保留三项远端联动

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin bab67d016fe99ee334e06228d088ab17799b4058 && git push origin bab67d016fe99ee334e06228d088ab17799b4058:refs/heads/feat/lean-ui`

---

### `avatr06-surge` :: `feat/linkage-pr5-rebase`
- 计划删除原因：规则2a：主屏联动 PR #6 已合入 next，tip 同时为 main 与 next 祖先（ahead_by 均为 0，独有提交 0）
- 分类：`rule2a-merged-zero-ahead`
- tip SHA：`73e4df6ce7a09d2dbea41de16a3d755993e4c5a2`
- tip 作者/时间：trae / 2026-12-19T13:41:53+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> feat(linkage): 主屏 7 开关预演/消费闭环 + 近光/逐车门/充电镜像

- 关联 PR：
- PR #6 [MERGED]（base `next`）：feat(linkage): v2 linkSettings 投影 + fields 元数据 + 字段级降级
  - URL: https://github.com/18045282605/avatr06-surge/pull/6
  - `refs/pull/6/head` = `73e4df6ce7a09d2dbea41de16a3d755993e4c5a2`（与分支 tip 一致）
- 恢复分支命令：`git push origin refs/pull/6/head:refs/heads/feat/linkage-pr5-rebase`

---

### `avatr06-surge` :: `feat/main-debug-3d`
- 计划删除原因：规则2a：主屏净屏 PR #11 已合入 next，分支 tip 已完全包含于 next（相对 next ahead_by=0，独有提交 0）
- 分类：`rule2a-merged-zero-ahead`
- tip SHA：`d282fb0708d7d4a4e970bace72251165a26d77ba`
- tip 作者/时间：traeagent / 2026-12-20T22:19:33+08:00
- 相对 main / next 独有提交数（ahead_by）：3 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> feat(main): 主屏净屏 + 灯光修正（五灯恢复 / 固定机位 / 淡光背景 / 光束回归）

- 关联 PR：
- PR #11 [MERGED]（base `next`）：主屏净屏 + 灯光修正
  - URL: https://github.com/18045282605/avatr06-surge/pull/11
  - `refs/pull/11/head` = `d282fb0708d7d4a4e970bace72251165a26d77ba`（与分支 tip 一致）
- 恢复分支命令：`git push origin refs/pull/11/head:refs/heads/feat/main-debug-3d`

---

### `avatr06-surge` :: `feat/single-apk-p0`
- 计划删除原因：规则2a：单 APK P0 主屏分支，已完全合入 main 与 next（ahead_by 均为 0，独有提交 0）
- 分类：`rule2a-merged-zero-ahead`
- tip SHA：`ef04d8d6a4e016d9ba0efa4410d55592fb0a7706`
- tip 作者/时间：trae-solo-agent [origin=trae_team] / 2026-12-18T07:43:31+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> feat(vehstate): 统一车辆状态契约 + AIDL 只读订阅 + READY 拆分（P1）
> 
> - :cluster 新增共享 VehState schema v1（字段/单位/去抖/stale/seq/stage/JSON），主屏与 :cluster 共用同一契约
> - 主进程 VehBus 改为 VehState 只读投影；调试 override 走 VehState；信号映射/去抖/stale 单源
> - 新增 IVehStateService/IVehStateCallback AIDL（只读，无车控写方法）与主进程前台 VehStateService
> - :cluster 新增 ClusterStateClient/ClusterStateCache：绑定重连/linkToDeath/seq 去旧/心跳超时 ipcStale/解析校验
> - ClusterLayer 缺失/stale/IPC 断链统一显示 --
> - READY 拆分：readyInd（车辆信号）与 stageReady（busHasData + 模型 ready + 3s hold）
> - 新增权限 0、targetSdk 不变、3D 资源与 car_full.html 未动；重出 debug/release 并更新 SHA256SUMS

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin ef04d8d6a4e016d9ba0efa4410d55592fb0a7706 && git push origin ef04d8d6a4e016d9ba0efa4410d55592fb0a7706:refs/heads/feat/single-apk-p0`

---

### `avatr06-surge` :: `feat/single-apk-plan`
- 计划删除原因：规则2a：单 APK 改造清单文档分支，已完全合入 main 与 next（ahead_by 均为 0，独有提交 0）
- 分类：`rule2a-merged-zero-ahead`
- tip SHA：`43f25d1396cab83ff70f52baf68479ffb9a6e558`
- tip 作者/时间：traeagent / 2026-12-17T22:26:08+08:00
- 相对 main / next 独有提交数（ahead_by）：0 / 0
- 恢复 tag：无需 tag（tip 已包含在 main 或 next 中，且不是仅存于待删分支的提交）
- tip 提交说明：

> docs: 单APK改造清单与联动映射（只做车控，砍 SysProbe/MediaListener/米家）

- 关联 PR：
- 无关联 PR（未以此分支名开过 PR）
- 恢复分支命令：`git fetch origin 43f25d1396cab83ff70f52baf68479ffb9a6e558 && git push origin 43f25d1396cab83ff70f52baf68479ffb9a6e558:refs/heads/feat/single-apk-plan`

---

### `avatr06-surge` :: `feat/linkage-sync`
- 计划删除原因：规则2c+规则3：tip 8396692 在已合并 PR #4 正文明确标注「作废，未合」；tip 与 refs/pull/1/head 完全一致（另加 archive tag 双保险）
- 分类：`rule2c-deprecated-pr-ref`
- tip SHA：`839669264d4c484d88e19806c7807c3df654f146`
- tip 作者/时间：traeagent / 2026-12-18T21:17:26+08:00
- 相对 main / next 独有提交数（ahead_by）：4 / 4
- 恢复 tag：`archive/feat/linkage-sync-20261223`（额外双保险；提交同时由 `refs/pull/1/head` 永久保留）
- tip 提交说明：

> feat: update workspace

- 关联 PR：
- PR #1 [CLOSED]（base `feat/lean-ui`）：feat(linkage): VehState v2 时间戳/开关预演 + 主屏近光/逐门/充电镜像
  - URL: https://github.com/18045282605/avatr06-surge/pull/1
  - `refs/pull/1/head` = `839669264d4c484d88e19806c7807c3df654f146`（与分支 tip 一致）
- 恢复分支命令：`git push origin archive/feat/linkage-sync-20261223:refs/heads/feat/linkage-sync`

---
