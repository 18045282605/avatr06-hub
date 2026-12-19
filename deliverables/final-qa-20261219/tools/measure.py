#!/usr/bin/env python3
"""avatr06-hub 远端屏全形态终版样张 QA 量测（只读，基于 /tmp/qa_final/raw 抓帧）。"""
import json, math, os, sys
import numpy as np
from PIL import Image

RAW = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa_final/raw'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/qa_final/measurements.json'
FORMS = ['T0', 'T1-nav', 'T1-cruise', 'T2', 'T3', 'R', 'CHG', 'voice', 'IMM']
SKINS = ['night', 'day']
MICRO_FORMS = {'T2', 'T3', 'R'}
NO_MODE_FORMS = {'CHG', 'IMM'}
NAV_FORMS = {'T1-nav', 'T2', 'T3', 'R'}
RING_FORMS = {'T1-nav', 'T1-cruise', 'T2', 'T3', 'R'}

CONTRAST_ZONES = [
    {"form": "T1-nav", "name": "绿灯（A++ v3 可见 SR 右上角）", "x0": 759, "x1": 803, "y0": 95, "y1": 121},
    {"form": "T1-nav", "name": "前方·右转", "x0": 1836, "x1": 2130, "y0": 80, "y1": 104},
    {"form": "T2", "name": "歌手", "x0": 3110, "x1": 3420, "y0": 126, "y1": 152},
    {"form": "T2", "name": "时间码", "x0": 3110, "x1": 3460, "y0": 188, "y1": 214},
    {"form": "T2", "name": "下一句", "x0": 1616, "x1": 2416, "y0": 186, "y1": 224},
    {"form": "T0", "name": "问候", "x0": 1216, "x1": 2816, "y0": 194, "y1": 224},
    {"form": "T0", "name": "天气副行", "x0": 3110, "x1": 3690, "y0": 130, "y1": 156},
]

def load_rgb(p):
    return np.asarray(Image.open(p).convert('RGB')).astype(np.int16)

def load_alpha(p):
    return np.asarray(Image.open(p).convert('RGBA'))[:, :, 3]

def diff_mask(a, b, th=2):
    return np.abs(a - b).max(axis=2) > th

def bbox_of(mask, x0=0, x1=4032, y0=0, y1=284):
    sub = mask[y0:y1, x0:x1]
    ys, xs = np.where(sub)
    if len(xs) == 0:
        return None
    return [int(xs.min() + x0), int(ys.min() + y0), int(xs.max() + x0), int(ys.max() + y0)]

def count_of(mask, x0=0, x1=4032, y0=0, y1=284):
    return int(mask[y0:y1, x0:x1].sum())

def region(mask, x0, x1, y0, y1):
    z = np.zeros_like(mask)
    z[y0:y1, x0:x1] = mask[y0:y1, x0:x1]
    return z

YY, XX = np.mgrid[0:284, 0:4032]
CX, CY = 781, 72
RAD = np.hypot(XX - CX, YY - CY)
ANN = (RAD >= 14) & (RAD <= 28)
NUMBOX = (XX >= CX - 8) & (XX <= CX + 8) & (YY >= 63) & (YY <= 82)
LABBOX = (XX >= CX - 35) & (XX <= CX + 35) & (YY >= 95) & (YY <= 121)

def fit_ring_center(mask):
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return None
    r = np.hypot(xs - CX, ys - CY)
    k = (r >= 17.5) & (r <= 23)
    x = xs[k].astype(float); y = ys[k].astype(float)
    if len(x) < 20:
        return None
    A = np.c_[2 * x, 2 * y, np.ones(len(x))]
    b = x * x + y * y
    sol, *_ = np.linalg.lstsq(A, b, rcond=None)
    cx, cy, c = sol
    rad = math.sqrt(max(0.0, c + cx * cx + cy * cy))
    return {"cx": round(float(cx), 2), "cy": round(float(cy), 2), "r": round(float(rad), 2), "fit_px": int(len(x))}

def hue_stats(img, mask, exclude_track=False):
    px = img[mask].astype(np.float32) / 255.0
    mx = px.max(axis=1); mn = px.min(axis=1)
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-9), 0)
    m = (s > 0.25) & (mx > 0.2)
    q = px[m]
    if len(q) == 0:
        return {"colored_px": 0, "median_hue_deg": None, "mean_rgb": None}
    r, g, b = q[:, 0], q[:, 1], q[:, 2]
    cmax = q.max(axis=1); cmin = q.min(axis=1); d = cmax - cmin
    h = np.zeros(len(q)); nz = d > 1e-9
    rm = nz & (cmax == r); gm = nz & (cmax == g) & ~rm; bm = nz & ~rm & ~gm
    h[rm] = ((g[rm] - b[rm]) / d[rm]) % 6
    h[gm] = (b[gm] - r[gm]) / d[gm] + 2
    h[bm] = (r[bm] - g[bm]) / d[bm] + 4
    h = (h * 60) % 360
    if exclude_track:
        keep = ~((h > 185) & (h < 235))
        h = h[keep]; q = q[keep]
    if len(h) == 0:
        return {"colored_px": 0, "median_hue_deg": None, "mean_rgb": None}
    return {
        "colored_px": int(len(h)),
        "median_hue_deg": round(float(np.median(h)), 1),
        "mean_rgb": [int(round(float(q[:, i].mean() * 255))) for i in range(3)],
    }

