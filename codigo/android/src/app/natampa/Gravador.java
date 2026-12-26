package app.natampa;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.util.Base64;
import android.util.Log;

/** Grava o som do parry: espera o primeiro barulho, guarda o tempo certo e entrega à página. Nada vai para arquivo. */
final class Gravador {
    interface Out { void som(String kind, String data); }
    static final int PEDIDO = 71;
    private static final int TAXA = 22050;
    private volatile Thread fio;
    private int ms;

    /** Pede o microfone só quando a pessoa toca em Gravar. */
    void gravar(Activity a, int quanto, Out out) {
        ms = Math.max(200, Math.min(2000, quanto));
        if (a.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { a.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, PEDIDO); return; }
        comeca(out);
    }
    void respondeu(boolean sim, Out out) { if (sim) comeca(out); else out.som("negado", ""); }
    void para() { Thread t = fio; fio = null; if (t != null) t.interrupt(); }

    private void comeca(Out out) {
        if (fio != null) return;
        fio = new Thread(() -> {
            AudioRecord r = null;
            try {
                int min = AudioRecord.getMinBufferSize(TAXA, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
                for (int vez = 0; vez < 4 && (r == null || r.getState() != AudioRecord.STATE_INITIALIZED); vez++) { if (vez > 0) { r.release(); try { Thread.sleep(200); } catch (InterruptedException e) { return; } } // a voz da sala pode ainda estar soltando o microfone
                    r = new AudioRecord(MediaRecorder.AudioSource.MIC, TAXA, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, TAXA)); }
                if (r.getState() != AudioRecord.STATE_INITIALIZED) throw new IllegalStateException("microfone ocupado");
                r.startRecording(); out.som("ouvindo", "");
                short[] b = new short[TAXA / 50], antes = new short[TAXA / 25], tudo = new short[TAXA * ms / 1000];
                int cheio = -1; long lidos = 0; double chao = 0; int voltas = 0;
                while (fio == Thread.currentThread() && cheio < tudo.length) {
                    int n = r.read(b, 0, b.length); if (n <= 0) throw new IllegalStateException("leitura " + n);
                    lidos += n; int pico = 0; for (int i = 0; i < n; i++) pico = Math.max(pico, Math.abs(b[i]));
                    if (cheio < 0) {
                        if (++voltas <= 8) { chao = Math.max(chao, pico); if (voltas < 5) { guarda(antes, b, n); continue; } } // começo: aprende o barulho do lugar
                        if (pico > Math.max(1400, Math.min(9000, chao * 2.2))) { out.som("gravando", ""); System.arraycopy(antes, 0, tudo, 0, Math.min(antes.length, tudo.length)); cheio = Math.min(antes.length, tudo.length); }
                        else { guarda(antes, b, n); if (lidos > TAXA * 4L) { out.som("silencio", ""); return; } continue; }
                    }
                    int k = Math.min(n, tudo.length - cheio); System.arraycopy(b, 0, tudo, cheio, k); cheio += k;
                }
                if (cheio < tudo.length) return;
                byte[] o = new byte[tudo.length * 2]; for (int i = 0; i < tudo.length; i++) { o[i * 2] = (byte) tudo[i]; o[i * 2 + 1] = (byte) (tudo[i] >> 8); }
                out.som("fim", Base64.encodeToString(o, Base64.NO_WRAP));
            } catch (RuntimeException e) { Log.w(Jogo.TAG, "gravar", e); out.som("erro", ""); }
            finally { fio = null; if (r != null) { try { r.stop(); } catch (RuntimeException ignored) { } r.release(); } }
        }, "gravar");
        fio.start();
    }
    private static void guarda(short[] antes, short[] b, int n) { if (n >= antes.length) System.arraycopy(b, n - antes.length, antes, 0, antes.length); else { System.arraycopy(antes, n, antes, 0, antes.length - n); System.arraycopy(b, 0, antes, antes.length - n, n); } }
}
