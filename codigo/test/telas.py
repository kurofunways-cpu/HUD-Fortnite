"""Desenha as telas em HTML das categorias com dados de exemplo e confere os botões."""
from playwright.sync_api import sync_playwright
from PIL import Image
import json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
A = os.path.abspath("../assets")
d = {l.split("|")[0]: l.rstrip("\n").split("|") for l in open(A + "/data/words.txt", encoding="utf8")}
ws = [dict(w=w, say=d[w][3], ipa=d[w][2], t=d[w][4], n=2, k=False, c="") for w in ("knowledge", "frightening", "throne")]
mock = "window.ST=%s;window.WS=%s;window.CALLS=[];window.App=new Proxy({state:()=>JSON.stringify(ST),words:()=>JSON.stringify(WS),find:w=>JSON.stringify(WS[0]),copyLog:()=>3},{get:(t,k)=>t[k]||((...a)=>{CALLS.push([k,...a])})});"
read = dict(on=False, paused=False, overlay=False, sdk=35, version="1.0", vstate=1, vpct=0, verr="", voice=1, voices=6, error="", hide=100, rate=1, read=2, top=False, onlyNew=False, onScreen=True, crash=False)
win = dict(on=False, overlay=True, sdk=35, maker="samsung", samsung=True, chosen="auto", mode="android", ready=True, size=1, ball=56, boot=False, free=False, usage=False, full=["Configurações"], exit="", crash=False)
shots = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    def page(f, s):
        g = b.new_context(viewport=dict(width=360, height=780), device_scale_factor=1.5).new_page()
        g.on("pageerror", lambda e: print("ERRO", f, e))
        g.add_init_script(mock % (json.dumps(s), json.dumps(ws)))
        g.goto("file://" + A + "/" + f)
        return g
    def shot(g):
        n = f"/tmp/tela{len(shots)}.png"; g.screenshot(path=n); shots.append(n)
        assert g.evaluate("document.documentElement.scrollWidth") <= 360, n
    for f, s in (("ui/index.html", read), ("bolha/index.html", win)):
        g = page(f, s); shot(g)
        g.click("#go"); g.click("#bk"); c = [x[0] for x in g.evaluate("CALLS")]
        assert c == ["start", "back"], c
        g = page(f, {**s, "overlay": True, "on": True, "free": True, "usage": True, "full": []}); shot(g)
        g.click("#go"); assert g.evaluate("CALLS")[0][0] == "stop"
        if f.startswith("ui"):
            g.click("nav button:nth-child(2)"); g.click("nav button:nth-child(3)"); shot(g); g.click("#lg")
        t = g.evaluate("document.body.innerText"); assert "ManhwaVoz" not in t and "Bolha" not in t, f
    b.close()
ims = [Image.open(i).convert("RGB") for i in shots]
o = Image.new("RGB", (sum(i.width + 12 for i in ims), max(i.height for i in ims)), "#666"); x = 0
for i in ims: o.paste(i, (x, 0)); x += i.width + 12
o.save("/tmp/telas.png"); print("telas ok", len(shots))
