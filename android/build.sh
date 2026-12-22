#!/bin/bash
# Builds FightingGame-Android.apk: Java WebView shell + shared web game body (../web)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
PROJ="$(dirname "$ROOT")"
TC="$HOME/workspace/toolchain"
export JAVA_HOME="$TC/android/jdk"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$TC/android/sdk/build-tools/34.0.0"
ANDROID_JAR="$TC/android/sdk/platforms/android-34/android.jar"
BUILD="$ROOT/build"
OUT="$PROJ/FightingGame-Android.apk"
VERSION_CODE=2
VERSION_NAME="2.0"

rm -rf "$BUILD"
mkdir -p "$BUILD/classes" "$BUILD/dex" "$ROOT/app/assets"
# Shared game body -> APK assets (same files as the Web and Windows builds)
rm -rf "$ROOT/app/assets/web"
mkdir -p "$ROOT/app/assets/web"
cp -r "$PROJ/web/." "$ROOT/app/assets/web/"

echo "-- javac"
"$JAVA_HOME/bin/javac" -cp "$ANDROID_JAR" -d "$BUILD/classes" \
    $(find "$ROOT/app/src" -name '*.java')
echo "-- d8"
"$BT/d8" --lib "$ANDROID_JAR" --output "$BUILD/dex" \
    $(find "$BUILD/classes" -name '*.class')
echo "-- aapt2 link (with assets)"
"$BT/aapt2" link -o "$BUILD/app-raw.apk" \
    -I "$ANDROID_JAR" \
    --manifest "$ROOT/app/AndroidManifest.xml" \
    -A "$ROOT/app/assets" \
    --version-code "$VERSION_CODE" \
    --version-name "$VERSION_NAME"
(cd "$BUILD/dex" && zip -q ../app-raw.apk classes.dex)
"$BT/zipalign" -p -f 4 "$BUILD/app-raw.apk" "$BUILD/app-aligned.apk"
echo "-- sign"
KS="$ROOT/keystore.jks"
if [ ! -f "$KS" ]; then
    keytool -genkeypair -keystore "$KS" -alias fightinggame -keyalg RSA -keysize 2048 \
        -validity 10000 -storepass fightinggame-debug -keypass fightinggame-debug \
        -dname "CN=FightingGame Debug, O=yyoossk" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:fightinggame-debug \
    --key-pass pass:fightinggame-debug --out "$OUT" "$BUILD/app-aligned.apk"
"$BT/apksigner" verify "$OUT"
"$BT/aapt2" dump badging "$OUT" | head -5
ls -la "$OUT"
sha256sum "$OUT"
