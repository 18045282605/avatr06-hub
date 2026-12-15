---
id: hmi-traffic-light-render
title: 百度红绿灯上屏接入：四层定位、字段映射与不改包探针
module: hmi
type: spec
tags: [HMI, 红绿灯倒计时, 百度导航, 接入方案, 字段映射, 探针, 动态代理, 远端屏, 不改包]
summary: 把已核实的 BMAGuidanceController 红绿灯通道落到远端屏独立车道：四层结构选路、同路口多方向灯择一、颜色码映射、缺数隐藏规则，以及 PowerShell + adb 的不改包探针包（巡航触发、距离单位、倒计时基准、坐标体系、后台持续、监听叠加）。
source: `hmi-baidu-guide-signals`（com.baidu.naviauto 22.2.1 / mapautosdk dec_full smali 逐条核实）+ `fs-info-layer`（信息层 v3 四态与 HUD 卡接口）+ `fs-surge-film` §5/§8（红绿灯环与字号真源）
status: draft
created: 2026-12-15
updated: 2026-12-15
files: []
---

# 百度红绿灯上屏接入：四层定位、字段映射与不改包探针

## 0. 口径与边界

- **已核实**：`BMAGuidanceController` 单例与注册方法、`IGuideInfoListener` / `ICruiseInfoListener` 的回调签名、`BMATrafficLightInfo → mTrafficLights → mCrossLights → mDirectionLights → mPeriodLights` 四层结构与字段名、颜色码 / 方向码码表、`TurnInfo` 路名字段。依据见 `hmi-baidu-guide-signals` §1–§5，本文不重复抄字段表。
- **待探针**：巡航灯是否真回调、`mRemainDist` 单位、`mEndCountdownTime` 是秒还是毫秒 / 绝对还是相对、`GeoPoint` 坐标体系、退后台后回调是否持续、多监听器是否叠加。六条未清之前，本文的运行时行为一律不标「已实测」。
- **不越界**：字段语义只用到四层结构及 `hmi-baidu-guide-signals` 已列出的颜色码 / 方向码；比这更细的运行时含义（布尔字段真假、列表顺序、`mPeriod` 单位等）一律写「待探针确认」，不在渲染层做补偿猜测。
- **不改包**：探针只走动态代理 + 反射取字段，不重打包百度 APK；改包代理只是接入路线 B 的备选，不是探针前提。

## 1. 数据到屏的链路

```
百度回调（IGuideInfoListener / ICruiseInfoListener）
        │  BMATrafficLightInfo
        ▼
归一化器（本文 §2–§3）         ← 唯一允许读四层结构的地方
        │  契约 JSON（本文 §6）
        ▼
传输：进程内 JavascriptInterface（路线 A） / LocalSocket（路线 B）
        ▼
WebView：AvatrRL.apply(payload)
        ▼
红绿灯独立车道（本文 §4）       ← 只读契约，不碰百度类
```

- **路线 A（推荐）**：我方叠层 App 正规集成 `mapautosdk`，监听器在自家进程注册，归一化后直接喂 WebView。天然没有「第二个监听器」问题，也不需要改百度包；前置是 SDK 授权 key（见源条目 §9）。
- **路线 B（备选）**：按源条目 §6 在百度进程内挂动态代理，JSON 走 abstract LocalSocket 推给我方叠层 App。省 key，但要处理 `classes2.dex` 补丁保留与监听叠加，风险高。
- 两条路线共用同一份契约与同一个渲染层；换传输不改字段、不改渲染逻辑。归一化器是唯一允许接触百度类的地方，渲染层不得直接读 `mTrafficLights` 之类字段。

## 2. 四层定位：当前路口、当前方向、剩余秒

### 2.1 定位步骤

