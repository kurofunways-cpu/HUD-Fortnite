"""Joga num Android descartável com um controle virtual de verdade (uhid), com toque e com o botão de voltar.
uso: emulador.py PASTA_DO_TESTE APK_PUBLICADO"""
import base64, hashlib, io, json, re, subprocess as sp, sys, time, urllib.request
import xml.etree.ElementTree as ET
import websocket
from PIL import Image

P, D, PUB = "app.natampa", sys.argv[1], sys.argv[2]
bad = []


def adb(*a, t=120): return sp.run(["adb", *a], text=True, timeout=t, stdout=sp.PIPE, stderr=sp.STDOUT, errors="replace").stdout.strip()
def sh(c, t=90): return adb("shell", c, t=t)
def ok(c, m, extra=""):
    print("PASSOU" if c else "FALHOU", m, "" if c else extra, flush=True)
    if not c: bad.append(m)
    return c
def wait(f, t=20, gap=0.3):
    end = time.monotonic() + t
    while time.monotonic() < end:
        v = f()
        if v: return v
        time.sleep(gap)
    return None
def photo(n):
    b = sp.run(["adb", "exec-out", "screencap", "-p"], stdout=sp.PIPE, timeout=60).stdout
    try: im = Image.open(io.BytesIO(b)).convert("RGB")
    except Exception as e: print("sem foto", n, e); return None
    full = im.size; im.thumbnail((760, 760)); im.full = full; o = io.BytesIO(); im.save(o, "JPEG", quality=62); print("IMAGEM", n, base64.b64encode(o.getvalue()).decode(), flush=True); return im
def nodes():
    if "dumped" not in sh("uiautomator dump /sdcard/k.xml"): return []
    try: return list(ET.fromstring(sh("cat /sdcard/k.xml")).iter("node"))
    except ET.ParseError: return []
