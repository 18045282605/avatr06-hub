---
id: fs-occlusion-and-recovery
title: 远端屏遮挡链与原厂恢复清单
module: remote-screen
type: checklist
tags: [远端屏, 遮挡, 恢复, 清单]
summary: 顶掉原厂远端屏要按顺序 disable remotescreen、停 galaxylyrics，再搬任务或挂浮窗；每次实验结束必须跑 enable + 起 RemoteScreenActivity 两条命令把原厂屏恢复。
source: 真机实验记录
status: ready
created: 2026-12-13
updated: 2026-12-13
---

# 远端屏遮挡链与原厂恢复清单

## 实验前

- [ ] `dumpsys display` 确认 display 1 仍存在（有些工况下副屏会被系统摘掉）
- [ ] 记录原厂远端屏是否在跑：`dumpsys activity activities | grep remotescreen`
- [ ] 备份当前 `pm` 禁用列表，别把别的包也禁了

## 遮挡链（按顺序）

```bash
pm disable-user --user 12 com.avatr.ivi.remotescreen
am force-stop com.avatr.ivi.galaxylyrics
```

两条都要带 `--user 12` —— 这个车机上活跃用户是 12，不带就作用在没人看的用户上。

## 投自己的内容

优先级：`am display move-stack <rootTaskId> 1` > 同 uid 浮窗 >（`--display 1` 直起，会被 policy 拦）。

## 实验后恢复（必跑，不许留残缺状态）

```bash
pm enable --user 12 com.avatr.ivi.remotescreen
am start --user 12 --display 1 -n com.avatr.ivi.remotescreen/.RemoteScreenActivity
```

`am start` 这两条能过，是因为目标是原厂签名包 —— 第三方才被 `DisplayControlPolicy` 拦。

## 事故记录

- 副屏被 disable 后未恢复，下一次实验以为"投不上去"，白查半小时。恢复命令必须在当轮跑完，不能等"下次一起恢复"。
- 浮窗不建：九成是 uid 不在前台。先起宿主，再挂浮窗。
