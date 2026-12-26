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
    for x0, x1, y0, y1 in ((.5, 1, 0, .3), (0, .3, .75, 1)):   # no alto do menu, ou o "Atualizar" da tela de aviso, embaixo à esquerda
        pts = [(x, y) for x in range(int(w * x0), int(w * x1), 6) for y in range(int(h * y0), int(h * y1), 6) if all(abs(a - b) < 5 for a, b in zip(im.getpixel((x, y)), (223, 162, 58)))]
        if len(pts) >= 100: break
    else: return False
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
    print("== o botão Atualizar do menu novo"); ok("Success" in adb("install", f"{D}/anterior.apk"), "instala a versão 7.0"); sh(f"appops set {P} REQUEST_INSTALL_PACKAGES allow"); sh("logcat -c")
    sh(f"am start -W -n {P}/.Jogo"); time.sleep(45); livre(); im = photo("menu"); ok(im and im.width > im.height, "abre deitado"); ok(front() and not fatal(), "jogo aberto sem falhas", fatal())
    sh("input gamepad keyevent 20"); time.sleep(1); sh("input gamepad keyevent 96"); time.sleep(6); photo("menu50")   # a versão anterior pode abrir na escolha de estilo: fica com o atual
    ok(wait(tap_button, 150, 4), "o jogo avisa que há versão nova"); pediu = lambda: "packageinstaller" in sh("dumpsys activity activities | grep -E 'ResumedActivity|topResumed'").lower()
    for vez in range(4):   # emulador lento às vezes perde o toque: se o botão continua aceso, toca de novo
        asked = wait(pediu, 25, 2)
        if asked: break
        photo(f"espera{vez}"); livre(); print("toca de novo:", tap_button())
    time.sleep(2); photo("atualizar"); print("registro:", sh("logcat -d -s NaTampa:* PackageInstaller:* | tail -8"))
    ok(asked, "Android pede para confirmar")
    def confirm():
        for x in (.744, .695): sh(f"input tap {int(im.full[0] * x)} {int(im.full[1] * .632)}"); time.sleep(2)
        return code() == "10"
    ok(wait(confirm, 60, 2), "foi para a versão 8.1", code())
    sh(f"am start -W -n {P}/.Jogo"); time.sleep(25); photo("depois"); ok(front() and not fatal(), "abre depois de atualizar", fatal())
    path = sh(f"pm path {P}").replace("package:", ""); adb("pull", path, "/tmp/i.apk"); ok(hashlib.sha256(open("/tmp/i.apk", "rb").read()).digest() == hashlib.sha256(open(PUB, "rb").read()).digest(), "o instalado é igual ao publicado")
    # também no APK publicado: controle e voltar não derrubam
    for _ in (1, 2): sh("input gamepad keyevent 20"); time.sleep(1); sh("input gamepad keyevent 96"); time.sleep(5)
    photo("publicado"); sh("input keyevent 4"); time.sleep(2); photo("pausa"); ok(front() and not fatal(), "partida no APK publicado sem falhas", fatal())
    adb("uninstall", P)