| 步 | 目标 | 取法 | 兜底 | 依据 |
| --- | --- | --- | --- | --- |
| S1 | 展开所有灯 | `mTrafficLights[*].mCrossLights[*]` 拍平 | 空 → `idle` | 字段实测 |
| S2 | 选中当前路口 | 取 `isCurCross == true` 的路口 | 无标记时取 `mCrossIndex` 最小的一条（**「序号小 = 近」是候选假设，待探针**）；再有多个 → `ambiguous-cross` | 字段实测，语义待探针 |
| S3 | 选中当前方向 | 取 `mTargetDirection == true` 的方向灯 | 见 §2.2 | 字段实测，语义待探针 |
| S4 | 选中倒计时灯组 | `mPeriodLights` 里 `mShowCountDown == true` 的项 | 无 → 只出灯色不出数字；多条且颜色不一致 → `ambiguous-period` | 字段实测，语义待探针 |
| S5 | 剩余秒 | `mRemainSec` | 无 → 不出数字 | 字段名与源条目字段表 |

稳定性约定：

- S1 展开后按 `mShowIndex` 升序作稳定顺序（源条目注明比较器按它排序），仅用于确定性，不当作「远近」语义。
- 同一 `mLightId` 的重复上报按 `seq` 去重；`seq` 回退的包直接丢弃，不覆盖当前值。
- 任一步返回多个候选且无法按上表收敛，**整层不出**并上报 `reason`，不在渲染层掷骰子。

### 2.2 同一路口多个方向灯怎么选

| 情形 | 选择 | 结果 |
| --- | --- | --- |
| 只有一条方向灯 | 直接取 | 出 |
| 恰有一条 `mTargetDirection == true` | 取它 | 出 |
| 多条 `mTargetDirection == true` | 不选 | `ambiguous-direction`，整层不出 |
| 无目标标记，且方向码能唯一匹配导航转向 | 取匹配项 | 出（映射表见下） |
| 无目标标记，只有一条方向灯 | 取它 | 出 |
| 无目标标记，多条且匹配不到 | 不选 | `unmapped-turn`，整层不出 |

方向码到导航转向的映射属于**待探针项**：`LIGHT_DIRECTION` 的 0/1/2/3 = S/L/R/U 已在 smali 读出，但 `TurnInfo.turnKind` 与这四码的对应关系没有实证。探针把映射表填完之前，只有「唯一方向灯」或「`mTargetDirection` 唯一」两种情形可出，其余一律隐藏——宁可少一条灯，不拿错方向的绿灯骗人。

`mTargetDirection` / `isCurCross` 是布尔字段，字段存在已实测；「true 就是本次目标方向 / 当前路口」的运行时语义按字段名与源条目表述使用，仍列入探针复核。

### 2.3 参考伪代码

```js
function normalize(info, ctx) {
  const crosses = flatten(info.mTrafficLights?.value)
    .flatMap(t => toArray(t.mCrossLights?.value))
    .sort((a, b) => num(a.mShowIndex) - num(b.mShowIndex));

  if (!crosses.length) return hide('idle');

  const cur = crosses.filter(c => bool(c, 'isCurCross'));
  if (cur.length > 1) return hide('ambiguous-cross');
  const cross = cur[0] || minBy(crosses, c => num(c.mCrossIndex));
  if (!cross) return hide('no-cross');

  const dirs = toArray(cross.mDirectionLights?.value);
  if (!dirs.length) return hide('no-direction');

  const targeted = dirs.filter(d => bool(d, 'mTargetDirection'));
  if (targeted.length > 1) return hide('ambiguous-direction');
  let dir = targeted[0];
  if (!dir) {
    // PLANNED_DIR_MAP 待探针确认；未确认时 match 恒为空，只剩单方向兜底
    const matched = dirs.filter(d => num(d.mLightDirection) === ctx.plannedDirCode);
    if (matched.length === 1) dir = matched[0];
    else if (dirs.length === 1) dir = dirs[0];
    else return hide('unmapped-turn');
  }

  const periods = toArray(dir.mPeriodLights?.value)
    .filter(p => bool(p, 'mShowCountDown'));
  if (!periods.length) return colorOnly(dir);

  let period = periods[0];
  if (periods.length > 1) {
    const sameColor = periods.every(p => num(p.mLightType) === num(periods[0].mLightType));
    if (!sameColor) return hide('ambiguous-period');
    period = minBy(periods, p => num(p.mRemainSec));
  }

  const color = colorName(num(period.mLightType));
  if (color === '*') return hide('unknown-color');

  return show({
    colorCode: num(period.mLightType),
    color,
    dirCode: num(dir.mLightDirection),
    remainSec: intOrNull(period.mRemainSec),
    endAtRaw: intOrNull(period.mEndCountdownTime),
    distRaw: intOrNull(dir.mRemainDist),
    lightId: strOrNull(dir.mLightId),
    crossIndex: intOrNull(dir.mCrossIndex)
  });
}
```

