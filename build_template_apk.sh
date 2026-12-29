#!/bin/zsh
set -euo pipefail

TPL_DIR="${0:A:h}"
WRAP_SRC="${FOG_WRAP_SRC:-${TPL_DIR:h}/雾灯图书馆横屏试玩包}"
VERSION_CODE=36
VERSION_NAME="1.4.0"
# 默认和历史 --story 命令都沿用守灯人的夜班包名。独立包必须同时切换网页存档。
if [[ $# -gt 1 || ( $# == 1 && $1 != --story && $1 != --isolated ) ]]; then
  echo "用法为 $0 [--story | --isolated]" >&2
  exit 2
fi
APP_LABEL="雾灯图书馆·守灯人的夜班"
OUT_DIR="${FOG_APK_OUT:-${TPL_DIR:h}}"
DEST_APK="$OUT_DIR/雾灯图书馆-守灯人的夜班-$VERSION_NAME-正式收口-$VERSION_CODE.apk"
APP_ID="org.foglamp.library.widepreview.nightshift"
WEB_ENTRY="打开游戏.html"
web_args=()
if [[ ${1:-} == --isolated ]]; then
  APP_LABEL="雾灯图书馆·复验 $VERSION_CODE"
  APP_ID="org.foglamp.library.widepreview.retest$VERSION_CODE"
  DEST_APK="$OUT_DIR/雾灯图书馆-守灯人的夜班-$VERSION_NAME-复验$VERSION_CODE.apk"
  WEB_ENTRY="打开游戏-复验$VERSION_CODE.html"
  web_args=(--isolated)
fi
mkdir -p "$OUT_DIR"
SDK_DIR="${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}"
BUILD_TOOLS="$SDK_DIR/build-tools/36.1.0"
ANDROID_JAR="$SDK_DIR/platforms/android-36/android.jar"
JAVA_HOME_DIR="$(/usr/libexec/java_home -v 17 2>/dev/null || /usr/libexec/java_home)"
KEYSTORE="${FOG_KEYSTORE:-$HOME/Library/Application Support/Godot/keystores/debug.keystore}"

export JAVA_HOME="$JAVA_HOME_DIR"
export PATH="$JAVA_HOME/bin:$BUILD_TOOLS:$PATH"

# 每次打包使用独立目录，避免并行构建清掉对方的文件。
BUILD_DIR="$(mktemp -d "${TMPDIR:-/tmp}/foglamp-apk.XXXXXXXX")"
trap 'rm -rf -- "$BUILD_DIR"' EXIT
mkdir -p "$BUILD_DIR/src/org/foglamp/library/widepreview" "$BUILD_DIR/assets/game/media" "$BUILD_DIR/gen" "$BUILD_DIR/obj" "$BUILD_DIR/dex" "$BUILD_DIR/out"

cp -R "$WRAP_SRC/app/src/main/res" "$BUILD_DIR/res"
sed "s/雾灯图书馆·再借一晚横屏/$APP_LABEL/" "$BUILD_DIR/res/values/strings.xml" > "$BUILD_DIR/res/values/strings.xml.tmp"
mv "$BUILD_DIR/res/values/strings.xml.tmp" "$BUILD_DIR/res/values/strings.xml"

sed -e "s/android:versionCode=\"12\"/android:versionCode=\"$VERSION_CODE\"/" \
    -e "s/android:versionName=\"0.6.0-a12.1\"/android:versionName=\"$VERSION_NAME\"/" \
    "$WRAP_SRC/app/src/main/AndroidManifest.xml" > "$BUILD_DIR/AndroidManifest.xml"

# Support assets/<file> in addition to media/<file> and 素材/<file>
ACTIVITY=org/foglamp/library/widepreview/MainActivity.java
python3 -B - "$WRAP_SRC/app/src/main/java/$ACTIVITY" "$BUILD_DIR/src/$ACTIVITY" <<'PY'
from pathlib import Path
import sys
src = Path(sys.argv[1]).read_text("utf-8")
old = '                    } else if (path.startsWith("media/")) {'
new = '                    } else if (path.startsWith("assets/")) {\n                        assetPath = ASSET_PREFIX + "media/" + path.substring("assets/".length());\n                    } else if (path.startsWith("media/")) {'
# 探索时 overlay 为空。仅在封面可见且没有弹窗时允许双击返回退出。
for before, after in [
    (old, new),
    ("document.getElementById('pop')", "document.getElementById('modal')"),
    ("document.getElementById('view')", "document.getElementById('overlay')"),
    ("!view||view.childElementCount===0||!!view.querySelector('.cover')", "view&&!!view.querySelector('.cover')"),
]:
    if src.count(before) != 1:
        raise SystemExit(f"横屏壳接口已变化，请核对 MainActivity.java 中的 {before}")
    src = src.replace(before, after, 1)
Path(sys.argv[2]).write_text(src, encoding="utf-8")
PY

# 从当前源码构建，避免把根目录留档的旧网页装入新 APK。
mkdir "$BUILD_DIR/web"
cp -R "$TPL_DIR/src" "$TPL_DIR/data" "$TPL_DIR/assets" "$TPL_DIR/build_template.cjs" "$BUILD_DIR/web/"
FOG_WEB_OUT="$BUILD_DIR/web" FOG_STANDALONE=0 node "$BUILD_DIR/web/build_template.cjs" "${web_args[@]}"
cp "$BUILD_DIR/web/$WEB_ENTRY" "$BUILD_DIR/assets/game/index.html"
cp "$BUILD_DIR/web/assets/"* "$BUILD_DIR/assets/game/media/"

"$BUILD_TOOLS/aapt2" compile --dir "$BUILD_DIR/res" -o "$BUILD_DIR/out/resources.zip"
"$BUILD_TOOLS/aapt2" link \
  -I "$ANDROID_JAR" \
  --manifest "$BUILD_DIR/AndroidManifest.xml" \
  -A "$BUILD_DIR/assets" \
  --java "$BUILD_DIR/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 36 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME" \
  --rename-manifest-package "$APP_ID" \
  --auto-add-overlay \
  -o "$BUILD_DIR/out/base.apk" \
  "$BUILD_DIR/out/resources.zip"

"$JAVA_HOME/bin/javac" -encoding UTF-8 --release 11 -classpath "$ANDROID_JAR" -d "$BUILD_DIR/obj" \
  "$BUILD_DIR/gen/org/foglamp/library/widepreview/R.java" \
  "$BUILD_DIR/src/org/foglamp/library/widepreview/MainActivity.java"

"$BUILD_TOOLS/d8" --min-api 24 --lib "$ANDROID_JAR" --output "$BUILD_DIR/dex" "$BUILD_DIR/obj"/org/foglamp/library/widepreview/*.class
cp "$BUILD_DIR/out/base.apk" "$BUILD_DIR/out/unaligned.apk"
(cd "$BUILD_DIR/dex" && zip -q -u "$BUILD_DIR/out/unaligned.apk" classes.dex)
"$BUILD_TOOLS/zipalign" -f -P 16 4 "$BUILD_DIR/out/unaligned.apk" "$BUILD_DIR/out/aligned.apk"

"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$DEST_APK" "$BUILD_DIR/out/aligned.apk"

"$BUILD_TOOLS/apksigner" verify "$DEST_APK"
"$BUILD_TOOLS/zipalign" -c -P 16 4 "$DEST_APK"
echo "READY: $DEST_APK ($(stat -f%z "$DEST_APK") bytes)"
