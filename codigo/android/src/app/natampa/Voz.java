package app.natampa;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.media.audiofx.AcousticEchoCanceler;
import android.media.audiofx.AutomaticGainControl;
import android.media.audiofx.NoiseSuppressor;
import android.util.Base64;
import android.util.Log;

/** Microfone aberto enquanto a pessoa quiser falar na sala: entrega pedaços de 60 ms à página. Nada é gravado. */
final class Voz {
    static final int PEDIDO = 72;
    private static final int TAXA = 16000, QUADRO = 960;
    private volatile Thread fio;
    private volatile String aberto; // já está ouvindo: repete a resposta se a página pedir de novo

    void liga(Activity a, Gravador.Out out) {
        if (a.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { a.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, PEDIDO); return; }
        comeca(a, out);
    }
    void respondeu(Activity a, boolean sim, Gravador.Out out) { if (sim) comeca(a, out); else out.som("negado", ""); }
    void para() { Thread t = fio; fio = null; aberto = null; if (t != null) t.interrupt(); }

    private static AudioRecord abre(int fonte) {
        int min = AudioRecord.getMinBufferSize(TAXA, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        AudioRecord r = new AudioRecord(fonte, TAXA, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, QUADRO * 2 * 5));
        if (r.getState() == AudioRecord.STATE_INITIALIZED) return r;
        r.release(); return null;
    }
    /** Com fone, o som do jogo não volta pelo microfone. */
    private static boolean fone(Context c) {
        AudioManager m = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); if (m == null) return false;
        for (AudioDeviceInfo d : m.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) switch (d.getType()) {
            case AudioDeviceInfo.TYPE_WIRED_HEADSET: case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: case AudioDeviceInfo.TYPE_USB_HEADSET: return true;
            default: break;
        }
        return false;
    }
    private void comeca(Activity a, Gravador.Out out) {
        if (fio != null) { String p = aberto; if (p != null) out.som("ligado", p); return; }
        final Context c = a.getApplicationContext();
        fio = new Thread(() -> {
            AudioRecord r = null; AcousticEchoCanceler e = null; NoiseSuppressor s = null; AutomaticGainControl g = null;
            try {
                for (int vez = 0; vez < 4 && r == null; vez++) { if (vez > 0) Thread.sleep(250); r = abre(MediaRecorder.AudioSource.VOICE_COMMUNICATION); if (r == null) r = abre(MediaRecorder.AudioSource.MIC); } // o gravador pode ainda estar soltando o microfone
                if (r == null) throw new IllegalStateException("microfone ocupado");
                boolean eco = false; int id = r.getAudioSessionId();
                try {
                    if (AcousticEchoCanceler.isAvailable() && (e = AcousticEchoCanceler.create(id)) != null) { e.setEnabled(true); eco = e.getEnabled(); }
                    if (NoiseSuppressor.isAvailable() && (s = NoiseSuppressor.create(id)) != null) s.setEnabled(true);
                    if (AutomaticGainControl.isAvailable() && (g = AutomaticGainControl.create(id)) != null) g.setEnabled(true);
                } catch (RuntimeException x) { Log.w(Jogo.TAG, "efeitos da voz", x); }
                r.startRecording(); if (fio != Thread.currentThread()) return;
                boolean f = fone(c); out.som("fone", f ? "1" : "0"); aberto = eco ? "1" : "0"; out.som("ligado", aberto);
                byte[] b = new byte[QUADRO * 2]; int volta = 0;
                while (fio == Thread.currentThread()) {
                    int n = 0; while (n < b.length && fio == Thread.currentThread()) { int k = r.read(b, n, b.length - n); if (k <= 0) throw new IllegalStateException("leitura " + k); n += k; }
                    if (fio != Thread.currentThread()) break;
                    out.som("som", Base64.encodeToString(b, Base64.NO_WRAP));
                    if (++volta % 40 == 0) { boolean q = fone(c); if (q != f) { f = q; out.som("fone", f ? "1" : "0"); } }
                }
            } catch (InterruptedException x) { // desligou antes de abrir
            } catch (RuntimeException x) { Log.w(Jogo.TAG, "voz", x); if (fio == Thread.currentThread()) out.som("erro", ""); }
            finally {
                if (fio == Thread.currentThread()) { fio = null; aberto = null; }
                if (e != null) e.release(); if (s != null) s.release(); if (g != null) g.release();
                if (r != null) { try { r.stop(); } catch (RuntimeException ignored) { } r.release(); }
            }
        }, "voz");
        fio.start();
    }
}
