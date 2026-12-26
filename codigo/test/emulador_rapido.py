"""Antes de publicar: num Android descartável, a versão nova instala por cima da publicada, abre sem falhas e guarda a senha cifrada.
uso: emulador_rapido.py APK_PUBLICADO APK_NOVO APK_DE_TESTE"""
import json, re, subprocess as sp, sys, time, urllib.request
import websocket

P, VELHO, NOVO, TESTE = "app.natampa", *sys.argv[1:4]
bad = []
def adb(*a, t=180): return sp.run(["adb", *a], text=True, timeout=t, stdout=sp.PIPE, stderr=sp.STDOUT, errors="replace").stdout.strip()
def sh(c, t=90): return adb("shell", c, t=t)
def ok(c, m, extra=""):
    print("PASSOU" if c else "FALHOU", m, "" if c else extra, flush=True)
    if not c: bad.append(m); print(f"::error title=Android::{m} {str(extra)[:400]}".replace("\n", " | "), flush=True)
    return c
def wait(f, t=20, gap=0.5):
    end = time.monotonic() + t
    while time.monotonic() < end:
        try: v = f()
        except Exception: v = None
        if v: return v
        time.sleep(gap)
    return None
def fatal(): return sh("logcat -d -b crash | grep -A12 'Process: app.natampa'")
def code(): return (re.search(r"versionCode=(\d+)", sh(f"dumpsys package {P}")) or [0, "?"])[1]
def front(): return P in sh("dumpsys activity activities | grep -E 'ResumedActivity|topResumed'")
def erros(): return [l for l in sh("logcat -d -s NaTampa:* AndroidRuntime:E").splitlines() if re.search(r"Error|Uncaught|falha|cofre:", l)][-6:]

class Page:
    def __init__(self, quando=""):
        def liga():
            pid = sh(f"pidof {P}").split()[0]; adb("forward", "--remove-all"); adb("forward", "tcp:9222", f"localabstract:webview_devtools_remote_{pid}")
            L = json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=8)); return [x for x in L if x["type"] == "page"][0]["webSocketDebuggerUrl"]
        u = wait(liga, 120, 2)
        if not u:
            try: liga(); e = ""
            except Exception as x: e = repr(x)
            raise RuntimeError(f"sem conversa com a página ({quando}) {e} pid={sh(f'pidof {P}')} portas={sh('cat /proc/net/unix | grep -i devtools')[:200]} frente={front()} falha={fatal()[:300]}")
        self.ws = websocket.create_connection(u, suppress_origin=True, timeout=90); self.n = 0
    def __call__(self, js):
        self.n += 1; self.ws.send(json.dumps({"id": self.n, "method": "Runtime.evaluate", "params": {"expression": js, "returnByValue": True}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get("id") == self.n:
                if "exceptionDetails" in r["result"]: raise RuntimeError(js[:80] + " " + json.dumps(r["result"]["exceptionDetails"])[:400])
                return r["result"]["result"].get("value")

def main():
    time.sleep(15); sh("settings put global hide_error_dialogs 1"); sh("logcat -G 8M"); sh("input keyevent 82"); sh("wm dismiss-keyguard"); sh("settings put secure immersive_mode_confirmations confirmed"); sh("am force-stop com.android.launcher3")
    print("== a versão nova por cima da publicada"); ok("Success" in adb("install", VELHO), "instala a publicada"); velho = code(); sh(f"am start -W -n {P}/.Jogo"); time.sleep(25); sh("logcat -c")
    r = adb("install", "-r", NOVO); ok("Success" in r, "a nova instala por cima: é a mesma assinatura", r); novo = code(); print("código", velho, "->", novo)
    sh(f"am start -W -n {P}/.Jogo"); time.sleep(35); ok(front() and not fatal(), "abre depois de atualizar, sem falhas", fatal() or sh("dumpsys activity activities | grep -E 'ResumedActivity|topResumed'")); ok(not erros(), "nenhum erro no registro", erros()); adb("uninstall", P)
    print("== por dentro, na cópia de teste"); ok("Success" in adb("install", TESTE), "instala a cópia de teste"); sh("logcat -c"); sh(f"am start -W -n {P}/.Jogo"); time.sleep(10); g = Page("primeira vez"); ok(wait(lambda: g("!!window.__teste"), 120, 1), "o jogo carrega"); g("__teste.store.gfx='baixo';__teste.gl.setPixelRatio(.4)"); print("navegador:", g("navigator.userAgent"))
    S = json.dumps({"n": "Kuro", "s": "prova-çã-123"}, ensure_ascii=False); g(f"Nativo.guarda({json.dumps(S)})"); ok(g("Nativo.guardada()") == S, "guarda e lê a senha", g("Nativo.guardada()")); time.sleep(1.5)
    x = sh(f"run-as {P} cat shared_prefs/cofre.xml"); ok("name=" in x and "prova" not in x and "Kuro" not in x, "no arquivo só tem o texto cifrado", x)
    g.ws.close(); sh(f"am force-stop {P}"); time.sleep(2); sh(f"am start -W -n {P}/.Jogo"); time.sleep(10); g = Page("depois de fechar"); wait(lambda: g("!!window.__teste"), 120, 1); g("__teste.store.gfx='baixo';__teste.gl.setPixelRatio(.4)"); ok(g("Nativo.guardada()") == S, "continua lá depois de fechar o jogo", g("Nativo.guardada()"))
    g("__teste.store.tk='a'.repeat(64);__teste.store.nome='Kuro';__teste.mostra('cofre');document.querySelector('#bver').click()"); ok(g("document.querySelector('#qsenha').textContent") == "prova-çã-123", "a tela mostra a senha", g("document.querySelector('#qsenha').textContent")); g("delete __teste.store.tk;Nativo.guarda('')"); ok(g("Nativo.guardada()") == "", "apagar apaga")
    print("== partida, duelo de almas e a queda rara"); g("__teste.raro=1;__teste.comecar({mode:'arena',bots:3,level:'facil'})"); time.sleep(3)
    g("(()=>{const t=__teste,s=t.sim,[a,c]=s.people;window.TT=setInterval(()=>{if(s.over)return;a.lives=2;a.x=-1.8;a.z=0;c.x=1.8;c.z=0;const D=t.dep.duelo;if(!D.ativo)D.quero=[0,1];else D.ativo.ult=D.t;a.toques.push(s.time);c.toques.push(s.time)},90)})()"); viu = wait(lambda: g("!!__teste.dep.duelo.ativo"), 20); a = g("__teste.frames"); time.sleep(6); b = g("__teste.frames"); ok(viu and b > a + 6, "o duelo roda", [viu, a, b]); print(f"quadros por segundo no emulador, com o duelo: {(b - a) / 6:.1f}")
    g("clearInterval(TT);__teste.sim.people[0].lives=1;__teste.sim.hit(__teste.sim.people[0])"); ok(wait(lambda: g("__teste.gente()[0].assenta===true"), 25), "a queda rara assenta"); time.sleep(3); ok(front() and not fatal(), "sem falhas", fatal()); ok(not erros() and g("document.querySelector('#falha').hidden"), "nenhum erro no registro", erros()); print("memória", re.findall(r"TOTAL PSS:\s+\d+", sh(f"dumpsys meminfo {P}")))
try: main()
except Exception as e: ok(False, "o teste parou no meio", repr(e))
print(f"::notice title=Android::{'Tudo passou' if not bad else 'Falhas: ' + '; '.join(bad)}"); sys.exit(1 if bad else 0)
