package app.manhwavoz;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Dicionário offline: busca binária direto nos bytes do arquivo (palavra|rank|IPA|fala|tradução). */
final class Dict {
    static final class Entry {
        String word, ipa, say, trans;
        int rank;
        boolean fixed; // o texto lido foi corrigido
    }

    private static final Charset UTF8 = Charset.forName("UTF-8");
    private static final Set<String> SHORT = new HashSet<String>(Arrays.asList(
            "i", "a", "of", "to", "in", "is", "it", "my", "we", "he", "me", "no", "do", "so", "on", "be", "at", "by", "us", "up", "or", "if", "as", "am", "go", "an"));

    private final byte[] data;

    Dict(byte[] d) { data = d; }

    static byte[] readAll(InputStream in) throws IOException {
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream(1 << 16);
            byte[] b = new byte[1 << 16];
            int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return o.toByteArray();
        } finally { in.close(); }
    }

    Entry find(String w) {
        if (w == null || w.isEmpty()) return null;
        byte[] k = w.getBytes(UTF8);
        int lo = 0, hi = data.length;
        while (lo < hi) {
            int mid = (lo + hi) >>> 1, s = mid;
            while (s > lo && data[s - 1] != '\n') s--;
            int c = cmp(s, k);
            if (c == 0) return parse(s);
            if (c < 0) {
                int e = mid;
                while (e < hi && data[e] != '\n') e++;
                lo = e + 1;
            } else hi = s;
        }
        return null;
    }

    private int cmp(int s, byte[] k) {
        int i = 0;
        while (true) {
            int a = s + i < data.length ? data[s + i] & 255 : '|';
            boolean endA = a == '|', endB = i >= k.length;
            if (endA && endB) return 0;
            if (endA) return -1;
            if (endB) return 1;
            int d = a - (k[i] & 255);
            if (d != 0) return d;
            i++;
        }
    }

    private Entry parse(int s) {
        int e = s;
        while (e < data.length && data[e] != '\n') e++;
        String[] p = new String(data, s, e - s, UTF8).split("\\|", -1);
        Entry r = new Entry();
        r.word = p[0]; r.rank = Integer.parseInt(p[1]); r.ipa = p[2]; r.say = p[3]; r.trans = p[4];
        return r;
    }

    /** Deixa só letras e apóstrofos, em minúsculas. */
    static String clean(String t) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < t.length(); i++) {
            char c = Character.toLowerCase(t.charAt(i));
            if (c == '\u2019' || c == '\u2018' || c == '`') c = '\'';
            if ((c >= 'a' && c <= 'z') || c == '\'') b.append(c);
        }
        int a = 0, z = b.length();
        while (a < z && b.charAt(a) == '\'') a++;
        while (z > a && b.charAt(z - 1) == '\'') z--;
        return b.substring(a, z);
    }

    /** Contrações que perderam o apóstrofo na leitura. */
    private static final java.util.Map<String, String> CUT = new java.util.HashMap<String, String>();
    static {
        for (String c : ("don't doesn't didn't isn't aren't wasn't weren't wouldn't shouldn't couldn't can't won't hasn't haven't hadn't ain't i'm i've you're you've you'll you'd they're they've they'll they'd "
                + "we've that's what's who's he's she's there's here's where's how's should've could've would've must've might've that'll it'll she'd he'd who'd y'all ma'am").split(" ")) {
            CUT.put(c.replace("'", ""), c);
            if (c.endsWith("n't") && !c.equals("can't") && !c.equals("won't") && !c.equals("don't") && !c.equals("ain't")) CUT.put(c.substring(0, c.length() - 2), c); // DIDN'
        }
        CUT.remove("hed"); CUT.remove("shed"); CUT.remove("whos");
        CUT.put("whos", "who's");
    }

    /** Letras que o leitor costuma confundir em fontes de quadrinho. */
    private static final String[] LOOK = {"il", "ij", "lj", "it", "lt", "od", "oc", "oq", "og", "gq", "gc", "ft", "fp", "ec", "eo", "ae", "ao", "nh", "nm", "nu", "uv", "vy", "uw", "vw", "rn", "kh", "bh", "bd", "pr", "sg", "zs", "tr", "yj", "ce", "do", "da", "hk", "rf", "lf", "if", "mh", "qa"};

    /** Nomes e tratamentos coreanos curtos, para não virarem palavras inglesas. */
    private static final Set<String> NAMES = new HashSet<String>(Arrays.asList(("baek paek choi jung jeong jang kang yoon yun shin seo seok ahn hwang kwon ryu nam gong cha chae joon jun hyun hoon woo soo min jin jae tae seung yeon eun hee kyung sang dong gyu kyu bae noh heo moon "
            + "hyung oppa noona unnie sunbae hubae seonbae murim dantian neidan igris beru dokja raon cale").split(" ")));

    private static boolean alike(char a, char b) {
        for (String p : LOOK) if ((p.charAt(0) == a && p.charAt(1) == b) || (p.charAt(0) == b && p.charAt(1) == a)) return true;
        return false;
    }

    private static Entry mark(Entry e) { if (e != null) e.fixed = true; return e; }

    /** Procura a palavra tolerando erros comuns de leitura e letras esticadas (NOOOO). */
    Entry lookup(String raw) {
        String w = clean(raw);
        boolean quote = raw.endsWith("'") || raw.endsWith("\u2019");
        if (quote && (w.equals("can") || w.equals("won") || w.equals("don") || w.equals("ain"))) return mark(find(w + "'t"));
        String c = CUT.get(w);
        if (c != null) return mark(find(c));
        String fix = raw.replace('0', 'o').replace('1', 'i').replace('|', 'i').replace('5', 's').replace('$', 's').replace('6', 'g').replace('9', 'g').replace('8', 'b').replace('3', 'e').replace('4', 'a').replace('7', 't');
        boolean digits = !fix.equals(raw);
        if (digits) {
            w = clean(fix);
            Entry e = find(w);
            if (e != null) return mark(e);
        }
        Entry e = find(w);
        if (e != null) return e.rank > 25000 ? common(e) : e;
        if (w.endsWith("'s") && w.length() > 3) { e = find(w.substring(0, w.length() - 2)); if (e != null) return e; }
        String two = w.replaceAll("(.)\\1{2,}", "$1$1"), one = w.replaceAll("(.)\\1{2,}", "$1");
        if (!two.equals(w)) { e = find(one); if (e == null) e = find(two); return e; }
        if (w.endsWith("in") && quote) { e = find(w + "g"); if (e != null) return e; }
        return mark(near(w));
    }

    /** Palavra raríssima a uma letra parecida de outra muito comum: quase sempre é erro de leitura (DIO → did). */
    private Entry common(Entry e) {
        String w = e.word;
        if (w.length() < 3 || w.length() > 5 || !e.trans.isEmpty() || NAMES.contains(w)) return e; // tem tradução: é palavra de verdade
        Entry best = null;
        for (int i = 0; i < w.length(); i++) for (char c = 'a'; c <= 'z'; c++) {
            if (!alike(w.charAt(i), c)) continue;
            Entry k = find(w.substring(0, i) + c + w.substring(i + 1));
            if (k != null && k.rank <= 300 && (best == null || k.rank < best.rank)) best = k;
        }
        return best != null ? mark(best) : e;
    }

    /** Palavra desconhecida: a mais provável a uma letra de distância. Nomes próprios ficam como estão. */
    private Entry near(String w) {
        int n = w.length();
        if (n < 3 || n > 18 || w.indexOf('\'') >= 0 || NAMES.contains(w)) return null;
        Entry best = null;
        double bs = 1e9;
        for (int i = 0; i <= n; i++) {
            String a = w.substring(0, i), z = w.substring(i);
            for (char c = 'a'; c <= 'z'; c++) {
                boolean thin = c == 'i' || c == 'l' || c == 't' || c == 'r';
                if (i < n && c != w.charAt(i)) { double s = rate(a + c + z.substring(1), n, alike(w.charAt(i), c)); if (s < bs) { bs = s; best = got; } }
                double s = rate(a + c + z, n, thin || (i > 0 && w.charAt(i - 1) == c));
                if (s < bs) { bs = s; best = got; }
            }
            if (i < n && !(i == n - 1 && "aeio".indexOf(w.charAt(i)) >= 0)) { // nomes costumam terminar em vogal
                char c = w.charAt(i);
                double s = rate(a + z.substring(1), n, c == 'i' || c == 'l' || c == 'j' || (i > 0 && w.charAt(i - 1) == c));
                if (s < bs) { bs = s; best = got; }
            }
        }
        return best;
    }

    private Entry got;

    private double rate(String t, int n, boolean alike) {
        if (t.length() < 3) return 1e9;
        Entry e = find(t);
        if (e == null) return 1e9;
        int max = alike ? (n <= 3 ? 1200 : n == 4 ? 4000 : 20000) : (n < 6 ? 0 : n == 6 ? 3000 : 8000);
        if (e.rank > max) return 1e9;
        got = e;
        return (alike ? 2 : 6) + Math.log(e.rank + 50);
    }

    /** ICAME → i, came. */
    List<String> headI(String w) {
        if (w.length() < 4 || w.charAt(0) != 'i' || find(w) != null || NAMES.contains(w)) return null;
        Entry e = find(w.substring(1));
        return e != null && e.rank <= 2500 && e.word.length() >= 3 ? Arrays.asList("i", e.word) : null;
    }

    /** LAYA → lay, a (só quando a primeira parte é bem comum). */
    List<String> tailA(String w) {
        Entry e = find(w.substring(0, w.length() - 1));
        return e != null && e.rank <= 3000 ? Arrays.asList(e.word, "a") : null;
    }

    /** Separa palavras que o leitor juntou (IDON'TKNOW → i, don't, know). Null se não der. */
    List<String> split(String w) {
        int n = w.length();
        if (n < 5 || n > 40) return null;
        double[] best = new double[n + 1];
        int[] from = new int[n + 1];
        Arrays.fill(best, 1e9);
        best[0] = 0;
        for (int i = 1; i <= n; i++)
            for (int j = Math.max(0, i - 16); j < i; j++) {
                if (best[j] >= 1e9) continue;
                String s = w.substring(j, i);
                if (s.length() < 3 && !SHORT.contains(s)) continue;
                Entry e = find(CUT.containsKey(s) ? CUT.get(s) : s);
                if (e == null || e.rank > (s.length() >= 5 ? 20000 : 6000)) continue;
                double c = best[j] + Math.log(e.rank + 20) + 3;
                if (c < best[i]) { best[i] = c; from[i] = j; }
            }
        if (best[n] >= 1e9) return null;
        List<String> out = new ArrayList<String>();
        for (int i = n; i > 0; i = from[i]) { String s = w.substring(from[i], i); out.add(0, CUT.containsKey(s) ? CUT.get(s) : s); }
        if (out.size() < 2 || best[n] / n > 3.0 ) return null;
        if (out.size() > 2 && n <= 3 * out.size() && w.indexOf('\'') < 0) // nomes como CALLISTO não são "call is to"
            for (String t : out) { Entry e = find(t); if (e == null || e.rank > (n >= 10 ? 1000 : 120)) return null; }
        return out;
    }
}
