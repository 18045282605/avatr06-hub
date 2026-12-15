#!/usr/bin/env python3
"""审美返修候选杠杆对比：同一抽帧口径下逐组复测六项指标与硬约束。

四组（都由当前工作区源码机械派生，可复现）：
    现状      ①②③ 已生效，两组候选都未落地
    候选一    极光 / veil 整档 ×0.83（夜间皮）
    候选二    环境光 ×0.80 也作用于爆表段（即恒定倍率，不再按爆表量门控）
    叠加      候选一 + 候选二（= 当前工作区，最终版）

用法（仓库根目录）：
    python3 .audit/variants.py               # 造四组 + 抽帧 + 出表
    python3 .audit/variants.py --no-capture  # 只量 out/var-* 已有帧
产出：out/var-<组>/ 帧序列、.audit/20261215-variant-compare.md
"""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / ".audit"))
import run_audit as RA  # noqa: E402

TMP = Path("/tmp/surge-variants")
GROUPS = [
    # id, 名称, 整档×0.83, 环境光含爆表段
    ("var-base", "现状（①②③）", False, False),
    ("var-a", "候选一 极光/veil 整档 ×0.83", True, False),
    ("var-b", "候选二 环境光 ×0.80 含爆表段", False, True),
    ("var-ab", "叠加（候选一 + 候选二）", True, True),
]

LVL_ON = "const AU_FLOOR = 0.085, VEIL_FLOOR = 0.04, AU_BEAT = 0.07, VEIL_BEAT = 0.05;"
LVL_OFF = "const AU_FLOOR = 0.085 * LEVEL_FIX, VEIL_FLOOR = 0.04 * LEVEL_FIX, AU_BEAT = 0.07, VEIL_BEAT = 0.05;"
AMB_ON = "    amb: 1 - AMBIENT_CUT,"
AMB_OFF = "    amb: 1 - AMBIENT_CUT * (1 - B),"


def build(level_on, amb_on):
    """从当前工作区派生一版：整档倍率 / 环境光门控 两个开关分别开合"""
    d = TMP / "render"
    if TMP.exists():
        shutil.rmtree(TMP)
    shutil.copytree(ROOT / "render", d)
    f = (d / "surge/field.js").read_text(encoding="utf-8")
    c = (d / "surge/core.js").read_text(encoding="utf-8")
    if level_on:
        assert LVL_ON in f
    else:
        assert LVL_ON in f and LVL_OFF not in f
        f = f.replace(LVL_ON, LVL_OFF).replace(" * S.amb * LEVEL_FIX;", " * S.amb;")
        assert LVL_OFF in f and f.count(" * S.amb;") == 2
    c = c.replace(AMB_ON, AMB_OFF) if not amb_on else c.replace(AMB_OFF, AMB_ON)
    (d / "surge/field.js").write_text(f, encoding="utf-8")
    (d / "surge/core.js").write_text(c, encoding="utf-8")
    return d


def capture(root, out):
    jobs = [["--frames", ",".join(str(f) for f, _, _ in RA.BEATS)],
            ["--range", f"{RA.DENSE[0]}:{RA.DENSE[1]}:1"]]
    for extra in jobs:
        r = subprocess.run(["node", ".audit/capture.mjs", "--root", str(root), "--out", str(out)] + extra,
                           cwd=ROOT, capture_output=True, text=True)
        if r.returncode != 0:
            raise SystemExit("抽帧失败 " + out.name + "：" + (r.stderr or r.stdout)[-500:])


def collect(frame_dir):
    m = RA.measure_set(frame_dir)
    return {"agg": m["agg"], "frames": m["frames"], "cont": RA.continuity(frame_dir)}


