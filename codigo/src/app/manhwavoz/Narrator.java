package app.manhwavoz;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Decide o que falar enquanto a página rola: cada balão uma vez só, inteiro, na ordem de leitura.
 * No modo "só o que está na tela", a fala para assim que o balão some e segue com o que aparece.
 */
final class Narrator {
    interface Out { void speak(int id, String text); void cancel(int id); void silence(); void idle(); }

    private static final int QUEUED = 0, SPEAKING = 1, DONE = 2; // SPEAKING inclui o próximo, já entregue à voz
    private static final long FORGET = 20000;   // sumiu da tela há mais que isto: pode ler de novo se voltar
    private static final int BEHIND = 2;        // sem o modo "só na tela": quantos balões que já passaram ainda valem a pena

    private static final class Item {
        int id, state;
        String text;
        List<String> key;
        float x0, x1, y0, y1, line;   // posição atual na tela, atualizada a cada rolagem
        long seen, started;
        boolean on, word;
    }

    private static final Set<String> MENU = new HashSet<String>(Arrays.asList(("chapter chapters episode episodes ep ch next previous prev comments comment home library search settings share menu back login log sign in up "
            + "out download list all vol volume of the to bookmark bookmarks follow like likes subscribe reply report loading page pages read more latest first last season prologue epilogue notice am pm new").split(" ")));
    private static final Set<String> PT = new HashSet<String>(Arrays.asList(("que nao voce uma para com isso esta em um seu sua foi mais dos das pelo pela ele ela eu tem mensagem hoje como mas por se os na ao sem meu minha tela "
            + "configuracoes conversas pesquisar entrar sair voltar abrir fechar agora aqui").split(" ")));

    private final Out out;
    private final List<Item> items = new ArrayList<Item>();
    private Item cur, ahead;
    private int seq;
    private boolean held, strict = true, still;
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

    /** A página andou dy pixels (negativo = subiu). Chamado várias vezes por segundo, sem esperar o leitor. */
    synchronized void move(float dy, long now) {
        if (dy == 0) return;
        for (Item i : items) { i.y0 += dy; i.y1 += dy; }
        if (strict) dropHidden(now);
    }

    private float shown(Item i) {
        float h = Math.max(1, i.y1 - i.y0);
        return (Math.min(i.y1, bottom) - Math.max(i.y0, top)) / h;
    }

    /** Tira da fila e interrompe o que não está mais na tela. */
    private void dropHidden(long now) {
        boolean cut = false;
        for (Item i : items) if (!i.word && shown(i) < 0.25f) {
            i.on = false;
            if (i.state == DONE) continue;
            if (i.state == SPEAKING) { cut = true; out.cancel(i.id); }
            i.state = DONE;
            i.seen = now - FORGET; // não chegou a ser lido inteiro: se voltar para a tela, lê de novo
        }
        if (!cut) return;
        if (ahead != null && ahead.state == DONE) ahead = null;
        if (cur != null && cur.state == DONE) advance(now);
        next(now);
    }

    /**
     * Nova leitura da tela. see*: faixa visível, sem a nossa barra. placed: as posições guardadas estão em dia
     * (a rolagem foi acompanhada); senão, a página pulou e só o texto diz o que é o quê.
     */
    synchronized void feed(List<Page.Block> blocks, float seeTop, float seeBottom, boolean placed, long now) {
        top = seeTop; bottom = seeBottom;
        watchdog(now);
        for (int k = items.size() - 1; k >= 0; k--) {
            Item i = items.get(k);
            if (i.on) i.seen = Math.max(i.seen, now); // estava na tela até agora
            else if (i.state == DONE && now - i.seen >= FORGET) items.remove(k);
        }
        int n = blocks.size();
        Item[] hit = new Item[n];
        Set<Item> taken = new HashSet<Item>();
        if (placed) for (int i = 0; i < n; i++) { hit[i] = at(blocks.get(i), taken); if (hit[i] != null) taken.add(hit[i]); }
        for (int i = 0; i < n; i++) if (hit[i] == null && blocks.get(i).keys.size() >= 3) { hit[i] = similar(blocks.get(i).keys, taken); if (hit[i] != null) taken.add(hit[i]); }
        if (!placed) { // descobre o quanto pulou pelos balões reconhecidos e usa isso para os curtos
            List<Float> d = new ArrayList<Float>();
            for (int i = 0; i < n; i++) if (hit[i] != null) d.add(blocks.get(i).y0 - hit[i].y0);
            Collections.sort(d);
            if (d.isEmpty()) for (Item i : items) i.y0 = i.y1 = -1e6f;
            else for (Item i : items) { i.y0 += d.get(d.size() / 2); i.y1 += d.get(d.size() / 2); }
            for (int i = 0; i < n; i++) if (hit[i] == null) { hit[i] = at(blocks.get(i), taken); if (hit[i] != null) taken.add(hit[i]); }
        }
        for (Item i : items) i.on = taken.contains(i) || (placed && shown(i) >= 0.25f && i.on);
        for (int i = 0; i < n; i++) {
            Page.Block b = blocks.get(i);
            Item m = hit[i];
            boolean whole = whole(b);
            if (m != null) {
                m.seen = Math.max(m.seen, now);
                if (whole && b.keys.size() > m.key.size() + 1 && overlap(m.key, b.keys) >= m.key.size() * 0.7f) grow(m, b, now);
                put(m, b);
                continue;
            }
            if (whole && worth(b)) add(b.speech(), b.keys, b, now);
        }
        if (strict) dropHidden(now); else trim();
        while (items.size() > 120) items.remove(0);
        next(now);
    }

