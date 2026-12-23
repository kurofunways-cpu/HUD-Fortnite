package app.bolha;

import android.app.AppOpsManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.text.Editable;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.AdapterView;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.GridView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** A bola flutuante e a lista de apps que ela abre. */
public class BubbleService extends Service {
    static volatile BubbleService live;
    private static final int BG = 0xFF15202B, CARD = 0xFF1F2D3A, LINE = 0xFF31424F, TEXT = 0xFFEFF6F5, DIM = 0xFF9DB0B8, HOT = 0xFF2FC6B0, DARK = 0xFF0F1720;
    private static final int OVERLAY = 2038;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private WindowManager wm;
    private float d;
    private Ball ball;
    private WindowManager.LayoutParams ballLp;
    private View trash;
    private Panel panel;
    private WindowManager.LayoutParams panelLp;
    private List<Apps.Item> apps = new ArrayList<Apps.Item>();

    static void start(Context c) {
        try { Context.class.getMethod("startForegroundService", Intent.class).invoke(c, new Intent(c, BubbleService.class)); }
        catch (Exception e) {
            // O Android 12+ pode recusar isso em segundo plano; o serviço mostra a bola e pede de novo.
            try { c.startService(new Intent(c, BubbleService.class)); } catch (Exception ignored) { }
        }
    }

    /** Só o usuário desliga a bola. Qualquer outra parada é tratada como passageira. */
    static void off(Context c) {
        App.me.cfg().edit().putBoolean("on", false).apply();
        Revive.cancel(c);
        c.stopService(new Intent(c, BubbleService.class));
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent in, int flags, int id) {
        if (in != null && "stop".equals(in.getAction())) { off(this); return START_NOT_STICKY; }
        if (in == null && !cfg().getBoolean("on", false)) { stopSelf(); return START_NOT_STICKY; }
        cfg().edit().putBoolean("on", true).apply();
        Revive.schedule(this);
        if (live != this) { live = this; build(); }
        front = false; // cada pedido de início precisa de uma resposta com startForeground
        recheck();
        MainActivity.refresh();
        return START_STICKY;
    }

