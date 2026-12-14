---
id: gen-oncar-playbook
title: 上车作战包与探测判读标准
module: general
type: guide
tags: [通用, 真机, 探测, 上车]
summary: 一页到底的上车入口：机器分工、三条临上车结论、九项探测判读标准、上车必做的五个人工动作，以及探测脚本必须在能连车机的机器上跑且不许加 -NoPause。
source: 上车作战包 / 车机实测-探测清单
status: ready
created: 2026-12-13
updated: 2026-12-13
files: [content/files/general/20261213/car-probe-checklist.md]
---

# 上车作战包与探测判读标准

## 谁在哪

| 用途 | 机器 |
|---|---|
| 车机唯一可达 | 能连真机的那台（不是宝宝机），探测包在 `carwork\_tools\` |
| 设计 + 知识库 + 页面源 | 宝宝机 `C:\Users\hjklu\carwork\` |

车机序列号 `R3258H241597`，`ICHU3200E16-ADV`，sdk 31，主屏 2560×1440 / 426dpi，副屏 `cluster_panel` 4032×284@320，活跃用户 **12**。

## 三条临上车结论

1. **全片 12 段转场：硬切 0、黑帧 0。** 唯一暗场是「退出泊车 → 回桌面」267 ms。我方跨应用遮挡 300 ms 有背书。
2. **页面切换是提亮不是压黑**（车控页 → SR 亮度 27→48→43），遮罩色取主题亮部，不用黑。
3. **车模入场 13 倍缩放、8% 过冲、800–1100 ms**，我方 1.2% 回弹偏保守。

## 九项探测 × 判读

| 节 | 探什么 | 判出来决定什么 |
|---|---|---|
| 1 | `wm size` / density | 对不上说明量产换了屏，所有百分比坐标要重算 |
| 2 | 地图态 vs SR 态 `ResumedActivity` 是否同一个 | 同一个 → 进程内换视图，可只靠页面 mask；不同 → 必须 overlay 盖中间帧 |
| 3 | 包名过滤 `*.huawei.*` / `*ads*` / `*petal*` | 拿到真正要 `startActivity` 的包 |
| 4 | 我方 `pm path` 与 launcher 解析 | 解析不出则 `am start -W` 会空，得手填 |
| 5 | 三连拍 + 窗口边界是否铺满 2560×1440 | 铺满 → 确认全屏；有分栏 → 还有别的形态要处理 |
| 6 | dump 搜 `红/绿/秒/倒计时` 命中数 | 命中 0 且节点极少 → SR 是 GL 自绘，读屏路死 |
| 7 | 车控页 dump 搜 `车门/车窗/后备箱/充电` | 无命中 → 自绘，得手工量六个门像素坐标 |
| 8 | `am start -W` 的 TotalTime | 只是下限；>600 ms 就要重排转场时长 |
| 9 | `appops get <包> SYSTEM_ALERT_WINDOW` | 非 allow → overlay 方案第一步就卡住 |

## 五个人工动作（脚本会停）

1. 退到车机主页 → `A_desktop`
2. 打开 ADS 停在地图普通态 → `B_map`
3. 切到全屏 SR → `C_sr`（第 6 条判读全靠它）
4. 进 辅助驾驶 → 个性主题 → `D_theme`
5. 回 SR 停在**有红绿灯、有秒数**的路口 → `E_sr_light`（别在没灯路段按回车）
6. （附加）车控页 → `F_carcontrol`

另外两件脚本拍不到：用手机录屏数从我们 app 点进 ADS 的黑/白帧数（转场总预算真值）；主题切换后熄火再上电看是否保留。

## 跑法

```powershell
cd C:\Users\hjklu\carwork\_tools
pwsh -File .\oncar_probe.ps1
```

- **不许加 `-NoPause`**，加了所有人工步骤被跳过，出来全是空数据。
- 多设备会自动跳回环地址挑真机；也可 `-Serial R3258H241597`。
- 产物 `_shots\probe\<时间戳>\`：`report.md` + 原始 dump + A~F 六图。
