package app.bolha;

import android.app.ActivityOptions;
import android.content.Context;
import android.content.Intent;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;

import java.util.Locale;

/** Abre outro app numa janela pequena. Cada marca de celular tem o seu jeito. */
final class Win {
    static final String AUTO = "auto", ANDROID = "android", XIAOMI = "xiaomi", OPPO = "oppo", NOTHING = "nothing", SPLIT = "split";

    private Win() { }

    static String brand() { return (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(Locale.US); }

    private static boolean any(String s, String... w) { for (String x : w) if (s.contains(x)) return true; return false; }

    /** Modo indicado para esta marca. */
    static String detect(String brand) {
        if (any(brand, "xiaomi", "redmi", "poco")) return XIAOMI;
        if (any(brand, "oppo", "oneplus", "realme")) return OPPO;
        if (any(brand, "nothing")) return NOTHING;
        return ANDROID;
    }

    static String mode(String chosen) { return AUTO.equals(chosen) ? detect(brand()) : chosen; }

    /** O Android comum só faz janelas livres se o recurso estiver ligado. As outras marcas têm sistema próprio. */
    static boolean ready(Context c, String mode) {
        if (!ANDROID.equals(mode)) return true;
        return c.getPackageManager().hasSystemFeature("android.software.freeform_window_management")
                || Settings.Global.getInt(c.getContentResolver(), "enable_freeform_support", 0) != 0;
    }

    /** Posição e tamanho: size 0 pequena, 1 média, 2 grande. */
    static int[] bounds(int w, int h, int size) {
        boolean wide = w > h;
        float fw = wide ? new float[]{0.30f, 0.38f, 0.48f}[size] : new float[]{0.62f, 0.74f, 0.88f}[size];
        float fh = wide ? new float[]{0.70f, 0.80f, 0.88f}[size] : new float[]{0.42f, 0.52f, 0.64f}[size];
        int ww = Math.round(w * fw), hh = Math.round(h * fh), x = (w - ww) / 2, y = Math.round((h - hh) * (wide ? 0.5f : 0.38f));
        return new int[]{x, y, x + ww, y + hh};
    }

    static Intent target(Context c, String pkg) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(pkg);
        if (i != null) i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return i;
    }

    static Bundle options(Context c, String pkg, String mode, int[] b) {
        ActivityOptions o = ActivityOptions.makeBasic();
        if (SPLIT.equals(mode)) return o.toBundle();
        if (XIAOMI.equals(mode)) {
            Bundle x = xiaomi(c, pkg);
            if (x != null) return x;
        }
        if (Build.VERSION.SDK_INT >= 24) try { ActivityOptions.class.getMethod("setLaunchBounds", Rect.class).invoke(o, new Rect(b[0], b[1], b[2], b[3])); } catch (Exception e) { App.me.log("tamanho", e); }
        Bundle r = o.toBundle();
        r.putInt("android.activity.windowingMode", OPPO.equals(mode) ? 100 : NOTHING.equals(mode) ? 102 : 5);
        return r;
    }

    /** MIUI e HyperOS entregam prontas as opções da janelinha deles. */
    private static Bundle xiaomi(Context c, String pkg) {
        for (String k : new String[]{"miui.app.MiuiFreeFormManager", "android.util.MiuiMultiWindowUtils"}) {
            try {
                Class<?> u = Class.forName(k);
                Object r;
                try { r = u.getMethod("getActivityOptions", Context.class, String.class, boolean.class, boolean.class).invoke(null, c, pkg, true, false); }
                catch (NoSuchMethodException e) { r = u.getMethod("getActivityOptions", Context.class, String.class, boolean.class).invoke(null, c, pkg, true); }
                Bundle b = r instanceof ActivityOptions ? ((ActivityOptions) r).toBundle() : r instanceof Bundle ? (Bundle) r : null;
                if (b != null && !b.isEmpty()) return b;
            } catch (Throwable e) { android.util.Log.w("Bolha", k, e); }
        }
        return null;
    }

    /** Abre. c precisa ser uma tela (Activity) no caso da Xiaomi. */
    static void open(Context c, String pkg, String mode, int[] b, boolean copy) {
        Intent i = target(c, pkg);
        if (i == null) throw new IllegalArgumentException("sem tela inicial: " + pkg);
        if (copy) i.addFlags(Intent.FLAG_ACTIVITY_MULTIPLE_TASK);
        if (SPLIT.equals(mode)) i.addFlags(0x00001000); // FLAG_ACTIVITY_LAUNCH_ADJACENT
        c.startActivity(i, options(c, pkg, mode, b));
    }
}
