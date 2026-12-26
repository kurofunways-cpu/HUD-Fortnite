package app.natampa;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Rect;
import android.hardware.input.InputManager;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.media.AudioAttributes;
import android.os.CombinedVibration;
import android.os.VibrationAttributes;
import android.os.Vibrator;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.util.Collections;

/** Tela única: o jogo roda numa WebView e recebe daqui o controle, a vibração e as atualizações. */
public final class Jogo extends Activity implements InputManager.InputDeviceListener, Updater.Out {
    static final String TAG = "NaTampa";
    private final Controle pad = new Controle();
    private WebView web;
    private InputManager inputs;
    private Vibrator phone;
    private volatile String edges = "0|0";
    private boolean started;
    private final Gravador gravador = new Gravador();
    private final Voz voz = new Voz();
    private String nova; // aviso de versão nova: repete quando o jogo reabre em outro estilo
    private static final String PAGINA = "file:///android_asset/index.html";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        inputs = (InputManager) getSystemService(Context.INPUT_SERVICE);
        phone = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true); // só na versão de teste
        web = new WebView(this);
        web.setBackgroundColor(0xFF14231C);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false); web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setFocusableInTouchMode(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100); s.setSupportZoom(false); s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Ponte(), "Nativo");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; } // nada sai do jogo
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                Log.w(TAG, "tela reiniciada, falha=" + d.didCrash());
                web = null; v.destroy(); recreate(); return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.i(TAG, m.message() + " (" + m.lineNumber() + ")"); return true; }
        });
        setContentView(web);
        web.setOnApplyWindowInsetsListener((v, in) -> { measure(in); return in; });
        web.addOnLayoutChangeListener((v, l, t, r, b, a, c, d, e) -> {
            // o polegar começa perto da beirada: não deixar virar gesto de voltar
            if (Build.VERSION.SDK_INT >= 29) { int h = Math.round(200 * getResources().getDisplayMetrics().density); v.setSystemGestureExclusionRects(Collections.singletonList(new Rect(0, Math.max(0, b - t - h), Math.round(48 * getResources().getDisplayMetrics().density), b - t))); }
        });
        hideBars();
        pad.changed(-3);
        web.loadUrl(PAGINA);
        web.requestFocus();
        if (Build.VERSION.SDK_INT >= 30) web.requestUnbufferedDispatch(InputDevice.SOURCE_CLASS_JOYSTICK); // analógico sem espera
    }

    private void measure(WindowInsets in) {
        if (Build.VERSION.SDK_INT < 28) return;
        DisplayCutout c = in.getDisplayCutout();
        float d = getResources().getDisplayMetrics().density;
        edges = c == null ? "0|0" : Math.round(c.getSafeInsetLeft() / d) + "|" + Math.round(c.getSafeInsetRight() / d);
        js("window.bordas&&bordas('" + edges + "')");
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getDecorView().getWindowInsetsController();
            if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
        } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private void js(String code) { if (web != null) web.evaluateJavascript(code, null); }

    @Override public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) { hideBars(); js("window.retomar&&retomar()"); } else { pad.release(); js("window.pausar&&pausar()"); }
    }
    @Override protected void onResume() {
        super.onResume();
        inputs.registerInputDeviceListener(this, null); pad.changed(-3);
        if (web != null) { web.onResume(); web.resumeTimers(); js("window.retomar&&retomar()"); }
    }
    @Override protected void onPause() {
        js("window.pausar&&pausar()"); gravador.para(); voz.para();
        inputs.unregisterInputDeviceListener(this); pad.release();
        if (web != null) web.onPause();
        super.onPause();
    }
    @Override protected void onDestroy() { voz.para(); if (web != null) { WebView w = web; web = null; w.destroy(); } super.onDestroy(); }

    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.voltar?voltar():false", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) { return pad.key(e) || super.dispatchKeyEvent(e); }
    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) { return pad.motion(e) || super.dispatchGenericMotionEvent(e); }
    @Override public void onInputDeviceAdded(int id) { pad.changed(-3); }
    @Override public void onInputDeviceChanged(int id) { pad.changed(-3); }
    @Override public void onInputDeviceRemoved(int id) { if (pad.changed(id)) js("window.pausar&&pausar(true)"); } // ficou sem controle no meio do jogo

    @Override public void say(String kind, String text) { if ("nova".equals(kind)) nova = text; js("window.novidade&&novidade(" + JSONObject.quote(kind) + "," + JSONObject.quote(text) + ")"); }

    private void som(String kind, String data) { runOnUiThread(() -> js("window.gravacao&&gravacao(" + JSONObject.quote(kind) + "," + JSONObject.quote(data) + ")")); }
    private void fala(String kind, String data) { runOnUiThread(() -> js("window.vozAqui&&vozAqui(" + JSONObject.quote(kind) + "," + JSONObject.quote(data) + ")")); }
    @Override public void onRequestPermissionsResult(int req, String[] p, int[] g) { if (req == Voz.PEDIDO) voz.respondeu(this, g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED, this::fala); if (req == Gravador.PEDIDO) gravador.respondeu(g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED, this::som); }

    static int code(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (PackageManager.NameNotFoundException e) { return 0; }
    }

    /** O que o jogo pode pedir ao Android. */
    private final class Ponte {
        @JavascriptInterface public String controle() { return pad.read(); }
        @JavascriptInterface public String bordas() { return edges; }
        @JavascriptInterface public String versao() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; }
        }
        @JavascriptInterface public void pronto() { runOnUiThread(() -> { if (!started) { started = true; Updater.check(Jogo.this, Jogo.this); } else if (nova != null) say("nova", nova); }); }
        /** Impressão deste celular: só serve para o banimento, e não diz quem é a pessoa. */
        @JavascriptInterface public String aparelho() {
            try {
                String id = android.provider.Settings.Secure.getString(getContentResolver(), android.provider.Settings.Secure.ANDROID_ID); if (id == null) return "";
                byte[] h = java.security.MessageDigest.getInstance("SHA-256").digest(("natampa|" + id).getBytes("UTF-8")); StringBuilder s = new StringBuilder(); for (byte b : h) s.append(Character.forDigit(b >> 4 & 15, 16)).append(Character.forDigit(b & 15, 16)); return s.toString();
            } catch (Exception e) { return ""; }
        }
        /** A senha da conta, para mostrar nos ajustes: fica só neste celular, cifrada com uma chave que não sai do Android. Vazio apaga. */
        @JavascriptInterface public void guarda(String texto) { Cofre.poe(Jogo.this, texto); }
        @JavascriptInterface public String guardada() { return Cofre.le(Jogo.this); }
        /** Convite do torneio: abre a lista de aplicativos para mandar. */
        @JavascriptInterface public void compartilhar(String texto) { runOnUiThread(() -> { try { startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texto), null)); } catch (Exception e) { /* sem aplicativo para mandar */ } }); }
        /** Trocar de estilo abre o jogo de novo, só com os arquivos do estilo escolhido. */
        @JavascriptInterface public void reabrir() { runOnUiThread(() -> { if (web != null) web.loadUrl(PAGINA); }); }
        @JavascriptInterface public void atualizar() { runOnUiThread(() -> Updater.update(Jogo.this, Jogo.this)); }
        @JavascriptInterface public int codigo() { return code(Jogo.this); }
        /** Pergunta ao servidor qual é a versão publicada: sem a mais nova, o online não abre. */
        @JavascriptInterface public void conferir() { Updater.ask(Jogo.this, Jogo.this); }
        @JavascriptInterface public void gravar(int ms) { runOnUiThread(() -> gravador.gravar(Jogo.this, ms, Jogo.this::som)); }
        /** Liga ou desliga o microfone da sala. */
        @JavascriptInterface public void voz(boolean sim) { runOnUiThread(() -> { if (sim) voz.liga(Jogo.this, Jogo.this::fala); else voz.para(); }); }
        @JavascriptInterface public void pararGravacao() { gravador.para(); }
        /** O controle conectado diz ter motor de vibração? */
        @JavascriptInterface public boolean motor() { return motorDo(InputDevice.getDevice(pad.device())); }
        /** onde: 1 celular, 2 controle, 3 os dois. Se pedir só o controle e o que está ligado não tiver motor, o celular vibra no lugar. */
        @JavascriptInterface public void vibrar(int ms, int force, int onde) {
            try {
                InputDevice d = InputDevice.getDevice(pad.device()); boolean tem = motorDo(d); int m = Math.max(12, Math.min(500, ms)), f = Math.max(1, Math.min(255, force));
                if ((onde & 2) != 0 && tem) {
                    if (Build.VERSION.SDK_INT >= 31) d.getVibratorManager().vibrate(CombinedVibration.createParallel(VibrationEffect.createOneShot(m, f))); else d.getVibrator().vibrate(VibrationEffect.createOneShot(m, f));
                }
                if (((onde & 1) != 0 || (d != null && !tem)) && phone != null && phone.hasVibrator()) celular(m, f);
            } catch (RuntimeException e) { Log.w(TAG, "vibrar", e); }
        }
    }

    private static boolean motorDo(InputDevice d) {
        if (d == null) return false;
        return Build.VERSION.SDK_INT >= 31 ? d.getVibratorManager().getVibratorIds().length > 0 : d.getVibrator().hasVibrator();
    }
    /** Motor do celular. Quem manda é a opção do jogo: usa a mesma prioridade do alarme, porque o Android corta a vibração comum com economia de bateria ou com a resposta ao toque desligada. */
    private void celular(int ms, int force) {
        VibrationEffect e = phone.hasAmplitudeControl() ? VibrationEffect.createOneShot(ms, force) : VibrationEffect.createOneShot(Math.max(30, Math.round(ms * (0.6f + force / 380f))), VibrationEffect.DEFAULT_AMPLITUDE);
        if (Build.VERSION.SDK_INT >= 33) phone.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM));
        else phone.vibrate(e, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
    }
}
