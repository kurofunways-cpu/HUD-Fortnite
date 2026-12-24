#!/bin/bash
# Gera os apps de teste. Só para o emulador; nunca vão para o celular.
set -e; cd "$(dirname "$0")"; rm -rf b; mkdir -p b/c apk
J=/usr/lib/android-sdk/platforms/android-23/android.jar; F=/usr/share/android-framework-res/framework-res.apk
javac -nowarn -source 8 -target 8 -bootclasspath $J -d b/c $(find src -name '*.java') 2>/dev/null; dalvik-exchange --dex --min-sdk-version=26 --output=b/classes.dex b/c
[ -f b/k ] || keytool -genkeypair -keystore b/k -storepass teste123 -keypass teste123 -alias t -keyalg RSA -validity 9000 -dname CN=cobaia 2>/dev/null
for n in normal primeira salto lento teimoso fixo; do
R=true; [ $n = fixo ] && R=false
cat > b/AndroidManifest.xml <<X
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="cobaia.$n" android:versionCode="1" android:versionName="1"><uses-sdk android:minSdkVersion="26" android:targetSdkVersion="33"/>
<application android:label="Cobaia $n" android:resizeableActivity="$R"><activity android:name="cobaia.Entrada" android:exported="true"><intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity>
<activity android:name="cobaia.Tela" android:launchMode="singleTask"/></application></manifest>
X
aapt package -f -M b/AndroidManifest.xml -I $F -F b/$n.apk; (cd b && aapt add $n.apk classes.dex >/dev/null); zipalign -f 4 b/$n.apk apk/$n.apk; apksigner sign --ks b/k --ks-pass pass:teste123 apk/$n.apk; rm -f apk/*.idsig; done; rm -rf b; ls -la apk
