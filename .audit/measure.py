#!/usr/bin/env python3
"""
avatr06 远端屏 4032x284 同口径视觉量测
- 内容带 y in [48,236)，x 全宽
- 亮度 = Rec.709 luma on 0..255 sRGB-encoded values
用法: python3 measure.py <4032x284.png> [--roi x0,y0,x1,y1 ...]
"""
import argparse
import math

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

Y0, Y1 = 48, 236
BAND_H = Y1 - Y0
W = 4032
H = 284


def load_luma(path):
    im = Image.open(path)
    if im.mode == "RGBA":
        bg = Image.new("RGB", im.size, (0, 0, 0))
        bg.paste(im, mask=im.split()[3])
        im = bg
    elif im.mode != "RGB":
        im = im.convert("RGB")
    a = np.asarray(im, dtype=np.float32)
    if a.shape[0] != H or a.shape[1] != W:
        raise ValueError(f"size mismatch {a.shape} {path}")
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


def component_tables(band, ink_thr=150, top_hat=60):
    """ink mask = 31px local top-hat（只留窄于 31px 的亮结构）, then components"""
    bh = band - ndi.minimum_filter(band, size=31, mode="nearest")
    mask = (bh >= top_hat) & (band >= ink_thr)
    lab, n = ndi.label(mask)
    if n == 0:
        return np.zeros((0, 4), np.float32), mask
    objs = ndi.find_objects(lab)
    rows = []
    for i, sl in enumerate(objs):
        if sl is None:
            continue
        h = sl[0].stop - sl[0].start
        w = sl[1].stop - sl[1].start
        area = int((lab[sl] == i + 1).sum())
        rows.append((h, w, area, sl[0].start, sl[1].start))
    return np.asarray(rows, np.float32), mask


def weighted_percentile(vals, weights, q):
    if len(vals) == 0:
        return float("nan")
    order = np.argsort(vals)
    v = vals[order]
    w = weights[order]
    c = np.cumsum(w)
    return float(v[np.searchsorted(c, q * c[-1])])


def blank_tiers(band, thr=40, min_run=8, cluster_ratio=1.35):
    colmax = band.max(axis=0)
    blank = colmax < thr
    # runs
    runs = []
    i = 0
    while i < len(blank):
        if blank[i]:
            j = i
            while j < len(blank) and blank[j]:
                j += 1
            if j - i >= min_run:
                runs.append((i, j - i))
            i = j
        else:
            i += 1
    widths = sorted([r[1] for r in runs])
    tiers = []
    for w in widths:
        if tiers and w <= tiers[-1][-1] * cluster_ratio:
            tiers[-1].append(w)
        else:
            tiers.append([w])
    meds = [float(np.median(t)) for t in tiers]
    ratio = (max(meds) / min(meds)) if len(meds) >= 2 and min(meds) > 0 else float("nan")
    return {
        "blank_col_ratio": float(blank.mean()),
        "blank_runs": len(runs),
        "tier_count": len(meds),
        "tier_medians": [round(m, 1) for m in meds],
        "tier_ratio_max_min": round(ratio, 3) if not math.isnan(ratio) else None,
    }


def edge_halo(band, thr=128):
    bright = band >= thr
    if bright.sum() < 500:
        return None
    d = ndi.distance_transform_edt(~bright)
    ring = (d >= 6) & (d <= 24)
    far = d >= 60
    if ring.sum() < 1000 or far.sum() < 1000:
        return None
    far_mean = float(band[far].mean())
    return {
        "ring_mean": round(float(band[ring].mean()), 2),
        "far_mean": round(far_mean, 2),
        "halo_ratio": round(float(band[ring].mean()) / far_mean, 3) if far_mean >= 2 else None,
        "ring_px": int(ring.sum()),
    }


def edge_light(band, thr=128):
    bright = band >= thr
    lab, n = ndi.label(bright)
    vals = []
    for i, sl in enumerate(ndi.find_objects(lab)):
        if sl is None:
            continue
        h = sl[0].stop - sl[0].start
        w = sl[1].stop - sl[1].start
        comp = lab[sl] == i + 1
        if comp.sum() < 800 or h < 10 or w < 10:
            continue
        top = comp[0:2, :].sum()
        top_mean = float(band[sl][0:2, :][comp[0:2, :]].mean()) if top > 0 else np.nan
        inner = comp[3 : max(3, h - 3), :]
        inner_mean = float(band[sl][3 : max(3, h - 3), :][inner].mean()) if inner.sum() > 0 else np.nan
        if top_mean > 0 and inner_mean > 0:
            vals.append(top_mean / inner_mean)
    if len(vals) < 2:
        return {"n": len(vals), "median": None}
    return {"n": len(vals), "median": round(float(np.median(vals)), 3),
            "p10": round(float(np.percentile(vals, 10)), 3),
            "p90": round(float(np.percentile(vals, 90)), 3)}


