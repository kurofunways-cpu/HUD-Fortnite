package app.manhwavoz;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.util.DisplayMetrics;
import android.widget.Toast;

import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;

/** Observa a tela, percebe quando ela rola, lê o texto e atualiza as palavras. */
public class AssistService extends Service implements Overlay.Host, Ocr.Listener, Voice.Listener {
    static final String STOP = "stop", PAUSE = "pause", CONFIG = "config";
    static volatile AssistService live;
    static volatile String error = "";

    private static final int GX = 36, GY = 64, NOTE = 7;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private HandlerThread thread;
    private Handler bg;
    private MediaProjection projection;
    private VirtualDisplay display;
    private ImageReader reader;
    private Overlay overlay;
    private Ocr ocr;
    private Dict dict;
    private Store store;
    private volatile boolean paused, stopping;

    // usados só na thread "bg"
    private Image held;
    private boolean fresh;
    private int fw, fh;
    private float scale = 1;
    private int[] prevSig, ocrSig;
    private long lastMove, lastOcr, blackSince;
    private boolean busy, warnedBlack;
    private int lastMax = 255;
    private int nextId = 1, busyId, fails;
    private boolean busyForced;
    private long doneAt;
    private HandlerThread readThread;
    private Handler rd;
    private volatile NativeOcr fast; // leitor nativo; nulo = usa o do WebView
    private volatile boolean force;
    private volatile List<Rect> masks = new ArrayList<Rect>();
    private volatile Page page;
    private final HashSet<String> freshWords = new HashSet<String>(); // novas nesta sessão que ainda contam como "novas"
    private final HashSet<String> spoken = new HashSet<String>();
    private float seeTop, seeBottom; // faixa da página que não estava coberta pela barra na última leitura
    // rolagem acompanhada quadro a quadro, sem esperar o leitor
    private int[] lastRows;
    private float moved, sentMoved;
    private int epoch, sentEpoch, fedEpoch = -1;
    private boolean stillFed;
    private float sentTop, sentBottom;
    /** Últimas leituras, para o usuário copiar e me mostrar um erro. */
    static final java.util.LinkedHashSet<String> LOG = new java.util.LinkedHashSet<String>();

    static void note(String s) {
        synchronized (LOG) {
            if (!LOG.add(s)) return;
            if (LOG.size() > 80) { java.util.Iterator<String> i = LOG.iterator(); i.next(); i.remove(); }
        }
    }

    private final Narrator narrator = new Narrator(new Narrator.Out() {
        public void speak(final int id, final String text) {
            note("FALOU  " + text);
            if (App.me.voice().auto(id, text, store.rate()) || bg == null) return;
            // voz ainda ligando: tenta de novo daqui a pouco; sem voz: descarta e segue
            bg.postDelayed(new Runnable() { public void run() {
                if (stopping || narrator().speaking(id) == null) return;
                if (App.me.voice().state == Voice.LOADING) speak(id, text); else narrator().done(id, SystemClock.uptimeMillis());
            } }, 250);
        }
        public void cancel(int id) { App.me.voice().cancel(id); }
        public void silence() { App.me.voice().stop(); }
        public void idle() { live(null, ""); }
    });

    private Narrator narrator() { return narrator; }

    private void live(final String w, final String say) {
        ui.post(new Runnable() { public void run() { if (overlay != null && !stopping) overlay.speaking(w, say); } });
    }

    @Override public void onSpoken(int id) { narrator.done(id, SystemClock.uptimeMillis()); }

    @Override public void onWord(int id, int start, int end) {
        String t = narrator.speaking(id);
        narrator.progress(id, start); // para continuar daqui se a fala for interrompida
        if (t == null || dict == null || start < 0 || end > t.length() || start >= end) return;
        String w = t.substring(start, end).trim();
        Dict.Entry e = dict.lookup(w);
        if (e != null) live(w, e.say);
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent in, int flags, int startId) {
        String a = in == null ? STOP : in.getAction();
        if (STOP.equals(a)) { finish(null); return START_NOT_STICKY; }
        if (PAUSE.equals(a)) { onPause(); return START_NOT_STICKY; }
        if ("visible".equals(a) || "hidden".equals(a)) { // outra tela do Kuro está na frente: não ler
            front("visible".equals(a));
            if (projection == null) stopSelf(startId);
            return START_NOT_STICKY;
        }
        if (projection != null) return START_NOT_STICKY;
        try {
            Api.channel(this, "assistente", "Assistente ligado");
            Api.foreground(this, NOTE, note());
            begin(in.getIntExtra("code", Activity.RESULT_CANCELED), (Intent) in.getParcelableExtra("data"));
        } catch (Exception e) {
            App.me.log("inicio", e);
            finish("Não consegui ligar o assistente. Tente de novo.");
        }
        return START_NOT_STICKY;
    }

