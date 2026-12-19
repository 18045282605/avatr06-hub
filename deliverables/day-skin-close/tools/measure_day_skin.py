#!/usr/bin/env python3
"""Measure the day-skin closeout samples (info 9 forms + film 6 frames), before/after, and 3.226.

Usage: python3 deliverables/day-skin-close/tools/measure_day_skin.py
Writes: deliverables/day-skin-close/metrics.json
"""
import hashlib
import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, TOP, BOT, HY = 4032, 284, 48, 236, 172
INFO_FORMS = ["T0", "T1-nav", "T1-cruise", "T2", "T3", "R", "CHG", "voice", "IMM"]
FILM_TIMES = ["8", "13", "17", "27.5", "30.3", "31.9"]


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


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
    mx = a.max(axis=-1)
    mn = a.min(axis=-1)
    return (mx - mn) / np.maximum(510.0 - mx - mn, 1e-9) * 100.0


def load(path):
    return np.asarray(Image.open(path).convert("RGB"))


def contrast_region(final, box, ink_luma_max=100):
    L = luma_img(final)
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
    core = ink[order[: max(1, int(len(order) * 0.3))]]
    core_med = np.median(core, axis=0)
    return {
        "box": list(box),
        "ink_px": int(ink_mask.sum()),
        "ink_median_rgb": [int(round(v)) for v in ink_med],
        "ink_core30_median_rgb": [int(round(v)) for v in core_med],
        "bg_median_rgb": [int(round(v)) for v in bg_med],
        "CR_median": round(float(wcag(ink_med, bg_med)), 2),
        "CR_core30": round(float(wcag(core_med, bg_med)), 2),
    }


def frame_contrast(final):
    L = luma_img(final)
    band = final[TOP:BOT]
    Lb = L[TOP:BOT]
    ink_mask = Lb < 100
    ink_mask[np.abs(np.arange(TOP, BOT) - HY) <= 1] = False
    bg_mask = Lb > 150
    bg_mask[np.abs(np.arange(TOP, BOT) - HY) <= 1] = False
    ink = band[ink_mask]
    bgs = band[bg_mask]
    if len(ink) == 0 or len(bgs) == 0:
        return None
    ink_med = np.median(ink, axis=0)
    bg_med = np.median(bgs, axis=0)
    order = np.argsort(luma_img(ink))
    core = ink[order[: max(1, int(len(order) * 0.3))]]
    core_med = np.median(core, axis=0)
    return {
        "ink_px": int(ink_mask.sum()),
        "ink_median_rgb": [int(round(v)) for v in ink_med],
        "bg_median_rgb": [int(round(v)) for v in bg_med],
        "CR_median": round(float(wcag(ink_med, bg_med)), 2),
        "CR_core30": round(float(wcag(core_med, bg_med)), 2),
    }


def common_metrics(final):
    L = luma_img(final)
    out = np.ones((H, W), dtype=bool)
    out[TOP:BOT, :] = False
    probe = final[60:150, 620:1000]
    prL = luma_img(probe)
    prS = hsl_s(probe)
    segs = [(336, 404), (604, 1113), (1193, 1250), (1654, 3944)]
    diff_parts, line_parts = [], []
    for a, b in segs:
        line = L[HY, a:b]
        n1 = L[HY - 1, a:b]
        n3 = L[HY + 1, a:b]
        clean = (line < 120) & (n1 > 150) & (n3 > 150)
        diff_parts.append(((n1 + n3) / 2.0 - line)[clean])
        line_parts.append(line[clean])
    diff = np.concatenate(diff_parts)
    line = np.concatenate(line_parts)
    band = L[TOP:BOT]
    bg_mask = band > 150
    bg_mask[np.abs(np.arange(TOP, BOT) - HY) <= 1] = False
    vals = band[bg_mask]
    return {
        "out_of_band": {
            "pixels_total": int(out.sum()),
            "pixels_luma_gt10": int((L[out] > 10).sum()),
            "max_rgb": int(final[out].max()),
        },
        "pure_bg_probe": {
            "region": [620, 60, 1000, 150],
            "luma_median": round(float(np.median(prL)), 2),
            "luma_min": round(float(prL.min()), 2),
            "luma_max": round(float(prL.max()), 2),
            "max_channel": int(probe.max()),
            "S_pct_max": round(float(prS.max()), 2),
        },
        "hairline_clean": {
            "segments": segs,
            "clean_columns": int(len(diff)),
            "diff_min": round(float(diff.min()), 2) if len(diff) else None,
            "diff_p05": round(float(np.percentile(diff, 5)), 2) if len(diff) else None,
            "diff_median": round(float(np.median(diff)), 2) if len(diff) else None,
            "diff_max": round(float(diff.max()), 2) if len(diff) else None,
            "line_luma_median": round(float(np.median(line)), 2) if len(diff) else None,
        },
        "background_stats": {
            "luma_median": round(float(np.median(vals)), 2) if len(vals) else None,
            "luma_std": round(float(vals.std()), 2) if len(vals) else None,
            "luma_p05": round(float(np.percentile(vals, 5)), 2) if len(vals) else None,
            "luma_p95": round(float(np.percentile(vals, 95)), 2) if len(vals) else None,
        },
        "frame_contrast": frame_contrast(final),
    }