def fft_hf(band):
    b = band - band.mean()
    F = np.fft.rfft2(b)
    P = np.abs(F) ** 2
    fx = np.fft.fftfreq(b.shape[0])          # rows -> y freq
    fy = np.fft.rfftfreq(b.shape[1])         # cols -> x freq
    RX, RY = np.meshgrid(fx, fy, indexing="ij")
    r = np.sqrt(RX ** 2 + RY ** 2)
    ac = r > 0
    hf = r >= 0.25
    tot = float(P[ac].sum())
    return {
        "hf_ratio_pct": round(100.0 * float(P[hf].sum()) / tot, 2) if tot > 0 else None,
        "ac_energy": tot,
    }


def sobel_coherence(band):
    b = ndi.gaussian_filter(band, 0.6)
    gx = ndi.sobel(b, axis=1, mode="nearest")
    gy = ndi.sobel(b, axis=0, mode="nearest")
    Jxx = float((gx * gx).sum())
    Jyy = float((gy * gy).sum())
    Jxy = float((gx * gy).sum())
    denom = Jxx + Jyy
    if denom <= 0:
        return {"R": None, "theta_deg": None}
    R = math.sqrt((Jxx - Jyy) ** 2 + 4 * Jxy ** 2) / denom
    theta = 0.5 * math.degrees(math.atan2(2 * Jxy, Jxx - Jyy))
    return {"R": round(R, 4), "theta_deg": round(theta, 1)}


def measure(path):
    Y = load_luma(path)
    band = Y[Y0:Y1, :]
    out = {"path": path}
    out["band_mean"] = round(float(band.mean()), 2)
    out["band_median"] = round(float(np.median(band)), 2)
    out["band_p95"] = round(float(np.percentile(band, 95)), 2)
    out["band_p99"] = round(float(np.percentile(band, 99)), 2)
    out["band_std"] = round(float(band.std()), 2)
    out["hi200_ratio_pct"] = round(100.0 * float((band >= 200).mean()), 3)
    out["hi160_ratio_pct"] = round(100.0 * float((band >= 160).mean()), 3)
    out["hi128_ratio_pct"] = round(100.0 * float((band >= 128).mean()), 3)

    comps, mask = component_tables(band)
    out["ink_mask_ratio_pct"] = round(100.0 * float(mask.mean()), 3)
    if len(comps):
        h, w, area = comps[:, 0], comps[:, 1], comps[:, 2]
        keep = (h >= 8) & (h <= 120) & (w >= 6) & (w <= 300) & (w / np.maximum(h, 1) >= 0.25) & (area >= 25)
        hh, ww, aa = h[keep], w[keep], area[keep]
        out["text_comps"] = int(len(hh))
        if len(hh) >= 5:
            big = hh[aa >= 150]
            primary = float(big.max()) if len(big) else float(hh.max())
            out["text_h_primary"] = round(primary, 1)
            sec_pool = hh[(hh >= 0.45 * primary) & (hh <= 0.80 * primary) & (aa >= 50)]
            out["text_h_secondary"] = round(float(np.median(sec_pool)), 1) if len(sec_pool) else None
            out["text_h_p50"] = round(weighted_percentile(hh, aa, 0.50), 1)
            out["text_h_p90"] = round(weighted_percentile(hh, aa, 0.90), 1)
            out["text_h_max"] = round(float(hh.max()), 1)
            # 同尺寸 bbox 重复率: 3px 分箱，组内 >=3 视为重复
            bins = {}
            for h_i, w_i in zip(hh, ww):
                key = (int(round(h_i / 3.0)), int(round(w_i / 3.0)))
                bins[key] = bins.get(key, 0) + 1
            rep = sum(c for c in bins.values() if c >= 3)
            out["bbox_repeat_pct"] = round(100.0 * rep / len(hh), 2)
            out["bbox_repeat_groups"] = sum(1 for c in bins.values() if c >= 3)
        else:
            for k in ("text_h_primary", "text_h_secondary", "text_h_p50", "text_h_p90",
                      "text_h_max", "bbox_repeat_pct", "bbox_repeat_groups"):
                out[k] = None
    else:
        out["text_comps"] = 0
        for k in ("text_h_primary", "text_h_secondary", "text_h_p50", "text_h_p90",
                  "text_h_max", "bbox_repeat_pct", "bbox_repeat_groups"):
            out[k] = None

    out["blank"] = blank_tiers(band)
    out["halo"] = edge_halo(band)
    out["edge_light"] = edge_light(band)
    out["fft"] = fft_hf(band)
    out["sobel"] = sobel_coherence(band)

    # 让位窗与带外自检（只读合规，不是审美指标）
    out["bay_max"] = round(float(Y[60:200, 0:301].max()), 1)
    out["bay_ink_px_ge64"] = int((Y[60:200, 0:301] >= 64).sum())
    out["bar_max"] = round(float(Y[218:236, 40:405].max()), 1)
    out["bar_ink_px_ge64"] = int((Y[218:236, 40:405] >= 64).sum())
    out["outband_max"] = round(float(max(Y[:Y0, :].max(), Y[Y1:, :].max())), 1)
    return out