def playing():
    print("== controle virtual e toque")
    ok("Success" in adb("install", f"{D}/teste.apk"), "instala a cópia de teste"); sh(f"appops set {P} REQUEST_INSTALL_PACKAGES allow"); sh("logcat -c"); sh(f"am start -W -n {P}/.Jogo"); time.sleep(8); livre(); g = Page(); wait(lambda: g("!!window.__teste"), 90, 1); LEVE = "__teste.store.gfx='baixo';__teste.gl.setPixelRatio(.3)"; g(LEVE)
    ok(wait(lambda: g("__teste.panel") == "estilo", 20, 1), "na primeira vez o jogo mostra os dois estilos", g("__teste.panel")); time.sleep(3); photo("estilos")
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
    p.hat(4); wait(lambda: S()["focus"], 5); ok(S()["focus"] and S()["focus"].startswith("Practice"), "direcional marca Practice", S()); p.hat(4); ok(wait(lambda: S()["focus"].startswith("Arena"), 5), "direcional desce", S()); p.hat(0); p.press("a")
    ok(wait(lambda: S()["mode"] == "treino" and S()["panel"] is None, 8), "A começa o treino", S()); ok(g("getComputedStyle(document.querySelector('#bbloqueio')).display") == "none", "botões de toque somem")
    a = S(); p.stick(0, -1); ok(wait(lambda: ((a["x"] - S()["x"]) ** 2 + (a["z"] - S()["z"]) ** 2) ** .5 > 2, 10), "analógico esquerdo anda", [a, S()]); p.stick(0, 0)
    g("window.maxY=0;setInterval(()=>{maxY=Math.max(maxY,__teste.sim.people[0].y)},10)"); p.press("a"); ok(wait(lambda: g("maxY") > 0.5, 5), "A pula")
    d = g(f"{T}sim.people[0].dashRest"); g("window.maxD=0;setInterval(()=>{maxD=Math.max(maxD,__teste.sim.people[0].dashRest)},10)"); p.press("b"); ok(wait(lambda: g("maxD") > 0, 5) and d <= 0, "B dá impulso")
    near = f"(()=>{{const s={T}sim,q=s.people[0];return s.ball.on&&s.ball.target===0&&s.eta(q)<.12}})()"
    ok(wait(lambda: g(near), 90, 0.05), "a bola vem até o jogador"); photo("agora"); n = S()["blocks"]; p.press("x")
    if not wait(lambda: S()["blocks"] > n, 5) and wait(lambda: g(near), 90, 0.05): p.press("x")   # emulador lento: o quadro às vezes chega tarde
    ok(wait(lambda: S()["blocks"] > n, 5), "X rebate a bola", S())
    if ok(wait(lambda: g(near), 90, 0.05), "a bola volta"): n = S()["blocks"]; p.press("rb"); ok(wait(lambda: S()["blocks"] > n, 5), "RB rebate a bola", S())
    if wait(lambda: g(near), 90, 0.05): n = S()["blocks"]; p.press("r2"); ok(wait(lambda: S()["blocks"] > n, 5), "RT rebate a bola", S())
    ouve(g, 'no treino'); time.sleep(0.5); photo("treino"); g(f"{T}piloto(true)"); time.sleep(6); photo("treino2"); g(f"{T}piloto(false)")
    if S()["panel"] == "final": p.press("a")
    p.press("start"); ok(wait(lambda: S()["panel"] == "pausa", 8), "Start pausa", S()); s = S(); time.sleep(1.5); ok(S()["t"] == s["t"], "pausado de verdade"); photo("pausado"); p.press("b"); ok(wait(lambda: S()["panel"] is None, 8), "B continua", S())
    p.close(); ok(wait(lambda: S()["panel"] == "pausa", 15), "pausa sozinho quando o controle desconecta", S()); ok(wait(lambda: g("document.querySelector('#padinfo').textContent") == "", 5), "sabe que o controle saiu")

    print("== toque")
    touch('#pausa [data-vai=sairJogo]'); ok(wait(lambda: S()["panel"] == "menu", 8), "toque sai para o menu", S()); touch('[data-vai=visual]'); wait(lambda: S()['panel'] == 'visual', 8); touch('[data-tipo=fogo]'); ok(wait(lambda: g(T + "store.arma.tipo") == "fogo", 8), "toque escolhe a arma de fogo"); time.sleep(3); photo("armas"); touch('#visual [data-vai=fechaVisual]'); wait(lambda: S()['panel'] == 'menu', 8); touch('[data-vai=arena]'); wait(lambda: S()['panel'] == 'arena', 8); touch('#arena [data-passo=bots] button:last-child'); ok(wait(lambda: g(f"{T}store.bots") == 4, 8), "toque muda o número de adversários", g(f"{T}store.bots")); photo("arena")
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
    wait(lambda: S()["panel"] == "menu" or touch('#final [data-vai=menu]' if S()["panel"] == "final" else '#pausa [data-vai=sairJogo]'), 20, 1)
    touch('#batualizar'); ok(wait(lambda: "latest version" in g("document.querySelector('#nversao').textContent"), 25), "Atualizar responde que já é a mais nova", g("document.querySelector('#nversao').textContent")); photo("ajustes")
    for e, a in (("selva", "espada"),):
        touch('[data-vai=estilo]'); wait(lambda: S()["panel"] == "estilo", 10); estilo(e); g(f"{T}store.arma.tipo='{a}';{T}store.learned=3;{T}comecar({{mode:'treino'}});{T}piloto(true)"); n = wait(lambda: S()["blocks"] >= 3 or S()["panel"] == "final", 150, 0.2); ok(n and S()["blocks"] > 0, f"joga em {e} com {a}", S()); photo("jogo-" + e); sh("input keyevent 4"); wait(lambda: S()["panel"], 8); touch('#pausa [data-vai=sairJogo]' if S()["panel"] == "pausa" else '#final [data-vai=menu]'); wait(lambda: S()["panel"] == "menu", 10)
    ouve(g, 'depois das partidas'); saque(g, S); vibra(g); grava(g, touch, S); ouve(g, 'depois do som gravado'); layout(g, touch, S); online(g, touch, S); ouve(g, 'depois do online'); torneio(g, touch, S); explora(g, touch, S)
    ok(front() and not fatal(), "nenhuma falha durante o jogo", fatal()); print(sh("logcat -d -s NaTampa:* | tail -20")); print("memória:", re.findall(r"TOTAL PSS:\s+\d+", sh(f"dumpsys meminfo {P}")))