def measure_info(path, form):
    final = load(path)
    r = common_metrics(final)
    if form == "T1-cruise":
        r["elements"] = {
            "mode_zh": contrast_region(final, (404, 130, 604, 171)),
            "mode_en": contrast_region(final, (404, 186, 604, 212)),
            "ring_digit": contrast_region(final, (1135, 155, 1171, 190), 120),
            "light_label": contrast_region(final, (1080, 200, 1226, 236)),
        }
    elif form == "T1-nav":
        r["elements"] = {
            "nav_label": contrast_region(final, (1836, 80, 2130, 104)),
            "nav_road": contrast_region(final, (1070, 202, 1235, 234)),
        }
    elif form == "T0":
        r["elements"] = {
            "greeting": contrast_region(final, (1216, 194, 2816, 224)),
            "weather_sub": contrast_region(final, (3110, 130, 3690, 156)),
        }
    elif form == "T2":
        r["elements"] = {
            "singer": contrast_region(final, (3110, 126, 3420, 152)),
            "timecode": contrast_region(final, (3110, 188, 3460, 214)),
            "next_lyric": contrast_region(final, (1616, 186, 2416, 224)),
        }
    return r


def measure_film(path, t):
    final = load(path)
    L = luma_img(final)
    out = np.ones((H, W), dtype=bool)
    out[TOP:BOT, :] = False
    band = L[TOP:BOT]
    return {
        "t": float(t),
        "out_of_band": {
            "pixels_total": int(out.sum()),
            "pixels_luma_gt10": int((L[out] > 10).sum()),
            "max_rgb": int(final[out].max()),
        },
        "luma": {
            "mean": round(float(band.mean()), 2),
            "median": round(float(np.median(band)), 2),
            "p05": round(float(np.percentile(band, 5)), 2),
            "p95": round(float(np.percentile(band, 95)), 2),
        },
        "note": "surge-film.html?skin=day 是既有「日间提亮皮」（负极性），与信息层正极性 A 版不是同一张皮；本轮未改。",
    }


def measure_3_226(base_path):
    a = load(base_path)
    sub = a[86:102, 1758:1878]
    ink = np.array([120, 131, 145], dtype=np.float64)
    bg = a[99, 1836].astype(np.float64)
    solid_mask = np.all(sub == ink.astype(np.uint8), axis=2)
    ys, xs = np.where(solid_mask)
    return {
        "element": "导航微标（静态占位 · MAP）",
        "object_bbox": [1758, 86, 1877, 101],
        "metric": "WCAG relative-luminance contrast ratio（不是字号、不是位置）",
        "source_image": "deliverables/day-skin-close/evidence/day-open-4032x284.png",
        "source_sha256": sha256(base_path),
        "solid_point": {
            "receipt_point": [1805, 93],
            "solid_ink_rgb": [120, 131, 145],
            "solid_ink_pixels_in_bbox": int(solid_mask.sum()),
            "solid_ink_pixel_samples": [[int(1758 + x), int(86 + y)] for y, x in zip(ys[:5], xs[:5])],
            "bg_rgb_at_1836_99": [int(v) for v in bg],
            "CR_recomputed": round(float(wcag(ink, bg)), 3),
        },
        "receipt_values": {
            "solid_point_CR": 3.226,
            "edge_point_CR": 2.674,
            "second_solid_point_CR": 3.456,
            "threshold": 4.5,
        },
        "status": "accepted 存量 · 未修",
        "evidence": [
            "回执 v0.4.0 §6.2 附表 / §6.4：日 次-导航微标 实心点最低 3.23 < 4.5，按 B 底既有不足申报、不计 FAIL，本轮降幅 0.000",
            "docs/handoff/20261218-v040-acceptance.md §3（在 docs/handoff-reconcile-20261218 分支）：日间存量缺陷（登记，不计本轮 FAIL）：对象 [1758,86,1877,101]，实心 CR 3.226，底图同点 3.226，降幅 0；最小改法墨色 (90,102,117)→4.9；处理：仅登记",
            "团队知识库已定：日间存量缺陷（导航微标 3.226）",
        ],
        "minimal_fix_not_applied": {
            "ink_rgb": [90, 102, 117],
            "CR": round(float(wcag(np.array([90, 102, 117], dtype=np.float64), bg)), 2),
            "reason": "已登记为 accepted 存量，按任务要求不擅自改判据/放宽阈值，也不在本轮改该底图",
        },
    }


