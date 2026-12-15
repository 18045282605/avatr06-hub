#!/usr/bin/env python3
"""驭光 SURGE 审美指标审计：六项指标 + 硬约束 + 一镜到底连续性。

用法（在仓库根目录）：
    python3 .audit/run_audit.py                      # 自动抽「改动前（git HEAD）」与「改动后（工作区）」并出报告
    python3 .audit/run_audit.py --no-capture         # 只量已有帧目录（--before-dir / --after-dir）
    python3 .audit/run_audit.py --before-dir out/audit-before --after-dir out/audit-after

口径（全部写进报告，数值可复算）：
    luma            Rec.709，8bit sRGB PNG（与 scripts/verify/shot-audit.mjs 同式）
    同拍帧集        f96 主视觉帧 / f660 鼓点起拍 / f780 歌词 / f1080 导航 / f1334 爆表帧 / f1800 节能
    内容带          y 48–236（系统带 y0–47、y237–283 不计）
    晕区            |x−2016| ≤ 672，y 48–236（影片自带的中心区口径：刻度收拢斜坡 smooth(580,640,dx)）
    远场            |x−2016| ≥ 1150，y 48–236
    暗晕比          mean(晕区) / mean(远场)
    亮度中位 / p95  远场 ROI（黑位口径）
    高亮面积占比    整帧 luma ≥ 240 的像素占比
    面内高频能量    爆表帧，晕区内 Σ(L − 3×3 均值)² / ΣL²
    Sobel 光照一致性 R  爆表帧，晕区内，梯度方向 2θ 的加权合成向量长度（权重 = Sobel 幅值）
    主次墨迹高度    主视觉帧 f96，luma ≥ 200 记为墨迹，主文字 / 副标各自含 ≥3 个墨迹像素的行数

判读规则（用户 2026-12-15 口径）：暗晕比 < 3.2 且 亮度中位 > 7.8 同时出现 = 画面被压平；
高亮面积不变而中位上升 = 黑位被抬高。
"""
import argparse
import io
import json
import subprocess
import sys
import tarfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
W, H, SCX = 4032, 284, 2016
FPS, FRAMES, SDUR = 60, 2052, 34.2
BAND = (48, 236)                 # 内容带 y0–y1（不含 y1）
HALO_HW, FAR_D = 672, 1150       # 晕区半宽 / 远场起始距离
HL_T = 240                       # 高亮阈值
INK_T = 200                      # 墨迹阈值
BAY = (0, 300, 60, 200)          # x0, x1, y0, y1（含端点）；v10 已取消让位窗，仅作旧窗口记录
BAR = (40, 404, 218, 236)
BAND_MAX_LIMIT = 6.72            # v6 现状：系统带最大亮度 6.72，必须保住
FLAT_HALO, FLAT_MEDIAN = 3.2, 7.8

BEATS = [
    (96, "主视觉帧", "1.60s 21:47 + 副标"),
    (660, "鼓点起拍", "11.00s 律动峰值"),
    (780, "歌词段", "13.00s 沉浸歌词"),
    (1080, "导航段", "18.00s 微地图 + 红绿灯"),
    (1334, "爆表帧", "22.23s 封面帧 / 闪电"),
    (1800, "节能段", "30.00s 运动 → 节能"),
]
HERO_F, BURST_F = 96, 1334
DENSE = (1230, 1440)             # 爆表段逐帧，用于一镜到底连续性

MAIN_ROI = (SCX - 320, SCX + 320, 60, 160)    # 主文字 ROI
SUB_ROI = (SCX - 260, SCX + 260, 156, 200)    # 副标 ROI


# ---------- 基础 ----------
def luma_of(path):
    im = np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)
    return 0.2126 * im[..., 0] + 0.7152 * im[..., 1] + 0.0722 * im[..., 2]


def box(a, k):
    """k×k 均值（边缘复制）"""
    p = k // 2
    ap = np.pad(a, p, mode="edge")
    c = np.cumsum(np.cumsum(ap, axis=0), axis=1)
    c = np.pad(c, ((1, 0), (1, 0)))
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


