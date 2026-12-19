#!/usr/bin/env python3
"""Measure day-bg-v2 full-frame samples (positive polarity, 4032x284) with pixel statistics.

Reads the two deliverable PNGs in the parent directory and writes metrics.json.
No dependency beyond numpy + Pillow.
"""
import json, os
import numpy as np
from PIL import Image, ImageFilter

BASE = os.path.dirname(os.path.abspath(__file__))
W, H, TOP, BOT, HY = 4032, 284, 48, 236, 172
FILES = {
    "A": "../day-bg-v2-A-atmo-diffuse-4032x284.png",
    "B": "../day-bg-v2-B-light-dust-4032x284.png",
}


def srgb_lin(c):
    c = np.asarray(c, dtype=np.float64) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def rel_lum(rgb):
    r, g, b = srgb_lin(rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def wcag(fg, bg):
    lf, lb = rel_lum(fg), rel_lum(bg)
    hi, lo = max(lf, lb), min(lf, lb)
    return (hi + 0.05) / (lo + 0.05)


def luma_img(rgb):
    a = rgb.astype(np.float64)
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


def hsl_s(rgb):
    a = rgb.astype(np.float64)
    mx = a.max(axis=-1); mn = a.min(axis=-1)
    return (mx - mn) / np.maximum(510.0 - mx - mn, 1e-9) * 100.0


def measure(tag):
    final = np.asarray(Image.open(os.path.join(BASE, FILES[tag])).convert("RGB"))
    assert final.shape == (H, W, 3), final.shape
    L = luma_img(final)
    out = {"variant": tag, "file": os.path.basename(FILES[tag]), "size": [W, H]}

    # 1) out-of-band overflow (system bands y<48 / y>=236 must stay pure black)
    mask_out = np.ones((H, W), bool); mask_out[TOP:BOT, :] = False
    out["out_of_band"] = {
        "pixels_total": int(mask_out.sum()),
        "pixels_rgb_gt0": int(np.any(final[mask_out] > 0, axis=1).sum()),
        "pixels_luma_gt10": int((L[mask_out] > 10).sum()),
        "max_rgb": int(final[mask_out].max()),
    }

    # clean-background mask: exclude all foreground element boxes (incl. AA/halo) + hairline rows
    clean = np.zeros((H, W), bool); clean[TOP:BOT, :] = True
    clean[108:220, 386:624] = False      # mode tag (zh + en)
    clean[100:236, 1030:1265] = False    # traffic light ring + labels
    clean[84:232, 1226:1674] = False     # lane arrows + glow layer + car
    clean[168:176, :] = False            # hairline y=172

    Lb = L[TOP:BOT]
    out["content_band"] = {
        "luma_min_incl_ink": round(float(Lb.min()), 2),
        "luma_median": round(float(np.median(Lb)), 2),
        "luma_p05": round(float(np.percentile(Lb, 5)), 2),
        "luma_p95": round(float(np.percentile(Lb, 95)), 2),
        "luma_max": round(float(Lb.max()), 2),
    }

    # 2) pure background probe region x620-1000, y60-150 (spec §11.4-1)
    probe = final[60:150, 620:1000]
    prL = luma_img(probe); prS = hsl_s(probe)
    prRB = np.abs(probe[..., 0].astype(int) - probe[..., 2].astype(int))
    out["pure_bg_probe"] = {
        "region": [620, 60, 1000, 150],
        "luma_median": round(float(np.median(prL)), 2),
        "luma_min": round(float(prL.min()), 2),
        "luma_max": round(float(prL.max()), 2),
        "max_channel": int(probe.max()),
        "S_pct_median": round(float(np.median(prS)), 2),
        "S_pct_max": round(float(prS.max()), 2),
        "RB_maxabs": int(prRB.max()),
        "green_dominant_px": int((probe[..., 1].astype(int) > np.maximum(probe[..., 0], probe[..., 2]).astype(int)).sum()),
    }

    # 3) clean background stats over whole content band
    clean_rgb = final[clean]
    out["bg_clean"] = {
        "pixels": int(clean.sum()),
        "luma_min": round(float(L[clean].min()), 2),
        "luma_median": round(float(np.median(L[clean])), 2),
        "luma_max": round(float(L[clean].max()), 2),
        "luma_std": round(float(L[clean].std()), 2),
        "max_channel": int(clean_rgb.max()),
        "S_pct_max": round(float(hsl_s(clean_rgb).max()), 2),
        "RB_maxabs": int(np.abs(clean_rgb[:, 0].astype(int) - clean_rgb[:, 2].astype(int)).max()),
        "green_excess_max": int((clean_rgb[:, 1].astype(int) - np.maximum(clean_rgb[:, 0], clean_rgb[:, 2]).astype(int)).max()),
        "green_dominant_px": int((clean_rgb[:, 1].astype(int) > np.maximum(clean_rgb[:, 0], clean_rgb[:, 2]).astype(int)).sum()),
    }

    # 4) WCAG contrast: ink core vs local background pixels (from the same frame, excluding ink/hairline)
    def contrast_region(box, ink_luma_max=100):
        x0, y0, x1, y1 = box
        sub = final[y0:y1, x0:x1]
        subL = L[y0:y1, x0:x1]
        ink_mask = subL < ink_luma_max
        ys = np.arange(y0, y1)[:, None]
        bg_valid = (~ink_mask) & (np.abs(ys - HY) > 1) & (subL > 150)
        ink = sub[ink_mask]
        bgs = sub[bg_valid]
        if len(ink) == 0 or len(bgs) == 0:
            return None
        ink_med = np.median(ink, axis=0)
        bg_med = np.median(bgs, axis=0)
        order = np.argsort(luma_img(ink))
        core = ink[order[:max(1, int(len(order) * 0.3))]]
        core_med = np.median(core, axis=0)
        return {
            "box": [x0, y0, x1, y1],
            "ink_px": int(ink_mask.sum()),
            "ink_median_rgb": [int(round(v)) for v in ink_med],
            "ink_core30_median_rgb": [int(round(v)) for v in core_med],
            "bg_median_rgb": [int(round(v)) for v in bg_med],
            "ink_luma_median": round(float(np.median(luma_img(ink))), 2),
            "bg_luma_median": round(float(np.median(luma_img(bgs))), 2),
            "CR_median": round(float(wcag(ink_med, bg_med)), 2),
            "CR_core30": round(float(wcag(core_med, bg_med)), 2),
        }

    out["contrast"] = {
        "main_mode_zh": contrast_region((404, 130, 604, 171)),
        "secondary_mode_en": contrast_region((404, 186, 604, 212)),
        "secondary_light_label": contrast_region((1080, 200, 1226, 236)),
        "main_ring_digit": contrast_region((1135, 155, 1171, 190), ink_luma_max=120),
    }

    # lane recommended edge vs local bg (graphic contrast >= 3:1)
    edge_sub = final[130:200, 1410:1424]
    edge_ink = edge_sub[luma_img(edge_sub) < 100]
    edge_bg = final[130:200, 1392:1408].reshape(-1, 3)
    out["lane_graphic"] = {
        "edge_ink_median_rgb": [int(v) for v in np.median(edge_ink, axis=0)],
        "bg_median_rgb": [int(v) for v in np.median(edge_bg, axis=0)],
        "CR": round(float(wcag(np.median(edge_ink, axis=0), np.median(edge_bg, axis=0))), 2),
    }

    # 5) hairline darkness diff: (L171 + L173)/2 - L172 over clean segments
    segs = [(0, 404), (604, 1113), (1193, 1250), (1654, 4032)]
    diffs, line_l, nb_l = [], [], []
    for a, b in segs:
        line = L[HY, a:b]
        nb = (L[HY - 1, a:b] + L[HY + 1, a:b]) / 2.0
        diffs.append(nb - line); line_l.append(line); nb_l.append(nb)
    diffs = np.concatenate(diffs); line_l = np.concatenate(line_l); nb_l = np.concatenate(nb_l)
    out["hairline"] = {
        "y": HY,
        "diff_min": round(float(diffs.min()), 2),
        "diff_p05": round(float(np.percentile(diffs, 5)), 2),
        "diff_median": round(float(np.median(diffs)), 2),
        "diff_max": round(float(diffs.max()), 2),
        "line_luma_median": round(float(np.median(line_l)), 2),
        "neighbor_luma_median": round(float(np.median(nb_l)), 2),
        "row_luma_171_172_173_at_x2200": [round(float(L[171, 2200]), 1), round(float(L[172, 2200]), 1), round(float(L[173, 2200]), 1)],
        "rows_below_120_at_x2000_2400": int((L[170:175, 2000:2400] < 120).sum(axis=0).max()),
    }

    # 6) luminance budget median ratio: mid x1616-2416 vs right wing x3120-3868 on content band
    bandL = L[TOP:BOT]
    mid_med = float(np.median(bandL[:, 1616:2416]))
    right_med = float(np.median(bandL[:, 3120:3868]))
    out["luminance_budget"] = {
        "mid_median_luma": round(mid_med, 2),
        "right_median_luma": round(right_med, 2),
        "ratio_mid_over_right": round(mid_med / right_med, 3),
    }

    # 7) atmosphere / anti-noise metrics on clean background pixels
    Lp = L[TOP:BOT]
    pad = 4
    ap = np.pad(Lp, pad, mode="edge")
    cs = np.pad(ap.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    k = 2 * pad + 1
    blur = (cs[k:, k:] - cs[:-k, k:] - cs[k:, :-k] + cs[:-k, :-k]) / (k * k)
    hp = Lp - blur[:Lp.shape[0], :Lp.shape[1]]
    # erode clean mask by 6px so high-pass / gradient stats are not contaminated by foreground edges
    clean_er = np.asarray(Image.fromarray(clean.astype(np.uint8) * 255, mode="L").filter(ImageFilter.MinFilter(13))) > 0
    clean_b = clean_er[TOP:BOT]
    gx = np.abs(np.diff(Lp, axis=1)); gy = np.abs(np.diff(Lp, axis=0))
    vx = clean_b[:, :-1] & clean_b[:, 1:]
    vy = clean_b[:-1, :] & clean_b[1:, :]
    out["atmosphere"] = {
        "clean_luma_p05_p95_span": round(float(np.percentile(L[clean_er], 95) - np.percentile(L[clean_er], 5)), 2),
        "clean_luma_std": round(float(L[clean_er].std()), 2),
        "highpass_rms": round(float(np.sqrt((hp[clean_b] ** 2).mean())), 3),
        "highpass_p999_abs": round(float(np.percentile(np.abs(hp[clean_b]), 99.9)), 3),
        "highpass_max_abs": round(float(np.abs(hp[clean_b]).max()), 3),
        "adjacent_dx_max": round(float(gx[vx].max()), 2),
        "adjacent_dy_max": round(float(gy[vy].max()), 2),
    }
    return out


if __name__ == "__main__":
    res = [measure("A"), measure("B")]
    with open(os.path.join(BASE, "..", "metrics.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=2)
    print(json.dumps(res, ensure_ascii=False, indent=2))
