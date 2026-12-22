package app.manhwavoz;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/** Texto de uma tela: palavras com posição, agrupadas em balões. */
final class Page {
    static final class Word {
        String raw, key;           // como apareceu / forma do dicionário
        float x0, y0, x1, y1;      // em pixels do quadro capturado
        Dict.Entry e;
        Block block;
        boolean isNew, known;
    }

    static final class Block {
        float x0, y0, x1, y1, lineH;
        final StringBuilder text = new StringBuilder();
        // uma posição por palavra: forma do dicionário, texto a falar (com pontuação) e se é inglês conhecido
        final List<String> keys = new ArrayList<String>(), say = new ArrayList<String>();
        final List<Boolean> known = new ArrayList<Boolean>();
        final List<Word> ws = new ArrayList<Word>();
        String prefix = "";

        void put(Word w, String spoken) {
            String sub = SAY.get(w.key.isEmpty() || w.e == null ? Dict.clean(spoken) : w.key);
            if (sub != null) spoken = sub.replaceAll("([A-Z])", "\u0001$1") + tail(spoken);
            else if (w.e != null && w.e.fixed) spoken = w.e.word + tail(spoken);
            else if (w.e == null && !spoken.toLowerCase(java.util.Locale.US).matches("(?s).*[aeiouy].*")) spoken = tail(spoken); // KRRK, TSSS: a voz soletraria
            else if (w.e != null && spoken.toLowerCase(java.util.Locale.US).matches("(?s).*([a-z])\\1\\1.*")) spoken = w.e.word + spoken.replaceAll("^.*[A-Za-z]", "");
            keys.add(w.key); say.add(prefix + spoken); known.add(w.e != null); ws.add(w);
            prefix = "";
        }

        private static String tail(String s) { return s.replaceAll("(?s)^.*[A-Za-z']", "").replaceAll("^[.,]?(?=[0-9])", " "); }

        /** Ajustes que dependem das palavras em volta: ILL → I'll, WERE → we're. */
        void polish(Dict d) {
            for (int i = 0; i < keys.size(); i++) {
                String k = keys.get(i), next = i + 1 < keys.size() ? keys.get(i + 1) : "", prev = i > 0 ? keys.get(i - 1) : "", to = null;
                boolean start = i == 0 || say.get(i - 1).matches("(?s).*[.!?…]\\s*$");
                if (k.equals("ill") && !next.isEmpty() && (start || !SICK.contains(prev))) to = "i'll";
                else if (k.equals("id") && VERB.contains(next)) to = "i'd";
                else if (k.equals("were") && start && GOING.contains(next)) to = "we're";
                else if (start && VERB.contains(next)) { if (k.equals("hell")) to = "he'll"; else if (k.equals("shell")) to = "she'll"; else if (k.equals("well")) to = "we'll"; }
                Dict.Entry e = to == null ? null : d.find(to);
                if (e == null) continue;
                keys.set(i, to);
                say.set(i, to + tail(say.get(i)));
                Word w = ws.get(i);
                if (w != null) { w.e = e; w.key = to; }
            }
        }

        /** Texto do balão pronto para a voz. */
        String speech() {
            StringBuilder b = new StringBuilder();
            for (String s : say) { if (s.trim().isEmpty()) continue; if (b.length() > 0 && s.matches("(?s).*[A-Za-z0-9].*")) b.append(' '); b.append(s); }
            return speakable(b.toString());
        }

        Word tail;                 // última palavra, se terminou em hífen
        String tailRaw;
    }

    /** Abreviações e sons que a voz leria errado. */
    private static final java.util.Map<String, String> SAY = new java.util.HashMap<String, String>();
    static {
        for (String p : ("hp=H P;mp=M P;sp=S P;ap=A P;xp=X P;exp=X P;npc=N P C;npcs=N P Cs;dps=D P S;pvp=P V P;gm=G M;mc=M C;lv=level;lvl=level;atk=attack;agi=agility;vit=vitality;tch=tsk;hmph=humph;hmmph=humph;shh=shh;shhh=shh;"
                + "pfft=pff;mr=mister;mrs=missus;ms=miss;dr=doctor;vs=versus;omg=oh my god;btw=by the way;ceo=C E O;vip=V I P;tv=T V;ok=okay;hmm=hmm;hm=hmm;mm=hmm;mmm=hmm;tsk=tsk;psst=psst;brr=brr;ugh=ugh;grr=grr;nvm=never mind;idk=I don't know").split(";"))
            SAY.put(p.substring(0, p.indexOf('=')), p.substring(p.indexOf('=') + 1));
    }
    private static java.util.Set<String> set(String s) { return new java.util.HashSet<String>(java.util.Arrays.asList(s.split(" "))); }
    private static final java.util.Set<String> SICK = set("is am was are be been feel feeling felt fell so very mentally seriously critically the an of get got look looks looked and or i'm he's she's they're you're became become terminally"),
            VERB = set("rather like love never have be say die kill do give go know think better ever always just make take need see get find show teach help let come stay wait protect be regret lose win end return become finish destroy leave"),
            GOING = set("going almost not all here in done doomed finally under leaving running out being just too so the still both getting trapped surrounded friends family safe late dead lost"),
            COUNT = set("level lv lvl chapter episode ep rank floor stage no number day part volume vol season round phase grade class year unit room gate team tier wave zone");