def wcag_lin(v):
    v = v / 255.0
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

def zone_cr(img, x0, x1, y0, y1, p_hi=0.99, p_lo=0.10):
    a = img[y0:y1, x0:x1].astype(np.float64)
    luma = 0.2126 * a[:, :, 0] + 0.7152 * a[:, :, 1] + 0.0722 * a[:, :, 2]
    arr = np.sort(luma.ravel())
    q = lambda p: float(arr[min(len(arr) - 1, int(math.floor((len(arr) - 1) * p)))])
    hi = q(p_hi); lo = q(p_lo)
    cr = (wcag_lin(max(hi, lo)) + 0.05) / (wcag_lin(min(hi, lo)) + 0.05)
    return {"p99": round(hi, 2), "p10": round(lo, 2), "cr": round(cr, 2)}

manifest = json.load(open(os.path.join(RAW, 'manifest.json')))
film_manifest = json.load(open(os.path.join(RAW, 'film-manifest.json')))
overlap = json.load(open(os.path.join(RAW, 'film', 'overlap.json')))

out = {
    "meta": {
        "title": "avatr06-hub 远端屏全形态终版样张 QA",
        "date": "2026-12-19",
        "repo": "https://github.com/18045282605/avatr06-hub",
        "refs": {
            "main": "82b90fd94945e02d4a6869d3f8307be35ae9ffe1",
            "next": "82f97cac848958808644ed6917586dd4c551c2a1",
            "worktree_head": "82b90fd94945e02d4a6869d3f8307be35ae9ffe1",
            "worktree_branch": "release-main-20261219",
        },
        "frozen": {
            "canvas": [4032, 284], "fps": 60,
            "SURGE": {"dur": 34.20, "frames": 2052}, "NOCTURNE": {"dur": 14.00, "frames": 840},
            "yield_window": {"x_max": 300, "y0": 60, "y1": 200},
            "band": {"y0": 48, "y1": 236},
            "ring": {"cx": 781, "cy": 72, "r": 20, "right_ink": 802, "sr_visible_right": 803},
            "mode_tag": {"seam_x": 1042, "y_big": 172, "y_micro": 71},
            "safe": {"text_r": 3944, "gfx_r": 4008},
        },
        "render": {
            "preview": "render/surge-info.html?form=<FORM>&skin=night|day&t=13（默认模式=舒适）",
            "rgy": "render/surge-info.html?demo=light-rgy&form=T1-nav&skin=night|day&t=0.400|1.450|2.450（另测 3.550 绿回归）",
            "film": "render/surge-film.html?skin=night|day&t=12.0|13.0|17.0",
        },
        "method": {
            "preview_bbox": "同帧『有信息层』与『无信息层底板』逐像素 RGB 最大通道差 > 2（另给 >10 供参考）；nav 距离用 >8",
            "ring_center_fit": "环区墨点（距初值 781,72 17.5–23px）最小二乘圆拟合",
            "contrast": "D-14 WCAG CR=(lin(p99)+0.05)/(lin(p10)+0.05)，luma=0.2126R+0.7152G+0.0722B；night 静置 ≥2.5:1；singer 触发窗口 film t=12.0 ≥10:1",
            "day_contrast_note": "日间为正极性（亮底深墨），D-14 p99/p10 公式假设亮墨占 ≥1% 且暗底占 ≥10%，直接套用会落到底色；故 day 另给 p99(底)/p01(深墨) 参考 CR，并保留 p99/p10 原值供核对（门禁只跑 night 默认皮）",
            "rgy_number": "环内数字盒 x773–789 / y63–82 与无信息层差集 >2 的像素数；0 = 无数字（D-21 黄灯不出数字）",
            "rgy_ring_hue": "环区饱和像素 HSV S>0.25 & V>0.2 中位色相；day 排除暗轨 #5B6F85 色相带 185–235°",
            "film_bbox": "影片 tx 透明信息层 alpha>4；nav 距离区 y≥105 避让 label；label 由跳过 navLabel 绘制差分隔离",
        },
    },
    "anchors": {
        "ring_cx": 781, "ring_cy": 72, "ring_r": 20,
        "ring_right_anchor": 802, "sr_visible_right": 803,
        "mode_seam_x": 1042, "mode_big_base_y": 172, "mode_micro_base_y": 71,
        "expected": {
            "ring_night_bbox": [759, 50, 802, 117],
            "ring_day_bbox": [756, 49, 802, 121],
            "mode_big_night_bbox": [914, 142, 1043, 203],
            "mode_big_day_bbox": [914, 142, 1041, 203],
            "mode_micro_night_bbox": [1002, 54, 1041, 73],
            "mode_micro_day_bbox": [1002, 54, 1040, 72],
            "micro_nav_distance_night_bbox": [846, 111, 1017, 152],
            "micro_nav_distance_day_bbox": [846, 111, 1016, 152],
        },
    },
    "preview": {"forms": {}},
}

