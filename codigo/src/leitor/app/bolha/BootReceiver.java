package app.bolha;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Settings;

public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        boolean boot = Intent.ACTION_BOOT_COMPLETED.equals(i.getAction());
        if (!boot && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) return;
        // Atualizar o app mantém a bola como estava; reiniciar o celular segue o ajuste "Ligar junto com o celular".
        boolean on = App.me.cfg().getBoolean(boot ? "boot" : "on", false);
        if (boot) App.me.cfg().edit().putBoolean("on", on).apply();
        if (!on || !Settings.canDrawOverlays(c)) return;
        Revive.schedule(c);
        BubbleService.start(c);
    }
}
