# Roda teste/teste.luau dentro do Roblox de verdade (sem jogadores), com o jogo publicado, e mostra o que ele escreveu.
import json, os, sys, time, urllib.request, urllib.error
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); K = os.environ.get("ROBLOX_KEY", "").strip(); j = json.load(open(B + "/roblox/jogo.json")); API = "https://apis.roblox.com/cloud/v2/"
def pede(m, u, c=None, vez=0):
    r = urllib.request.Request(API + u, data=json.dumps(c).encode() if c is not None else None, method=m, headers={"x-api-key": K, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=60) as q: return json.loads(q.read() or b"{}")
    except urllib.error.HTTPError as e:
        t = e.read().decode("utf-8", "replace")[:500]
        if vez < 5 and e.code in (429, 500, 502, 503, 504): time.sleep(10 * (vez + 1)); return pede(m, u, c, vez + 1)
        sys.exit(f"ERRO {e.code} em {m} {u.split('/')[-1]}: {t}")
try:
    q = json.loads(urllib.request.urlopen(urllib.request.Request("https://apis.roblox.com/api-keys/v1/introspect", data=json.dumps({"apiKey": K}).encode(), headers={"Content-Type": "application/json"}), timeout=30).read()); print("a chave pode:", "; ".join(f"{x.get('name')}: {', '.join(x.get('operations', []))}" for x in q.get("scopes", [])))
except Exception as e: print("sem lista de permissões", type(e).__name__)
s = open(B + "/teste/teste.luau", encoding="utf-8").read(); t = pede("POST", f"universes/{j['universo']}/places/{j['lugar']}/luau-execution-session-tasks", {"script": s, "timeout": "290s"}); p = t["path"]; print("tarefa criada")
for _ in range(110):
    time.sleep(3); t = pede("GET", p)
    if t.get("state") in ("COMPLETE", "FAILED", "CANCELLED"): break
print("estado:", t.get("state"), json.dumps(t.get("error")) if t.get("error") else ""); print("saída:", json.dumps(t.get("output"))[:3000]); tok = ""
while True:
    L = pede("GET", p + "/logs?maxPageSize=100" + ("&pageToken=" + tok if tok else ""))
    for x in L.get("luauExecutionSessionTaskLogs", []):
        for m in x.get("messages", []): print("|", m)
    tok = L.get("nextPageToken") or ""
    if not tok: break
