package app.bolha;
/** Lógica da detecção, sem celular. */
public class K {
    static int n;
    static void ok(boolean b, String w) { n++; if (!b) throw new AssertionError(w); }
    static Keep.Seen s(Object... e) { Keep.Seen s = new Keep.Seen("x", "app.bolha.OpenActivity"); for (int i = 0; i < e.length; i += 3) s.add((Integer) e[i], (String) e[i + 1], (String) e[i + 2], i); return s; }
    public static void main(String[] a) {
        ok(s(2, "home", "H").state() == Keep.WAIT, "ainda não abriu");
        ok(s(2, "home", "H", 1, "x", "A").state() == Keep.WINDOW, "janela");
        ok(s(2, "home", "H", 1, "x", "A", 23, "home", "H").state() == Keep.FULL, "cheia");
        ok(s(2, "home", "H", 1, "x", "A", 23, "home", "H", 1, "home", "H").state() == Keep.WINDOW, "voltou para janela");
        ok(s(2, "app.kuro", "app.bolha.MainActivity", 1, "x", "A", 23, "app.kuro", "app.bolha.MainActivity").state() == Keep.FULL, "teste feito de dentro do Kuro");
        ok(s(1, "app.kuro", "app.bolha.OpenActivity", 1, "x", "A", 23, "app.kuro", "app.bolha.OpenActivity").state() == Keep.WINDOW, "ponte da Xiaomi não conta");
        ok(s(1, "x", "A", 2, "x", "A", 1, "x", "B", 23, "x", "A").state() == Keep.WINDOW, "tela de entrada trocada");
        ok(s(1, "x", "A", 23, "home", "H", 1, "home", "H", 2, "x", "A", 23, "x", "A").state() == Keep.GONE, "usuário saiu");
        ok(s(2, "home", "H", 1, "x", "B", 23, "home", "H", 2, "x", "B", 1, "x", "B", 23, "x", "B").state() == Keep.FULL, "cópia nova com telas de mesmo nome");
        ok(s(2, "home", "H", 1, "x", "B", 2, "x", "B", 1, "home", "H", 23, "x", "B").state() == Keep.GONE, "voltou ao início");
        Keep.Seen z = s(1, "x", "A", 2, "x", "A", 1, "x", "B", 1, "x", "B");
        ok(z.fresh == 6 && z.moved == 9, "tela nova e última tela");
        for (String m : new String[]{"android", "oppo", "xiaomi"}) for (int f = 0; f < 3; f++) for (int t = 1; t <= 5; t++) { int w = Keep.way(t, f, m); ok(w >= 0 && w <= 2 && (t > 3 || w == f), m + f + t); }
        System.out.println(n + " verificações ok");
    }
}
