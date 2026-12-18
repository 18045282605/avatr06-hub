#!/usr/bin/env bash
# 阿维塔 06 只读上车探针 · adb 采集脚本（只读）
# 只做：拉 report / 抓 60 秒 logcat 正则 / 导出 dumpsys display、displayPolicy、包与权限。
# 严格不写车控状态；不调用 displayPolicy disable/enable、audioZoneSwitch、setLockSoundEnable；不碰星河屏。
#
# 用法：bash probe/adb/collect.sh [输出目录]
set -u

PKG="com.avatr06.probe"
OUT_DIR="${1:-probe-out/$(date +%Y%m%d-%H%M%S)}"
RAW="$OUT_DIR/logcat-60s-raw.tmp"
FILTERED="$OUT_DIR/logcat-60s.txt"
BUFFERED="$OUT_DIR/logcat-probe-buffered.txt"

# 只匹配探针/信号/显示策略相关行，避免把整机日志全落盘
REGEX='AVATR06_PROBE|VEHICLE_SIGNAL|vendor\.huawei\.hardware\.automotive\.vehicle|Tuanjie|DriveFeature|Vehicle\.Body\.Speed|Vehicle\.Drivetrain\.Transmission\.Gear|hwIviManager|displayPolicy|cluster_panel|LightManager|SteeringWheelManager|TransmissionManager|SpeedManager|BatteryManager|DrivingModeManager|SecurityException|Permission Denial'

if ! command -v adb >/dev/null 2>&1; then
    echo "[ERROR] adb not found in PATH" >&2
    exit 2
fi

STATE="$(adb get-state 2>&1 | tr -d '\r' | head -n 1)"
if [ "$STATE" != "device" ]; then
    echo "[ERROR] adb state=$STATE (expected device). Check USB / authorization." >&2
    exit 2
fi

USER_ID="$(adb shell am get-current-user 2>/dev/null | tr -d '\r\n ')"
case "$USER_ID" in
    ''|*[!0-9]*) USER_ID=0 ;;
esac

mkdir -p "$OUT_DIR"
echo "[collect] serial=$(adb get-serialno 2>/dev/null | tr -d '\r') user=$USER_ID out=$OUT_DIR"

# ---- 1. pull report ----
REPORT_SRC=""
try_pull() {
    local p="$1"
    local has
    has="$(adb shell "if [ -f '$p' ]; then echo YES; fi" 2>/dev/null | tr -d '\r\n ')"
    if [ "$has" = "YES" ]; then
        adb pull "$p" "$OUT_DIR/report.txt" >/dev/null 2>&1 || true
        if [ -s "$OUT_DIR/report.txt" ]; then
            REPORT_SRC="$p"
            return 0
        fi
    fi
    return 1
}

echo "[1/5] pull report ..."
for _attempt in 1 2 3; do
    try_pull "/sdcard/avatr06-probe/report.txt" || \
    try_pull "/storage/emulated/$USER_ID/avatr06-probe/report.txt" || \
    try_pull "/storage/emulated/0/avatr06-probe/report.txt" || \
    try_pull "/sdcard/Android/data/$PKG/files/report.txt" || \
    try_pull "/storage/emulated/$USER_ID/Android/data/$PKG/files/report.txt" || true
    [ -n "$REPORT_SRC" ] && break
    sleep 2
done

if [ -n "$REPORT_SRC" ]; then
    echo "  report <- $REPORT_SRC ($(wc -c < "$OUT_DIR/report.txt" | tr -d ' ') bytes)"
else
    echo "  [WARN] report.txt not found. Launch $PKG first; see operation sheet."
fi

# ---- 2. 60s logcat regex ----
echo "[2/5] capture 60s logcat (regex filter) ..."
if command -v timeout >/dev/null 2>&1; then
    timeout 60 adb logcat -v threadtime -T 1 >"$RAW" 2>"$OUT_DIR/logcat-60s.err" || true
else
    adb logcat -v threadtime -T 1 >"$RAW" 2>"$OUT_DIR/logcat-60s.err" &
    LP=$!
    sleep 60
    kill "$LP" 2>/dev/null || true
    wait "$LP" 2>/dev/null || true
fi
grep -E "$REGEX" "$RAW" >"$FILTERED" 2>/dev/null || true
rm -f "$RAW"

# 顺带把缓冲里已存在的探针行抓一份（App 若在脚本前启动，启动日志不会出现在 60s 实时段里）
adb logcat -d -v threadtime 2>/dev/null | grep -E "$REGEX" >"$BUFFERED" || true
echo "  matches_60s=$(wc -l < "$FILTERED" 2>/dev/null | tr -d ' ') buffered_matches=$(wc -l < "$BUFFERED" 2>/dev/null | tr -d ' ')"

