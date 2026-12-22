package app.manhwavoz;

import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashMap;

/** Palavras já vistas, palavras marcadas como "já sei" e ajustes. */
final class Store extends SQLiteOpenHelper {
    final SharedPreferences cfg;
    private final HashMap<String, Boolean> seen = new HashMap<String, Boolean>(); // palavra → já sei

    Store(Context c) {
        super(c, "palavras.db", null, 1);
        cfg = c.getSharedPreferences("cfg", 0);
        Cursor q = getReadableDatabase().rawQuery("SELECT w,known FROM words", null);
        try { while (q.moveToNext()) seen.put(q.getString(0), q.getInt(1) == 1); } finally { q.close(); }
    }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE words(w TEXT PRIMARY KEY, first INTEGER, last INTEGER, n INTEGER, known INTEGER, ctx TEXT)");
    }

    @Override public void onUpgrade(SQLiteDatabase db, int a, int b) { }

    synchronized boolean isSeen(String w) { return seen.containsKey(w); }

    synchronized boolean isKnown(String w) { Boolean b = seen.get(w); return b != null && b; }

    synchronized void saw(String w, String ctx) {
        long now = System.currentTimeMillis();
        SQLiteDatabase db = getWritableDatabase();
        if (!seen.containsKey(w)) {
            ContentValues v = new ContentValues();
            v.put("w", w); v.put("first", now); v.put("last", now); v.put("n", 1); v.put("known", 0); v.put("ctx", ctx);
            db.insertWithOnConflict("words", null, v, SQLiteDatabase.CONFLICT_IGNORE);
            seen.put(w, false);
        } else db.execSQL("UPDATE words SET n=n+1,last=? WHERE w=?", new Object[]{now, w});
    }

    synchronized void sawAll(java.util.List<String[]> l) {
        if (l.isEmpty()) return;
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try { for (String[] w : l) saw(w[0], w[1]); db.setTransactionSuccessful(); } finally { db.endTransaction(); }
    }

    synchronized void setKnown(String w, boolean k) {
        if (!seen.containsKey(w)) saw(w, "");
        seen.put(w, k);
        getWritableDatabase().execSQL("UPDATE words SET known=? WHERE w=?", new Object[]{k ? 1 : 0, w});
    }

    synchronized void clear() { seen.clear(); getWritableDatabase().execSQL("DELETE FROM words"); }

    synchronized String list(Dict d) {
        JSONArray a = new JSONArray();
        Cursor q = getReadableDatabase().rawQuery("SELECT w,n,known,ctx FROM words ORDER BY first DESC, rowid DESC LIMIT 1500", null);
        try {
            while (q.moveToNext()) {
                Dict.Entry e = d.find(q.getString(0));
                if (e == null) continue;
                a.put(new JSONObject().put("w", e.word).put("say", e.say).put("ipa", e.ipa).put("t", e.trans)
                        .put("n", q.getInt(1)).put("k", q.getInt(2) == 1).put("c", q.getString(3)));
            }
        } catch (Exception e) { App.me.log("lista", e); } finally { q.close(); }
        return a.toString();
    }

    int hideTop() { return cfg.getInt("hide", 100); }
    float rate() { return cfg.getFloat("rate", 0.95f); }
    String engine() { return cfg.getString("engine", Voice.GOOGLE); }
    String voiceName() { return cfg.getString("voice", ""); }

    /** Leitura automática: 0 desligada, 1 só palavras novas, 2 balões inteiros. */
    int read() { return cfg.getInt("read", 2); }
    boolean barTop() { return cfg.getBoolean("top", false); }
    boolean onlyNew() { return cfg.getBoolean("onlyNew", false); }
}