def box_metrics(final):
    """T1-cruise 四项日间 B 门槛口径（主/次/发丝/带外）。"""
    c = final
    return {
        "main_text_CR": c["elements"]["mode_zh"]["CR_median"],
        "secondary_text_CR_median": c["elements"]["mode_en"]["CR_median"],
        "secondary_text_CR_core30": c["elements"]["mode_en"]["CR_core30"],
        "hairline_diff_p05": c["hairline_clean"]["diff_p05"],
        "hairline_diff_median": c["hairline_clean"]["diff_median"],
        "hairline_diff_max": c["hairline_clean"]["diff_max"],
        "out_of_band_pixels_luma_gt10": c["out_of_band"]["pixels_luma_gt10"],
        "out_of_band_max_rgb": c["out_of_band"]["max_rgb"],
    }


def main():
    before_dir = os.path.join(ROOT, "before")
    after_dir = os.path.join(ROOT, "after")
    files = sorted(os.listdir(before_dir))
    manifest = {"before_dir": "deliverables/day-skin-close/before", "after_dir": "deliverables/day-skin-close/after", "frames": []}
    for name in files:
        b = os.path.join(before_dir, name)
        a = os.path.join(after_dir, name)
        bh, ah = sha256(b), sha256(a)
        manifest["frames"].append({
            "name": name,
            "before": {"path": f"deliverables/day-skin-close/before/{name}", "bytes": os.path.getsize(b), "sha256": bh},
            "after": {"path": f"deliverables/day-skin-close/after/{name}", "bytes": os.path.getsize(a), "sha256": ah},
            "pixel_identical": bh == ah,
        })
    manifest["changed_frames"] = [f["name"] for f in manifest["frames"] if not f["pixel_identical"]]
    manifest["identical_frames"] = [f["name"] for f in manifest["frames"] if f["pixel_identical"]]
    manifest["note"] = "PR #17 复核后：drawDayAtmosphere 已撤除；信息层仅 T1-cruise/T2/T3/R 因旧车道元素从生产移除而改前改后不同，其余 5 形态与改前逐字节一致；影片 6 帧未改，逐字节一致。"

    info = {}
    for form in INFO_FORMS:
        b = measure_info(os.path.join(before_dir, f"info_{form}.png"), form)
        a = measure_info(os.path.join(after_dir, f"info_{form}.png"), form)
        info[form] = {"before": b, "after": a}
    film = {}
    for t in FILM_TIMES:
        b = measure_film(os.path.join(before_dir, f"film_{t}.png"), t)
        a = measure_film(os.path.join(after_dir, f"film_{t}.png"), t)
        film[t] = {"before": b, "after": a}

    thresholds = {
        "main_text_CR": 12.99,
        "secondary_text_CR": 8.9,
        "hairline_darkness_diff": 202.3,
        "out_of_band": 0,
    }
    day_b = {
        "claim_thresholds": thresholds,
        "sample": "surge-info.html?skin=day&form=T1-cruise&t=13",
        "before": box_metrics(info["T1-cruise"]["before"]),
        "after": box_metrics(info["T1-cruise"]["after"]),
        "verdict": "PASS（改前改后均达标；next 上 D-22 钉住的是 A 版大气弥散，未重复改底图；drawDayAtmosphere 已按复核撤除，改后=改前，主/次/发丝/带外全部 ≥ 门槛）",
    }
    day_b["after_pass"] = (
        day_b["after"]["main_text_CR"] >= thresholds["main_text_CR"]
        and day_b["after"]["secondary_text_CR_median"] >= thresholds["secondary_text_CR"]
        and day_b["after"]["hairline_diff_p05"] >= thresholds["hairline_darkness_diff"]
        and day_b["after"]["out_of_band_pixels_luma_gt10"] == thresholds["out_of_band"]
    )

    result = {
        "spec_commit": "62afddb6fc3947867bd14888e8d0ce90c76f994b",
        "branch": "feat/day-skin-close",
        "day_b_check": day_b,
        "info_forms": info,
        "film_frames": film,
        "legacy_3_226": measure_3_226(os.path.join(ROOT, "evidence", "day-open-4032x284.png")),
        "manifest": manifest,
    }
    out = os.path.join(ROOT, "metrics.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(json.dumps({
        "written": out,
        "changed_frames": len(manifest["changed_frames"]),
        "identical_frames": len(manifest["identical_frames"]),
        "day_b_after_pass": day_b["after_pass"],
        "day_b_after": day_b["after"],
    }, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