# ---- 3. dumpsys display / window / displayPolicy / SurfaceFlinger（只读）----
echo "[3/5] export dumpsys display / window / displayPolicy / SurfaceFlinger ..."
adb shell dumpsys display >"$OUT_DIR/dumpsys-display.txt" 2>&1 || true
adb shell dumpsys window displays >"$OUT_DIR/dumpsys-window-displays.txt" 2>&1 || true
adb shell dumpsys window windows >"$OUT_DIR/dumpsys-window-windows.txt" 2>&1 || true
adb shell dumpsys hwIviManager displayPolicy >"$OUT_DIR/dumpsys-displayPolicy.txt" 2>&1 || true
adb shell dumpsys SurfaceFlinger --list >"$OUT_DIR/SurfaceFlinger-list.txt" 2>&1 || true
adb shell dumpsys SurfaceFlinger >"$OUT_DIR/SurfaceFlinger.txt" 2>&1 || true
if grep -qiE "Can't find service|not found|Unknown" "$OUT_DIR/dumpsys-displayPolicy.txt" 2>/dev/null; then
    echo "  [WARN] hwIviManager displayPolicy unavailable on this device (normal on emulator)."
fi

# 只读摘录：把 cluster_panel / SR / 浮层 / bounds / layer / visibility / flags 相关行汇总，原文仍在上面各文件
SRREGEX='cluster_panel|DisplayDeviceInfo|DisplayInfo\{|mDisplayId=|layerStack|LayerStack|uniqueId|Display: mDisplayId|DisplayContent|Window #[0-9]+|Window\{|mOwnerUid=|package=|mAttrs=|mFrame=|mBounds=|mLayer|mBaseLayer=|mSubLayer=|Frames:|frame=|mViewVisibility=|mHasSurface=|mHidden|mObscured=|mPolicyVisibility=|isVisible=|isOnScreen=|mAlpha=|mShownAlpha|mSurface=|Surface: shown|layer=|parent=|Requested w=|mCurrentFocus|mFocusedApp|[Rr]emote[Ss]creen|(^|[^A-Za-z])SR([^A-Za-z]|$)|SurfaceView|NOT_TOUCHABLE|NOT_FOCUSABLE|fl=|fmt=|format=|alpha=|Visible layers|Not visible layers|Layer 0x|\* Layer|geomLayerBounds=|geomCrop=|z=|Z=|Display [0-9]|visible'
{
    echo "===== dumpsys-display.txt ====="
    grep -n -E "$SRREGEX" "$OUT_DIR/dumpsys-display.txt" 2>/dev/null | head -n 250 || true
    echo
    echo "===== dumpsys-window-displays.txt ====="
    grep -n -E "$SRREGEX" "$OUT_DIR/dumpsys-window-displays.txt" 2>/dev/null | head -n 350 || true
    echo
    echo "===== dumpsys-window-windows.txt ====="
    grep -n -E "$SRREGEX" "$OUT_DIR/dumpsys-window-windows.txt" 2>/dev/null | head -n 600 || true
    echo
    echo "===== SurfaceFlinger-list.txt (full) ====="
    head -n 500 "$OUT_DIR/SurfaceFlinger-list.txt" 2>/dev/null || true
    echo
    echo "===== SurfaceFlinger.txt ====="
    grep -n -E "$SRREGEX" "$OUT_DIR/SurfaceFlinger.txt" 2>/dev/null | head -n 600 || true
} >"$OUT_DIR/sr-window-extract.txt" 2>&1 || true
echo "  sr-window-extract=$(wc -l < "$OUT_DIR/sr-window-extract.txt" 2>/dev/null | tr -d ' ') lines"

# ---- 4. package & permissions ----
echo "[4/5] export package & permissions ..."
adb shell dumpsys package "$PKG" >"$OUT_DIR/dumpsys-package-probe.txt" 2>&1 || true
adb shell pm list packages >"$OUT_DIR/pm-list-packages.txt" 2>&1 || true
adb shell pm list permissions -g -d >"$OUT_DIR/pm-list-permissions.txt" 2>&1 || true
adb shell cmd appops get "$PKG" >"$OUT_DIR/appops-probe.txt" 2>&1 || true

# ---- 5. device info ----
echo "[5/5] device info ..."
{
    echo "serial=$(adb get-serialno 2>/dev/null | tr -d '\r')"
    echo "current_user=$USER_ID"
    echo "model=$(adb shell getprop ro.product.model 2>/dev/null | tr -d '\r')"
    echo "manufacturer=$(adb shell getprop ro.product.manufacturer 2>/dev/null | tr -d '\r')"
    echo "android_release=$(adb shell getprop ro.build.version.release 2>/dev/null | tr -d '\r')"
    echo "sdk=$(adb shell getprop ro.build.version.sdk 2>/dev/null | tr -d '\r')"
    echo "wm_size=$(adb shell wm size 2>/dev/null | tr -d '\r' | tr '\n' ' ')"
    echo "wm_density=$(adb shell wm density 2>/dev/null | tr -d '\r' | tr '\n' ' ')"
    echo "pm_path=$(adb shell pm path "$PKG" 2>/dev/null | tr -d '\r' | tr '\n' ' ')"
} >"$OUT_DIR/device-info.txt"

echo "[collect] done. files:"
ls -l "$OUT_DIR"
if [ -n "$REPORT_SRC" ]; then
    echo "[collect] report=$OUT_DIR/report.txt"
    exit 0
else
    echo "[collect] [WARN] report missing; see files above."
    exit 3
fi
