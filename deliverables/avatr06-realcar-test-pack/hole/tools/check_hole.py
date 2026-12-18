#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
HoleTest 截图自检脚本（本地运行，需要 Pillow：pip install pillow）。

用法：
  python3 hole/tools/check_hole.py \
      --baseline base-display1.png \
      --solid solid-display1.png \
      --hole hole-display1.png \
      --rect 292,0,1201,284 \
      --out hole-check.json

检查内容：
  1) 三张 PNG 尺寸必须一致（预期 4032x284）；
  2) solid 图应整体变暗（原厂 UI 被盖住）：全图平均亮度、非暗像素占比；
  3) hole 图：矩形内应与 baseline 接近（透明窗露出原厂画面），矩形外应接近 solid（被暗层盖住）；
  4) 从 hole 图自动找出“非暗区域”的 bbox，与 --rect 对比（验证叠层矩形落点）。
输出 JSON 并打印结论。阈值偏保守，只做客观数值，不替代人工看图。
"""
import argparse
import json
import sys

try:
    from PIL import Image
except Exception as e:
    print("ERROR: 需要 Pillow（pip install pillow）: %s" % e, file=sys.stderr)
    sys.exit(2)


def mean_lum(px, w, h, box=None):
    """返回 (平均亮度, 非暗像素占比[亮度>40], 像素数)。"""
    if box is None:
        x0, y0, x1, y1 = 0, 0, w, h
    else:
        x0, y0, x1, y1 = box
    x0 = max(0, min(w, x0)); x1 = max(0, min(w, x1))
    y0 = max(0, min(h, y0)); y1 = max(0, min(h, y1))
    total = 0.0
    bright = 0
    n = 0
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b = px[x, y][:3]
            lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
            total += lum
            if lum > 40:
                bright += 1
            n += 1
    if n == 0:
        return 0.0, 0.0, 0
    return total / n, bright / n, n


def diff_region(pa, pb, w, h, box):
    x0, y0, x1, y1 = box
    x0 = max(0, min(w, x0)); x1 = max(0, min(w, x1))
    y0 = max(0, min(h, y0)); y1 = max(0, min(h, y1))
    total = 0.0
    n = 0
    for y in range(y0, y1):
        for x in range(x0, x1):
            ra, ga, ba = pa[x, y][:3]
            rb, gb, bb = pb[x, y][:3]
            total += (abs(ra - rb) + abs(ga - gb) + abs(ba - bb)) / 3.0
            n += 1
    return (total / n) if n else 0.0


def non_dark_bbox(px, w, h, lum_thr=40):
    minx, miny, maxx, maxy = w, h, -1, -1
    count = 0
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y][:3]
            lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
            if lum > lum_thr:
                count += 1
                if x < minx: minx = x
                if y < miny: miny = y
                if x > maxx: maxx = x
                if y > maxy: maxy = y
    if count == 0:
        return None, 0
    return [minx, miny, maxx + 1, maxy + 1], count


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--baseline", required=True)
    ap.add_argument("--solid", required=True)
    ap.add_argument("--hole", required=True)
    ap.add_argument("--rect", required=True, help="l,t,r,b（display 1 物理像素）")
    ap.add_argument("--out", default="hole-check.json")
    ap.add_argument("--lum-thr", type=int, default=40)
    args = ap.parse_args()

    try:
        l, t, r, b = [int(v) for v in args.rect.replace(" ", "").split(",")]
    except Exception:
        print("ERROR: --rect 需要 l,t,r,b", file=sys.stderr)
        sys.exit(2)

    imgs = {}
    for name in ("baseline", "solid", "hole"):
        im = Image.open(getattr(args, name)).convert("RGB")
        imgs[name] = im
    sizes = {k: v.size for k, v in imgs.items()}
    if len(set(sizes.values())) != 1:
        print("ERROR: 三张图尺寸不一致: %s" % sizes, file=sys.stderr)
        sys.exit(3)

    w, h = imgs["baseline"].size
    pb = imgs["baseline"].load()
    ps = imgs["solid"].load()
    ph = imgs["hole"].load()

    rect = [max(0, l), max(0, t), min(w, r), min(h, b)]
    outside_boxes = []
    if rect[1] > 0: outside_boxes.append((0, 0, w, rect[1]))
    if rect[3] < h: outside_boxes.append((0, rect[3], w, h))
    if rect[0] > 0: outside_boxes.append((0, rect[1], rect[0], rect[3]))
    if rect[2] < w: outside_boxes.append((rect[2], rect[1], w, rect[3]))

    base_lum, base_bright, _ = mean_lum(pb, w, h)
    solid_lum, solid_bright, _ = mean_lum(ps, w, h)
    hole_lum, hole_bright, _ = mean_lum(ph, w, h)

    # 矩形内：baseline vs hole；矩形外：solid vs hole
    inside_diff = diff_region(pb, ph, w, h, rect)
    base_in_lum, base_in_bright, _ = mean_lum(pb, w, h, rect)
    hole_in_lum, hole_in_bright, _ = mean_lum(ph, w, h, rect)

    outside_hole_bright = 0.0
    outside_solid_bright = 0.0
    outside_n = 0
    for ob in outside_boxes:
        _, hb, hn = mean_lum(ph, w, h, ob)
        _, sb, _ = mean_lum(ps, w, h, ob)
        outside_hole_bright += hb * hn
        outside_solid_bright += sb * hn
        outside_n += hn
    if outside_n:
        outside_hole_bright /= outside_n
        outside_solid_bright /= outside_n
    outside_diff = 0.0
    if outside_boxes:
        # solid 与 hole 在矩形外应接近（都被暗层覆盖）；按像素数加权
        total = 0.0
        n = 0
        for ob in outside_boxes:
            x0, y0, x1, y1 = ob
            area = max(0, x1 - x0) * max(0, y1 - y0)
            total += diff_region(ps, ph, w, h, ob) * area
            n += area
        outside_diff = total / n if n else 0.0

    nd_bbox, nd_count = non_dark_bbox(ph, w, h, args.lum_thr)
    bbox_match = None
    if nd_bbox is not None:
        bbox_match = all(abs(nd_bbox[i] - rect[i]) <= 2 for i in range(4))

    checks = {
        "size_4032x284": (w == 4032 and h == 284),
        "solid_covered": (solid_lum < 25.0 and solid_bright < 0.01),
        "hole_inside_matches_baseline": (inside_diff < 12.0),
        "hole_outside_dark": (outside_hole_bright < 0.02),
        "hole_outside_matches_solid": (outside_diff < 12.0),
        "hole_bbox_matches_rect_2px": bool(bbox_match) if bbox_match is not None else False,
    }
    result = {
        "size": [w, h],
        "rect": rect,
        "baseline": {"mean_lum": round(base_lum, 2), "bright_ratio": round(base_bright, 4)},
        "solid": {"mean_lum": round(solid_lum, 2), "bright_ratio": round(solid_bright, 4)},
        "hole": {"mean_lum": round(hole_lum, 2), "bright_ratio": round(hole_bright, 4)},
        "inside": {
            "baseline_mean_lum": round(base_in_lum, 2),
            "hole_mean_lum": round(hole_in_lum, 2),
            "mean_abs_diff": round(inside_diff, 2),
        },
        "outside": {
            "hole_bright_ratio": round(outside_hole_bright, 4),
            "solid_bright_ratio": round(outside_solid_bright, 4),
            "solid_vs_hole_diff": round(outside_diff, 2),
        },
        "hole_non_dark_bbox": nd_bbox,
        "hole_non_dark_pixels": nd_count,
        "checks": checks,
        "all_pass": all(checks.values()),
    }
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if not result["all_pass"]:
        print("\n结论：存在未通过项，请看 checks 与三张截图；不要直接下结论，按 00 提示词继续排查。")
        sys.exit(1)
    print("\n结论：全部通过（尺寸/覆盖/透明窗/矩形 bbox 均在阈值内）。")


if __name__ == "__main__":
    main()
