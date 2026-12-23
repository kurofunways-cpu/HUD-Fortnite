package app.manhwavoz;

import android.content.Context;
import android.content.ContextWrapper;
import android.os.Build;

import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;

/** Guarda serviços compartilhados e registra falhas para o usuário poder copiar. */
public class App extends ContextWrapper {
    static App me;
    private Dict dict;
    private Store store;
    private Voice voice;

    private App(Context c) { super(c); }

    /** Chamado uma vez, só no processo desta categoria. */
    public static void start(Context c) { me = new App(c); me.watch(); }

    private void watch() {
        final Thread.UncaughtExceptionHandler old = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
            public void uncaughtException(Thread t, Throwable e) {
                log("FALHA", e);
                if (old != null) old.uncaughtException(t, e);
            }
        });
    }

    synchronized Dict dict() {
        if (dict == null) {
            try { dict = new Dict(Dict.readAll(getAssets().open("data/words.txt"))); }
            catch (Exception e) { log("dicionario", e); dict = new Dict(new byte[0]); }
        }
        return dict;
    }

    synchronized Store store() { if (store == null) store = new Store(this); return store; }

    synchronized Voice voice() { if (voice == null) voice = new Voice(this); return voice; }

    File logFile() { return new File(getFilesDir(), "falha.txt"); }

    synchronized void log(String where, Throwable e) {
        try {
            StringWriter s = new StringWriter();
            e.printStackTrace(new PrintWriter(s));
            String head = where + " | v" + Api.versionName(this) + " | Android " + Build.VERSION.SDK_INT + " | " + Build.MANUFACTURER + " " + Build.MODEL + "\n";
            String t = head + s;
            if (t.length() > 4000) t = t.substring(0, 4000);
            FileOutputStream f = new FileOutputStream(logFile());
            try { f.write(t.getBytes("UTF-8")); } finally { f.close(); }
        } catch (Throwable ignored) { }
        android.util.Log.e("Kuro.leitor", where, e);
    }
}