`colorName` 直接照抄 `hmi-baidu-guide-signals` §4.5 的码表，不在渲染层另造一套。

## 3. 颜色映射与数字口径

### 3.1 颜色码到远端屏

| `mLightType` | 码 | 环与文字 | 色值 | 依据 |
| --- | --- | --- | --- | --- |
| 1 | `R` | 红环 + 剩余秒 + `红灯` | `#E06A5E`（`semantic/danger`） | 码表实测；色取 `design-tokens` |
| 2 | `Y` | 黄环 + 剩余秒 + `黄灯` | `#E8B45A`（`semantic/warning`） | 码表实测；色取 `design-tokens` |
| 3 | `G` | 绿环 + 剩余秒 + `绿灯` | `rgb(96,226,190)` | 码表实测；色取 `fs-surge-film` §5 语义色 |
| 4 | `YB` | 黄闪环；黄闪态数字按 `mBlinkShowCountDown` | 同 `Y`，1 Hz 明暗 | 码表实测；频率为本方案约定，且不超过每秒 2 次 |
| 0 | `*` | 不出 | — | 码表实测；未知不渲染 |

- **黄闪频率**取 1 Hz（亮 500 ms / 暗 500 ms），低于 `fs-surge-film` §15.8 的「每秒不超过 2 次」上限。
- 红 / 黄 / 绿都是语义色，只用于灯环、剩余弧、标签与路口附近的极光染色，不作强调色，不扩散到其它信息层元素（沿用 `fs-surge-film` §5 的红绿灯处理）。
- `mBlinkShowCountDown` 为 `false` 时只出黄闪环，不出数字；该布尔语义待探针，未确认前按「不出数字」保守处理。

### 3.2 秒数

- 数字只认 `mRemainSec`，按整数、每秒一跳呈现；**不插值补帧**，不做小数抖动（`fs-info-layer`「数字进位逐跳」）。
- `mEndCountdownTime` 在基准探针确认前**不参与倒计时**，只原样透传（`endAtUnit: "unknown"`）。基准确认后也只用于断流判定与秒数校正，不用它做逐帧平滑——与 `fs-info-layer` 的逐跳纪律冲突时，以逐跳为准。
- `mRemainSec` 缺失或为负 → 不出数字，不补 `0`；若灯色仍有效，只出环与灯色标签。
- 剩余弧是否可画取决于 `mPeriod`（灯色周期）的单位与语义，属待探针项。探针确认前**不画剩余弧**，只画整环 + 数字，避免画一条比例错误的弧。

## 4. 位置与尺寸：外部 HUD 卡 + 独立车道

### 4.1 关系

- 导航卡走**外部 HUD 卡接口**，不在远端屏自绘：数据、版式、刷新节奏归接口方，远端屏只负责落位、遮挡与断线（`fs-info-layer`「导航卡」）。
- 红绿灯是**独立车道**，不是 HUD 卡的一部分：环、数字、灯色标签都由远端屏自绘，但不进入卡面、不套卡壳、不与卡抢同一块不透明区域。
- HUD 卡未就绪或没有落位锚点时，红绿灯**不单独出现**：没有锚点的车道只能飘，违反一镜到底与四态纪律（`fs-info-layer`「接口未就绪时导航层整层不出」）。

