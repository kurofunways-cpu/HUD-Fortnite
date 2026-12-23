package app.bolha;

import android.content.Context;
import android.content.ContextWrapper;
import android.content.SharedPreferences;
import android.os.Build;

import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;

public class App extends ContextWrapper {
    static App me;

    private App(Context c) { super(c); }

    /** Chamado uma vez, só no processo desta categoria. */
    public static void start(Context c) { me = new App(c); me.watch(); }

    private void watch() {
        final Thread.UncaughtExceptionHandler old = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
            public void uncaughtException(Thread t, Throwable e) { log("FALHA", e); if (old != null) old.uncaughtException(t, e); }
        });
    }

    SharedPreferences cfg() { return getSharedPreferences("janela", 0); }

    File logFile() { return new File(getFilesDir(), "falha-janela.txt"); }

    static String device() { return "Android " + Build.VERSION.SDK_INT + " | " + Build.MANUFACTURER + " " + Build.MODEL; }

    synchronized void log(String where, Throwable e) {
        android.util.Log.e("Bolha", where, e);
        try {
            StringWriter s = new StringWriter();
            e.printStackTrace(new PrintWriter(s));
            String t = where + " | " + device() + "\n" + s;
            FileOutputStream f = new FileOutputStream(logFile());
            try { f.write((t.length() > 4000 ? t.substring(0, 4000) : t).getBytes("UTF-8")); } finally { f.close(); }
        } catch (Throwable ignored) { }
    }
}
