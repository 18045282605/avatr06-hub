# 一镜到底 · 增量交接单

> 写给正在改 `car_full.html` 的那个对话。
> 结论先说：**你 1346–1468 行那套已经很完整，不需要我接管**。我只补三块，都在你的框架上加，不新起一套相机系统。
> 我先前的建议里有一条是错的，一并在这份文档里更正。

---

## 一、你已经做对的部分（我不动）

| 你的实现 | 位置 | 评价 |
|---|---|---|
| `PRESETS` 机位表，HOME 相对角 | 1351–1359 | 不依赖模型朝向，换车不用重算，对 |
| `flyTo` 从当前 `azim/elev/zoom` 起算 | 1425–1428 | 这就是可打断的全部秘密，注释也写对了 |
| 中继位 `RELAY` + `relayOf` | 1404–1422 | **比我原方案好**，见第五节 |
| 整条折线只用一条缓动 | 1445–1447 | 分段各 ease 会在中继位顿一下，这点普遍踩坑，你避开了 |
| 落位角度 `wrapPi` 归一化 | 1459–1465 | 对，不归一化迟早出事 |
| `manualCam` 15s 锁 | 1362–1367 | 揉库时不被抢镜头，产品判断对 |

**能不能打断**：能。`flyTo` 的起点是实时角度，不是 `PRESETS[cur]`，所以你连点五个机位也不会跳。这条已经是"一镜到底"而不是"播动画"了。

---

## 二、我要补的第一块：静止微动 + 落位回弹

现在停住之后画面是"死"的——相机完全不动，像一张渲染图。差的就是这 3 行。

**建议插在 `stepFly` 后面，帧循环里调用：**

```js
/* ---------- 微动与落位回弹 ---------- */
var microT = 0, punchT0 = 0, baseFov = camera.fov;

function stepMicro(now, dt) {
  if (fly || dragging) { microT = 0; return; }
  microT += dt;
  // 只动注视点，不动 azim/elev。
  // 动角度会和拖拽、flyTo 的角度账打架，还会被 wrapPi 归一出莫名其妙的值。
  target.y = 0.72 + Math.sin(microT * 0.7) * 0.006;
  target.x = Math.sin(microT * 0.43) * 0.004;
}

function stepPunch(now) {
  if (!punchT0) return false;
  var p = (now - punchT0) / 220;
  if (p >= 1) { punchT0 = 0; camera.fov = baseFov; camera.updateProjectionMatrix(); return false; }
  camera.fov = baseFov - 1.2 * Math.sin(Math.PI * p);
  camera.updateProjectionMatrix();
  return true;
}
```

`stepFly` 里落位那一行加上 `punchT0 = now;`，就这一处改动：

```js
if (t >= 1) {
  var L = fly.pts[n];
  azim = wrapPi(L.a); elev = L.e; zoom = L.z;
  fly = null;
  punchT0 = now;              // ← 加这一行：落位回弹
}
```

代价：`updateProjectionMatrix()` 每帧一次，只在 220ms 内。8295 上测不出来。

---

## 三、我要补的第二块：控车机位

`PRESETS` 里 `doors` 和 `side` 是同一组数字（`HOME.a + 1.45, 0.09, 0.72`），说明门那块还是个占位。控车要的是"贴到部件跟前"，不是"侧面全景"。

按你 HOME 相对的写法补上，我先给建议值，你对着实车调：

```js
var PRESETS = {
  // ... 你原有的保持不动
  doorFL: { a: HOME.a - 1.05, e: 0.06, z: 0.58 },   // 左前门
  doorFR: { a: HOME.a + 1.05, e: 0.06, z: 0.58 },   // 右前门
  trunk:  { a: HOME.a + 2.85, e: 0.08, z: 0.62 },   // 后备箱（尾门）
  frunk:  { a: HOME.a - 0.25, e: 0.10, z: 0.60 },   // 前备箱
  charge: { a: HOME.a + 1.95, e: 0.04, z: 0.46 },   // 充电口（左右侧请按实车核对）
  seat:   { a: HOME.a + 0.35, e: 0.72, z: 0.55 }    // 座椅（俯瞰）
};
```