### 4.2 落位规则

- 环心纵向固定在发丝线 `y = 172`（`fs-surge-film` §8 的地平线），环骑线，线在环后断开。
- 环心横向以 HUD 卡为锚：`cx = card.x + card.w + 24 + 36`（卡右缘 + 安全间距 + 环半径）。右侧放不下时改到卡左缘外侧 `cx = card.x - 24 - 36`；两侧都放不下 → 不出。
- 有音乐时 HUD 卡退到驾驶侧（左），红绿灯仍在卡的内侧就近落位；无音乐时 HUD 卡居中，红绿灯在卡右侧就近落位（`fs-info-layer`「主体分配」）。
- 与模式标（`x = 3360`）或满档封面卡冲突时，红绿灯让位隐藏；副体不给主角让路的情况不存在。
- 落位变化只做位移与透明度接力，不切镜、不新开窗口（`fs-info-layer` 第一法则）。
- 所有元素落在 24 px 安全边距内，文字再内收 16 px（`fs-layout-spec`）。

### 4.3 尺寸

| 元素 | 尺寸 | 出处 |
| --- | --- | --- |
| 灯环半径 | 36 | `fs-surge-film` §5 已验收 |
| 倒计时数字 | Saira wdth 125，42 / 500 | `fs-surge-film` §8 字号真源 |
| 灯色标签 `绿灯` / `红灯` / `黄灯` | Noto Sans SC 400，30 | `fs-surge-film` §8「灯色标签」 |
| 路名 / `前方路口` | Noto Sans SC 400，30–34 | 同上 |
| 微标签 | Saira wdth 125，18–20 / 400 | 同上 |

`fs-info-layer` 明确「字号以 `fs-surge-film` §8 为准，本文不另立档位」，所以这里只引用、不新增字号；`fs-info-layer` 本身不给红绿灯的数字坐标，概念片里的 `x = 2620` 是片内构图值，**不作为实装契约**。

## 5. 拿不到数据时渲染层显示什么

总原则：**整层不出，不留空框、不留骨架、不画灰灯、不补零、不保留上一帧**（`fs-info-layer`「数据缺失不产生新态」；无壳信息层不套卡片，`fs-widgets` 的占位卡规则不适用于本层）。

| 情况 | `state` / `reason` | 屏上 |
| --- | --- | --- |
| 没有回调、导航/巡航都空闲 | `hidden` / `idle` | 红绿灯车道整层不出 |
| 有载荷但没有当前路口 | `hidden` / `no-cross` | 整层不出 |
| 当前路口有多个且无法收敛 | `hidden` / `ambiguous-cross` | 整层不出 |
| 无方向灯 | `hidden` / `no-direction` | 整层不出 |
| 方向灯多条且无法匹配导航转向 | `hidden` / `unmapped-turn` | 整层不出 |
| 多条目标方向灯 | `hidden` / `ambiguous-direction` | 整层不出 |
| 多条倒计时灯组且颜色不一致 | `hidden` / `ambiguous-period` | 整层不出 |
| 灯色码为 `*` | `hidden` / `unknown-color` | 整层不出 |
| 灯色有效、无倒计时 | `live` / `no-countdown` | 只出环 + 灯色标签，无数字、无剩余弧 |
| 超过 3 s 没有新包 | `hidden` / `stale` | 200 ms 透明度收掉，不留位 |
| HUD 卡无锚点 | `hidden` / `no-anchor` | 整层不出 |

禁止项：`0`、`--`、`未知`、灰灯、空心跳圆环、用上一帧秒数续命。`remainSec = 0` 是有效值，照常显示；只有连续 3 s 停在 0 且无新包才按 `stale` 处理。

