package app.kuro;

import android.app.Activity;
import android.app.Application;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;

import java.io.FileInputStream;

/** Cada categoria roda em um processo próprio: se uma falhar, as outras continuam. */
public final class KuroApp extends Application implements Application.ActivityLifecycleCallbacks {
    static String part = "";

    @Override public void onCreate() {
        super.onCreate();
        String name = processName();
        part = name.indexOf(':') < 0 ? "" : name.substring(name.indexOf(':') + 1);
        // O Android não deixa dois processos usarem a mesma pasta da WebView.
        if (Build.VERSION.SDK_INT >= 28 && !part.isEmpty()) WebView.setDataDirectorySuffix(part);
        if (part.equals("leitor")) app.manhwavoz.App.start(this);
        else if (part.equals("janela")) app.bolha.App.start(this);
        if (!part.equals("leitor")) registerActivityLifecycleCallbacks(this);
    }

    private static String processName() {
        if (Build.VERSION.SDK_INT >= 28) return getProcessName();
        try (FileInputStream in = new FileInputStream("/proc/self/cmdline")) {
            byte[] b = new byte[256];
            return new String(b, 0, Math.max(0, in.read(b)), "UTF-8").trim();
        } catch (Exception e) { return ""; }
    }

    /** Com uma tela do Kuro na frente, a leitura de manhwa espera em vez de ler os nossos textos. */
    private void tell(Activity a, boolean visible) {
        if (a.getClass().getName().equals("app.bolha.OpenActivity")) return; // só passa um instante na tela
        if (!Hub.running(this, Hub.READER)) return;
        try { startService(new Intent().setClassName(this, Hub.READER).setAction(visible ? "visible" : "hidden")); }
        catch (RuntimeException ignored) { }
    }

    @Override public void onActivityResumed(Activity a) { tell(a, true); }
    @Override public void onActivityPaused(Activity a) { tell(a, false); }
    @Override public void onActivityCreated(Activity a, Bundle b) { }
    @Override public void onActivityStarted(Activity a) { }
    @Override public void onActivityStopped(Activity a) { }
    @Override public void onActivitySaveInstanceState(Activity a, Bundle b) { }
    @Override public void onActivityDestroyed(Activity a) { }
}
