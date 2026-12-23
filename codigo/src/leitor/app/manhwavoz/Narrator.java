package app.manhwavoz;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Decide o que falar enquanto a página rola. Guarda cada palavra já entregue à voz com o lugar dela na página:
 * assim nada é dito duas vezes, mesmo que o leitor junte, separe ou leia diferente os balões de um quadro para outro,
 * e uma última palavra que só apareceu depois ainda é falada.
 * No modo "só o que está na tela", a fala para quando a última linha do balão some.
 */
final class Narrator {
    interface Out { void speak(int id, String text); void cancel(int id); void silence(); void idle(); }

    private static final int QUEUED = 0, SPEAKING = 1, DONE = 2, CUT = 3; // CUT: interrompido; se voltar à tela, continua de onde parou
    private static final long FORGET = 90000;   // sumiu da tela há mais que isto: pode ler de novo se voltar
    private static final long JOIN = 2500;      // até quando o fim de um balão ainda pode ser emendado
    private static final int BEHIND = 2;        // sem o modo "só na tela": quantos balões que já passaram ainda valem a pena

    /** Palavra já conhecida e onde ela está agora na tela. */
    private static final class Mark { String key; float x0, x1, y, line; Item item; }

    private static final class Item {
        int id, state, from, at;      // from: onde começou a fala atual; at: até onde já foi dito (posições em text)
        String text;
        float y0, y1, line;
        long seen, started, ended;
        boolean word, next;           // next: continuação do balão que acabou de ser falado
        Mark last;                    // última palavra do balão
    }

    private static final Set<String> MENU = new HashSet<String>(Arrays.asList(("chapter chapters episode episodes ep ch next previous prev comments comment home library search settings share menu back login log sign in up "
            + "out download list all vol volume of the to bookmark bookmarks follow like likes subscribe reply report loading page pages read more latest first last season prologue epilogue notice am pm new").split(" ")));
    private static final Set<String> PT = new HashSet<String>(Arrays.asList(("que nao voce uma para com isso esta em um seu sua foi mais dos das pelo pela ele ela eu tem mensagem hoje como mas por se os na ao sem meu minha tela "
            + "configuracoes conversas pesquisar entrar sair voltar abrir fechar agora aqui").split(" ")));

    private final Out out;
    private final List<Item> items = new ArrayList<Item>();
    private List<Mark> marks = new ArrayList<Mark>();
    private Item cur, ahead; // ahead: o próximo, entregue antes para a voz já ir gerando o som
    private int seq;
    private boolean held, strict = true, still, lost;
    private float top, bottom = 1e9f;

    Narrator(Out o) { out = o; }

    /** Página parada há um tempo: não adianta esperar aparecer mais uma linha. */
    synchronized void setStill(boolean s) { still = s; }

    /** Só ler o que está na tela. */
    synchronized void setStrict(boolean s) { strict = s; }

    /** Texto que vale a pena ler: inglês, e não efeito sonoro desenhado, menu do app, marca d'água ou outro idioma. */
    static boolean worth(Page.Block b) {
        if (b.noise || b.keys.isEmpty()) return false;
        String raw = b.text.toString().toLowerCase(java.util.Locale.US);
        if (raw.matches("(?s).*(www|https?:|\\.\\s?(com|net|org|gg|io|me|xyz|to)\\b|discord|patreon|scans?\\b|webtoon).*")) return false;
        int menu = 0, pt = 0, known = 0, n = b.keys.size();
        for (int i = 0; i < n; i++) {
            String k = b.keys.get(i);
            if (MENU.contains(k)) menu++;
            if (PT.contains(k)) pt++;
            if (b.known.get(i)) known++;
        }
        if (menu == n && (n > 1 || !ends(b))) return false;
        if (pt >= 2 && pt * 4 >= n) return false;
        return known * 2 >= n && known > 0;
    }

    private static boolean ends(Page.Block b) { return b.text.toString().matches("(?s).*[.!?\u2026][\"'\u201d\u2019)\\]]*\\s*$"); }

    /** O balão já apareceu inteiro? Se ainda pode haver uma linha escondida embaixo, espera a página subir mais um pouco. */
    private boolean whole(Page.Block b) {
        if (b.openEnd || b.openStart || b.y0 < top + 0.15f * b.lineH) return false;
        return b.y1 < bottom - (ends(b) || still ? 0.1f : 1.5f) * b.lineH;
    }

