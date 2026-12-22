package app.manhwavoz;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import org.json.JSONObject;

/** Tela principal (a interface está em assets/ui/index.html). */
public class MainActivity extends Activity {
    static volatile boolean visible;
    private static MainActivity me;
    private WebView web;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        me = this;
        App.me.voice();
        web = new WebView(this);
        web.setBackgroundColor(0xFF121317);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setTextZoom(100);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "App");
        setContentView(web);
        web.loadUrl("file:///android_asset/ui/index.html");
        new Thread() { public void run() { App.me.dict(); } }.start();
    }

    @Override protected void onResume() {
        super.onResume();
        visible = true;
        AssistService.appVisible(true);
        refresh();
        App.me.voice().work(false); // tenta de novo se antes faltava Wi-Fi
    }

    @Override protected void onPause() {
        visible = false;
        AssistService.appVisible(false);
        super.onPause();
    }

    @Override protected void onDestroy() {
        if (me == this) me = null;
        web.destroy();
        super.onDestroy();
    }

    static void refreshVoice() { js("window.voicePct&&voicePct(" + App.me.voice().percent + ")"); }

    static void refresh() { js("window.refresh&&refresh()"); }

    private static void js(final String s) {
        final MainActivity a = me;
        if (a == null) return;
        a.runOnUiThread(new Runnable() { public void run() { if (me == a) a.web.evaluateJavascript(s, null); } });
    }

    private void open(Intent i) {
        try { startActivity(i); } catch (Exception e) { App.me.log("abrir", e); Toast.makeText(this, "Não consegui abrir essa tela no seu celular.", Toast.LENGTH_LONG).show(); }
    }

    private void begin() {
        if (!Settings.canDrawOverlays(this)) { askOverlay(); return; }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0 && !App.me.store().cfg.getBoolean("askedNote", false)) {
            App.me.store().cfg.edit().putBoolean("askedNote", true).apply();
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 5);
            return;
        }
        try { startActivityForResult(Api.captureIntent((MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE)), 6); }
        catch (Exception e) { App.me.log("captura", e); Toast.makeText(this, "Este celular não permite ler a tela.", Toast.LENGTH_LONG).show(); }
    }

    private void askOverlay() { open(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))); }

    @Override public void onRequestPermissionsResult(int q, String[] p, int[] r) { if (q == 5) begin(); }

    @Override protected void onActivityResult(int q, int r, Intent data) {
        if (q != 6) return;
        if (r != RESULT_OK || data == null) { js("window.toast&&toast('Você precisa tocar em “Começar” na janela do Android para eu poder ler a tela.')"); return; }
        try { Api.startFg(this, new Intent(this, AssistService.class).setAction("start").putExtra("code", r).putExtra("data", data)); }
        catch (Exception e) { App.me.log("servico", e); }
        web.postDelayed(new Runnable() { public void run() { refresh(); } }, 500);
    }

    public final class Bridge {
        @JavascriptInterface public String state() {
            try {
                Store s = App.me.store();
                JSONObject o = new JSONObject();
                o.put("on", AssistService.live != null).put("paused", AssistService.isPaused()).put("overlay", Settings.canDrawOverlays(MainActivity.this));
                o.put("sdk", Build.VERSION.SDK_INT).put("version", Api.versionName(MainActivity.this)).put("vstate", App.me.voice().state).put("vpct", App.me.voice().percent).put("verr", App.me.voice().error).put("voice", App.me.voice().voice()).put("voices", Voice.count()).put("error", AssistService.error);
                o.put("hide", s.hideTop()).put("rate", (double) s.rate()).put("read", s.read()).put("top", s.barTop()).put("onlyNew", s.onlyNew()).put("onScreen", s.onScreen());
                o.put("crash", App.me.logFile().exists());
                return o.toString();
            } catch (Exception e) { App.me.log("estado", e); return "{}"; }
        }

        @JavascriptInterface public String words() { return App.me.store().list(App.me.dict()); }

        @JavascriptInterface public String find(String w) {
            try {
                Dict.Entry e = App.me.dict().lookup(w);
                return e == null ? "" : new JSONObject().put("w", e.word).put("say", e.say).put("ipa", e.ipa).put("t", e.trans).put("k", App.me.store().isKnown(e.word)).toString();
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface public void start() { runOnUiThread(new Runnable() { public void run() { begin(); } }); }

        @JavascriptInterface public void stop() { startService(new Intent(MainActivity.this, AssistService.class).setAction(AssistService.STOP)); }

        @JavascriptInterface public void overlay() { runOnUiThread(new Runnable() { public void run() { askOverlay(); } }); }

        @JavascriptInterface public void appInfo() { open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }

        @JavascriptInterface public void getVoice() { App.me.voice().work(true); }

        @JavascriptInterface public void check() {
            Updater.check(MainActivity.this, new Updater.Out() { public void say(String st, String m) { js("window.onNew&&onNew(" + JSONObject.quote(m) + ")"); } });
        }

        @JavascriptInterface public void setVoice(int n) {
            App.me.voice().choose(n);
            App.me.voice().say("Although I was weak, I never gave up.", App.me.store().rate());
        }

        @JavascriptInterface public void speak(String t, boolean slow) { App.me.voice().say(Page.speakable(t), slow ? 0.55f : App.me.store().rate()); }

        @JavascriptInterface public void known(String w, boolean k) { App.me.store().setKnown(w, k); }

        @JavascriptInterface public void clearWords() { App.me.store().clear(); }

        @JavascriptInterface public void setInt(String k, int v) { App.me.store().cfg.edit().putInt(k, v).apply(); }

        @JavascriptInterface public void setNum(String k, double v) { App.me.store().cfg.edit().putFloat(k, (float) v).apply(); }

        @JavascriptInterface public void setBool(String k, boolean v) { App.me.store().cfg.edit().putBoolean(k, v).apply(); }

        @JavascriptInterface public void setText(String k, String v) { App.me.store().cfg.edit().putString(k, v).apply(); }

        @JavascriptInterface public void update() {
            Updater.run(MainActivity.this, new Updater.Out() {
                public void say(String st, String m) { js("window.onUpdate&&onUpdate(" + JSONObject.quote(st) + "," + JSONObject.quote(m) + ")"); }
            });
        }

        /** Texto das últimas leituras (sem imagens), para mostrar um erro. */
        @JavascriptInterface public int copyLog() {
            final StringBuilder b = new StringBuilder("ManhwaVoz " + Api.versionName(MainActivity.this) + " | Android " + Build.VERSION.SDK_INT + " | " + Build.MANUFACTURER + " " + Build.MODEL
                    + " | voz " + App.me.store().cfg.getFloat("voiceLoad", 0) + " | leitor " + (App.me.store().cfg.getInt("fastBad", 0) == Api.versionCode(MainActivity.this) ? "reserva" : "rapido") + "\n");
            final int n;
            synchronized (AssistService.LOG) { n = AssistService.LOG.size(); for (String s : AssistService.LOG) b.append(s.replace('\n', ' ')).append('\n'); }
            runOnUiThread(new Runnable() { public void run() { ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("ManhwaVoz", b.toString())); } });
            return n;
        }

        @JavascriptInterface public void copyCrash() {
            runOnUiThread(new Runnable() { public void run() {
                try {
                    String t = new String(Dict.readAll(new java.io.FileInputStream(App.me.logFile())), "UTF-8");
                    ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("ManhwaVoz", t));
                    App.me.logFile().delete();
                    Toast.makeText(MainActivity.this, "Copiado. Cole na conversa com o Claude.", Toast.LENGTH_LONG).show();
                } catch (Exception e) { Toast.makeText(MainActivity.this, "Não consegui copiar.", Toast.LENGTH_LONG).show(); }
                refresh();
            } });
        }
    }
}
