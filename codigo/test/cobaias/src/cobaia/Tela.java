package cobaia;

public class Tela extends android.app.Activity {
    @Override protected void onCreate(android.os.Bundle s) { super.onCreate(s); setContentView(Entrada.text(this, "tela principal")); }
}
