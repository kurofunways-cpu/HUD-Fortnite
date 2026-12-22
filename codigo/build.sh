#!/bin/bash
# Gera o APK só com ferramentas de linha de comando (aapt, javac, dx, apksigner).
set -euo pipefail
cd "$(dirname "$0")"
SDK=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
FW=${FRAMEWORK:-/usr/share/android-framework-res/framework-res.apk}
rm -rf build && mkdir -p build/{gen,cls,stub}
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -A assets -I "$FW" -0 bin -F build/base.apk
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$SDK" -d build/stub $(find stubs -name '*.java')
javac -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath "$SDK" -cp build/stub -d build/cls $(find src build/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/cls
(cd build && aapt add -k base.apk classes.dex >/dev/null 2>&1 || aapt add base.apk classes.dex)
cp -r lib build/ && (cd build && aapt add base.apk lib/*/*.so >/dev/null)
zipalign -f -p 4 build/base.apk build/aligned.apk
[ -f chave.jks ] || keytool -genkeypair -keystore chave.jks -storepass manhwavoz -keypass manhwavoz -alias app -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=ManhwaVoz"
apksigner sign --ks chave.jks --ks-pass pass:manhwavoz --out ManhwaVoz.apk build/aligned.apk
apksigner verify -v ManhwaVoz.apk | head -5
ls -la ManhwaVoz.apk