INK_THR = 64  # BAY / BAR / ROI 越界像素口径，与 measure() 内的自检一致


def roi_stats(Y, box):
    """box = (x0, y0, x1, y1)，左闭右开切片（与 BAY 现有写法一致）"""
    x0, y0, x1, y1 = box
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(W, x1), min(H, y1)
    sub = Y[y0:y1, x0:x1]
    if sub.size == 0:
        return {"box": box, "area": 0, "max": None, "px_ge64": 0}
    return {
        "box": box,
        "area": int(sub.size),
        "max": round(float(sub.max()), 1),
        "px_ge64": int((sub >= INK_THR).sum()),
    }


def parse_roi(text):
    try:
        vals = [int(v) for v in text.split(",")]
    except ValueError:
        raise argparse.ArgumentTypeError(f"ROI 需为 x0,y0,x1,y1 的整数：{text}")
    if len(vals) != 4:
        raise argparse.ArgumentTypeError(f"ROI 需为 x0,y0,x1,y1 共 4 个整数：{text}")
    return tuple(vals)


def report(path, rois):
    r = measure(path)
    print(f"image      : {path}")
    print(f"band_median: {r['band_median']}")
    print(f"band_p95   : {r['band_p95']}")
    print(f"band_p99   : {r['band_p99']}")
    print(f"hi200_pct  : {r['hi200_ratio_pct']}")
    print(f"hf_pct     : {r['fft']['hf_ratio_pct']}")
    print(f"sobel_R    : {r['sobel']['R']}  (theta {r['sobel']['theta_deg']})")
    if r["halo"]:
        h = r["halo"]
        print(f"halo_ratio : {h['halo_ratio']}  (ring {h['ring_mean']} / far {h['far_mean']} / ring_px {h['ring_px']})")
    else:
        print("halo_ratio : 未验（亮区或环带/远场像素不足）")
    if r.get("text_h_primary") is None:
        print(f"text_h     : 未验（n={r['text_comps']}，需 >=5）")
    else:
        print(f"text_h     : primary {r['text_h_primary']} / secondary {r['text_h_secondary']}  (n={r['text_comps']})")
    print(f"BAY        : max {r['bay_max']} / px>={INK_THR} {r['bay_ink_px_ge64']}")
    print(f"BAR        : max {r['bar_max']} / px>={INK_THR} {r['bar_ink_px_ge64']}")
    if rois:
        Y = load_luma(path)
        for i, box in enumerate(rois, 1):
            s = roi_stats(Y, box)
            print(f"ROI[{i}]     : x {box[0]}-{box[2]}, y {box[1]}-{box[3]} → "
                  f"max {s['max']} / px>={INK_THR} {s['px_ge64']} / area {s['area']}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(
        description="单张 4032x284 PNG 的同口径量测（内容带 y 48-236）")
    ap.add_argument("image", help="4032x284 PNG 路径")
    ap.add_argument("--roi", action="append", default=[], type=parse_roi, metavar="x0,y0,x1,y1",
                    help="附加 ROI 的越界像素统计，左闭右开，可重复；BAY 即 0,60,301,200")
    args = ap.parse_args()
    report(args.image, args.roi)
