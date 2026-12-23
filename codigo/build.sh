#!/bin/bash
# Gera o APK só com ferramentas de linha de comando: aapt, aidl, javac, dx, apksigner.
# SEM_LIBS=1 gera uma versão de teste para emulador (sem o leitor nativo ARM).
set -euo pipefail
cd "$(dirname "$0")"
OLD=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
NEW=${ANDROID_JAR_35:-/home/claude/check/android-35.jar}
FW=${FRAMEWORK:-/usr/share/android-framework-res/framework-res.apk}
ASM=/usr/share/java/asm-9.7.jar:/usr/share/java/asm-tree-9.7.jar
unset _JAVA_OPTIONS JAVA_TOOL_OPTIONS 2>/dev/null || true
rm -rf build && mkdir -p build/{gen,cls,stub,stub2,stub3,tool}
aapt package -f -m -J build/gen --extra-packages app.manhwavoz:app.bolha:io.github.kurofunways.orbit -M AndroidManifest.xml -S res -A assets -I "$FW" -0 bin -F build/base.apk
CODE=$(grep -o 'versionCode="[0-9]*"' AndroidManifest.xml | grep -o '[0-9]*')
mkdir -p build/gen/io/github/kurofunways/orbit
echo "package io.github.kurofunways.orbit; final class BuildConfig { static final boolean DEBUG = ${SEM_LIBS:+!}false; static final int VERSION_CODE = $CODE; static final String APPLICATION_ID = \"app.kuro\"; }" > build/gen/io/github/kurofunways/orbit/BuildConfig.java
for f in $(find src -name '*.aidl'); do aidl -pferramentas/framework.aidl -Isrc/shizuku -Isrc/orbit -obuild/gen "$f"; done
J="javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8"
$J -bootclasspath "$OLD" -d build/stub $(find stubs -name '*.java')
$J -bootclasspath "$NEW" -d build/stub3 $(find stubs3 -name '*.java')
NEW=build/stub3:$NEW
$J -bootclasspath "$NEW" -d build/stub2 $(find stubs2 -name '*.java')
# telas novas, Apps abertos e Shizuku usam a API 35; o leitor e a janela seguem na API 23
$J -bootclasspath "$NEW" -cp build/stub2 -d build/cls $(find src/kuro build/gen -name '*.java' ! -name KuroApp.java) 
$J -bootclasspath "$OLD" -cp build/stub:build/cls -d build/cls $(find src/leitor -name '*.java')
$J -bootclasspath "$NEW" -cp build/stub2:build/cls -d build/cls $(find src/kuro src/orbit src/shizuku -name '*.java')
javac -nowarn -cp $ASM -d build/tool ferramentas/Desugar.java && java -cp $ASM:build/tool Desugar build/cls
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/cls
(cd build && aapt add base.apk classes.dex >/dev/null)
OUT=Kuro.apk
if [ -z "${SEM_LIBS:-}" ]; then cp -r lib build/ && (cd build && aapt add base.apk lib/*/*.so >/dev/null); else OUT=Kuro-teste.apk; fi
zipalign -f -p 4 build/base.apk build/aligned.apk
apksigner sign --ks chave.jks --ks-pass file:senha.txt --out $OUT build/aligned.apk
apksigner verify -v $OUT | grep -E "Verifies|v3 "; ls -la $OUT