## 6. 接口契约

### 6.1 载荷

```json
{
  "v": 1,
  "ts": 1765700000123,
  "seq": 8421,
  "mode": "guide",
  "state": "live",
  "reason": null,
  "caps": { "endAt": false, "dist": false, "arc": false },
  "light": {
    "colorCode": 3,
    "color": "G",
    "dirCode": 0,
    "remainSec": 9,
    "endAtRaw": 1765700024456,
    "endAtUnit": "unknown",
    "distRaw": 210,
    "distUnit": "unknown",
    "lightId": "L8821",
    "crossIndex": 0
  }
}
```

| 字段 | 类型 | 来源 | 约定 |
| --- | --- | --- | --- |
| `v` | int | 契约版本 | 固定 `1`；字段增删必须升版 |
| `ts` | int | 生产者时钟，ms | 只用于断流判定，不用于倒计时 |
| `seq` | int | 生产者自增 | 单调；渲染层丢弃 `seq <= last` 的包 |
| `mode` | string | 回调来源 | `guide` / `cruise` / `idle` |
| `state` | string | 归一化结果 | `live` / `hidden` |
| `reason` | string\|null | 归一化结果 | 见 §5 表；`live` 时为 `null` 或 `no-countdown` |
| `caps` | object | 探针回填 | `endAt` / `dist` / `arc` 未确认时恒 `false`，渲染层不得越过 |
| `light.colorCode` | int | `mLightType` | 原样 0–4，不重编号 |
| `light.color` | string | `colorName(colorCode)` | `R` / `Y` / `G` / `YB` / `*` |
| `light.dirCode` | int | `mLightDirection` | 原样 0–3 |
| `light.remainSec` | int\|null | `mRemainSec` | 秒；缺失为 `null` |
| `light.endAtRaw` | int\|null | `mEndCountdownTime` | 原值透传；基准未定，渲染层禁用 |
| `light.endAtUnit` | string | 探针回填 | 确认前恒 `unknown`，之后 `s` / `ms` |
| `light.distRaw` | int\|null | `mRemainDist` | 原值透传，仅用于调试与排序参考，不上屏 |
| `light.distUnit` | string | 探针回填 | 确认前恒 `unknown`，之后 `m` 等 |
| `light.lightId` | string\|null | `mLightId` | 去重键之一 |
| `light.crossIndex` | int\|null | `mCrossIndex` | 调试用 |

`endAtRaw` / `distRaw` 的「原值透传」是刻意的：单位没定之前，任何换算都是在编数字。渲染层看不到这两个字段的换算函数，只看到 `caps` 开关。

### 6.2 渲染层 API

```js
window.AvatrRL = {
  // 幂等；内部按 seq 去重、按 ts 判 stale
  apply(payload) {},
  // HUD 卡落位变化时调用；没有 anchor 就不出红绿灯车道
  setAnchor(rect) {},   // { x, y, w, h }，画布坐标 4032×284
  // 主动清层：切态、HUD 卡断开、用户关闭红绿灯
  clear(reason) {}
};
```

- `apply` 不抛异常；非法载荷按 `hidden` 处理并计数，不中断页面。
- `setAnchor` 只影响落位，不触发重新请求数据；锚点变化用位移接力。
- `clear` 与 `hidden` 等价，区别只在埋点原因。

## 7. 探针包：六条未知一次定死

### 7.1 总则

- 位置：`scripts/probe/traffic-light-probe.ps1`（主脚本）与 `scripts/probe/traffic-light-probe.js`（Frida 代理）。
- 平台：Windows PowerShell 5.1+、adb 在 PATH；日志过滤一律 `Select-String`，不用 POSIX `grep`。
- 输出：`scripts/probe/out/`（`events-*.jsonl`、`verdicts.json`、原始 logcat）。不改包、不改 `content/files`。
- 三条执行面，脚本先用 `-Phase preflight` 判定能走哪条：