    private boolean front, paused;
    private int fails;
    private final Runnable check = new Runnable() { public void run() { health(); } };
    private final AppOpsManager.OnOpChangedListener perm = new AppOpsManager.OnOpChangedListener() { public void onOpChanged(String op, String pkg) { ui.post(new Runnable() { public void run() { recheck(); } }); } };
    private final BroadcastReceiver screenOn = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { recheck(); } };

    private void recheck() { fails = 0; health(); }

    /** Repõe o que faltar: a bola, a proteção de primeiro plano ou as duas. */
    private void health() {
        ui.removeCallbacks(check);
        if (live != this) return;
        boolean can = Settings.canDrawOverlays(this);
        if (!can) dropBall();
        else if (ball == null) try { showBall(); } catch (Exception e) { App.me.log("bola", e); dropBall(); }
        if (!front || paused == can) {
            paused = !can;
            try { startForeground(3, note()); front = true; } catch (Exception e) { front = false; }
        }
        if (front && ball != null) fails = 0;
        else ui.postDelayed(check, retry(fails++));
    }

    /** 1, 2, 4… até 60 segundos: o Android só reconsidera uma recusa depois de uns 10. */
    static long retry(int n) { return Math.min(60000L, 1000L << Math.min(6, Math.max(0, n))); }

    private void dropBall() {
        closePanel();
        hideTrash();
        ui.removeCallbacks(fade);
        if (ball != null) { try { wm.removeViewImmediate(ball); } catch (Exception ignored) { } ball = null; }
    }

    private Notification note() throws Exception {
        NotificationChannel ch = new NotificationChannel("bola", "Bola ligada", 1); // sem som e recolhida
        ch.setShowBadge(false);
        NotificationManager.class.getMethod("createNotificationChannel", NotificationChannel.class).invoke(getSystemService(NOTIFICATION_SERVICE), ch);
        PendingIntent open = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent stop = PendingIntent.getService(this, 2, new Intent(this, BubbleService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(this, "bola")
                .setSmallIcon(R.drawable.bolha_note).setContentTitle(paused ? "Abrir em janela: em pausa" : "Abrir em janela: ativado").setContentText(paused ? "Falta a permissão para aparecer sobre outros apps." : "Toque na bola para abrir um app em janela.")
                .setContentIntent(open).setOngoing(true).addAction(new Notification.Action.Builder(null, "Desligar", stop).build()).build();
    }

    private void build() {
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        d = getResources().getDisplayMetrics().density;
        try { ((AppOpsManager) getSystemService(APP_OPS_SERVICE)).startWatchingMode(AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW, getPackageName(), perm); } catch (Exception ignored) { }
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_USER_PRESENT);
        registerReceiver(screenOn, f);
        reload();
    }

    private int dp(float v) { return Math.round(v * d); }

    private SharedPreferences cfg() { return App.me.cfg(); }

    private DisplayMetrics screen() { DisplayMetrics m = new DisplayMetrics(); wm.getDefaultDisplay().getRealMetrics(m); return m; }

    /** Lista de apps atualizada em segundo plano, para o toque na bola abrir na hora. */
    private void reload() {
        new Thread("apps") { @Override public void run() {
            try {
                final List<Apps.Item> l = Apps.load(BubbleService.this, dp(46));
                ui.post(new Runnable() { public void run() { apps = l; if (panel != null) panel.refill(); } });
            } catch (Throwable e) { App.me.log("apps", e); }
        } }.start();
    }

    // ---------- bola ----------
    private void showBall() {
        int s = dp(cfg().getInt("ball", 56));
        ball = new Ball(this);
        ball.setContentDescription("Kuro: escolher um app para abrir em janela");
        ballLp = new WindowManager.LayoutParams(s, s, OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        ballLp.gravity = Gravity.TOP | Gravity.LEFT;
        DisplayMetrics m = screen();
        ballLp.x = cfg().getBoolean("right", true) ? m.widthPixels - s - dp(6) : dp(6);
        ballLp.y = Math.round(cfg().getFloat("y", 0.47f) * m.heightPixels);
        clamp();
        ball.setOnTouchListener(new Drag());
        wm.addView(ball, ballLp);
        rest();
    }

    private final Runnable fade = new Runnable() { public void run() { if (ball != null) ball.animate().alpha(0.55f).setDuration(300).start(); } };

    private void rest() { ui.removeCallbacks(fade); ui.postDelayed(fade, 3000); }

    private void wake() { ui.removeCallbacks(fade); if (ball != null) { ball.animate().cancel(); ball.setAlpha(1); } }

    private void clamp() {
        DisplayMetrics m = screen();
        ballLp.x = Math.max(0, Math.min(m.widthPixels - ballLp.width, ballLp.x));
        ballLp.y = Math.max(dp(30), Math.min(m.heightPixels - ballLp.height - dp(40), ballLp.y));
    }

    private void moveBall() {
        if (ball == null) return;
        try { wm.updateViewLayout(ball, ballLp); } catch (Exception e) { dropBall(); ui.post(check); }
    }

    /** Encosta no lado mais perto. */
    private void snap() {
        final DisplayMetrics m = screen();
        boolean right = ballLp.x + ballLp.width / 2 > m.widthPixels / 2;
        cfg().edit().putBoolean("right", right).putFloat("y", ballLp.y / (float) m.heightPixels).apply();
        final int from = ballLp.x, to = right ? m.widthPixels - ballLp.width - dp(6) : dp(6);
        final long t0 = System.currentTimeMillis();
        ui.post(new Runnable() { public void run() {
            if (ball == null) return;
            float t = Math.min(1, (System.currentTimeMillis() - t0) / 180f), k = 1 - (1 - t) * (1 - t);
            ballLp.x = Math.round(from + (to - from) * k);
            moveBall();
            if (t < 1) ui.postDelayed(this, 12); else rest();
        } });
    }

    private final class Drag implements View.OnTouchListener {
        private float sx, sy;
        private int ox, oy;
        private boolean moving, over;

        public boolean onTouch(View v, MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    wake();
                    sx = e.getRawX(); sy = e.getRawY(); ox = ballLp.x; oy = ballLp.y; moving = over = false;
                    return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = e.getRawX() - sx, dy = e.getRawY() - sy;
                    if (!moving && Math.hypot(dx, dy) > dp(8)) { moving = true; closePanel(); showTrash(); }
                    if (!moving) return true;
                    ballLp.x = ox + (int) dx; ballLp.y = oy + (int) dy;
                    clamp();
                    moveBall();
                    if (ball == null) return true;
                    DisplayMetrics m = screen();
                    boolean in = Math.hypot(e.getRawX() - m.widthPixels / 2f, e.getRawY() - (m.heightPixels - dp(88))) < dp(64);
                    if (in != over) { over = in; ball.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP); if (trash != null) trash.setScaleX(in ? 1.25f : 1); if (trash != null) trash.setScaleY(in ? 1.25f : 1); }
                    return true;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    hideTrash();
                    if (moving && over) { Toast.makeText(BubbleService.this, "Abrir em janela desativado", Toast.LENGTH_SHORT).show(); off(BubbleService.this); return true; }
                    if (moving) snap();
                    else if (e.getActionMasked() == MotionEvent.ACTION_UP) ui.post(new Runnable() { public void run() { openPanel(); } });
                    else rest();
                    return true;
            }
            return false;
        }
    }

    private void showTrash() {
        if (trash != null) return;
        TextView t = label("✕", 22, 0xFFFFFFFF, false);
        t.setGravity(Gravity.CENTER);
        t.setBackground(box(0xE6D64545, 32, 0));
        FrameLayout f = new FrameLayout(this);
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(dp(64), dp(64), Gravity.CENTER);
        f.addView(t, p);
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(dp(96), dp(96), OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        lp.y = dp(20);
        lp.alpha = 0.8f;
        try { wm.addView(f, lp); trash = f; } catch (Exception e) { App.me.log("lixeira", e); }
    }

    private void hideTrash() { if (trash != null) { try { wm.removeViewImmediate(trash); } catch (Exception ignored) { } trash = null; } }

    private static final class Ball extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();

        Ball(Context c) { super(c); }

        @Override protected void onDraw(Canvas k) {
            float w = getWidth(), c = w / 2;
            p.setStyle(Paint.Style.FILL);
            p.setColor(0x33000000);
            k.drawCircle(c, c + w * 0.02f, w * 0.48f, p);
            p.setColor(HOT);
            k.drawCircle(c, c, w * 0.45f, p);
            p.setColor(DARK);
            float s = w * 0.15f, g = w * 0.045f;
            for (int i = 0; i < 4; i++) {
                float x = i % 2 == 0 ? c - g - s : c + g, y = i < 2 ? c - g - s : c + g;
                r.set(x, y, x + s, y + s);
                if (i == 3) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(w * 0.035f); r.inset(w * 0.0175f, w * 0.0175f); }
                k.drawRoundRect(r, w * 0.03f, w * 0.03f, p);
            }
        }
    }

    // ---------- lista de apps ----------
    private GradientDrawable box(int color, float radius, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(radius * d);
        if (stroke != 0) g.setStroke(Math.max(1, dp(1)), stroke);
        return g;
    }

    private TextView label(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setIncludeFontPadding(false);
        if (bold) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return t;
    }

    private void openPanel() {
        if (panel != null || ball == null) return;
        DisplayMetrics m = screen();
        int w = Math.min(dp(332), m.widthPixels - dp(24)), h = Math.min(dp(440), Math.round(m.heightPixels * 0.62f));
        panel = new Panel();
        panelLp = new WindowManager.LayoutParams(w, h, OVERLAY, WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH, PixelFormat.TRANSLUCENT);
        panelLp.gravity = Gravity.TOP | Gravity.LEFT;
        panelLp.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN | 48; // ADJUST_NOTHING
        // ao lado da bola, sem sair da tela
        boolean right = ballLp.x + ballLp.width / 2 > m.widthPixels / 2;
        int gap = dp(8), x = right ? ballLp.x - gap - w : ballLp.x + ballLp.width + gap;
        panelLp.x = Math.max(dp(12), Math.min(m.widthPixels - w - dp(12), x));
        panelLp.y = Math.max(dp(36), Math.min(m.heightPixels - h - dp(60), ballLp.y + ballLp.height / 2 - h / 2));
        try { wm.addView(panel, panelLp); } catch (Exception e) { App.me.log("lista", e); panel = null; return; }
        ball.setVisibility(View.GONE); // a lista ocupa quase toda a largura; toque fora dela para fechar
        panel.setAlpha(0);
        panel.setScaleX(0.94f);
        panel.setScaleY(0.94f);
        panel.animate().alpha(1).scaleX(1).scaleY(1).setDuration(130).start();
        reload();
    }

    private void closePanel() {
        if (panel == null) return;
        try { ((InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(panel.getWindowToken(), 0); } catch (Exception ignored) { }
        try { wm.removeViewImmediate(panel); } catch (Exception ignored) { }
        panel = null;
        if (ball != null) { ball.setVisibility(View.VISIBLE); wake(); }
        rest();
    }

    private List<String> favs() { String s = cfg().getString("favs", ""); return s.isEmpty() ? new ArrayList<String>() : new ArrayList<String>(Arrays.asList(s.split("\n"))); }

    private void toggleFav(Apps.Item i) {
        List<String> f = favs();
        boolean on = !f.remove(i.pkg);
        if (on) f.add(i.pkg);
        cfg().edit().putString("favs", TextUtils.join("\n", f)).apply();
        Toast.makeText(this, on ? i.name + " fixado no topo" : i.name + " solto", Toast.LENGTH_SHORT).show();
    }

    private final class Panel extends FrameLayout {
        private final EditText search;
        private final GridView grid;
        private final TextView empty;
        private List<Apps.Item> shown = new ArrayList<Apps.Item>();

        private final BaseAdapter adapter = new BaseAdapter() {
            public int getCount() { return shown.size(); }
            public Object getItem(int i) { return shown.get(i); }
            public long getItemId(int i) { return i; }
            public View getView(int i, View old, ViewGroup parent) {
                Apps.Item a = shown.get(i);
                LinearLayout c = (LinearLayout) old;
                if (c == null) {
                    c = new LinearLayout(BubbleService.this);
                    c.setOrientation(LinearLayout.VERTICAL);
                    c.setGravity(Gravity.CENTER_HORIZONTAL);
                    c.setPadding(dp(2), dp(9), dp(2), dp(7));
                    c.addView(new ImageView(BubbleService.this), new LinearLayout.LayoutParams(dp(46), dp(46)));
                    TextView t = label("", 12, TEXT, false);
                    t.setSingleLine(true);
                    t.setEllipsize(TextUtils.TruncateAt.END);
                    t.setGravity(Gravity.CENTER);
                    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                    p.topMargin = dp(6);
                    c.addView(t, p);
                }
                ((ImageView) c.getChildAt(0)).setImageBitmap(a.icon);
                TextView t = (TextView) c.getChildAt(1);
                t.setText(a.name);
                t.setTextColor(a.fav ? HOT : TEXT);
                c.setBackground(a.fav ? box(CARD, 12, 0) : null);
                c.setContentDescription(a.name + (a.fav ? ", fixado" : ""));
                return c;
            }
        };

        Panel() {
            super(BubbleService.this);
            LinearLayout box = new LinearLayout(BubbleService.this);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setBackground(box(BG, 20, LINE));
            box.setPadding(dp(10), dp(10), dp(10), dp(8));
            box.setFocusableInTouchMode(true);
            addView(box, new LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

            search = new EditText(BubbleService.this);
            search.setHint("Procurar app");
            search.setHintTextColor(DIM);
            search.setTextColor(TEXT);
            search.setTextSize(16);
            search.setSingleLine(true);
            search.setPadding(dp(14), 0, dp(14), 0);
            search.setBackground(box(CARD, 12, 0));
            box.addView(search, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(46)));

            FrameLayout mid = new FrameLayout(BubbleService.this);
            grid = new GridView(BubbleService.this);
            grid.setNumColumns(4);
            grid.setHorizontalSpacing(dp(4));
            grid.setVerticalSpacing(dp(4));
            grid.setVerticalScrollBarEnabled(false);
            grid.setSelector(box(0x332FC6B0, 12, 0));
            grid.setAdapter(adapter);
            mid.addView(grid);
            empty = label("", 15, DIM, false);
            empty.setGravity(Gravity.CENTER);
            mid.addView(empty);
            LinearLayout.LayoutParams gp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1);
            gp.topMargin = dp(8);
            box.addView(mid, gp);
            TextView tip = label("Segure um app para fixar no topo", 12, DIM, false);
            tip.setGravity(Gravity.CENTER);
            tip.setPadding(0, dp(8), 0, dp(2));
            box.addView(tip);

            search.addTextChangedListener(new TextWatcher() {
                public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
                public void onTextChanged(CharSequence s, int a, int b, int c) { }
                public void afterTextChanged(Editable e) { refill(); }
            });
            search.setOnFocusChangeListener(new OnFocusChangeListener() {
                public void onFocusChange(View v, boolean on) { // sobe a lista para o teclado não cobrir a busca
                    if (!on || panel == null) return;
                    panelLp.y = dp(36);
                    try { wm.updateViewLayout(panel, panelLp); } catch (Exception ignored) { }
                }
            });
            grid.setOnItemClickListener(new AdapterView.OnItemClickListener() { public void onItemClick(AdapterView<?> p, View v, int i, long id) { launch(shown.get(i)); } });
            grid.setOnItemLongClickListener(new AdapterView.OnItemLongClickListener() { public boolean onItemLongClick(AdapterView<?> p, View v, int i, long id) { toggleFav(shown.get(i)); refill(); return true; } });
            refill();
        }

        void refill() {
            shown = Apps.arrange(apps, favs(), search.getText().toString());
            adapter.notifyDataSetChanged();
            empty.setText(apps.isEmpty() ? "Carregando seus apps…" : shown.isEmpty() ? "Nenhum app com esse nome" : "");
        }

        @Override public boolean dispatchKeyEvent(KeyEvent e) {
            if (e.getKeyCode() == KeyEvent.KEYCODE_BACK) { if (e.getAction() == KeyEvent.ACTION_UP) closePanel(); return true; }
            return super.dispatchKeyEvent(e);
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            if (e.getAction() != MotionEvent.ACTION_OUTSIDE) return super.onTouchEvent(e);
            ui.post(new Runnable() { public void run() { closePanel(); } });
            return true;
        }
    }

    private void launch(Apps.Item a) {
        closePanel();
        open(this, a.pkg);
    }

    static void open(Context c, String pkg) {
        SharedPreferences s = App.me.cfg();
        String mode = Win.mode(s.getString("mode", Win.AUTO));
        DisplayMetrics m = new DisplayMetrics();
        ((WindowManager) c.getSystemService(WINDOW_SERVICE)).getDefaultDisplay().getRealMetrics(m);
        int[] b = Win.bounds(m.widthPixels, m.heightPixels, s.getInt("size", 1));
        try {
            if (Win.XIAOMI.equals(mode)) c.startActivity(new Intent(c, OpenActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION).putExtra("pkg", pkg).putExtra("mode", mode).putExtra("b", b));
            else Win.open(c, pkg, mode, b);
        } catch (Exception e) {
            App.me.log("abrir " + pkg + " (" + mode + ")", e);
            Toast.makeText(c, "Não consegui abrir esse app em janela.", Toast.LENGTH_SHORT).show();
        }
    }

    /** Tamanho da bola mudou nos ajustes. */
    static void resize() {
        final BubbleService s = live;
        if (s == null) return;
        s.ui.post(new Runnable() { public void run() {
            if (s.ball == null) return;
            s.ballLp.width = s.ballLp.height = s.dp(App.me.cfg().getInt("ball", 56));
            s.wake();
            s.clamp();
            s.moveBall();
            if (s.ball == null) return;
            s.ball.invalidate();
            s.snap();
        } });
    }

    @Override public void onConfigurationChanged(Configuration n) {
        super.onConfigurationChanged(n);
        if (ball == null) return;
        closePanel();
        DisplayMetrics m = screen();
        ballLp.x = cfg().getBoolean("right", true) ? m.widthPixels - ballLp.width - dp(6) : dp(6);
        ballLp.y = Math.round(cfg().getFloat("y", 0.47f) * m.heightPixels);
        clamp();
        moveBall();
    }

    @Override public void onDestroy() {
        if (live == this) {
            live = null;
            try { ((AppOpsManager) getSystemService(APP_OPS_SERVICE)).stopWatchingMode(perm); } catch (Exception ignored) { }
            try { unregisterReceiver(screenOn); } catch (Exception ignored) { }
        }
        ui.removeCallbacksAndMessages(null);
        hideTrash();
        if (panel != null) { try { wm.removeViewImmediate(panel); } catch (Exception ignored) { } panel = null; }
        if (ball != null) { try { wm.removeViewImmediate(ball); } catch (Exception ignored) { } ball = null; }
        MainActivity.refresh();
        super.onDestroy();
    }
}
