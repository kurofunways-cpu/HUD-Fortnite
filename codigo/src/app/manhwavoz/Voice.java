package app.manhwavoz;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.os.Handler;
import android.os.Looper;

import java.io.File;
import java.io.IOException;

/** As vozes do app: neurais, geradas no próprio celular. Baixa uma vez e funciona sem internet. */
final class Voice {
    interface Listener { void onSpoken(int id); void onWord(int id, int start, int end); }

    /** Estados: abrindo, pronta, precisa baixar (espera um toque), baixando, falhou. */
    static final int LOADING = 0, OK = 1, NEED = 2, GETTING = 3, BAD = 4;

    /** Mesma ordem e numeração do áudio de amostras. */
    private static final int[] SIDS = {4, 0, 3, 6, 7, 8};

    private final Context ctx;
    private final File dir, part;
    private NeuralVoice out;
    private Synth synth;
    private String pending;
    private float pendingRate = 1f;
    volatile int state = LOADING, percent;
    volatile String error = "";
    volatile Listener listener;
    private volatile boolean busy;
    // avisos saem por aqui, nunca de dentro das travas da voz: evita que voz e fila de balões esperem uma pela outra
    private final Handler events = new Handler(Looper.getMainLooper());

    Voice(Context c) {
        ctx = c;
        dir = new File(c.getFilesDir(), "voz3");
        part = new File(c.getFilesDir(), "voz3.baixando");
        work(false);
    }

    private SharedPreferences cfg() { return App.me.store().cfg; }

    /** Prepara a voz: baixa se faltar (sozinho só no Wi-Fi) e abre. */
    synchronized void work(final boolean asked) {
        if (busy || state == OK || (state == BAD && !asked)) return;
        if (asked) cfg().edit().remove("voiceBad").remove("voiceTry").apply();
        busy = true;
        state = LOADING;
        error = "";
        new Thread("voz-preparar") { @Override public void run() {
            try {
                if (!VoicePack.ready(dir)) {
                    if (!asked && !freeNet()) { set(NEED); return; }
                    set(GETTING);
                    get();
                    set(LOADING);
                }
                open();
            } catch (Throwable e) {
                App.me.log("voz", e);
                error = state == GETTING ? "O download da voz parou. Confira a internet e o espaço livre e tente de novo." : "A voz não abriu neste celular. Toque em Copiar relatório e me mande.";
                set(BAD);
            } finally { busy = false; }
        } }.start();
    }

    private void set(int s) { state = s; MainActivity.refresh(); }

    /** Rede sem cobrança por dados (Wi-Fi comum). */
    private boolean freeNet() {
        try {
            ConnectivityManager m = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkInfo n = m.getActiveNetworkInfo();
            return n != null && n.isConnected() && !m.isActiveNetworkMetered();
        } catch (Exception e) { return false; }
    }

    private void get() throws IOException {
        if (ctx.getFilesDir().getUsableSpace() < 330L * 1000 * 1000) throw new IOException("pouco espaço");
        VoicePack.Progress p = new VoicePack.Progress() {
            public void at(int v) { if (v != percent) { percent = v; MainActivity.refreshVoice(); } }
            public boolean cancelled() { return false; }
        };
        VoicePack.fetch(VoicePack.URL, part, VoicePack.SIZE, p);
        try { VoicePack.unpack(part, dir, p); } finally { part.delete(); }
    }