| 面 | 前提 | 能定死的未知 | 说明 |
| --- | --- | --- | --- |
| R · Frida | 设备可 root / 已跑 frida-server | 六条全定 | 动态代理 + 反射，最完整 |
| D · 调试态 | 百度包 `debuggable=true`，可 JDWP | 字段四条 + 回调两条（叠加性需代理，见 §7.7） | 手工 `adb forward` + jdb；本脚本只做能力提示，不自动化 |
| S · 纯净车机 | 无 root、不可调试 | 回调两条（#1 #5）+ 单位/基准的日志旁证 | 字段值必须靠官方 SDK 探针 App（与路线 A 同源） |

**为什么不能只靠 logcat**：Java 回调默认不写日志（源条目 §8 已踩过），直接搜回调名是空跑。必须先定位 tag；拿不到 tag 时，字段值只能由代理自己打日志。

### 7.2 U1 巡航灯是否回调

- **取数**：同一段有灯的路，分两段抓：A 段设目的地导航，B 段取消导航进巡航。每段跑 `-Phase presence -Segment guide|cruise -Seconds 120`；代理在 `ICruiseInfoListener.onTrafficLightInfoUpdated` 上计数，并同时记录 `mLightId`。
- **判据**：B 段事件数 > 0，且同一 `mLightId` 在 A 段也出现过 → 巡航回调成立；B 段 0 条且 A 段正常 → 巡航不回调；A 段也 0 条 → tag/代理没挂上，先修探针，不下结论。
- **判读**：成立 → 巡航态可用百度灯；不成立 → 巡航走 `com.mojoxing.light` 备选或只做导航灯（源条目 §9）。城市覆盖与联网状态要同时记录，避免把「这段路没灯」误判成「不回调」。

### 7.3 U2 `mRemainDist` 单位

- **取数**：找一段直路，稳定车速（建议 40 km/h）接近路口，`-Phase fields -Transport frida -Seconds 40`；代理逐包记录 `distRaw`、`t`（`Date.now()`）。
- **判据**：取 5 个以上连续包，算 `k = ΔdistRaw / (v_mps × Δt_s)`。`k ≈ 1` → 米；`k ≈ 100` → 厘米；`k ≈ 1000` → 毫米；`k ≈ 10` → 分米。
- **判读**：把 `k` 四舍五入到最近的 1 / 10 / 100 / 1000 档，落 `distUnit`；若 `k` 随车速漂移，说明字段不是距离或采样不同步，判 `UNDETERMINED`，改用「与路牌距离对照」二次验证。结果回填 `hmi-baidu-guide-signals` §4.2 与本文 `caps.dist`。

### 7.4 U3 `mEndCountdownTime` 秒/毫秒、绝对/相对

- **取数**：同一包内记录 `endRaw`、`remainSec`、`wallMs`（`System.currentTimeMillis()`）、`elapsedMs`（`SystemClock.elapsedRealtime()`）。
- **判据**（对每个样本算，取多数）：

| 条件 | 判定 |
| --- | --- |
| `abs(endRaw - wallMs - remainSec×1000) < 2000` | epoch 毫秒绝对 |
| `abs((endRaw - wallMs)/1000 - remainSec) < 2` | epoch 秒绝对 |
| `abs(endRaw - remainSec×1000) < 2000` 且 `endRaw < 10^11` | 毫秒相对 |
| `abs(endRaw - remainSec) < 2` | 秒相对 |
| 与 `elapsedMs` 命中上述任一条 | 基准是开机时钟，不是 wall clock |

- **判读**：连续 5 包命中同一行才算定；两包之间 `endRaw` 应随 `remainSec` 同步递减，不递减说明字段是「周期结束点」或未刷新，判 `UNDETERMINED`。定档后回填 `endAtUnit` 与 `caps.endAt`；在此之前渲染层禁用该字段（§3.2）。

### 7.5 U4 `GeoPoint` 坐标体系

