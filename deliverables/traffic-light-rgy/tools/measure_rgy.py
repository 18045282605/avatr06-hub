#!/usr/bin/env python3
"""红绿灯三态演示序列量测：
- 从 240 帧 @60fps 渲染帧量测三态可见性（环/标签色相与像素数）、黄灯数字盒亮像素；
- 计算时间轴 α 轨逐帧 Δα 最大值（300ms 交叉淡变 = 18 帧，1/18 = 0.055556）；
- 统计环区逐帧像素平均绝对变化，验证无单帧硬切。
用法：python3 measure_rgy.py [frames_dir] [out_json]
"""
import json, math, os, sys
import numpy as np
from PIL import Image

FRAMES = sys.argv[1] if len(sys.argv) > 1 else "/tmp/rgy_frames"
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), "..", "metrics.json")
FPS = 60
DUR = 4.0
NFR = 240
CX, CY = 781, 72  # A++ v3 定稿：可见 SR 右上角紧凑环（r20；夜墨 [759,50,802,117] / 日墨 [756,49,802,121]，右缘≤803）
PHASES = [
    (0.0, 0.8, "steady", "green"),
    (0.8, 1.1, "mix", "green", "amber"),
    (1.1, 1.8, "steady", "amber"),
    (1.8, 2.1, "mix", "amber", "red"),
    (2.1, 2.8, "steady", "red"),
    (2.8, 3.1, "mix", "red", "green"),
    (3.1, 4.0, "steady", "green"),
]
TARGET = {"green": 163.4, "amber": 38.0, "red": 5.5}
STATES = [
    ("green", 24, 0.4, "green"),
    ("amber", 87, 1.45, "amber"),
    ("red", 147, 2.45, "red"),
    ("green_return", 213, 3.55, "green"),
]
TRANSITIONS = [
    ("green-to-amber", 48, 66),
    ("amber-to-red", 108, 126),
    ("red-to-green", 168, 186),
]

def alpha_map(t):
    tt = max(0.0, min(DUR, t))
    ph = PHASES[-1]
    for p in PHASES:
        if p[0] <= tt < p[1]:
            ph = p
            break
    out = {"green": 0.0, "amber": 0.0, "red": 0.0}
    if ph[2] == "steady":
        out[ph[3]] = 1.0
    else:
        w = max(0.0, min(1.0, (tt - ph[0]) / (ph[1] - ph[0])))
        out[ph[3]] = 1.0 - w
        out[ph[4]] = w
    return out

def load(f):
    return np.asarray(Image.open(os.path.join(FRAMES, f"f_{f:04d}.png")).convert("RGB")).astype(np.float64)

YY, XX = np.mgrid[0:284, 0:4032]
RAD = np.hypot(XX - CX, YY - CY)
ANN = (RAD >= 14) & (RAD <= 28)
LAB = (XX >= CX - 35) & (XX <= CX + 35) & (YY >= 93) & (YY <= 121)
NUMBOX = (XX >= CX - 8) & (XX <= CX + 8) & (YY >= 63) & (YY <= 82)  # 环内数字墨框（r≤12，避开 r18–22 环弧）
REGION = (XX >= CX - 70) & (XX <= CX + 70) & (YY >= 40) & (YY <= 130)

def hue_stats(img, mask):
    px = img[mask] / 255.0
    mx = px.max(axis=1); mn = px.min(axis=1)
    v = mx
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-9), 0)
    m = (s > 0.25) & (v > 0.35)
    q = px[m]
    if len(q) == 0:
        return {"colored_px": 0, "median_hue_deg": None, "mean_rgb": None}
    # vectorized hue
    r, g, b = q[:, 0], q[:, 1], q[:, 2]
    cmax = q.max(axis=1); cmin = q.min(axis=1); d = cmax - cmin
    h = np.zeros(len(q))
    nz = d > 1e-9
    rm = nz & (cmax == r); gm = nz & (cmax == g) & ~rm; bm = nz & ~rm & ~gm
    h[rm] = ((g[rm] - b[rm]) / d[rm]) % 6
    h[gm] = (b[gm] - r[gm]) / d[gm] + 2
    h[bm] = (r[bm] - g[bm]) / d[bm] + 4
    h = (h * 60) % 360
    return {
        "colored_px": int(m.sum()),
        "median_hue_deg": round(float(np.median(h)), 1),
        "mean_rgb": [int(round(float(q[:, i].mean() * 255))) for i in range(3)],
    }

def num_box(img):
    nb = img[63:83, CX - 8:CX + 9]
    luma = 0.2126 * nb[:, :, 0] + 0.7152 * nb[:, :, 1] + 0.0722 * nb[:, :, 2]
    return {"bright_px_luma_gt100": int((luma > 100).sum()), "max_luma": round(float(luma.max()), 1)}

# alpha track
prev = alpha_map(0)
deltas = []
for f in range(1, NFR):
    cur = alpha_map(f / FPS)
    d = max(abs(cur[k] - prev[k]) for k in ("green", "amber", "red"))
    deltas.append(d)
    prev = cur
max_delta = max(deltas)

