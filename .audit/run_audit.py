#!/usr/bin/env python3
"""
复跑入口：从仓库母版重新抽帧，再按同一口径量测，输出 result.json。
依赖：ffmpeg / ffprobe、Pillow、NumPy、SciPy
用法：python3 .audit/run_audit.py
"""
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
SRC = os.path.join(REPO, "content/files/remote-screen/20261214")
PG = os.path.join(REPO, "content/files/remote-screen/20261213")

sys.path.insert(0, HERE)
import measure  # noqa: E402

FILM = {
    "v2": ("nocturne-master-4032x284.mp4", ["2.2", "4.0", "7.6", "12.2"], "nocturne-poster-4032x284.png"),
    "v3": ("surge-master-4032x284.mp4", ["1.5", "2.8", "3", "4.3", "5.2", "6", "9", "12", "15"], "surge-poster-4032x284.png"),
    "v4": ("surge-v4-master-4032x284.mp4", ["1.5", "2.8", "3", "4.3", "5.2", "9", "13", "17", "22.23", "26", "30"], "surge-v4-poster-4032x284.png"),
    "v5": ("surge-v5-master-4032x284.mp4", ["1.5", "2.8", "3", "4.3", "5.2", "9", "13", "17", "22.23", "26", "30"], "surge-v5-poster-4032x284.png"),
    "v6": ("surge-v6-master-4032x284.mp4", ["1.5", "2.8", "3", "4.3", "5.2", "9", "13", "17", "22.23", "26", "30"], "surge-v6-poster-4032x284.png"),
}

tmp = tempfile.mkdtemp(prefix="avatr06-audit-")
items = []
for ver, (mp4, times, poster) in FILM.items():
    items.append(dict(id=f"{ver}_poster", group=f"film-{ver}", version=ver,
                      path=os.path.join(SRC, poster)))
    for t in times:
        out = os.path.join(tmp, f"{ver}_t{t}.png")
        subprocess.run(["ffmpeg", "-v", "error", "-ss", t, "-i", os.path.join(SRC, mp4),
                        "-frames:v", "1", "-y", out], check=True)
        items.append(dict(id=f"{ver}_t{t}", group=f"film-{ver}", version=ver, path=out))

items += [
    dict(id="pgear_v2_dgear", group="ref-pgear", version="v2",
         path=os.path.join(PG, "remote-screen-d-gear-v2.png")),
    dict(id="pgear_v3_render", group="ref-pgear", version="v3",
         path=os.path.join(PG, "remote-screen-p-gear-v3-render-4032x284.png")),
    dict(id="pgear_v3_longcard", group="ref-pgear", version="v3",
         path=os.path.join(PG, "remote-screen-p-gear-v3-long-card.png")),
]

res = {"items": []}
for it in items:
    r = measure.measure(it["path"])
    r.update(id=it["id"], group=it["group"], version=it["version"])
    res["items"].append(r)
    print(it["id"], "done", flush=True)

json.dump(res, open(os.path.join(HERE, "result.json"), "w"), ensure_ascii=False, indent=1)
print("wrote", os.path.join(HERE, "result.json"))