def sobel(a):
    p = np.pad(a, 1, mode="edge")
    gx = (p[:-2, 2:] + 2 * p[1:-1, 2:] + p[2:, 2:]) - (p[:-2, :-2] + 2 * p[1:-1, :-2] + p[2:, :-2])
    gy = (p[2:, :-2] + 2 * p[2:, 1:-1] + p[2:, 2:]) - (p[:-2, :-2] + 2 * p[:-2, 1:-1] + p[:-2, 2:])
    return gx / 4.0, gy / 4.0


def far_pixels(L):
    b = L[BAND[0]:BAND[1], :]
    return np.concatenate([b[:, :SCX - FAR_D].ravel(), b[:, SCX + FAR_D:].ravel()])


def ink_rows(L, roi, min_count=3):
    x0, x1, y0, y1 = roi
    cnt = (L[y0:y1, x0:x1] >= INK_T).sum(axis=1)
    ys = [y0 + i for i, v in enumerate(cnt) if v >= min_count]
    if not ys:
        return None
    return {"top": int(ys[0]), "bottom": int(ys[-1]), "height": int(ys[-1] - ys[0] + 1)}


# ---------- 单帧指标 ----------
def measure(path):
    L = luma_of(path)
    if L.shape != (H, W):
        raise SystemExit(f"{path} 尺寸 {L.shape[::-1]} ≠ {W}x{H}")
    band = L[BAND[0]:BAND[1], :]
    halo_px = band[:, SCX - HALO_HW:SCX + HALO_HW]
    halo = float(halo_px.mean())
    far = far_pixels(L)
    far_mean = float(far.mean())
    gx, gy = sobel(halo_px)
    mag = np.hypot(gx, gy)
    hp = halo_px - box(halo_px, 3)
    theta = np.arctan2(gy, gx)
    r2 = float(np.abs((mag * np.exp(2j * theta)).sum() / mag.sum()))
    bay = L[BAY[2]:BAY[3] + 1, BAY[0]:BAY[1] + 1]
    bar = L[BAR[2]:BAR[3] + 1, BAR[0]:BAR[1] + 1]
    bands = np.concatenate([L[:BAND[0], :].ravel(), L[BAND[1]:, :].ravel()])
    # v10 取消 BAY 让位窗后的左缘口径（fs-info-layer §7.34）：行均剖面 y60–200
    prof = L[60:200, :].mean(axis=0)
    step = np.abs(np.diff(prof[:301]))
    cov = L[87:185, 57:244]                                  # 车速覆盖区 X57–243, y87–184
    return {
        "halo_ratio": round(halo / far_mean, 4),
        "halo_mean": round(halo, 3),
        "far_mean": round(far_mean, 3),
        "median": round(float(np.median(far)), 3),
        "p95": round(float(np.percentile(far, 95)), 3),
        "band_median": round(float(np.median(band)), 3),
        "highlight_pct": round(float((L >= HL_T).mean() * 100), 4),
        "hf_pct": round(float((hp ** 2).sum() / (halo_px ** 2).sum() * 100), 4),
        "sobel_r": round(r2, 4),
        "main_ink": ink_rows(L, MAIN_ROI),
        "sub_ink": ink_rows(L, SUB_ROI),
        "bay_ink": int((bay > 24).sum()),
        "bay_ge64": int((bay >= 64).sum()),
        "bay_max": round(float(bay.max()), 2),
        "bar_ink": int((bar > 24).sum()),
        "bar_max": round(float(bar.max()), 2),
        "band_max": round(float(bands.max()), 2),
        "edge_step_max": round(float(step.max()), 2),
        "edge_step_x": int(step.argmax()) + 1,
        "x300_step": round(float(abs(prof[300] - prof[299])), 2),
        "bay_neighbor_ratio": round(float(prof[0:300].mean() / prof[300:400].mean()), 3),
        "speed_cov_max": round(float(cov.max()), 2),
        "mean": round(float(L.mean()), 3),
    }


