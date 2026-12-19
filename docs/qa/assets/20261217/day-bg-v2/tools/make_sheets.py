#!/usr/bin/env python3
"""Build per-variant crop comparison sheets (mode tag / lane / hairline)."""
import json
from PIL import Image, ImageDraw, ImageFont

import os
BASE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(BASE, "..")
FONT_CJK = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
FONT_CJK_B = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"

metrics = {m["variant"]: m for m in json.load(open(os.path.join(ASSETS, "metrics.json")))}


def font(size, bold=False):
    return ImageFont.truetype(FONT_CJK_B if bold else FONT_CJK, size)


def make(tag, title):
    m = metrics[tag]
    im = Image.open(os.path.join(ASSETS, "day-bg-v2-A-atmo-diffuse-4032x284.png" if tag == "A" else "day-bg-v2-B-light-dust-4032x284.png")).convert("RGB")
    W = 1280
    margin = 40
    content_w = W - margin * 2
    bg_col = (245, 246, 248)
    ink = (20, 24, 32)
    sub = (70, 80, 95)

    # crops (box, zoom)
    crops = [
        ("① 模式标  x404–604, y112–218  ·  3× 最近邻",
         (388, 112, 622, 218), 3,
         f"主文字「舒适」CR {m['contrast']['main_mode_zh']['CR_median']:.2f}:1（≥12.99） · 次级「COMFORT」CR {m['contrast']['secondary_mode_en']['CR_median']:.2f}:1（≥8.90）"),
        ("② 车道  x1230–1670, y86–230  ·  2× 最近邻",
         (1230, 86, 1670, 230), 2,
         f"推荐车道边线对底 CR {m['lane_graphic']['CR']:.2f}:1 · 非推荐箭头 #4A6078 · 无发光 / 无绿"),
        ("③ 发丝线  x1950–2350, y150–190  ·  3× 最近邻",
         (1950, 150, 2350, 190), 3,
         f"y=172 暗度差 min {m['hairline']['diff_min']:.2f} / 中位 {m['hairline']['diff_median']:.2f}（≥202） · 线宽 1px · 无发光"),
    ]

    # compute height
    H = 104
    blocks = []
    for label, box, z, note in crops:
        cw = (box[2] - box[0]) * z
        ch = (box[3] - box[1]) * z
        blocks.append((label, box, z, note, cw, ch))
        H += 34 + ch + 34 + 26
    H += 30

    sheet = Image.new("RGB", (W, H), bg_col)
    d = ImageDraw.Draw(sheet)
    # header
    d.text((margin, 22), title, font=font(30, True), fill=ink)
    d.text((margin, 64), f"满幅 4032×284 · 正极性亮底深墨 · 背景亮度中位 {m['content_band']['luma_median']:.1f} · 带外越界 {m['out_of_band']['pixels_rgb_gt0']} · 亮度预算中位比 {m['luminance_budget']['ratio_mid_over_right']:.3f}×（≤1.6）",
           font=font(17), fill=sub)

    y = 104
    for label, box, z, note, cw, ch in blocks:
        d.text((margin, y), label, font=font(19, True), fill=ink)
        y += 34
        crop = im.crop(box).resize((cw, ch), Image.NEAREST)
        x = margin + (content_w - cw) // 2
        # border
        d.rectangle([x - 2, y - 2, x + cw + 1, y + ch + 1], outline=(180, 188, 200), width=2)
        sheet.paste(crop, (x, y))
        y += ch + 8
        d.text((margin, y), note, font=font(16), fill=sub)
        y += 34 + 12
    out = os.path.join(ASSETS, f"day-bg-v2-{tag}-crops.png")
    sheet.save(out)
    print(out, sheet.size)


if __name__ == "__main__":
    make("A", "A 版「大气弥散」 · 裁切对比（模式标 / 车道 / 发丝线）")
    make("B", "B 版「光尘弥漫」 · 裁切对比（模式标 / 车道 / 发丝线）")
