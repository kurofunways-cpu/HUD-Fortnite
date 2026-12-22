package app.manhwavoz;

import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Voz em inglês (motor de voz do próprio celular). */
final class Voice implements TextToSpeech.OnInitListener {
    interface Listener { void onSpoken(int id); void onWord(int id, int start, int end); }

    static final String GOOGLE = "com.google.android.tts";
    static final int OK = 1, NO_ENGINE = 2, NO_ENGLISH = 3;
    private final Context ctx;
    private TextToSpeech tts;
    volatile int state = 0;
    volatile Listener listener;
    private String pending;
    private float pendingRate = 1f;
    private long lastWarn;
    private volatile long netBad; // voz online falhou: usa a do celular por um tempo
    private volatile List<android.speech.tts.Voice> all = new ArrayList<android.speech.tts.Voice>();
    private volatile android.speech.tts.Voice local, chosen;

    Voice(Context c) { ctx = c; tts = open(); }

    /** Usa o app de voz escolhido (Google no começo); se ele não existir, o Android usa o padrão do celular. */
    private TextToSpeech open() { return new TextToSpeech(ctx, this, App.me.store().engine()); }

    synchronized void useEngine(String pkg) {
        App.me.store().cfg.edit().putString("engine", pkg).putString("voice", "").apply();
        try { tts.shutdown(); } catch (Exception ignored) { }
        state = 0;
        ranges = false;
        chosen = local = null;
        all = new ArrayList<android.speech.tts.Voice>();
        pending = "Although I was weak, I never gave up.";
        pendingRate = App.me.store().rate();
        tts = open();
    }

    /** Apps de voz instalados no celular. */
    String engines() {
        JSONArray a = new JSONArray();
        try {
            String on = App.me.store().engine();
            for (TextToSpeech.EngineInfo e : tts.getEngines())
                a.put(new JSONObject().put("n", e.name).put("t", e.label == null || e.label.isEmpty() ? e.name : e.label).put("on", e.name.equals(on)));
        } catch (Exception e) { App.me.log("motores", e); }
        return a.toString();
    }