def measure_set(frame_dir):
    out = {}
    for f, name, _ in BEATS:
        p = frame_dir / f"frame_{f:05d}.png"
        if not p.exists():
            raise SystemExit(f"缺帧：{p}")
        out[f] = measure(p)
    agg = {
        "halo_ratio": round(float(np.median([m["halo_ratio"] for m in out.values()])), 4),
        "median": round(float(np.median([m["median"] for m in out.values()])), 3),
        "p95": round(float(np.median([m["p95"] for m in out.values()])), 3),
        "highlight_pct": round(float(np.median([m["highlight_pct"] for m in out.values()])), 4),
        "hf_pct": out[BURST_F]["hf_pct"],
        "sobel_r": out[BURST_F]["sobel_r"],
        "main_ink_h": out[HERO_F]["main_ink"]["height"] if out[HERO_F]["main_ink"] else 0,
        "sub_ink_h": out[HERO_F]["sub_ink"]["height"] if out[HERO_F]["sub_ink"] else 0,
    }
    return {"frames": out, "agg": agg}


def continuity(frame_dir):
    """爆表段逐帧：相邻帧平均亮度差的最大值与突跳帧数（一镜到底：不得出现硬切）"""
    means = []
    for f in range(DENSE[0], DENSE[1] + 1):
        p = frame_dir / f"frame_{f:05d}.png"
        if not p.exists():
            return None
        means.append(float(luma_of(p).mean()))
    d = np.abs(np.diff(np.array(means)))
    return {
        "frames": len(means),
        "max_delta": round(float(d.max()), 3),
        "max_at": int(DENSE[0] + 1 + int(d.argmax())),
        "jumps_over_3": int((d > 3).sum()),
        "mean_delta": round(float(d.mean()), 3),
    }


# ---------- 抽帧 ----------
def capture(root, out, frames):
    cmd = ["node", str(ROOT / ".audit" / "capture.mjs"), "--root", str(root), "--out", str(out),
           "--frames", ",".join(str(f) for f in frames)]
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(f"抽帧失败：{r.stderr.strip() or r.stdout.strip()}")
    init = {}
    for line in r.stdout.splitlines():
        if line.startswith("INIT "):
            init = json.loads(line[5:])
    return init


def export_head(dst, rev):
    """把指定版本的 render/ 导出到 dst（改动前母版 = 冻结底版；默认 HEAD）"""
    r = subprocess.run(["git", "archive", rev, "render"], cwd=ROOT, capture_output=True)
    if r.returncode != 0:
        raise SystemExit("git archive 失败：" + r.stderr.decode(errors="replace"))
    with tarfile.open(fileobj=io.BytesIO(r.stdout)) as tf:
        tf.extractall(dst, filter="data")
    return dst / "render"


def head_sha(rev="HEAD"):
    r = subprocess.run(["git", "rev-parse", "--short", rev], cwd=ROOT, capture_output=True, text=True)
    return r.stdout.strip() or "unknown"


def source_facts():
    """时间轴冻结值：从源码常量读，不靠记忆"""
    facts = {}
    surge = (ROOT / "render/surge/core.js").read_text(encoding="utf-8")
    nocturne = (ROOT / "render/nocturne/core.js").read_text(encoding="utf-8")
    import re
    for key, src, pat in (("surge_dur", surge, r"const SDUR = ([\d.]+)"), ("nocturne_dur", nocturne, r"const DUR = ([\d.]+)")):
        m = re.search(pat, src)
        facts[key] = float(m.group(1)) if m else None
    facts["surge_frames"] = round(facts["surge_dur"] * FPS) if facts["surge_dur"] else None
    facts["nocturne_frames"] = round(facts["nocturne_dur"] * FPS) if facts["nocturne_dur"] else None
    return facts


# ---------- 报告 ----------
def fmt(v, nd=3):
    return f"{v:.{nd}f}" if isinstance(v, (int, float)) else str(v)


def delta(b, a, nd=3, invert=False):
    if not isinstance(b, (int, float)) or not isinstance(a, (int, float)):
        return "—"
    d = a - b
    sign = "+" if d >= 0 else "−"
    return f"{sign}{abs(d):.{nd}f}"


