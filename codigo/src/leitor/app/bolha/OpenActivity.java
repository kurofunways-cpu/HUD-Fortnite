package app.bolha;

import android.app.Activity;
import android.os.Bundle;
import android.widget.Toast;

/** Tela transparente que aparece por um instante: nos Xiaomi a janelinha só abre a partir de uma tela. */
public class OpenActivity extends Activity {
    @Override protected void onCreate(Bundle s) {
        super.onCreate(s);
        String pkg = getIntent().getStringExtra("pkg"), mode = getIntent().getStringExtra("mode");
        try { Win.open(this, pkg, mode, getIntent().getIntArrayExtra("b"), getIntent().getBooleanExtra("copy", false)); }
        catch (Exception e) { App.me.log("abrir " + pkg, e); Toast.makeText(this, "Não consegui abrir esse app.", Toast.LENGTH_SHORT).show(); }
        finish();
        overridePendingTransition(0, 0);
    }
}
