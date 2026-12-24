package cobaia;

import android.app.*;
import android.content.Intent;
import android.os.*;

/** Imita apps reais, pelo nome do pacote: normal, com tela de entrada, que abre cheio na primeira vez e teimoso. */
public class Entrada extends Activity {
    static boolean opened;

    @Override protected void onCreate(Bundle s) {
        super.onCreate(s);
        setContentView(text(this, "entrada"));
        final String p = getPackageName();
        final boolean again = opened;
        opened = true;
        final Bundle full = new Bundle();
        full.putInt("android.activity.windowingMode", 1);
        long wait = p.endsWith("salto") ? 1800 : p.endsWith("lento") && !again ? 4200 : 100;
        new Handler(Looper.getMainLooper()).postDelayed(new Runnable() { public void run() {
            Intent i = new Intent(getApplicationContext(), Tela.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            // "primeira", "salto" e "lento" vão para a tela cheia só na primeira abertura; "teimoso" vai sempre
            boolean f = p.endsWith("teimoso") || !again && !p.endsWith("normal");
            getApplicationContext().startActivity(i, f ? full : null);
            finish();
        } }, wait);
    }

    static android.view.View text(Activity a, String t) {
        android.widget.TextView v = new android.widget.TextView(a);
        v.setText(a.getPackageName() + " " + t);
        v.setTextSize(22);
        v.setPadding(40, 120, 40, 40);
        v.setBackgroundColor(0xffe8d9b0);
        return v;
    }
}