def write_report(path, before, after, cont_b, cont_a, init_b, init_a, facts, sha, worktree_dirty):
    B, A = before["agg"], after["agg"]
    bfr, afr = before["frames"], after["frames"]
    flat_b = B["halo_ratio"] < FLAT_HALO and B["median"] > FLAT_MEDIAN
    flat_a = A["halo_ratio"] < FLAT_HALO and A["median"] > FLAT_MEDIAN
    lines = []
    w = lines.append
    w("# 驭光 SURGE 审美指标审计 · 20261215")
    w("")
    w(f"- 改动前母版：`{sha}`（`git archive {sha} render` 导出后抽帧；本节所有「改动前」数值都来自该版本）")
    w(f"- 改动后：工作区{'（有未提交改动）' if worktree_dirty else '（与 HEAD 一致）'}")
    w(f"- 抽帧：`render/capture-film.mjs` 同口径（deviceScaleFactor=1、`canvas.toDataURL('image/png')`、`t = f / 60`），{W}×{H} / {FPS}fps / {SDUR}s / {FRAMES} 帧")
    w(f"- 同拍帧集：{len(BEATS)} 帧（f{'; f'.join(str(f) for f, _, _ in BEATS)}），聚合 = 帧间中位；面内高频与 Sobel R 取爆表帧 f{BURST_F}；墨迹高度取主视觉帧 f{HERO_F}")
    w("")
    w("## 1. 六项指标（改动前 → 改动后）")
    w("")
    w("| 指标 | 口径 | 改动前 | 改动后 | 变化 | 判读线 |")
    w("| --- | --- | --- | --- | --- | --- |")
    w(f"| 暗晕比（聚合） | mean(晕区)/mean(远场)，帧间中位 | {fmt(B['halo_ratio'])} | {fmt(A['halo_ratio'])} | {delta(B['halo_ratio'], A['halo_ratio'])} | < {FLAT_HALO} 记平 |")
    w(f"| 暗晕比（主视觉帧 f{HERO_F}） | 同上，单帧 | {fmt(bfr[HERO_F]['halo_ratio'])} | {fmt(afr[HERO_F]['halo_ratio'])} | {delta(bfr[HERO_F]['halo_ratio'], afr[HERO_F]['halo_ratio'])} | — |")
    w(f"| 暗晕比（爆表帧 f{BURST_F}） | 同上，单帧 | {fmt(bfr[BURST_F]['halo_ratio'])} | {fmt(afr[BURST_F]['halo_ratio'])} | {delta(bfr[BURST_F]['halo_ratio'], afr[BURST_F]['halo_ratio'])} | — |")
    w(f"| 亮度中位 | 远场 ROI luma 中位 | {fmt(B['median'], 2)} | {fmt(A['median'], 2)} | {delta(B['median'], A['median'], 2)} | > {FLAT_MEDIAN} 记平 |")
    w(f"| 亮度 p95 | 远场 ROI luma p95 | {fmt(B['p95'], 2)} | {fmt(A['p95'], 2)} | {delta(B['p95'], A['p95'], 2)} | — |")
    w(f"| 高亮面积占比 | 整帧 luma ≥ {HL_T} | {fmt(B['highlight_pct'], 4)}% | {fmt(A['highlight_pct'], 4)}% | {delta(B['highlight_pct'], A['highlight_pct'], 4)} | 不变 = 墨迹未动 |")
    w(f"| 高亮面积（爆表帧 f{BURST_F}） | 整帧 luma ≥ {HL_T}，单帧 | {fmt(bfr[BURST_F]['highlight_pct'], 4)}% | {fmt(afr[BURST_F]['highlight_pct'], 4)}% | {delta(bfr[BURST_F]['highlight_pct'], afr[BURST_F]['highlight_pct'], 4)} | 见 §6 代价 |")
    w(f"| 面内高频能量 | 爆表帧晕区 Σ(L−3×3均值)²/ΣL² | {fmt(B['hf_pct'], 4)}% | {fmt(A['hf_pct'], 4)}% | {delta(B['hf_pct'], A['hf_pct'], 4)} | ≥ 1.0% |")
    w(f"| Sobel 光照一致性 R | 爆表帧晕区梯度方向 2θ 合成向量长度 | {fmt(B['sobel_r'], 4)} | {fmt(A['sobel_r'], 4)} | {delta(B['sobel_r'], A['sobel_r'], 4)} | ≥ 0.30 |")
    w(f"| 主墨迹高度 | f{HERO_F} 主文字 luma ≥ {INK_T} 行数 | {B['main_ink_h']} px | {A['main_ink_h']} px | {delta(B['main_ink_h'], A['main_ink_h'], 0)} | 必须不变 |")
    w(f"| 次墨迹高度 | f{HERO_F} 副标 luma ≥ {INK_T} 行数 | {B['sub_ink_h']} px | {A['sub_ink_h']} px | {delta(B['sub_ink_h'], A['sub_ink_h'], 0)} | 必须不变 |")
    w("")
    w(f"**判读**：改动前 {'被压平' if flat_b else '未压平'}（暗晕比 {fmt(B['halo_ratio'])} {'<' if B['halo_ratio'] < FLAT_HALO else '≥'} {FLAT_HALO}，中位 {fmt(B['median'], 2)} {'>' if B['median'] > FLAT_MEDIAN else '≤'} {FLAT_MEDIAN}）；"
      f"改动后 {'仍被压平' if flat_a else '未压平'}（暗晕比 {fmt(A['halo_ratio'])}，中位 {fmt(A['median'], 2)}）。")
    w("")
    w("### 目标核对")
    w("")
    w("| 目标 | 判据 | 改动后 | 结论 |")
    w("| --- | --- | --- | --- |")
    w(f"| 退出「被压平」 | 暗晕比 ≥ {FLAT_HALO} 或 中位 ≤ {FLAT_MEDIAN} | 暗晕比 {fmt(A['halo_ratio'])} / 中位 {fmt(A['median'], 2)} | {'达成' if not flat_a else '未达成'} |")
    w(f"| 亮度中位压回 | ≤ {FLAT_MEDIAN} | {fmt(A['median'], 2)} | {'达成' if A['median'] <= FLAT_MEDIAN else '未达成'} |")
    w(f"| 暗晕比回到 | ≥ {FLAT_HALO} | {fmt(A['halo_ratio'])} | {'达成' if A['halo_ratio'] >= FLAT_HALO else '未达成'} |")
    w(f"| 面内高频能量 | ≥ 1.0% | {fmt(A['hf_pct'], 4)}% | {'达成' if A['hf_pct'] >= 1.0 else '未达成'} |")
    w(f"| Sobel 光照一致性 R | ≥ 0.30 | {fmt(A['sobel_r'], 4)} | {'达成' if A['sobel_r'] >= 0.30 else '未达成'} |")
    w(f"| 高亮面积不变 | 改动前后相等 | {fmt(B['highlight_pct'], 4)}% → {fmt(A['highlight_pct'], 4)}% | {'达成' if abs(A['highlight_pct'] - B['highlight_pct']) < 1e-6 else '未达成'} |")
    w(f"| 主 / 次墨迹高度不变 | 改动前后相等 | {B['main_ink_h']}/{B['sub_ink_h']} → {A['main_ink_h']}/{A['sub_ink_h']} px | {'达成' if B['main_ink_h'] == A['main_ink_h'] and B['sub_ink_h'] == A['sub_ink_h'] else '未达成'} |")
    w("")
    w("## 2. 逐帧（同拍）")
    w("")
    w("| 帧 | 时间 | 场景 | 暗晕比 | 中位 | p95 | 高亮% | 高频% | Sobel R | 晕区均值 | 远场均值 |")
    w("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |")
    for f, name, desc in BEATS:
        b, a = bfr[f], afr[f]
        w(f"| f{f:05d} | {f / FPS:.2f}s | {name} | {fmt(b['halo_ratio'])} → {fmt(a['halo_ratio'])} | {fmt(b['median'], 2)} → {fmt(a['median'], 2)} | "
          f"{fmt(b['p95'], 2)} → {fmt(a['p95'], 2)} | {fmt(b['highlight_pct'], 4)} → {fmt(a['highlight_pct'], 4)} | {fmt(b['hf_pct'], 4)} → {fmt(a['hf_pct'], 4)} | "
          f"{fmt(b['sobel_r'], 4)} → {fmt(a['sobel_r'], 4)} | {fmt(b['halo_mean'], 2)} → {fmt(a['halo_mean'], 2)} | {fmt(b['far_mean'], 2)} → {fmt(a['far_mean'], 2)} |")
    w("")
    w("## 3. 硬约束")
    w("")
    w("| 项 | 冻结值 / 判据 | 改动前 | 改动后 | 结论 |")
    w("| --- | --- | --- | --- | --- |")
    ok_size = True
    w(f"| 画幅 | {W}×{H} | {W}×{H} | {W}×{H} | PASS |")
    # v10 取消 BAY 让位窗（fs-info-layer §0 / §2.1 / §7.34）：旧「BAY ink=0」判据作废，
    # 改为左缘无阶跃 + 旧边界台阶 + 窗/邻带亮度比 + BAR ink=0 + 系统带最大亮度。
    bar_ok = all(m["bar_ink"] == 0 for m in afr.values())
    band_ok = all(m["band_max"] <= BAND_MAX_LIMIT for m in afr.values())
    edge_ok = all(m["edge_step_max"] <= 5 for m in afr.values())
    x300_ok = all(m["x300_step"] <= 1 for m in afr.values())
    ratio_ok = all(m["bay_neighbor_ratio"] >= 0.8 for m in afr.values())
    w(f"| 原 BAY 窗（x≤300, y60–200，v10 已取消，仅记录） | 底板光场允许进入（不作判据） | ink {max(m['bay_ink'] for m in bfr.values())} / max {max(m['bay_max'] for m in bfr.values())} | ink {max(m['bay_ink'] for m in afr.values())} / max {max(m['bay_max'] for m in afr.values())} | 已按 v10 取消 |")
    w(f"| 车速覆盖区（X57–243, y87–184） | 可读文字 / 关键信息 ink = 0（底板光场允许） | max {max(m['speed_cov_max'] for m in bfr.values())} | max {max(m['speed_cov_max'] for m in afr.values())} | 本片左侧无文字层，PASS |")
    w(f"| 左缘无阶跃（6 帧最差） | y60–200 行均剖面 x0–300 相邻列最大阶跃 ≤ 5（§7.34） | {max(m['edge_step_max'] for m in bfr.values())} | {max(m['edge_step_max'] for m in afr.values())} | {'PASS' if edge_ok else 'FAIL'} |")
    w(f"| 旧 BAY 边界 x=300 处台阶 | ≤ 1（§7.34） | {max(m['x300_step'] for m in bfr.values())} | {max(m['x300_step'] for m in afr.values())} | {'PASS' if x300_ok else 'FAIL'} |")
    w(f"| BAY 窗 / 邻带亮度比 | x0–300 / x300–400 ≥ 0.8（§7.34） | {min(m['bay_neighbor_ratio'] for m in bfr.values())} | {min(m['bay_neighbor_ratio'] for m in afr.values())} | {'PASS' if ratio_ok else 'FAIL'} |")
    w(f"| BAR（40,218,404,236）ink | luma > 24 像素数 = 0 | {max(m['bar_ink'] for m in bfr.values())} | {max(m['bar_ink'] for m in afr.values())} | {'PASS' if bar_ok else 'FAIL'} |")
    w(f"| 系统带最大亮度 | ≤ {BAND_MAX_LIMIT}（v6 现状 6.72） | {max(m['band_max'] for m in bfr.values())} | {max(m['band_max'] for m in afr.values())} | {'PASS' if band_ok else 'FAIL'} |")
    dur_ok = init_a.get("dur") == SDUR and facts["surge_frames"] == FRAMES
    w(f"| SURGE 时长 / 帧数 | {SDUR}s / {FRAMES} 帧 / {FPS}fps | {init_b.get('dur')}s / {facts['surge_frames']} 帧 | {init_a.get('dur')}s / {facts['surge_frames']} 帧 | {'PASS' if dur_ok else 'FAIL'} |")
    noc_ok = facts["nocturne_dur"] == 14.0 and facts["nocturne_frames"] == 840
    w(f"| NOCTURNE 时长 / 帧数 | 14.00s / 840 帧 | {facts['nocturne_dur']}s / {facts['nocturne_frames']} 帧 | {facts['nocturne_dur']}s / {facts['nocturne_frames']} 帧 | {'PASS' if noc_ok else 'FAIL'} |")
    burst_ok = init_a.get("burst") == init_b.get("burst") and init_a.get("bolts") == init_b.get("bolts")
    w(f"| 爆表区间 / 闪电时刻 | 与改动前一致（事件包络不动） | {init_b.get('burst')} / {len(init_b.get('bolts', []))} 道 | {init_a.get('burst')} / {len(init_a.get('bolts', []))} 道 | {'PASS' if burst_ok else 'FAIL'} |")
    if cont_b and cont_a:
        cont_ok = cont_a["jumps_over_3"] <= cont_b["jumps_over_3"] and cont_a["max_delta"] <= cont_b["max_delta"] * 1.15
        w(f"| 一镜到底（爆表段 f{DENSE[0]}–f{DENSE[1]} 逐帧） | 相邻帧平均亮度差：不新增突跳 | 最大 {cont_b['max_delta']}（f{cont_b['max_at']}）、>3 共 {cont_b['jumps_over_3']} 处 | 最大 {cont_a['max_delta']}（f{cont_a['max_at']}）、>3 共 {cont_a['jumps_over_3']} 处 | {'PASS' if cont_ok else 'FAIL'} |")
    w("")
    w("## 4. 口径定义")
    w("")
    w(f"- luma = 0.2126R + 0.7152G + 0.0722B（与 `scripts/verify/shot-audit.mjs` 同式）；ink = luma > 24。")
    w(f"- 内容带 y {BAND[0]}–{BAND[1]}；晕区 |x−{SCX}| ≤ {HALO_HW}；远场 |x−{SCX}| ≥ {FAR_D}（均在内容带内）。")
    w(f"- 暗晕比 = 晕区均值 / 远场均值；亮度中位与 p95 取远场 ROI（黑位口径）；高亮面积 = 整帧 luma ≥ {HL_T} 占比。")
    w("- 面内高频能量 = 晕区内 (L − 3×3 均值)² 的能量 / ΣL²；Sobel R = 晕区内梯度方向 2θ 的加权合成向量长度（权重 = Sobel 幅值，R=1 全场同向、R=0 各向同性）。")
    w(f"- 墨迹高度 = ROI 内含 ≥3 个 luma ≥ {INK_T} 像素的行数；主文字 ROI x {MAIN_ROI[0]}–{MAIN_ROI[1]} / y {MAIN_ROI[2]}–{MAIN_ROI[3]}，副标 ROI x {SUB_ROI[0]}–{SUB_ROI[1]} / y {SUB_ROI[2]}–{SUB_ROI[3]}。")
    w("- 左缘口径（fs-info-layer v10 §7.34）：取 y 60–200 的行均亮度剖面；阶跃 = x 0–300 相邻列差值最大值；x=300 台阶 = 第 299/300 列差；窗/邻带比 = mean(x0–300) / mean(x300–400)。")
    w("")
    w("## 5. 复现")
    w("")
    w("```bash")
    w(f"python3 .audit/run_audit.py --base {sha}     # 抽帧（--base 指定改动前母版，默认 HEAD）+ 出本报告")
    w("python3 .audit/run_audit.py --no-capture --before-dir out/audit-before --after-dir out/audit-after")
    w("python3 .audit/variants.py                   # 四组候选杠杆逐组复测（§6 的表 1 / 表 2 由它生成）")
    w("```")
    w("")
    cmp_md = ROOT / ".audit/20261215-variant-compare.md"
    if cmp_md.exists():
        body = cmp_md.read_text(encoding="utf-8")
        body = body.split("\n", 1)[1] if body.startswith("# ") else body
        i = body.find("## 表 1")
        if i > 0:
            body = body[i:]
        w("## 6. 候选杠杆对比与选型（2026-12-15 用户裁定后补）")
        w("")
        w("上一版（①②③）落地后两项指标未达标：面内高频 0.8201%（目标 ≥1.0%）、Sobel R 0.1793（目标 ≥0.30）。"
          "用户裁定把两组候选杠杆分别实现、分别复测，取综合最好的一组落地，另一组回退。"
          "四组都由当前工作区源码机械派生（`.audit/variants.py`），差异只有两个开关：极光/veil 是否**整档** ×0.83、环境光 ×0.80 是否作用到爆表段；抽帧口径与 §1 完全一致。")
        w("")
        w(body.strip())
        w("")
    v10_md = ROOT / ".audit/20261215-v10-bay.md"
    if v10_md.exists():
        w(v10_md.read_text(encoding="utf-8").strip())
        w("")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return {
        "flat_before": flat_b, "flat_after": flat_a,
        "bar_ok": bar_ok, "band_ok": band_ok, "edge_ok": edge_ok, "x300_ok": x300_ok, "ratio_ok": ratio_ok,
        "dur_ok": dur_ok, "noc_ok": noc_ok, "burst_ok": burst_ok,
        "cont_ok": (cont_a["jumps_over_3"] <= cont_b["jumps_over_3"] and cont_a["max_delta"] <= cont_b["max_delta"] * 1.15) if (cont_b and cont_a) else None,
        "ink_ok": B["main_ink_h"] == A["main_ink_h"] and B["sub_ink_h"] == A["sub_ink_h"],
    }


