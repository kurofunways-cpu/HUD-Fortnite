# Pega a foto que o próprio Roblox tira do jogo publicado, para conferir como ele ficou.
import json, os, sys, time, urllib.request
B = os.path.dirname(os.path.abspath(__file__)); P = 123383661717886; U = 10795138691
def j(u):
    try: return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read())
    except Exception as e: return {"erro": str(e)}
ids = [P] + [int(x) for x in open(B + "/ids.txt").read().split()] if os.path.exists(B + "/ids.txt") else [P]
L = {"assets": f"https://thumbnails.roblox.com/v1/assets?assetIds={','.join(map(str, ids))}&returnPolicy=PlaceHolder&size=768x432&format=Png&isCircular=false", "grande": f"https://thumbnails.roblox.com/v1/assets?assetIds={P}&size=1200x80&format=Png", "jogo": f"https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds={U}&countPerUniverse=5&defaults=true&size=768x432&format=Png", "icone": f"https://thumbnails.roblox.com/v1/places/gameicons?placeIds={P}&returnPolicy=PlaceHolder&size=512x512&format=Png"}
n = 0
for k, u in L.items():
    r = j(u)
    for _ in range(12):
        if "Pending" not in json.dumps(r): break
        time.sleep(6); r = j(u)
    print(k, json.dumps(r)[:700])
    def acha(o):
        global n
        if isinstance(o, dict):
            if o.get("imageUrl"):
                n += 1
                for v in range(6):
                    try: open(f"{B}/foto{n}_{k}_{o.get('targetId', '')}.png", "wb").write(urllib.request.urlopen(urllib.request.Request(o["imageUrl"], headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read()); break
                    except Exception as e: print("imagem", k, e); time.sleep(5)
            for v in o.values(): acha(v)
        elif isinstance(o, list): [acha(v) for v in o]
    acha(r)
print("fotos", n)
