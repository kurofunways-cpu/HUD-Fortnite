package app.natampa;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.util.Log;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/** Baixa a versão nova do jogo, sempre conferindo o arquivo publicado. */
final class Updater {
    /** kind: "nova" (há versão nova), "baixando" ou "fim". */
    interface Out { void say(String kind, String text); }

    /** Ramificação só do jogo, com versao.json e o APK. */
    private static final String BASE = "https://raw.githubusercontent.com/kurofunways-cpu/HUD-Fortnite/na-tampa/";

    private static JSONObject json(String url) throws Exception {
        HttpURLConnection c = open(url);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[4096];
            for (int n; (n = in.read(b)) > 0 && o.size() < 100000; ) o.write(b, 0, n);
            return new JSONObject(o.toString("UTF-8"));
        }
    }

    private static JSONObject latest() throws Exception { return json(BASE + "versao.json?t=" + System.currentTimeMillis() / 60000); }

    private static void tell(Activity a, Out out, String kind, String text) {
        a.runOnUiThread(() -> { if (!a.isDestroyed()) out.say(kind, text); });
    }

    /** Procura em silêncio ao abrir; só fala se houver versão nova. */
    static void check(Activity a, Out out) {
        new Thread(() -> {
            for (int go = 0; go < 4; go++) try {
                if (go > 0) Thread.sleep(20000L * go);
                JSONObject r = latest();
                if (r.getInt("codigo") > Jogo.code(a)) tell(a, out, "nova", "Atualizar para a versão " + r.getString("versao") + "\n" + r.optString("novidades"));
                return;
            } catch (Exception ignored) { } // sem internet: tenta mais um pouco
        }, "procurar").start();
    }

    /** Resposta completa para o online decidir: o conteúdo de versao.json, ou vazio se não deu para falar com o servidor. */
    static void ask(Activity a, Out out) {
        new Thread(() -> {
            String t = "";
            for (int go = 0; go < 2 && t.isEmpty(); go++) try { t = latest().toString(); } catch (Exception e) { Log.w(Jogo.TAG, "conferir", e); }
            tell(a, out, "conferida", t);
        }, "conferir").start();
    }

    static void update(Activity a, Out out) {
        run(a, out, () -> {
            JSONObject r = latest();
            if (r.getInt("codigo") <= Jogo.code(a)) return "Você já está na versão mais nova.";
            String apk = r.getString("apk");
            if (!apk.matches("[A-Za-z0-9._-]+\\.apk")) throw new IOException("nome do APK");
            return install(a, BASE + apk + "?v=" + r.getString("sha256"), r.getString("sha256"), a.getPackageName(), out);
        });
    }

    private interface Job { String run() throws Exception; }

    private static void run(Activity a, Out out, Job job) {
        if (!a.getPackageManager().canRequestPackageInstalls()) {
            out.say("fim", "Permita que o jogo instale aplicativos, volte e toque de novo.");
            try { a.startActivity(new Intent("android.settings.MANAGE_UNKNOWN_APP_SOURCES", Uri.parse("package:" + a.getPackageName()))); }
            catch (RuntimeException ignored) { }
            return;
        }
        out.say("baixando", "Procurando…");
        new Thread(() -> {
            String end;
            try { end = job.run(); }
            catch (Exception e) {
                Log.w(Jogo.TAG, "atualizar", e);
                end = "Não deu para baixar agora. Confira a internet e tente de novo.";
            }
            tell(a, out, "fim", end);
        }, "atualizar").start();
    }

    private static HttpURLConnection open(String u) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setRequestProperty("User-Agent", "NaTampa");
        if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
        return c;
    }

    private static String install(Activity a, String url, String sha, String pkg, Out out) throws Exception {
        HttpURLConnection c = open(url);
        long total = c.getContentLength(), done = 0;
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        PackageInstaller pi = a.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(pkg);
        int id = pi.createSession(sp);
        boolean sent = false;
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = c.getInputStream(); OutputStream o = s.openWrite("app.apk", 0, total > 0 ? total : -1)) {
                byte[] b = new byte[1 << 16];
                for (int n, last = -1; (n = in.read(b)) > 0; ) {
                    o.write(b, 0, n);
                    md.update(b, 0, n);
                    done += n;
                    int pct = total > 0 ? (int) (done * 100 / total) : 0;
                    if (pct / 5 != last) { last = pct / 5; tell(a, out, "baixando", "Baixando… " + pct + "%"); }
                }
                s.fsync(o);
            }
            StringBuilder h = new StringBuilder();
            for (byte x : md.digest()) h.append(String.format("%02x", x & 255));
            if (!h.toString().equalsIgnoreCase(sha)) throw new IOException("arquivo diferente do publicado");
            // o próprio Android confere se a assinatura é a mesma do app instalado
            PendingIntent p = PendingIntent.getBroadcast(a, id, new Intent(a, InstallReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
            s.commit(p.getIntentSender());
            sent = true;
        } finally { if (!sent) try { pi.abandonSession(id); } catch (RuntimeException ignored) { } }
        return "Confirme a instalação na janela do Android.";
    }

    private Updater() { }
}
