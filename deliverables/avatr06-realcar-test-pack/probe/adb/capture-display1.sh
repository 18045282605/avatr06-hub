#!/usr/bin/env bash
# 补充脚本（非原仓库文件）：只读抓取远端屏 display 1 的截图/录屏/窗口归属 dump。
# 不写车控、不改设置；只写本地输出目录与车机 /data/local/tmp 临时文件。
# 用法：bash probe/adb/capture-display1.sh [输出目录] [录屏秒数，默认 15，0=不录]
set -u

OUT="${1:-sr-capture/$(date +%Y%m%d-%H%M%S)}"
REC_SEC="${2:-15}"
DISPLAY_ID="${DISPLAY_ID:-1}"
mkdir -p "$OUT"

STATE="$(adb get-state 2>&1 | tr -d '\r' | head -n 1)"
if [ "$STATE" != "device" ]; then
    echo "[ERROR] adb state=$STATE (expected device)" >&2
    exit 2
fi
USER_ID="$(adb shell am get-current-user 2>/dev/null | tr -d '\r\n ')"
echo "[capture] serial=$(adb get-serialno 2>/dev/null | tr -d '\r') user=$USER_ID display=$DISPLAY_ID out=$OUT"

# 1) 远端屏截图（优先 exec-out；失败则落盘 /data/local/tmp 再 pull）
echo "[1/5] screencap display $DISPLAY_ID ..."
adb exec-out screencap -p -d "$DISPLAY_ID" > "$OUT/display${DISPLAY_ID}.png" 2>"$OUT/screencap-display.err" || true
if [ ! -s "$OUT/display${DISPLAY_ID}.png" ] || ! head -c 8 "$OUT/display${DISPLAY_ID}.png" | od -An -tx1 | grep -q "89 50 4e 47"; then
    rm -f "$OUT/display${DISPLAY_ID}.png"
    adb shell "screencap -p -d $DISPLAY_ID /data/local/tmp/avatr06-d${DISPLAY_ID}.png" >>"$OUT/screencap-display.err" 2>&1 || true
    adb pull "/data/local/tmp/avatr06-d${DISPLAY_ID}.png" "$OUT/display${DISPLAY_ID}.png" >>"$OUT/screencap-display.err" 2>&1 || true
    adb shell "rm -f /data/local/tmp/avatr06-d${DISPLAY_ID}.png" >/dev/null 2>&1 || true
fi
if [ -s "$OUT/display${DISPLAY_ID}.png" ]; then
    echo "  saved $OUT/display${DISPLAY_ID}.png ($(wc -c < "$OUT/display${DISPLAY_ID}.png" | tr -d ' ') bytes)"
    python3 - "$OUT/display${DISPLAY_ID}.png" <<'PY' 2>/dev/null || true
import struct, sys
with open(sys.argv[1], 'rb') as f:
    d = f.read(24)
if d[:8] == b'\x89PNG\r\n\x1a\n':
    w, h = struct.unpack('>II', d[16:24])
    print("  png_size=%dx%d" % (w, h))
PY
else
    echo "  [WARN] display $DISPLAY_ID screencap failed; see $OUT/screencap-display.err"
fi

# 2) 默认屏（主屏）截图作对照
echo "[2/5] screencap default display ..."
adb exec-out screencap -p > "$OUT/display0.png" 2>"$OUT/screencap-default.err" || true
[ -s "$OUT/display0.png" ] || rm -f "$OUT/display0.png"

# 3) 只读 dump
echo "[3/5] dumpsys ..."
adb shell dumpsys display > "$OUT/dumpsys-display.txt" 2>&1 || true
adb shell dumpsys window displays > "$OUT/dumpsys-window-displays.txt" 2>&1 || true
adb shell dumpsys window windows > "$OUT/dumpsys-window-windows.txt" 2>&1 || true
adb shell dumpsys SurfaceFlinger --list > "$OUT/SurfaceFlinger-list.txt" 2>&1 || true
adb shell dumpsys SurfaceFlinger > "$OUT/SurfaceFlinger.txt" 2>&1 || true
adb shell dumpsys activity activities > "$OUT/dumpsys-activity-activities.txt" 2>&1 || true
adb shell dumpsys package com.avatr.ivi.remotescreen > "$OUT/dumpsys-package-remotescreen.txt" 2>&1 || true
adb shell dumpsys hwIviManager displayPolicy > "$OUT/dumpsys-displayPolicy.txt" 2>&1 || true
adb shell wm size > "$OUT/wm-size.txt" 2>&1 || true
adb shell wm density > "$OUT/wm-density.txt" 2>&1 || true

# 4) 远端屏录屏（可选）
if [ "$REC_SEC" != "0" ]; then
    echo "[4/5] screenrecord display $DISPLAY_ID ${REC_SEC}s ..."
    adb shell "screenrecord --display-id $DISPLAY_ID --time-limit $REC_SEC --bit-rate 8000000 /data/local/tmp/avatr06-d${DISPLAY_ID}.mp4" \
        >"$OUT/screenrecord-display.log" 2>&1 || true
    adb pull "/data/local/tmp/avatr06-d${DISPLAY_ID}.mp4" "$OUT/display${DISPLAY_ID}.mp4" >>"$OUT/screenrecord-display.log" 2>&1 || true
    adb shell "rm -f /data/local/tmp/avatr06-d${DISPLAY_ID}.mp4" >/dev/null 2>&1 || true
    [ -s "$OUT/display${DISPLAY_ID}.mp4" ] || rm -f "$OUT/display${DISPLAY_ID}.mp4"
else
    echo "[4/5] skip screenrecord"
fi

# 5) 摘要
echo "[5/5] files:"
ls -l "$OUT"
