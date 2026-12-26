# Joga e passa por todas as telas só com um controle simulado (mesmo formato que o Android entrega).
import sys; sys.path.insert(0,'test'); from base import *
E=sys.argv[1] if len(sys.argv)>1 else 'selva'; servidor(); ruim=[0]
B=['a','b','x','y','lb','rb','start','select','up','down','left','right','lt','rt','l3','r3']
def ok(c,m,x=''): ruim[0]+=not c; print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else x)
with sync_playwright() as p:
    t=Tela(navegador(p),dict(estilo=E,viu=1,top=20,nome='Kuro'),toque=False); g=t.g; t.e('P.on=1'); tick=t.tick
    def press(k,n=1):
        for _ in range(n): t.e('b=>{P.bits=b;P.hit=b}',1<<B.index(k)); tick(2); t.e('P.bits=0'); tick(2)
    painel=lambda:t.e('__teste.panel'); foco=lambda:t.e('__teste.focus') or ''; st=lambda k:t.e('k=>__teste.store[k]',k)
    def vai(nome,tecla='down',n=12):   # anda até o botão pedido, como uma pessoa faria
        for _ in range(n):
            if foco().startswith(nome): return True
            press(tecla)
        return foco().startswith(nome)
    tick(5); press('down'); ok(foco().startswith('Practice'),'direcional escolhe o primeiro botão',foco())
    ok(vai('Arena'),'chega na Arena'); press('a'); ok(painel()=='arena' and foco()=='Play','A abre a Arena com Jogar marcado',foco())
    a=[st('bots'),st('level')]; press('up',2); press('right'); press('a'); ok([st('bots'),st('level')]!=a,'muda uma opção com o controle'); press('b'); ok(painel()=='menu','B volta')
    ok(vai('Clothes'),'chega em Roupas e armas',foco()); press('a'); ok(painel()=='visual','abre Roupas e armas'); press('up',6); vai('Sword','right',3) or vai('Sword','left',3); press('a'); ok(st('arma')['tipo']=='espada','controle escolhe a espada',foco()); press('down'); press('right'); press('a'); ok(st('arma')['espada'] in(1,2),'controle troca de espada'); press('b')
    ok(vai('Settings'),'chega em Ajustes',foco()); press('a'); ok(painel()=='ajustes','abre Settings'); v=st('cps')
    for _ in range(9):
        press('up')
        if t.e("(()=>{const f=document.querySelector('.foco');return f&&f.closest('.linha')&&f.closest('.linha').dataset.passo})()")=='cps': break
    press('a'); ok(st('cps')!=v,'muda uma opção com o controle',[st('cps'),foco()])
    press('rb'); ok(painel()=='som','RB passa para Sound',painel()); vai('Record','right',4) or vai('Record','down',9); press('a'); g.wait_for_timeout(500); tick(2); ok(st('meuSom') is True and t.e('P.gravou')==900,'grava com o controle e passa a usar o próprio som'); press('rb'); ok(painel()=='toque','RB passa para Touch',painel())
    vai('Edit layout','right',4) or vai('Edit layout','down',8); press('a'); ok(painel()=='layout' and t.e("getComputedStyle(document.querySelector('#bbloqueio')).display")!='none','abre o editor e os botões de toque aparecem mesmo com controle'); n0=t.e('__teste.tela.sel'); press('rb'); n1=t.e('__teste.tela.sel'); ok(n0!=n1,'RB escolhe outra peça'); t.e('P.ax=[0,0,-1,0]'); tick(20); t.e('P.ax=[0,0,0,0]'); tick(2); ok(t.e('k=>__teste.store.tela.p[k]&&__teste.store.tela.p[k].x',n1) is not None,'analógico direito move a peça'); press('b'); ok(painel()=='toque','B volta',painel()); press('rb'); ok(painel()=='voz','RB passa para Voice'); press('rb'); ok(painel()=='cofre','depois para Account'); press('rb'); ok(painel()=='ajustes','e dá a volta'); press('b'); ok(painel()=='menu','B volta ao menu',painel())
    ok(vai('Style','up',9) or vai('Style'),'chega em Estilo'); press('a'); f=foco(); press('right'); ok(painel()=='estilo' and foco()!=f,'passa entre os dois estilos',foco()); press('b')
    press('up',6); press('right'); f1=foco(); press('right'); f2=foco(); ok({f1,f2}=={"What's new",'Update'},'direita chega às novidades e ao Update',[f1,f2]); (vai("What's",'left',2)); press('a'); ok(painel()=='novas','abre as novidades',painel()); y0=t.e("document.querySelector('#notas').scrollTop"); press('down',2); ok(t.e("document.querySelector('#notas').scrollTop")>y0,'direcional rola as novidades'); press('b')
    ok(vai('Online','down') or vai('Online','up'),'chega em Online'); press('a'); g.wait_for_timeout(900); tick(4); ok(foco()=='Join','Entrar já vem marcado quando o servidor responde',foco()); press('a')
    for _ in range(60):
        g.wait_for_timeout(100); tick(6)
        if t.e("__teste.estado")=='jogo': break
    ok(t.e("__teste.estado==='jogo'&&__teste.sim.mode==='online'"),'entra no online com o controle'); press('select'); g.wait_for_timeout(700); tick(2); ok(t.e('__teste.voz.estado')=='ligado','Select liga o microfone',t.e('__teste.voz.estado')); press('select'); tick(2); ok(t.e('__teste.voz.estado')=='desligado','Select desliga'); press('start'); ok(painel()=='pausa','Start abre o menu no online'); vai('Clothes'); vai('Players','right',3); press('a'); ok(painel()=='sala','abre a lista de jogadores'); press('b'); ok(painel()=='pausa','B volta para a pausa',painel()); vai('Settings'); vai('Leave','right',3); press('a'); ok(painel()=='menu' and t.e("__teste.sim.mode")!='online','sai da sala',painel())
    press('up',6); ok(vai('Practice'),'volta ao Practice',foco()); press('a'); ok(t.e("__teste.sim.mode")=='treino' and painel() is None,'A começa o treino')
    tick(30); ok(t.e("getComputedStyle(document.querySelector('#bbloqueio')).display")=='none','botões de toque somem com o controle')
    pos=lambda:t.e('[__teste.sim.people[0].x,__teste.sim.people[0].z]'); a=pos(); t.e('P.ax=[0,-1,0,0]'); tick(40); c=pos(); d=((a[0]-c[0])**2+(a[1]-c[1])**2)**.5; ok(3.5<d<8,f'analógico anda ({d:.1f} m)'); ok(c[0]**2+c[1]**2<a[0]**2+a[1]**2,'para cima anda para onde a câmera olha'); t.e('P.ax=[0,0,0,0]')
    press('a'); ok(t.e('__teste.sim.people[0].y>0'),'A pula'); press('b'); ok(t.e('__teste.sim.people[0].dashRest>0'),'B dá impulso')
    press('start'); ok(painel()=='pausa','Start pausa'); x=t.e('__teste.sim.time'); tick(30); ok(t.e('__teste.sim.time')==x,'pausado de verdade'); press('start'); ok(painel() is None,'Start continua')
    # saque: a bola espera na frente e o gatilho lança
    s=t.e("""()=>{for(let k=0;k<30;k++){__teste.comecar({mode:'treino'});for(let i=0;i<120;i++){__teste.tick(1/60,false);if(__teste.sim.ball.posse===0)break}if(__teste.sim.ball.posse===0){for(let i=0;i<30;i++)__teste.tick(1/60,false);const b=__teste.sim.ball,p=__teste.sim.people[0],d=Math.hypot(b.x-p.x,b.z-p.z),e=b.posse;P.hit=1<<13;for(let i=0;i<6;i++)__teste.tick(1/60,false);return [e,+d.toFixed(2),b.posse,b.on]}}return 0}""")
    ok(s and s[0]==0 and 1.4<s[1]<2.8 and s[2]!=0 and s[3],f'a bola espera na minha frente e RT lança {s}',s)
    t.e('P.vib=[]'); hits=t.e("""()=>{let n=0;const s=()=>__teste.sim;while(n++<12000&&s().people[0].blocks<30&&!s().over){const b=s().ball,q=s().people[0];if(b.on&&b.target==0&&s().eta(q)<.15&&q.block<=0)P.hit=1<<13;__teste.tick(1/60,false)}return s().people[0].blocks}"""); ok(hits>=30,f'{hits} rebatidas só com o gatilho RT'); v=t.e('P.vib'); ok(len(v)>=30 and all(q[2]==3 for q in v),f'vibra o celular e o controle em cada rebatida ({len(v)})',v[:3])
    t.e("()=>{let n=0;while(n++<9000&&!__teste.panel)__teste.tick(1/60,false)}"); tick(2); ok(painel()=='final' and foco()=='Play again','fim de jogo sem defender',foco()); press('a'); ok(painel() is None and t.e('__teste.sim.time')<1,'A recomeça na hora'); ok(not t.err,'sem erros na página',t.err[:4]); print('RESULTADO',ruim[0] and f'{ruim[0]} falhas' or 'tudo passou')
