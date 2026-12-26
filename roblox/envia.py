# Publica o Na Tampa! na conta do dono da chave. A chave vem só do segredo ROBLOX_KEY do GitHub e nunca é mostrada.
# Na primeira vez cria o jogo e guarda os números dele em roblox/jogo.json; depois atualiza sempre o mesmo.
import json, os, sys, time, uuid, urllib.request, urllib.error
AQUI = os.path.dirname(os.path.abspath(__file__)); API = os.environ.get("ROBLOX_API", "https://apis.roblox.com"); KEY = os.environ.get("ROBLOX_KEY", "").strip()
NUM = os.path.join(AQUI, "jogo.json"); ARQ = os.path.join(AQUI, "Na-Tampa-Roblox.rbxl"); MODELO = 95206881  # a base vazia do próprio Roblox
AJUDA = {401: "a chave não foi aceita: confira se foi colada inteira", 403: "falta permissão na chave: em universe marque write e publish, para todos os jogos", 429: "o Roblox pediu para esperar: tente daqui a pouco"}
def pede(m, u, corpo=None, tipo="application/json", para=True, vez=0):
    r = urllib.request.Request(API + u, data=corpo, method=m, headers={"x-api-key": KEY, **({"Content-Type": tipo} if corpo is not None else {})})
    try:
        with urllib.request.urlopen(r, timeout=180) as q: return json.loads(q.read() or b"{}")
    except urllib.error.HTTPError as e:
        if m != "POST" and vez < 5 and e.code in (429, 500, 502, 503, 504): print(f"o Roblox respondeu {e.code}, tentando de novo"); time.sleep(15 * (vez + 1)); return pede(m, u, corpo, tipo, para, vez + 1)  # criar jogo nunca repete
        if not para: print(f"aviso {e.code} em {m} {u}: {e.read().decode('utf-8', 'replace')[:300]}"); return None
        sys.exit(f"ERRO {e.code} em {m} {u}: {AJUDA.get(e.code, '')}\n{e.read().decode('utf-8', 'replace')[:600]}")
if not KEY: sys.exit("ERRO: o segredo ROBLOX_KEY ainda não existe neste repositório.")
def permissoes():  # só os nomes do que a chave pode fazer; nunca a chave
    try:
        r = urllib.request.Request(API + "/api-keys/v1/introspect", data=json.dumps({"apiKey": KEY}).encode(), headers={"Content-Type": "application/json"}); q = json.loads(urllib.request.urlopen(r, timeout=30).read())
        print("a chave está ligada:", q.get("enabled"), "vencida:", q.get("expired")); print("a chave pode:", "; ".join(f"{x.get('name')}: {', '.join(x.get('operations', []))}{' (todos os jogos)' if '*' in (x.get('universeIds') or []) else ' (jogos escolhidos)' if x.get('universeIds') else ''}" for x in q.get("scopes", [])) or "nada")
    except Exception as e: print("não deu para ver as permissões:", type(e).__name__)
permissoes()
if os.path.exists(NUM): j = json.load(open(NUM))
else:
    r = pede("POST", "/universes/v1/universes/create", json.dumps({"templatePlaceId": MODELO}).encode()); j = {"universo": r["universeId"], "lugar": r["rootPlaceId"]}
    json.dump(j, open(NUM, "w")); print("jogo criado:", j)
L = "----natampa" + uuid.uuid4().hex; ped = json.dumps({"assetId": j["lugar"], "assetType": "Place", "published": True})
corpo = (f'--{L}\r\nContent-Disposition: form-data; name="request"\r\nContent-Type: application/json\r\n\r\n{ped}\r\n--{L}\r\nContent-Disposition: form-data; name="fileContent"; filename="Na-Tampa-Roblox.rbxl"\r\nContent-Type: application/octet-stream\r\n\r\n').encode() + open(ARQ, "rb").read() + f"\r\n--{L}--\r\n".encode()
op = pede("PATCH", f"/assets/v1/assets/{j['lugar']}", corpo, f"multipart/form-data; boundary={L}")
for _ in range(60):
    if op.get("done"): break
    time.sleep(float(os.environ.get("PAUSA", "3"))); op = pede("GET", "/assets/v1/" + op["path"].lstrip("/"))
if op.get("error") or not op.get("done"): sys.exit("ERRO na publicação: " + json.dumps(op.get("error") or "demorou demais"))
DESC = "Block the ball before it reaches you.\n\nPractice with a partner, fight bots in the Arena, or play Online with up to 8 players. 22 weapons, two maps to explore, tournaments with a code. Out of the round? Rise as a zombie, or come back to life and run."
if pede("PATCH", f"/cloud/v2/universes/{j['universo']}/places/{j['lugar']}?updateMask=displayName,description,serverSize", json.dumps({"displayName": "Na Tampa!", "description": DESC, "serverSize": 8}).encode(), para=False): print("nome, descrição e servidores de 8 pessoas colocados")
print("publicado, versão", op.get("response", {}).get("revisionId")); print(f"jogar: https://www.roblox.com/games/{j['lugar']}"); print(f"ajustes: https://create.roblox.com/dashboard/creations/experiences/{j['universo']}/overview")