    /** Modo "só palavras novas". */
    synchronized void words(List<String> ws, long now) {
        watchdog(now);
        for (String w : ws) { Item i = add(Page.speakable(w), Collections.singletonList(w), null, now); i.word = true; }
        int q = 0;
        for (int k = items.size() - 1; k >= 0; k--) { Item i = items.get(k); if (i.state == DONE) items.remove(k); else if (i.state == QUEUED && ++q > 8) items.remove(k); }
        next(now);
    }

    private static void put(Item i, Page.Block b) { i.x0 = b.x0; i.x1 = b.x1; i.y0 = b.y0; i.y1 = b.y1; i.line = b.lineH; }

    private Item add(String text, List<String> key, Page.Block b, long now) {
        Item i = new Item();
        i.id = ++seq; i.text = text; i.key = new ArrayList<String>(key); i.seen = now; i.on = true;
        if (b != null) put(i, b);
        // entra na ordem da página, antes dos balões que estão mais embaixo
        int at = items.size();
        if (b != null) for (int k = items.size() - 1; k >= 0 && items.get(k).state == QUEUED && items.get(k).y0 > i.y0; k--) at = k;
        items.add(at, i);
        return i;
    }

    /** O balão apareceu mais completo que antes: troca o que está na fila, ou fala só o que faltou. */
    private void grow(Item m, Page.Block b, long now) {
        if (m.state == QUEUED) { m.text = b.speech(); m.key = new ArrayList<String>(b.keys); return; }
        int at = b.keys.lastIndexOf(m.key.get(m.key.size() - 1));
        m.key = new ArrayList<String>(b.keys);
        if (at < 0 || at >= b.keys.size() - 1) return;
        StringBuilder s = new StringBuilder();
        for (int i = at + 1; i < b.keys.size(); i++) s.append(b.say.get(i)).append(' ');
        add(Page.speakable(s.toString()), b.keys.subList(at + 1, b.keys.size()), b, now);
    }

    private void trim() {
        int off = 0;
        for (int k = items.size() - 1; k >= 0; k--) {
            Item i = items.get(k);
            if (i.state == QUEUED && !i.on && ++off > BEHIND) i.state = DONE;
        }
    }

    private void next(long now) {
        if (held) return;
        for (Item i : new ArrayList<Item>(items)) {
            if (cur != null && ahead != null) return;
            if (i.state != QUEUED) continue;
            if (i.text.isEmpty()) { i.state = DONE; continue; }
            i.state = SPEAKING;
            i.started = now;
            if (cur == null) cur = i; else ahead = i;
            out.speak(i.id, i.text);
        }
        if (cur == null) out.idle();
    }

    synchronized void done(int id, long now) {
        if (ahead != null && ahead.id == id) { ahead.state = DONE; ahead = null; }
        else if (cur != null && cur.id == id) { cur.state = DONE; advance(now); }
        else return;
        next(now);
    }

    private void advance(long now) { cur = ahead; ahead = null; if (cur != null) cur.started = now; }

    /** Se a voz não avisar que terminou, segue em frente assim mesmo. */
    private void watchdog(long now) {
        if (cur != null && now - cur.started > 9000 + cur.text.length() * 250L) { cur.state = DONE; advance(now); }
    }

    /** Cartão ou modo toque aberto: a leitura espera. */
    synchronized void hold(boolean h, long now) {
        if (held == h) return;
        held = h;
        if (h) { if (cur != null) cur.state = QUEUED; if (ahead != null) ahead.state = QUEUED; cur = ahead = null; out.idle(); } else next(now);
    }

    synchronized void reset() {
        boolean was = cur != null;
        items.clear();
        cur = ahead = null;
        if (was) out.silence();
        out.idle();
    }

    /** Nada sendo falado nem na fila. */
    synchronized boolean quiet() {
        if (held || cur != null) return false;
        for (Item i : items) if (i.state == QUEUED) return false;
        return true;
    }

    synchronized String speaking(int id) { return cur != null && cur.id == id ? cur.text : ahead != null && ahead.id == id ? ahead.text : null; }

    /** O balão que está nesta posição: topo ou base batendo, e mesma coluna. */
    private Item at(Page.Block b, Set<Item> taken) {
        Item best = null;
        float bs = 1e9f;
        for (Item m : items) {
            if (m.word || taken.contains(m)) continue;
            float l = Math.max(m.line, b.lineH), dy = Math.min(Math.abs(m.y0 - b.y0), Math.abs(m.y1 - b.y1));
            float over = Math.min(m.x1, b.x1) - Math.max(m.x0, b.x0), min = Math.min(m.x1 - m.x0, b.x1 - b.x0);
            if (dy > 0.9f * l || over < 0.5f * min) continue;
            if (dy > 0.4f * l && overlap(b.keys, m.key) == 0) continue;
            if (dy < bs) { bs = dy; best = m; }
        }
        return best;
    }

    private Item similar(List<String> k, Set<Item> taken) {
        Item best = null;
        float bs = 0.68f;
        for (Item m : items) {
            if (m.word || m.key.size() < 2 || taken.contains(m)) continue;
            int o = overlap(k, m.key);
            float s = Math.max(o / (float) k.size(), m.key.size() >= 3 ? o / (float) m.key.size() : 0);
            if (s > bs || (s == bs && best != null && m.seen > best.seen)) { bs = s; best = m; }
        }
        return best;
    }

    private static int overlap(List<String> a, List<String> b) {
        List<String> r = new ArrayList<String>(b);
        int n = 0;
        for (String s : a) if (r.remove(s)) n++;
        return n;
    }
}
