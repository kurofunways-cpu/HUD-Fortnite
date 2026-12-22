# páginas parecidas com manhwa: traços de desenho, efeitos em coreano, balões colados e lado a lado, menu do leitor, barra do app
import random,json,io
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
random.seed(11)
src=open("hard.py").read(); S=src.split('S="""')[1].split('"""')[0].split("|")
KO=["쿵","콰앙","으아악","두근","스윽","파앗","휘익","쾅!","크윽","탁","쉬이익","덜컥"]
KF=["black-han-sans","nanum-brush-script","do-hyeon","gaegu","jua"]
NM=lambda f:" ".join(x.capitalize() for x in f.split("-"))
EF=[("comic-neue",700),("comic-relief",700),("kalam",700),("patrick-hand",400),("balsamiq-sans",700),("shantell-sans",700),("mali",700),("acme",400)]
def art(i):
    r=random.Random(i); s=[]
    pal=[("#e9d9c9","#3a2a2a"),("#22283a","#8fa3c8"),("#dfe6ee","#2b3550"),("#7a3b3b","#200c0c")][i%4]
    for _ in range(70): # cabelo, dobras e linhas de velocidade
        x,y=r.randint(-40,360),r.randint(-40,2000); s.append(f"<path d='M{x},{y} q{r.randint(-60,60)},{r.randint(20,120)} {r.randint(-40,90)},{r.randint(60,240)}' stroke='{pal[1]}' stroke-width='{r.choice([1,1.5,2,4])}' fill='none' opacity='{r.uniform(.4,1):.2f}'/>")
    for _ in range(10):
        x,y=r.randint(0,300),r.randint(0,1900)
        for k in range(r.randint(5,14)): s.append(f"<path d='M{x+k*5},{y} l{r.randint(10,30)},{r.randint(20,50)}' stroke='{pal[1]}' stroke-width='1.3'/>")
    for _ in range(6): s.append(f"<ellipse cx='{r.randint(0,360)}' cy='{r.randint(0,2000)}' rx='{r.randint(4,40)}' ry='{r.randint(4,30)}' fill='{pal[1]}' opacity='.7'/>")
    return pal[0],"".join(s)
def main():
    H=[""]; T=[]
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); pg=b.new_context(viewport=dict(width=360,height=2000),device_scale_factor=3).new_page()
        pg.route("**/*",lambda r:r.fulfill(path="node_modules/@fontsource/"+r.request.url.split('/f/')[1]) if '/f/' in r.request.url else r.fulfill(body=H[0],content_type="text/html"))
        links="".join(f"<link rel=stylesheet href='/f/{f}/index.css'>" for f in KF)+"".join(f"<link rel=stylesheet href='/f/{f}/{w}.css'>" for f,w in EF)
        for i in range(6):
            bg,a=art(i); f,w=EF[i%len(EF)]; r=random.Random(100+i); L=S[i*8:(i+1)*8]; h=""; order=[]
            def bal(t,x,y,wd,s=15,z=2,extra=""):
                return f"<div class=b style=\"left:{x}px;top:{y}px;width:{wd}px;font:{w} {s}px '{NM(f)}';line-height:1.18;z-index:{z};{extra}\">{t}</div>"
            y=70
            # 1 normal | 2 lado a lado, desencontrados | 3 colados um embaixo do outro | 4 normal comprido | 5 narração sem balão
            h+=bal(L[0],20,y,210); order.append(L[0]); y+=250
            h+=bal(L[1],6,y,178,14)+bal(L[2],172,y+58,182,14); order+= [L[1],L[2]]; y+=330
            h+=bal(L[3],40,y,200,14)+bal(L[4],120,y+118,200,14,1); order+=[L[3],L[4]]; y+=370
            h+=bal(L[5],60,y,250,17); order.append(L[5]); y+=260
            h+=f"<div style=\"position:absolute;left:20px;top:{y}px;width:320px;text-align:center;font:{w} 16px '{NM(f)}';line-height:1.2;color:#fff;-webkit-text-stroke:3px #111;paint-order:stroke fill\">{L[6]}</div>"; order.append(L[6]); y+=170
            h+=bal(L[7],90,y,200,16,extra="word-spacing:9px"); order.append(L[7])
            for k in range(9):
                yy=[250,480,640,880,1010,1190,1330,1520,1880][k]; h+=f"<div style=\"position:absolute;left:{r.randint(0,250)}px;top:{yy+r.randint(-20,20)}px;font:{r.randint(34,84)}px '{NM(r.choice(KF))}';color:{r.choice(['#fff','#111','#d22','#fd3'])};-webkit-text-stroke:{r.choice([0,2,4])}px {r.choice(['#111','#fff'])};paint-order:stroke fill;transform:rotate({r.randint(-30,30)}deg)\">{r.choice(KO)}</div>"
            H[0]=f"<meta charset=utf-8>{links}<style>body{{margin:0;height:2000px;background:{bg};position:relative;overflow:hidden}}svg{{position:absolute;left:0;top:0}}.b{{position:absolute;text-align:center;border-radius:50%/45%;padding:24px 20px;border:2px solid #222;background:#fff;color:#111;box-sizing:border-box}}</style><svg width=360 height=2000>{a}</svg>{h}"
            pg.goto(f"http://t.local/{i}"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(500)
            im=Image.open(io.BytesIO(pg.screenshot())).convert("RGB").resize((800,4444)); q=io.BytesIO(); im.save(q,"JPEG",quality=75); im=Image.open(q).convert("RGB").resize((1080,6000),Image.BICUBIC)
            im.save(f"real{i}.png"); T.append(order)
        b.close()
    tira=Image.new("RGB",(1080,6000*6)); [tira.paste(Image.open(f"real{i}.png"),(0,6000*i)) for i in range(6)]
    json.dump(dict(truth=T),open("real.json","w"),ensure_ascii=False)
    for name,step in (("lento",380),("rapido",900)):
        with open(f"/tmp/s/real_{name}.rgba","wb") as o:
            y=0; n=0
            while y<=6000*6-2400:
                f=tira.crop((0,y,1080,y+2400)).resize((720,1600),Image.BILINEAR); d=ImageDraw.Draw(f); d.rectangle((0,1370,720,1600),fill=(128,)*3); d.rectangle((0,0,720,48),fill=(128,)*3); o.write(f.convert("RGBA").tobytes()); y+=step; n+=1
            print(name,n,"quadros")
main()
