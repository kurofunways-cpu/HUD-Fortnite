package app.manhwavoz;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

/** Tudo que aparece por cima do manhwa: bolha, barra de palavras, cartão e modo toque. */
final class Overlay {
    interface Host {
        void onBubble();
        void onSpeak(String text, boolean slow);
        void onKnown(String word);
        void onReadAll();
        void onVoice();
        void onCard(boolean open);
        void onPause();
        void onTouchClosed();
    }

    static final int BG = 0xFF17181D, CHIP = 0xFF272932, LINE = 0xFF3A3D49, TEXT = 0xFFF4F1EA, DIM = 0xFFA6A8B3, HOT = 0xFFFF9447, HOTBG = 0xFF3B2A1E;

    private final Context c;
    private final WindowManager wm;
    private final Host host;
    private final Store store;
    private final float d;

    private FrameLayout bubble;
    private TextView bubbleText, badge;
    private WindowManager.LayoutParams bubbleLp;
    private LinearLayout panel, chips, strip, card;
    private HorizontalScrollView scroll;
    private TextView title, voiceBtn;
    private String count = "Lendo a tela…";
    private boolean live;
    private volatile long cardAt;
    private WindowManager.LayoutParams panelLp;
    private TouchLayer touch;
    private boolean stripWanted = true, hidden;
    private String shownKey = "";
    private FrameLayout engineBox;

    Overlay(Context c, Host h, Store s) {
        this.c = c; host = h; store = s;
        wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        d = c.getResources().getDisplayMetrics().density;
    }

    private int dp(float v) { return Math.round(v * d); }

    private GradientDrawable box(int color, float r, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(r * d);
        if (stroke != 0) g.setStroke(Math.max(1, dp(1)), stroke);
        return g;
    }

    private TextView label(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setIncludeFontPadding(false);
        if (bold) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return t;
    }

    private TextView button(String s, boolean main, View.OnClickListener l) {
        TextView t = label(s, 15, main ? 0xFF1B1206 : TEXT, true);
        t.setGravity(Gravity.CENTER);
        t.setMinHeight(dp(46));
        t.setPadding(dp(14), 0, dp(14), 0);
        t.setSingleLine(true);
        t.setBackground(box(main ? HOT : CHIP, 12, main ? 0 : LINE));
        t.setOnClickListener(l);
        return t;
    }

    private WindowManager.LayoutParams lp(int w, int h, int flags) {
        return new WindowManager.LayoutParams(w, h, Api.OVERLAY, flags | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT);
    }

    // ---------- leitor invisível (1×1 px, para o sistema não o colocar para dormir) ----------
    void attachEngine(View web) {
        detachEngine();
        engineBox = new FrameLayout(c);
        engineBox.addView(web, new FrameLayout.LayoutParams(1, 1));
        WindowManager.LayoutParams p = lp(1, 1, WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE);
        p.gravity = Gravity.TOP | Gravity.LEFT;
        p.alpha = 0.01f;
        try { wm.addView(engineBox, p); } catch (Exception e) { App.me.log("overlay motor", e); engineBox = null; }
    }

    void detachEngine() {
        if (engineBox != null) { engineBox.removeAllViews(); remove(engineBox); engineBox = null; }
    }

    // ---------- bolha ----------
    void showBubble() {
        if (bubble != null) return;
        bubble = new FrameLayout(c);
        bubbleText = label("Aa", 19, 0xFF1B1206, true);
        bubbleText.setGravity(Gravity.CENTER);
        GradientDrawable g = box(HOT, 27, 0);
        g.setStroke(dp(2), 0xFFFFFFFF);
        bubbleText.setBackground(g);
        FrameLayout.LayoutParams a = new FrameLayout.LayoutParams(dp(54), dp(54));
        a.setMargins(dp(4), dp(6), dp(6), dp(4));
        bubble.addView(bubbleText, a);
        badge = label("", 12, 0xFFFFFFFF, true);
        badge.setGravity(Gravity.CENTER);
        badge.setMinWidth(dp(22));
        badge.setPadding(dp(5), 0, dp(5), 0);
        badge.setBackground(box(0xFFD23B2E, 11, 0));
        badge.setVisibility(View.GONE);
        bubble.addView(badge, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(22), Gravity.TOP | Gravity.RIGHT));
        bubble.setContentDescription("Kuro: tocar nas palavras da tela");

