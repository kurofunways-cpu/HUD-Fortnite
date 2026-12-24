package app.bolha;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.util.Log;
import android.widget.Toast;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * Acompanha a abertura de um app. Muitos celulares abrem em tela cheia na primeira vez, e apps com
 * tela de entrada trocam de tela no meio do caminho. Quando o app cobre tudo, a janela é pedida de
 * novo sozinha, sem o usuário tocar outra vez.
 */
final class Keep {
    static final int WAIT = 0, WINDOW = 1, FULL = 2, GONE = 3;
    private static final int RESUMED = 1, PAUSED = 2, STOPPED = 23, MAX = 5;
    private static final long[] PAUSE = {0, 600, 1300, 2200, 3200};
    private static Keep now;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Context c;
    private final String pkg, name, mode;
    private final int[] b;
    private final boolean usage;
    private final int first, max;
    private int tries, way, was = -1;
    private long start, last, calm;
    private boolean quick, seenFull;

    private Keep(Context c, String pkg, String name, String mode, int[] b) {
        this.c = c; this.pkg = pkg; this.name = name; this.mode = mode; this.b = b;
        usage = usage(c);
        first = cfg().getInt("jeito:" + pkg, 0);
        // Já se sabe que este só abre cheio: uma nova chance basta, sem ficar piscando.
        max = cfg().getStringSet("cheia", new HashSet<String>()).contains(name) ? 2 : Win.ANDROID.equals(mode) ? MAX - 1 : MAX;
    }

    private static SharedPreferences cfg() { return App.me.cfg(); }

