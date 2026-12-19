# 03-acc 车辆信号采集结论

- 采集方式：`longcat.ps1` 连续长录 300s（11:23:17.551 起），用户实际操作「开了一波 NCA 智驾」后切片。
- 有效窗口：2026-12-18 11:23:39.000 – 11:24:04.000（25s，覆盖 NCA 激活→ACC/NCA 状态切换→接管退出）。
- 文件：raw.txt（35706 行）/ summary.txt / keys-vss.txt / keys-vehicle-signal.txt；raw-full.txt 为整段长录。
- 计数：unique_vss_keys=58，unique_read_value_shapes=70，read_value_lines=204。

## 时序（vendor.huawei.hardware.automotive.vehicle@2.1-service Read Value）

| 时间 | 信号 | 值 |
|---|---|---|
| 11:23:38.046 | `Vehicle.ADAS.InfoAssist.NICAFunctionStatus` | 6（激活前态） |
| 11:23:39.597 | `Vehicle.ADAS.DrivingAssist.ADASActiveStatus` | 1（进入智驾激活） |
| 11:23:39.748 | `Vehicle.Body.Customized.SceneMode.TurnWorkStatus` | 5 |
| 11:23:42.769 | `Vehicle.Drivetrain.Transmission.Gear` / `Drivetrain.Customized.Gear` | 4 / 4（D 挡） |
| 11:23:43.549 | `Vehicle.Chassis.Customized.VirtualAccelerator.PedalPosition` | 0.8（虚拟油门，智驾控车） |
| 11:23:44.162 | `Vehicle.Body.Customized.Speed` | 0.3375 |
| 11:23:47.182 | `Vehicle.ADAS.InfoAssist.ACCFunctionStatus` | 3（ACC 功能激活） |
| 11:23:47.184 | `Vehicle.ADAS.InfoAssist.NICAFunctionStatus` | 10 |
| 11:23:48.205 | `Vehicle.Cabin.SteeringWheel.RotationAngle` | 468.2 |
| 11:23:49.160 | `Vehicle.Chassis.Customized.ESP.LongitudinalAcceleration` | 0.089999 |
| 11:23:50.073 | `Vehicle.Body.Speed` | 3.768750 |
| 11:23:54.842–11:23:57.987 | `Vehicle.ADAS.InfoAssist.DmsWarning` | 7/0 交替（7→0→7→0→7，后 11:23:59.982=0） |
| 11:23:59.922 | `ACCFunctionStatus` / `NICAFunctionStatus` | 0 / 7（退出 ACC/NCA） |
| 11:24:01.639 | `NICAFunctionStatus` | 0 |
| 11:24:02.203 | `ADASActiveStatus` | 0（完全退出） |

## HMI 侧佐证（HiAdsHmiNative）

- 11:23:39.512 `ICANCAControl.cpp:142 nca:3->0` / `SetICANCAOff`（进入前的状态复位）。
- 11:23:47.198 `ICANCAControl.cpp:142 nca:0->6`；`SetStatusIcon, controlType=1, status=3, overrideMode=0`（NCA/ACC 图标点亮）。
- 11:23:59.945 `overrideMode 0->7`；`nca:6->2`；`SetICANCAOff`（退出/接管）。
- 11:24:03.778 `nca:2->0`。

## 结论

- 03-acc：**出现**。能稳定取到 `ADASActiveStatus`、`ACCFunctionStatus`、`NICAFunctionStatus`、`DmsWarning`，以及配套的挡位、虚拟油门、车速、方向盘转角、纵向加速度。
- 本窗口内**未见**跟车距离/时距（timeGap/distanceLevel 等）专门信号，logcat 中也没有对应关键字；车距调节若有独立信号不在该通道输出。
- 用户说明：本次实际开的是 NCA 智驾（非单独 ACC 拨杆）；`ACCFunctionStatus=3` 与 `NICAFunctionStatus=10` 同时出现，退出时 `ACC=0 / NCA=7`。