#!/usr/bin/env bash
# Avatr06 HoleTest 透明窗测试 APK 构建脚本（无 Gradle）
# javac -> d8 -> aapt2 link -> 注入 classes.dex -> zipalign -> apksigner
#
# 一条命令：
#   bash hole/build.sh
# 可用环境变量覆盖工具链路径：
#   JAVA_HOME=/path/to/jdk17 ANDROID_SDK_ROOT=/path/to/android-sdk bash hole/build.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
JAVA_HOME="${JAVA_HOME:-/home/trae/devkit/jdk17}"
ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-/home/trae/devkit/android-sdk}"
export JAVA_HOME
export PATH="$JAVA_HOME/bin:$PATH"
BT="${BUILD_TOOLS:-$ANDROID_SDK_ROOT/build-tools/34.0.0}"
PLAT="${ANDROID_PLATFORM:-$ANDROID_SDK_ROOT/platforms/android-33/android.jar}"

OUT="$ROOT/out"
CLS="$OUT/classes"
DEX="$OUT/dex"
KEY="$OUT/debug.keystore"
APK="$ROOT/HoleTest.apk"

for p in "$JAVA_HOME/bin/javac" "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$PLAT"; do
    if [ ! -e "$p" ]; then
        echo "缺少依赖: $p" >&2
        exit 1
    fi
done

rm -rf "$OUT"
mkdir -p "$CLS" "$DEX"

echo "=== javac ==="
find "$ROOT/src" -name '*.java' > "$OUT/sources.txt"
"$JAVA_HOME/bin/javac" -source 8 -target 8 -nowarn -encoding UTF-8 \
    -classpath "$PLAT" -d "$CLS" @"$OUT/sources.txt"

echo "=== d8 ==="
find "$CLS" -name '*.class' > "$OUT/classes.txt"
"$BT/d8" --lib "$PLAT" --min-api 26 --output "$DEX" @"$OUT/classes.txt"

echo "=== aapt2 link ==="
UNSIGNED="$OUT/unsigned.apk"
"$BT/aapt2" link \
    -o "$UNSIGNED" \
    -I "$PLAT" \
    --manifest "$ROOT/AndroidManifest.xml" \
    --version-code 1 --version-name 1.0.0 \
    --min-sdk-version 26 --target-sdk-version 31

echo "=== inject classes.dex ==="
cp "$UNSIGNED" "$OUT/with-dex.apk"
(cd "$DEX" && zip -q -j "$OUT/with-dex.apk" classes.dex)

echo "=== zipalign ==="
"$BT/zipalign" -f 4 "$OUT/with-dex.apk" "$OUT/aligned.apk"

if [ ! -f "$KEY" ]; then
    echo "=== generate debug.keystore ==="
    "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEY" -alias a \
        -keyalg RSA -keysize 2048 -validity 10000 \
        -storepass android -keypass android \
        -dname "CN=Avatr06_HoleTest" >/dev/null
fi

echo "=== apksigner ==="
"$BT/apksigner" sign --ks "$KEY" --ks-pass pass:android --key-pass pass:android \
    --out "$APK" "$OUT/aligned.apk"

echo "=== verify ==="
"$BT/apksigner" verify --verbose --print-certs "$APK" | head -n 8
"$BT/zipalign" -c -v 4 "$APK" | tail -n 2
"$BT/aapt2" dump badging "$APK" | head -n 8
ls -l "$APK"
sha256sum "$APK"