    private void open() {
        SharedPreferences c = cfg();
        int v = Api.versionCode(ctx), tries = c.getInt("voiceTry", 0);
        // se abrir a voz derrubou o app três vezes seguidas, não insiste nesta versão
        if (tries >= 3) c.edit().putInt("voiceBad", v).putInt("voiceTry", 0).commit();
        if (c.getInt("voiceBad", 0) == v) throw new IllegalStateException("a voz fechou o app ao abrir");
        c.edit().putInt("voiceTry", tries + 1).commit();
        System.loadLibrary("onnxruntime");
        System.loadLibrary("sherpa-onnx-jni");
        int cores = Runtime.getRuntime().availableProcessors();
        final Synth s = new Synth(dir, cores >= 8 ? 4 : cores >= 4 ? 3 : 2);
        s.sid = SIDS[voice() - 1];
        s.make("Hello.", 1f);
        long t = System.nanoTime();
        short[] a = s.make("I never gave up my revenge.", 1f); // aquece e mede a velocidade deste celular
        double load = (System.nanoTime() - t) / 1e9 / Math.max(0.5, a.length / (double) s.rate);
        s.steps = load > 0.8 ? 4 : 5;
        c.edit().putInt("voiceTry", 0).putFloat("voiceLoad", (float) load).commit();
        NeuralVoice n = new NeuralVoice(s, App.me.dict(), new Speaker(s.rate), new NeuralVoice.Events() {
            public void done(String id) {
                if (!id.startsWith("auto:")) return;
                final int n = Integer.parseInt(id.substring(5));
                events.post(new Runnable() { public void run() { Listener l = listener; if (l != null) l.onSpoken(n); } });
            }
            public void word(String id, final int a, final int b) {
                if (!id.startsWith("auto:")) return;
                final int n = Integer.parseInt(id.substring(5));
                events.post(new Runnable() { public void run() { Listener l = listener; if (l != null) l.onWord(n, a, b); } });
            }
            public void error(String w, Throwable e) { App.me.log(w, e); }
        });
        String say;
        synchronized (this) { synth = s; out = n; say = pending; pending = null; state = OK; }
        if (say != null) say(say, pendingRate);
        MainActivity.refresh();
    }

    int voice() { return Math.max(1, Math.min(SIDS.length, cfg().getInt("voice6", 1))); }

    static int count() { return SIDS.length; }

    synchronized void choose(int n) {
        cfg().edit().putInt("voice6", n).apply();
        if (synth != null) synth.sid = SIDS[voice() - 1];
    }

    private static float speed(float r) { return Math.max(0.7f, Math.min(1.4f, r)); }

    /** Pedido da pessoa: interrompe o que estiver falando. */
    synchronized void say(String t, float rate) {
        if (t == null || t.isEmpty()) return;
        if (state != OK) { pending = t; pendingRate = rate; return; }
        out.speak("tap", t, speed(rate), true);
    }

    /** Leitura automática. Falso se a voz ainda não está pronta. */
    synchronized boolean auto(int id, String t, float rate) {
        if (state != OK) return false;
        out.speak("auto:" + id, t, speed(rate), false);
        return true;
    }

    synchronized void cancel(int id) { if (state == OK) out.cancel("auto:" + id); }

    synchronized void stop() { pending = null; if (state == OK) out.stop(); }

    /** Frase curta para a barra enquanto a voz não está pronta. */
    String message() {
        return state == GETTING ? "Baixando a voz… " + percent + "%" : state == NEED ? "Falta baixar a voz: abra o ManhwaVoz" : state == BAD ? "A voz falhou: abra o ManhwaVoz" : "Abrindo a voz…";
    }

    /** Alto-falante do celular. */
    private static final class Speaker implements NeuralVoice.Sink {
        private final int rate;
        private int frames;
        private AudioTrack t;
        private boolean dead;

        Speaker(int r) {
            rate = r;
            int min = AudioTrack.getMinBufferSize(r, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
            frames = Math.max(min / 2, r / 8);
            open();
        }

        private void open() {
            t = new AudioTrack(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build(),
                    new AudioFormat.Builder().setSampleRate(rate).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).setEncoding(AudioFormat.ENCODING_PCM_16BIT).build(),
                    frames * 2, AudioTrack.MODE_STREAM, 0);
            if (t.getState() != AudioTrack.STATE_INITIALIZED) throw new IllegalStateException("som");
            frames = Math.max(frames, t.getBufferSizeInFrames()); // alguns celulares dão um buffer maior que o pedido
            dead = false;
        }

        public int buffer() { return frames; }

        public void restart() {
            if (dead) { try { t.release(); } catch (Exception ignored) { } open(); }
            t.pause();
            t.flush();
            t.play();
        }

        public void write(short[] d, int from, int n) {
            while (n > 0) {
                int k = t.write(d, from, n);
                if (k < 0) { dead = true; throw new IllegalStateException("som " + k); } // fone trocado, por exemplo
                if (k == 0) return;
                from += k;
                n -= k;
            }
        }

        public void cut() { t.pause(); t.flush(); }
        public void close() { t.release(); }
    }
}