    // ---------- posições ----------
    /** A página andou dy pixels (negativo = subiu). Chamado várias vezes por segundo, sem esperar o leitor. */
    synchronized void move(float dy, long now) {
        if (dy == 0) return;
        shift(dy);
        if (strict) dropHidden(now);
    }

    private void shift(float dy) {
        for (Mark m : marks) m.y += dy;
        for (Item i : items) { i.y0 += dy; i.y1 += dy; }
    }

    /** Sumiu quando nem a última linha (saindo por cima) ou nem a primeira (saindo por baixo) está visível. */
    private boolean hidden(Item i) { return !i.word && (i.y1 - 0.45f * i.line < top || i.y0 + 0.45f * i.line > bottom); }

    /**
     * Compara as palavras lidas agora com as conhecidas e devolve o deslocamento em que mais palavras batem.
     * NaN se não houver palavras suficientes para ter certeza.
     */
    private float vote(List<Page.Block> blocks, int need) {
        List<Float> d = new ArrayList<Float>();
        for (Page.Block b : blocks) for (Page.Word w : b.ws) {
            if (w.key.length() < 3) continue;
            float x = (w.x0 + w.x1) / 2, y = (w.y0 + w.y1) / 2;
            for (Mark m : marks) if (m.key.equals(w.key) && Math.abs((m.x0 + m.x1) / 2 - x) < 16) d.add(y - m.y);
        }
        Collections.sort(d);
        int best = 0;
        float at = Float.NaN;
        for (int i = 0, j = 0; i < d.size(); i++) {
            while (d.get(i) - d.get(j) > 9) j++;
            int c = i - j + 1;
            float mid = d.get((i + j) / 2);
            if (c > best || (c == best && Math.abs(mid) < Math.abs(at))) { best = c; at = mid; }
        }
        return best >= need ? at : Float.NaN;
    }

    // ---------- o que sumiu ----------
    private void dropHidden(long now) {
        boolean cut = false;
        for (Item i : items) {
            if (!hidden(i)) continue;
            if (i.state == QUEUED) i.state = CUT;
            else if (i.state == SPEAKING) {
                if (i == cur && i.text.length() - i.at <= 14 && i.at > i.from) continue; // falta só a última palavra: termina
                out.cancel(i.id);
                i.state = CUT;
                cut = true;
            }
        }
        if (!cut) return;
        if (ahead != null && ahead.state != SPEAKING) ahead = null;
        if (cur != null && cur.state != SPEAKING) advance(now);
        next(now);
    }

    private void trim() {
        int off = 0;
        for (int k = items.size() - 1; k >= 0; k--) {
            Item i = items.get(k);
            if (i.state == QUEUED && hidden(i) && ++off > BEHIND) i.state = CUT;
        }
    }

    // ---------- leitura nova ----------
    /**
     * see*: faixa visível, sem a nossa barra. placed: a rolagem foi acompanhada desde a última leitura;
     * senão, a página pode ter pulado e as próprias palavras dizem para onde.
     */
    synchronized void feed(List<Page.Block> blocks, float seeTop, float seeBottom, boolean placed, long now) {
        top = seeTop; bottom = seeBottom;
        watchdog(now);
        if (!placed) lost = true;
        if (!marks.isEmpty()) {
            float dy = vote(blocks, lost ? 3 : 4);
            if (!Float.isNaN(dy)) { if (lost || Math.abs(dy) < 14 || vote0(blocks) < 2) shift(dy); lost = false; }
            else if (lost) {
                boolean text = false;
                for (Page.Block b : blocks) if (worth(b) && b.keys.size() >= 3) text = true;
                if (text) { shift(-1e6f); lost = false; } // outra página: nada do que era conhecido está aqui
                else return; // pouca coisa na tela para ter certeza: espera a próxima leitura
            }
        } else lost = false;

        Set<Mark> used = new HashSet<Mark>();
        List<Item> back = new ArrayList<Item>();
        for (Page.Block b : blocks) read(b, used, back, now);
        for (Item i : back) if (i.state == CUT && !hidden(i)) { // voltou para a tela: continua de onde parou
            if (i.text.length() - i.at >= 3) i.state = QUEUED; else { i.state = DONE; i.ended = 0; }
        }
        if (strict) dropHidden(now); else trim();
        forget(now);
        next(now);
    }

