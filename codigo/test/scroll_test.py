# simula rolagem de uma tira longa e confere: texto lido, reaproveitamento e palavras novas por quadro
import json,re
from PIL import Image
from playwright.sync_api import sync_playwright
exec(open("ocr_test.py").read().split("norm=")[0].replace("import json,re,sys,numpy as np","import json,re,sys"))
strip=Image.new("RGBA",(720,4800)); [strip.paste(Image.open(f"page{i}.png").convert("RGBA").resize((720,1600)),(0,1600*i)) for i in range(3)]
frames=[(strip.crop((0,y,720,y+1600)).tobytes(),(720,1600)) for y in (0,413,827,1240,1653,2067,2480,2893,3200)]
want=set(re.findall(r"[a-z']+"," ".join(sum(truth,[])).lower())); got=set()
with sync_playwright() as p:
  b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); pg=b.new_page(); pg.on("pageerror",lambda e:print("ERR",e)); pg.on("console",lambda m:print(m.text[:150]))
  def h(r):
    f=r.request.url.split("ocr.local/")[1].split("?")[0] or "index.html"
    if f=="frame": return r.fulfill(body=frames[int(r.request.url.split("=")[1])][0],content_type="application/octet-stream")
    r.fulfill(path=A+f,content_type=mt.get(f.split(".")[-1],"text/plain")) if f!="favicon.ico" else r.abort()
  pg.route("https://ocr.local/**",h)
  pg.add_init_script("window.OUT={};window.Host={ready:n=>{window.RDY=n},result:(i,s)=>{OUT[i]=s},fail:m=>console.log('FAIL',m)};")
  pg.goto("https://ocr.local/index.html?n=2"); pg.wait_for_function("window.RDY!==undefined",timeout=60000)
  for i in range(len(frames)):
    pg.evaluate("i=>readFrame(i,720,1600)",i); r=json.loads(pg.evaluate(f"OUT[{i}]")); ws=set(re.findall(r"[a-z']+"," ".join(l["t"] for l in r["lines"]).lower())); new=ws-got; got|=ws
    print(i,"ms",r["det"]+r["rec"],"linhas",len(r["lines"]),"reaproveitadas",r["hits"],"novas",len(new))
  print("faltou",want-got,"| sobrou",got-want); b.close()