    final List<Block> blocks = new ArrayList<Block>();
    final List<Word> words = new ArrayList<Word>();
    int w, h;

    private static final java.util.regex.Pattern GRADE = java.util.regex.Pattern.compile("(?i)([SABCDEFG]{1,3})-((?:rank|class|tier|level|grade)\\w*\\W*)");

    static Page parse(String json, int w, int h, Dict dict) throws JSONException {
        Page p = new Page();
        p.w = w; p.h = h;
        JSONArray lines = new JSONObject(json).getJSONArray("lines");
        for (int i = 0; i < lines.length(); i++) {
            JSONObject l = lines.getJSONObject(i);
            JSONArray b = l.getJSONArray("b"), ws = l.getJSONArray("w");
            float x0 = (float) b.getDouble(0), y0 = (float) b.getDouble(1), x1 = (float) b.getDouble(2), y1 = (float) b.getDouble(3);
            Block bl = p.blockFor(x0, y0, x1, y1);
            for (int j = 0; j < ws.length(); j++) {
                JSONObject t = ws.getJSONObject(j);
                if (t.getDouble("p") < 0.5) continue;
                p.token(dict, bl, t.getString("t"), (float) t.getDouble("x0"), y0, (float) t.getDouble("x1"), y1, j == 0);
            }
        }
        for (Block k : p.blocks) k.polish(dict);
        Collections.sort(p.blocks, new Comparator<Block>() {
            public int compare(Block a, Block b) { return Float.compare(a.y0, b.y0); }
        });
        return p;
    }

    private Block blockFor(float x0, float y0, float x1, float y1) {
        float h = y1 - y0;
        for (int i = blocks.size() - 1; i >= 0; i--) {
            Block b = blocks.get(i);
            float gap = y0 - b.y1, over = Math.min(x1, b.x1) - Math.max(x0, b.x0), min = Math.min(x1 - x0, b.x1 - b.x0);
            float ratio = h / b.lineH;
            if (gap < 0.7f * h && gap > -0.7f * h && over > 0.3f * min && ratio > 0.55f && ratio < 1.8f) {
                b.x0 = Math.min(b.x0, x0); b.x1 = Math.max(b.x1, x1); b.y1 = Math.max(b.y1, y1);
                b.lineH = h;
                return b;
            }
        }
        Block b = new Block();
        b.x0 = x0; b.y0 = y0; b.x1 = x1; b.y1 = y1; b.lineH = h;
        blocks.add(b);
        return b;
    }

