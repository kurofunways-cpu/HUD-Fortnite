package app.bolha;

import android.app.ActivityManager;
import android.content.Context;
import android.os.Build;
import android.text.format.DateUtils;

import java.util.List;

/** Do Android 11 em diante o sistema guarda por que cada app foi encerrado. */
final class LastExit {
    static String describe(Context c) {
        if (Build.VERSION.SDK_INT < 30) return "";
        try {
            Object am = c.getSystemService(Context.ACTIVITY_SERVICE);
            List<?> l = (List<?>) ActivityManager.class.getMethod("getHistoricalProcessExitReasons", String.class, int.class, int.class).invoke(am, null, 0, 12);
            for (Object o : l) {
                // Cada categoria tem o próprio processo; aqui só interessa o desta.
                if (!(c.getPackageName() + ":janela").equals(o.getClass().getMethod("getProcessName").invoke(o))) continue;
                String why = reason((Integer) o.getClass().getMethod("getReason").invoke(o));
                if (why != null) return DateUtils.formatDateTime(c, (Long) o.getClass().getMethod("getTimestamp").invoke(o), DateUtils.FORMAT_SHOW_DATE | DateUtils.FORMAT_SHOW_TIME | DateUtils.FORMAT_NUMERIC_DATE) + " · " + why;
            }
        } catch (Exception ignored) { }
        return "";
    }

    /** Atualizações e mudanças de permissão são esperadas e ficam de fora. */
    static String reason(int r) {
        switch (r) {
            case 1: case 8: case 15: case 16: return null;
            case 3: return "o Android precisou de memória";
            case 4: case 5: return "erro nesta categoria";
            case 6: case 7: return "não respondeu";
            case 9: return "limite de energia do Android";
            case 10: case 11: return "fechado por você ou pelo gerenciador do celular";
            default: return "encerrado pelo sistema";
        }
    }

    private LastExit() { }
}