        bubbleLp = lp(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, 0);
        bubbleLp.gravity = Gravity.TOP | Gravity.LEFT;
        DisplayMetrics m = real();
        bubbleLp.x = store.cfg.getInt("bx", m.widthPixels - dp(72));
        bubbleLp.y = store.cfg.getInt("by", m.heightPixels / 3);
        clamp(m);
        bubble.setOnTouchListener(new View.OnTouchListener() {
            float sx, sy; int ox, oy; boolean drag;
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        sx = e.getRawX(); sy = e.getRawY(); ox = bubbleLp.x; oy = bubbleLp.y; drag = false; return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = e.getRawX() - sx, dy = e.getRawY() - sy;
                        if (!drag && Math.hypot(dx, dy) > dp(8)) drag = true;
                        if (drag) { bubbleLp.x = ox + (int) dx; bubbleLp.y = oy + (int) dy; clamp(real()); update(bubble, bubbleLp); }
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (drag) store.cfg.edit().putInt("bx", bubbleLp.x).putInt("by", bubbleLp.y).apply();
                        else host.onBubble();
                        return true;
                }
                return false;
            }
        });
        add(bubble, bubbleLp);
    }

    private void clamp(DisplayMetrics m) {
        bubbleLp.x = Math.max(0, Math.min(m.widthPixels - dp(64), bubbleLp.x));
        bubbleLp.y = Math.max(dp(28), Math.min(m.heightPixels - dp(110), bubbleLp.y));
    }

    void bubbleState(boolean paused, boolean loading, int news) {
        if (bubble == null) return;
        bubbleText.setText(paused ? "II" : loading ? "…" : "Aa");
        bubbleText.setAlpha(paused ? 0.55f : 1f);
        boolean b = news > 0 && (!stripWanted || panel == null);
        badge.setVisibility(b ? View.VISIBLE : View.GONE);
        if (b) badge.setText(String.valueOf(Math.min(99, news)));
    }

    DisplayMetrics real() {
        DisplayMetrics m = new DisplayMetrics();
        wm.getDefaultDisplay().getRealMetrics(m);
        return m;
    }

    void onRotate() {
        if (bubble != null) { clamp(real()); update(bubble, bubbleLp); }
    }

    // ---------- barra de palavras ----------
    private void buildPanel() {
        panel = new LinearLayout(c);
        panel.setOrientation(LinearLayout.VERTICAL);
        boolean top = store.barTop();
        GradientDrawable g = box(BG, 18, LINE);
        panel.setBackground(g);
        panel.setPadding(dp(10), dp(8), dp(10), dp(10));

        strip = new LinearLayout(c);
        strip.setOrientation(LinearLayout.VERTICAL);
        LinearLayout head = new LinearLayout(c);
        head.setGravity(Gravity.CENTER_VERTICAL);
        head.setMinimumHeight(dp(36));
        title = label(count, 13, DIM, true);
        live = false;
        title.setSingleLine(true);
        title.setEllipsize(TextUtils.TruncateAt.END);
        head.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        voiceBtn = small(store.read() == 0 ? "Ligar voz" : "Parar voz", new View.OnClickListener() { public void onClick(View v) { host.onVoice(); voiceBtn.setText(store.read() == 0 ? "Ligar voz" : "Parar voz"); } });
        head.addView(voiceBtn);
        head.addView(small("Esconder", new View.OnClickListener() { public void onClick(View v) { showStrip(false); } }));
        strip.addView(head);
        scroll = new HorizontalScrollView(c);
        scroll.setHorizontalScrollBarEnabled(false);
        chips = new LinearLayout(c);
        scroll.addView(chips);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(56));
        sp.topMargin = dp(6);
        strip.addView(scroll, sp);
        panel.addView(strip);

        card = new LinearLayout(c);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setVisibility(View.GONE);
        panel.addView(card);

        panelLp = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, 0);
        panelLp.gravity = top ? Gravity.TOP : Gravity.BOTTOM;
        panelLp.y = dp(6);
        DisplayMetrics m = real();
        if (m.widthPixels > dp(620)) { panelLp.width = dp(560); panelLp.gravity |= Gravity.CENTER_HORIZONTAL; }
    }

    private TextView small(String s, View.OnClickListener l) {
        TextView t = label(s, 13, TEXT, true);
        t.setPadding(dp(12), dp(9), dp(12), dp(9));
        t.setOnClickListener(l);
        return t;
    }

    void showStrip(boolean on) {
        stripWanted = on;
        if (!on) { dropPanel(); return; }
        if (panel == null) { buildPanel(); if (!add(panel, panelLp)) { panel = null; return; } if (hidden) panel.setVisibility(View.GONE); }
        if (last != null) setWords(last, lastNews);
    }

    boolean stripShown() { return stripWanted; }

    /** Há quanto tempo o cartão está aberto (0 = fechado). */
    long cardAge(long now) { return cardAt == 0 ? 0 : now - cardAt; }

    private void dropPanel() { if (cardAt != 0) { cardAt = 0; host.onCard(false); } if (panel != null) { remove(panel); panel = null; shownKey = ""; } }

    /** Refaz a barra (posição mudou nos ajustes ou precisa ficar por cima do modo toque). */
    void rebuildPanel() { dropPanel(); if (stripWanted) showStrip(true); }

    private List<Page.Word> last;
    private int lastNews;

    void status(String s) { count = s; live = false; showCount(); }

    private void showCount() {
        if (title == null || panel == null || live) return;
        title.setTextSize(13);
        title.setTextColor(DIM);
        title.setText(count);
    }

    /** Palavra que a voz está falando agora, com a pronúncia. Null quando a voz termina. */
    void speaking(String word, String say) {
        if (title == null || panel == null) return;
        if (word == null) { live = false; showCount(); return; }
        live = true;
        String s = word + (say.isEmpty() ? "" : "  " + say);
        android.text.SpannableString t = new android.text.SpannableString(s);
        if (!say.isEmpty()) t.setSpan(new android.text.style.ForegroundColorSpan(HOT), word.length(), s.length(), 0);
        title.setTextSize(18);
        title.setTextColor(TEXT);
        title.setText(t);
    }

    void setWords(List<Page.Word> ws, int news) {
        last = ws; lastNews = news;
        if (panel == null) return;
        StringBuilder sig = new StringBuilder().append(news);
        for (Page.Word w : ws) sig.append(' ').append(w.key).append(w.isNew);
        if (sig.toString().equals(shownKey) && chips.getChildCount() == ws.size()) return; // nada mudou: não mexe na rolagem
        shownKey = sig.toString();
        chips.removeAllViews();
        for (final Page.Word w : ws) {
            LinearLayout k = new LinearLayout(c);
            k.setOrientation(LinearLayout.VERTICAL);
            k.setGravity(Gravity.CENTER);
            k.setPadding(dp(13), dp(6), dp(13), dp(6));
            k.setMinimumHeight(dp(54));
            k.setBackground(box(w.isNew ? HOTBG : CHIP, 13, w.isNew ? HOT : LINE));
            TextView a = label(w.key, 17, TEXT, true), b = label(w.e.say, 13, w.isNew ? 0xFFFFC08F : DIM, false);
            a.setSingleLine(true); b.setSingleLine(true);
            // sem largura própria, a palavra seria cortada no tamanho da pronúncia
            k.addView(a, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            bp.topMargin = dp(4);
            k.addView(b, bp);
            k.setContentDescription(w.key + (w.isNew ? ", palavra nova" : ""));
            k.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { openCard(w); } });
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT);
            p.rightMargin = dp(7);
            chips.addView(k, p);
        }
        scroll.scrollTo(0, 0);
        count = news == 0 ? ws.size() + " palavras na tela" : news == 1 ? "1 palavra nova" : news + " palavras novas";
        showCount();
    }

    // ---------- cartão da palavra ----------
    void openCard(final Page.Word w) {
        if (panel == null) { buildPanel(); if (!add(panel, panelLp)) { panel = null; return; } }
        strip.setVisibility(View.GONE);
        cardAt = android.os.SystemClock.uptimeMillis();
        card.setVisibility(View.VISIBLE);
        card.removeAllViews();
        card.setPadding(dp(6), dp(4), dp(6), dp(2));

        LinearLayout top = new LinearLayout(c);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView word = label(w.key, 27, TEXT, true);
        top.addView(word, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        TextView x = label("✕", 20, DIM, false);
        x.setGravity(Gravity.CENTER);
        x.setContentDescription("Fechar");
        x.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { closeCard(); } });
        top.addView(x, new LinearLayout.LayoutParams(dp(46), dp(46)));
        card.addView(top);

        if (w.e != null) {
            TextView say = label(w.e.say, 23, HOT, true);
            card.addView(say);
            card.addView(gap(label("/" + w.e.ipa + "/", 14, DIM, false), 5));
            if (!w.e.trans.isEmpty()) card.addView(gap(label(w.e.trans, 16, TEXT, false), 9));
        } else card.addView(label("Não está no dicionário (pode ser um nome). Toque em Ouvir.", 15, DIM, false));

        LinearLayout row = new LinearLayout(c);
        final String text = Page.speakable(w.key);
        addBtn(row, button("Ouvir", true, new View.OnClickListener() { public void onClick(View v) { host.onSpeak(text, false); } }), 1.2f);
        addBtn(row, button("Devagar", false, new View.OnClickListener() { public void onClick(View v) { host.onSpeak(text, true); } }), 1.3f);
        if (w.block != null) {
            final String all = w.block.speech();
            addBtn(row, button("Frase", false, new View.OnClickListener() { public void onClick(View v) { host.onSpeak(all, false); } }), 1f);
        }
        if (w.e != null) addBtn(row, button("Já sei", false, new View.OnClickListener() { public void onClick(View v) { host.onKnown(w.key); closeCard(); } }), 1f);
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rp.topMargin = dp(14);
        card.addView(row, rp);
        host.onCard(true);
        host.onSpeak(text, false);
    }

    private View gap(View v, int topDp) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(topDp);
        v.setLayoutParams(p);
        return v;
    }

    private void addBtn(LinearLayout row, TextView b, float weight) {
        b.setPadding(dp(4), 0, dp(4), 0);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, dp(46), weight);
        if (row.getChildCount() > 0) p.leftMargin = dp(7);
        row.addView(b, p);
    }

    void closeCard() {
        if (panel == null) return;
        cardAt = 0;
        host.onCard(false);
        if (touch != null) { dropPanel(); return; }
        card.setVisibility(View.GONE);
        card.removeAllViews();
        strip.setVisibility(View.VISIBLE);
        if (!stripWanted) dropPanel();
        else if (last != null) setWords(last, lastNews);
    }

    // ---------- modo toque ----------
    boolean touchOpen() { return touch != null; }

    void openTouch() {
        if (touch != null) return;
        touch = new TouchLayer(c);
        DisplayMetrics m = real();
        WindowManager.LayoutParams p = lp(m.widthPixels, m.heightPixels, WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
        p.gravity = Gravity.TOP | Gravity.LEFT;
        Api.fullScreen(p);
        if (!add(touch, p)) { touch = null; return; }
        if (bubble != null) bubble.setVisibility(View.GONE);
        dropPanel();
    }

    void touchPage(Page pg) { if (touch != null) touch.setPage(pg); }

    void closeTouch() {
        if (touch == null) return;
        remove(touch);
        touch = null;
        if (bubble != null) bubble.setVisibility(View.VISIBLE);
        rebuildPanel();
        host.onTouchClosed();
    }

    private final class TouchLayer extends FrameLayout {
        private Page page;
        private Page.Word sel;
        private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), line = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        private final int[] loc = new int[2];
        private final TextView msg;
        final LinearLayout bar;

        TouchLayer(Context c) {
            super(c);
            setWillNotDraw(false);
            line.setStyle(Paint.Style.STROKE);
            bar = new LinearLayout(c);
            LinearLayout one = new LinearLayout(c), two = new LinearLayout(c);
            bar.setOrientation(LinearLayout.VERTICAL);
            bar.setBackground(box(BG, 16, LINE));
            bar.setPadding(dp(12), dp(4), dp(6), dp(10));
            one.setGravity(Gravity.CENTER_VERTICAL);
            msg = label("Lendo a tela…", 16, TEXT, true);
            one.addView(msg, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            TextView x = label("✕", 20, TEXT, false);
            x.setGravity(Gravity.CENTER);
            x.setContentDescription("Fechar");
            x.setOnClickListener(new OnClickListener() { public void onClick(View v) { closeTouch(); } });
            one.addView(x, new LinearLayout.LayoutParams(dp(46), dp(44)));
            bar.addView(one);
            addBtn(two, button("Ler tudo", true, new OnClickListener() { public void onClick(View v) { host.onReadAll(); } }), 1);
            addBtn(two, button(stripWanted ? "Tirar barra" : "Pôr barra", false, new OnClickListener() { public void onClick(View v) { stripWanted = !stripWanted; closeTouch(); } }), 1);
            addBtn(two, button("Pausar", false, new OnClickListener() { public void onClick(View v) { closeTouch(); host.onPause(); } }), 1);
            two.setPadding(0, 0, dp(6), 0);
            bar.addView(two);
            FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP);
            p.setMargins(dp(8), dp(40), dp(8), 0);
            bar.setClickable(true);
            addView(bar, p);
        }

        void setPage(Page p) {
            page = p; sel = null;
            msg.setText(p == null ? "Lendo a tela…" : p.words.isEmpty() ? "Não achei texto aqui" : "Toque numa palavra");
            invalidate();
        }

        private void rect(Page.Word w) {
            float s = getWidth() > 0 ? real().widthPixels / (float) page.w : 1;
            float pad = 1.5f * d;
            r.set(w.x0 * s - loc[0] - pad, w.y0 * s - loc[1], w.x1 * s - loc[0] + pad, w.y1 * s - loc[1]);
        }

        @Override protected void onDraw(Canvas k) {
            k.drawColor(0x40000000);
            if (page == null) return;
            getLocationOnScreen(loc);
            for (Page.Word w : page.words) {
                rect(w);
                boolean on = w == sel;
                fill.setColor(on ? 0x66FF9447 : w.isNew ? 0x38FF9447 : 0x1F3D7BFF);
                line.setColor(on || w.isNew ? HOT : 0xFF6E9BFF);
                line.setStrokeWidth(d * (on ? 3 : w.isNew ? 2 : 1.2f));
                k.drawRoundRect(r, 5 * d, 5 * d, fill);
                k.drawRoundRect(r, 5 * d, 5 * d, line);
            }
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            if (e.getActionMasked() != MotionEvent.ACTION_UP) return true;
            if (page == null) return true;
            getLocationOnScreen(loc);
            Page.Word hit = null;
            float best = 14 * d;
            for (Page.Word w : page.words) {
                rect(w);
                float dx = Math.max(0, Math.max(r.left - e.getX(), e.getX() - r.right)), dy = Math.max(0, Math.max(r.top - e.getY(), e.getY() - r.bottom));
                float q = (float) Math.hypot(dx, dy);
                if (q < best) { best = q; hit = w; }
            }
            if (hit == null) { if (panel != null) { sel = null; dropPanel(); invalidate(); } else closeTouch(); return true; }
            sel = hit;
            invalidate();
            boolean low = e.getY() + loc[1] > real().heightPixels * 0.62f;
            dropPanel();
            buildPanel();
            panelLp.gravity = (panelLp.gravity & ~(Gravity.TOP | Gravity.BOTTOM)) | (low ? Gravity.TOP : Gravity.BOTTOM);
            if (low) panelLp.y = dp(150);
            if (add(panel, panelLp)) openCard(hit); else panel = null;
            return true;
        }
    }

    // ---------- áreas nossas, para o leitor ignorar ----------
    List<Rect> masks() {
        List<Rect> l = new ArrayList<Rect>();
        mask(l, bubble);
        mask(l, panel);
        if (touch != null) mask(l, touch.bar);
        return l;
    }

    private void mask(List<Rect> l, View v) {
        if (v == null || v.getVisibility() != View.VISIBLE || v.getWidth() == 0) return;
        int[] p = new int[2];
        v.getLocationOnScreen(p);
        int m = dp(3);
        l.add(new Rect(p[0] - m, p[1] - m, p[0] + v.getWidth() + m, p[1] + v.getHeight() + m));
    }

    void hideAll(boolean hide) {
        hidden = hide;
        int v = hide ? View.GONE : View.VISIBLE;
        if (bubble != null && touch == null) bubble.setVisibility(v);
        if (panel != null) panel.setVisibility(v);
    }

    void destroy() {
        if (touch != null) { remove(touch); touch = null; }
        dropPanel();
        if (bubble != null) { remove(bubble); bubble = null; }
        detachEngine();
    }

    private boolean add(View v, WindowManager.LayoutParams p) {
        try { wm.addView(v, p); return true; } catch (Exception e) { App.me.log("overlay", e); return false; }
    }

    private void remove(View v) { try { wm.removeViewImmediate(v); } catch (Exception ignored) { } }

    private void update(View v, WindowManager.LayoutParams p) { try { wm.updateViewLayout(v, p); } catch (Exception ignored) { } }
}