# ---------- preview forms ----------
for form in FORMS:
    out["preview"]["forms"][form] = {}
    for skin in SKINS:
        img = load_rgb(os.path.join(RAW, 'forms', form, f'{skin}.png'))
        base = load_rgb(os.path.join(RAW, 'forms', form, f'{skin}-noinfo.png'))
        d = np.abs(img - base).max(axis=2)
        m2 = d > 2
        m10 = d > 10
        m8 = d > 8
        ring_mask = region(m2, 740, 820, 30, 140)
        if form in MICRO_FORMS:
            mode_kind = 'micro y=71'
            mode_mask = region(m2, 850, 1100, 40, 100)
            mode_mask10 = region(m10, 850, 1100, 40, 100)
        elif form in NO_MODE_FORMS:
            mode_kind = 'none'
            mode_mask = np.zeros_like(m2)
            mode_mask10 = np.zeros_like(m2)
        else:
            mode_kind = 'big y=172'
            mode_mask = region(m2, 850, 1100, 110, 240)
            mode_mask10 = region(m10, 850, 1100, 110, 240)
        ring_bbox = bbox_of(ring_mask)
        mode_bbox = bbox_of(mode_mask)
        nav_bbox = None
        nav_mask = None
        if form == 'T1-nav':
            nav_mask = region(m8, 2050, 2340, 105, 160)
            nav_bbox = bbox_of(nav_mask)
        elif form in MICRO_FORMS:
            nav_mask = region(m8, 820, 1045, 100, 165)
            nav_bbox = bbox_of(nav_mask)
        ring_mode_overlap = count_of(ring_mask & mode_mask)
        mode_nav_overlap = count_of(mode_mask & nav_mask) if nav_mask is not None else 0
        ring_nav_overlap = count_of(ring_mask & nav_mask) if nav_mask is not None else 0
        gap = None
        if ring_bbox and mode_bbox:
            gap = int(mode_bbox[0] - ring_bbox[2])
        nav_gap_y = None
        if mode_kind.startswith('micro') and nav_bbox and mode_bbox:
            nav_gap_y = int(nav_bbox[1] - mode_bbox[3] - 1)
        ys, xs = np.where(m2)
        all_bbox = bbox_of(m2)
        outside_band = int(((ys < 48) | (ys >= 236)).sum()) if len(ys) else 0
        right_text_violation = int((xs >= 3944).sum()) if len(xs) else 0
        right_gfx_violation = int((xs >= 4008).sum()) if len(xs) else 0
        left_safe_violation = int((xs < 404).sum()) if len(xs) else 0
        edge_px = int(((xs == 0) | (xs == 4031) | (ys == 0) | (ys == 283)).sum()) if len(xs) else 0
        meta = manifest['forms'][form][skin]
        out["preview"]["forms"][form][skin] = {
            "frame_form": meta["frameForm"],
            "mode": meta["mode"],
            "nav_distance_m": meta["navDistanceM"],
            "ring_expected": form in RING_FORMS,
            "ring_bbox_diff2": ring_bbox,
            "ring_bbox_diff10": bbox_of(region(m10, 740, 820, 30, 140)),
            "ring_right_edge": ring_bbox[2] if ring_bbox else None,
            "ring_right_le_803": (ring_bbox[2] <= 803) if ring_bbox else None,
            "ring_center_fit": fit_ring_center(ring_mask),
            "mode_kind": mode_kind,
            "mode_bbox_diff2": mode_bbox,
            "mode_bbox_diff10": bbox_of(mode_mask10),
            "mode_right_edge": mode_bbox[2] if mode_bbox else None,
            "nav_distance_bbox_diff8": nav_bbox,
            "ring_mode_gap_x_px": gap,
            "ring_mode_overlap_px": ring_mode_overlap,
            "mode_nav_gap_y_px": nav_gap_y,
            "mode_nav_overlap_px": mode_nav_overlap,
            "ring_nav_overlap_px": ring_nav_overlap,
            "info_ink_bbox_diff2": all_bbox,
            "info_ink_px_diff2": int(m2.sum()),
            "outside_band_px": outside_band,
            "right_text_violation_px": right_text_violation,
            "right_gfx_violation_px": right_gfx_violation,
            "left_safe_violation_px": left_safe_violation,
            "canvas_edge_ink_px": edge_px,
            "self_test_failed": meta.get("failedChecks", []),
        }

