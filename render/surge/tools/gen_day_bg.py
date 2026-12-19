#!/usr/bin/env python3
"""Generate the finalized daytime background plate (A 版大气弥散, 4032x284, content band y48-236).

Reproduced from lab/day-bg-v2 @ 0d522b5 tools/gen_bg.py (gen_A). Output:
render/surge/day-bg-A.png, loaded by render/surge/info/main.js for ?skin=day.
"""
import pathlib

import numpy as np
from PIL import Image, ImageFilter

W, H = 4032, 284
TOP, BOT = 48, 236
HY = 172
OUT = str(pathlib.Path(__file__).resolve().parent.parent / "day-bg-A.png")

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def smooth_noise(wl_x, wl_y, seed, octaves=1):
    """Smooth value noise via bicubic upsample of a small random grid; range approx [-1,1]."""
    rng = np.random.default_rng(seed)
    out = np.zeros((H, W), np.float32)
    amp_sum = 0.0
    for o in range(octaves):
        wx = max(8.0, wl_x / (2 ** o))
        wy = max(6.0, wl_y / (2 ** o))
        gw = int(np.ceil(W / wx)) + 4
        gh = int(np.ceil(H / wy)) + 4
        g = rng.uniform(-1, 1, (gh, gw)).astype(np.float32)
        im = Image.fromarray(g, mode="F").resize((W, H), Image.BICUBIC)
        out += np.asarray(im, np.float32)
        amp_sum += 1.0
    return out / amp_sum


def blob(cx, cy, sx, sy):
    return np.exp(-(((xx - cx) ** 2) / (2 * sx * sx) + ((yy - cy) ** 2) / (2 * sy * sy)))


