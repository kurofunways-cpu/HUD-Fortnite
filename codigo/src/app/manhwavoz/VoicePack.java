package app.manhwavoz;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;

/** Baixa a voz humana uma única vez, da publicação oficial do sherpa-onnx, e deixa pronta para usar. */
final class VoicePack {
    static final String URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2";
    static final long SIZE = 128774318L;
    private static final String[] FILES = {"duration_predictor.int8.onnx", "text_encoder.int8.onnx", "vector_estimator.int8.onnx", "vocoder.int8.onnx", "tts.json", "unicode_indexer.bin", "voice.bin"};
    private static final long[] SIZES = {3700147, 36416150, 78400833, 25991073, 8253, 262144, 517168};

    interface Progress { void at(int percent); boolean cancelled(); }

    static boolean ready(File dir) {
        for (int i = 0; i < FILES.length; i++) if (new File(dir, FILES[i]).length() != SIZES[i]) return false;
        return true;
    }

    /** Continua de onde parou se a internet cair. */
    static void fetch(String url, File part, long size, Progress p) throws IOException {
        long mark = part.length();
        for (int tries = 0; part.length() < size; tries++) {
            long have = part.length();
            if (have > mark + 1000000) { tries = 0; mark = have; } // está andando: não desiste
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            try {
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setRequestProperty("User-Agent", "ManhwaVoz");
                if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
                int code = c.getResponseCode();
                if (code == 200) have = 0; else if (code != 206) throw new IOException("HTTP " + code);
                InputStream in = c.getInputStream();
                RandomAccessFile f = new RandomAccessFile(part, "rw");
                try {
                    f.setLength(have);
                    f.seek(have);
                    byte[] b = new byte[1 << 16];
                    int n;
                    while ((n = in.read(b)) > 0) {
                        f.write(b, 0, n);
                        have += n;
                        p.at((int) (have * 90 / size));
                        if (p.cancelled()) throw new IOException("cancelado");
                    }
                } finally { f.close(); in.close(); }
            } catch (IOException e) {
                if (tries >= 4 || p.cancelled()) throw e;
                try { Thread.sleep(2000L << tries); } catch (InterruptedException x) { throw e; }
            } finally { c.disconnect(); }
        }
        if (part.length() != size) { part.delete(); throw new IOException("tamanho errado"); }
    }

    /** Abre o .tar.bz2 e guarda só os arquivos conhecidos, sem confiar nos caminhos de dentro dele. */
    static void unpack(File part, File dir, Progress p) throws IOException {
        dir.mkdirs();
        long total = 0, done = 0;
        for (long s : SIZES) total += s;
        InputStream in = new Bunzip2(new BufferedInputStream(new FileInputStream(part), 1 << 16));
        try {
            byte[] h = new byte[512], b = new byte[1 << 16];
            while (full(in, h, 512) && h[0] != 0) {
                String name = text(h, 0, 100);
                name = name.substring(name.lastIndexOf('/') + 1);
                long left = Long.parseLong(text(h, 124, 12).trim(), 8), pad = (512 - left % 512) % 512;
                int k = -1;
                for (int i = 0; i < FILES.length; i++) if (FILES[i].equals(name) && SIZES[i] == left) k = i;
                OutputStream o = k < 0 ? null : new FileOutputStream(new File(dir, name));
                try {
                    while (left > 0) {
                        int n = in.read(b, 0, (int) Math.min(left, b.length));
                        if (n < 0) throw new IOException("arquivo cortado");
                        if (o != null) { o.write(b, 0, n); done += n; p.at(90 + (int) (done * 10 / total)); }
                        left -= n;
                    }
                } finally { if (o != null) o.close(); }
                if (pad > 0 && !full(in, h, (int) pad)) break;
            }
        } finally { in.close(); }
        if (!ready(dir)) throw new IOException("voz incompleta");
    }

    private static boolean full(InputStream in, byte[] b, int n) throws IOException {
        for (int k = 0; k < n; ) { int r = in.read(b, k, n - k); if (r < 0) return false; k += r; }
        return true;
    }

    private static String text(byte[] b, int o, int n) throws IOException {
        int e = o;
        while (e < o + n && b[e] != 0) e++;
        return new String(b, o, e - o, "UTF-8");
    }
}
