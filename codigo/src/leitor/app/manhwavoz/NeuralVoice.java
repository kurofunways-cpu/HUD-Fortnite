package app.manhwavoz;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.LinkedBlockingDeque;

/** Fila de fala: gera o áudio numa thread, toca em outra e prepara o próximo balão com antecedência. */
final class NeuralVoice {
    interface Events { void done(String id); void word(String id, int start, int end); void error(String where, Throwable e); }

    /** Saída de som. No app é um AudioTrack. */
    interface Sink {
        int buffer();                        // tamanho do buffer, em amostras
        void restart();                      // esvazia e volta a tocar
        void write(short[] d, int from, int n); // espera se o buffer estiver cheio
        void cut();                          // para na hora
        void close();
    }

    private static final class Clip { String text; float speed; volatile short[] pcm; }

    private static final class Job { String id, text; List<int[]> parts; final List<Clip> clips = new ArrayList<Clip>(); volatile boolean cancel; }

    private final Synth synth;
    private final Dict dict;
    private final Events events;
    private final Sink sink;
    private final LinkedBlockingDeque<Clip> todo = new LinkedBlockingDeque<Clip>();
    private final LinkedBlockingDeque<Job> jobs = new LinkedBlockingDeque<Job>();
    private final Map<String, Clip> cache = new LinkedHashMap<String, Clip>(32, 0.75f, true) {
        @Override protected boolean removeEldestEntry(Map.Entry<String, Clip> e) { return size() > 40; }
    };
    private final Object ready = new Object();
    private volatile Job now;
    private volatile boolean closed;
    private final Thread maker, player;

    NeuralVoice(Synth s, Dict d, Sink out, Events e) {
        synth = s; dict = d; events = e; sink = out;
        maker = new Thread("voz-gerar") { @Override public void run() { makeLoop(); } };
        player = new Thread("voz-tocar") { @Override public void run() { playLoop(); } };
        maker.setPriority(7);
        player.setPriority(Thread.MAX_PRIORITY);
        maker.start();
        player.start();
    }

    private Clip clip(String t, float speed) {
        synchronized (cache) {
            String k = synth.sid + "|" + speed + "|" + t;
            Clip c = cache.get(k);
            if (c == null) { c = new Clip(); c.text = t; c.speed = speed; cache.put(k, c); }
            return c;
        }
    }

    void speak(String id, String t, float speed, boolean flush) {
        if (flush) stop();
        Job j = new Job();
        j.id = id; j.text = t; j.parts = Synth.chunks(t);
        for (int[] p : j.parts) j.clips.add(clip(t.substring(p[0], p[1]), speed));
        for (Clip c : j.clips) if (c.pcm == null && !todo.contains(c)) todo.addLast(c); // gera já, mesmo com outro balão ainda tocando
        jobs.addLast(j);
    }

    /** Interrompe só esta fala; o que vier depois na fila continua. */
    void cancel(String id) {
        for (Job j : jobs) if (j.id.equals(id)) j.cancel = true;
        Job j = now;
        if (j != null && j.id.equals(id)) j.cancel = true;
        for (Clip c : todo) { // não gasta tempo gerando o que ninguém vai ouvir
            boolean used = false;
            for (Job k : jobs) if (!k.cancel && k.clips.contains(c)) used = true;
            if (!used && (j == null || j.cancel || !j.clips.contains(c))) todo.remove(c);
        }
        synchronized (ready) { ready.notifyAll(); }
    }

    void stop() {
        todo.clear();
        Job j;
        while ((j = jobs.pollFirst()) != null) { j.cancel = true; events.done(j.id); }
        j = now;
        if (j != null) j.cancel = true;
        synchronized (ready) { ready.notifyAll(); }
    }

    void close() {
        closed = true;
        stop();
        maker.interrupt();
        player.interrupt();
    }

    private void makeLoop() {
        while (!closed) {
            Clip c;
            try { c = todo.takeFirst(); } catch (InterruptedException e) { break; }
            try { if (c.pcm == null) c.pcm = synth.make(c.text, c.speed); }
            catch (Throwable e) { c.pcm = new short[0]; events.error("gerar voz", e); }
            synchronized (ready) { ready.notifyAll(); }
        }
        try { player.join(3000); } catch (InterruptedException ignored) { }
        synth.close();
    }

    private void playLoop() {
        short[] zero = new short[sink.buffer()];
        long idle = 0;
        while (!closed) {
            Job j;
            try { j = jobs.takeFirst(); } catch (InterruptedException e) { break; }
            now = j;
            try {
                if (j.cancel) continue;
                boolean on = idle != 0 && System.nanoTime() - idle < 300000000L;
                for (int i = 0; i < j.clips.size() && !j.cancel; i++) {
                    short[] pcm = await(j, j.clips.get(i));
                    if (pcm == null) break;
                    if (!on) { sink.restart(); on = true; }
                    play(j, i, pcm);
                    if (!j.cancel) sink.write(zero, 0, Math.min(zero.length, synth.rate / 8)); // respiro entre frases
                }
                if (j.cancel) { sink.cut(); on = false; }
                else if (on) sink.write(zero, 0, zero.length); // volta quando a fala terminou de sair
                idle = on ? System.nanoTime() : 0;
            } catch (InterruptedException e) { break; }
            catch (Throwable e) { idle = 0; events.error("tocar voz", e); }
            finally { now = null; events.done(j.id); }
        }
        sink.close();
    }

    private short[] await(Job j, Clip c) throws InterruptedException {
        long end = System.nanoTime() + 15000000000L;
        synchronized (ready) {
            while (c.pcm == null && !j.cancel && !closed && System.nanoTime() < end) ready.wait(100);
        }
        return j.cancel || closed ? null : c.pcm;
    }

    private void play(Job j, int part, short[] pcm) {
        int[] r = j.parts.get(part);
        List<float[]> ws = Synth.timing(j.text, r[0], r[1], dict);
        int step = synth.rate / 50, w = 0, late = sink.buffer(); // o que se ouve está um buffer atrás do que se escreve
        for (int p = 0; p < pcm.length && !j.cancel; p += step) {
            sink.write(pcm, p, Math.min(step, pcm.length - p));
            float at = (p - late) / (float) pcm.length;
            while (w < ws.size() && (at >= ws.get(w)[0] || w == 0)) { events.word(j.id, (int) ws.get(w)[1], (int) ws.get(w)[2]); w++; }
        }
        for (; w < ws.size() && !j.cancel; w++) events.word(j.id, (int) ws.get(w)[1], (int) ws.get(w)[2]);
    }
}