def luma(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def vertical_gradient(stops):
    """stops: list of (y, (r,g,b)); returns HxWx3 float32."""
    ys = np.array([s[0] for s in stops], np.float32)
    cols = np.array([s[1] for s in stops], np.float32)
    img = np.zeros((H, W, 3), np.float32)
    for c in range(3):
        row = np.interp(np.arange(H, dtype=np.float32), ys, cols[:, c])
        img[..., c] = row[:, None]
    return img


def base_plate():
    """Positive polarity day plate: cool gray-blue sky, pale warm horizon, cool ground."""
    sky = vertical_gradient([
        (TOP, (221, 224, 228)),
        (110, (225, 227, 230)),
        (HY, (231, 229, 226)),
    ])
    gnd = vertical_gradient([
        (HY, (231, 229, 226)),
        (190, (224, 226, 229)),
        (236, (218, 221, 225)),
        (H, (218, 221, 225)),
    ])
    img = np.where((yy < HY)[..., None], sky, gnd).astype(np.float32)
    return img


def vignette(amp=7.0):
    """Broad soft edge vignette (negative luma), 0 at center, -amp at x edges / y band edges."""
    dx = np.abs(xx - W / 2) / (W / 2)
    dy = np.abs(yy - (TOP + BOT) / 2) / ((BOT - TOP) / 2)
    fx = np.clip((dx - 0.55) / 0.45, 0, 1)
    fy = np.clip((dy - 0.35) / 0.65, 0, 1)
    vx = fx * fx * (3 - 2 * fx)
    vy = fy * fy * (3 - 2 * fy)
    return amp * np.maximum(vx * 0.85, vy * 0.75)


def safe_floor():
    """Smooth luma floor map: >=217 near info elements, >=219 along hairline band, ~199 in open air."""
    m = np.zeros((H, W), np.float32)
    m[112:218, 388:622] = 1.0      # mode tag
    m[108:236, 1036:1262] = 1.0    # traffic light ring + labels
    m[86:230, 1228:1672] = 1.0     # lane
    im = Image.fromarray((m * 255).astype(np.uint8), mode="L").filter(ImageFilter.GaussianBlur(18))
    w = np.asarray(im, np.float32) / 255.0
    floor = 199.0 + 18.0 * np.clip(w, 0, 1)
    # smooth horizon band (hairline y=172 must stay bright across full width)
    t1 = np.clip((yy - 138.0) / 22.0, 0, 1); t1 = t1 * t1 * (3 - 2 * t1)
    t2 = np.clip((206.0 - yy) / 22.0, 0, 1); t2 = t2 * t2 * (3 - 2 * t2)
    wh = t1 * t2
    floor_h = 199.0 + 20.0 * wh
    floor = np.maximum(floor, floor_h)
    # keep mode-tag backdrop extra bright for primary/secondary dark-ink contrast
    m2 = np.zeros((H, W), np.float32)
    m2[112:218, 388:622] = 1.0
    w2 = np.asarray(Image.fromarray((m2 * 255).astype(np.uint8), mode="L").filter(ImageFilter.GaussianBlur(18)), np.float32) / 255.0
    floor = np.maximum(floor, 199.0 + 22.0 * np.clip(w2, 0, 1))
    return floor.astype(np.float32)


def finalize(img, seed, name):
    """Apply content-band mask, smooth region-aware luma floor/ceiling, saturation clamp, dither, save."""
    band = np.zeros((H, W), bool)
    band[TOP:BOT, :] = True
    floor = safe_floor()

    Y = luma(img)
    img = img + np.where(Y < floor, (floor - Y), 0)[..., None]
    Y = luma(img)
    img = img - np.where(Y > 237, (Y - 237), 0)[..., None]
    img = np.clip(img, 0, 240)

    # HSL saturation clamp <= 12% (L > 0.5): S = (max-min)/(510-max-min)
    mx = img.max(axis=2); mn = img.min(axis=2)
    denom = np.maximum(510.0 - mx - mn, 1e-3)
    S = (mx - mn) / denom
    k = np.where(S > 0.094, 0.094 * denom / np.maximum(mx - mn, 1e-3), 1.0)
    mid = (mx + mn) / 2
    img = mid[..., None] + (img - mid[..., None]) * k[..., None]

    # ensure |R-B| <= 19
    rb = img[..., 0] - img[..., 2]
    over = np.abs(rb) > 19
    if over.any():
        tgt = np.sign(rb) * 19
        adj = (rb - tgt) / 2
        img[..., 0] -= adj
        img[..., 2] += adj

    # subtle deterministic dither (<=0.45 luma, same on all channels)
    rng = np.random.default_rng(seed + 999)
    d = (rng.random((H, W, 1)) - 0.5) * 0.9
    img = img + d
    Y = luma(img)
    img = img + np.where(Y < floor, (floor - Y), 0)[..., None]
    mx = img.max(axis=2); mn = img.min(axis=2)
    denom = np.maximum(510.0 - mx - mn, 1e-3)
    S = (mx - mn) / denom
    k = np.where(S > 0.094, 0.094 * denom / np.maximum(mx - mn, 1e-3), 1.0)
    mid = (mx + mn) / 2
    img = mid[..., None] + (img - mid[..., None]) * k[..., None]
    img = np.clip(img, 0, 240)

    img = np.clip(np.round(img), 0, 255).astype(np.uint8)
    # never let green dominate background (no green hue added; green is traffic-light semantic only)
    img[..., 1] = np.minimum(img[..., 1], np.maximum(img[..., 0], img[..., 2]))
    img[~band] = 0
    Image.fromarray(img, "RGB").save(OUT)
    return img


def gen_A():
    img = base_plate()
    # --- large soft fog / haze color blocks (deliberately low contrast) ---
    # cool mist lifts
    img += blob(620, 104, 520, 52)[..., None] * np.array([3.0, 5.0, 7.4], np.float32)
    img += blob(2740, 108, 640, 58)[..., None] * np.array([2.0, 4.0, 6.2], np.float32)
    # warm haze near horizon
    img += blob(1740, 157, 760, 40)[..., None] * np.array([8.6, 4.2, -3.8], np.float32)
    img += blob(3500, 160, 560, 34)[..., None] * np.array([7.8, 3.8, -4.0], np.float32)
    # ground mist pools
    img += blob(1080, 204, 820, 22)[..., None] * np.array([3.2, 4.6, 6.0], np.float32)
    img += blob(2380, 200, 720, 20)[..., None] * np.array([4.8, 3.4, 0.8], np.float32)
    img += blob(3320, 208, 620, 18)[..., None] * np.array([2.4, 3.2, 4.0], np.float32)
    # horizon cool-warm transition layer (vertical profile, horizontally modulated)
    hband = np.exp(-((yy - 166) ** 2) / (2 * 13 * 13)) * (0.72 + 0.28 * smooth_noise(900, 180, 11))
    img += hband[..., None] * np.array([5.2, 2.4, -2.8], np.float32)
    coolband = np.exp(-((yy - 132) ** 2) / (2 * 22 * 22)) * (0.65 + 0.35 * smooth_noise(1100, 200, 12))
    img += coolband[..., None] * np.array([-1.2, 0.4, 2.2], np.float32)
    # broad low-frequency fog mottling (fBm, anisotropic)
    f1 = smooth_noise(900, 120, 21, octaves=3)
    f2 = smooth_noise(320, 60, 22, octaves=2)
    img += (f1 * 12.0 + f2 * 4.2)[..., None] * np.array([0.82, 0.95, 1.0], np.float32)
    # vignette
    v = vignette(26.0)
    img -= v[..., None]
    return finalize(img, 101, "bgA")


if __name__ == "__main__":
    a = gen_A()
    band = a[TOP:BOT]
    Y = luma(band.astype(np.float32))
    mx = band.max(axis=2).astype(np.float32)
    mn = band.min(axis=2).astype(np.float32)
    S = (mx - mn) / np.maximum(510 - mx - mn, 1e-3)
    print("A", "luma min/med/max", round(float(Y.min()), 1), round(float(np.median(Y)), 1), round(float(Y.max()), 1),
          "maxch", int(mx.max()), "Smax%", round(float(S.max() * 100), 2),
          "R-B maxabs", int(np.abs(band[..., 0].astype(int) - band[..., 2].astype(int)).max()))
    print("saved", OUT)
