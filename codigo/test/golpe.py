# Sequência de um golpe: python3 test/golpe.py estilo tipo
import sys,json
from playwright.sync_api import sync_playwright
from PIL import Image
E,A=sys.argv[1],sys.argv[2]; M=int(sys.argv[3]) if len(sys.argv)>3 else 0
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    g=b.new_context(viewport={'width':915,'height':412},device_scale_factor=1.4).new_page(); g.add_init_script("window.requestAnimationFrame=()=>0; localStorage.natampa=%s"%json.dumps(json.dumps(dict(estilo=E,viu=1,top=60,learned=3,assist=False,arma={'tipo':A,'escudo':M,'espada':M,'fogo':M})))); g.on('pageerror',lambda e:print('ERRO',e))
    g.goto('file:///home/claude/jogo/www/index.html'); g.wait_for_function('window.__teste',timeout=60000,polling=200); g.evaluate("""()=>{const t=__teste;t.comecar({mode:'treino'});let n=0;while(n++<3000&&t.sim.people[0].blocks<1){const s=t.sim,b=s.ball,p=s.people[0];t.tick(1/60,false);if(b.on&&b.target==0&&b.near/b.speed<.12){t.input.keyHit={};s.step(1/120,{mx:0,mz:0,block:true,aim:t.camera});}}}""")
    I=[]
    for i,k in enumerate((1,2,2,3,4,8)): g.evaluate('n=>{for(let i=0;i<n;i++)__teste.tick(1/60,i==n-1)}',k); g.wait_for_timeout(60); g.locator('canvas').first.screenshot(path='/tmp/q.png'); I.append(Image.open('/tmp/q.png').convert('RGB').crop((250,80,1030,577))); g.screenshot(path=f'/tmp/g_{E}_{A}_{i}.png')
    o=Image.new('RGB',(780*3,497*2)); [o.paste(m,((i%3)*780,(i//3)*497)) for i,m in enumerate(I)]; o.resize((1560,663)).save(f'/tmp/s_{E}_{A}.jpg',quality=86); b.close()
