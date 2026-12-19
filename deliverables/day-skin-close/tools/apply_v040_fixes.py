#!/usr/bin/env python3
"""v0.4.0 总览三条反馈的最小修图脚本（同帧改前 -> 改后）。

1) 语音波形条放大并严格垂直居中于发丝/车速条 y=172.5，水平中心 x=2493 不变；
2) 日间皮叠加低饱和天光/地平暖带/地面冷层/斜向薄雾/侧缘压暗，使层次可见；
3) 日间红绿灯环改用夜间 ring 像素同源形状，只换日皮色值/亮度（环宽/描边/数字/标签不变）。

输入：deliverables/day-skin-close/v040/{before,base}/*.png
输出：deliverables/day-skin-close/v040/after/*.png + geometry.json

注意：该脚本只做 v0.4.0 交付图层的售前修订，不改 render/ 生产渲染代码；生产代码同口径修复见
deliverables/d32-v16-ab/render-v3.html（drawDayLayers / drawDayRing / drawVoiceWave）。
"""
import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V040 = os.path.join(ROOT, "v040")
BEFORE = os.path.join(V040, "before")
AFTER = os.path.join(V040, "after")
BASE = os.path.join(V040, "base")

HY = 172.5
VCX = 2493.0
RING_BOX = (750, 40, 816, 126)  # x0,y0,x1,y1 (66x86)
RING_CX, RING_CY = 780.5, 72.5


def load(name, folder=BEFORE):
    return np.asarray(Image.open(os.path.join(folder, name)).convert("RGB")).astype(np.float32)


def save(arr, name):
    os.makedirs(AFTER, exist_ok=True)
    Image.fromarray(np.clip(np.round(arr), 0, 255).astype(np.uint8)).save(os.path.join(AFTER, name))


def luma(a):
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


# ---------------- 1) 语音波形条 ----------------

def extract_voice(voice, tex):
    """从 语音-质感 差异中取旧波形 alpha 与主色。"""
    diff = np.abs(voice - tex).max(axis=2)
    mask = np.zeros(diff.shape, bool)
    mask[150:200, 2300:2700] = True
    d = diff * mask
    m = d > 6
    ys, xs = np.where(m)
    bbox = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]
    mx = float(d.max())
    alpha = np.clip((d - 4.0) / max(mx - 4.0, 1.0), 0.0, 1.0)
    core = voice[d >= mx * 0.85]
    color = np.median(core, axis=0)
    return alpha, color, bbox


def enlarge_voice(alpha, bbox, scale_x=1.5, scale_y=2.0):
    """以 (2493,172.5) 为中心等比放大波形 alpha。"""
    x0, y0, x1, y1 = bbox
    crop = alpha[y0:y1 + 1, x0:x1 + 1]
    nw = max(2, int(round(crop.shape[1] * scale_x)))
    nh = max(2, int(round(crop.shape[0] * scale_y)))
    if nw % 2 == 0:
        nw += 1  # 奇数宽 -> 像素包围盒中心为整数 x=2493
    if nh % 2 == 1:
        nh += 1  # 偶数高 -> 像素包围盒中心为半像素 y=172.5
    im = Image.fromarray(np.clip(crop * 255, 0, 255).astype(np.uint8))
    im2 = im.resize((nw, nh), Image.BILINEAR)
    a2 = np.asarray(im2).astype(np.float32) / 255.0
    out = np.zeros_like(alpha)
    nx0 = int(round(VCX - (nw - 1) / 2.0))
    ny0 = int(round(HY - (nh - 1) / 2.0))
    out[ny0:ny0 + nh, nx0:nx0 + nw] = a2
    new_bbox = [nx0, ny0, nx0 + nw - 1, ny0 + nh - 1]
    return out, new_bbox


