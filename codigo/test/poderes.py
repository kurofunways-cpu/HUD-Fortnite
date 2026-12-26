# Os poderes do dono na pausa: vidas de cada um (pessoa ou bot), reviver, todo mundo, ritmo da bola e acabar a rodada. Quem não é o dono não vê nem consegue.
# antes: suba o servidor (servidor/README.md) e passe a porta: python test/poderes.py 8787 ESTILO
import sys,time; sys.path.insert(0,'test'); from base import *
P=sys.argv[1]; E=sys.argv[2] if len(sys.argv)>2 else 'selva'; LG=sys.argv[3] if len(sys.argv)>3 else 'en'; D='/tmp/pod_'+E+'_'; falhou=[]
def ok(c,m,x=''): print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else str(x)[:500],flush=True); c or falhou.append(m)
ANDA=";setTimeout(function f(){if(window.__teste&&!window.dorme){const n=performance.now(),d=Math.min(.05,(n-(window.u||n))/1000);window.u=n;try{__teste.tick(d,false)}catch(e){console.error(String(e.stack))}}setTimeout(f,16)},50);"
def ate(t,js,s=20):
    fim=time.time()+s
    while time.time()<fim:
        v=t.e(js)
        if v: return v
        t.g.wait_for_timeout(60)
    return None