def ouve(g, onde):
    g("__teste.sonda()"); time.sleep(.4); o = g("__teste.sonda()"); print("som", onde, o); ok(o is None or o["estado"] != "running" or "NaN" not in o.values(), f"som inteiro {onde}", o)


def saque(g, S):
    print("== saque: a bola espera na frente de quem foi escolhido"); T = "__teste."; g(T + "piloto(false)")
    g(f"(()=>{{const c=()=>{{{T}comecar({{mode:'treino'}});window.sq={{t0:0,t1:0,d:0}}}};c();const s=()=>{T}sim;window.vg=setInterval(()=>{{const b=s().ball,p=s().people[0];if(b.posse===0&&!sq.t0){{sq.t0=s().time;sq.d=Math.hypot(b.x-p.x,b.z-p.z)}}if(b.posse===0&&sq.t0)sq.d=Math.hypot(b.x-p.x,b.z-p.z);if(sq.t0&&!sq.t1&&b.on)sq.t1=s().time;if(!sq.t0&&(b.on||b.posse>0))c()}},16)}})()")
    q = wait(lambda: g("sq.t1?sq:null"), 60, 0.5); g("clearInterval(vg)"); ok(q and 2.6 < q["t1"] - q["t0"] < 3.5 and 1.2 < q["d"] < 3, "a bola espera na minha frente e sai sozinha depois de 3 s", q); photo("saque"); sh("input keyevent 4"); time.sleep(1)


def vibra(g):
    print("== vibração"); g("Nativo.vibrar(200,255,3)"); time.sleep(1); d = sh("dumpsys vibrator_manager") if "ibrator" in sh("dumpsys -l | grep vibrator_manager") else sh("dumpsys vibrator"); L = [l.strip()[:260] for l in d.splitlines() if "natampa" in l]; print("motor no emulador:", re.findall(r"(?:hasVibrator|mCapabilities|mVibratorIds?|mHasVibrator)[^\n]{0,60}", d)[:4]); print("registro:", L[-2:]); ok(any(re.search("ALARM|finished|FINISHED", l) for l in L), "o Android recebeu a vibração do jogo com prioridade", d[:600])


def grava(g, touch, S):
    print("== gravar o próprio som"); g("__teste.comecar({mode:'treino'})"); time.sleep(.5); sh("input keyevent 4"); wait(lambda: S()["panel"] == "pausa", 8); touch('#pausa [data-vai=sairJogo]'); wait(lambda: S()["panel"] == "menu", 8); [touch('#pausa [data-vai=sairJogo]') or time.sleep(3) for _ in range(3) if S()["panel"] == "pausa"]; [touch('[data-vai=ajustes]') or wait(lambda: S()["panel"] == "ajustes", 8) for _ in range(3) if S()["panel"] == "menu"]; photo("ajustes4"); [touch('[data-vai=som]') or wait(lambda: S()["panel"] == "som", 8) for _ in range(3) if S()["panel"] == "ajustes"]
    g("window.gr=[];const g0=window.gravacao;window.gravacao=(k,d)=>{gr.push(k+(d?':'+d.length:''));g0(k,d)}"); touch('#bgravar'); pede = lambda: "permission" in sh("dumpsys activity activities | grep -E 'ResumedActivity|topResumed'").lower(); ok(wait(pede, 20, 1), "Android pede a permissão do microfone"); time.sleep(1); photo("microfone")
    im = photo("pede"); api = sh("getprop ro.build.version.sdk"); fx, fy = {"30": (.471, .49), "33": (.471, .461)}.get(api, (.499, .469))   # a cena animada não deixa o uiautomator ler a tela
    for _ in range(4):
        if pede(): sh(f"input tap {int(im.full[0] * fx)} {int(im.full[1] * fy)}"); time.sleep(2.5)
    ok(not pede(), "aceita a permissão"); r = wait(lambda: [k for k in g("gr") if re.match("fim|silencio|erro|negado", k)], 40, 1); print("gravador:", g("gr")); ok(r and re.match("fim|silencio", r[0]) and "ouvindo" in g("gr")[0], "o microfone abre e o jogo recebe a resposta", g("gr")); time.sleep(1); photo("som")
    # o som em si é de mentira: o emulador não tem microfone
    g("(()=>{const n=19845;let s='';for(let i=0;i<n;i++){const v=Math.round(11000*Math.sin(i*.2)*Math.exp(-i/4000))&65535;s+=String.fromCharCode(v&255,v>>8)}gravacao('gravando','');gravacao('fim',btoa(s))})()"); ok(wait(lambda: g("__teste.store.meuSom"), 8), "o som gravado vira o parry"); time.sleep(1); photo("som2"); touch('#som [data-vai=ajustes]'); wait(lambda: S()["panel"] == "ajustes", 8); touch('[data-vai=voltarAjustes]'); wait(lambda: S()["panel"] == "menu", 8)


