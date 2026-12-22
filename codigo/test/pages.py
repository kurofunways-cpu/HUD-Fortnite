import json
from playwright.sync_api import sync_playwright
F="node_modules/@fontsource/"
fonts={"Comic Neue":("comic-neue",700),"Bangers":("bangers",400),"Patrick Hand":("patrick-hand",400),"Kalam":("kalam",700),"Luckiest Guy":("luckiest-guy",400),"Balsamiq Sans":("balsamiq-sans",700)}
css="".join(f"@font-face{{font-family:'{n}';src:url('/f/{d}/files/{d}-latin-{w}-normal.woff2')}}" for n,(d,w) in fonts.items())
P=[
 dict(bg="linear-gradient(160deg,#2b3d63,#7a4a6b 50%,#d9a46a)",b=[
  (30,60,210,"Comic Neue",17,"I THOUGHT THE DUNGEON WAS ALREADY CLEARED...","#fff","#111"),
  (170,250,180,"Comic Neue",16,"WHY IS THERE STILL A KNIGHT GUARDING THE THRONE?","#fff","#111"),
  (20,470,200,"Patrick Hand",18,"His strength is beyond anything I could imagine.","#fdf6d8","#222"),
  (120,640,220,"Bangers",26,"RUN! DON'T LOOK BACK!","#fff","#b00")]),
 dict(bg="repeating-linear-gradient(45deg,#111,#111 6px,#1c1c28 6px,#1c1c28 14px)",b=[
  (40,50,260,"Kalam",16,"[System] You have acquired a new skill: Shadow Extraction","#0d2438","#9fe3ff"),
  (20,240,190,"Balsamiq Sans",15,"IT'S IMPOSSIBLE... EVEN THE GUILD MASTER COULDN'T SURVIVE THAT.","#fff","#111"),
  (150,440,190,"Comic Neue",15,"Although I was weak, I never gave up my revenge.","#fff","#333"),
  (30,640,300,"Luckiest Guy",24,"WHO DARES CHALLENGE ME?","transparent","#ffd400")]),
 dict(bg="#fff",b=[
  (20,40,150,"Comic Neue",13,"Honestly, I'm a little worried about tomorrow's exam.","#fff","#111"),
  (190,190,150,"Comic Neue",13,"You'll be fine! You studied through the whole night.","#fff","#111"),
  (60,380,230,"Kalam",14,"She laughed quietly, but her eyes were rough with tears.","#eee","#444"),
  (30,560,300,"Patrick Hand",15,"The healer's knowledge of ancient weapons is genuinely frightening.","#111","#fff")]),
]
def main():
  truth=[]
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    c=b.new_context(viewport=dict(width=360,height=800),device_scale_factor=2)
    pg=c.new_page()
    pg.route("**/*",lambda r:r.fulfill(path=F+r.request.url.split('/f/')[1]) if '/f/' in r.request.url else r.fulfill(body=pg_html[0],content_type="text/html"))
    pg_html=[""]
    for i,q in enumerate(P):
      h=f"<style>{css}body{{margin:0;height:800px;background:{q['bg']};position:relative}}.b{{position:absolute;text-align:center;border-radius:50%/45%;padding:22px 20px;border:2px solid #222;line-height:1.15}}</style>"
      for x,y,w,f,s,t,bgc,fg in q["b"]:
        bd="border:0;" if bgc=="transparent" else ""
        h+=f"<div class=b style=\"left:{x-10}px;top:{y}px;width:{w-20}px;font:{fonts[f][1]} {s}px '{f}';line-height:1.15;background:{bgc};color:{fg};{bd}\">{t}</div>"
      pg_html[0]=h; pg.goto(f"http://t.local/{i}"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(200)
      pg.screenshot(path=f"page{i}.png"); truth.append([t for *_,t,_,_ in q["b"]])
    b.close()
  json.dump(truth,open("truth.json","w"))
main()