    private int vote0(List<Page.Block> blocks) {
        int n = 0;
        for (Page.Block b : blocks) for (Page.Word w : b.ws) for (Mark m : marks)
            if (w.key.length() >= 3 && m.key.equals(w.key) && Math.abs((m.x0 + m.x1) / 2 - (w.x0 + w.x1) / 2) < 16 && Math.abs(m.y - (w.y0 + w.y1) / 2) < 9) n++;
        return n;
    }

    /** A palavra conhecida que está neste lugar. */
    private Mark at(Page.Word w, float line, Set<Mark> used) {
        Mark best = null;
        float y = (w.y0 + w.y1) / 2, bs = 1e9f;
        for (Mark m : marks) {
            float dy = Math.abs(m.y - y);
            if (dy > 0.6f * Math.max(line, m.line)) continue;
            float over = Math.min(m.x1, w.x1) - Math.max(m.x0, w.x0), min = Math.max(1, Math.min(m.x1 - m.x0, w.x1 - w.x0));
            if (over < 0.42f * min) continue;
            float s = dy + (m.key.equals(w.key) ? 0 : 12) + (used.contains(m) ? 6 : 0) - 10 * over / min;
            if (s < bs) { bs = s; best = m; }
        }
        return best;
    }

    private void read(Page.Block b, Set<Mark> used, List<Item> back, long now) {
        int n = b.ws.size();
        Mark[] hit = new Mark[n];
        int known = 0;
        for (int i = 0; i < n; i++) {
            Page.Word w = b.ws.get(i);
            Mark m = hit[i] = at(w, b.lineH, used);
            if (m == null) continue;
            used.add(m);
            known++;
            m.item.seen = now;
            if (!back.contains(m.item)) back.add(m.item);
        }
        if (known == 0) { if (whole(b) && worth(b)) add(b, 0, n, null, now); return; }
        if (known == n || !whole(b)) return;
        // tudo o que já se conhecia ainda nem começou a ser falado: refaz com o balão completo
        Item one = null;
        boolean same = true;
        for (Mark m : hit) if (m != null) { if (one == null) one = m.item; else if (one != m.item) same = false; }
        if (same && worth(b) && (one.state == QUEUED || one.state == CUT) && one.at == 0) {
            for (int k = marks.size() - 1; k >= 0; k--) if (marks.get(k).item == one) marks.remove(k);
            items.remove(one);
            back.remove(one);
            add(b, 0, n, null, now);
            return;
        }
        for (int s = 0; s < n; s++) {
            if (hit[s] != null) continue;
            int e = s;
            while (e < n && hit[e] == null) e++;
            int real = 0;
            for (int i = s; i < e; i++) if (b.known.get(i)) real++;
            Item prev = s > 0 ? hit[s - 1].item : null, after = e < n ? hit[e].item : null;
            boolean tail = prev != null && hit[s - 1] == prev.last && (prev.state == SPEAKING || prev.state == QUEUED || (prev.state == DONE && now - prev.ended < JOIN));
            if (real > 0 && tail) add(b, s, e, prev, now);                    // o fim do balão, que faltou antes
            else if (e - s >= 3 && real * 2 >= e - s && worth(b)) add(b, s, e, null, now); // outro balão grudado neste
            else for (int i = s; i < e; i++) mark(b, i, prev != null ? prev : after); // variação da leitura: só anota
            s = e;
        }
    }

    private Mark mark(Page.Block b, int i, Item owner) {
        Page.Word w = b.ws.get(i);
        Mark m = new Mark();
        m.key = w.key; m.x0 = w.x0; m.x1 = w.x1; m.y = (w.y0 + w.y1) / 2; m.line = b.lineH; m.item = owner;
        marks.add(m);
        return m;
    }

    private Item add(Page.Block b, int s, int e, Item after, long now) {
        Item i = new Item();
        StringBuilder t = new StringBuilder();
        i.y0 = 1e9f; i.y1 = -1e9f; i.line = b.lineH;
        for (int k = s; k < e; k++) {
            if (t.length() > 0) t.append(' ');
            t.append(b.say.get(k));
            i.last = mark(b, k, i);
            i.y0 = Math.min(i.y0, b.ws.get(k).y0);
            i.y1 = Math.max(i.y1, b.ws.get(k).y1);
        }
        i.text = Page.speakable(t.toString());
        i.seen = now;
        i.next = after != null;
        items.add(i);
        if (i.next && ahead != null && ahead != after) { // o próximo balão já estava na voz: a continuação vem antes dele
            out.cancel(ahead.id);
            ahead.state = QUEUED;
            ahead = null;
        }
        return i;
    }

