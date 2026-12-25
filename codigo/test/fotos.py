import sys
from playwright.sync_api import sync_playwright
W,H=915,412
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    c=b.new_context(viewport={'width':W,'height':H},device_scale_factor=1.6,has_touch=True)
    c.add_init_script("window.requestAnimationFrame=()=>0")
    g=c.new_page(); err=[]
    g.on('console',lambda m:err.append(m.text) if m.type in('error','warning') else None); g.on('pageerror',lambda e:err.append(str(e)))
    g.goto('file:///home/claude/jogo/www/index.html'); g.wait_for_function('window.__teste',timeout=60000,polling=200); g.evaluate('document.fonts.ready'); g.wait_for_timeout(700)
    def tick(n,draw_last=True): g.evaluate('n=>{for(let i=0;i<n;i++)__teste.tick(1/60,i==n-1)}',n)
    def shot(n): g.wait_for_timeout(120); g.screenshot(path=f'test/{n}.png')
    tick(150); shot('1-menu')
    g.click('[data-vai=arena]'); tick(5); shot('2-arena'); g.click('#arena [data-vai=menu]')
    g.click('[data-vai=visual]'); tick(60); shot('3-visual'); g.click('#visual [data-vai=menu]')
    g.click('[data-vai=ajustes]'); tick(5); shot('4-ajustes'); g.click('[data-vai=controles]'); tick(2); shot('5-controles'); g.click('#controles [data-vai=ajustes]'); g.click('[data-vai=voltarAjustes]')
    g.click('[data-vai=treino]'); tick(100); shot('6-contagem')
    # até a bola entrar no círculo, na primeira vez
    g.evaluate("()=>{let n=0;const s=()=>__teste.sim;while(n++<1500&&!(s().ball.target==0&&s().eta(s().people[0])<.1))__teste.tick(1/60,false);__teste.tick(1/60)}"); tick(12); shot('7-agora')
    g.evaluate('__teste.piloto(true)'); g.evaluate("()=>{let n=0;while(n++<4000&&__teste.sim.people[0].blocks<9)__teste.tick(1/60,false)}"); tick(9); shot('8-treino'); tick(12); shot('9-treino')
    print('info',g.evaluate('__teste.info()'),'rebatidas',g.evaluate('__teste.sim.people[0].blocks'))
    g.evaluate('__teste.piloto(false)'); g.evaluate("()=>{let n=0;while(n++<6000&&!__teste.panel)__teste.tick(1/60,false);__teste.tick(1/60)}"); shot('10-fim')
    g.click('#final [data-vai=menu]'); g.evaluate("()=>{__teste.store.bots=5}"); g.click('[data-vai=arena]'); g.click('[data-vai=jogarArena]'); g.evaluate('__teste.piloto(true)')
    g.evaluate("()=>{let n=0;while(n++<900&&__teste.sim.hits<6)__teste.tick(1/60,false)}"); tick(6); shot('11-arena5'); print('info',g.evaluate('__teste.info()'))
    print('erros',err[:8]); b.close()