vis=lambda t,s:t.e("s=>{const e=document.querySelector(s);return !!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'}",s); txt=lambda t,s:t.e("s=>document.querySelector(s).textContent",s)
with sync_playwright() as p:
    b=navegador(p); L=lambda nome,**k: Tela(b,dict(estilo=E,viu=1,gfx='auto',qv=6,q=2,learned=9,idioma=LG,**k),nova=dict(codigo=9,versao='8.0',online=dict(servidor=f'http://127.0.0.1:{P}')),tam=(800,360),escala=1.6,extra=ANDA)
    def conta(t,nome): t.g.click('[data-vai=online]'); ate(t,"__teste.panel==='conta'"); t.g.fill('#cnome',nome); t.g.fill('#csenha','prova-'+nome); t.g.click('#bcriar'); return ate(t,"__teste.online.estado==='porta'",20)
    K,A=L('Kuro'),L('Ana')
    for t,n in((K,'Kuro'),(A,'Ana')): ok(conta(t,n),'conta '+n); t.g.click('#bentrar'); ate(t,"__teste.online.estado==='dentro'",25)
    for t in(K,A): ok(ate(t,"__teste.sim.mode==='online'&&__teste.sim.people.filter(p=>!p.bot&&!p.fora).length===2&&__teste.sim.people[0].alive",40),'na mesma rodada')
    pausa=lambda t:(t.e('__teste.input.tap.pause=true'),ate(t,"__teste.panel==='pausa'")); pausa(A); A.g.wait_for_timeout(300); ok(not vis(A,'#pdono'),'quem não é o dono não vê'); A.g.click('#pausa [data-vai=continuar]')
    pausa(K); ok(ate(K,"document.querySelectorAll('#pvidas .linha').length===4"),'uma linha para cada pessoa e bot',txt(K,'#pvidas')); K.g.wait_for_timeout(200); K.foto(D+'0.png'); ok(K.e("(()=>{const q=document.querySelector('#plado').getBoundingClientRect();return [...document.querySelectorAll('#plado *')].filter(e=>e.getClientRects().length).every(e=>e.getBoundingClientRect().right<=q.right+1)&&q.bottom<=innerHeight&&q.right<=innerWidth})()"),'cabe na tela'); ia=A.e('__teste.online.conta.id')
    for _ in range(3): K.g.click(f'#pvidas [data-id="M{ia}"]')
    ok(ate(A,"__teste.sim.people[0].max===5&&__teste.sim.people[0].lives===5",4),'três corações a mais para uma pessoa',A.e('[__teste.sim.people[0].max,__teste.sim.people[0].lives]')); ok(A.e("__teste.sim.people.slice(1).every(p=>p.max===2)"),'e só para ela'); print('  aviso para ela:',A.e("document.querySelector('#ligacao').textContent"))
    K.g.click('#pvidas [data-id=Mbot0]'); ok(ate(A,"__teste.sim.people.find(p=>p.net==='bot0').max===3",4),'um a mais para um bot'); A.foto(D+'1.png')
    A.e('__teste.destino=1'); A.e("()=>{const s=__teste.sim,p=s.people[0];p.lives=1;s.hit(p)}"); ok(ate(K,f"!!document.querySelector('#pvidas [data-id=\"r{ia}\"]')",5),'caiu: aparece o botão de reviver'); K.g.wait_for_timeout(2500); ok(ate(A,"!!__teste.passeio.eu",6),'ela já anda do lado de fora'); K.foto(D+'2.png'); K.g.click(f'#pvidas [data-id="r{ia}"]'); ok(ate(A,"__teste.sim.people[0].alive&&__teste.sim.people[0].lives===5&&!__teste.passeio.eu",4),'o dono reviveu: volta para a partida',A.e('[__teste.sim.people[0].alive,!!__teste.passeio.eu]')); A.g.wait_for_timeout(700); A.foto(D+'3.png'); ok(A.e('__teste.corpos.length')>=1,'e o corpo antigo ficou no chão')
    K.g.click('#pdono [data-passo=ritmoOn] button:last-child'); ok(ate(A,"__teste.sim.veloz===1.3",4),'bola mais rápida'); K.g.click('#pdono [data-passo=vidasOn] button:last-child'); K.g.click('#pdono [data-passo=vidasOn] button:last-child'); K.g.click('#pdono [data-passo=vidasOn] button:last-child'); K.g.click('#pdono [data-passo=vidasOn] button:last-child'); ok(ate(A,"__teste.sim.people.every(p=>p.max===4)",4),'quatro vidas para todo mundo',A.e('__teste.sim.people.map(p=>p.max)')); K.g.wait_for_timeout(300); K.e("document.querySelector('#plado').scrollTop=9999"); K.foto(D+'4.png')
    A.e("__teste.online.sala.dita({vidas:9});__teste.online.sala.manda('dn',{r:{vidas:9}});__teste.online.sala.manda('dc',{k:'f'})"); K.g.wait_for_timeout(900); ok(K.e("__teste.sim.people.every(p=>p.max===4)&&__teste.online.sala.fase==='jogo'"),'quem não é o dono tenta e não consegue')
    r=K.e('__teste.online.sala.rod.r'); K.g.click('#bnovar'); ok(ate(A,f"__teste.online.sala.rod.r!=={r}&&__teste.online.sala.fase==='jogo'",20) and A.e("__teste.sim.people.every(p=>p.max===4)&&__teste.corpos.length===0"),'acabou a rodada; a próxima já começa com as regras',A.e('__teste.sim.people.map(p=>p.max)'))
    # no controle
    K.e("P.on=1"); K.g.wait_for_timeout(200); K.e("__teste.mostra('pausa')"); K.g.wait_for_timeout(300)
    for bit in (15,): 
        K.e("P.ax=[1,0,0,0]"); K.g.wait_for_timeout(150); K.e("P.ax=[0,0,0,0]"); K.g.wait_for_timeout(200)
    vi=set()
    for _ in range(14): vi.add(K.e("document.querySelector('.foco')&&(document.querySelector('.foco').closest('#pdono')?'dono':'outro')")); K.e("P.ax=[0,1,0,0]"); K.g.wait_for_timeout(110); K.e("P.ax=[0,0,0,0]"); K.g.wait_for_timeout(110)
    ok('dono' in vi,'o controle chega nos poderes',vi); K.foto(D+'5.png')
    print('erros:',[t.err for t in(K,A) if t.err]); print('RESULTADO','tudo passou' if not falhou else falhou)
