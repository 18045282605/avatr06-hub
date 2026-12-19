# 07-ambient 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（host_start 11:42:47.585），用户实操「原车界面切氛围灯颜色/模式/亮度/音乐律动/自适应」后切片。
- 有效窗口：2026-12-18 11:43:11.000 – 11:43:36.000（25s）。
- 文件：raw.txt（18910 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt / raw-full.txt（67828 行，11:42:46–11:44:12）。
- 计数：unique_vss_keys=34，read_value_lines=39，unique_read_value_shapes=30。

## 完整时间线（Read Value，vendor.huawei.hardware.automotive.vehicle@2.1-service）

| 时间 | 信号 | 值 |
|---|---|---|
| 11:43:02.504 | `Customized.Lights.AtmosphereLamp.ThemeModeSwitch` | 1 |
| 11:43:03.106 / 05.402 / 07.303 | `Lights.AtmosphereLamp.Colour` | 47 → 64 → 6 |
| 11:43:11.003 | `Customized.Lights.AtmosphereLamp.MusicRhythmMode` | 1 |
| 11:43:11.503–15.105 | `Lights.AtmosphereLamp.Brightness` | 9→7→6→5→4→5→7→10→9→6→3→4→6→8→10（连续扫亮度） |
| 11:43:15.803 | `Customized.Lights.AtmosphereLamp.Mode` | 1 |
| 11:43:17.604 / 18.004 | `MusicRhythmMode` | 2 → 3 |
| 11:43:19.414 / 20.113 | `Lights.AtmosphereLamp.AdaptiveAmbientLightingSwitch` | 1 → 0 |
| 11:43:21.606 | `ThemeModeSwitch` | 0 |
| 11:43:22.709 / 23.906 / 24.408 | `Colour` | 24 → 39 → 9 |
| 11:43:26.707 / 27.908 / 29.210 | `Colour` | 10 → 6 → 7 |
| 11:43:29.808 / 30.308 | `Colour` | 41 → 42 |
| 11:43:36.307 / 37.907 | `Mode` | 3 → 1（窗口外，长录内） |
| 11:43:38.909–42.907 | `Colour` | 41→42→44→5→42（窗口外，长录内） |

## VSS 侧同步键

- `LIGHT_ATMOSPHERE_LAMP_COLOR` 73 条（value 47 / 64 / 6 …，observers 2，index [0,1]）
- `LIGHT_ATMOSPHERE_LAMP_BRIGHTNESS` 84 条（value 10/9/8/7/6/5/4/3 …）
- `CUSTOM_Cabin_Customized_Lights_AtmosphereLamp_Mode` 12 条（value 1 / 3）
- `CUSTOM_Cabin_Customized_Lights_AtmosphereLamp_MusicRhythmMode` 12 条（value 1 / 2 / 3，另见 get 0）
- `CUSTOM_Cabin_Customized_Lights_AtmosphereLamp_ThemeModeSwitch` 8 条（value 0 / 1）
- `LIGHT_ATMOSPHERE_ADAPTIVE_AMBIENT_LIGHTING_SWITCH` 8 条（value 0 / 1）
- `LIGHT_ATMOSPHERE_LAMP_COLOR_MODE` / `ATMOSPHERE_LAMP_NAP_MODE_STATUS` 仅见 exception `Failed to send the service request`（该通道取不到）。

## 结论

- 07-ambient：**出现**。颜色 `Colour`（0x31f，值 47/64/6/24/39/9/10/7/41/42/44/5 等）、亮度 `Brightness`（0x31e，3–10 全段变化）、模式 `Mode`（1/3）、音乐律动 `MusicRhythmMode`（1/2/3）、主题模式 `ThemeModeSwitch`（0/1）、自适应 `AdaptiveAmbientLightingSwitch`（0/1）全部在 Read Value + VSS 双通道可见。
- 颜色编码是整数枚举（非 RGB 三元组），亮度 1–10 级；与我方 lighttest 读到的 `Colour/Brightness` 字段一致，可直接订阅 `Vehicle.Cabin.Lights.AtmosphereLamp.*`。