FALAR = "window.falar=(n)=>{for(let k=0;k<n;k++){let s='';for(let i=0;i<960;i++){const t=(window.ft=(window.ft||0)+1)/16000,v=Math.round(6000*(Math.sin(t*1131)+.5*Math.sin(t*3500))*(.6+.4*Math.sin(t*25)))&65535;s+=String.fromCharCode(v&255,v>>8)}vozAqui('som',btoa(s))}};window.nq=0;const v0=window.vozAqui;window.vozAqui=(k,d)=>{if(k==='som')nq++;v0(k,d)}"


def fala(g, touch, S, visita):
    print("== voz na sala"); T = "__teste."; F = lambda: g("document.querySelector('#falantes').textContent"); g(FALAR)
    if S()["panel"] == "sala": wait(lambda: S()["panel"] is None, 30, 1)
    ok(wait(lambda: "Visita" in F(), 25, 0.3), "aparece no alto quem está falando", F()); photo("falando"); ok(wait(lambda: g(f"{T}voz.tocou") or 0, 10), "a voz do outro jogador toca", g(f"[{T}voz.tocou,{T}voz.gente.size]")); ok(g(f"{T}voz.estado") == "desligado", "o microfone começa desligado")
    ouve(g, 'antes do microfone')
    if S()["panel"] == "sala": touch("#bmicsala")
    else: touch("#bmic")
    ok(wait(lambda: g(f"{T}voz.estado") == "ligado", 25, 0.5), "o botão liga o microfone de verdade", g(f"{T}voz.estado")); g("window.nq=0"); time.sleep(4); n = g("nq"); ok(35 < n < 100, f"o Android entrega o som em pedaços ({n} em 4 s)", n); print("microfone:", g(f"[{T}voz.db,{T}voz.lim,{T}voz.eco,{T}voz.fone]"))
    n0 = visita()[-1].get("voz", 0)
    vi = []
    for _ in range(20): g("falar(2)"); time.sleep(.08); vi.append(F())
    ouve(g, 'com voz'); photo("falando2"); print("no alto:", set(vi)); ok(any("Kuro" in v for v in vi), "quando você fala, seu nome aparece", vi); ok(wait(lambda: visita()[-1].get("voz", 0) > n0 + 3, 12, 1), "a voz chega no outro jogador", [n0, visita()[-1:]])
    g(f"{T}input.tap.mic=true"); ok(wait(lambda: g(f"{T}voz.estado") == "desligado", 8), "desligar funciona"); time.sleep(1); ok("app.natampa" not in sh("dumpsys media.audio_flinger | grep -A3 -i 'input thread' | grep -i natampa"), "o microfone fica solto")


def layout(g, toca, S):
    print("== layout do toque"); T = "__teste."; esperado = {}
    def touch(q, ate=None):
        for _ in range(3):
            p0 = S()["panel"]; toca(q)
            if not ate or wait(lambda: ate(), 6): return
            if S()["panel"] != p0: return
            print("toque perdido, de novo:", q)
    P = lambda n: (lambda: S()["panel"] == n)
    g(f"{T}comecar({{mode:'treino'}})"); time.sleep(.6); sh("input keyevent 4"); wait(lambda: S()["panel"] == "pausa", 8); touch('#pausa [data-vai=ajustes]', P("ajustes")); wait(P("ajustes"), 2); touch('#ajustes [data-vai=toque]', P("toque")); wait(P("toque"), 2); photo("toque5"); ok(g(f"{T}store.toca") is False, "tocar na tela para rebater vem desligado")
    touch('#toque [data-passo=toca] button:last-child', lambda: g(f"{T}store.toca")); ok(wait(lambda: g(f"{T}store.toca"), 5), "liga com um toque"); touch('[data-vai=layout]', P("layout")); ok(wait(P("layout"), 2), "abre o editor"); W = max(map(int, re.findall(r"\d+", sh("wm size").split(":")[-1]))); k = W / g("innerWidth"); c = lambda q: g(f"(()=>{{const r=document.querySelector('{q}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}})()")
    a = c("#bpulo"); alvo = [g("innerWidth") * .62, g("innerHeight") * .8]; sh(f"input swipe {round(a[0]*k)} {round(a[1]*k)} {round(alvo[0]*k)} {round(alvo[1]*k)} 1200"); time.sleep(.8); b = c("#bpulo"); ok(abs(b[0] - alvo[0]) < 14 and abs(b[1] - alvo[1]) < 14, "arrastar com o dedo leva o botão", [a, alvo, b]); touch('#ferramentas [data-passo=ltra] button:last-child'); touch('#ferramentas [data-passo=ltam] button:last-child'); time.sleep(.5); photo("layout"); q = g(f"{T}store.tela.p.bpulo"); ok(q and q.get("o") == .9 and q.get("s") == 1.1, "tamanho e transparência mudam", q)
    touch('[data-vai=fechaLayout]', P("toque")); wait(P("toque"), 2); touch('#toque [data-vai=voltarAjustes]', P("pausa")); wait(P("pausa"), 2); touch('#pausa [data-vai=continuar]', P(None)); wait(P(None), 2); n = g(f"window.cpsM=0,setInterval(()=>{{cpsM=Math.max(cpsM,{T}sim.cps({T}sim.people[0]))}},30),0"); touch('#area'); ok(wait(lambda: g("cpsM") > 0, 6), "tocar no meio da tela rebate"); photo("layout2"); sh("input keyevent 4"); wait(lambda: S()["panel"] == "pausa", 8); touch('#pausa [data-vai=ajustes]', P("ajustes")); wait(P("ajustes"), 2); touch('#ajustes [data-vai=toque]', P("toque")); wait(P("toque"), 2); touch('[data-vai=zeraLayout]'); touch('#toque [data-passo=toca] button'); touch('#toque [data-vai=voltarAjustes]', P("pausa")); wait(P("pausa"), 2); touch('#pausa [data-vai=sairJogo]', P("menu")); wait(P("menu"), 2); ok(g(f"{T}store.toca") is False and not g(f"Object.keys({T}store.tela.p).length"), "volta ao padrão"); touch('#bnovas', P("novas")); ok(wait(P("novas"), 2), "abre as novidades"); time.sleep(1); photo("novas"); touch('#novas [data-foco]', P("menu")); wait(P("menu"), 2)


