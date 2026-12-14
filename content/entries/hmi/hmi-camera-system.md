---
id: hmi-camera-system
title: 一镜到底相机系统与微动回弹
module: hmi
type: spec
tags: [HMI, 相机, 一镜到底, 转场]
summary: PRESETS 用相对角、flyTo 从实时姿态起算所以能打断，中继位保证 O(N) 路径；落位后 220 ms punch 只乘距离 d，微动只动注视点不动角度。
source: car_full.html 源码 / 一镜到底交接单
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/hmi/20261213/one-shot-incremental-handoff.md]
---

# 一镜到底相机系统与微动回弹

## 已经对的部分（不要改）

| 实现 | 评价 |
|---|---|
| `PRESETS` 机位表用 **HOME 相对角** | 不依赖模型朝向，换车不用重算 |
| `flyTo` 从当前 `azim/elev/zoom` 起算 | 这是"能打断"的全部秘密，连点五个机位也不跳 |
| 中继位 `RELAY` + `relayOf` | 把 N×(N−1) 条转场边压到 O(N)，别退回预计算 |
| 整条折线只用一条缓动 | 分段各 ease 会在中继位顿一下 |
| 落位角度 `wrapPi` 归一化 | 不归一化迟早出莫名其妙的值 |
| `manualCam` 15 s 锁 | 揉库时不被抢镜头 |

## 补的两块：静止微动 + 落位回弹

停住之后画面若完全不动，读起来像一张渲染图。差的就是这几行：

```js
/* 微动：只动注视点，不动 azim/elev */
function stepMicro(now, dt) {
  if (fly || dragging) { microT = 0; return; }
  microT += dt;
  target.y = 0.72 + Math.sin(microT * 0.7) * 0.006;
  target.x = Math.sin(microT * 0.43) * 0.004;
}

/* 落位回弹：220 ms，只乘 d */
function stepPunch(now) {
  if (!punchT0) return false;
  var p = (now - punchT0) / 220;
  if (p >= 1) { punchT0 = 0; camera.fov = baseFov; camera.updateProjectionMatrix(); return false; }
  camera.fov = baseFov - 1.2 * Math.sin(Math.PI * p);
  camera.updateProjectionMatrix();
  return true;
}
```

`stepFly` 落位那一行补 `punchT0 = now;` 即可。

- **动角度是错的**：会和拖拽、`flyTo` 的角度账打架，还会被 `wrapPi` 归一出怪值。只能动 `target`。
- **回弹不用 FOV**：FOV 回弹会改变透视关系，看起来像"镜头呼吸"而不是"车稳了一下"。只乘距离 `d`（`punchK` 峰值 1.012，即 +1.2%），220 ms 后必须回 1.000（残差 ≤0.002）。

## 两条实测坑（每次验收都会踩）

1. **`flyTo` 必须 ms > 0**：ms = 0 只改 `azim/elev/zoom` 变量，不写 `camera.position`，`screencap` 会冻在旧姿态。飞行与 punch 都要正时长。
2. **飞行期间一次 `evalJs` 都不能发**：3 / 8 / 20 / 50 / 200 / 400 ms 六档全试过，全部把角度打飞（max |a| 9.1–27.9 rad、归零 1390–1500 ms），不存在安全间隔。验收只能"一次 evalJs 里 fire + 装 rAF 记录 + 每 5 帧写 localStorage"，落位后回采一次 `camState`。

## 相机模型常量（反解用得到）

- 位置式：`p = target + d·(cos e·sin a, sin e, cos e·cos a)`，`lookAt(target.x, target.y+aimTy, target.z)`。
- `target = (0, 0.732, 0)`（源码写 0.72，实测 0.732）。
- 包围球：球心 = bbox 中心 = target，`R = 2.7442`（`radius = 0.5·√(sx²+sy²+sz²)`）。
- `d` 来源：`camR ? camR : radius/sin(fov/2)·1.02·zoom·punchK`；S0 走 `camR = 10.400`。
- fov 21°（URL `fov=21`），源码默认 28；视锥偏移 `setViewOffset(w,h,w·VO,h·VOV,w,h)`，`VO` 被 clamp 到 [0, 0.35]。
- S0 机位：a −1.570796 / e 0.2182 / d 10.400 / z 1 / VO 0 / VOV 0.084。