    private void forget(long now) {
        for (Item i : items) if (!hidden(i)) i.seen = Math.max(i.seen, now);
        List<Item> gone = new ArrayList<Item>();
        for (Item i : items) if ((i.state == DONE || i.state == CUT) && now - i.seen > FORGET) gone.add(i);
        for (int k = 0; k < items.size() - 150; k++) if (items.get(k).state >= DONE && !gone.contains(items.get(k))) gone.add(items.get(k));
        if (gone.isEmpty()) return;
        items.removeAll(gone);
        List<Mark> keep = new ArrayList<Mark>();
        for (Mark m : marks) if (!gone.contains(m.item)) keep.add(m);
        marks = keep;
    }

    /** Modo "só palavras novas". */
    synchronized void words(List<String> ws, long now) {
        watchdog(now);
        for (String w : ws) { Item i = new Item(); i.text = Page.speakable(w); i.word = true; i.seen = now; items.add(i); }
        int q = 0;
        for (int k = items.size() - 1; k >= 0; k--) { Item i = items.get(k); if (i.state == DONE) items.remove(k); else if (i.state == QUEUED && ++q > 8) items.remove(k); }
        next(now);
    }

    // ---------- fila ----------
    /** A continuação do balão atual vem primeiro; depois, o que está mais no alto da tela. */
    private Item pick() {
        Item best = null;
        for (Item i : items) {
            if (i.state != QUEUED) continue;
            if (i.next) return i;
            if (best == null || (!i.word && i.y0 < best.y0)) best = i;
        }
        return best;
    }

    private void next(long now) {
        if (held) return;
        while (cur == null || ahead == null) {
            Item i = pick();
            if (i == null) break;
            String t = i.text.substring(Math.min(i.at, i.text.length())).trim();
            if (t.isEmpty()) { i.state = DONE; i.ended = now; continue; }
            i.from = i.text.length() - i.text.substring(i.at).replaceAll("^\\s+", "").length();
            i.at = i.from;
            i.id = ++seq;
            i.state = SPEAKING;
            i.started = now;
            i.next = false;
            if (cur == null) cur = i; else ahead = i;
            out.speak(i.id, t);
        }
        if (cur == null) out.idle();
    }

    /** A voz chegou nesta posição do texto que recebeu. */
    synchronized void progress(int id, int chars) {
        if (cur == null || cur.id != id) return;
        cur.at = Math.max(cur.at, Math.min(cur.text.length(), cur.from + chars));
    }

    synchronized void done(int id, long now) {
        if (ahead != null && ahead.id == id) { finish(ahead, now); ahead = null; }
        else if (cur != null && cur.id == id) { finish(cur, now); advance(now); }
        else return;
        next(now);
    }

    private static void finish(Item i, long now) { i.state = DONE; i.at = i.text.length(); i.ended = now; }

    private void advance(long now) { cur = ahead; ahead = null; if (cur != null) cur.started = now; }

    /** Se a voz não avisar que terminou, segue em frente assim mesmo. */
    private void watchdog(long now) {
        if (cur != null && now - cur.started > 9000 + cur.text.length() * 250L) { finish(cur, now); advance(now); }
    }

    /** Cartão ou modo toque aberto: a leitura espera e depois continua de onde parou. */
    synchronized void hold(boolean h, long now) {
        if (held == h) return;
        held = h;
        if (h) { if (cur != null) cur.state = QUEUED; if (ahead != null) ahead.state = QUEUED; cur = ahead = null; out.idle(); } else next(now);
    }

    synchronized void reset() {
        boolean was = cur != null;
        items.clear();
        marks.clear();
        cur = ahead = null;
        lost = false;
        if (was) out.silence();
        out.idle();
    }

    /** Nada sendo falado nem na fila. */
    synchronized boolean quiet() {
        if (held || cur != null) return false;
        for (Item i : items) if (i.state == QUEUED) return false;
        return true;
    }

    /** O texto exato que foi entregue à voz com este número. */
    synchronized String speaking(int id) {
        Item i = cur != null && cur.id == id ? cur : ahead != null && ahead.id == id ? ahead : null;
        return i == null ? null : i.text.substring(i.from).trim();
    }
}
