package app.manhwavoz;

/** Mede quanto a página andou entre dois quadros, só pela soma de brilho de cada linha de pixels. */
final class Scroll {
    static final int LOST = Integer.MIN_VALUE;
    private Scroll() { }

    /** a = antes, b = agora. Negativo quando o conteúdo sobe (rolando para baixo). samples = pixels somados por linha. */
    static int between(int[] a, int[] b, int from, int to, int samples) {
        if (a == null || b == null || a.length != b.length || to - from < 40) return LOST;
        int h = to - from, best = LOST, reach = h * 3 / 4;
        long bs = Long.MAX_VALUE;
        for (int d = 0; d <= reach; d = d > 0 ? -d : -d + 1) { // 0, 1, -1, 2, -2…: empate fica com o menor movimento
            if (d == -reach) break;
            int s = Math.max(from, from + d), e = Math.min(to, to + d), n = 0;
            long sum = 0;
            for (int y = s; y < e; y += 2) { sum += Math.abs(a[y - d] - b[y]); n++; }
            sum = sum * 64 / Math.max(1, n);
            if (sum < bs) { bs = sum; best = d; }
        }
        // conteúdo novo demais (pulou de página, trocou de app): não dá para confiar
        double err = bs / 64.0 / samples, var = 0;
        for (int y = from + 1; y < to; y++) var += Math.abs(b[y] - b[y - 1]);
        var = var / (to - from - 1) / samples;
        return err > 5 + var * 1.2 ? LOST : best;
    }
}
