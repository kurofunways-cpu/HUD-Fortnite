# Muitas partidas seguidas: a memória e as peças de vídeo não podem crescer. E fotos de pulo, queda e vitória.
import sys,json,os; E=sys.argv[1] if len(sys.argv)>1 else 'selva'; INI="if(!localStorage.natampa) localStorage.natampa='%s';"%json.dumps(dict(estilo=E,viu=1,top=20))
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--js-flags=--expose-gc','--enable-precise-memory-info'])
    g=b.new_context(viewport={'width':915,'height':412},device_scale_factor=1.6).new_page(); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(INI+"window.requestAnimationFrame=()=>0")
    g.goto('file:///home/claude/jogo/www/index.html'); g.wait_for_function('window.__teste',timeout=60000,polling=200); g.wait_for_timeout(600)
    J="window.J=(n,f)=>{for(let i=0;i<n;i++){__teste.tick(1/60,i==n-1);if(f&&f())break}}"; g.evaluate(J)
    shot=lambda n:(g.wait_for_timeout(60),g.screenshot(path=f'test/{n}.png'))
    g.evaluate("__teste.store.learned=3;__teste.store.bots=1;__teste.store.level='facil'"); g.click('[data-vai=arena]'); g.click('[data-vai=jogarArena]'); g.evaluate("J(230)"); g.evaluate("__teste.input.tap.jump=true"); g.evaluate("J(14)"); shot('p1')
    g.evaluate("const s=__teste.sim;s.people[1].lives=1;__teste.piloto(true);J(6000,()=>s.over||s.people[1].lives<1)"); g.evaluate("J(26)"); shot('p2'); g.evaluate("J(60)"); shot('p3'); g.evaluate("J(200,()=>__teste.panel)"); g.click('#final [data-vai=denovo]')
    g.evaluate("__teste.piloto(false);J(3000,()=>__teste.sim.people[0].lives<3)"); g.evaluate("J(8)"); shot('p4'); g.evaluate("J(9000,()=>__teste.sim.over)"); g.evaluate("J(45)"); shot('p5')
    g.evaluate("__teste.piloto(true);__teste.store.bots=5"); m=[]
    for k in range(60):
        g.evaluate(f"window.K={k}"); g.evaluate("__teste.store.arma.tipo=['escudo','espada','fogo'][K%3];__teste.comecar({mode:'arena',bots:5,level:'medio'});J(90)")
        if k in(17,59): m.append(g.evaluate("(gc(),{heap:+(performance.memory.usedJSHeapSize/1e6).toFixed(1),geo:__teste.gl.info.memory.geometries,tex:__teste.gl.info.memory.textures,prog:__teste.gl.info.programs.length})"))
    print('depois de 18 e de 60 partidas:',m); print('PASSOU' if m[1]['tex']<=m[0]['tex'] and m[1]['geo']<=m[0]['geo'] and m[1]['heap']<m[0]['heap']+3 else 'FALHOU','memória estável'); print('erros:',err or 'nenhum'); b.close()