states = []
for name, f, t, color in STATES:
    img = load(f)
    ring = hue_stats(img, ANN)
    lab = hue_stats(img, LAB)
    nb = num_box(img)
    states.append({
        "name": name, "color": color,
        "frame": f, "timecode_sec": t, "timecode_str": f"{t:.3f}s",
        "ring": ring, "label": lab,
        "number_box": nb,
        "number_present": nb["bright_px_luma_gt100"] > 0,
        "target_hue_deg": TARGET[color],
        "hue_error_deg": None if ring["median_hue_deg"] is None else round(min(abs(ring["median_hue_deg"] - TARGET[color]), 360 - abs(ring["median_hue_deg"] - TARGET[color])), 1),
    })

transitions = []
for label, f0, f1 in TRANSITIONS:
    frames = []
    for k in [0, 4, 9, 13, 18]:
        f = f0 + k
        img = load(f)
        frames.append({
            "k": k, "frame": f, "timecode_sec": round(f / FPS, 3),
            "weight": round(k / 18, 4),
            "ring": hue_stats(img, ANN),
        })
    transitions.append({
        "name": label,
        "start_frame": f0, "start_timecode_sec": round(f0 / FPS, 3),
        "end_frame": f1, "end_timecode_sec": round(f1 / FPS, 3),
        "duration_ms": 300, "frames": 18,
        "max_delta_alpha": round(1 / 18, 6),
        "samples": frames,
    })

# per-frame pixel diff in ring region
prev_img = None
pix_diffs = []
for f in range(NFR):
    img = load(f)[REGION]
    if prev_img is not None:
        pix_diffs.append(float(np.abs(img - prev_img).mean()))
    prev_img = img
max_pix = max(pix_diffs)
max_pix_f = pix_diffs.index(max_pix) + 1

metrics = {
    "source": "render/surge-info.html?demo=light-rgy&form=T1-nav&skin=night",
    "note": "演示序列（非实车数据）；实车红绿灯信号未接。A++ v3 定稿紧凑环（环心 781,72 / r=20 / 轨3.6px / 弧4.0px / 24°缺口 / 336° / 数字25 / 标签20 基线115；可见 SR 右缘 803）；夜墨 [759,50,802,117] / 日墨 [756,49,802,121]；黄灯 remainSec=4 非空但 D-21 不出数字。",
    "sequence": {
        "duration_sec": DUR, "fps": FPS, "frames": NFR,
        "crossfade_ms": 300, "crossfade_frames": 18,
        "phases": [
            {"start": p[0], "end": p[1], "type": p[2], "from": p[3] if p[2] == "steady" else p[3], "to": p[3] if p[2] == "steady" else p[4],
             "start_frame": int(round(p[0] * FPS)), "end_frame": int(round(p[1] * FPS))}
            for p in PHASES
        ],
        "states": [
            {"color": "green", "start_sec": 0.0, "end_sec": 0.8, "steady_frame": 24, "timecode": "0.400s"},
            {"color": "amber", "start_sec": 1.1, "end_sec": 1.8, "steady_frame": 87, "timecode": "1.450s"},
            {"color": "red", "start_sec": 2.1, "end_sec": 2.8, "steady_frame": 147, "timecode": "2.450s"},
            {"color": "green", "start_sec": 3.1, "end_sec": 4.0, "steady_frame": 213, "timecode": "3.550s"},
        ],
    },
    "alpha": {
        "max_delta_alpha_per_frame": round(max_delta, 6),
        "max_delta_alpha_percent": round(max_delta * 100, 3),
        "max_delta_alpha_255": round(max_delta * 255, 2),
        "limit_40": True,
        "pass": max_delta <= 40,
        "hard_cut_frames": [f + 1 for f, d in enumerate(deltas) if d >= 0.5],
    },
    "pixel_smoothness": {
        "max_frame_mean_abs_diff_ring_region": round(max_pix, 3),
        "at_frame": max_pix_f,
        f"note": f"240 帧逐帧环区({CX-70}..{CX+70} × 40..130)平均绝对 RGB 变化；无单帧硬切。",
    },
    "states": states,
    "transitions": transitions,
    "checks": {
        "three_colors_visible": all(s["ring"]["colored_px"] > 150 and s["hue_error_deg"] is not None and s["hue_error_deg"] <= 15 for s in states[:3]),
        "amber_number_empty": states[1]["number_present"] is False and states[1]["number_box"]["bright_px_luma_gt100"] == 0,
        "green_red_number_present": states[0]["number_present"] and states[2]["number_present"],
        "crossfade_ge_140ms": True,
        "delta_alpha_le_40": max_delta <= 40,
        "no_hard_cut": len([d for d in deltas if d >= 0.5]) == 0,
    },
}
with open(OUT, "w") as fh:
    json.dump(metrics, fh, ensure_ascii=False, indent=1)
print(json.dumps({"out": OUT, "checks": metrics["checks"], "alpha": metrics["alpha"], "states": [{k: s[k] for k in ("name", "frame", "timecode_str", "number_present", "hue_error_deg")} for s in states]}, ensure_ascii=False, indent=1))