def online(g, touch, S):
    print("== online pelos servidores públicos, com um segundo jogador fora do emulador"); sala = f"natampa/teste/{int(time.time())}{sh('getprop ro.build.version.sdk')}"; T = "__teste."
    info = {"codigo": 10, "versao": "8.1", "novidades": "", "online": {"nome": "Server 1", "sala": sala, "servidores": [{"url": "wss://broker.hivemq.com:8884/mqtt", "ritmo": 10}, {"url": "wss://broker.emqx.io:8084/mqtt", "ritmo": 4}]}}
    g("window.nov=[];const n0=window.novidade;window.novidade=(k,t)=>{if(k==='conferida'){nov.push(t);t=window.INFO||t}n0(k,t)}"); g("window.INFO=" + json.dumps(json.dumps(info))); g(f"{T}piloto(false);{T}store.nome='Kuro';{T}store.cps=true;{T}store.mostraPlacar=true")
    V = sp.Popen(["node", "test/rede/visita.mjs", sala, "400", "Visita"], cwd="codigo", stdout=open("/tmp/visita.txt", "w"), stderr=sp.STDOUT); visita = lambda: [json.loads(l) for l in open("/tmp/visita.txt") if l.startswith("{") and l.endswith("}\n")]
    touch('[data-vai=online]'); ok(wait(lambda: g("nov.length"), 40, 1), "o jogo confere a versão publicada antes de abrir o online"); print("publicado:", (g("nov[0]") or "vazio")[:120]); E = lambda: g(f"{T}online.estado")
    r = ok(wait(lambda: E() == "porta", 60, 1), "acha o servidor", E()); ok(wait(lambda: g(f"{T}online.sala&&{T}online.sala.dentro") == 1, 30, 1), "da porta já vê uma pessoa dentro", visita()[-2:]); photo("online")
    if not r: V.kill(); print(open("/tmp/visita.txt").read()[-1500:]); return
    touch('#bentrar'); ok(wait(lambda: S()["mode"] == "online" and S()["panel"] is None, 60, 1), "entra na partida", [E(), S()]); g(f"{T}piloto(true)"); nomes = lambda: g(f"{T}online.sala?{T}online.sala.gente.map(m=>m.nome):[]"); ok(wait(lambda: sorted(nomes()) == ["Kuro", "Visita"], 30, 1), "os dois se veem na sala", nomes()); time.sleep(12); photo("online2")
    ok(wait(lambda: S()["blocks"] >= 1, 150, 0.5) or g(f"{T}online.sala.rod.r"), "joga no online", S()); vi = [v for v in visita() if "Kuro" in v.get("gente", [])]; ok(vi, "o outro jogador vê o Kuro", visita()[-1:]); d = []
    for _ in range(25):
        a = g(f"(()=>{{const o={T}online.sala;return o&&o.rod?[o.fase,o.rod.r,{T}sim.flight]:null}})()"); d.append(a); time.sleep(1)
    print("rodadas e jogadas vistas no emulador:", d[::6]); ok(any(x and y and x[1:] != y[1:] for x, y in zip(d, d[1:])), "a partida anda"); photo("online3"); print("atraso medido:", g(f"{T}online.sala&&{T}online.sala.eu.rtt"))
    fala(g, touch, S, visita)
    sh("input keyevent 3"); time.sleep(9); sh(f"am start -W -n {P}/.Jogo"); ok(wait(lambda: E() in ("dentro", "entrando"), 60, 1), "volta para a sala depois de ficar em segundo plano", E()); time.sleep(4); photo("online4")
    if S()["panel"] is None: sh("input keyevent 4")
    wait(lambda: S()["panel"] in ("pausa", "sala"), 10); p = S()["panel"]; touch('#pausa [data-vai=sairJogo]' if p == "pausa" else '#sala [data-vai=sairSala]'); ok(wait(lambda: E() == "fora" and S()["panel"] == "menu", 12), "sai da sala", [E(), S()])
    print("sem internet"); sh("cmd connectivity airplane-mode enable"); sh("svc wifi disable"); sh("svc data disable"); time.sleep(4); g("window.INFO=''"); touch('[data-vai=online]'); ok(wait(lambda: E() == "semrede", 60, 1), "sem internet o online avisa", E()); photo("semrede"); touch('[data-vai=fechaOnline]'); g(f"{T}comecar({{mode:'arena',bots:3,level:'facil'}})"); n = S()["t"]; time.sleep(3); ok(S()["t"] > n and S()["mode"] == "arena", "sem internet a arena continua funcionando", S()); sh("cmd connectivity airplane-mode disable"); sh("svc wifi enable"); sh("svc data enable"); sh("input keyevent 4"); time.sleep(6); touch('#pausa [data-vai=sairJogo]')
    print("versão antiga"); g("window.INFO=" + json.dumps(json.dumps({**info, "codigo": 99, "versao": "9.0", "novidades": "", "notas": {"add": ["A test"], "fix": []}}))); touch('[data-vai=online]'); ok(wait(lambda: E() == "velha", 60, 1), "com versão nova publicada, a antiga não entra", E()); time.sleep(2); photo("velha"); V.kill(); print("visita:", *open("/tmp/visita.txt").read().splitlines()[-3:], sep="\n")


