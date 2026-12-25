# Fotos de todas as telas e do jogo num estilo: python3 test/fotos.py ruinas [tipo de arma]
import sys,json
from playwright.sync_api import sync_playwright
E=sys.argv[1] if len(sys.argv)>1 else 'selva'; A=sys.argv[2] if len(sys.argv)>2 else 'escudo'; W,H=915,412
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    c=b.new_context(viewport={'width':W,'height':H},device_scale_factor=1.6,has_touch=True)
    c.add_init_script("window.requestAnimationFrame=()=>0; if(!localStorage.natampa) localStorage.natampa=%s"%json.dumps(json.dumps(dict(estilo=E,viu=1,top=22,arma=dict(tipo=A,escudo=0,espada=1,fogo=0)))))
    g=c.new_page(); err=[]
    g.on('console',lambda m:err.append(m.text) if m.type in('error','warning') and 'ReadPixels' not in m.text else None); g.on('pageerror',lambda e:err.append(str(e)))
    g.goto('file:///home/claude/jogo/www/index.html')
    try: g.wait_for_function('window.__teste',timeout=60000,polling=200)
    except Exception: print('ERRO',err[:5]); raise SystemExit
    g.evaluate('document.fonts.ready'); g.wait_for_timeout(700); n=[0]
    def tick(n,draw_last=True): g.evaluate('n=>{for(let i=0;i<n;i++)__teste.tick(1/60,i==n-1)}',n)
    def shot(k): g.wait_for_timeout(120); g.screenshot(path=f'/tmp/v{n[0]}.png'); n[0]+=1
    tick(150); shot('menu')
    g.click('[data-vai=estilo]'); tick(3); shot('estilo'); g.click('#estilo [data-vai=menu]')
    for t in('escudo','espada','fogo'):
        g.click('[data-vai=visual]'); g.click(f'[data-tipo={t}]'); tick(60); shot(t); g.click('#visual [data-vai=menu]')
    g.evaluate("t=>{__teste.store.arma.tipo=t}",A); g.click('[data-vai=visual]'); g.click(f'[data-tipo={A}]'); g.click('#visual [data-vai=menu]')
    g.click('[data-vai=treino]'); tick(100)
    g.evaluate("()=>{let n=0;const s=()=>__teste.sim;while(n++<1500&&!(s().ball.target==0&&s().eta(s().people[0])<.1))__teste.tick(1/60,false);__teste.tick(1/60)}"); tick(12); shot('agora')
    g.evaluate('__teste.piloto(true)'); g.evaluate("()=>{let n=0;while(n++<4000&&__teste.sim.people[0].blocks<5)__teste.tick(1/60,false)}"); tick(1); shot('golpe'); tick(4); shot('golpe+4')
    g.evaluate("()=>{let n=0;while(n++<400&&__teste.sim.ball.target!=0)__teste.tick(1/60,false)}"); tick(9); shot('vindo')
    g.evaluate('__teste.piloto(false)'); g.evaluate("()=>{let n=0;while(n++<9000&&!__teste.panel)__teste.tick(1/60,false);__teste.tick(1/60)}"); shot('fim')
    g.click('#final [data-vai=menu]'); g.evaluate("()=>{__teste.store.bots=5}"); g.click('[data-vai=arena]'); shot('arena'); g.click('[data-vai=jogarArena]'); g.evaluate('__teste.piloto(true)')
    g.evaluate("()=>{let n=0;while(n++<1500&&__teste.sim.hits<7)__teste.tick(1/60,false)}"); tick(2); shot('arena5'); print('info',g.evaluate('__teste.info()'))
    print('erros',err[:8]); b.close()