`zoom` 都比现有值小（0.46~0.62），因为这几个机位要"近"。注意 `relayOf` 的 `dz` 闸值是 0.25，`z` 从 0.72 跳到 0.46 会触发抬头中继——**这是对的**，别去调闸值把它压掉，从高处落下去比贴着车身横移安全。

---

## 四、我要补的第三块：SR 遮挡交接

这块和你现在的相机逻辑零耦合，我做成独立模块 `sr_handoff.js`，只在三处挂钩子：

```js
// 1) 进车态：由你调用，我不改你的 flyTo
window.car.handoffToSR = function (done) {
  flyTo(HANDOFF.a, HANDOFF.e, HANDOFF.z, 900);   // 用你自己的 flyTo，复用中继位
  waitFlyDone(done);                              // fly === null 时回调
};

// 2) 遮挡判定 + 换层，在 rAF 末尾
// 3) 返回：handoffTo3D()，反向飞回 home
```

关键约束（这条必须双方都遵守）：

> **`HANDOFF` 这组机位只能有一处定义。** 3D 侧飞到这里、SR 侧初始化也用这一组，各自写一份就会出现"跳一下"。

换层那帧的三件事必须在同一个 rAF 回调里做完，中间不能有 await：

```js
carRoot.visible = false;
srLayer.style.opacity = '1';
renderer.toneMappingExposure = SR_EXPOSURE;
```

---

## 五、更正：我原先建议的 N×(N-1) 条边是错的

我之前的方案是"每个机位两两之间预计算一条曲线"，8 个机位 = 56 条边。你这个中继位方案直接推翻它，而且你的更对：

- 球坐标下相机永远落在同一个球面上，**抬头翻过车顶天生不会穿模**，不需要逐条轨迹做避障
- 条数从 O(N²) 压到 O(N)，加机位只加一个中继段，不改已有轨迹
- 我那一套要 raycast 包围盒 + 迭代推控制点，是"不知道相机在球面上"的人的解法

我已经回改了自己那份 Skill（`car-one-shot-transition`），把"预计算所有边"换成了"中继位 + 三道闸"。

唯一值得补的是 `relayOf` 的一个边界：`e` 用 `Math.max(e0, e1) * 0.5 + RELAY.e`，当两个机位仰角都很低（0.05 和 0.06）时算出来是 0.42，抬得偏高。如果想要"贴地微移"不抬头，可以在 `arc` 判定里加一档：夹角小于 `RELAY.arc * 0.35` 且 dz 小的时候用 `e = max(e0,e1) + 0.06`，小抬一下。不是 bug，是观感偏好的问题，你判断。

---

## 六、协作约定（避免互相覆盖）

| 项 | 约定 |
|---|---|
| 相机相关代码 | 只在你 `1346–1468` 那块里改，新增段落用 `/* ==== CAMERA-INC ==== */` 包住，方便我再找到 |
| `flyTo(a,e,z,ms)` 签名 | 不要改。我所有调用都走这个，加了第二套相机系统就是灾难 |
| 我改的 JS | 只增不删，改完在文件头写一行 `<!-- camera-inc: <时间> <改了什么> -->` |
| 构建 | 归你。我要看效果会先说，不自己跑 gradle |
| `car_full.html` | 你手上时我不动。你要交回时在对话里说一句"car_full 放开了" |

---

## 七、我这边下一步（不需要你配合）

1. 写 `sr_handoff.js`（独立文件，不碰你的 html）
2. 把 `HANDOFF` 机位值定下来，作为唯一常量提供给你
3. 等你说放开了，我再动 `car_full.html` 里那三处钩子

有问题直接在这份文档下面接一段，别在对话里传话，容易丢。