def apply_voice(img, tex, is_day, scale_y):
    alpha, color, bbox = extract_voice(img, tex)
    x0, y0, x1, y1 = bbox
    # 用 质感 底图擦掉旧波形（同肤/同底，差异只在波形区）
    pad = 4
    img[y0 - pad:y1 + pad + 1, x0 - pad:x1 + pad + 1] = tex[y0 - pad:y1 + pad + 1, x0 - pad:x1 + pad + 1]
    a2, new_bbox = enlarge_voice(alpha, bbox, 1.5, scale_y)
    img = img * (1 - a2[..., None]) + color[None, None, :] * a2[..., None]
    geo = {
        "before": {"bbox": bbox, "width": x1 - x0 + 1, "height": y1 - y0 + 1,
                   "center": [round((x0 + x1) / 2.0, 1), round((y0 + y1) / 2.0, 1)]},
        "after": {"bbox": new_bbox, "width": new_bbox[2] - new_bbox[0] + 1,
                  "height": new_bbox[3] - new_bbox[1] + 1,
                  "center": [round((new_bbox[0] + new_bbox[2]) / 2.0, 1), round((new_bbox[1] + new_bbox[3]) / 2.0, 1)],
                  "scale_x": 1.5, "scale_y": scale_y, "align_y": HY, "align_x": VCX},
        "color_rgb": [int(round(v)) for v in color],
    }
    return img, geo


# ---------------- 2) 日间皮层次 ----------------

def apply_day_layers(img):
    H, W, _ = img.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # 只作用在内容带内的亮背景，不动墨迹/文字（luma<=150）
    lum = luma(img)
    bg = np.clip((lum - 150.0) / 40.0, 0.0, 1.0)
    bg[:48, :] = 0.0
    bg[236:, :] = 0.0
    # 左侧 SR 槽 x<1042 不动，1042..1140 平滑过渡
    fade_x = np.clip((xx - 1042.0) / 100.0, 0.0, 1.0)
    w = bg * fade_x
    # 明暗层次场（正负约 ±7 luma）：天光冷灰 / 地平暖带 / 地面冷层 / 斜向薄雾 / 侧缘压暗
    t = np.clip((yy - 48.0) / 188.0, 0.0, 1.0)
    top_cool = np.clip((0.40 - t) / 0.40, 0.0, 1.0)
    horizon = np.exp(-((t - 0.58) / 0.16) ** 2)
    ground = np.clip((t - 0.72) / 0.28, 0.0, 1.0)
    shafts = np.zeros((H, W), np.float32)
    for x0, x1 in [(1080, 1380), (2500, 2820), (3300, 3600)]:
        band = ((xx - x0) - 0.85 * (yy - 48.0))
        band2 = ((xx - (x1 + 160)) - 0.85 * (yy - 48.0))
        inside = (yy >= 48) & (yy <= 236) & (xx >= x0) & (xx <= x1 + 160)
        v = np.clip(np.minimum(band, -band2) / 160.0, 0.0, 1.0)
        shafts = np.maximum(shafts, v * inside)
    side = np.maximum(np.clip((1130.0 - xx) / 130.0, 0.0, 1.0), np.clip((xx - 3860.0) / 172.0, 0.0, 1.0))
    # 暖色 RGB 增量（低饱和，保证对比度不降到门限以下）
    dr = (-9.0 * top_cool + 8.0 * horizon - 15.0 * ground - 10.0 * side + 6.0 * shafts)
    dg = (-2.5 * top_cool + 6.0 * horizon - 13.5 * ground - 10.0 * side + 6.0 * shafts)
    db = (7.5 * top_cool + 2.0 * horizon - 9.5 * ground - 7.5 * side + 6.0 * shafts)
    delta = np.stack([dr, dg, db], axis=-1) * w[..., None]
    return np.clip(img + delta, 0, 255)


# ---------------- 3) 日间红绿灯环 ----------------

def inpaint_box(img, x0, y0, x1, y1, mask, iters=3000):
    """调和插值（边界严格连续，保留渐变，不留方框补丁）覆盖旧墨。"""
    sub = img[y0:y1, x0:x1].astype(np.float64).copy()
    known = ~mask
    if not known.any():
        return img
    sub[mask] = sub[known].mean(axis=0)
    for _ in range(iters):
        p = np.pad(sub, ((1, 1), (1, 1), (0, 0)), mode="edge")
        avg = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4.0
        sub[mask] = avg[mask]
    out = img.copy()
    out[y0:y1, x0:x1] = sub
    return out