    static boolean usage(Context c) {
        try { return ((AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE)).checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName()) == AppOpsManager.MODE_ALLOWED; }
        catch (Exception e) { return false; }
    }

    static void open(Context c, String pkg, String name, String mode, int[] b) {
        if (now != null) now.stop();
        Keep k = now = new Keep(c, pkg, name, mode, b);
        k.start = System.currentTimeMillis();
        k.launch();
        if (Win.SPLIT.equals(mode)) { k.stop(); return; }
        // Sem o acesso ao uso não dá para saber como abriu. Pedir de novo não muda nada em um app que já está em janela.
        // Se este app, ou este celular, costuma abrir cheio na primeira, o segundo pedido vai logo.
        k.quick = !k.usage || cfg().getInt("vezes:" + pkg, cfg().getInt("tendencia", 0) >= 2 ? 2 : 1) > 1;
        if (k.quick) k.ui.postDelayed(k.again, 700);
        if (k.usage) k.ui.postDelayed(k.look, 400);
        else k.ui.postDelayed(k.again, 2600);
    }

    private void stop() { ui.removeCallbacksAndMessages(null); if (now == this) now = null; }

    private final Runnable again = new Runnable() { public void run() { launch(); } };
    private final Runnable look = new Runnable() { public void run() { look(); } };

    /** Qual jeito usar em cada tentativa: 0 o da marca, 1 a janela comum do Android, 2 uma cópia nova do app. */
    static int way(int tries, int first, String mode) {
        if (tries <= 3) return first;
        boolean common = Win.ANDROID.equals(mode);
        int w = tries == 4 && !common ? 1 : 2;
        return w == first ? 0 : w;
    }

    private void launch() {
        way = way(++tries, first, mode);
        last = System.currentTimeMillis();
        String m = way == 1 ? Win.ANDROID : mode;
        Log.i("Bolha", name + ": pedido " + tries + ", jeito " + way + ", " + (last - start) + " ms");
        try {
            if (Win.XIAOMI.equals(m)) c.startActivity(new Intent(c, OpenActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION).putExtra("pkg", pkg).putExtra("mode", m).putExtra("b", b).putExtra("copy", way == 2));
            else Win.open(c, pkg, m, b, way == 2);
        } catch (Exception e) {
            App.me.log("abrir " + pkg + " (" + m + ")", e);
            Toast.makeText(c, "Não consegui abrir esse app em janela.", Toast.LENGTH_SHORT).show();
            stop();
        }
    }

    private void look() {
        if (now != this) return;
        long t = System.currentTimeMillis();
        Seen s = read();
        int st = s.state();
        if (st != was) { was = st; Log.i("Bolha", name + " após " + (t - start) + " ms: " + new String[]{"esperando", "janela", "tela cheia", "saiu"}[st] + ", pedidos " + tries); }
        if (st == GONE) { stop(); return; } // o usuário já saiu do app
        if (st == FULL) {
            // Depois de assentar em janela, tela cheia só é corrigida se o app trocou de tela sozinho.
            // Sem troca, foi o usuário que aumentou a janela, e isso é respeitado.
            if (calm > 0 && s.fresh < calm) { end(WINDOW); return; }
            calm = 0;
            seenFull = true;
            if (t - last >= PAUSE[Math.min(tries, MAX - 1)]) {
                if (tries >= max) { end(FULL); return; }
                launch();
            }
        } else if (st == WINDOW) {
            if (calm == 0 && t - Math.max(last, s.moved) > 3500) calm = t;
            if (calm > 0 && t - start > 14000) { end(WINDOW); return; }
        }
        if (t - start > 25000) { end(st); return; }
        ui.postDelayed(look, 250);
    }

    private void end(int st) {
        stop();
        if (st != WINDOW && st != FULL) return;
        SharedPreferences.Editor e = cfg().edit();
        Set<String> full = new HashSet<String>(cfg().getStringSet("cheia", new HashSet<String>()));
        if (st == WINDOW) {
            full.remove(name);
            e.putInt("jeito:" + pkg, way);
            // Com o segundo pedido adiantado não dá para saber se ele era preciso: mantém o que já se sabia.
            int trend = cfg().getInt("tendencia", 0);
            if (seenFull) e.putInt("vezes:" + pkg, 2).putInt("tendencia", Math.min(4, trend + 1));
            else if (!quick) e.putInt("vezes:" + pkg, 1).putInt("tendencia", Math.max(0, trend - 1));
        } else {
            full.add(name);
            e.putInt("vezes:" + pkg, 1).putInt("jeito:" + pkg, 0);
            Toast.makeText(c, name + " só abriu em tela cheia neste celular.", Toast.LENGTH_LONG).show();
        }
        String line = name + " (" + pkg + "): " + (st == WINDOW ? "janela" : "tela cheia") + ", " + tries + "x, jeito " + way;
        String[] old = cfg().getString("aberturas", "").split("\n");
        StringBuilder l = new StringBuilder(line);
        for (int i = 0; i < old.length && i < 14; i++) if (!old[i].isEmpty() && !old[i].contains("(" + pkg + ")")) l.append('\n').append(old[i]);
        e.putStringSet("cheia", full).putString("aberturas", l.toString()).apply();
        Log.i("Bolha", line);
        MainActivity.refresh();
    }

    /** O que aconteceu na tela desde a abertura, pelo histórico de uso do Android. */
    private Seen read() {
        Seen s = new Seen(pkg, OpenActivity.class.getName());
        try {
            UsageEvents ev = ((UsageStatsManager) c.getSystemService(Context.USAGE_STATS_SERVICE)).queryEvents(start - 50, System.currentTimeMillis() + 1000);
            UsageEvents.Event e = new UsageEvents.Event();
            while (ev != null && ev.getNextEvent(e)) s.add(e.getEventType(), e.getPackageName(), e.getClassName(), e.getTimeStamp());
        } catch (Exception x) { App.me.log("uso", x); }
        return s;
    }

    /**
     * Um app em janela deixa a tela de trás visível. Em tela cheia, a de trás para. Essa parada é o
     * sinal; quando a tela de trás volta, o app foi para a janela.
     */
    static final class Seen {
        private final String target, bridge;
        private final Map<String, Integer> mine = new HashMap<String, Integer>();
        private boolean covered, front; // front: a última tela mostrada é do app aberto
        long moved, fresh; // última tela mostrada; última tela nova

        Seen(String target, String bridge) { this.target = target; this.bridge = bridge; }

        void add(int type, String pkg, String cls, long at) {
            if (type != RESUMED && type != PAUSED && type != STOPPED || bridge.equals(cls)) return; // a tela-ponte da Xiaomi é nossa e some logo
            if (type == RESUMED) front = target.equals(pkg);
            if (target.equals(pkg)) { if (type == RESUMED) { moved = at; if (!mine.containsKey(cls)) fresh = at; } mine.put(cls, type); }
            else if (type == STOPPED) covered = true;
            else covered = false;
        }

        int state() {
            if (mine.isEmpty()) return WAIT;
            // Uma cópia nova tem telas com o mesmo nome das antigas, que param logo depois: por isso o front.
            boolean on = front;
            for (int t : mine.values()) if (t != STOPPED) on = true;
            return !on ? GONE : covered ? FULL : WINDOW;
        }
    }
}