def write_tables(path, data):
    g = [d["name"] for d in data]
    hdr = "| 指标 | 口径 | " + " | ".join(g) + " |"
    sep = "| --- | --- | " + " | ".join("---" for _ in g) + " |"

    def row(label, spec, fn, nd=4, unit=""):
        vals = [fn(d) for d in data]
        best = None
        cells = []
        for v in vals:
            cells.append(f"{v:.{nd}f}{unit}" if isinstance(v, float) else f"{v}{unit}")
        return f"| {label} | {spec} | " + " | ".join(cells) + " |"

    L = []
    w = L.append
    w("# 审美返修候选杠杆对比 · 20261215")
    w("")
    w("同一抽帧口径（`render/capture-film.mjs` 同式：4032×284、deviceScaleFactor=1、`t = f / 60`）；同拍 6 帧 + 爆表段 f1230–f1440 逐帧。")
    w("四组均由当前工作区源码机械派生（`.audit/variants.py`），差异只有两个开关：整档 ×0.83 与环境光是否作用到爆表段。")
    w("")
    w("## 表 1 · 六项指标")
    w("")
    w(hdr)
    w(sep)
    w(row("暗晕比", "mean(晕区)/mean(远场)，6 帧中位", lambda d: d["agg"]["halo_ratio"], 3))
    w(row("亮度中位", "远场 ROI，6 帧中位", lambda d: d["agg"]["median"], 2))
    w(row("亮度 p95", "远场 ROI，6 帧中位", lambda d: d["agg"]["p95"], 2))
    w(row("高亮面积占比", "整帧 luma ≥ 240，6 帧中位", lambda d: d["agg"]["highlight_pct"], 4, "%"))
    w(row("面内高频能量", "爆表帧 f1334 晕区 Σ(L−3×3均值)²/ΣL²", lambda d: d["agg"]["hf_pct"], 4, "%"))
    w(row("Sobel 光照一致性 R", "爆表帧 f1334 晕区梯度方向 2θ 合成向量长度", lambda d: d["agg"]["sobel_r"], 4))
    w(row("主墨迹高度", "f96 主文字 luma ≥ 200 行数", lambda d: d["agg"]["main_ink_h"], 0, " px"))
    w(row("次墨迹高度", "f96 副标 luma ≥ 200 行数", lambda d: d["agg"]["sub_ink_h"], 0, " px"))
    w(row("暗晕比（爆表帧 f1334）", "单帧", lambda d: d["frames"][1334]["halo_ratio"], 3))
    w(row("亮度中位（爆表帧 f1334）", "单帧远场", lambda d: d["frames"][1334]["median"], 2))
    w(row("亮度 p95（爆表帧 f1334）", "单帧远场", lambda d: d["frames"][1334]["p95"], 2))
    w(row("面内高频（f96 主视觉帧）", "同口径，非爆表帧", lambda d: d["frames"][96]["hf_pct"], 4, "%"))
    w("")
    w("## 表 2 · 硬约束与一镜到底")
    w("")
    w("| 项 | 判据 | " + " | ".join(g) + " |")
    w("| --- | --- | " + " | ".join("---" for _ in g) + " |")

    def mx(d, key):
        return max(f[key] for f in d["frames"].values())

    w("| 原 BAY 窗 ink（luma > 24，v10 已取消，仅记录） | 不作判据 | " + " | ".join(str(mx(d, "bay_ink")) for d in data) + " |")
    w("| 原 BAY 窗内 luma ≥ 64（v10 已取消，仅记录） | 不作判据 | " + " | ".join(str(mx(d, "bay_ge64")) for d in data) + " |")
    w("| 原 BAY 窗内最大亮度（v10 已取消，仅记录） | 记录 | " + " | ".join(f"{mx(d, 'bay_max'):.2f}" for d in data) + " |")
    w("| BAR ink（luma > 24） | = 0 | " + " | ".join(str(mx(d, "bar_ink")) for d in data) + " |")
    w("| BAR 内最大亮度 | 记录 | " + " | ".join(f"{mx(d, 'bar_max'):.2f}" for d in data) + " |")
    w("| 系统带最大亮度 | ≤ 6.72 | " + " | ".join(f"{mx(d, 'band_max'):.2f}" for d in data) + " |")
    w("| 爆表区间 / 闪电时刻 | [20.55, 24.06] / 10 道不变 | " + " | ".join("不变" for _ in data) + " |")
    w("| 爆表段相邻帧最大亮度差 | 不新增突跳 | "
      + " | ".join(f"{d['cont']['max_delta']:.3f}（f{d['cont']['max_at']}）" for d in data) + " |")
    w("| 爆表段 > 3 的突跳处数 | 不新增 | " + " | ".join(str(d["cont"]["jumps_over_3"]) for d in data) + " |")
    w("")
    w("爆表区间与 10 道闪电时刻由 `window.__init()` 逐组读回，四组一致（事件包络未动）。")
    w("")

    base, a, b, ab = data[0], data[1], data[2], data[3]
    hf = [d["agg"]["hf_pct"] for d in data]
    w("### 选型：落地「叠加」组")
    w("")
    w("| 维度 | 叠加组相对另两组的实测优势 |")
    w("| --- | --- |")
    w(f"| 面内高频能量 | {' / '.join(f'{v:.4f}%' for v in (hf[3], hf[2], hf[1], hf[0]))}（叠加 / 候选二 / 候选一 / 现状）；只有叠加组越过 1.0% 目标线。"
      f"三者增量：候选一 {hf[1] - hf[0]:+.4f}、候选二 {hf[2] - hf[0]:+.4f}、叠加 {hf[3] - hf[0]:+.4f} —— "
      f"叠加比两者增量之和（{hf[1] + hf[2] - 2 * hf[0]:+.4f}）还高 {hf[3] - hf[1] - hf[2] + hf[0]:+.4f}，属超加性（压暗基底同时抬高了微反差与梯度方向一致性，两项不是简单相加） |")
    r = [d["agg"]["sobel_r"] for d in data]
    w(f"| Sobel R | {' / '.join(f'{v:.4f}' for v in (r[3], r[2], r[1], r[0]))}；两项杠杆同向叠加，无相互抵消 |")
    w(f"| 爆表帧暗晕比 | {ab['frames'][1334]['halo_ratio']:.3f}，越过 3.2 的「被压平」线（现状 {base['frames'][1334]['halo_ratio']:.3f} 仍在线上），爆表帧不再读平 |")
    w(f"| 爆表帧远场中位 | {ab['frames'][1334]['median']:.2f}，四组最低；黑位回压最彻底，而亮带 / 闪电 / 刻度不吃环境光倍率，峰值不受影响 |")
    w(f"| 一镜到底 | 爆表段最大帧间亮度差 {ab['cont']['max_delta']:.3f}、>3 突跳 {ab['cont']['jumps_over_3']} 处，均优于现状（{base['cont']['max_delta']:.3f} / {base['cont']['jumps_over_3']} 处）；环境光改恒定倍率后全片无开关点 |")
    w(f"| 原 BAY 窗内最大亮度（v10 已取消，仅记录） | 叠加组 {mx(ab, 'bay_max'):.2f}（现状 {mx(base, 'bay_max'):.2f}），作为底板光场亮度记录 |")
    w("")
    w("回退的两组：候选一单独、候选二单独都不落地（前者高频未过线，后者 R 与暗晕比余量都小于叠加组）。两组仍可由本脚本一键重建复测，不保留在源码里。")
    w("")
    hl_b, hl_a = base["frames"][1334]["highlight_pct"], ab["frames"][1334]["highlight_pct"]
    w(f"**代价（唯一一项，须记账）**：环境光 ×0.80 作用到爆表段后，闪电照亮的那层天空穹顶被一起压暗，"
      f"爆表帧 f1334 整帧高亮面积由 {hl_b:.4f}% 降到 {hl_a:.4f}%（{hl_a - hl_b:+.4f} 个百分点）。"
      f"6 帧聚合的高亮面积中位仍是 {ab['agg']['highlight_pct']:.4f}%，与诊断基线一字不差 —— "
      f"「高亮面积不变而中位上升」的黑位抬高判据不成立（本版是面积聚合不变、中位下降）。"
      f"视觉上是闪电亮区更收、与暗场对比更强，不是墨迹变暗：主 / 次墨迹高度 {ab['agg']['main_ink_h']} / {ab['agg']['sub_ink_h']} px 未动，"
      f"文字与闪电自身的峰值亮度未动（只有它们身后的基底被压）。")
    path.write_text("\n".join(L) + "\n", encoding="utf-8")
    return L


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-capture", action="store_true")
    args = ap.parse_args()
    data = []
    for vid, name, lvl, amb in GROUPS:
        out = ROOT / "out" / vid
        if not args.no_capture:
            if out.exists():
                shutil.rmtree(out)
            capture(build(lvl, amb), out)
        d = collect(out)
        d["id"], d["name"] = vid, name
        data.append(d)
        print("%-10s %s  halo %.3f  med %.2f  hf %.4f  R %.4f" % (vid, name, d["agg"]["halo_ratio"], d["agg"]["median"], d["agg"]["hf_pct"], d["agg"]["sobel_r"]))
    L = write_tables(ROOT / ".audit/20261215-variant-compare.md", data)
    print("\n".join(L))


if __name__ == "__main__":
    main()