- **取数**：`-Phase fields` 时反射 `mPos`，把 `gcjll` / `wgsll` / `bdll` / `bdmc` 四套点与 `defaultType` 全打出来；同时记录一个已知参考点（车机 GPS 或地图上可读的路口坐标）。
- **判据**：四套点分别与参考点算球面距离，取最近且 < 50 m 的一套；中国境内先做量级过滤（lat 18–54、lon 73–135）。gcj02 与 wgs84 通常差 50–500 m，bd09 与 gcj02 差约 0.006°。
- **判读**：定档后回填；四套全空 / 全 0 → 坐标为占位值，判 `UNUSABLE`。**本方案渲染不使用坐标**（选路只靠 `isCurCross` / `mCrossIndex` / `mTargetDirection`），此项只登记，不阻塞上屏。

### 7.6 U5 退后台后回调是否持续

- **取数**：巡航/导航中执行 `-Phase presence -Segment background -Seconds 90`；脚本先发 `KEYCODE_HOME`，保持百度在后台（不 force-stop、不从最近任务划掉），90 s 后 `am start` 回前台。
- **判据**：后台 90 s 事件数 / 前台 90 s 事件数。≥ 50% 且最大间隔 ≤ 3 s → 持续；0 或最大间隔 > 10 s → 不持续；介于两者 → `PARTIAL`，按最坏情况设计。
- **判读**：持续 → 可后台喂数据；不持续 → 百度必须保持前台可见（1×1 或独立 display），叠层方案按此排布；同时记录是否被系统冻结（`dumpsys activity` 的 cached / frozen 状态）。

### 7.7 U6 多监听器叠加性

- **取数**：代理注册第二个监听器后，同时观察（a）代理收到的 `onTrafficLightInfoUpdated` 次数；（b）百度原生导航界面上的灯是否仍在刷新（截图或目视，`-NativeUiStillUpdating yes|no`）。
- **判据**：代理有包 + 原生 UI 仍刷新 → 叠加成立；代理有包 + 原生 UI 停更 → 叠加破坏；代理无包 → 挂载点错，先修。
- **判读**：成立 → 路线 B 可走；破坏 → 只能走路线 A（独立进程，天然无叠加）；`-NativeUiStillUpdating unknown` → `UNDETERMINED`，不许写成成立。此项只对路线 B 有意义；路线 A 没有第二个监听器，判读时忽略 U6 行（脚本无 `N/A` 枚举，会报 `UNDETERMINED`）。

### 7.8 脚本用法

```powershell
# 0) 体检：设备、包、pid、root / debuggable / frida 能力
powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase preflight

# 1) 定位 log tag（先跑一段导航，脚本抓 60 s）
powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase tag -Seconds 60

# 2) 回调存在性：导航段 / 巡航段 / 后台段，分别跑
powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase presence -Segment guide -Seconds 120
powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase presence -Segment cruise -Seconds 120
powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase presence -Segment background -Seconds 90

# 3) 字段 dump（Frida 面；40 km/h 稳速段）
powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase fields -Transport frida -Seconds 40 -SpeedKmh 40

# 4) 判读：汇总 events-*.jsonl，输出 verdicts.json
powershell -ExecutionPolicy Bypass -File scripts\probe\traffic-light-probe.ps1 -Phase judge -Events "scripts\probe\out\events-guide.jsonl,scripts\probe\out\events-cruise.jsonl"
```

脚本退出码：`0` 全部定死；`2` 有 `UNDETERMINED`；`1` 环境不满足（无 adb、无 pid、无 frida 且选了 `-Transport frida`）。判读结果只写 `scripts/probe/out/`，回填条目由人确认后再改，脚本不自动改 Markdown。

### 7.9 探针不改包的实现要点