def torneio(g, touch, S):
    print("== conta, painel do dono e torneio, com o servidor rodando nesta máquina e dois jogadores fora do emulador"); T = "__teste."; U = "http://127.0.0.1:8787"; adb("reverse", "tcp:8787", "tcp:8787")
    if S()["panel"] != "menu":
        for _ in range(3):
            if S()["panel"] == "menu": break
            sh("input keyevent 4"); time.sleep(1.5); touch('#pausa [data-vai=sairJogo]') if S()["panel"] == "pausa" else None
    info = {"codigo": 10, "versao": "8.1", "online": {"nome": "Server 1", "servidor": U}}; g("window.INFO=" + json.dumps(json.dumps(info))); E = lambda: g(f"{T}online.estado"); tx = lambda q: g(f"document.querySelector('{q}').textContent")
    def ate(f, m, x=lambda: "", t=30): return ok(wait(f, t, .5), m, x())
    def toca(q, f, n=3):
        for _ in range(n):
            touch(q)
            if wait(f, 6): return True
        return False
    toca('[data-vai=online]', lambda: E() != "fora"); ate(lambda: S()["panel"] == "conta", "sem conta, o jogo pede para criar", lambda: [E(), S()["panel"]]); photo("conta")
    print("impressão do aparelho:", len(g("Nativo.aparelho()") or "")); ok(re.fullmatch("[0-9a-f]{64}", g("Nativo.aparelho()") or ""), "o aparelho tem uma impressão para o banimento")
    g("document.querySelector('#cnome').value=''"); touch("#cnome"); time.sleep(1.5); sh("input text Kuro"); time.sleep(1); photo("teclado"); ok(g("document.querySelector('#cnome').value") in ("Kuro", "kuro"), "dá para digitar o nome", g("document.querySelector('#cnome').value")); sh("input keyevent 66"); time.sleep(1); sh("input text prova123"); time.sleep(1); ok(len(g("document.querySelector('#csenha').value")) == 8, "e a senha", g("document.activeElement.id")); sh("input keyevent 66"); time.sleep(1.5); g("document.activeElement.blur()"); time.sleep(1)
    toca("#bcriar", lambda: E() == "porta"); ate(lambda: E() == "porta" and S()["panel"] == "online", "conta criada", lambda: [E(), tx("#caviso")]); ok(g(f"{T}online.dono"), "a primeira conta é a do dono"); time.sleep(1); photo("contaok")
    toca("#btorneio", lambda: S()["panel"] == "torneio"); toca("#btcria", lambda: g(f"!!{T}online.tor")); cod = g(f"{T}online.tor&&{T}online.tor.cod"); ok(cod, "torneio criado", cod); time.sleep(1); photo("torneio1")
    L = [sp.Popen(["node", "test/rede/amigo.mjs", U, n, cod or "x", "400", r], cwd="codigo", stdout=open(f"/tmp/{n}.txt", "w"), stderr=sp.STDOUT) for n, r in (("Ana", ""), ("Bia", "1"))]
    ate(lambda: g(f"{T}online.tor.gente.length") == 2, "os dois entraram pelo código", lambda: open("/tmp/Ana.txt").read()[-400:]); time.sleep(3); photo("torneio2"); toca("#btcomeca", lambda: g(f"{T}online.tor.estado") != "aberto"); ate(lambda: S()["mode"] == "online" and S()["panel"] is None, "o duelo começa e o dono assiste", lambda: [E(), S()], 40)
    g(f"{T}destino=0"); ate(lambda: g(f"!!{T}passeio.eu"), "quem não luta aparece fora da arena"); time.sleep(2); photo("covaduelo"); touch("#bpular"); ate(lambda: g(f"{T}passeio.eu&&{T}passeio.eu.modo") == 0, "pular devolve o controle", lambda: g(f"{T}passeio.eu&&{T}passeio.eu.nasce")); time.sleep(1.5); g(f"{T}store.fps=true"); w = lambda: g(f"(()=>{{const w={T}passeio.eu;return w&&[w.x,w.z,w.y]}})()"); a = w(); W = max(map(int, re.findall(r"\d+", sh("wm size").split(":")[-1]))); H = min(map(int, re.findall(r"\d+", sh("wm size").split(":")[-1]))); sh(f"input swipe {int(W * .15)} {int(H * .7)} {int(W * .22)} {int(H * .5)} 4000"); b = w(); ok(a and b and ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5 > .5, "o dedo faz andar em volta da arena", [a, b]); photo("passeio"); time.sleep(1.5); photo("passeio2"); f = tx("#fps"); print("FPS na tela:", f); ok(re.fullmatch(r"\d+ FPS", f or ""), "o contador de FPS aparece", f); g(f"{T}store.fps=false")
    ate(lambda: g(f"{T}online.tor.estado") == "fim", "o torneio chega ao fim", lambda: g(f"JSON.stringify({T}online.tor)"), 240); ate(lambda: S()["panel"] == "torneio", "a tela mostra quem ganhou"); time.sleep(1); photo("campeao"); toca("#btsai", lambda: S()["panel"] == "online"); ate(lambda: E() == "porta", "volta para o Online", E); toca("#bdono", lambda: S()["panel"] == "dono"); ate(lambda: "Discord: " in tx("#dlista"), "o dono lê o contato do vencedor", lambda: tx("#dlista")); time.sleep(.5); photo("dono")
    for n in ("Ana", "Bia"): print(n, open(f"/tmp/{n}.txt").read()[-500:])
    for q in L: q.kill()
    # banimento completo desta conta: quem bane é o próprio servidor, aqui pelo recado que o dono manda
    g(f"{T}online.on.banido('total')"); g(f"{T}store.ban='total'"); ok(S()["panel"] == "banido", "tela de banido", S()["panel"]); time.sleep(.5); photo("banido"); touch("#banido button"); ate(lambda: S()["panel"] == "menu", "o servidor diz que não está banido e o jogo volta", lambda: [S()["panel"], tx("#btexto")])



