package app.manhwavoz;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.view.WindowManager;
import android.webkit.WebView;

/** Chamadas de versões novas do Android, feitas por reflexão. */
final class Api {
    static final int OVERLAY = 2038; // TYPE_APPLICATION_OVERLAY

    static int versionCode(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
    }

    static String versionName(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    static void channel(Context c, String id, String name) {
        try {
            NotificationChannel ch = new NotificationChannel(id, name, 2); // IMPORTANCE_LOW
            ch.setShowBadge(false);
            NotificationManager.class.getMethod("createNotificationChannel", NotificationChannel.class)
                    .invoke(c.getSystemService(Context.NOTIFICATION_SERVICE), ch);
        } catch (Exception e) { App.me.log("canal", e); }
    }

    static Notification.Builder builder(Context c, String ch) {
        try { return Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, ch); }
        catch (Exception e) { return new Notification.Builder(c); }
    }

    static void startFg(Context c, Intent i) throws Exception {
        Context.class.getMethod("startForegroundService", Intent.class).invoke(c, i);
    }

    static void foreground(Service s, int id, Notification n) throws Exception {
        if (Build.VERSION.SDK_INT >= 29)
            Service.class.getMethod("startForeground", int.class, Notification.class, int.class).invoke(s, id, n, 32); // mediaProjection
        else s.startForeground(id, n);
    }

    /** No Android 14+ pede direto a tela inteira, sem a opção "um só app". */
    static Intent captureIntent(MediaProjectionManager m) {
        if (Build.VERSION.SDK_INT >= 34) {
            try {
                Class<?> k = Class.forName("android.media.projection.MediaProjectionConfig");
                Object cfg = k.getMethod("createConfigForDefaultDisplay").invoke(null);
                return (Intent) MediaProjectionManager.class.getMethod("createScreenCaptureIntent", k).invoke(m, cfg);
            } catch (Exception e) { android.util.Log.w("ManhwaVoz", e); }
        }
        return m.createScreenCaptureIntent();
    }

    static void fullScreen(WindowManager.LayoutParams p) {
        try {
            if (Build.VERSION.SDK_INT >= 28)
                WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, Build.VERSION.SDK_INT >= 30 ? 3 : 1);
            if (Build.VERSION.SDK_INT >= 30)
                WindowManager.LayoutParams.class.getMethod("setFitInsetsTypes", int.class).invoke(p, 0);
        } catch (Exception e) { android.util.Log.w("ManhwaVoz", e); }
    }

    static void rendererImportant(WebView w) {
        try { WebView.class.getMethod("setRendererPriorityPolicy", int.class, boolean.class).invoke(w, 2, false); }
        catch (Exception e) { android.util.Log.w("ManhwaVoz", e); }
    }

    static boolean canInstall(Context c) {
        try { return (Boolean) android.content.pm.PackageManager.class.getMethod("canRequestPackageInstalls").invoke(c.getPackageManager()); }
        catch (Exception e) { return true; }
    }
}
