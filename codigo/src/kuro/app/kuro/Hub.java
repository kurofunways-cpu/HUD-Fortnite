package app.kuro;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;

/** O que a tela inicial e as categorias compartilham. */
public final class Hub {
    static final String READER = "app.manhwavoz.AssistService", WINDOW = "app.bolha.BubbleService", APPS = "io.github.kurofunways.orbit.OrbitService";
    static final String LYRICS = "io.github.kurofunways.lyrics";

    /** Vale para todos os processos do Kuro; o Android só mostra os serviços do próprio app. */
    @SuppressWarnings("deprecation")
    static boolean running(Context c, String service) {
        try {
            for (ActivityManager.RunningServiceInfo s : c.getSystemService(ActivityManager.class).getRunningServices(50))
                if (s.service.getPackageName().equals(c.getPackageName()) && s.service.getClassName().equals(service) && s.started) return true;
        } catch (RuntimeException ignored) { }
        return false;
    }

    /** Volta para as categorias, também quando a tela foi aberta pela notificação. */
    public static void home(Activity a) {
        android.util.Log.i("Kuro", "voltar de " + a.getLocalClassName() + ", raiz " + a.isTaskRoot());
        if (a.isTaskRoot()) a.startActivity(new Intent(a, HomeActivity.class));
        a.finish();
    }

    static boolean installed(Context c, String pkg) { return version(c, pkg) != null; }

    static String version(Context c, String pkg) {
        try { return String.valueOf(c.getPackageManager().getPackageInfo(pkg, 0).versionName); }
        catch (Exception e) { return null; }
    }

    static long code(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; }
        catch (Exception e) { return 0; }
    }

    private Hub() { }
}
