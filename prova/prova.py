# Envia uma cena de prova como modelo e pega a foto que o Roblox tira dela. A chave nunca é mostrada.
import glob, json, os, sys, time, uuid, urllib.request, urllib.error
B = os.path.dirname(os.path.abspath(__file__)); K = os.environ["ROBLOX_KEY"].strip(); API = "https://apis.roblox.com"
def pede(m, u, c=None, tipo="application/json"):
    for v in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request((API if u[0] == "/" else "") + u, data=c, method=m, headers={**({"x-api-key": K} if u[0] == "/" else {"User-Agent": "Mozilla/5.0"}), **({"Content-Type": tipo} if c else {})}), timeout=120) as q: b = q.read(); return b if u[0] != "/" and "thumbnails" not in u else json.loads(b or b"{}")
        except urllib.error.HTTPError as e:
            t = e.read()[:300]; print("aviso", e.code, t[:120])
            if e.code < 429: raise
            time.sleep(8 * (v + 1))
    sys.exit("não respondeu")
dono = pede("POST", "/api-keys/v1/introspect", json.dumps({"apiKey": K}).encode())["authorizedUserId"]; N = {}
for f in sorted(glob.glob(B + "/*.rbxm")):
    n = os.path.basename(f)[:-5]; L = "----nt" + uuid.uuid4().hex; ped = json.dumps({"assetType": "Model", "displayName": "Na Tampa prova", "description": "Test scene", "creationContext": {"creator": {"userId": str(dono)}}})
    c = f'--{L}\r\nContent-Disposition: form-data; name="request"\r\nContent-Type: application/json\r\n\r\n{ped}\r\n--{L}\r\nContent-Disposition: form-data; name="fileContent"; filename="{n}.rbxm"\r\nContent-Type: model/x-rbxm\r\n\r\n'.encode() + open(f, "rb").read() + f"\r\n--{L}--\r\n".encode()
    o = pede("POST", "/assets/v1/assets", c, f"multipart/form-data; boundary={L}")
    for _ in range(60):
        if o.get("done"): break
        time.sleep(2); o = pede("GET", "/assets/v1/" + o["path"].lstrip("/"))
    if o.get("error"): print("ERRO", n, o["error"]); continue
    N[n] = o["response"]["assetId"]; print("ENVIADO", n, N[n])
time.sleep(10)
for n, i in N.items():
    for _ in range(25):
        r = pede("GET", f"https://thumbnails.roblox.com/v1/assets?assetIds={i}&returnPolicy=PlaceHolder&size=768x432&format=Png&isCircular=false")["data"]; r = r[0] if r else {}
        if r.get("state") == "Completed": open(f"{B}/{n}.png", "wb").write(pede("GET", r["imageUrl"])); print("FOTO", n, r["imageUrl"][-60:]); break
        time.sleep(6)
    else: print("sem foto", n, r)
