# páginas difíceis: muitas fontes de quadrinho, contrações, nomes, itálico, contorno, JPEG de webtoon
import random,json,io,glob,os,re
from PIL import Image
from playwright.sync_api import sync_playwright
random.seed(7)
S="""I DON'T KNOW WHAT YOU'RE TALKING ABOUT.|IT'S NOT LIKE I CARE ABOUT YOU OR ANYTHING!|YOU CAN'T BE SERIOUS... THAT'S AN S-RANK MONSTER!|I'LL PROTECT YOU. I PROMISE.|LET'S GET OUT OF HERE BEFORE THEY FIND US.|WE'VE BEEN WAITING FOR YOU, YOUNG MASTER.|HE'S STRONGER THAN I THOUGHT.|WHO THE HELL ARE YOU?|DIDN'T I TELL YOU NOT TO COME HERE?|I'M SORRY, YOUR HIGHNESS. PLEASE FORGIVE ME.|THIS ISN'T OVER YET!|HOW DARE YOU LAY A HAND ON MY DAUGHTER?|IF I HADN'T DIED BACK THEN, NONE OF THIS WOULD HAVE HAPPENED.|WHAT ARE YOU DOING IN MY ROOM?|SHE WAS THE ONLY ONE WHO BELIEVED IN ME.|I WON'T LOSE TO SOMEONE LIKE YOU.|THE GATE WILL CLOSE IN FIVE MINUTES.|HUH? WHY IS MY MANA DRAINING SO FAST?|HA HA HA! YOU FOOL!|I WANT TO LIVE A QUIET LIFE THIS TIME.|DAMN IT! HE GOT AWAY AGAIN.|THE DUKE HAS NEVER SMILED AT ANYONE BEFORE.|COULD IT BE... THE LEGENDARY SWORD?|THAT BASTARD LIED TO US FROM THE BEGINNING.|THEY'RE COMING! EVERYONE, GET DOWN!|MY LEVEL WENT UP AGAIN.|YOU SHOULD'VE KILLED ME WHEN YOU HAD THE CHANCE.|IT WAS ALL JUST A DREAM?|I REMEMBER THIS SMELL. IT'S BLOOD.|STAY BEHIND ME AND DON'T MOVE.|WHAT A BEAUTIFUL NIGHT, ISN'T IT?|JINWOO, WAKE UP! WE'RE ALMOST THERE.|THERE'S NO WAY I'D EVER MARRY HIM.|HIS EYES ARE COMPLETELY DIFFERENT FROM BEFORE.|SIR, THE ENEMY HAS SURROUNDED THE CASTLE.|I FEEL SO TIRED... I CAN'T GO ON.|WOULD YOU LIKE SOME TEA, MY LADY?|QUIT JOKING AROUND AND FIGHT ME!|THE TRUTH IS, I CAME FROM THE FUTURE.|WHERE DID ALL THE VILLAGERS GO?|AH, SO THAT'S HOW IT IS.|ONCE I REACH THE TOP, I'LL HAVE MY REVENGE.|HEY, WATCH WHERE YOU'RE GOING!|IS THIS REALLY THE WORLD INSIDE THE NOVEL?|HE DOESN'T EVEN KNOW MY NAME.|YOU'LL PAY FOR THIS WITH YOUR LIFE!|AFTER TEN YEARS, I HAVE FINALLY RETURNED.|WHAT'S WRONG WITH YOUR FACE?""".split("|")
FT=[d for d in sorted(os.listdir("node_modules/@fontsource")) if d not in("luckiest-guy",)]
def ff(d):
    w=[x for x in(700,400) if os.path.exists(f"node_modules/@fontsource/{d}/files/{d}-latin-{x}-normal.woff2")]; return w[0] if w else None
FT=[(d,ff(d)) for d in FT if ff(d)]
css="".join(f"@font-face{{font-family:'{d}';src:url('/f/{d}/files/{d}-latin-{w}-normal.woff2')}}" for d,w in FT)
BG=["linear-gradient(160deg,#2b3d63,#7a4a6b 50%,#d9a46a)","#fff","repeating-linear-gradient(45deg,#111,#111 6px,#1c1c28 6px,#1c1c28 14px)","radial-gradient(circle,#fde,#58a 70%,#123)","repeating-linear-gradient(90deg,#eee,#eee 5px,#ccc 5px,#ccc 9px)"]
truth=[]; out=open("/tmp/s/hard.rgba","wb"); O={k:open(f"/tmp/s/hard{k}.rgba","wb") for k in (900,1080)}; order=S*2; 
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); pg=b.new_context(viewport=dict(width=360,height=800),device_scale_factor=3).new_page(); H=[""]
    pg.route("**/*",lambda r:r.fulfill(path="node_modules/@fontsource/"+r.request.url.split('/f/')[1]) if '/f/' in r.request.url else r.fulfill(body=H[0],content_type="text/html"))
    for i in range(0,len(order),4):
        h=f"<style>{css}body{{margin:0;height:800px;background:{BG[(i//4)%5]};position:relative}}div{{position:absolute;text-align:center;padding:22px 18px;border:2px solid #222;border-radius:50%/45%;line-height:1.15;box-sizing:border-box}}</style>"; tr=[]
        for k,t in enumerate(order[i:i+4]):
            f,w=FT[(i+k+(i//4))%len(FT)]; s=random.choice([13,14,15,16,18]); st=random.random(); wd=random.choice([170,200,230]); x=random.choice([12,60,360-wd-12])
            if f in("just-another-hand","amatic-sc","annie-use-your-telescope"): s+=8
            sty="background:#fff;color:#111" if st<.7 else "background:#141824;color:#fff" if st<.85 else "border:0;color:#fff;-webkit-text-stroke:3px #111;paint-order:stroke fill"
            if random.random()<.25: sty+=";font-style:italic"
            tx=t if random.random()<.8 else t.capitalize().replace(" i "," I ").replace(" i'"," I'")
            h+=f"<div style=\"left:{x}px;top:{52+k*182}px;width:{wd}px;font-family:'{f}';font-weight:{w};font-size:{s}px;{sty}\">{tx}</div>"; tr.append((t,f,s))
        H[0]=h; pg.goto(f"http://t.local/{i}"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(150)
        im=Image.open(io.BytesIO(pg.screenshot())).convert("RGB"); q=im.resize((800,800*2400//1080)); j=io.BytesIO(); q.save(j,"JPEG",quality=72); im=Image.open(j).convert("RGB").resize((1080,2400),Image.BICUBIC); [O[k].write(im.resize((k,k*2400//1080),Image.BILINEAR).convert("RGBA").tobytes()) for k in O]; im=im.resize((720,1600),Image.BILINEAR)
        out.write(im.convert("RGBA").tobytes()); truth.append(tr)
        if i==0: im.save("hard0.png")
        if i==20: im.save("hard1.png")
    b.close()
json.dump(truth,open("hard.json","w")); print(len(truth),"páginas",len(FT),"fontes")