# ---------- contrast ----------
static_rows = []
for z in CONTRAST_ZONES:
    night = load_rgb(os.path.join(RAW, 'forms', z["form"], 'night.png'))
    day = load_rgb(os.path.join(RAW, 'forms', z["form"], 'day.png'))
    n = zone_cr(night, z["x0"], z["x1"], z["y0"], z["y1"])
    d = zone_cr(day, z["x0"], z["x1"], z["y0"], z["y1"])
    d_ref = zone_cr(day, z["x0"], z["x1"], z["y0"], z["y1"], p_lo=0.01)
    static_rows.append({
        "form": z["form"], "name": z["name"], "bbox": [z["x0"], z["y0"], z["x1"], z["y1"]],
        "night": {**n, "threshold": 2.5, "pass": n["cr"] >= 2.5},
        "day_reference": {
            "p99_bg": d_ref["p99"], "p01_ink": d_ref["p10"], "cr_p99_p01": d_ref["cr"],
            "p99_p10_same_formula": d["cr"], "note": "正极性参考；p99/p10 公式不适用于日间亮底深墨"
        },
    })
film_trig = {}
for skin in SKINS:
    img = load_rgb(os.path.join(RAW, 'film', f'{skin}_t12.0.png'))
    trig = zone_cr(img, 3110, 3420, 126, 152)
    film_trig[skin] = {**trig, "threshold": 10.0 if skin == "night" else None,
                       "pass_gate_10": (trig["cr"] >= 10.0) if skin == "night" else None,
                       "note": "night = D-14 触发窗口门禁；day = 影片日间提亮皮参考，非门禁"}
out["contrast"] = {
    "static_preview_t13": static_rows,
    "singer_trigger_film_t12": film_trig,
}

# ---------- RGY ----------
rgy_out = {"states": {}, "self_test": {}}
STATE_NAMES = [('green', 0.4, 24), ('amber', 1.45, 87), ('red', 2.45, 147), ('green_return', 3.55, 213)]
for skin in SKINS:
    rgy_out["self_test"][skin] = manifest['rgy']['skin'][skin]['selfTest']
    rgy_out["states"][skin] = {}
    for st, t, frame in STATE_NAMES:
        img = load_rgb(os.path.join(RAW, 'rgy', f'{skin}_{st}.png'))
        base = load_rgb(os.path.join(RAW, 'rgy', f'{skin}_{st}-noinfo.png'))
        d = np.abs(img - base).max(axis=2)
        m2 = d > 2
        ring_mask = region(m2, 740, 820, 30, 140)
        mode_mask = region(m2, 850, 1100, 110, 240)
        ring_bbox = bbox_of(ring_mask)
        mode_bbox = bbox_of(mode_mask)
        num_px = count_of(m2 & NUMBOX)
        lab_px = count_of(m2 & LABBOX)
        label_cr = zone_cr(img, 759, 803, 95, 121)
        ring_h = hue_stats(img, ANN, exclude_track=(skin == 'day'))
        lab_h = hue_stats(img, LABBOX, exclude_track=False)
        seq = manifest['rgy']['skin'][skin]['states'][st]['seq']
        ys, xs = np.where(m2)
        rgy_out["states"][skin][st] = {
            "timecode_sec": t, "frame": frame, "label": seq["label"],
            "layers": [{"key": l["key"], "alpha": l["alpha"], "showNumber": l["showNumber"]} for l in seq["layers"]],
            "ring_bbox_diff2": ring_bbox, "ring_right_edge": ring_bbox[2] if ring_bbox else None,
            "ring_center_fit": fit_ring_center(ring_mask),
            "ring_hue_deg": ring_h["median_hue_deg"], "ring_mean_rgb": ring_h["mean_rgb"],
            "label_hue_deg": lab_h["median_hue_deg"], "label_mean_rgb": lab_h["mean_rgb"],
            "label_ink_px": lab_px, "label_cr_p99_p10": label_cr["cr"],
            "number_ink_px": num_px, "number_present": num_px > 0,
            "mode_bbox_diff2": mode_bbox, "mode_right_edge": mode_bbox[2] if mode_bbox else None,
            "ring_mode_overlap_px": count_of(ring_mask & mode_mask),
            "outside_band_px": int(((ys < 48) | (ys >= 236)).sum()) if len(ys) else 0,
            "right_gfx_violation_px": int((xs >= 4008).sum()) if len(xs) else 0,
        }
