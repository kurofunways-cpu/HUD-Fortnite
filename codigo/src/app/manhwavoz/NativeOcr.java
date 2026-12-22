package app.manhwavoz;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/** Leitor de texto em código nativo: bem mais rápido que o do WebView. */
final class NativeOcr {
    private static final String CHARS = "0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~!\"#$%&'()*+,-./ ";

    /** Recebe a página incompleta assim que um balão novo termina de ser lido, para a voz começar antes. */
    interface Early { boolean wanted(); void page(String json); }

    private static final class Line { int cw, ch; float[] thumb; float[] res; }

    /** Linha do quadro anterior, para reaproveitar quando a página só andou. */
    private static final class Seen { int x0, y0, x1, y1; float[] res; }

    private long h;
    private final List<Line> cache = new ArrayList<Line>();
    private List<Seen> before = new ArrayList<Seen>();
    private byte[] lastPx;
    private int[] lastRows;
    private int lastW;
    int hits, detMs, recMs;

    NativeOcr(byte[] det, byte[] rec, int threads) { h = open(det, rec, threads); }

    static native long open(byte[] det, byte[] rec, int threads);
    static native void close(long h);
    static native int[] detect(long h, byte[] rgba, int w, int hh, int tw);
    static native float[] recognize(long h, byte[] rgba, int w, int x0, int y0, int x1, int y1);

    /** Uma leitura de aquecimento nas duas redes. */
    static void warm(NativeOcr o, byte[] px, int w, int hh) { detect(o.h, px, w, hh, Math.round(504f * w / Math.min(w, hh))); recognize(o.h, px, w, 100, 100, 400, 140); }

    synchronized void close() { if (h != 0) { close(h); h = 0; } }

    /** Mesmo formato de resposta do leitor em JavaScript. */
    synchronized String read(byte[] px, int w, int hh, Early early) throws JSONException {
        if (h == 0) return "";
        long t0 = System.nanoTime();
        final int[] b = detect(h, px, w, hh, Math.round(504f * w / Math.min(w, hh)));
        long t1 = System.nanoTime();
        hits = 0;
        int[] rows = rows(px, w, hh);
        int dy = lastRows != null && lastW == w && lastRows.length == rows.length ? shift(lastRows, rows) : NONE;
        List<Seen> after = new ArrayList<Seen>();
        List<Integer> order = new ArrayList<Integer>();
        for (int i = 0; i < b.length / 4 && i < 80; i++) order.add(i * 4);
        Collections.sort(order, new Comparator<Integer>() {
            public int compare(Integer x, Integer y) { return b[x + 1] != b[y + 1] ? b[x + 1] - b[y + 1] : b[x] - b[y]; }
        });
        JSONArray lines = new JSONArray();
        int low = 0, sent = 0, made = 0;
        for (int i : order) {
            int x0 = b[i], y0 = b[i + 1], x1 = b[i + 2], y1 = b[i + 3];
            // a próxima linha está bem abaixo de tudo que já foi lido: os balões até aqui estão completos
            if (early != null && made > sent && y0 > low + 0.7f * (y1 - y0) && early.wanted()) { sent = made; early.page(new JSONObject().put("lines", lines).toString()); }
            low = Math.max(low, y1);
            float[] r = null;
            Seen old = dy == NONE ? null : moved(px, w, x0, y0, x1, y1, dy);
            if (old != null) { r = old.res; x0 = old.x0; x1 = old.x1; hits++; }
            float[] th = r != null ? null : thumb(px, w, x0, y0, x1, y1);
            if (r == null && (r = recall(th, x1 - x0, y1 - y0)) != null) hits++;
            if (r == null) {
                r = recognize(h, px, w, x0, y0, x1, y1);
                made++;
                Line l = new Line();
                l.cw = x1 - x0; l.ch = y1 - y0; l.thumb = th; l.res = r;
                cache.add(l);
                if (cache.size() > 120) cache.remove(0);
            }
            Seen n = new Seen();
            n.x0 = x0; n.y0 = y0; n.x1 = x1; n.y1 = y1; n.res = r;
            after.add(n);
            JSONObject o = line(r, x0, y0, x1, y1);
            if (o != null) lines.put(o);
        }
        before = after; lastPx = px; lastRows = rows; lastW = w;
        detMs = (int) ((t1 - t0) / 1000000);
        recMs = (int) ((System.nanoTime() - t1) / 1000000);
        return new JSONObject().put("lines", lines).toString();
    }

    private static final int NONE = Integer.MIN_VALUE;

