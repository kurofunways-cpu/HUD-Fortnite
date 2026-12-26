package app.natampa;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.util.Log;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Guarda um texto pequeno cifrado (AES-GCM). A chave nasce e fica no cofre de chaves do Android: nem uma cópia de segurança do aplicativo consegue ler o que está aqui. */
final class Cofre {
    private static final String CHAVE = "natampa-conta", ONDE = "cofre", CAMPO = "c", CIFRA = "AES/GCM/NoPadding";
    private Cofre() { }

    private static SecretKey chave(boolean cria) throws Exception {
        KeyStore k = KeyStore.getInstance("AndroidKeyStore"); k.load(null);
        if (k.getKey(CHAVE, null) instanceof SecretKey) return (SecretKey) k.getKey(CHAVE, null);
        if (!cria) return null;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(CHAVE, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }
    private static SharedPreferences onde(Context c) { return c.getSharedPreferences(ONDE, Context.MODE_PRIVATE); }

    static synchronized void poe(Context c, String texto) {
        if (texto == null || texto.isEmpty() || texto.length() > 400) { onde(c).edit().clear().apply(); return; }
        try {
            Cipher x = Cipher.getInstance(CIFRA); x.init(Cipher.ENCRYPT_MODE, chave(true)); byte[] t = x.doFinal(texto.getBytes(StandardCharsets.UTF_8));
            onde(c).edit().putString(CAMPO, Base64.encodeToString(x.getIV(), Base64.NO_WRAP) + "." + Base64.encodeToString(t, Base64.NO_WRAP)).apply();
        } catch (Exception e) { onde(c).edit().clear().apply(); Log.w(Jogo.TAG, "cofre: não guardou (" + e.getClass().getSimpleName() + ")"); }
    }
    /** Vazio se não tem nada ou se a chave não existe mais (celular novo, por exemplo). */
    static synchronized String le(Context c) {
        try {
            String s = onde(c).getString(CAMPO, ""); int i = s.indexOf('.'); SecretKey k = i > 0 ? chave(false) : null; if (k == null) return "";
            Cipher x = Cipher.getInstance(CIFRA); x.init(Cipher.DECRYPT_MODE, k, new GCMParameterSpec(128, Base64.decode(s.substring(0, i), Base64.NO_WRAP)));
            return new String(x.doFinal(Base64.decode(s.substring(i + 1), Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) { Log.w(Jogo.TAG, "cofre: não abriu (" + e.getClass().getSimpleName() + ")"); return ""; }
    }
}
