#!/usr/bin/env bash
# Arma MapWorld.apk sin Gradle: aapt2 + javac + d8 + zipalign + apksigner.
set -euo pipefail
cd "$(dirname "$0")"

SDK="${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}"
BT="$SDK/build-tools/36.1.0"
PLAT="$SDK/platforms/android-34/android.jar"
JDK="${JAVA_HOME:-/c/Program Files/Android/Android Studio/jbr}"
JAVAC="$JDK/bin/javac"
KEYTOOL="$JDK/bin/keytool"
export JAVA_HOME="$JDK" PATH="$JDK/bin:$PATH"   # d8/apksigner necesitan Java 11+

rm -rf build && mkdir -p build/res build/classes build/dex build/assets/www

# Copiar la web app como assets
cp ../app/index.html build/assets/www/
cp -r ../app/css ../app/js build/assets/www/

# Recursos
"$BT/aapt2" compile --dir res -o build/res/res.zip
"$BT/aapt2" link -o build/unsigned.apk -I "$PLAT" --manifest AndroidManifest.xml \
  -A build/assets --java build/gen build/res/res.zip --auto-add-overlay

# Código
"$JAVAC" -source 8 -target 8 -nowarn -encoding UTF-8 -cp "$PLAT" -d build/classes \
  $(find src build/gen -name '*.java')
"$BT/d8.bat" --release --min-api 29 --lib "$PLAT" --output build/dex $(find build/classes -name '*.class')

# Meter classes.dex en el APK
(cd build/dex && zip -q -j ../unsigned.apk classes.dex) 2>/dev/null || \
  (cd build && python -c "import zipfile;z=zipfile.ZipFile('unsigned.apk','a');z.write('dex/classes.dex','classes.dex');z.close()")

# Firmar (clave local de prueba)
[ -f mapworld.keystore ] || "$KEYTOOL" -genkeypair -keystore mapworld.keystore -alias mapworld \
  -keyalg RSA -keysize 2048 -validity 10000 -storepass mapworld -keypass mapworld \
  -dname "CN=MapWorld" >/dev/null 2>&1
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk
"$BT/apksigner.bat" sign --ks mapworld.keystore --ks-pass pass:mapworld --key-pass pass:mapworld \
  --out MapWorld.apk build/aligned.apk
"$BT/apksigner.bat" verify MapWorld.apk && echo "OK -> $(pwd)/MapWorld.apk"
