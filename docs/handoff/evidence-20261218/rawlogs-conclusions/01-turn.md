# 01-turn 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（11:19:56.708 起），用户操作后切片。
- 有效窗口：2026-12-18 11:19:57.000 – 11:20:22.000（25s，完整覆盖左转→右转→双闪→回正）。
- 文件：raw.txt（17205 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt；raw-full.txt 为整段 5 分钟长录。
- 计数：unique_vss_keys=22，unique_read_value_shapes=19，read_value_lines=177。

## 抓到的转向灯/双闪信号（全部为 vendor.huawei.hardware.automotive.vehicle@2.1-service Read Value）

| 信号路径 | 类型/key | 取值行为 | 出现时段 |
|---|---|---|---|
| `Vehicle.Body.Lights.LeftTurnLampSwitch` | int32, k:0x4600f | `1`/`0` 交替各 25 次（约 2.7Hz 方波） | 11:19:57.583–11:20:00.146（左转）；11:20:06–11:20:21（双闪段同步闪烁） |
| `Vehicle.Chassis.Customized.LeTurnLampindcrReq` | int32, k:0x10040017 | `2`/`1` 交替各 25 次 | 同上 |
| `Vehicle.Body.Lights.RightTurnLampSwitch` | int32, k:0x46010 | `1`/`0` 交替各 15 次 | 11:20:00.543–11:20:05（右转）；11:20:10–11:20:15（双闪段同步闪烁） |
| `Vehicle.Chassis.Customized.RiTurnLampindcrReq` | int32, k:0x10040018 | `2`/`1` 交替各 15 次 | 同上 |
| `Vehicle.Body.Customized.SceneMode.TurnWorkStatus` | int32, k:0x471 | 1 → 3 → 4 → 3 → 8 → 3 → 0 | 11:19:57.660 / 11:19:58.358 / 11:20:00.557 / 11:20:06.461 / 11:20:10.745 / 11:20:15.945 / 11:20:21.746 |

## 其它证据

- `HiAdsHmiNative: SomeipBodyReportHandlerBase.cpp:155 hazardLightStatus changed, ...` 共 12 行：11:20:10.849 起 `0→1`、`1→0` 交替，至 11:20:15.655 结束（双闪）。
- `HwMediaViewLayoutChangeHandler: ... app:id/avm_view` SurfaceView attach：11:19:57.689（左转触发）、11:20:16.002（attach 后 11:20:16.039 即 remove）。
- VSS 侧 `Vehicle.ADAS.Customized.CameraControlChannel` 51 次（转向触发摄像头/环视）。

## 结论

- 01-turn：**出现**。左/右转向灯开关、左右转向灯请求、场景模式 TurnWorkStatus、hazardLightStatus 均有明确日志/信号可取；转向灯/双闪信号只在 `vendor.huawei.hardware.automotive.vehicle@2.1-service` 的 `Read Value` 行里，不进 `VEHICLE_SIGNAL` 观察者日志。
- 取值映射（观测）：Left/RightTurnLampSwitch 1=亮/0=灭（按闪烁频率翻转）；Le/RiTurnLampindcrReq 2/1 同步翻转；TurnWorkStatus：1=进入左转、3=左转持续、4=右转、8=双闪、0=退出（仅按出现顺序记录，语义命名供参考）。