- Frida 代理用 `java.lang.reflect.Proxy.newProxyInstance` 实现监听接口，`InvocationHandler` 只处理 `onTrafficLightInfoUpdated` / `onRawTrafficLightInfoUpdated` / `onTurnInfoUpdated`，其余方法按返回类型给默认值，不手写 76 / 22 个空方法。
- 字段值一律反射 / 属性读取，不依赖百度自己打日志；自家日志 tag 固定 `PXPROBE`，与百度 tag 解耦。
- 不改 APK、不重签、不动 `classes2.dex`；代理随进程退出即消失。
- 无 root 且不可调试时，脚本不假装能 dump 字段，直接给 `NEED_SDK_PROBE`：按路线 A 的 SDK 探针 App 跑同一套归一化代码取字段。

### 7.10 附：方向码 ↔ 导航转向（选路前置，不计入六条）

- **取数**：代理同时 dump `onTurnInfoUpdated` 的 `turnKind` / `directionName` / `roadName`。判读时找「同一时刻 ±1.5 s 内既有多个方向灯、又有转向事件」的样本。
- **判据**：若某个 `mTargetDirection == true` 的方向码与固定转向词（直行 / 左转 / 右转 / 掉头）稳定共现 ≥ 5 次，填入 §2.2 的 `PLANNED_DIR_MAP`；否则 `UNDETERMINED`。
- **判读**：映射表填完前，多方向路口只能靠 `mTargetDirection` 唯一或「只有一条方向灯」出灯；这是 §9 风险 3 的来源，不是本文的第六未知之外新增的门禁。

## 8. 上线、降级与回滚

- **构建**：只新增叠层 App 的红绿灯车道与归一化器，`node scripts/build.mjs` 与站点构建不变；`render/surge` 概念片不参与实装。
- **降级**：红绿灯车道有独立开关；断流、异常、`reason` 激增时自动隐藏，不影响 HUD 卡、歌词与模式标。
- **监控**：按分钟统计 `seq` 缺口、回调速率、`reason` 分布、`stale` 次数、颜色突变次数；`stale` 连续 3 分钟超阈值 → 自动关车道并告警。
- **回滚**：先关车道开关（秒级），再回退叠层版本；不改百度包，回滚不涉及 APK 重签。
- **门禁**：六条未知未清前，红绿灯层不进入实装验收——与 `fs-surge-film` §15.9 的门禁一致，通道核实不等于字段可用。

## 9. 遗留风险

1. **六条未知**：巡航触发、单位、基准、坐标、后台、叠加，任一未清都可能让上屏数据错一档；本文用 `caps` 与「不猜就隐藏」兜住，但不等于已解决。
2. **`mPeriod` 未定**：剩余弧暂不画，视觉上比概念片少一条弧；探针确认周期单位后再补。
3. **方向码映射未定**：多方向路口在映射表填完前只能隐藏，覆盖率会偏低。
4. **百度版本漂移**：字段与码表基于 `com.baidu.naviauto 22.2.1`；升级后必须重跑 §7 的码表复核与字段 dump。
5. **监听叠加与后台**：路线 B 的叠加风险、无 root 车机的后台冻结，都会影响数据连续性；路线 A 可规避叠加，但引入 SDK 授权成本。
6. **信息分工未定义**：远端屏与原车仪表 / HUD 之间谁承载红绿灯仍未定（`fs-surge-film` §13）；本文只解决「能不能上屏」，不替代产品分工与分心合规评审。

## 10. 与既有条目

- `hmi-baidu-guide-signals`：字段与回调的 smali 实证来源；本文只做上屏映射，不复制其字段表。
- `fs-info-layer`：四态、主体分配、HUD 卡接口、数字逐跳、缺数整层不出的纪律来源。
- `fs-surge-film`：§5 红绿灯环与语义色、§8 字号真源、§15.9 数据通道门禁。
- `fs-widgets` / `fs-layout-spec`：卡片禁止事项与安全边距；本层是无壳层，占位卡规则不适用。
- `hmi-adb-debug`：adb 连接与日志抓取口径。