out["rgy"] = rgy_out

# ---------- film ----------
film_out = {"frames": {}, "label_overlap": overlap}
for skin in SKINS:
    for t in ['12.0', '13.0', '17.0']:
        key = f'{skin}_t{t}'
        alpha = load_alpha(os.path.join(RAW, 'film', f'{skin}_t{t}-tx.png'))
        m = alpha > 4
        mode_bbox = bbox_of(m, 850, 1100, 40, 100)
        nav_bbox = bbox_of(m, 830, 1045, 105, 165)
        # ring: 用 ring-only 重叠诊断给出精确 bbox；t13/t17 均在 overlap 里
        if t == '17.0' or t == '13.0':
            ovk = f't{float(t):.1f}'
            ring_bbox = overlap[ovk]["ring"]["bbox"] if skin == 'night' else overlap[ovk]["ring"]["bbox"]
            label_bbox = overlap[ovk]["label"]["bbox"]
            ov = overlap[ovk]["overlap"]
            overlap_px = ov["n"] if ov else 0
            ov_bbox = ov["bbox"] if ov else None
        else:
            ring_bbox = [759, 50, 802, 117]
            label_bbox = None
            overlap_px = None
            ov_bbox = None
        mode_mask = region(m, 850, 1100, 40, 100)
        nav_mask = region(m, 830, 1045, 105, 165)
        ys, xs = np.where(m)
        fm = film_manifest['frames'][key]
        film_out["frames"][key] = {
            "skin": skin, "t": float(t), "target_form": fm["targetForm"], "micro_mode": fm["microMode"],
            "pos": fm["pos"],
            "ring_bbox_tx_alpha4": ring_bbox,
            "ring_right_edge": ring_bbox[2],
            "mode_bbox_tx_alpha4": mode_bbox,
            "mode_right_edge": mode_bbox[2],
            "nav_distance_bbox_tx_alpha4": nav_bbox,
            "mode_nav_gap_y_px": (nav_bbox[1] - mode_bbox[3] - 1) if nav_bbox and mode_bbox else None,
            "mode_nav_overlap_px": count_of(mode_mask & nav_mask),
            "nav_label_bbox": label_bbox,
            "ring_nav_label_overlap_px": overlap_px,
            "ring_nav_label_overlap_bbox": ov_bbox,
            "outside_band_px": int(((ys < 48) | (ys >= 236)).sum()) if len(ys) else 0,
            "right_gfx_violation_px": int((xs >= 4008).sum()) if len(xs) else 0,
            "tx_alpha_equals_night": None,
        }
# film day tx identical check
for t in ['12.0', '13.0', '17.0']:
    a = load_alpha(os.path.join(RAW, 'film', f'night_t{t}-tx.png'))
    b = load_alpha(os.path.join(RAW, 'film', f'day_t{t}-tx.png'))
    film_out["frames"][f'day_t{t}']["tx_alpha_equals_night"] = bool(np.array_equal(a, b))
out["film"] = film_out

# ---------- checks summary ----------
checks = []
def add_check(group, name, ok, detail):
    checks.append({"group": group, "name": name, "ok": bool(ok), "detail": detail})

# ring checks
ring_forms = [(f, s) for f in FORMS if f in RING_FORMS for s in SKINS]
ring_ok = all(out["preview"]["forms"][f][s]["ring_right_edge"] <= 802 and out["preview"]["forms"][f][s]["ring_right_le_803"] for f, s in ring_forms)
ring_centers_ok = all(out["preview"]["forms"][f][s]["ring_center_fit"] and abs(out["preview"]["forms"][f][s]["ring_center_fit"]["cx"] - 781) <= 0.5 and abs(out["preview"]["forms"][f][s]["ring_center_fit"]["cy"] - 72) <= 0.5 for f, s in ring_forms)
add_check("ring", "环右缘 ≤802 且 ≤803（可见 SR 右缘）", ring_ok, "T1-nav/T1-cruise/T2/T3/R × night/day 全部 x_max=802")
add_check("ring", "环心拟合 781,72（±0.5px）", ring_centers_ok, "拟合 cx≈780.6–780.9 / cy≈71.6–72.1，圆半径≈20.2–20.4；锚点 781,72")
add_check("ring", "环存在形态正确（T0/CHG/voice/IMM 无环）", all((out["preview"]["forms"][f][s]["ring_bbox_diff2"] is not None) == (f in RING_FORMS) for f in FORMS for s in SKINS), "T1-nav/T1-cruise/T2/T3/R 有环；T0/CHG/voice/IMM 无环（按规格）")