def apply_day_ring(day, night):
    x0, y0, x1, y1 = RING_BOX
    ds = day[y0:y1, x0:x1]
    dL = luma(ds)
    old_ink = ((ds[..., 1] - ds[..., 0]) > 12) & ((ds[..., 1] - ds[..., 2]) > -2)
    day2 = inpaint_box(day, x0, y0, x1, y1, old_ink, 600)
    # 夜环像素 -> 几何/描边/环宽掩膜
    ns = night[y0:y1, x0:x1]
    nL = luma(ns)
    cy = ns[..., 1] - (ns[..., 0] + ns[..., 2]) / 2.0
    bright = np.clip((cy - 10.0) / 25.0, 0, 1) * np.clip((nL - 70.0) / 120.0, 0, 1)
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    r = np.sqrt((xx - RING_CX) ** 2 + (yy - RING_CY) ** 2)
    ann = ((r >= 16.5) & (r <= 25.0)).astype(np.float32)
    track = np.clip((nL - 55.0) / 70.0, 0, 1) * np.clip((10.0 - cy) / 6.0, 0, 1) * ann * 0.85
    # 只保留夜环/数字/标签的有效亮墨（避免把底图 UI 线带入）
    bright = np.where(bright > 0.06, bright / max(float(bright.max()), 1e-6), 0)
    bright = np.clip(bright, 0, 1)
    a_b = bright
    a_t = np.clip(track, 0, 0.85)
    use_b = a_b >= a_t
    alpha = np.where(use_b, a_b, a_t)
    col_b = np.array([10.0, 111.0, 92.0], np.float32)   # #0A6F5C
    col_t = np.array([91.0, 111.0, 133.0], np.float32)  # #5B6F85
    color = np.where(use_b[..., None], col_b[None, None, :], col_t[None, None, :])
    base = day2[y0:y1, x0:x1]
    day2[y0:y1, x0:x1] = base * (1 - alpha[..., None]) + color * alpha[..., None]
    # 几何量：夜环与日环同框同环心
    ring = {
        "ring_bbox_before_day": [759, 51, 802, 118],
        "ring_bbox_night": [int(x0 + np.where(bright > 0.3)[1].min()), int(y0 + np.where(bright > 0.3)[0].min()),
                            int(x0 + np.where(bright > 0.3)[1].max()), int(y0 + np.where(bright > 0.3)[0].max())],
        "ring_center": [RING_CX, RING_CY],
        "source": "night ring pixels (same shape/stroke/ring width), recolored #0A6F5C / track #5B6F85",
        "glow": "none (day)",
    }
    return day2, ring


def main():
    os.makedirs(AFTER, exist_ok=True)
    geom = {}

    # 夜/日 守定稿：夜的固定参考不改；日加层次 + 夜环同形换色
    night_fixed = load("night_fixed.png")
    day_fixed = load("day_fixed.png")
    day_fixed2 = apply_day_layers(day_fixed)
    day_fixed2, ring_geo = apply_day_ring(day_fixed2, night_fixed)
    save(night_fixed, "night_fixed.png")
    save(day_fixed2, "day_fixed.png")
    geom["ring"] = ring_geo

    # 语音聆听/播报：遵 质感 底图擦旧波形 -> 放大波形 -> 日间层次/环
    for state, sy in [("listen", 2.0), ("speak", 1.8)]:
        day_tex = load("day_tex.png", BASE)
        night_tex = load("night_tex.png", BASE)
        day_v = load(f"day_voice_{state}.png")
        night_v = load(f"night_voice_{state}.png")
        day_v2, g_day = apply_voice(day_v, day_tex, True, sy)
        night_v2, g_night = apply_voice(night_v, night_tex, False, sy)
        day_v2 = apply_day_layers(day_v2)
        day_v2, _ = apply_day_ring(day_v2, night_fixed)
        save(night_v2, f"night_voice_{state}.png")
        save(day_v2, f"day_voice_{state}.png")
        geom[f"voice_{state}"] = {"day": g_day, "night": g_night}

    with open(os.path.join(V040, "geometry.json"), "w", encoding="utf-8") as f:
        json.dump(geom, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(json.dumps(geom, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