    private void begin(int code, Intent data) {
        live = this;
        error = "";
        store = App.me.store();
        App.me.voice().listener = this;
        thread = new HandlerThread("tela");
        thread.start();
        bg = new Handler(thread.getLooper());
        bg.post(new Runnable() { public void run() { dict = App.me.dict(); } });

        projection = ((MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE)).getMediaProjection(code, data);
        if (projection == null) throw new IllegalStateException("sem projeção");
        projection.registerCallback(new MediaProjection.Callback() {
            @Override public void onStop() {
                if (!stopping) finish("A leitura da tela foi encerrada pelo celular. Abra o Kuro para ativar de novo.");
            }
        }, ui);

        overlay = new Overlay(this, this, store);
        overlay.showBubble();
        overlay.bubbleState(false, true, 0);
        overlay.showStrip(store.cfg.getBoolean("strip", true));
        overlay.status("Preparando o leitor…");
        ocr = new Ocr(this, this);
        readThread = new HandlerThread("leitor", -8);
        readThread.start();
        rd = new Handler(readThread.getLooper());
        rd.post(new Runnable() { public void run() {
            final NativeOcr n = openFast();
            if (n != null) { fast = n; onReady(); }
            else ui.post(new Runnable() { public void run() {
                if (stopping) return;
                ocr.start();
                overlay.attachEngine(ocr.web);
            } });
        } });
        if (MainActivity.visible) overlay.hideAll(true);

        bg.post(new Runnable() { public void run() { setupCapture(); } });
        bg.postDelayed(tick, 400);
        ui.postDelayed(maskJob, 100);
    }

    /**
     * Abre o leitor nativo. Se ele derrubar o app duas vezes seguidas ao abrir, ou der erro,
     * esta versão passa a usar o leitor do WebView.
     */
    private NativeOcr openFast() {
        android.content.SharedPreferences c = store.cfg;
        int v = Api.versionCode(this), tries = c.getInt("fastTry", 0);
        if (c.getInt("fastBad", 0) == v) return null;
        if (tries >= 2) { c.edit().putInt("fastBad", v).putInt("fastTry", 0).commit(); return null; }
        c.edit().putInt("fastTry", tries + 1).commit();
        NativeOcr n = null;
        try {
            System.loadLibrary("onnxruntime");
            System.loadLibrary("ocr");
            int cores = Runtime.getRuntime().availableProcessors();
            n = new NativeOcr(Dict.readAll(getAssets().open("ocr/det.bin")), Dict.readAll(getAssets().open("ocr/rec.bin")), cores >= 8 ? 4 : cores >= 4 ? 3 : 2);
            byte[] blank = new byte[720 * 1600 * 4];
            NativeOcr.warm(n, blank, 720, 1600); // primeira leitura é sempre a mais lenta: faz antes de precisar
            c.edit().putInt("fastTry", 0).commit();
            return n;
        } catch (Throwable t) {
            App.me.log("leitor nativo", t);
            c.edit().putInt("fastBad", v).putInt("fastTry", 0).commit();
            if (n != null) n.close();
            return null;
        }
    }

    private boolean readerReady() { return fast != null || ocr.ready; }

    /** Balão pronto antes do resto da página: já começa a falar. */
    private final NativeOcr.Early early = new NativeOcr.Early() {
        public boolean wanted() { return store.read() == 2 && App.me.voice().state == Voice.OK && !paused && !MainActivity.visible && !busyForced && narrator().quiet(); }
        public void page(final String json) {
            final int id = busyId;
            bg.post(new Runnable() { public void run() {
                if (id != busyId || stopping || paused || dict == null || overlay.touchOpen()) return;
                try { tell(Page.parse(json, fw, fh, dict, sentTop, sentBottom), SystemClock.uptimeMillis()); } catch (Exception e) { App.me.log("adiantar", e); }
            } });
        }
    };

