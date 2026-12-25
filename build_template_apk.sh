#!/bin/zsh
set -euo pipefail

TPL_DIR="/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版"
WRAP_SRC="/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆横屏试玩包"
SDK_DIR="${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}"
BUILD_TOOLS="$SDK_DIR/build-tools/36.1.0"
ANDROID_JAR="$SDK_DIR/platforms/android-36/android.jar"
JAVA_HOME_DIR="$(/usr/libexec/java_home -v 17 2>/dev/null || /usr/libexec/java_home)"
KEYSTORE="${FOG_KEYSTORE:-$HOME/Library/Application Support/Godot/keystores/debug.keystore}"

export JAVA_HOME="$JAVA_HOME_DIR"
export PATH="$JAVA_HOME/bin:$BUILD_TOOLS:$PATH"

BUILD_DIR="$TPL_DIR/android_build"
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/src/org/foglamp/library/widepreview" "$BUILD_DIR/assets/game/media" "$BUILD_DIR/gen" "$BUILD_DIR/obj" "$BUILD_DIR/dex" "$BUILD_DIR/out"

cp -R "$WRAP_SRC/app/src/main/res" "$BUILD_DIR/res"
sed 's/雾灯图书馆·再借一晚横屏/雾灯图书馆·完整模版/' "$BUILD_DIR/res/values/strings.xml" > "$BUILD_DIR/res/values/strings.xml.tmp"
mv "$BUILD_DIR/res/values/strings.xml.tmp" "$BUILD_DIR/res/values/strings.xml"

sed -e 's/android:versionCode="12"/android:versionCode="25"/' \
    -e 's/android:versionName="0.6.0-a12.1"/android:versionName="1.0.0-template.13"/' \
    "$WRAP_SRC/app/src/main/AndroidManifest.xml" > "$BUILD_DIR/AndroidManifest.xml"

# Support assets/<file> in addition to media/<file> and 素材/<file>
python3 -B - <<'PY'
from pathlib import Path
src = Path("/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆横屏试玩包/app/src/main/java/org/foglamp/library/widepreview/MainActivity.java").read_text("utf-8")
old = '                    } else if (path.startsWith("media/")) {'
new = '                    } else if (path.startsWith("assets/")) {\n                        assetPath = ASSET_PREFIX + "media/" + path.substring("assets/".length());\n                    } else if (path.startsWith("media/")) {'
assert old in src
Path("/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆成熟模版/android_build/src/org/foglamp/library/widepreview/MainActivity.java").write_text(src.replace(old, new, 1), encoding="utf-8")
PY

cp "$TPL_DIR/打开游戏.html" "$BUILD_DIR/assets/game/index.html"
cp "$TPL_DIR/assets/"* "$BUILD_DIR/assets/game/media/"

"$BUILD_TOOLS/aapt2" compile --dir "$BUILD_DIR/res" -o "$BUILD_DIR/out/resources.zip"
"$BUILD_TOOLS/aapt2" link \
  -I "$ANDROID_JAR" \
  --manifest "$BUILD_DIR/AndroidManifest.xml" \
  -A "$BUILD_DIR/assets" \
  --java "$BUILD_DIR/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 36 \
  --version-code 25 \
  --version-name "1.0.0-template.13" \
  --auto-add-overlay \
  -o "$BUILD_DIR/out/base.apk" \
  "$BUILD_DIR/out/resources.zip"

"$JAVA_HOME/bin/javac" -encoding UTF-8 -source 11 -target 11 -classpath "$ANDROID_JAR" -d "$BUILD_DIR/obj" \
  "$BUILD_DIR/gen/org/foglamp/library/widepreview/R.java" \
  "$BUILD_DIR/src/org/foglamp/library/widepreview/MainActivity.java"

"$BUILD_TOOLS/d8" --min-api 24 --lib "$ANDROID_JAR" --output "$BUILD_DIR/dex" "$BUILD_DIR/obj"/org/foglamp/library/widepreview/*.class
cp "$BUILD_DIR/out/base.apk" "$BUILD_DIR/out/unaligned.apk"
(cd "$BUILD_DIR/dex" && zip -q -u "$BUILD_DIR/out/unaligned.apk" classes.dex)
"$BUILD_TOOLS/zipalign" -f -P 16 4 "$BUILD_DIR/out/unaligned.apk" "$BUILD_DIR/out/aligned.apk"

DEST_APK="/Users/lanmao/Documents/Codex/游戏开发/雾灯图书馆-成熟模版-1.0.0.apk"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$DEST_APK" "$BUILD_DIR/out/aligned.apk"

"$BUILD_TOOLS/apksigner" verify "$DEST_APK"
"$BUILD_TOOLS/zipalign" -c -P 16 4 "$DEST_APK"
echo "READY: $DEST_APK ($(stat -f%z "$DEST_APK") bytes)"