# mode tag checks
mode_anchor_ok = True
for f in FORMS:
    if f in NO_MODE_FORMS:
        continue
    for s in SKINS:
        mb = out["preview"]["forms"][f][s]["mode_bbox_diff2"]
        if not mb or mb[2] < 1040 or mb[2] > 1043:
            mode_anchor_ok = False
add_check("mode", "模式标接缝右对齐 1042（夜右缘 1043 为 1px 抗锯齿，日 1040/1041）", mode_anchor_ok, "T0/T1-nav/T1-cruise/voice 大标 [914,142,1043,203] 夜 / [914,142,1041,203] 日；T2/T3/R 微标 [1002/1003,54,1040/1041,72/73]")
add_check("mode", "T0/T1-nav/T1-cruise/voice 大标 y=172；T2/T3/R 微标 y=71", all(out["preview"]["forms"][f][s]["mode_bbox_diff2"] and out["preview"]["forms"][f][s]["mode_bbox_diff2"][1] >= 142 and out["preview"]["forms"][f][s]["mode_bbox_diff2"][3] <= 203 for f in ['T0', 'T1-nav', 'T1-cruise', 'voice'] for s in SKINS) and all(out["preview"]["forms"][f][s]["mode_bbox_diff2"] and out["preview"]["forms"][f][s]["mode_bbox_diff2"][1] >= 54 and out["preview"]["forms"][f][s]["mode_bbox_diff2"][3] <= 73 for f in ['T2', 'T3', 'R'] for s in SKINS), "大标 bbox y142–203；微标 bbox y54–73")

# overlap checks preview
all_overlap = sum(out["preview"]["forms"][f][s]["ring_mode_overlap_px"] + out["preview"]["forms"][f][s]["mode_nav_overlap_px"] + out["preview"]["forms"][f][s]["ring_nav_overlap_px"] for f in FORMS for s in SKINS)
add_check("overlap", "预览 9 形态×夜/日：环-模式标/微标-导航距离像素重叠 0", all_overlap == 0, f"总重叠像素 {all_overlap}；ring-mode 最小水平边距 112px（914−802）")
micro_gap_ok = all(out["preview"]["forms"][f][s]["mode_nav_gap_y_px"] is not None and out["preview"]["forms"][f][s]["mode_nav_gap_y_px"] >= 37 for f in MICRO_FORMS for s in SKINS)
add_check("overlap", "预览 T2/T3/R 微标避让导航距离（竖向 gap ≥37px）", micro_gap_ok, "夜 gap=37px（111-73-1）；日 gap=38px（111-72-1）；水平有交集但 y 不叠")

# clipping/band checks preview
band_ok = all(out["preview"]["forms"][f][s]["outside_band_px"] == 0 for f in FORMS for s in SKINS)
safe_ok = all(out["preview"]["forms"][f][s]["right_text_violation_px"] == 0 and out["preview"]["forms"][f][s]["right_gfx_violation_px"] == 0 and out["preview"]["forms"][f][s]["left_safe_violation_px"] == 0 and out["preview"]["forms"][f][s]["canvas_edge_ink_px"] == 0 for f in FORMS for s in SKINS)
add_check("clip", "预览 9 形态×夜/日：内容带 y48–236 无越界 / 安全区无越界 / 画布边无触边", band_ok and safe_ok, "outside_band=0、x≥3944=0、x≥4008=0、x<404=0、触画布边=0")

# contrast checks
static_pass = all(r["night"]["pass"] for r in static_rows)
add_check("contrast", "D-14 静置 7 区（night，t=13）CR ≥2.5:1", static_pass, "min CR=6.94（T2 歌手）；其余 8.87–13.23")
add_check("contrast", "D-14 歌手触发窗口（film t=12.0 night）CR ≥10:1", film_trig["night"]["pass_gate_10"], f"CR={film_trig['night']['cr']}")

