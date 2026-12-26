# Envia a arte do Na Tampa! para a conta do dono da chave e descobre o número de cada malha.
# A chave vem só do segredo ROBLOX_KEY do GitHub e nunca é mostrada. O que já subiu fica em ids.json e não sobe de novo.
import glob, json, os, sys, time, uuid, zipfile, threading, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
B = os.path.dirname(os.path.abspath(__file__)); K = os.environ.get("ROBLOX_KEY", "").strip(); API = os.environ.get("ROBLOX_API", "https://apis.roblox.com")
IDS = B + "/ids.json"; ids = json.load(open(IDS)) if os.path.exists(IDS) else {}; TR = threading.Lock(); J = json.load(open(os.path.dirname(B) + "/roblox/jogo.json")); PAUSA = float(os.environ.get("PAUSA", "3"))
def pede(m, u, c=None, tipo="application/json", vez=0, repete=True):
    try:
        with urllib.request.urlopen(urllib.request.Request(API + u, data=c, method=m, headers={"x-api-key": K, **({"Content-Type": tipo} if c is not None else {})}), timeout=180) as q: return json.loads(q.read() or b"{}")
    except urllib.error.HTTPError as e:
        t = e.read().decode("utf-8", "replace")[:400]
        if vez < 6 and (e.code == 429 or repete and e.code >= 500): time.sleep(PAUSA * 3 * (vez + 1)); return pede(m, u, c, tipo, vez + 1, repete)
        raise RuntimeError(f"{e.code} {t}")
q = json.loads(urllib.request.urlopen(urllib.request.Request(API + "/api-keys/v1/introspect", data=json.dumps({"apiKey": K}).encode(), headers={"Content-Type": "application/json"}), timeout=30).read())
esc = {}
for x in q.get("scopes", []): esc.setdefault(x.get("name"), []).extend(x.get("operations", []))
dono = q.get("authorizedUserId"); print("a chave pode:", "; ".join(f"{a}: {', '.join(b)}" for a, b in esc.items()))
if "write" not in esc.get("asset", []): sys.exit("FALTA: a chave ainda não deixa enviar arte (asset: write)")
Z = [zipfile.ZipFile(f) for f in sorted(glob.glob(B + "/arte*.zip"))]; onde = {n: z for z in Z for n in z.namelist()}
TIPO = {"png": ("Image", "image/png"), "jpg": ("Image", "image/jpeg"), "glb": ("Model", "model/gltf-binary")}
def le(n):
    with TR: return onde[n].read(n)
def sobe(n, vez=0):
    if n in ids: return
    t, mime = TIPO[n.split(".")[-1]]; L = "----nt" + uuid.uuid4().hex
    ped = json.dumps({"assetType": t, "displayName": "Na Tampa " + n.split(".")[0].replace("_", " "), "description": "Game art", "creationContext": {"creator": {"userId": str(dono)}}})
    c = (f'--{L}\r\nContent-Disposition: form-data; name="request"\r\nContent-Type: application/json\r\n\r\n{ped}\r\n--{L}\r\nContent-Disposition: form-data; name="fileContent"; filename="{n}"\r\nContent-Type: {mime}\r\n\r\n').encode() + le(n) + f"\r\n--{L}--\r\n".encode()
    try:
        o = pede("POST", "/assets/v1/assets", c, f"multipart/form-data; boundary={L}", repete=False)
        for _ in range(100):
            if o.get("done"): break
            time.sleep(PAUSA); o = pede("GET", "/assets/v1/" + o["path"].lstrip("/"))
        if not o.get("done") or o.get("error"): raise RuntimeError(json.dumps(o)[:300])
        with TR: ids[n] = int(o["response"]["assetId"]); print("SUBIU", n, ids[n], (o["response"].get("moderationResult") or {}).get("moderationState"), flush=True)
    except Exception as e:
        if vez < 4: time.sleep(PAUSA * 4 * (vez + 1)); return sobe(n, vez + 1)  # o Roblox às vezes recusa à toa
        print("FALHOU", n, str(e)[:300], flush=True)
nomes = sorted(onde, key=lambda n: (not n.endswith(".glb"), n))
with ThreadPoolExecutor(4) as ex: list(ex.map(sobe, nomes))
json.dump(ids, open(IDS, "w"), indent=0, sort_keys=True); print("enviados", len(ids), "de", len(nomes))
if "write" not in esc.get("universe.place.luau-execution-session", []): sys.exit("FALTA: a chave não deixa rodar testes (luau-execution-session: write)")
mod = {n: i for n, i in ids.items() if n.endswith(".glb")}
s = "local A = game:GetService('HttpService'):JSONDecode([==[" + json.dumps(mod) + "]==])\n" + open(B + "/le.luau", encoding="utf-8").read()
t = pede("POST", f"/cloud/v2/universes/{J['universo']}/places/{J['lugar']}/luau-execution-session-tasks", json.dumps({"script": s, "timeout": "290s"}).encode()); p = "/cloud/v2/" + t["path"]
for _ in range(110):
    time.sleep(PAUSA); t = pede("GET", p)
    if t.get("state") in ("COMPLETE", "FAILED", "CANCELLED"): break
print("estado:", t.get("state"), json.dumps(t.get("error")) if t.get("error") else ""); tok = ""; R = []
while True:
    L = pede("GET", p + "/logs?maxPageSize=100" + ("&pageToken=" + tok if tok else ""))
    for x in L.get("luauExecutionSessionTaskLogs", []): R += x.get("messages", [])
    tok = L.get("nextPageToken") or ""
    if not tok: break
open(B + "/malhas.txt", "w").write("\n".join(R)); print("linhas", len(R)); print("\n".join(R[:60]))
