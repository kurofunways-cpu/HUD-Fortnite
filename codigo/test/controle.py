# Joga uma partida inteira só com um controle simulado (mesmo formato que o Android entrega).
import sys,json,os; E=sys.argv[1] if len(sys.argv)>1 else 'selva'; INI="if(!localStorage.natampa) localStorage.natampa='%s';"%json.dumps(dict(estilo=E,viu=1,top=20))
from playwright.sync_api import sync_playwright
B=['a','b','x','y','lb','rb','start','select','up','down','left','right','lt','rt','l3','r3']
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    g=b.new_context(viewport={'width':915,'height':412}).new_page(); err=[]; g.on('pageerror',lambda e:err.append(str(e)))
    g.add_init_script(INI); g.add_init_script("""window.requestAnimationFrame=()=>0; window.P={on:1,bits:0,hit:0,ax:[0,0,0,0],vib:0};
      window.Nativo={controle(){const h=P.hit;P.hit=0;return [P.on,P.bits,h,...P.ax,'Controle de teste'].join('|')},vibrar(){P.vib++},versao(){return '1.0'},bordas(){return '30|0'},pronto(){},atualizar(){}}""")
    g.goto('file:///home/claude/jogo/www/index.html'); g.wait_for_function('window.__teste',timeout=60000,polling=200)
    tick=lambda n=1:g.evaluate('n=>{for(let i=0;i<n;i++)__teste.tick(1/60,false)}',n)
    def press(k): g.evaluate('b=>{P.bits=b;P.hit=b}',1<<B.index(k)); tick(2); g.evaluate('P.bits=0'); tick(2)
    st=lambda:g.evaluate('({panel:__teste.panel,focus:__teste.focus,mode:__teste.sim.mode,t:__teste.sim.time})')
    ok=lambda c,m:print(('PASSOU ' if c else 'FALHOU ')+m, '' if c else st())
    tick(5); press('down'); ok(st()['focus'].startswith('Treinar'),'direcional escolhe o primeiro botão'); g.screenshot(path='test/c1.png')
    press('down'); ok(st()['focus'].startswith('Arena'),'direcional desce'); press('a'); ok(st()['panel']=='arena','A abre a Arena')
    f=st()['focus']; ok(f=='Jogar','Jogar já vem marcado'); press('up'); press('up'); press('right'); n=g.evaluate('__teste.store.bots'); press('a'); ok(g.evaluate('__teste.store.bots')!=n or g.evaluate('__teste.store.level')!='facil','muda opção com o controle'); 
    press('b'); ok(st()['panel']=='menu','B volta')
    press('down'); press('down'); f=st()['focus']; press('a'); ok(st()['panel']=='visual',f'A abre {f}'); g.evaluate("()=>0"); [press('up') for _ in range(5)]; press('left'); press('left'); press('right'); f=st()['focus']; press('a'); ok(g.evaluate('__teste.store.arma.tipo')=='espada',f'controle escolhe a aba {f}'); press('down'); press('a'); ok(g.evaluate('__teste.store.arma.espada')==1,'controle troca de espada'); press('b')
    press('down'); press('down'); press('down'); press('a'); ok(st()['panel']=='estilo','controle abre a escolha de estilo'); f=st()['focus']; press('right'); f2=st()['focus']; ok(f!=f2,f'controle passa entre os estilos'); press('b'); ok(st()['panel']=='menu','B volta ao menu')
    press('up'); [press('up') for _ in range(5)]; press('right'); ok(st()['focus']=='Atualizar','direita chega ao Atualizar'); press('left'); ok((st()['focus'] or '').startswith('Treinar'),'esquerda volta ao Treinar'); press('a'); ok(st()['mode']=='treino' and st()['panel'] is None,'A começa o treino')
    tick(30); ok(g.evaluate("getComputedStyle(document.querySelector('#bbloqueio')).display")=='none','botões de toque somem com o controle')
    a=g.evaluate('[__teste.sim.people[0].x,__teste.sim.people[0].z]'); g.evaluate('P.ax=[0,-1,0,0]'); tick(40); c=g.evaluate('[__teste.sim.people[0].x,__teste.sim.people[0].z]'); d=((a[0]-c[0])**2+(a[1]-c[1])**2)**.5
    ok(4<d<8,f'analógico anda ({d:.1f} m)'); ok((c[0]**2+c[1]**2)<(a[0]**2+a[1]**2),'para cima anda para onde a câmera olha')
    g.evaluate('P.ax=[1,0,0,0]'); x=g.evaluate("(()=>{const s=__teste.sim.people[0];return [s.x,s.z]})()"); tick(20); g.evaluate('P.ax=[0,0,0,0]')
    y=g.evaluate("(()=>{const s=__teste.sim.people[0];return [s.x,s.z]})()"); 
    # quem está de costas para +z (câmera olhando para -z) anda para +x quando vai para a direita
    ok((y[0]-x[0])*-c[1]*-1>0 or abs(c[1])<1,'direita vai para a direita')
    press('a'); ok(g.evaluate('__teste.sim.people[0].y>0'),'A pula'); press('b'); ok(g.evaluate('__teste.sim.people[0].dashRest>0'),'B dá impulso')
    press('start'); ok(st()['panel']=='pausa','Start pausa'); t=st()['t']; tick(30); ok(st()['t']==t,'pausado de verdade'); press('start'); ok(st()['panel'] is None,'Start continua')
    hits=g.evaluate("""()=>{let n=0;const s=()=>__teste.sim;while(n++<9000&&s().people[0].blocks<30&&!s().over){const b=s().ball,q=s().people[0];if(b.on&&b.target==0&&s().eta(q)<.15&&q.block<=0)P.hit=1<<13;__teste.tick(1/60,false)}return s().people[0].blocks}""")
    ok(hits>=30,f'{hits} rebatidas só com o gatilho RT'); ok(g.evaluate('P.vib')>=30,'vibra em cada rebatida')
    g.evaluate("()=>{let n=0;while(n++<9000&&!__teste.panel)__teste.tick(1/60,false)}"); tick(2); ok(st()['panel']=='final','fim de jogo sem defender'); ok(st()['focus']=='Jogar de novo','foco em Jogar de novo'); __import__('time').sleep(.1); g.evaluate('__teste.tick(1/60)'); g.screenshot(path='test/c2.png')
    press('a'); ok(st()['panel'] is None and st()['t']<1,'A recomeça na hora'); print('erros de página:',err or 'nenhum'); b.close()