    /** Soma de cada linha de pixels: basta para descobrir quanto a página rolou. */
    private static int[] rows(byte[] px, int w, int h) {
        int[] r = new int[h];
        for (int y = 0; y < h; y++) {
            int s = 0;
            for (int x = w / 40, o = (y * w + x) * 4 + 1; x < w - w / 40; x += 5, o += 20) s += px[o] & 255;
            r[y] = s;
        }
        return r;
    }

    /** Quantos pixels a página andou entre os dois quadros (negativo = subiu), ou NONE se não dá para saber. */
    private static int shift(int[] a, int[] b) {
        int h = a.length, top = h / 20, end = h - h / 6, best = NONE;
        long bs = Long.MAX_VALUE;
        for (int d = -(h * 2 / 3); d <= h * 2 / 3; d++) {
            int from = Math.max(top, top + d), to = Math.min(end, end + d), n = 0;
            if (to - from < h / 7) continue;
            long s = 0;
            for (int y = from; y < to; y += 3) { s += Math.abs(a[y - d] - b[y]); n++; }
            s = s * 16 / n;
            if (s < bs) { bs = s; best = d; }
        }
        return best;
    }

    /** A mesma linha no quadro anterior, conferida pixel a pixel. */
    private Seen moved(byte[] px, int w, int x0, int y0, int x1, int y1, int dy) {
        for (Seen s : before) {
            int a = Math.max(s.x0, x0), b = Math.min(s.x1, x1), sy = s.y0 + dy, c = Math.max(sy, y0), e = Math.min(s.y1 + dy, y1);
            if (Math.abs(s.x0 - x0) > 9 || Math.abs(s.x1 - x1) > 9 || Math.abs(sy - y0) > 7 || Math.abs(s.y1 + dy - y1) > 7 || b - a < 6 || e - c < 6) continue;
            long sum = 0;
            int n = 0;
            for (int y = c; y < e; y += 2) for (int x = a; x < b; x += 2) { sum += Math.abs((px[(y * w + x) * 4 + 1] & 255) - (lastPx[((y - dy) * w + x) * 4 + 1] & 255)); n++; }
            if (n > 0 && sum < 14L * n) return s;
        }
        return null;
    }

    private static JSONObject line(float[] r, int x0, int y0, int x1, int y1) throws JSONException {
        JSONArray ws = new JSONArray();
        float step = r[0], conf = 0, p = 0, a = 0, z = 0;
        int n = (r.length - 1) / 4;
        StringBuilder w = new StringBuilder(), all = new StringBuilder();
        for (int i = 0; i <= n; i++) {
            int q = 1 + i * 4, k = i < n ? (int) r[q] - 1 : -1;
            char c = i < n && k < CHARS.length() ? CHARS.charAt(k) : ' ';
            if (i < n) conf += r[q + 1];
            if (c == ' ') {
                if (w.length() > 0) {
                    ws.put(new JSONObject().put("t", w.toString()).put("p", p / w.length())
                            .put("x0", x0 + Math.max(0, Math.round((a - 0.6f) * step))).put("x1", Math.min(x1, x0 + Math.round((z + 1.6f) * step))));
                    if (all.length() > 0) all.append(' ');
                    all.append(w);
                }
                w.setLength(0); p = 0;
                continue;
            }
            if (w.length() == 0) a = r[q + 2];
            w.append(c); p += r[q + 1]; z = r[q + 3];
        }
        if (all.length() == 0 || conf / n <= 0.6f) return null;
        return new JSONObject().put("b", new JSONArray().put(x0).put(y0).put(x1).put(y1)).put("t", all.toString()).put("w", ws);
    }

    // ---------- linhas já lidas: ao rolar, a mesma linha reaparece em outra altura ----------
    private static final int X = 40, Y = 6;

    private static float[] thumb(byte[] px, int w, int bx, int by, int ex, int ey) {
        float[] t = new float[X * Y];
        int cw = ex - bx, ch = ey - by;
        for (int j = 0; j < Y; j++) for (int i = 0; i < X; i++) {
            int x0 = bx + i * cw / X, x1 = Math.max(x0 + 1, bx + (i + 1) * cw / X), y0 = by + j * ch / Y, y1 = Math.max(y0 + 1, by + (j + 1) * ch / Y), s = 0, n = 0;
            for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) { s += px[(y * w + x) * 4 + 1] & 255; n++; }
            t[j * X + i] = s / (float) n;
        }
        return t;
    }

    private float[] recall(float[] t, int cw, int ch) {
        for (int i = cache.size() - 1; i >= 0; i--) {
            Line c = cache.get(i);
            if (Math.abs(c.cw - cw) > 3 || Math.abs(c.ch - ch) > 2) continue;
            float s = 0;
            for (int k = 0; k < t.length; k++) s += Math.abs(t[k] - c.thumb[k]);
            if (s / t.length < 7) return c.res;
        }
        return null;
    }
}
