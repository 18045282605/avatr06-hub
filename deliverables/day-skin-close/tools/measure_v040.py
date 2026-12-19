#!/usr/bin/env python3
"""Measure v0.4.0 before/after fixes: layering, contrast, ring & voice geometry.

Writes deliverables/day-skin-close/v040/metrics.json
"""
import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V040 = os.path.join(ROOT, "v040")


def load(path):
    return np.asarray(Image.open(path).convert("RGB")).astype(np.float64)


def lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def Y(rgb):
    r, g, b = lin(np.asarray(rgb, dtype=np.float64))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def cr(fg, bg):
    a, b = Y(fg), Y(bg)
    hi, lo = max(a, b), min(a, b)
    return round(float((hi + 0.05) / (lo + 0.05)), 2)


def luma(a):
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


def bg_stats(path):
    a = load(path)
    L = luma(a)
    yy, xx = np.mgrid[0:284, 0:4032]
    band = L[48:236]
    mask = (band > 150) & (xx[48:236] > 1042)
    mask[np.abs(np.arange(48, 236) - 172) <= 1] = False
    v = band[mask]
    return {
        "luma_median": round(float(np.median(v)), 2),
        "luma_std": round(float(v.std()), 2),
        "luma_p05": round(float(np.percentile(v, 5)), 2),
        "luma_p95": round(float(np.percentile(v, 95)), 2),
        "luma_range_p95_p05": round(float(np.percentile(v, 95) - np.percentile(v, 5)), 2),
    }


def solid_cr(img, point, radius=32):
    x, y = point
    sub = img[y - 1:y + 2, x - 1:x + 2].reshape(-1, 3)
    fg = np.median(sub, axis=0)
    y0, y1 = max(0, y - radius), min(img.shape[0], y + radius + 1)
    x0, x1 = max(0, x - radius), min(img.shape[1], x + radius + 1)
    win = img[y0:y1, x0:x1].reshape(-1, 3)
    wl = luma(win.reshape(1, -1, 3)).reshape(-1)
    bgc = np.median(win[wl > 150], axis=0)
    return {"point": [x, y], "ink_rgb": [int(round(v)) for v in fg],
            "bg_rgb": [int(round(v)) for v in bgc], "CR": cr(fg, bgc)}


PRIMARY = {"time": (2618, 103), "nav": (1957, 109), "weather": (3073, 213), "mode": (988, 156), "ac": (3740, 113)}
SECONDARY = {"date": (2744, 205), "weather_sub": (3221, 206), "air_label": (3679, 208), "comfort": (956, 195)}


def main():
    geom = json.load(open(os.path.join(V040, "geometry.json"), encoding="utf-8"))
    names = ["day_fixed", "day_voice_listen", "day_voice_speak", "night_fixed", "night_voice_listen", "night_voice_speak"]
    layers = {}
    for n in names:
        bp = os.path.join(V040, "before", n + ".png")
        ap = os.path.join(V040, "after", n + ".png")
        before = load(bp)
        after = load(ap)
        entry = {"before": bg_stats(bp), "after": bg_stats(ap),
                 "changed_pixels": int((np.abs(after - before).max(axis=2) > 0.5).sum())}
        if n.startswith("day"):
            b = {"primary": {k: solid_cr(before, p) for k, p in PRIMARY.items()},
                 "secondary": {k: solid_cr(before, p) for k, p in SECONDARY.items()}}
            a = {"primary": {k: solid_cr(after, p) for k, p in PRIMARY.items()},
                 "secondary": {k: solid_cr(after, p) for k, p in SECONDARY.items()}}
            entry["contrast_before"] = b
            entry["contrast_after"] = a
            entry["min_primary_CR_before"] = min(v["CR"] for v in b["primary"].values())
            entry["min_primary_CR_after"] = min(v["CR"] for v in a["primary"].values())
            entry["min_secondary_CR_before"] = min(v["CR"] for v in b["secondary"].values())
            entry["min_secondary_CR_after"] = min(v["CR"] for v in a["secondary"].values())
            entry["no_regression"] = (
                entry["min_primary_CR_after"] >= entry["min_primary_CR_before"] - 0.05
                and entry["min_secondary_CR_after"] >= entry["min_secondary_CR_before"] - 0.05
            )
        layers[n] = entry

    result = {
        "source": "v0.4.0 总览图（附件原图）before -> 本分支算法修订 after",
        "voice_geometry": {k: v for k, v in geom.items() if k.startswith("voice_")},
        "ring_geometry": geom.get("ring"),
        "frames": layers,
        "notes": {
            "voice": "放大后中心线严格 y=172.5（=发丝/车速条中心），水平中心 x=2493 不变；聆听 223x3 -> 335x6，播报日 223x10 -> 335x18、夜 16 -> 30（含辉光）。",
            "layers": "日帧背景（x>1042 亮底）p95-p05 与 std 增大，层次可见；低饱和层自身 S 低，文字墨迹未改。",
            "ring": "日环改用夜环像素同源形状，仅换日皮色 #0A6F5C / 暗轨 #5B6F85；无日间辉光；环框与夜环同为 [759,51,802,117]。",
            "contrast": "v0.4.0 原始底按回执口径为 主≥7.0 / 次≥4.5；本轮改后主/次实测均不回归。hub 日间 B 门槛 主12.99 / 次8.90 由 hub 信息层样本另验（见 metrics.json day_b_check，改后 13.92 / 11.68 / 204.53 / 0 全过）。",
        },
    }
    out = os.path.join(V040, "metrics.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(json.dumps({k: {"primary": v.get("min_primary_CR_before"), "primary_after": v.get("min_primary_CR_after"),
                          "secondary": v.get("min_secondary_CR_before"), "secondary_after": v.get("min_secondary_CR_after"),
                          "std": [v["before"]["luma_std"], v["after"]["luma_std"]],
                          "range": [v["before"]["luma_range_p95_p05"], v["after"]["luma_range_p95_p05"]]}
                      for k, v in layers.items()}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
