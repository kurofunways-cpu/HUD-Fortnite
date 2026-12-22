package app.manhwavoz;

import java.io.IOException;
import java.io.InputStream;

/** Descompactador bzip2 mínimo (o Android não traz um). */
final class Bunzip2 extends InputStream {
    private final InputStream in;
    private int bits, live, level;
    private int[] tt;
    private int left, pos, run, same, prev = -1;
    private int crc, want, all;
    private boolean end;
    private static final int[] CRC = new int[256];
    static {
        for (int i = 0; i < 256; i++) { int c = i << 24; for (int k = 0; k < 8; k++) c = c < 0 ? c << 1 ^ 0x04c11db7 : c << 1; CRC[i] = c; }
    }

    Bunzip2(InputStream i) throws IOException {
        in = i;
        if (get(8) != 'B' || get(8) != 'Z' || get(8) != 'h') throw new IOException("bz2");
        level = get(8) - '0';
        if (level < 1 || level > 9) throw new IOException("bz2");
        tt = new int[level * 100000];
        block();
    }

    private int get(int n) throws IOException {
        while (live < n) {
            int b = in.read();
            if (b < 0) throw new IOException("bz2 cortado");
            bits = bits << 8 | b;
            live += 8;
        }
        live -= n;
        return bits >>> live & (1 << n) - 1;
    }

    private void block() throws IOException {
        long magic = (long) get(24) << 24 | get(24);
        want = get(16) << 16 | get(16);
        if (magic == 0x177245385090L) {
            if (want != all) throw new IOException("bz2 soma");
            end = true;
            return;
        }
        if (magic != 0x314159265359L) throw new IOException("bz2 bloco");
        if (get(1) != 0) throw new IOException("bz2 antigo");
        int origin = get(24), used = get(16), n = 0;
        int[] seq = new int[256];
        for (int i = 0; i < 16; i++) if ((used >> 15 - i & 1) != 0) { int m = get(16); for (int j = 0; j < 16; j++) if ((m >> 15 - j & 1) != 0) seq[n++] = i * 16 + j; }
        int groups = get(3), sels = get(15), size = n + 2;
        if (groups < 2 || groups > 6 || sels < 1 || n == 0) throw new IOException("bz2");
        byte[] sel = new byte[sels];
        int[] mtf = {0, 1, 2, 3, 4, 5};
        for (int i = 0; i < sels; i++) {
            int j = 0;
            while (get(1) != 0) if (++j >= groups) throw new IOException("bz2");
            int v = mtf[j];
            for (; j > 0; j--) mtf[j] = mtf[j - 1];
            mtf[0] = v;
            sel[i] = (byte) v;
        }
        int[][] limit = new int[groups][22], base = new int[groups][22], perm = new int[groups][258];
        int[] min = new int[groups];
        for (int g = 0; g < groups; g++) {
            int[] len = new int[size];
            int l = get(5);
            for (int i = 0; i < size; i++) {
                while (get(1) != 0) l += get(1) == 0 ? 1 : -1;
                if (l < 1 || l > 20) throw new IOException("bz2");
                len[i] = l;
            }
            int k = 0, code = 0;
            min[g] = 21;
            for (int b = 1; b <= 20; b++) {
                int first = k;
                for (int i = 0; i < size; i++) if (len[i] == b) perm[g][k++] = i;
                int cnt = k - first;
                if (cnt > 0 && min[g] == 21) min[g] = b;
                base[g][b] = first - code;
                code += cnt;
                limit[g][b] = code - 1; // maior código com b bits (ou menor que o primeiro, se não houver)
                if (cnt == 0) limit[g][b] = -1;
                code <<= 1;
            }
        }
        int[] list = seq.clone(), count = new int[257];
        int cnt = 0, s = 0, g = 0, rep = 0, add = 1;
        for (int k = 0; ; k++) {
            if (k % 50 == 0) { if (s >= sels) throw new IOException("bz2"); g = sel[s++]; }
            int b = min[g], v = get(b);
            while (v > limit[g][b] || limit[g][b] < 0) { if (++b > 20) throw new IOException("bz2"); v = v << 1 | get(1); }
            int sym = perm[g][v + base[g][b]];
            if (sym <= 1) { rep += add << sym; add <<= 1; continue; }
            if (rep > 0) {
                if (cnt + rep > tt.length) throw new IOException("bz2");
                int c = list[0];
                count[c + 1] += rep;
                while (rep > 0) { tt[cnt++] = c; rep--; }
                add = 1;
            }
            if (sym == n + 1) break;
            int j = sym - 1, c = list[j];
            System.arraycopy(list, 0, list, 1, j);
            list[0] = c;
            if (cnt >= tt.length) throw new IOException("bz2");
            tt[cnt++] = c;
            count[c + 1]++;
        }
        for (int i = 0; i < 256; i++) count[i + 1] += count[i];
        for (int i = 0; i < cnt; i++) { int c = tt[i] & 255; tt[count[c]++] |= i << 8; }
        if (origin >= cnt) throw new IOException("bz2");
        pos = tt[origin] >>> 8;
        left = cnt;
        run = 0; same = 0; prev = -1; crc = -1;
    }

    private void finish() throws IOException {
        if (~crc != want) throw new IOException("bz2 soma");
        all = (all << 1 | all >>> 31) ^ want;
        block();
    }

    @Override public int read() throws IOException { byte[] b = new byte[1]; return read(b, 0, 1) < 0 ? -1 : b[0] & 255; }

    @Override public int read(byte[] o, int off, int n) throws IOException {
        int k = 0;
        while (k < n) {
            if (run > 0) {
                run--;
                o[off + k++] = (byte) prev;
                crc = crc << 8 ^ CRC[crc >>> 24 ^ prev];
                continue;
            }
            if (left == 0) {
                if (end) break;
                finish();
                continue;
            }
            int e = tt[pos], c = e & 255;
            pos = e >>> 8;
            left--;
            if (same == 4) { run = c; same = 0; continue; }
            if (c == prev) same++; else { same = 1; prev = c; }
            o[off + k++] = (byte) c;
            crc = crc << 8 ^ CRC[crc >>> 24 ^ c];
        }
        return k == 0 && n > 0 ? -1 : k;
    }

    @Override public void close() throws IOException { tt = null; in.close(); }
}