def tap(rx, t=25):
    def f():
        for n in nodes():
            if re.fullmatch(rx, (n.get("text") or n.get("content-desc") or "").strip(), re.I): return n
    n = wait(f, t, 0.8)
    if n is None: return False
    x, y, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds"))); sh(f"input tap {(x + x2) // 2} {(y + y2) // 2}"); return True
def tap_button():
    # botão Atualizar aceso (latão) no alto, à direita (a árvore da WebView demora a aparecer para o uiautomator)
    im = Image.open(io.BytesIO(sp.run(["adb", "exec-out", "screencap", "-p"], stdout=sp.PIPE, timeout=60).stdout)).convert("RGB"); w, h = im.size
    pts = [(x, y) for x in range(int(w * .5), w, 6) for y in range(0, int(h * .3), 6) if all(abs(a - b) < 5 for a, b in zip(im.getpixel((x, y)), (223, 162, 58)))]
    if len(pts) < 100: return False
    xs, ys = sorted(p[0] for p in pts), sorted(p[1] for p in pts); sh(f"input tap {xs[len(xs) // 2]} {ys[len(ys) // 2]}"); return True
def fatal(): return sh("logcat -d -b crash | grep -A12 'Process: app.natampa'")
def code(): return (re.search(r"versionCode=(\d+)", sh(f"dumpsys package {P}")) or [0, "?"])[1]
def front(): return P in sh("dumpsys activity activities | grep -E 'ResumedActivity|topResumed'")


class Page:
    """Conversa com a página do jogo (só a cópia de teste permite)."""
    def __init__(self):
        pid = wait(lambda: sh(f"pidof {P}"), 20); adb("forward", "tcp:9222", f"localabstract:webview_devtools_remote_{pid}")
        def get():
            try: return [x for x in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=5)) if x["type"] == "page"][0]["webSocketDebuggerUrl"]
            except Exception: return None
        self.ws = websocket.create_connection(wait(get, 60, 1), suppress_origin=True, timeout=60); self.n = 0
    def __call__(self, js):
        self.n += 1; self.ws.send(json.dumps({"id": self.n, "method": "Runtime.evaluate", "params": {"expression": js, "returnByValue": True}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get("id") == self.n:
                if "exceptionDetails" in r["result"]: raise RuntimeError(js + " " + json.dumps(r["result"]["exceptionDetails"])[:400])
                return r["result"]["result"].get("value")


class Pad:
    DESC = "05010905A1010509190129101500250175019510810205010939150025073500463B016514750495018142" "650045007504950181030930093109320935150026FF00750895048102C0"
    ORDER = ["a", "b", "c", "x", "y", "z", "lb", "rb", "l2", "r2", "select", "start", "mode", "l3", "r3", "extra"]
    def __init__(self):
        self.p = sp.Popen(["adb", "shell", "hid", "-"], stdin=sp.PIPE, stdout=sp.PIPE, stderr=sp.STDOUT, text=True); self.st = dict(b=0, hat=8, ax=[128] * 4)
        d = bytes.fromhex(self.DESC); self.send({"id": 1, "command": "register", "name": "Controle Virtual", "vid": 0x1209, "pid": 0x7A01, "bus": "bluetooth", "descriptor": list(d)}); time.sleep(2.5); self.report()
    def send(self, o): self.p.stdin.write(json.dumps(o) + "\n"); self.p.stdin.flush()
    def report(self, **k): self.st.update(k); s = self.st; self.send({"id": 1, "command": "report", "report": [s["b"] & 255, s["b"] >> 8, s["hat"], *s["ax"]]})
    def press(self, k, hold=0.12, after=0.35): self.report(b=1 << self.ORDER.index(k)); time.sleep(hold); self.report(b=0); time.sleep(after)
    def hat(self, v): self.report(hat=v); time.sleep(0.12); self.report(hat=8); time.sleep(0.35)
    def stick(self, x, y, i=0): a = list(self.st["ax"]); a[i], a[i + 1] = [max(0, min(255, round(128 + v * 127))) for v in (x, y)]; self.report(ax=a)
    def close(self):
        self.p.stdin.close()
        try: self.p.wait(8)
        except Exception: self.p.kill()


def livre():
    # a tela inicial do emulador às vezes trava e põe um aviso na frente de tudo
    if "Application Not Responding" in sh("dumpsys window windows | grep -i 'not responding'"): sh("am force-stop com.android.launcher3"); time.sleep(2); return False
    return True
def ready():
    time.sleep(20); sh("settings put global hide_error_dialogs 1"); sh("logcat -G 8M"); sh("input keyevent 82"); sh("wm dismiss-keyguard"); sh("settings put secure immersive_mode_confirmations confirmed")


def updating():
    print("== atualização pelo próprio jogo"); sh("am force-stop com.android.launcher3")
    print("== o botão Atualizar do menu novo"); ok("Success" in adb("install", f"{D}/anterior.apk"), "instala a versão 2.1"); sh(f"appops set {P} REQUEST_INSTALL_PACKAGES allow"); sh("logcat -c")
    sh(f"am start -W -n {P}/.Jogo"); time.sleep(14); livre(); im = photo("menu"); ok(im and im.width > im.height, "abre deitado"); ok(front() and not fatal(), "jogo aberto sem falhas", fatal())
    ok(wait(tap_button, 60, 4), "o jogo avisa que há versão nova"); pediu = lambda: "packageinstaller" in sh("dumpsys activity activities | grep -E 'ResumedActivity|topResumed'").lower()
    for vez in range(4):   # emulador lento às vezes perde o toque: se o botão continua aceso, toca de novo
        asked = wait(pediu, 25, 2)
        if asked: break
        photo(f"espera{vez}"); livre(); print("toca de novo:", tap_button())
    time.sleep(2); photo("atualizar"); print("registro:", sh("logcat -d -s NaTampa:* PackageInstaller:* | tail -8"))
    ok(asked, "Android pede para confirmar")
    def confirm():
        for x in (.744, .695): sh(f"input tap {int(im.full[0] * x)} {int(im.full[1] * .632)}"); time.sleep(2)
        return code() == "4"
    ok(wait(confirm, 60, 2), "foi para a versão 3.0", code())
    sh(f"am start -W -n {P}/.Jogo"); time.sleep(25); photo("depois"); ok(front() and not fatal(), "abre depois de atualizar", fatal())
    path = sh(f"pm path {P}").replace("package:", ""); adb("pull", path, "/tmp/i.apk"); ok(hashlib.sha256(open("/tmp/i.apk", "rb").read()).digest() == hashlib.sha256(open(PUB, "rb").read()).digest(), "o instalado é igual ao publicado")
    # também no APK publicado: controle e voltar não derrubam
    # (a primeira abertura da 3.0 mostra os estilos: o A fica com o atual; depois começa o treino)
    for _ in (1, 2): sh("input gamepad keyevent 20"); time.sleep(1); sh("input gamepad keyevent 96"); time.sleep(5)
    photo("publicado"); sh("input keyevent 4"); time.sleep(2); photo("pausa"); ok(front() and not fatal(), "partida no APK publicado sem falhas", fatal())
    adb("uninstall", P)


def playing():
    print("== controle virtual e toque")
    ok("Success" in adb("install", f"{D}/teste.apk"), "instala a cópia de teste"); sh(f"appops set {P} REQUEST_INSTALL_PACKAGES allow"); sh("logcat -c"); sh(f"am start -W -n {P}/.Jogo"); time.sleep(8); livre(); g = Page(); wait(lambda: g("!!window.__teste"), 90, 1); LEVE = "__teste.store.gfx='baixo';__teste.gl.setPixelRatio(.3)"; g(LEVE)
    ok(wait(lambda: g("__teste.panel") == "estilo", 20, 1), "na primeira vez o jogo mostra os três estilos", g("__teste.panel")); time.sleep(3); photo("estilos")
    W = max(map(int, re.findall(r"\d+", sh("wm size").split(":")[-1])))
    def touch(q): x, y, w = g(f"(()=>{{const r=document.querySelector('{q}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,innerWidth]}})()"); k = W / w; sh(f"input tap {round(x * k)} {round(y * k)}"); time.sleep(0.5)
    def estilo(e):
        def veja():
            try: return g("!!window.__teste&&__teste.panel=='menu'&&__teste.estilo") == e
            except Exception: return False
        touch(f"[data-estilo={e}]"); r = ok(wait(veja, 120, 1), f"toque muda para o estilo {e}"); g(LEVE); time.sleep(4); photo(e); print("memória em", e, re.findall(r"TOTAL PSS:\s+\d+", sh(f"dumpsys meminfo {P}"))); return r
    estilo("ruinas")
    T = "__teste."; S = lambda: g(f"({{panel:{T}panel,focus:{T}focus,t:{T}sim.time,mode:{T}sim.mode,f:{T}frames,x:{T}sim.people[0].x,z:{T}sim.people[0].z,y:{T}sim.people[0].y,blocks:{T}sim.people[0].blocks,lives:{T}sim.people[0].lives,q:{T}quality}})")
    print("navegador:", g("navigator.userAgent")); print("placa:", g("(()=>{const x=__teste.gl.getContext(),e=x.getExtension('WEBGL_debug_renderer_info');return x.getParameter(x.VERSION)+' '+(e?x.getParameter(e.UNMASKED_RENDERER_WEBGL):'')})()"))
    ok(g("document.fonts.check('400 20px Fell')&&document.fonts.check('500 20px Alegreya')"), "letras do jogo carregadas"); ok(g("document.querySelector('#falha').hidden"), "sem aviso de falha")
    a = S(); time.sleep(5); b = S(); print(f"quadros por segundo no emulador: {(b['f'] - a['f']) / 5:.1f}, nível de nitidez {b['q']}"); ok(b["f"] - a["f"] > 5, "a cena está andando")
    wait(livre, 20, 2); p = Pad(); print("aparelhos:", re.findall(r"Device \d+: (.+)", sh("dumpsys input"))[:12])
    ok(wait(lambda: "Controle Virtual" in g("document.querySelector('#padinfo').textContent"), 15), "reconhece o controle ao conectar", g("document.querySelector('#padinfo').textContent")); photo("conectado")
    p.hat(4); wait(lambda: S()["focus"], 5); ok(S()["focus"] and S()["focus"].startswith("Treinar"), "direcional marca Treinar", S()); p.hat(4); ok(wait(lambda: S()["focus"].startswith("Arena"), 5), "direcional desce", S()); p.hat(0); p.press("a")
    ok(wait(lambda: S()["mode"] == "treino" and S()["panel"] is None, 8), "A começa o treino", S()); ok(g("getComputedStyle(document.querySelector('#bbloqueio')).display") == "none", "botões de toque somem")
    a = S(); p.stick(0, -1); ok(wait(lambda: ((a["x"] - S()["x"]) ** 2 + (a["z"] - S()["z"]) ** 2) ** .5 > 2, 10), "analógico esquerdo anda", [a, S()]); p.stick(0, 0)
    g("window.maxY=0;setInterval(()=>{maxY=Math.max(maxY,__teste.sim.people[0].y)},10)"); p.press("a"); ok(wait(lambda: g("maxY") > 0.5, 5), "A pula")
    d = g(f"{T}sim.people[0].dashRest"); g("window.maxD=0;setInterval(()=>{maxD=Math.max(maxD,__teste.sim.people[0].dashRest)},10)"); p.press("b"); ok(wait(lambda: g("maxD") > 0, 5) and d <= 0, "B dá impulso")
    near = f"(()=>{{const s={T}sim,q=s.people[0];return s.ball.on&&s.ball.target===0&&s.eta(q)<.12}})()"
    ok(wait(lambda: g(near), 90, 0.05), "a bola vem até o jogador"); photo("agora"); n = S()["blocks"]; p.press("x"); ok(wait(lambda: S()["blocks"] > n, 5), "X rebate a bola", S())
    if ok(wait(lambda: g(near), 90, 0.05), "a bola volta"): n = S()["blocks"]; p.press("rb"); ok(wait(lambda: S()["blocks"] > n, 5), "RB rebate a bola", S())
    if wait(lambda: g(near), 90, 0.05): n = S()["blocks"]; p.press("r2"); ok(wait(lambda: S()["blocks"] > n, 5), "RT rebate a bola", S())
    time.sleep(0.5); photo("treino"); g(f"{T}piloto(true)"); time.sleep(6); photo("treino2"); g(f"{T}piloto(false)")
    if S()["panel"] == "final": p.press("a")
    p.press("start"); ok(wait(lambda: S()["panel"] == "pausa", 8), "Start pausa", S()); s = S(); time.sleep(1.5); ok(S()["t"] == s["t"], "pausado de verdade"); photo("pausado"); p.press("b"); ok(wait(lambda: S()["panel"] is None, 8), "B continua", S())
    p.close(); ok(wait(lambda: S()["panel"] == "pausa", 15), "pausa sozinho quando o controle desconecta", S()); ok(wait(lambda: g("document.querySelector('#padinfo').textContent") == "", 5), "sabe que o controle saiu")

    print("== toque")
    touch('#pausa [data-vai=menu]'); ok(wait(lambda: S()["panel"] == "menu", 8), "toque sai para o menu", S()); touch('[data-vai=visual]'); wait(lambda: S()['panel'] == 'visual', 8); touch('[data-tipo=fogo]'); ok(wait(lambda: g(T + "store.arma.tipo") == "fogo", 8), "toque escolhe a arma de fogo"); time.sleep(3); photo("armas"); touch('#visual [data-vai=menu]'); wait(lambda: S()['panel'] == 'menu', 8); touch('[data-vai=arena]'); wait(lambda: S()['panel'] == 'arena', 8); touch('#arena [data-passo=bots] button:last-child'); ok(wait(lambda: g(f"{T}store.bots") == 4, 8), "toque muda o número de adversários", g(f"{T}store.bots")); photo("arena")
    touch('[data-vai=jogarArena]'); ok(wait(lambda: S()["mode"] == "arena" and S()["panel"] is None, 8), "toque começa a arena", S()); ok(g("getComputedStyle(document.querySelector('#bbloqueio')).display") != "none", "botões de toque aparecem")
    a = S(); H = min(map(int, re.findall(r"\d+", sh("wm size").split(":")[-1]))); sh(f"input swipe {int(W * .15)} {int(H * .7)} {int(W * .15)} {int(H * .45)} 4000"); b = S(); ok(((a["x"] - b["x"]) ** 2 + (a["z"] - b["z"]) ** 2) ** .5 > 0.5, "dedo no lado esquerdo anda", [a, b])
    g(f"{T}store.learned=0"); hit = False
    for _ in range(4):
        if not wait(lambda: g(near), 120, 0.05) or S()["panel"]: break
        n = S()["blocks"]; touch('#bbloqueio')
        if wait(lambda: S()["blocks"] > n, 4): hit = True; break
    ok(hit, "botão grande rebate a bola com a arma de fogo", S()); photo("arena2")
    sh("input keyevent 4"); ok(wait(lambda: S()["panel"] == "pausa", 8), "voltar do Android pausa", S()); touch('[data-vai=continuar]'); sh("input keyevent 3"); time.sleep(3); sh(f"am start -W -n {P}/.Jogo"); time.sleep(2); ok(S()["panel"] == "pausa", "sair para a tela inicial pausa a partida", S())
    g(f"{T}piloto(true)"); wait(livre, 10, 2); time.sleep(2); wait(lambda: (touch('#pausa [data-vai=continuar]') or S()['panel'] is None), 20, 1); end = time.monotonic() + 170
    while time.monotonic() < end and S()["panel"] is None: time.sleep(2)
    print("fim da partida:", S()); photo("final")
    if S()["panel"] is None: sh("input keyevent 4"); time.sleep(1)
    wait(lambda: S()["panel"] == "menu" or touch('#final [data-vai=menu]' if S()["panel"] == "final" else '#pausa [data-vai=menu]'), 20, 1)
    touch('#batualizar'); ok(wait(lambda: "mais nova" in g("document.querySelector('#nversao').textContent"), 25), "Atualizar responde que já é a mais nova", g("document.querySelector('#nversao').textContent")); photo("ajustes")
    for e, a in (("laje", "espada"), ("selva", "fogo")):
        touch('[data-vai=estilo]'); wait(lambda: S()["panel"] == "estilo", 10); estilo(e); g(f"{T}store.arma.tipo='{a}';{T}store.learned=3;{T}comecar({{mode:'treino'}});{T}piloto(true)"); n = wait(lambda: S()["blocks"] >= 3 or S()["panel"] == "final", 150, 0.2); ok(n and S()["blocks"] > 0, f"joga em {e} com {a}", S()); photo("jogo-" + e); sh("input keyevent 4"); wait(lambda: S()["panel"], 8); touch('#pausa [data-vai=menu]' if S()["panel"] == "pausa" else '#final [data-vai=menu]'); wait(lambda: S()["panel"] == "menu", 10)
    ok(front() and not fatal(), "nenhuma falha durante o jogo", fatal()); print(sh("logcat -d -s NaTampa:* | tail -20")); print("memória:", re.findall(r"TOTAL PSS:\s+\d+", sh(f"dumpsys meminfo {P}")))


ready()
novo = json.load(open('versao.json'))['codigo'] >= 4; print('versão publicada:', open('versao.json').read()[:60].split())
for part in ((updating, playing) if novo else (playing,)):   # sem o aviso no ar, testa só o jogo
    try: part()
    except Exception as e: ok(False, f"{part.__name__}: {type(e).__name__} {e}"); photo("erro"); print(fatal(), sh("logcat -d -s NaTampa:* chromium:* AndroidRuntime:E hid:* | tail -40"))
print("RESULTADO:", "tudo passou" if not bad else bad); sys.exit(bool(bad))
