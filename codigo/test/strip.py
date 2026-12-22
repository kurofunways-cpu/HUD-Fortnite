# tira longa de manhwa (balões curtos repetidos, menu, marca d'água, número, gagueira) + leitura do OCR a cada passo de rolagem
import json,sys
exec(open("pages.py").read().split("def main():")[0])
exec(open("ocr_test.py").read().split("norm=")[0].split("truth=")[0].replace("import json,re,sys,numpy as np","import json,re,sys"))
B=[(30,60,210,"Comic Neue",17,"I THOUGHT THE DUNGEON WAS ALREADY CLEARED..."),(200,230,130,"Comic Neue",20,"WHAT?!"),(20,380,230,"Comic Neue",16,"WHY IS THERE STILL A KNIGHT GUARDING THE THRONE?"),
(190,560,140,"Bangers",26,"WHAT?!"),(30,760,240,"Patrick Hand",18,"His strength is beyond anything I could imagine."),(90,900,220,"Kalam",16,"[System] You have reached level 99"),
(60,1090,200,"Balsamiq Sans",15,"IT'S IMPOSSIBLE... EVEN THE GUILD MASTER COULDN'T SURVIVE THAT."),(160,1290,190,"Comic Neue",16,"W-WHY ARE YOU LAUGHING?"),(40,1470,240,"Comic Neue",15,"Read this at www.example-scans.com"),
(20,1600,200,"Comic Neue",16,"Although I was weak, I never gave up my revenge."),(180,1790,150,"Comic Neue",18,"NO..."),(30,1960,250,"Comic Neue",16,"YOU WILL REGRET THOSE WORDS, BOY."),(150,2140,190,"Comic Neue",17,"NOOOOO! STOP IT!"),(110,2330,150,"Comic Neue",14,"Next Chapter")]
with sync_playwright() as p:
  b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); pg=b.new_context(viewport=dict(width=360,height=2600),device_scale_factor=2).new_page()
  h=f"<style>{css}body{{margin:0;height:2600px;background:linear-gradient(#2b3d63,#7a4a6b,#d9a46a);position:relative}}div{{position:absolute;text-align:center;border-radius:50%/45%;padding:22px 20px;border:2px solid #222;background:#fff;color:#111}}</style>"
  for x,y,w,f,s,t in B: h+=f"<div style=\"left:{x-10}px;top:{y}px;width:{w-20}px;font:{fonts[f][1]} {s}px '{f}';line-height:1.15\">{t}</div>"
  pg.route("**/*",lambda r:r.fulfill(path=F+r.request.url.split('/f/')[1]) if '/f/' in r.request.url else r.fulfill(body=h,content_type="text/html"))
  pg.goto("http://t.local/"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(300); pg.screenshot(path="long.png")
  im=Image.open("long.png").convert("RGBA"); H=im.height
  pg=b.new_page(); FR=[]
  def h2(r):
    f=r.request.url.split("ocr.local/")[1].split("?")[0] or "index.html"
    if f=="frame": return r.fulfill(body=FR[int(r.request.url.split("=")[1])],content_type="application/octet-stream")
    r.fulfill(path=A+f,content_type=mt.get(f.split(".")[-1],"text/plain")) if f!="favicon.ico" else r.abort()
  pg.route("https://ocr.local/**",h2); pg.add_init_script("window.OUT={};window.Host={ready:n=>{window.RDY=n},result:(i,s)=>{OUT[i]=s},fail:m=>console.log('FAIL',m)};")
  pg.goto("https://ocr.local/index.html?n=2"); pg.wait_for_function("window.RDY!==undefined",timeout=60000)
  for step in (180,330):
    out=open(f"scroll{step}.tsv","w"); y=0
    while True:
      f=im.crop((0,y,720,y+1600)); f.paste((128,128,128,255),(0,1370,720,1600)); f.paste((128,128,128,255),(0,0,720,48)); FR.append(f.tobytes()); i=len(FR)-1
      pg.evaluate("i=>readFrame(i,720,1600)",i); out.write(f"{y}\t"+pg.evaluate(f"OUT[{i}]")+"\n")
      if y>=H-1600: break
      y=min(H-1600,y+step)
    out.close()
  b.close()