    private void token(Dict dict, Block bl, String raw, float x0, float y0, float x1, float y1, boolean first) {
        if (raw.matches("[l|1][.,!?…]*") && (raw.charAt(0) != '1' || bl.keys.isEmpty() || !COUNT.contains(bl.keys.get(bl.keys.size() - 1)))) raw = "I" + raw.substring(1); // o "I" sozinho às vezes é lido como L ou 1
        java.util.regex.Matcher grade = GRADE.matcher(raw);
        if (grade.matches()) { bl.prefix += grade.group(1).toUpperCase(java.util.Locale.US).replaceAll("(.)", "\u0001$1 "); x0 += (x1 - x0) * (grade.group(1).length() + 1) / raw.length(); raw = grade.group(2); } // S-RANK
        // palavra partida no fim da linha: IMPOS- / SIBLE
        if (first && bl.tail != null) {
            Word t = bl.tail;
            Dict.Entry e = dict.lookup(bl.tailRaw + raw);
            bl.tail = null;
            if (e != null) {
                t.e = e; t.key = e.word; t.raw = bl.tailRaw + raw;
                int cut = bl.text.lastIndexOf("-");
                if (cut >= 0) bl.text.setLength(cut);
                bl.text.append(raw);
                Word w2 = add(bl, raw, x0, y0, x1, y1, e);
                w2.raw = t.raw;
                int k = bl.keys.size() - 1;
                if (k >= 0) { bl.keys.set(k, e.word); bl.say.set(k, bl.tailRaw + raw); bl.known.set(k, true); }
                return;
            }
        }
        bl.tail = null;
        if (bl.text.length() > 0) bl.text.append(' ');
        bl.text.append(raw);
        int n = raw.length(), s = 0;
        boolean any = false;
        float cw = (x1 - x0) / Math.max(1, n);
        while (s < n) {
            while (s < n && !letter(raw.charAt(s))) s++;
            int e = s;
            while (e < n && (letter(raw.charAt(e)) || (raw.charAt(e) >= '0' && raw.charAt(e) <= '9'))) e++;
            if (e > s) {
                int f = e; // pontuação que vem logo depois acompanha a palavra
                while (f < n && !letter(raw.charAt(f)) && raw.charAt(f) != '-') f++;
                if (piece(dict, bl, raw.substring(s, e), raw.substring(e, f), x0 + s * cw, y0, x0 + e * cw, y1)) any = true;
            }
            s = Math.max(e, s + 1);
        }
        if (!any && raw.matches(".*[0-9].*")) { // números também são falados
            int k = bl.say.size() - 1;
            if (k >= 0) bl.say.set(k, bl.say.get(k) + " " + raw); else bl.prefix += raw + " ";
        }
        if (raw.endsWith("-") && n > 2 && !raw.endsWith("--") && !words.isEmpty()) {
            bl.tail = words.get(words.size() - 1);
            bl.tailRaw = raw.substring(0, n - 1);
        }
    }

    private static boolean letter(char c) {
        return Character.isLetter(c) || c == '\'' || c == '\u2019' || c == '|';
    }

    private boolean piece(Dict dict, Block bl, String t, String after, float x0, float y0, float x1, float y1) {
        String k = Dict.clean(t);
        if (k.isEmpty()) return false;
        Dict.Entry e = dict.lookup(t);
        if (e == null && k.length() == 4 && k.endsWith("a")) e = dict.find("a"); // LAYA
        if (e == null || (k.length() == 4 && e.word.equals("a")) || (e.rank > 25000 && !e.fixed && k.length() > 3 && k.endsWith("a")) || (e.fixed && dict.find(k) == null && dict.split(k) != null)) {
            List<String> parts = e != null && !e.fixed ? dict.tailA(k) : dict.split(k);
            if (parts != null) {
                float cw = (x1 - x0) / k.length();
                float x = x0;
                for (int i = 0; i < parts.size(); i++) {
                    String s = parts.get(i);
                    bl.put(add(bl, s, x, y0, x + s.length() * cw, y1, dict.find(s)), i == parts.size() - 1 ? s + after : s);
                    x += s.length() * cw;
                }
                return true;
            }
            if (e != null && e.word.equals("a") && k.length() == 4) e = null;
        }
        if (k.length() < 2 && !k.equals("i") && !k.equals("a")) return false;
        bl.put(add(bl, t, x0, y0, x1, y1, e), t + after);
        return true;
    }

    private Word add(Block bl, String raw, float x0, float y0, float x1, float y1, Dict.Entry e) {
        Word w = new Word();
        w.raw = raw; w.e = e; w.key = e != null ? e.word : Dict.clean(raw);
        w.x0 = x0; w.y0 = y0; w.x1 = x1; w.y1 = y1; w.block = bl;
        words.add(w);
        return w;
    }

    /** Texto pronto para a voz: caixa alta vira minúscula para não ser soletrado. */
    static String speakable(String s) {
        // tudo em minúsculas, para a voz não soletrar; \u0001 marca letras que são mesmo soletradas (HP, S-rank)
        StringBuilder q = new StringBuilder();
        String t = s.toLowerCase(java.util.Locale.US);
        for (int i = 0; i < t.length(); i++) {
            if (t.charAt(i) == 1) continue;
            q.append(i > 0 && t.charAt(i - 1) == 1 ? Character.toUpperCase(t.charAt(i)) : t.charAt(i));
        }
        s = q.toString().replace('\u2019', '\'').replaceAll("\\bi\\b(?!-)", "I");
        return s.replaceAll("[\\[\\]{}<>|_~*]", " ").replaceAll("\\s+", " ").trim();
    }

    String allText() {
        StringBuilder b = new StringBuilder();
        for (Block k : blocks) {
            String t = k.speech();
            if (t.isEmpty()) continue;
            if (b.length() > 0) b.append(". ");
            b.append(t);
        }
        return b.toString();
    }
}
