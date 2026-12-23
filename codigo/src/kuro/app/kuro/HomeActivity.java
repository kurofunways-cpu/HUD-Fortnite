package app.kuro;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;

import static app.kuro.Kit.*;

/** Tela inicial: escolha a categoria; dentro dela fica o botão Ativar. */
public final class HomeActivity extends Activity {
    private static final String[][] OLD = {{"app.manhwavoz", "ManhwaVoz"}, {"app.bolha", "Bolha"}, {"io.github.kurofunways.orbit", "Kuro Orbit"}};
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final List<Runnable> states = new ArrayList<>();
    private final Runnable tick = this::tick;
    private Kit k;
    private LinearLayout fresh, old;
    private TextView freshText, note;
    private Button update;
    private boolean busy;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        k = new Kit(this);
        k.page.addView(k.text("Kuro", 30, TX, true));
        k.add(k.page, k.text("Entre em uma categoria e toque em Ativar. Dá para usar mais de uma ao mesmo tempo.", 15, DIM, false), FILL, 4);

        fresh = card(18);
        fresh.setVisibility(View.GONE);
        freshText = k.text("", 15, TX, false);
        fresh.addView(freshText);
        k.add(fresh, k.button("Atualizar agora", ORANGE, 0xff1b1206, 48, v -> update()), WRAP, 12);

        category("Ler manhwa", "Lê os balões em inglês em voz alta e mostra como se fala cada palavra.", R.drawable.ic_note, ORANGE, Hub.READER, "app.manhwavoz.MainActivity");
        category("Abrir em janela", "Uma bola na tela para abrir qualquer app em uma janela pequena.", R.drawable.k_window, TEAL, Hub.WINDOW, "app.bolha.MainActivity");
        category("Apps abertos", "Uma bola que mostra os apps em uso, o tempo na tela e para os que você escolher.", R.drawable.k_apps, LILAC, Hub.APPS, "io.github.kurofunways.orbit.MainActivity");
        category("Vídeo com letra", "Abre o Kuro Lyrics para fazer vídeos com a letra da música.", R.drawable.k_music, ROSE, null, "app.kuro.LyricsActivity");

        old = card(18);
        update = k.add(k.page, k.button("Procurar atualização", CARD2, TX, 48, v -> update()), FILL, 26);
        note = k.add(k.page, k.text("Versão " + Hub.version(this, getPackageName()), 14, DIM, false), FILL, 10);
        note.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        Updater.check(this, (code, text) -> { freshText.setText(text); fresh.setVisibility(View.VISIBLE); });
    }

    private LinearLayout card(int top) {
        LinearLayout c = k.box(LinearLayout.VERTICAL);
        c.setBackground(k.shape(CARD, 16));
        c.setPadding(k.dp(16), k.dp(16), k.dp(16), k.dp(16));
        return k.add(k.page, c, FILL, top);
    }

    private void category(String name, String what, int icon, int color, String service, String screen) {
        LinearLayout row = k.box(LinearLayout.HORIZONTAL), text = k.box(LinearLayout.VERTICAL), tile = k.box(LinearLayout.VERTICAL);
        row.setPadding(k.dp(14), k.dp(16), k.dp(16), k.dp(16));
        tile.setGravity(Gravity.CENTER);
        tile.setBackground(k.shape(color & 0xffffff | 0x26000000, 14));
        tile.addView(k.icon(icon, color, 26));
        row.addView(tile, k.dp(50), k.dp(50));
        text.addView(k.text(name, 18, TX, true));
        k.add(text, k.text(what, 14, DIM, false), FILL, 3);
        TextView state = k.add(text, k.text("", 14, color, true), FILL, 8);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, WRAP, 1);
        p.leftMargin = k.dp(14);
        row.addView(text, p);
        k.press(row, CARD, 16, v -> open(screen));
        k.add(k.page, row, FILL, states.isEmpty() ? 20 : 12);
        Boolean[] was = {null};
        states.add(() -> {
            boolean on = service != null && Hub.running(this, service);
            if (was[0] != null && was[0] == on) return;
            was[0] = on;
            state.setText(on ? "● Ativado" : "");
            state.setVisibility(on ? View.VISIBLE : View.GONE);
            row.setContentDescription(name + ". " + what + (service == null ? "" : on ? " Ativado." : " Desativado."));
        });
    }

    private void open(String screen) {
        android.util.Log.i("Kuro", "abrir " + screen);
        try { startActivity(new Intent().setClassName(this, screen)); }
        catch (RuntimeException e) { Toast.makeText(this, "Não consegui abrir. Tente de novo.", Toast.LENGTH_LONG).show(); }
    }

    /** Os apps separados criariam bolas repetidas. Quem decide apagar é o usuário, na janela do Android. */
    private void oldApps() {
        old.removeAllViews();
        for (String[] o : OLD) if (Hub.installed(this, o[0])) {
            if (old.getChildCount() == 0) old.addView(k.text("Você ainda tem os apps antigos. Eles funcionam à parte e podem mostrar duas bolas. Quando gostar deste, apague os antigos.", 14, TX, false));
            k.add(old, k.button("Apagar " + o[1], CARD2, TX, 48, v -> {
                try { startActivity(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + o[0]))); }
                catch (RuntimeException e) { Toast.makeText(this, "Apague pelos ajustes do celular.", Toast.LENGTH_LONG).show(); }
            }), FILL, 10);
        }
        old.setVisibility(old.getChildCount() == 0 ? View.GONE : View.VISIBLE);
    }

    private void tick() {
        for (Runnable r : states) r.run();
        ui.postDelayed(tick, 1500);
    }

    @Override protected void onResume() {
        super.onResume();
        oldApps();
        ui.removeCallbacks(tick);
        tick();
    }

    @Override protected void onPause() { ui.removeCallbacks(tick); super.onPause(); }

    private void update() {
        if (busy) return;
        busy = true;
        Updater.update(this, (done, text) -> {
            if (done) busy = false;
            note.setText(text);
            if (fresh.getVisibility() == View.VISIBLE) freshText.setText(text);
        });
    }
}
