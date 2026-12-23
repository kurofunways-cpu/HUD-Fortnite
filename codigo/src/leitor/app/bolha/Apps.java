package app.bolha;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;

import java.text.Collator;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Apps instalados, com nome e ícone. */
final class Apps {
    static final class Item { String pkg, name, find; Bitmap icon; boolean fav; }

    private static final Map<String, Bitmap> ICONS = new HashMap<String, Bitmap>();

    private Apps() { }

    /** Demora um pouco: chamar fora da tela principal. */
    static List<Item> load(Context c, int px) {
        PackageManager pm = c.getPackageManager();
        List<Item> out = new ArrayList<Item>();
        Set<String> seen = new HashSet<String>();
        for (ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) {
            String pkg = r.activityInfo.packageName;
            if (pkg.equals(c.getPackageName()) || !seen.add(pkg)) continue;
            Item i = new Item();
            i.pkg = pkg;
            i.name = String.valueOf(r.loadLabel(pm));
            i.find = plain(i.name);
            Bitmap b;
            synchronized (ICONS) { b = ICONS.get(pkg); }
            if (b == null) {
                try { b = draw(r.loadIcon(pm), px); } catch (Throwable e) { b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888); }
                synchronized (ICONS) { ICONS.put(pkg, b); }
            }
            i.icon = b;
            out.add(i);
        }
        return out;
    }

    private static Bitmap draw(Drawable d, int px) {
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        d.setBounds(0, 0, px, px);
        d.draw(new Canvas(b));
        return b;
    }

    static String plain(String s) { return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT).trim(); }

    /** Fixados primeiro, na ordem em que foram fixados; depois os outros em ordem alfabética. */
    static List<Item> arrange(List<Item> all, final List<String> favs, String query) {
        String q = plain(query);
        List<Item> r = new ArrayList<Item>();
        for (Item i : all) { i.fav = favs.contains(i.pkg); if (q.isEmpty() || i.find.contains(q)) r.add(i); }
        final Collator col = Collator.getInstance();
        Collections.sort(r, new Comparator<Item>() {
            public int compare(Item a, Item b) {
                if (a.fav != b.fav) return a.fav ? -1 : 1;
                if (a.fav) return favs.indexOf(a.pkg) - favs.indexOf(b.pkg);
                return col.compare(a.name, b.name);
            }
        });
        return r;
    }
}
