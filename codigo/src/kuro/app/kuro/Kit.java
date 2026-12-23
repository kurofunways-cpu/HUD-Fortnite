package app.kuro;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Peças das telas do Kuro. */
final class Kit {
    static final int BG = 0xff121317, CARD = 0xff1c1e25, CARD2 = 0xff272932, TX = 0xfff4f1ea, DIM = 0xffa6a8b3;
    static final int ORANGE = 0xffff9447, TEAL = 0xff2fc6b0, LILAC = 0xffc5b4ff, ROSE = 0xffff8aa0;
    static final int FILL = -1, WRAP = -2;
    final Activity a;
    final LinearLayout page;
    private final float d;

    Kit(Activity a) {
        this.a = a;
        d = a.getResources().getDisplayMetrics().density;
        ScrollView s = new ScrollView(a);
        s.setBackgroundColor(BG);
        s.setFillViewport(true);
        page = box(LinearLayout.VERTICAL);
        page.setPadding(dp(18), dp(26), dp(18), dp(40));
        s.addView(page, FILL, WRAP);
        a.setContentView(s);
    }

    int dp(float n) { return Math.round(n * d); }

    LinearLayout box(int way) {
        LinearLayout l = new LinearLayout(a);
        l.setOrientation(way);
        return l;
    }

    TextView text(String s, int size, int color, boolean bold) {
        TextView t = new TextView(a);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setTypeface(Typeface.create(bold ? "sans-serif-medium" : "sans-serif", Typeface.NORMAL));
        t.setLineSpacing(dp(3), 1f);
        return t;
    }

    GradientDrawable shape(int color, int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(radius));
        return g;
    }

    void press(View v, int color, int radius, View.OnClickListener l) {
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33ffffff), shape(color, radius), shape(0xffffffff, radius)));
        v.setFocusable(true);
        v.setOnClickListener(l);
    }

    /** Botão de verdade, para o leitor de tela anunciar certo. */
    Button button(String s, int color, int ink, int height, View.OnClickListener l) {
        Button b = new Button(a);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(height > 50 ? 18 : 16);
        b.setTextColor(ink);
        b.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        b.setStateListAnimator(null);
        b.setMinHeight(dp(height));
        press(b, color, height > 50 ? 16 : 12, l);
        return b;
    }

    ImageView icon(int res, int color, int size) {
        ImageView i = new ImageView(a);
        i.setImageResource(res);
        i.setColorFilter(color);
        i.setLayoutParams(new LinearLayout.LayoutParams(dp(size), dp(size)));
        return i;
    }

    <V extends View> V add(ViewGroup to, V v, int width, int top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(width, WRAP);
        p.topMargin = dp(top);
        to.addView(v, p);
        return v;
    }

    /** Cabeçalho das categorias: voltar, nome e estado. */
    TextView header(String title) {
        LinearLayout h = box(LinearLayout.HORIZONTAL);
        h.setGravity(Gravity.CENTER_VERTICAL);
        ImageView back = icon(R.drawable.k_back, TX, 48);
        back.setPadding(dp(12), dp(12), dp(12), dp(12));
        back.setContentDescription("Voltar para as categorias");
        press(back, BG, 24, v -> Hub.home(a));
        h.addView(back);
        TextView t = text(title, 24, TX, true);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, WRAP, 1);
        p.leftMargin = dp(4);
        h.addView(t, p);
        TextView state = text("", 14, DIM, false);
        h.addView(state);
        page.setPadding(dp(18), dp(14), dp(18), dp(40));
        LinearLayout.LayoutParams hp = new LinearLayout.LayoutParams(FILL, WRAP);
        hp.leftMargin = -dp(12);
        page.addView(h, hp);
        return state;
    }
}
