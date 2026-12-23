package app.manhwavoz;

import android.annotation.SuppressLint;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;

/** Leitor de texto: roda o modelo de OCR dentro de um WebView invisível, sem internet. */
final class Ocr {
    interface Listener { void onReady(); void onText(int id, String json); void onFail(String msg); }

    private static final String BASE = "https://ocr.local/";
    private final Context ctx;
    private final Listener out;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private volatile byte[] frame;
    private volatile int frameId;
    volatile boolean ready;
    WebView web;

    Ocr(Context c, Listener l) { ctx = c; out = l; }

    @SuppressLint("SetJavaScriptEnabled")
    void start() {
        ready = false;
        web = new WebView(ctx);
        web.getSettings().setJavaScriptEnabled(true);
        web.addJavascriptInterface(new Bridge(), "Host");
        Api.rendererImportant(web);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (!u.startsWith(BASE)) return none();
                String p = r.getUrl().getPath().substring(1);
                if (p.equals("frame")) {
                    byte[] f = frame;
                    return f == null ? none() : new WebResourceResponse("application/octet-stream", null, new ByteArrayInputStream(f));
                }
                try {
                    String m = p.endsWith(".js") ? "text/javascript" : p.endsWith(".html") ? "text/html" : p.endsWith(".wasm") ? "application/wasm" : "application/octet-stream";
                    return new WebResourceResponse(m, m.startsWith("text") ? "utf-8" : null, ctx.getAssets().open("ocr/" + p));
                } catch (IOException e) { return none(); }
            }

            // Android 8+: se o processo do WebView cair, recomeça em vez de derrubar o app.
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                stop();
                out.onFail("renderer");
                return true;
            }
        });
        web.loadUrl(BASE + "index.html");
    }

    private static WebResourceResponse none() {
        WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
        r.setStatusCodeAndReasonPhrase(404, "Not Found");
        return r;
    }

    void read(final int id, byte[] rgba, final int w, final int h) {
        frame = rgba; frameId = id;
        ui.post(new Runnable() { public void run() {
            if (web != null) web.evaluateJavascript("readFrame(" + id + "," + w + "," + h + ")", null);
        } });
    }

    void stop() {
        ready = false;
        WebView w = web;
        web = null;
        frame = null;
        if (w == null) return;
        try {
            if (w.getParent() != null) ((android.view.ViewGroup) w.getParent()).removeView(w);
            w.destroy();
        } catch (Exception e) { App.me.log("ocr stop", e); }
    }

    public final class Bridge {
        @JavascriptInterface public void ready(int workers) { ready = true; out.onReady(); }
        @JavascriptInterface public void result(int id, String json) { out.onText(id, json); }
        @JavascriptInterface public void fail(String m) { out.onFail(m); }
    }
}
