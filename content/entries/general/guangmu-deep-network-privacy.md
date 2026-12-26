---
id: guangmu-deep-network-privacy
title: 光幕座舱深度：5 个外网主机、定位回退链与 Provider 隐私面
module: general
type: reference
tags: [光幕座舱, 深度拆解, 网络, 定位, Open-Meteo, BigDataCloud, Nominatim, GeoJS, ipwho.is, ContentProvider, 隐私]
summary: 光幕座舱 v1.0.0 实际访问 5 个外网主机（Open-Meteo/BigDataCloud/Nominatim/GeoJS/ipwho.is），UA 固定 AvatrHorizonDisplay/1.0、超时 6000ms；天气与城市按 Provider→Geocoder→多级反向地理编码回退；另读取 6 个华为/阿维塔 Provider。
source: 光幕座舱（先锋版）v1.0.0 深度拆解 2026-12-26
status: ready
created: 2026-12-26
updated: 2026-12-26
files: [content/files/general/20261226/光幕座舱先锋版_v1.0.0_深度拆解_20261226.md]
---

## 1. 结论

第一轮报告称外网端点只有 Open-Meteo 需要勘误：`sdk/HosAutoMediaLyricBridge.java` 中实际存在 **5 个外部主机**，全部为 GET、无请求体、无账号标识，但会携带车辆经纬度或出口 IP。

## 2. 外网端点全表

| # | 主机 | URL | 用途 |
|---|---|---|---|
| 1 | `api.open-meteo.com` | `/v1/forecast?latitude=&longitude=&current=temperature_2m,weather_code&timezone=auto` | 天气 |
| 2 | `api.bigdatacloud.net` | `/data/reverse-geocode-client?latitude=&longitude=&localityLanguage=zh` | 坐标 → 中文城市 |
| 3 | `nominatim.openstreetmap.org` | `/reverse?format=jsonv2&lat=&lon=&accept-language=zh-CN` | 坐标 → 中文地址 |
| 4 | `get.geojs.io` | `/v1/ip/geo.json` | IP 定位 |
| 5 | `ipwho.is` | `/` | IP 定位兜底 |

- `HttpURLConnection`，connect/read 超时均 `6000ms`；
- `User-Agent: AvatrHorizonDisplay/1.0`；
- 无自研上报、无下载、无 WebSocket。

## 3. 天气 / 定位回退链

```
天气：华为天气 Provider(weatherInfo) → Open-Meteo（WMO code → 中文）
城市：Android Geocoder(Locale.CHINA)
        → BigDataCloud → Nominatim → GeoJS → ipwho.is
```

- 刷新周期：天气 `900000ms`（15 分钟）；
- 胎压 + 天气共用 `30000ms` 轮询；
- 断网/域名不可达时最坏累计约 36s 超时（在 IO 协程中，不阻塞主线程）。

## 4. ContentProvider 清单

| URI | 内容 | 用途 |
|---|---|---|
| `content://com.huawei.android.weather/weatherInfo` | 天气 | 主业务 |
| `content://com.huawei.android.weather/cityInfo` | 城市 | 探针 |
| `content://com.huawei.android.weather/lifeIndexInfo` | 生活指数 | 探针 |
| `content://com.huawei.android.weather/weatherDayInfo` | 逐日天气 | 探针 |
| `content://com.huawei.hmsauto.usercenter/getCurrentAccountInfo` | 华为账号 | 仅探针显示 |
| `content://com.avatr.ivi.remotescreen.pet_event` | 远端屏宠物事件 | 跨应用联动 |

权限：`com.huawei.totemweather.car.permission.ACCESS_WEATHERCLOCK_PROVIDER`。

## 5. 隐私风险与建议

1. 每次用车可能把经纬度发给第三方天气/地理编码服务；坐标不含账号，但属于位置数据。
2. Nominatim 官方要求 1 req/s 与可识别 UA，代码未做显式节流（依赖 15 分钟缓存）。
3. `getCurrentAccountInfo` 与主业务无关，自研版本不应实现。
4. 建议：默认只用华为天气 Provider + Geocoder；外网端点做成显式开关并在 UI 说明"将发送位置"；IP 定位结果标注"仅供参考"。