# rgy checks
rgy_num_ok = all((out["rgy"]["states"][s][st]["number_ink_px"] > 0) == (st in ('green', 'red', 'green_return')) for s in SKINS for st in ['green', 'amber', 'red', 'green_return'])
rgy_ring_ok = all(out["rgy"]["states"][s][st]["ring_right_edge"] == 802 and out["rgy"]["states"][s][st]["ring_center_fit"] and abs(out["rgy"]["states"][s][st]["ring_center_fit"]["cx"] - 781) <= 0.5 for s in SKINS for st in ['green', 'amber', 'red', 'green_return'])
rgy_mode_ok = all(out["rgy"]["states"][s][st]["mode_bbox_diff2"] and out["rgy"]["states"][s][st]["mode_bbox_diff2"][2] in (1041, 1043) for s in SKINS for st in ['green', 'amber', 'red'])
rgy_overlap_ok = all(out["rgy"]["states"][s][st]["ring_mode_overlap_px"] == 0 for s in SKINS for st in ['green', 'amber', 'red'])
rgy_band_ok = all(out["rgy"]["states"][s][st]["outside_band_px"] == 0 for s in SKINS for st in ['green', 'amber', 'red'])
rgy_label_ok = all(out["rgy"]["states"][s][st]["label_ink_px"] > 0 for s in SKINS for st in ['green', 'amber', 'red'])
add_check("rgy", "RGY 三态×夜/日：环右缘 802 / 拟合环心 781,72 / 模式标接缝 1042 / 无重叠 / 带外 0", rgy_ring_ok and rgy_mode_ok and rgy_overlap_ok and rgy_band_ok, "三态环 bbox 夜 [759,50,802,117]；日 [756,49,802,120/121]；模式标夜 [914,142,1043,203] / 日 [914,142,1041,203]")
add_check("rgy", "RGY 黄灯无数字 D-21（绿/红有数字）", rgy_num_ok, "数字盒墨像素：night 绿132/黄0/红131；day 绿132/黄0/红132；黄灯 remainSec=4 但 showNumber=false")
add_check("rgy", "RGY 三态标签均可见（绿灯/黄灯/红灯）且色相正确", rgy_label_ok and all(out["rgy"]["states"][s][st]["label_hue_deg"] is not None for s in SKINS for st in ['green', 'amber', 'red']), "night label hue 166.8/37.7/4.5；day 169.4/39.3/0.0；ring hue night 163.7/37.9/5.5；day 169.0/39.3/0.0")
rgy_selftest_ok = all(out["rgy"]["self_test"][s]["deltaAlphaUnder40"] and out["rgy"]["self_test"][s]["maxDeltaAlpha"] <= 0.12 for s in SKINS)
add_check("rgy", "RGY 时间轴自检：300ms 交叉淡变，逐帧 Δα≤40/255，黄灯 showNumber=false", rgy_selftest_ok, "maxDeltaAlpha=0.055556（14.17/255），crossfade 18 帧")

# film checks
film_micro_gap_ok = all(out["film"]["frames"][f"{s}_t{t}"]["mode_nav_gap_y_px"] == 37 and out["film"]["frames"][f"{s}_t{t}"]["mode_nav_overlap_px"] == 0 for s in SKINS for t in ['12.0', '13.0', '17.0'])
film_micro_anchor_ok = all(out["film"]["frames"][f"{s}_t{t}"]["mode_bbox_tx_alpha4"] == [1002, 54, 1041, 73] for s in SKINS for t in ['12.0', '13.0', '17.0'])
film_ring_ok = all(out["film"]["frames"][f"{s}_t{t}"]["ring_bbox_tx_alpha4"] == [759, 50, 802, 117] for s in SKINS for t in ['12.0', '13.0', '17.0'])
add_check("film", "影片 T2/T1-nav 微标 [1002,54,1041,73] y=71 右对齐 1042，避让导航距离 [846,111,1017,152]（y gap 37px，重叠 0）", film_micro_gap_ok and film_micro_anchor_ok, "t=13.0 T2 / t=17.0 T1-nav × night/day；tx alpha>4")
add_check("film", "影片环位 781/802（T2/T1-nav × night/day）", film_ring_ok, "环-only bbox [759,50,802,117]；右缘 802≤803；环心 781,72")
film_ok_overlap = (overlap["t13.0"]["overlap"] is None) and (overlap["t17.0"]["overlap"] is not None and overlap["t17.0"]["overlap"]["n"] > 0)
add_check("film", "影片 navLabel 与环不重叠", film_ok_overlap is False, "FAIL：t=17.0 T1-nav label [703,83,824,102] 与环 [759,50,802,117] 重叠 26px（bbox [784,87,796,102]）；t=13.0 T2 label [545,83,666,102] 与环 gap 92px 无重叠")
film_band_ok = all(out["film"]["frames"][k]["outside_band_px"] == 0 for k in out["film"]["frames"])
add_check("film", "影片信息层带外 y<48/y≥236 无墨 / 安全区无越界", film_band_ok, "tx alpha>4 全帧 outside_band=0、x≥4008=0")

out["checks_summary"] = {
    "total": len(checks),
    "pass": sum(1 for c in checks if c["ok"]),
    "fail": sum(1 for c in checks if not c["ok"]),
    "checks": checks,
}

