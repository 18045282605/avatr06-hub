---
id: remotevideoplayer-permission-protocol
title: remotevideoplayer 权限激活协议：192.168.69.6:13400 二进制帧与 VIN 读取
module: general
type: reference
tags: [remotevideoplayer, AvatrPermissionEnabler, 权限协议, 192.168.69.6, 13400, VIN, 二进制协议]
summary: AvatrPermissionEnabler 连 192.168.69.6:13400，固定激活帧成功后依次发 cmd80 系统配置、cmd103 安全验证与 token 授权、cmd98 读 VIN、cmd113 功能启用；帧头 8 字节大端长度，响应 type 0x8001。
source: remotevideoplayer v2026.12.24 完整拆解 2026-12-24
status: ready
created: 2026-12-24
updated: 2026-12-24
---

## 1. 连接

- 地址：`192.168.69.6:13400`（TCP）
- 连接超时 5,000 ms、读超时 5,000 ms，重试 2 次（间隔 500 ms）
- 代码中日志称“网络配置成功”

## 2. 帧格式

- 请求帧头 8 字节：
  - byte[0..1]：`0x80 0x01`
  - byte[2..3]：type（大端 16 位）
  - byte[4..7]：payload 长度（大端 32 位，上限 1,048,576）
- 响应帧：8 字节头 + payload
  - `type == 0x8001`（32769）为数据帧；
  - payload 前 4 字节是前缀，之后 byte 为状态码；
  - 状态码 `0x7F` 为“重试帧”，且 payload[6] == `0x78` 时继续等待；
  - `type == 0x8003`（32771）为关闭帧，立即失败。

## 3. 交互序列

### 3.1 激活

发送 19 字节固定包：

```text
02 FD 00 05 00 00 00 0B 0E 80 00 00 00 00 00 00 00 00 00
```

成功条件：响应 `type == 6` 且 `payload[4] == 0x10`。

### 3.2 系统配置

发送 command `80`，payload `0x10 0x03`；等待成功响应。

### 3.3 安全验证

发送 command `103`，payload `0x27 0x01`；响应至少 6 字节，取 payload[2..5] 四字节 token。

### 3.4 服务授权

对 token 做 `encTok()` 混淆：32 位整数位反转 + 固定 XOR/混合 + 原字节异或；发送：

```text
command 103, payload = 0x27 0x02 <encTok[0..3]>
```

响应 `[1] == 2` 表示成功。

### 3.5 读 VIN

发送 command `98`，payload `0x22 0xF1 0x90`；响应 ≥20 字节：

- VIN：offset 3 起 17 字节 ASCII（可打印字符校验）
- 末尾逻辑值：`bytes[20..21]` 大端 16 位（日志 `Logical: 0x%04X`）

### 3.6 功能启用

`runFullFlow()` 最后发送 command `113`，payload `0x31 0x01 0x03 0x0C`；响应 ≥5 字节且 `[4] == 0` 为成功。

`readVin()` 会完整重跑“激活 → 配置 → 安全验证 → 服务授权 → 读 VIN”，不依赖此前授权状态。

## 4. 对阿维塔06项目的价值

- 该协议与 24 条 `ohos.permission.vehicle.*` 权限的激活可能直接相关；
- 可作为我们免车辆 API 读 VIN 的备用通道；
- 实车测试建议顺序：先仅连接到 13400 观察是否接受连接 → 发送激活帧看响应 → 再逐条执行并记录日志；不要在不清楚 `cmd113` 后果时直接全量跑；
- IP、端口、命令字、`encTok` 可能随固件变化，需以实车为准。

## 关联

- 总览：`remotevideoplayer-2026-12-24-dissection`
- ADB 自救控制台：`remotevideoplayer-adb-hdb-install`
- 车辆信号：`remotevideoplayer-vehicle-signals-scenes`