    private Notification note() {
        PendingIntent open = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent stop = PendingIntent.getService(this, 2, new Intent(this, AssistService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent pause = PendingIntent.getService(this, 3, new Intent(this, AssistService.class).setAction(PAUSE), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return Api.builder(this, "assistente")
                .setSmallIcon(R.drawable.ic_note)
                .setContentTitle(paused ? "Leitura de manhwa em pausa" : "Lendo o manhwa na tela")
                .setContentText("As imagens não saem do seu celular.")
                .setContentIntent(open)
                .setOngoing(true)
                .addAction(new Notification.Action.Builder(null, paused ? "Continuar" : "Pausar", pause).build())
                .addAction(new Notification.Action.Builder(null, "Desligar", stop).build())
                .build();
    }

    private void renote() {
        try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(NOTE, note()); } catch (Exception e) { App.me.log("nota", e); }
    }

    // ---------- captura ----------
    private void setupCapture() {
        if (stopping || projection == null) return;
        try {
            DisplayMetrics m = overlay.real();
            int sw = m.widthPixels, sh = m.heightPixels;
            scale = Math.min(1f, 720f / Math.min(sw, sh));
            int w = Math.round(sw * scale) & ~1, h = Math.round(sh * scale) & ~1;
            if (reader != null && w == fw && h == fh) return;
            fw = w; fh = h;
            ImageReader r = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 3);
            r.setOnImageAvailableListener(new ImageReader.OnImageAvailableListener() {
                public void onImageAvailable(ImageReader x) {
                    if (x != reader) return;
                    try {
                        Image i = x.acquireLatestImage();
                        if (i == null) return;
                        drop();
                        held = i;
                        fresh = true;
                    } catch (Exception e) { drop(); }
                }
            }, bg);
            ImageReader old = reader;
            drop();
            reader = r;
            prevSig = null; ocrSig = null;
            lastRows = null; epoch++;
            if (display == null)
                display = projection.createVirtualDisplay("Kuro", w, h, Math.max(120, Math.round(m.densityDpi * scale)), DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, r.getSurface(), null, bg);
            else {
                display.resize(w, h, Math.max(120, Math.round(m.densityDpi * scale)));
                display.setSurface(r.getSurface());
            }
            if (old != null) old.close();
        } catch (Exception e) {
            App.me.log("captura", e);
            post(new Runnable() { public void run() { finish("Não consegui ler a tela. Ligue de novo e escolha “Tela inteira”."); } });
        }
    }

    private void drop() {
        if (held != null) { try { held.close(); } catch (Exception ignored) { } held = null; }
        fresh = false;
    }

    private final Runnable tick = new Runnable() {
        public void run() {
            if (stopping) return;
            try { step(); } catch (Exception e) { drop(); App.me.log("passo", e); }
            bg.postDelayed(this, 60);
        }
    };

    private boolean voiceWas;

    private void step() {
        long now = SystemClock.uptimeMillis();
        boolean voiceNow = App.me.voice().state == Voice.OK;
        if (voiceNow && !voiceWas) ocrSig = null; // a voz ficou pronta: lê a tela atual de novo
        voiceWas = voiceNow;
        if (busy && now - lastOcr > 20000) { busy = false; ocrSig = null; if (fast == null && ++fails >= 2) restartOcr(); }
        if (paused || held == null || !readerReady() || dict == null) return;
        if (MainActivity.visible) return;
        final boolean open = overlay.touchOpen();
        if (open && !force) return;
        if (fresh || prevSig == null) {
            int[] s = signature();
            track(now);
            fresh = false;
            float mv = prevSig == null ? 1 : diff(s, prevSig);
            if (mv > 0.006f) lastMove = now;
            if (mv > 0.03f && !open && overlay.cardAge(now) > 900) // voltou a rolar: fecha o cartão e segue lendo
                post(new Runnable() { public void run() { if (overlay.cardAge(SystemClock.uptimeMillis()) > 0 && !overlay.touchOpen()) overlay.closeCard(); } });
            prevSig = s;
        }
        checkBlack(lastMax);
        boolean calm = now - lastMove > 2500;
        narrator.setStill(calm);
        narrator.setStrict(store.onScreen());
        if (!calm) stillFed = false;
        else if (!stillFed && !busy && !open && page != null && fedEpoch == epoch) { stillFed = true; tell(page, now); } // parou de rolar: lê também o que está na beirada
        if (busy) return;
        boolean changed = force || ocrSig == null || diff(prevSig, ocrSig) > 0.006f;
        boolean still = now - lastMove >= 200, rolling = now - lastOcr > 500; // rolando sem parar: lê de novo assim que o leitor fica livre
        // o leitor nativo é rápido: lê assim que a tela muda, só com um respiro para não esquentar o celular
        if (fast != null) { still = now - doneAt >= 120; rolling = false; }
        if (changed && (force || still || rolling)) send(now);
    }

    /** Faixa da página que não está coberta pela nossa barra. */
    private void edges() {
        float top = 24 * getResources().getDisplayMetrics().density * scale, bottom = fh;
        for (Rect r : masks) if (r.width() * scale > fw * 0.55f) {
            if (r.centerY() * scale > fh / 2f) bottom = Math.min(bottom, r.top * scale); else top = Math.max(top, r.bottom * scale);
        }
        seeTop = top; seeBottom = bottom;
    }

    /** Mede quanto a página andou desde o último quadro e avisa a fila de fala na hora. */
    private void track(long now) {
        Image.Plane p = held.getPlanes()[0];
        ByteBuffer b = p.getBuffer();
        int rs = p.getRowStride(), n = 0;
        int[] rows = new int[fh];
        for (int x = fw / 40; x < fw - fw / 40; x += 15) n++;
        for (int y = 0; y < fh; y++) {
            int s = 0;
            for (int x = fw / 40, o = y * rs + x * 4 + 1; x < fw - fw / 40; x += 15, o += 60) s += b.get(o) & 255;
            rows[y] = s;
        }
        edges();
        if (lastRows != null) {
            int dy = Scroll.between(lastRows, rows, (int) seeTop, (int) seeBottom, n);
            if (dy == Scroll.LOST) epoch++;
            else if (dy != 0) { moved += dy; narrator.move(dy, now); }
        }
        lastRows = rows;
    }

    /** Entrega uma leitura à fila de fala, já descontando o quanto a página andou enquanto o leitor trabalhava. */
    private void tell(Page p, long now) {
        boolean stale = sentEpoch != epoch;
        if (stale && store.onScreen()) { ocrSig = null; return; } // a página pulou: esse texto já não está na tela
        float d = moved - sentMoved;
        for (Page.Block b : p.blocks) { b.y0 += d - p.shifted; b.y1 += d - p.shifted; }
        p.shifted = d;
        narrator.feed(p.blocks, seeTop, seeBottom, fedEpoch == epoch && !stale, now);
        fedEpoch = epoch;
    }

    /** Resumo da tela em 36×64 médias, para perceber rolagem gastando pouco. */
    private int[] signature() {
        Image.Plane p = held.getPlanes()[0];
        ByteBuffer b = p.getBuffer();
        int rs = p.getRowStride(), ps = p.getPixelStride(), top = (int) (28 * getResources().getDisplayMetrics().density * scale);
        int[] s = new int[GX * GY];
        List<Rect> mk = masks;
        int max = 0;
        for (int gy = 0; gy < GY; gy++) {
            int y0 = gy * fh / GY, y1 = (gy + 1) * fh / GY;
            for (int gx = 0; gx < GX; gx++) {
                int x0 = gx * fw / GX, x1 = (gx + 1) * fw / GX;
                boolean skip = y0 < top;
                for (int i = 0; !skip && i < mk.size(); i++) {
                    Rect r = mk.get(i);
                    skip = x1 > r.left * scale && x0 < r.right * scale && y1 > r.top * scale && y0 < r.bottom * scale;
                }
                if (skip) { s[gy * GX + gx] = -1; continue; }
                int sum = 0, n = 0;
                for (int y = y0; y < y1; y += 3) for (int x = x0; x < x1; x += 3) { sum += b.get(y * rs + x * ps + 1) & 255; n++; }
                int v = n == 0 ? 0 : sum * 4 / n;
                if (v > max) max = v;
                s[gy * GX + gx] = v;
            }
        }
        lastMax = max;
        return s;
    }

    /** Alguns apps proíbem capturar a tela e a imagem chega toda preta: avisa uma vez. */
    private void checkBlack(int max) {
        long now = SystemClock.uptimeMillis();
        if (max > 4) { blackSince = 0; return; }
        if (blackSince == 0) blackSince = now;
        else if (!warnedBlack && now - blackSince > 6000) {
            warnedBlack = true;
            post(new Runnable() { public void run() { overlay.status("Este app bloqueia a leitura da tela. Tente abrir o manhwa pelo navegador."); } });
        }
    }

    private static float diff(int[] a, int[] b) {
        int n = 0, c = 0;
        for (int i = 0; i < a.length; i++) {
            if (a[i] < 0 || b[i] < 0) continue;
            n++;
            if (Math.abs(a[i] - b[i]) > 20) c++;
        }
        return n == 0 ? 0 : c / (float) n;
    }

    private void send(long now) {
        Image.Plane p = held.getPlanes()[0];
        ByteBuffer b = p.getBuffer().duplicate();
        int rs = p.getRowStride();
        final byte[] out = new byte[fw * fh * 4];
        for (int y = 0; y < fh; y++) { b.position(y * rs); b.get(out, y * fw * 4, fw * 4); }
        int top = (int) (24 * getResources().getDisplayMetrics().density * scale);
        blank(out, 0, 0, fw, top);
        for (Rect r : masks) blank(out, (int) (r.left * scale), (int) (r.top * scale), (int) Math.ceil(r.right * scale), (int) Math.ceil(r.bottom * scale));
        edges();
        sentMoved = moved; sentEpoch = epoch;
        sentTop = seeTop; sentBottom = seeBottom;
        ocrSig = prevSig;
        busyForced = force;
        force = false;
        busy = true;
        lastOcr = now;
        busyId = nextId++;
        final NativeOcr n = fast;
        if (n == null) { ocr.read(busyId, out, fw, fh); return; }
        final int id = busyId, w = fw, h = fh;
        rd.post(new Runnable() { public void run() {
            String j = "";
            try { j = n.read(out, w, h, early); } catch (Throwable t) { App.me.log("ler", t); }
            onText(id, j);
        } });
    }

    private void blank(byte[] o, int x0, int y0, int x1, int y1) {
        x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(fw, x1); y1 = Math.min(fh, y1);
        for (int y = y0; y < y1; y++) for (int i = (y * fw + x0) * 4, e = (y * fw + x1) * 4; i < e; i++) o[i] = (byte) 128;
    }

    // ---------- resultado do leitor ----------
    @Override public void onReady() {
        fails = 0;
        post(new Runnable() { public void run() { if (overlay != null) { overlay.bubbleState(paused, false, 0); overlay.status("Pronto! Role a página do manhwa."); } } });
    }

    @Override public void onFail(final String m) {
        App.me.log("leitor: " + m, new Exception(m));
        if (stopping) return;
        if (!readerReady()) {
            if (bg != null) bg.post(new Runnable() { public void run() { if (++fails <= 3) restartOcr(); else post(new Runnable() { public void run() { finish("O leitor não iniciou. Atualize o “Android System WebView” na Play Store e tente de novo."); } }); } });
        }
    }

    private void restartOcr() {
        fails = Math.max(1, fails);
        busy = false;
        ui.postDelayed(new Runnable() { public void run() {
            if (stopping) return;
            overlay.detachEngine();
            ocr.stop();
            ocr.start();
            overlay.attachEngine(ocr.web);
        } }, 600);
    }

    @Override public void onText(final int id, final String json) {
        if (bg == null || stopping) return;
        bg.post(new Runnable() { public void run() {
            if (id != busyId) return;
            busy = false;
            doneAt = SystemClock.uptimeMillis();
            if (json == null || json.isEmpty()) return;
            try { fails = 0; publish(busyForced ? Page.parse(json, fw, fh, dict) : Page.parse(json, fw, fh, dict, sentTop, sentBottom), busyForced); } catch (Exception e) { App.me.log("texto", e); }
        } });
    }

    private void publish(final Page p, final boolean exact) {
        final List<Page.Word> show = new ArrayList<Page.Word>();
        HashSet<String> dup = new HashSet<String>();
        final List<String> say = new ArrayList<String>();
        final List<String[]> saw = new ArrayList<String[]>();
        int hide = store.hideTop(), news = 0;
        for (Page.Word w : p.words) {
            if (w.e == null || (w.block != null && w.block.noise)) continue; // rabisco do desenho não é palavra
            w.known = store.isKnown(w.key);
            boolean easy = w.e.rank <= hide || w.key.length() < 2;
            if (!easy && !w.known && !store.isSeen(w.key)) freshWords.add(w.key);
            w.isNew = !w.known && !easy && freshWords.contains(w.key);
            if (easy || !dup.add(w.key)) continue;
            saw.add(new String[]{w.key, w.block == null ? "" : Page.speakable(w.block.text.toString())});
            if (w.known || (store.onlyNew() && !w.isNew)) continue;
            show.add(w);
            if (w.isNew) { news++; if (spoken.add(w.key)) say.add(w.key); }
        }
        store.sawAll(saw);
        // novas primeiro; dentro de cada grupo, na ordem da leitura
        Collections.sort(show, new Comparator<Page.Word>() {
            public int compare(Page.Word a, Page.Word b) { return (a.isNew ? 0 : 1) - (b.isNew ? 0 : 1); }
        });
        final List<Page.Word> top = show.size() > 40 ? new ArrayList<Page.Word>(show.subList(0, 40)) : show;
        final int n = news;
        page = p;
        post(new Runnable() { public void run() {
            if (stopping) return;
            if (exact) overlay.touchPage(p); // leitura feita antes de abrir o modo toque pode estar fora do lugar
            if (!top.isEmpty()) overlay.setWords(top, n);
            overlay.bubbleState(paused, false, n);
        } });
        int mode = store.read();
        if (paused || MainActivity.visible) return;
        if (mode != 0 && App.me.voice().state != Voice.OK) {
            final String m = App.me.voice().message();
            post(new Runnable() { public void run() { overlay.status(m); } });
            return;
        }
        for (Page.Block b : p.blocks) note((b.noise ? "IGNOROU " : "LEU    ") + b.text + "  [" + Math.round(b.conf * 100) + "%]");
        if (mode == 2) tell(p, SystemClock.uptimeMillis());
        else if (mode == 1) narrator.words(say, SystemClock.uptimeMillis());
    }

    private void post(final Runnable r) {
        ui.post(new Runnable() { public void run() {
            if (overlay == null || stopping) return;
            r.run();
            if (stopping) return;
            ui.removeCallbacks(maskJob);
            ui.postDelayed(maskJob, 40);
        } });
    }

    private final Runnable maskJob = new Runnable() { public void run() {
        if (overlay == null || stopping) return;
        masks = overlay.masks();
        ui.removeCallbacks(this);
        ui.postDelayed(this, 400);
    } };

    // ---------- ações da interface ----------
    @Override public void onBubble() {
        if (paused) { onPause(); return; }
        narrator.hold(true, SystemClock.uptimeMillis());
        App.me.voice().stop();
        overlay.openTouch();
        post(new Runnable() { public void run() { } }); // atualiza as áreas a ignorar
        bg.post(new Runnable() { public void run() {
            // se a tela não mudou desde a última leitura, já mostra o que tem
            final Page p = page;
            if (p != null && !busy && prevSig != null && ocrSig != null && diff(prevSig, ocrSig) <= 0.006f)
                post(new Runnable() { public void run() { overlay.touchPage(p); } });
        } });
        // espera a bolha e a barra sumirem do quadro capturado antes de ler
        ui.postDelayed(new Runnable() { public void run() {
            if (stopping || !overlay.touchOpen()) return;
            force = true;
        } }, 260);
    }

    @Override public void onTouchClosed() {
        App.me.voice().stop();
        if (!paused) narrator.hold(false, SystemClock.uptimeMillis());
        store.cfg.edit().putBoolean("strip", overlay.stripShown()).apply();
        post(new Runnable() { public void run() { } });
    }

    @Override public void onSpeak(String t, boolean slow) { App.me.voice().say(t, slow ? 0.55f : store.rate()); }

    @Override public void onCard(boolean open) {
        if (overlay.touchOpen()) return; // no modo toque a leitura já está em espera
        if (!open) App.me.voice().stop();
        narrator.hold(open, SystemClock.uptimeMillis());
    }

    @Override public void onVoice() {
        int m = store.read();
        if (m != 0) store.cfg.edit().putInt("readOld", m).putInt("read", 0).apply();
        else store.cfg.edit().putInt("read", store.cfg.getInt("readOld", 2)).apply();
        narrator.reset();
        if (m == 0) bg.post(new Runnable() { public void run() { ocrSig = null; } });
    }

    @Override public void onReadAll() {
        Page p = page;
        if (p != null) App.me.voice().say(p.allText(), store.rate());
    }

    @Override public void onKnown(String w) {
        store.setKnown(w, true);
        bg.post(new Runnable() { public void run() { Page p = page; if (p != null) publish(p, true); } });
    }

    @Override public void onPause() {
        if (overlay == null) return;
        paused = !paused;
        narrator.reset();
        narrator.hold(paused, SystemClock.uptimeMillis());
        overlay.bubbleState(paused, false, 0);
        overlay.status(paused ? "Pausado. Toque na bolha para continuar." : "Role a página do manhwa.");
        if (!paused) bg.post(new Runnable() { public void run() { ocrSig = null; } });
        renote();
        MainActivity.refresh();
    }

    /** Chamado pela tela principal quando ela aparece, some ou muda um ajuste. */
    private static final Handler FRONT = new Handler(android.os.Looper.getMainLooper());
    private static final Runnable LEFT = new Runnable() { public void run() { MainActivity.visible = false; appVisible(false); } };

    /** Ao sair do Kuro, espera a troca de tela terminar para não ler os textos do próprio app. */
    static void front(boolean v) {
        FRONT.removeCallbacks(LEFT);
        if (!v) { FRONT.postDelayed(LEFT, 900); return; }
        if (MainActivity.visible) return;
        MainActivity.visible = true;
        appVisible(true);
    }

    private static void appVisible(final boolean v) {
        final AssistService s = live;
        if (s == null) return;
        s.post(new Runnable() { public void run() {
            s.overlay.hideAll(v);
            s.narrator.reset();
            if (!v) { s.overlay.rebuildPanel(); s.bg.post(new Runnable() { public void run() { s.ocrSig = null; } }); }
        } });
    }

    static boolean isPaused() { AssistService s = live; return s != null && s.paused; }

    @Override public void onConfigurationChanged(Configuration n) {
        super.onConfigurationChanged(n);
        if (overlay == null || bg == null) return;
        if (overlay.touchOpen()) overlay.closeTouch();
        overlay.onRotate();
        overlay.rebuildPanel();
        bg.postDelayed(new Runnable() { public void run() { setupCapture(); } }, 250);
    }

    private void finish(String msg) {
        if (stopping) return;
        stopping = true;
        if (msg != null) { error = msg; Toast.makeText(this, msg, Toast.LENGTH_LONG).show(); }
        live = null;
        if (App.me.voice().listener == this) App.me.voice().listener = null;
        narrator.reset();
        if (overlay != null) overlay.destroy();
        if (ocr != null) ocr.stop();
        final NativeOcr n = fast;
        if (rd != null) {
            rd.post(new Runnable() { public void run() { if (n != null) n.close(); } });
            readThread.quitSafely();
        }
        final Handler h = bg;
        final MediaProjection mp = projection;
        if (h != null) {
            h.removeCallbacks(tick);
            h.post(new Runnable() { public void run() {
                drop();
                try { if (display != null) display.release(); } catch (Exception ignored) { }
                try { if (reader != null) reader.close(); } catch (Exception ignored) { }
                try { if (mp != null) mp.stop(); } catch (Exception ignored) { }
                thread.quitSafely();
            } });
        }
        stopForeground(true);
        stopSelf();
        MainActivity.refresh();
    }

    @Override public void onDestroy() { finish(null); super.onDestroy(); }
}