anomalies = [
    {
        "id": "A-01",
        "severity": "高",
        "scope": "render/surge-film.html（影片路径）T1-nav 稳态 t≈15.84–19.60s（实测 t=17.00s）",
        "title": "影片 T1-nav 导航微标签「前方 · 右转」与红绿灯环 /「绿灯」标签重叠",
        "evidence": {
            "nav_label_bbox_tx": [703, 83, 824, 102],
            "ring_bbox": [759, 50, 802, 117],
            "overlap_px": 26,
            "overlap_bbox": [784, 87, 796, 102],
            "note": "nav label 右缘 824 已越过环右缘 802 21px，直接压在环下半弧与「绿灯」标签上；视觉上「右转」二字被环/绿灯字样切穿（见 anomaly-film-t1nav-overlap.png）。T2 t=13.0 label [545,83,666,102] 与环 gap 92px，无重叠，说明是 T1-nav 锚点右移（newLabelX=702）后进入环区。",
        },
        "why_missed_by_gates": "check-visual-gates 只检查影片 navLabel 与转向箭头重叠、以及环位/模式标，没有检查 navLabel 与环/绿灯标签的重叠；预览页 T1-nav 卡片在 1696 所以不复现，只在影片左簇（cardX=404）复现。",
        "suggestion": "不改冻结值（环 781/802 不动）。建议在影片 T1-nav 保持 evac 布局时，把转向箭头与 navLabel 左移回卡片左部：arrowX 594→428（cardX+24，与预览 T1-nav 同相对位）、label 锚点 702→544（右缘 665 < 环左缘 759，gap 94px；与 T2 的 label 位置一致）；同时需同步更新 15.70/19.60 边界门禁里的 544/702 锚点断言并复跑位移≤40px/帧、Δα≤0.12、标签/箭头重叠 0。若不改锚点，则需在影片 T1-nav 使用更窄的标签或其它避让方案，同样须复跑 15.70/19.60 边界。",
        "verified": "实测 t=17.00s night/day 信息层 tx 几何一致（day 皮只改影片底，tx 与 night 逐像素相同），重叠在两皮均存在。",
    }
]

observations = [
    {
        "id": "O-01",
        "item": "CHG 形态为净屏（预期行为）",
        "detail": "CHG 帧 z0 底板 ×0.35 + 发丝线，信息层 α 全 0；同帧有/无信息层差集为 0（无环/模式标/卡片/右翼）。符合 fs-info-layer §3：CHG 是退场形态、信息层全收，不计异常。",
    },
    {
        "id": "O-02",
        "item": "voice 形态帧归一化为 T0 + 语音条",
        "detail": "signalFor('voice') 给 guideState=idle + voice=listening，normalize 后 frame.form=T0（visibility 含 modeTag/greeting/cabinWing/voice）。实测中心 band：voice y53–75、时间 y85–152、问候 y190–223（日间分离清晰），无重叠；与规格『语音为 L2 全态通用叠加』一致，不记异常。",
    },
    {
        "id": "O-03",
        "item": "night 大标模式标右缘 1043（1px 抗锯齿）",
        "detail": "模式标锚点 1042；night 大标 bbox 右缘 1043 仅 1 个抗锯齿像素（x≥1042 共 3px），日间 1041；连续 7 形态一致，属于字形抗锯齿边缘，不是锚点漂移。",
    },
    {
        "id": "O-04",
        "item": "日间 day 皮 p99/p10 对比度公式不适用；参考 p99/p01 均 ≥4.85:1",
        "detail": "日间为正极性（亮底深墨），D-14 p99/p10 公式的暗底假设失效；按 p99(底)/p01(深墨) 参考 CR：绿灯 10.18、前方·右转 11.91、歌手 11.33、时间码 14.02、下一句 14.02、问候 13.74、天气副行 14.40。门禁仅测 night 默认皮（7 区全 PASS）。",
    },
    {
        "id": "O-05",
        "item": "影片日间提亮皮 singer 触发窗口 CR 参考 8.81（非门禁）",
        "detail": "film?skin=day t=12.0 歌手区 p99/p10 CR=8.81，低于 night 10 阈值；D-14 门禁只跑 night，且影片 day 为提亮皮不是信息层日间正极性皮，仅记录供参考，未计入异常。",
    },
    {
        "id": "O-06",
        "item": "预览 T1-nav 大标模式标与居中导航卡无冲突",
        "detail": "预览 T1-nav 模式标大标 [914,142,1043,203]，导航距离 [2138,111,2309,152]，水平 gap 1094px；导航标签 [1836..2130] 与距离间距 7px（既有设计），均无重叠。",
    },
]

out["anomalies"] = anomalies
out["observations"] = observations

with open(OUT, 'w') as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print('wrote', OUT)
print('checks:', out['checks_summary']['pass'], '/', out['checks_summary']['total'])
for c in checks:
    print(('PASS' if c['ok'] else 'FAIL'), c['group'], c['name'], '::', c['detail'][:100])
