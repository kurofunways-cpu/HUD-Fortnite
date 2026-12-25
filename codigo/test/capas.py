# Tira as três fotos da tela de estilos do próprio jogo.
import json
from playwright.sync_api import sync_playwright
from PIL import Image
CAM=dict(selva=([-.9,1.7,-12.6],[.2,2.3,-26],50),laje=([-1.6,1.9,-12.3],[2.2,2.2,-26],50),ruinas=([-.4,1.5,-11.6],[.35,4.3,-26],52))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for e,(c,l,f) in CAM.items():
        g=b.new_context(viewport={'width':660,'height':396},device_scale_factor=1.5).new_page(); g.add_init_script("window.requestAnimationFrame=()=>0; localStorage.natampa=%s"%json.dumps(json.dumps(dict(estilo=e,viu=1,gfx='alto',top=60,arma=dict(tipo='espada' if e!='laje' else 'escudo',escudo=0,espada=0 if e=='ruinas' else 1,fogo=0)))))
        g.goto('file:///home/claude/jogo/www/index.html'); g.wait_for_function('window.__teste',timeout=60000,polling=200); g.add_style_tag(content='body>*:not(canvas){display:none!important}')
        g.evaluate("""([c,l,f])=>{const t=__teste; for(let i=0;i<150;i++) t.tick(1/60,false); const k=new t.T.PerspectiveCamera(f,660/396,.1,600); k.position.set(...c); k.lookAt(...l); t.gl.render(t.scene,k);}""",[c,l,f]); g.wait_for_timeout(100); g.screenshot(path='/tmp/q.png'); Image.open('/tmp/q.png').convert('RGB').resize((660,396),Image.LANCZOS).save(f'www/estilo-{e}.webp',quality=86,method=6); g.close()
    b.close()
o=Image.new('RGB',(1980,396)); [o.paste(Image.open(f'www/estilo-{e}.webp'),(i*660,0)) for i,e in enumerate(CAM)]; o.save('/tmp/c.jpg',quality=88)
