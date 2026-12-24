package app.bolha;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import org.json.JSONObject;

public class MainActivity extends Activity {
    private static MainActivity me;
    private WebView web;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        me = this;
        web = new WebView(this);
        web.setBackgroundColor(0xFF121317);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setTextZoom(100);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "App");
        setContentView(web);
        web.loadUrl("file:///android_asset/bolha/index.html");
    }

    @Override protected void onResume() { super.onResume(); refresh(); }

    @Override protected void onDestroy() { if (me == this) me = null; web.destroy(); super.onDestroy(); }

    static void refresh() {
        final MainActivity a = me;
        if (a == null) return;
        a.runOnUiThread(new Runnable() { public void run() { if (me == a) a.web.evaluateJavascript("window.refresh&&refresh()", null); } });
    }

    private void go(Intent i) {
        try { startActivity(i); } catch (Exception e) { App.me.log("tela", e); Toast.makeText(this, "Não consegui abrir essa tela no seu celular.", Toast.LENGTH_LONG).show(); }
    }

    private void begin() {
        if (!Settings.canDrawOverlays(this)) { overlay(); return; }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0 && !App.me.cfg().getBoolean("asked", false)) {
            App.me.cfg().edit().putBoolean("asked", true).apply();
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 5);
            return;
        }
        BubbleService.start(this);
        if (!free() && !App.me.cfg().getBoolean("askedBattery", false)) battery();
    }

    private boolean free() { return ((PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName()); }

    private void battery() {
        App.me.cfg().edit().putBoolean("askedBattery", true).apply();
        try { startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); }
        catch (Exception e) { go(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); }
    }

    private void overlay() { go(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))); }

    @Override public void onRequestPermissionsResult(int q, String[] p, int[] r) { if (q == 5) begin(); }

    public final class Bridge {
        @JavascriptInterface public String state() {
            try {
                String chosen = App.me.cfg().getString("mode", Win.AUTO), mode = Win.mode(chosen);
                return new JSONObject().put("on", BubbleService.live != null).put("overlay", Settings.canDrawOverlays(MainActivity.this)).put("sdk", Build.VERSION.SDK_INT)
                        .put("maker", Build.MANUFACTURER).put("samsung", Win.brand().contains("samsung")).put("chosen", chosen).put("mode", mode).put("ready", Win.ready(MainActivity.this, mode))
                        .put("size", App.me.cfg().getInt("size", 1)).put("ball", App.me.cfg().getInt("ball", 56)).put("boot", App.me.cfg().getBoolean("boot", false))
                        .put("usage", Keep.usage(MainActivity.this)).put("full", new org.json.JSONArray(new java.util.TreeSet<String>(App.me.cfg().getStringSet("cheia", new java.util.HashSet<String>()))))
                        .put("free", free()).put("exit", LastExit.describe(MainActivity.this))
                        .put("crash", App.me.logFile().exists()).toString();
            } catch (Exception e) { App.me.log("estado", e); return "{}"; }
        }

        @JavascriptInterface public void back() { runOnUiThread(new Runnable() { public void run() { app.kuro.Hub.home(MainActivity.this); } }); }
        @JavascriptInterface public void start() { runOnUiThread(new Runnable() { public void run() { begin(); } }); }
        @JavascriptInterface public void stop() { BubbleService.off(MainActivity.this); }
        @JavascriptInterface public void askUsage() { runOnUiThread(new Runnable() { public void run() {
            try { startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
            catch (Exception e) { go(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)); }
        } }); }
        @JavascriptInterface public void askBattery() { runOnUiThread(new Runnable() { public void run() { battery(); } }); }
        @JavascriptInterface public void askOverlay() { runOnUiThread(new Runnable() { public void run() { overlay(); } }); }
        @JavascriptInterface public void appInfo() { go(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
        @JavascriptInterface public void developer() { go(new Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS)); }
        @JavascriptInterface public void about() { go(new Intent(Settings.ACTION_DEVICE_INFO_SETTINGS)); }
        @JavascriptInterface public void setInt(String k, int v) { App.me.cfg().edit().putInt(k, v).apply(); if (k.equals("ball")) BubbleService.resize(); }
        @JavascriptInterface public void setBool(String k, boolean v) { App.me.cfg().edit().putBoolean(k, v).apply(); }
        @JavascriptInterface public void setMode(String v) { App.me.cfg().edit().putString("mode", v).apply(); }

        /** Testa com um app que todo celular tem. */
        @JavascriptInterface public void test() {
            runOnUiThread(new Runnable() { public void run() {
                Intent i = new Intent(Settings.ACTION_SETTINGS);
                android.content.ComponentName n = i.resolveActivity(getPackageManager());
                String pkg = n == null ? "com.android.settings" : n.getPackageName();
                BubbleService.open(MainActivity.this, pkg, "Configurações");
            } });
        }

        @JavascriptInterface public void copyReport() {
            runOnUiThread(new Runnable() { public void run() {
                String t = "Kuro, abrir em janela | " + App.device() + " | modo " + App.me.cfg().getString("mode", Win.AUTO) + " > " + Win.mode(App.me.cfg().getString("mode", Win.AUTO)) + " | janela livre " + Win.ready(MainActivity.this, Win.ANDROID) + " | bateria " + (free() ? "livre" : "limitada") + " | último fechamento " + LastExit.describe(MainActivity.this) + " | uso " + Keep.usage(MainActivity.this) + "\n" + App.me.cfg().getString("aberturas", "") + "\n";
                try {
                    if (App.me.logFile().exists()) {
                        java.io.FileInputStream in = new java.io.FileInputStream(App.me.logFile());
                        byte[] b = new byte[8000];
                        int n = in.read(b);
                        in.close();
                        t += new String(b, 0, Math.max(0, n), "UTF-8");
                        App.me.logFile().delete();
                    }
                } catch (Exception ignored) { }
                ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Kuro", t));
                Toast.makeText(MainActivity.this, "Copiado. Cole na conversa com o Claude.", Toast.LENGTH_LONG).show();
                refresh();
            } });
        }
    }
}
