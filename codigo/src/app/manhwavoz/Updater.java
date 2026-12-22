package app.manhwavoz;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;

import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Botão "Atualizar": procura a versão mais nova na ramificação “manhwavoz” do GitHub. */
final class Updater {
    interface Out { void say(String state, String msg); }

    /** Ramificação só do ManhwaVoz, com versao.json e o APK. */
    static final String BASE = "https://raw.githubusercontent.com/kurofunways-cpu/HUD-Fortnite/manhwavoz/";

    private static JSONObject latest() throws Exception {
        HttpURLConnection c = open(BASE + "versao.json?t=" + System.currentTimeMillis() / 60000);
        if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
        return new JSONObject(new String(Dict.readAll(c.getInputStream()), "UTF-8"));
    }

    /** Procura em silêncio ao abrir o app; só fala se houver versão nova. */
    static void check(final Activity a, final Out out) {
        new Thread("procurar") { @Override public void run() {
            try { JSONObject r = latest(); if (r.getInt("codigo") > Api.versionCode(a)) out.say("new", r.getString("versao") + "\n" + r.optString("novidades")); }
            catch (Exception ignored) { } // sem internet: tenta na próxima vez
        } }.start();
    }

    static void run(final Activity a, final Out out) {
        new Thread("atualizar") { @Override public void run() {
            try {
                out.say("busy", "Procurando versão nova…");
                JSONObject r = latest();
                if (r.getInt("codigo") <= Api.versionCode(a)) { out.say("info", "Você já está na versão mais nova."); return; }
                String apk = r.getString("apk");
                if (!apk.matches("[A-Za-z0-9._-]+\\.apk")) throw new Exception("nome do APK");
                if (!Api.canInstall(a)) {
                    out.say("info", "Permita que o ManhwaVoz instale atualizações e toque em Atualizar de novo.");
                    a.startActivity(new Intent("android.settings.MANAGE_UNKNOWN_APP_SOURCES", Uri.parse("package:" + a.getPackageName())));
                    return;
                }
                install(a, BASE + apk, r.getString("sha256"), out);
            } catch (Exception e) {
                App.me.log("atualizar", e);
                out.say("info", "Não deu para atualizar agora. Confira a internet e tente de novo.");
            }
        } }.start();
    }

    private static HttpURLConnection open(String u) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setRequestProperty("User-Agent", "ManhwaVoz");
        return c;
    }

    private static void install(Activity a, String url, String sha, Out out) throws Exception {
        HttpURLConnection c = open(url);
        if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
        long total = c.getContentLength(), done = 0;
        java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
        PackageInstaller pi = a.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(a.getPackageName());
        int id = pi.createSession(sp);
        PackageInstaller.Session s = pi.openSession(id);
        try {
            InputStream in = c.getInputStream();
            OutputStream o = s.openWrite("app.apk", 0, total > 0 ? total : -1);
            byte[] b = new byte[1 << 16];
            int n, lastPct = -1;
            while ((n = in.read(b)) > 0) {
                o.write(b, 0, n);
                md.update(b, 0, n);
                done += n;
                int pct = total > 0 ? (int) (done * 100 / total) : 0;
                if (pct != lastPct && pct % 5 == 0) { lastPct = pct; out.say("busy", "Baixando… " + pct + "%"); }
            }
            s.fsync(o);
            o.close();
            in.close();
            StringBuilder h = new StringBuilder();
            for (byte x : md.digest()) h.append(String.format("%02x", x & 255));
            if (!h.toString().equalsIgnoreCase(sha)) { s.abandon(); throw new Exception("arquivo diferente do publicado"); }
            // o próprio Android confere se a assinatura é a mesma do app instalado
            PendingIntent p = PendingIntent.getBroadcast(a, id, new Intent(a, InstallReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | 0x02000000);
            s.commit(p.getIntentSender());
            out.say("info", "Confirme a instalação na janela do Android.");
        } finally { s.close(); }
    }
}
