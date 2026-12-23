import json,re,sys,numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
A="/home/claude/app/assets/ocr/"
mt={"js":"text/javascript","html":"text/html","wasm":"application/wasm","bin":"application/octet-stream"}
det=sys.argv[1] if len(sys.argv)>1 else A+"det.bin"; tw=sys.argv[2] if len(sys.argv)>2 else "512"; n=sys.argv[3] if len(sys.argv)>3 else "2"
W=int(sys.argv[4]) if len(sys.argv)>4 else 720
truth=json.load(open("truth.json")); frames=[]
for i in range(len(truth)):
  im=Image.open(f"page{i}.png").convert("RGBA").resize((W,W*1600//720),Image.BILINEAR); frames.append((im.tobytes(),im.size))
norm=lambda s:re.findall(r"[a-z']+",s.lower())
with sync_playwright() as p:
  b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); pg=b.new_page()
  pg.on("console",lambda m:print("  console:",m.text[:200])); pg.on("pageerror",lambda e:print("  ERR",e))
  def h(r):
    u=r.request.url.split("ocr.local/")[1]; f=u.split("?")[0] or "index.html"
    if f=="frame": return r.fulfill(body=frames[int(u.split("=")[1])][0],content_type="application/octet-stream")
    r.fulfill(path=det if f=="det.bin" else A+f,content_type=mt.get(f.split(".")[-1],"text/plain")) if f!="favicon.ico" else r.abort()
  pg.route("https://ocr.local/**",h)
  pg.add_init_script("window.OUT={};window.Host={ready:n=>{window.RDY=n;console.log('workers',n,Math.round(performance.now())+'ms')},result:(i,s)=>{OUT[i]=s},fail:m=>console.log('FAIL',m)};window.DETW="+tw)
  pg.goto(f"https://ocr.local/index.html?n={n}"); pg.wait_for_function("window.RDY!==undefined",timeout=60000)
  tot=ok=0
  for rep in range(2):
   for i,t in enumerate(truth):
    pg.evaluate("([i,w,h])=>window.readFrame(i,w,h)",[i,*frames[i][1]]); r=json.loads(pg.evaluate(f"OUT[{i}]"))
    if rep==0: print(i,"warmup det",r["det"],"rec",r["rec"]); continue
    got=norm(" ".join(l["t"] for l in r["lines"])); want=norm(" ".join(t)); g=got[:]; miss=[]
    for w in want:
      if w in g: g.remove(w); ok+=1
      else: miss.append(w)
      tot+=1
    print(i,"det",r["det"],"rec",r["rec"],"lines",len(r["lines"]),"miss",miss,"extra",g)
    json.dump(r,open(f"out{i}.json","w"))
  print("ACC",ok,"/",tot); b.close()