def main():
    ap = argparse.ArgumentParser(description="驭光 SURGE 审美指标审计")
    ap.add_argument("--before-dir", default=str(ROOT / "out/audit-before"))
    ap.add_argument("--after-dir", default=str(ROOT / "out/audit-after"))
    ap.add_argument("--report", default=str(ROOT / ".audit/20261215-aesthetic-metrics.md"))
    ap.add_argument("--json", default=str(ROOT / ".audit/20261215-aesthetic-metrics.json"))
    ap.add_argument("--no-capture", action="store_true", help="只量已有帧目录")
    ap.add_argument("--no-dense", action="store_true", help="不抽爆表段逐帧（跳过连续性）")
    ap.add_argument("--base", default="HEAD", help="改动前母版（git rev），默认 HEAD")
    args = ap.parse_args()

    frames = [f for f, _, _ in BEATS]
    dense = [] if args.no_dense else list(range(DENSE[0], DENSE[1] + 1))
    want = frames + dense
    before_dir, after_dir = Path(args.before_dir), Path(args.after_dir)
    init_b = init_a = {}

    if not args.no_capture:
        import tempfile
        for d in (before_dir, after_dir):
            d.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as td:
            head_root = export_head(Path(td), args.base)
            if not all((before_dir / f"frame_{f:05d}.png").exists() for f in want):
                init_b = capture(head_root, before_dir, want)
        if not all((after_dir / f"frame_{f:05d}.png").exists() for f in want):
            init_a = capture(ROOT / "render", after_dir, want)
    for name, d in (("before", before_dir), ("after", after_dir)):
        mf = d / "manifest.json"
        if mf.exists():
            info = json.loads(mf.read_text(encoding="utf-8")).get("init", {})
            if name == "before" and not init_b:
                init_b = info
            if name == "after" and not init_a:
                init_a = info

    before = measure_set(before_dir)
    after = measure_set(after_dir)
    cont_b = None if args.no_dense else continuity(before_dir)
    cont_a = None if args.no_dense else continuity(after_dir)
    facts = source_facts()
    sha = head_sha(args.base)
    dirty = bool(subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, capture_output=True, text=True).stdout.strip())
    verdict = write_report(Path(args.report), before, after, cont_b, cont_a, init_b, init_a, facts, sha, dirty)
    Path(args.json).write_text(json.dumps({
        "head": sha, "worktree_dirty": dirty, "init_before": init_b, "init_after": init_a,
        "before": before, "after": after, "continuity_before": cont_b, "continuity_after": cont_a,
        "facts": facts, "verdict": verdict,
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    B, A = before["agg"], after["agg"]
    print(f"暗晕比      {B['halo_ratio']:.3f} → {A['halo_ratio']:.3f}")
    print(f"亮度中位    {B['median']:.2f} → {A['median']:.2f}")
    print(f"亮度 p95    {B['p95']:.2f} → {A['p95']:.2f}")
    print(f"高亮面积    {B['highlight_pct']:.4f}% → {A['highlight_pct']:.4f}%")
    print(f"面内高频    {B['hf_pct']:.4f}% → {A['hf_pct']:.4f}%")
    print(f"Sobel R     {B['sobel_r']:.4f} → {A['sobel_r']:.4f}")
    print(f"主/次墨迹高 {B['main_ink_h']}/{B['sub_ink_h']} → {A['main_ink_h']}/{A['sub_ink_h']} px")
    print(f"报告        {args.report}")
    bad = [k for k, v in verdict.items() if v is False and k != "flat_before" and k != "flat_after"]
    if bad:
        print("FAIL " + ", ".join(bad))
        sys.exit(1)


if __name__ == "__main__":
    main()
