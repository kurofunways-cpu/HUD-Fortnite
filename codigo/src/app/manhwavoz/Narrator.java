package app.manhwavoz;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;

/**
 * Decide o que falar enquanto a página rola: cada balão uma vez só, na ordem de leitura,
 * sem repetir quando ele muda de lugar na tela e sem ficar muito atrás de quem está lendo.
 */
final class Narrator {
    interface Out { void speak(int id, String text); void silence(); void idle(); }

    private static final int QUEUED = 0, SPEAKING = 1, DONE = 2; // SPEAKING inclui o próximo, já entregue ao motor de voz
    private static final long FORGET = 20000;   // sumiu da tela há mais que isto: pode ler de novo se voltar
    private static final int BEHIND = 2;        // quantos balões fora da tela ainda valem a pena falar

    private static final class Item {
        int id, state;
        String text;
        List<String> key;
        float x, y, line;
        long seen, started;
        boolean on, word;
    }

    private static final Set<String> MENU = new HashSet<String>(Arrays.asList(("chapter chapters episode episodes ep ch next previous prev comments comment home library search settings share menu back login log sign in up "
            + "out download list all vol volume of the to bookmark bookmarks follow like likes subscribe reply report loading page pages read more latest first last season prologue epilogue notice am pm new").split(" ")));
    private static final Set<String> PT = new HashSet<String>(Arrays.asList(("que nao voce uma para com isso esta em um seu sua foi mais dos das pelo pela ele ela eu tem mensagem hoje como mas por se os na ao sem meu minha tela "
            + "configuracoes conversas pesquisar entrar sair voltar abrir fechar agora aqui").split(" ")));

    private final Out out;
    private final List<Item> items = new ArrayList<Item>();
    private Item cur, ahead; // ahead: o próximo balão, entregue antes para o motor já ir gerando o som
    private int seq;
    private boolean held;

    Narrator(Out o) { out = o; }

    /** Texto que vale a pena ler: inglês, e não menu do app, marca d'água ou outro idioma. */
    static boolean worth(Page.Block b) {
        if (b.keys.isEmpty()) return false;
        String raw = b.text.toString().toLowerCase(java.util.Locale.US);
        if (raw.matches("(?s).*(www|https?:|\\.\\s?(com|net|org|gg|io|me|xyz|to)\\b|discord|patreon|scans?\\b|webtoon).*")) return false;
        int menu = 0, pt = 0, known = 0, n = b.keys.size();
        for (int i = 0; i < n; i++) {
            String k = b.keys.get(i);
            if (MENU.contains(k)) menu++;
            if (PT.contains(k)) pt++;
            if (b.known.get(i)) known++;
        }
        if (menu == n && (n > 1 || !k1(b))) return false;
        if (pt >= 2 && pt * 4 >= n) return false;
        return known * 2 >= n && known > 0;
    }

    /** Uma palavra de menu sozinha, mas com pontuação de fala ("NEXT!"), é fala. */
    private static boolean k1(Page.Block b) { return b.text.toString().matches("(?s).*[!?…]\\s*$|.*\\.\\.\\.\\s*$"); }

