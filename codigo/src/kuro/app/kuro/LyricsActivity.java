package app.kuro;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;

import static app.kuro.Kit.*;

/** O Kuro Lyrics continua um app à parte: ele é grande e trabalha por muito tempo sozinho. */
public final class LyricsActivity extends Activity {
    private Kit k;
    private TextView state, note;
    private Button go;
    private boolean busy;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        k = new Kit(this);
        state = k.header("Vídeo com letra");
        go = k.add(k.page, k.button("", ROSE, 0xff2a0d14, 58, v -> act()), FILL, 16);
        note = k.add(k.page, k.text("", 14, DIM, false), FILL, 12);
        note.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        k.add(k.page, k.text("O que ele faz", 17, TX, true), FILL, 28);
        k.add(k.page, k.text("Junta a música, a letra e cenas de vídeo e gera um MP4 no celular. Ele fica instalado como um app separado para não pesar nas bolas e na leitura de manhwa.", 16, TX, false), FILL, 8);
    }

    @Override protected void onResume() {
        super.onResume();
        String v = Hub.version(this, Hub.LYRICS);
        state.setText(v == null ? "Não instalado" : "Versão " + v);
        go.setText(v == null ? "Baixar e instalar (71 MB)" : "Abrir Kuro Lyrics");
        if (v != null) { busy = false; note.setText("Para atualizar, use o botão dentro do Kuro Lyrics."); }
    }

    private void act() {
        Intent open = getPackageManager().getLaunchIntentForPackage(Hub.LYRICS);
        if (open != null) { startActivity(open); return; }
        if (busy) return;
        busy = true;
        Updater.lyrics(this, (done, text) -> { if (done) busy = false; note.setText(text); });
    }
}
