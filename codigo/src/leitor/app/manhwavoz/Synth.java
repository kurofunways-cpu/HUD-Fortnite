package app.manhwavoz;

import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.GenerationConfig;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsSupertonicModelConfig;

import java.io.File;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Voz neural (Supertonic 3) gerada no próprio celular, sem internet. */
final class Synth {
    private final OfflineTts tts;
    private final Map<String, String> extra = new HashMap<String, String>();
    final int rate;
    volatile int sid, steps = 5;

    Synth(File dir, int threads) {
        OfflineTtsSupertonicModelConfig m = OfflineTtsSupertonicModelConfig.builder()
                .setDurationPredictor(new File(dir, "duration_predictor.int8.onnx").getPath())
                .setTextEncoder(new File(dir, "text_encoder.int8.onnx").getPath())
                .setVectorEstimator(new File(dir, "vector_estimator.int8.onnx").getPath())
                .setVocoder(new File(dir, "vocoder.int8.onnx").getPath())
                .setTtsJson(new File(dir, "tts.json").getPath())
                .setUnicodeIndexer(new File(dir, "unicode_indexer.bin").getPath())
                .setVoiceStyle(new File(dir, "voice.bin").getPath()).build();
        tts = new OfflineTts(OfflineTtsConfig.builder().setMaxNumSentences(1)
                .setModel(OfflineTtsModelConfig.builder().setSupertonic(m).setNumThreads(threads).setDebug(false).setProvider("cpu").build()).build());
        rate = tts.getSampleRate();
        extra.put("lang", "en");
    }

    void close() { tts.release(); }

    /** Trechos por frase: o primeiro fica pronto logo e os outros são gerados enquanto ele toca. */
    static List<int[]> chunks(String t) {
        List<int[]> r = new ArrayList<int[]>();
        int s = 0, n = t.length();
        for (int i = 0; i < n; i++) {
            char c = t.charAt(i);
            boolean last = i + 1 >= n;
            if (!last && t.charAt(i + 1) != ' ') continue;
            boolean end = c == '.' || c == '!' || c == '?' || c == '\u2026';
            boolean soft = (c == ',' || c == ';' || c == ':') && i - s > 30 && n - i > 15;
            // frase curtinha vai junto com a próxima: sozinha, a voz às vezes tropeça
            if (!last && !(end && i - s >= 11 && n - i > 6) && !soft) continue;
            while (s < i && t.charAt(s) == ' ') s++;
            if (speaks(t, s, i + 1)) r.add(new int[]{s, i + 1});
            s = i + 1;
        }
        return r;
    }

    private static boolean speaks(String t, int a, int b) {
        for (int i = a; i < b; i++) if (Character.isLetterOrDigit(t.charAt(i))) return true;
        return false;
    }

    short[] make(String t, float speed) {
        GenerationConfig g = new GenerationConfig();
        g.setSid(sid);
        g.setSpeed(speed);
        g.setNumSteps(t.length() < 14 && steps >= 5 ? 8 : steps); // falas curtinhas: um pouco mais de capricho custa quase nada
        g.setExtra(extra);
        // começa com maiúscula e termina com pontuação: a entonação sai mais natural
        String x = Character.toUpperCase(t.charAt(0)) + t.substring(1);
        if (Character.isLetterOrDigit(x.charAt(x.length() - 1))) x += ".";
        GeneratedAudio a = tts.generate(x, g);
        return trim(a == null ? new float[0] : a.getSamples(), rate);
    }

    /** Iguala o volume e tira o silêncio das pontas, para a fala sair logo. */
    static short[] trim(float[] f, int rate) {
        float peak = 0.05f;
        for (float v : f) { float a = v < 0 ? -v : v; if (a > peak) peak = a; }
        float k = Math.min(3f, 0.85f / peak) * 32767, quiet = peak * 0.02f;
        int a = 0, z = f.length;
        while (a < z && Math.abs(f[a]) < quiet) a++;
        while (z > a && Math.abs(f[z - 1]) < quiet * 0.35f) z--; // consoantes finais (s, t, f) são bem fracas
        a = Math.max(0, a - rate / 100);
        z = Math.min(f.length, z + rate / 16);
        short[] o = new short[z - a];
        for (int i = 0; i < o.length; i++) o[i] = (short) Math.max(-32767, Math.min(32767, f[a + i] * k));
        return o;
    }

    /** Palavras do trecho com o momento (0 a 1) em que cada uma começa, estimado pelo tamanho falado. */
    static List<float[]> timing(String t, int from, int to, Dict d) {
        List<float[]> w = new ArrayList<float[]>();
        float sum = 0;
        for (int i = from; i < to; ) {
            while (i < to && t.charAt(i) == ' ') i++;
            int s = i;
            while (i < to && t.charAt(i) != ' ') i++;
            if (i == s) continue;
            String x = t.substring(s, i);
            Dict.Entry e = d == null ? null : d.find(Dict.clean(x));
            float len = (e != null ? e.ipa.replace("\u02c8", "").replace("\u02cc", "").length() : Dict.clean(x).length() * 0.9f) + 0.8f;
            char c = x.charAt(x.length() - 1);
            w.add(new float[]{sum, s, i});
            sum += len + (i < to && (c == ',' || c == ';' || c == '.') ? 3 : 0);
        }
        for (float[] x : w) x[0] /= Math.max(1, sum);
        return w;
    }
}
