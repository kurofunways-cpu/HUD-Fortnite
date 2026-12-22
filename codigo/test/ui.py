from playwright.sync_api import sync_playwright
import json
d={l.split("|")[0]:l.rstrip("\n").split("|") for l in open("../assets/data/words.txt",encoding="utf8")}
ws=[dict(w=w,say=d[w][3],ipa=d[w][2],t=d[w][4],n=2,k=False,c=c) for w,c in [("knowledge","The healer's knowledge of ancient weapons is genuinely frightening."),("genuinely",""),("frightening",""),("impossible","it's impossible... even the guild master couldn't survive that."),("throne",""),("strength",""),("although",""),("revenge","")]]
mock="""window.ST=%s;window.WS=%s;window.CALLS=[];window.App=new Proxy({state:()=>JSON.stringify(ST),words:()=>JSON.stringify(WS),voices:()=>JSON.stringify([{n:'a',t:'Americana 1',net:false,on:true},{n:'b',t:'Americana 2',net:true,on:false},{n:'c',t:'Britânica 1',net:false,on:false}]),find:w=>JSON.stringify(WS[0]),check:()=>onNew('1.4\\nVoz mais clara.'),engines:()=>JSON.stringify([{n:'g',t:'Google',on:true},{n:'v',t:'VoxSherpa TTS',on:false}]),update:()=>onUpdate('info','Você já está na versão mais nova.')},{get:(t,k)=>t[k]||((...a)=>{CALLS.push([k,...a])})});"""
st=dict(on=False,paused=False,overlay=False,sdk=35,version="1.3",voice=1,error="",hide=100,rate=.95,read=2,top=False,onlyNew=False,repo="",crash=False)
with sync_playwright() as p:
  b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
  def page(s):
    g=b.new_context(viewport=dict(width=360,height=780),device_scale_factor=1.5).new_page(); g.on("pageerror",lambda e:print("ERR",e)); g.add_init_script(mock%(json.dumps(s),json.dumps(ws))); g.goto("file:///home/claude/app/assets/ui/index.html"); return g
  g=page(st); g.screenshot(path="u0.png")
  g=page({**st,"overlay":True,"on":True}); g.fill("#q","knowledge"); g.click("#qb"); g.screenshot(path="u1.png",full_page=True); print(g.evaluate("CALLS"))
  g.click("nav button:nth-child(2)"); g.click(".w .top"); g.screenshot(path="u2.png"); print("overflow",g.evaluate("document.documentElement.scrollWidth"))
  g.click("nav button:nth-child(3)"); g.click("#up"); g.screenshot(path="u3.png",full_page=True); print("overflow",g.evaluate("document.documentElement.scrollWidth"))
  b.close()
from PIL import Image
ims=[Image.open(f"u{i}.png").convert("RGB") for i in range(4)]
H=max(i.height for i in ims); o=Image.new("RGB",(sum(i.width+12 for i in ims),H),"#666"); x=0
for i in ims: o.paste(i,(x,0)); x+=i.width+12
o.save("ui.png")