    /** Nova leitura da tela. top/bottom: faixa realmente visível, sem a nossa barra. */
    synchronized void feed(List<Page.Block> blocks, float top, float bottom, long now) {
        watchdog(now);
        for (Iterator<Item> it = items.iterator(); it.hasNext(); ) {
            Item i = it.next();
            if (i.on) i.seen = now; // estava na tela até agora
            else if (i.state == DONE && now - i.seen > FORGET) { it.remove(); continue; }
            i.on = false;
        }
        int n = blocks.size();
        Item[] hit = new Item[n];
        // 1º: balões com texto suficiente para serem reconhecidos; eles dizem quanto a página andou
        List<Float> moves = new ArrayList<Float>();
        for (int i = 0; i < n; i++) {
            Page.Block b = blocks.get(i);
            if (b.keys.size() < 3) continue;
            Item m = similar(b.keys);
            if (m != null) { hit[i] = m; if (Math.abs(m.key.size() - b.keys.size()) <= 1) moves.add(mid(b) - m.y); }
        }
        java.util.Collections.sort(moves);
        Float shift = moves.isEmpty() ? null : moves.get(moves.size() / 2);
        // 2º: balões curtos ("What?!") são reconhecidos pela posição esperada
        for (int i = 0; i < n; i++) {
            Page.Block b = blocks.get(i);
            if (hit[i] != null || b.keys.isEmpty()) continue;
            for (Item m : items) {
                if (m.word || overlap(b.keys, m.key) < b.keys.size() * 0.5f) continue;
                boolean near = shift != null ? Math.abs(m.y + shift - mid(b)) < 2.2f * m.line + Math.abs(m.key.size() - b.keys.size()) * m.line && Math.abs(m.x - midX(b)) < 160
                        : b.keys.size() >= 3 || m.key.equals(b.keys);
                if (near) { hit[i] = m; break; }
            }
        }
        if (shift != null) for (Item m : items) m.y += shift; // a página andou: acompanha também o que saiu da tela
        for (int i = 0; i < n; i++) {
            Page.Block b = blocks.get(i);
            Item m = hit[i];
            boolean cut = b.y1 > bottom - 0.45f * b.lineH || b.y0 < top + 0.2f * b.lineH; // ainda entrando ou já saindo
            if (m != null) {
                m.seen = now; m.on = true; m.x = midX(b); m.y = mid(b); m.line = b.lineH;
                if (!cut && b.keys.size() > m.key.size() + 1 && overlap(m.key, b.keys) >= m.key.size() * 0.7f) grow(m, b, now);
                continue;
            }
            if (cut || !worth(b)) continue;
            add(b.speech(), b.keys, b, now);
        }
        trim();
        next(now);
    }

    /** Modo "só palavras novas". */
    synchronized void words(List<String> ws, long now) {
        watchdog(now);
        for (String w : ws) { Item i = add(Page.speakable(w), java.util.Collections.singletonList(w), null, now); i.word = true; }
        int q = 0;
        for (int k = items.size() - 1; k >= 0; k--) { Item i = items.get(k); if (i.state == DONE) items.remove(k); else if (i.state == QUEUED && ++q > 8) items.remove(k); }
        next(now);
    }

    private Item add(String text, List<String> key, Page.Block b, long now) {
        Item i = new Item();
        i.id = ++seq; i.text = text; i.key = new ArrayList<String>(key); i.seen = now; i.on = true;
        if (b != null) { i.x = midX(b); i.y = mid(b); i.line = b.lineH; }
        items.add(i);
        return i;
    }

    /** O balão apareceu mais completo que antes: troca o que está na fila, ou fala só o que faltou. */
    private void grow(Item m, Page.Block b, long now) {
        if (m.state == QUEUED) { m.text = b.speech(); m.key = new ArrayList<String>(b.keys); return; }
        String tail = m.key.get(m.key.size() - 1);
        int at = b.keys.lastIndexOf(tail);
        m.key = new ArrayList<String>(b.keys);
        if (at < 0 || at >= b.keys.size() - 1) return;
        StringBuilder s = new StringBuilder();
        for (int i = at + 1; i < b.keys.size(); i++) s.append(b.say.get(i)).append(' ');
        Item r = add(Page.speakable(s.toString()), b.keys.subList(at + 1, b.keys.size()), b, now);
        r.y = mid(b);
    }

    private void trim() {
        int off = 0;
        for (int k = items.size() - 1; k >= 0; k--) {
            Item i = items.get(k);
            if (i.state == QUEUED && !i.on && ++off > BEHIND) i.state = DONE;
        }
        while (items.size() > 120) items.remove(0);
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

    /** Se o motor de voz não avisar que terminou, segue em frente assim mesmo. */
    private void watchdog(long now) {
        if (cur != null && now - cur.started > 6000 + cur.text.length() * 220L) { cur.state = DONE; advance(now); }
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

    private Item similar(List<String> k) {
        Item best = null;
        float bs = 0.68f;
        for (Item m : items) {
            if (m.word || m.key.size() < 2) continue;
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

    private static float mid(Page.Block b) { return (b.y0 + b.y1) / 2; }
    private static float midX(Page.Block b) { return (b.x0 + b.x1) / 2; }
}