    @Override public synchronized void onInit(int status) {
        if (status != TextToSpeech.SUCCESS || tts == null) { state = NO_ENGINE; return; }
        try {
            int r = tts.setLanguage(Locale.US);
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) r = tts.setLanguage(Locale.UK);
            state = r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED ? NO_ENGLISH : OK;
            if (state == OK) loadVoices();
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String u) { guess(u); }
                @Override public void onDone(String u) { end(u); }
                @Override public void onError(String u) { end(u); }
                @Override public void onError(String u, int code) {
                    if (code == TextToSpeech.ERROR_NETWORK || code == TextToSpeech.ERROR_NETWORK_TIMEOUT) netBad = System.currentTimeMillis() + 60000;
                    end(u);
                }
                @Override public void onStop(String u, boolean interrupted) { end(u); }
                // Android 8+: avisa qual palavra está sendo falada
                public void onRangeStart(String u, int start, int e, int frame) {
                    ranges = true;
                    Listener l = listener;
                    if (l != null && u != null && u.startsWith("auto:")) l.onWord(Integer.parseInt(u.substring(5)), start, e);
                }
            });
        } catch (Exception e) { state = NO_ENGLISH; App.me.log("voz", e); }
        if (state == OK && pending != null) say(pending, pendingRate);
        pending = null;
    }

    /** Vozes em inglês do celular, da mais natural para a mais simples. */
    private void loadVoices() {
        List<android.speech.tts.Voice> l = new ArrayList<android.speech.tts.Voice>();
        java.util.Set<android.speech.tts.Voice> vs = tts.getVoices();
        if (vs != null) for (android.speech.tts.Voice v : vs) {
            if (v == null || v.getLocale() == null || !"en".equals(v.getLocale().getLanguage())) continue;
            if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
            String c = v.getLocale().getCountry();
            if (c.equals("US") || c.equals("GB") || !GOOGLE.equals(App.me.store().engine())) l.add(v);
        }
        Collections.sort(l, new Comparator<android.speech.tts.Voice>() {
            public int compare(android.speech.tts.Voice a, android.speech.tts.Voice b) { int d = score(b) - score(a); return d != 0 ? d : a.getName().compareTo(b.getName()); }
        });
        all = l;
        local = null;
        for (android.speech.tts.Voice v : l) if (local == null && !v.isNetworkConnectionRequired()) local = v;
        choose(App.me.store().voiceName());
    }

    private static int score(android.speech.tts.Voice v) {
        String n = v.getName();
        return v.getQuality() + ("US".equals(v.getLocale().getCountry()) ? 1000 : 0) + (n.contains("-x-") ? 60 : 0) - (n.endsWith("-language") ? 80 : 0);
    }

    void choose(String name) {
        android.speech.tts.Voice c = null;
        for (android.speech.tts.Voice v : all) if (v.getName().equals(name)) c = v;
        chosen = c;
        netBad = 0;
    }

    /** Lista para a tela de ajustes. */
    String list() {
        JSONArray a = new JSONArray();
        android.speech.tts.Voice c = chosen != null ? chosen : local;
        int us = 0, gb = 0;
        try {
            for (android.speech.tts.Voice v : all) {
                boolean u = "US".equals(v.getLocale().getCountry());
                boolean google = GOOGLE.equals(App.me.store().engine());
                a.put(new JSONObject().put("n", v.getName()).put("t", !google ? v.getName().replace('_', ' ') : u ? "Americana " + ++us : "Britânica " + ++gb).put("net", v.isNetworkConnectionRequired()).put("on", v == c));
            }
        } catch (Exception e) { App.me.log("vozes", e); }
        return a.toString();
    }

    private volatile boolean ranges; // o motor avisa qual palavra está falando?
    private final Map<String, String> texts = new ConcurrentHashMap<String, String>();
    private final Handler clock = new Handler(Looper.getMainLooper());
    private volatile String playing = "";
    private float lastRate = 1f;

    /** Motores que não avisam a palavra atual: estima pelo tamanho de cada uma. */
    private void guess(final String u) {
        playing = u == null ? "" : u;
        final String t = u == null ? null : texts.get(u);
        if (ranges || t == null || !u.startsWith("auto:")) return;
        float at = 120;
        for (int i = 0; i < t.length(); ) {
            while (i < t.length() && t.charAt(i) == ' ') i++;
            final int s = i;
            while (i < t.length() && t.charAt(i) != ' ') i++;
            if (i == s) continue;
            final int e = i;
            clock.postDelayed(new Runnable() { public void run() {
                Listener l = listener;
                if (l != null && !ranges && u.equals(playing)) l.onWord(Integer.parseInt(u.substring(5)), s, e);
            } }, (long) at);
            char c = t.charAt(i - 1);
            at += ((e - s) * 58 + 60 + (c == '.' || c == '!' || c == '?' ? 330 : c == ',' ? 150 : 0)) / lastRate;
        }
    }

    private void end(String u) {
        if (u != null) texts.remove(u);
        if (u != null && u.equals(playing)) playing = "";
        Listener l = listener;
        if (l != null && u != null && u.startsWith("auto:")) l.onSpoken(Integer.parseInt(u.substring(5)));
    }

    /** Pedido da pessoa: interrompe o que estiver falando. */
    synchronized void say(String t, float rate) {
        if (t == null || t.isEmpty()) return;
        if (state == 0) { pending = t; pendingRate = rate; return; }
        speak(t, rate, TextToSpeech.QUEUE_FLUSH, "tap");
    }

    /** Leitura automática: um balão por vez. Falso se não deu para falar. */
    synchronized boolean auto(int id, String t, float rate) {
        if (state != OK) { if (state != 0) warn(); return false; }
        return speak(t, rate, TextToSpeech.QUEUE_ADD, "auto:" + id);
    }

    private boolean speak(String t, float rate, int mode, String id) {
        if (state != OK) { warn(); return false; }
        try {
            android.speech.tts.Voice v = chosen;
            if (v == null || (v.isNetworkConnectionRequired() && System.currentTimeMillis() < netBad)) v = local;
            if (v != null) tts.setVoice(v);
            tts.setSpeechRate(rate);
            lastRate = rate;
            if (id.startsWith("auto:")) texts.put(id, t); else playing = "";
            int max = TextToSpeech.getMaxSpeechInputLength() - 10;
            return tts.speak(t.length() > max ? t.substring(0, max) : t, mode, null, id) == TextToSpeech.SUCCESS;
        } catch (Exception e) { App.me.log("voz", e); return false; }
    }

    synchronized void stop() { if (state == OK) try { tts.stop(); } catch (Exception ignored) { } }

    /** Avisa (no máximo a cada 30 s) e tenta de novo: a voz pode ter sido instalada depois. */
    private void warn() {
        long now = System.currentTimeMillis();
        if (now - lastWarn < 30000) return;
        lastWarn = now;
        final String m = state == NO_ENGINE ? "Nenhum motor de voz no celular. Instale o app “Speech Services by Google”."
                : "Falta a voz em inglês. Abra o ManhwaVoz para baixar.";
        new Handler(Looper.getMainLooper()).post(new Runnable() { public void run() { Toast.makeText(ctx, m, Toast.LENGTH_LONG).show(); } });
        try { tts.shutdown(); } catch (Exception ignored) { }
        state = 0;
        tts = open();
    }

    static Intent installIntent() {
        return new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA).setPackage(GOOGLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }
}