def explora(g, touch, S):
    print("== sair da cova e explorar, sem internet"); T = "__teste."; g("__teste.destino=undefined")
    for _ in range(4):
        if S()["panel"] == "menu": break
        sh("input keyevent 4"); time.sleep(1.5); touch('#pausa [data-vai=sairJogo]') if S()["panel"] == "pausa" else None; time.sleep(1)
    W, H = [f(map(int, re.findall(r"\d+", sh("wm size").split(":")[-1]))) for f in (max, min)]; M = lambda: g(f"{T}passeio.eu?{T}passeio.eu.modo:-1"); N = lambda: g(f"{T}passeio.eu?{T}passeio.eu.nasce:-1")
    g(f"{T}piloto(false);{T}comecar({{mode:'treino'}})"); time.sleep(1); g(f"{T}sim.people[0].lives=1"); ok(wait(lambda: S()["panel"] == "final", 120, 1), "perde no treino", S()); time.sleep(.6); photo("final7"); touch("#bexplora"); ok(wait(lambda: g(f"{T}dep.escolhendo"), 15, .3), "a escolha aparece"); time.sleep(.8); photo("escolha"); touch("#bzumbi"); ok(wait(lambda: M() == 4, 15), "a cova começa a se abrir", [M(), S()]); t0 = time.time()
    for n in (1.0, 1.8, 2.9, 4.2, 5.3, 6.6): wait(lambda: N() >= n or M() != 4, 60, .1); photo(f"cova{n}")
    ok(wait(lambda: M() == 0, 60), "sai da cova e o controle volta", [M(), N()]); print("a cena durou", round(time.time() - t0, 1), "s neste emulador"); time.sleep(2); g(f"{T}store.fps=true"); photo("explora1")
    p = lambda: g(f"(()=>{{const w={T}passeio.eu;return w&&[w.x,w.z,w.y]}})()"); a = p(); sh(f"input swipe {int(W * .15)} {int(H * .7)} {int(W * .15)} {int(H * .45)} 6000"); b = p(); ok(a and b and ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5 > 2, "o dedo faz andar", [a, b]); photo("explora2")
    g(f"(()=>{{const w={T}passeio.eu,M={T}mundo();w.x=0;w.z=45;w.y=M.solido.chao(0,60,45).h;w.modo=0;Object.assign({T}vista,{{x:0,z:45,y:w.y+1.6,yaw:3.14}})}})()"); time.sleep(3); photo("explora3"); print("FPS na tela:", g("document.querySelector('#fps').textContent"), "quadro:", g(f"JSON.stringify({T}info())"), "memória:", re.findall(r"TOTAL(?: PSS)?:?\s+(\d+)", sh(f"dumpsys meminfo {P}"))[:1]); g(f"{T}store.fps=false")
    n = g(f"{T}passeio.eu.atq"); touch("#bbloqueio"); ok(wait(lambda: g(f"{T}passeio.eu.atq") != n, 8, .2), "o botão grande dá o bote"); photo("bote")
    if g("document.body.classList.contains('ruinas')||document.documentElement.classList.contains('ruinas')") is not True:
        g(f"(()=>{{const w={T}passeio.eu,M={T}mundo();w.x=6;w.z=-38;w.y=M.agua+11;w.vy=3;w.vx=w.vz=0;w.modo=1;Object.assign({T}vista,{{x:6,z:-38,y:w.y,yaw:3.0,pitch:.3}})}})()"); wait(lambda: M() == 6, 8, .1); photo("mergulho"); ok(wait(lambda: M() == 3, 30, .1), "pula do alto e cai na água", M()); time.sleep(.5); photo("agua1"); time.sleep(1.5); photo("agua2")
    for k, quando in ((1, 3.0), (2, 3.9), (0, 3.0)):
        g(f"(()=>{{const P={T}passeio,w=P.eu,M={T}mundo();P.saco.f=[{k}];w.x=78.9;w.z=0;w.y=M.solido.chao(78.9,60,0).h;w.modo=0;P.passou(w,M)}})()"); wait(lambda: M() != 7 or (g(f"{T}passeio.eu.fim?{T}passeio.eu.fim.t:9") or 9) >= quando, 60, .1); photo(f"fim{k}"); ok(wait(lambda: M() == 0, 60, .3), f"a queda {k} acaba dentro do mapa", M())
    sh("input keyevent 4"); wait(lambda: S()["panel"] == "pausa", 10); touch('#pausa [data-vai=sairJogo]'); wait(lambda: S()["panel"] == "menu", 10); g("document.querySelector('[data-vai=explorar]').onclick()"); wait(lambda: g(f"{T}dep.escolhendo"), 10, .3); time.sleep(.6); touch("#bvida"); ok(wait(lambda: M() == 4 and g(f"{T}passeio.eu.papel") == 1, 10, .2), "escolhe voltar à vida", M())
    for n in (2.6, 4.3, 5.2, 6.8): wait(lambda: N() >= n or M() != 4, 60, .1); photo(f"vida{n}")
    ok(wait(lambda: M() == 0, 60), "volta à vida e o controle volta", [M(), N()]); time.sleep(1); photo("vivo"); n = g(f"{T}passeio.eu.emp"); touch("#bbloqueio"); ok(wait(lambda: g(f"{T}passeio.eu.emp") != n, 8, .2), "o botão grande empurra")
    ok(front() and not fatal(), "sem falhas explorando", fatal()); sh("input keyevent 4"); wait(lambda: S()["panel"] == "pausa", 10); touch('#pausa [data-vai=sairJogo]'); ok(wait(lambda: S()["panel"] == "menu" and M() == -1, 10), "volta ao menu", S())


ready()
novo = json.load(open('versao.json'))['codigo'] >= 9; print('versão publicada:', open('versao.json').read()[:60].split())
import os
for part in ((updating,) if os.path.exists(D + '/so-atualiza') else (updating, playing) if novo else (playing,)):   # sem o aviso no ar, testa só o jogo
    try: part()
    except Exception as e: ok(False, f"{part.__name__}: {type(e).__name__} {e}"); photo("erro"); print(fatal(), sh("logcat -d -s NaTampa:* chromium:* AndroidRuntime:E hid:* | tail -40"))
print("RESULTADO:", "tudo passou" if not bad else bad); sys.exit(bool(bad))
