#!/bin/bash
# VARIANTE=anterior gera a 0.9 para testar a atualização; VARIANTE=teste gera uma cópia que o robô de teste consegue ler.
# Gera o APK só com ferramentas de linha de comando: esbuild, aapt, javac, dx, apksigner.
set -euo pipefail
cd "$(dirname "$0")"; ../web.sh >/dev/null
JAR=${ANDROID_JAR:-/home/claude/check/android-35.jar}; FW=${FRAMEWORK:-/usr/share/android-framework-res/framework-res.apk}
ASM=/usr/share/java/asm-9.7.jar:/usr/share/java/asm-tree-9.7.jar
unset _JAVA_OPTIONS JAVA_TOOL_OPTIONS 2>/dev/null || true
rm -rf build && mkdir -p build/{gen,cls,stub,tool}
OUT=Na-Tampa.apk KS=chave.jks PW=file:senha.txt DBG=; cp AndroidManifest.xml build/
case "${VARIANTE:-}" in
  anterior) sed -i 's/versionCode="[0-9]*" android:versionName="[^"]*"/versionCode="0" android:versionName="0.9"/' build/AndroidManifest.xml; OUT=../test/anterior.apk;;
  teste) sed -i 's/<application /<application android:usesCleartextTraffic="true" /' build/AndroidManifest.xml; DBG=--debug-mode OUT=../test/teste.apk KS=build/t.jks PW=pass:teste123; keytool -genkeypair -keystore build/t.jks -storepass teste123 -keypass teste123 -alias t -keyalg RSA -validity 3000 -dname CN=teste 2>/dev/null;;
esac
aapt package -f -m $DBG -J build/gen -M build/AndroidManifest.xml -S res -A ../www -I "$FW" -0 woff2 -F build/base.apk
J="javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8"
$J -bootclasspath "$JAR" -d build/stub $(find stubs3 -name '*.java')
$J -bootclasspath "build/stub:$JAR" -d build/cls $(find src build/gen -name '*.java')
javac -nowarn -cp $ASM -d build/tool tools/Desugar.java && java -cp $ASM:build/tool Desugar build/cls
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/cls
(cd build && aapt add base.apk classes.dex >/dev/null)
zipalign -f -p 4 build/base.apk build/aligned.apk
apksigner sign --ks $KS --ks-pass $PW --out $OUT build/aligned.apk
apksigner verify -v $OUT | grep -E "Verifies|v3 "; ls -la $OUT
