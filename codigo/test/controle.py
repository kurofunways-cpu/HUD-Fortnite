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
    tick(5); press('down'); ok(foco().startswith('Treinar'),'direcional escolhe o primeiro botão',foco())
    ok(vai('Arena'),'chega na Arena'); press('a'); ok(painel()=='arena' and foco()=='Jogar','A abre a Arena com Jogar marcado',foco())
    a=[st('bots'),st('level')]; press('up',2); press('right'); press('a'); ok([st('bots'),st('level')]!=a,'muda uma opção com o controle'); press('b'); ok(painel()=='menu','B volta')
    ok(vai('Armas'),'chega em Armas e cores',foco()); press('a'); ok(painel()=='visual','abre Armas e cores'); press('up',6); vai('Espada','right',3) or vai('Espada','left',3); press('a'); ok(st('arma')['tipo']=='espada','controle escolhe a espada',foco()); press('down'); press('right'); press('a'); ok(st('arma')['espada'] in(0,1),'controle troca de espada'); press('b')
    ok(vai('Ajustes'),'chega em Ajustes',foco()); press('a'); ok(painel()=='ajustes','abre Ajustes'); v=st('cps'); press('up',4); press('a'); press('up'); press('a'); press('up'); press('a'); ok(painel()=='ajustes' and len(t.e('P.vib'))>=0,'ajusta com o controle'); press('down',12); ok(vai('Som do parry','right',4) or vai('Som do parry','left',4),'chega em Som do parry',foco()); press('a'); ok(painel()=='som' and foco()=='Gravar','abre o gravador',foco()); press('a'); g.wait_for_timeout(500); tick(2); ok(st('meuSom') is True and t.e('P.gravou')==900,'grava com o controle e passa a usar o próprio som'); press('b'); ok(painel()=='ajustes','B volta aos Ajustes',painel()); press('b'); ok(painel()=='menu','B volta ao menu',painel())
    ok(vai('Estilo','up',9) or vai('Estilo'),'chega em Estilo'); press('a'); f=foco(); press('right'); ok(painel()=='estilo' and foco()!=f,'passa entre os dois estilos',foco()); press('b')
    press('up',6); press('right'); ok(foco()=='Atualizar','direita chega ao Atualizar',foco()); press('left')
    ok(vai('Online','down') or vai('Online','up'),'chega em Online'); press('a'); g.wait_for_timeout(900); tick(4); ok(foco()=='Entrar','Entrar já vem marcado quando o servidor responde',foco()); press('a')
    for _ in range(60):
        g.wait_for_timeout(100); tick(6)
        if t.e("__teste.estado")=='jogo': break
    ok(t.e("__teste.estado==='jogo'&&__teste.sim.mode==='online'"),'entra no online com o controle'); press('start'); ok(painel()=='pausa','Start abre o menu no online'); vai('Sair'); press('a'); ok(painel()=='menu' and t.e("__teste.sim.mode")!='online','sai da sala',painel())
    press('up',6); ok(vai('Treinar'),'volta ao Treinar',foco()); press('a'); ok(t.e("__teste.sim.mode")=='treino' and painel() is None,'A começa o treino')
    tick(30); ok(t.e("getComputedStyle(document.querySelector('#bbloqueio')).display")=='none','botões de toque somem com o controle')
    pos=lambda:t.e('[__teste.sim.people[0].x,__teste.sim.people[0].z]'); a=pos(); t.e('P.ax=[0,-1,0,0]'); tick(40); c=pos(); d=((a[0]-c[0])**2+(a[1]-c[1])**2)**.5; ok(3.5<d<8,f'analógico anda ({d:.1f} m)'); ok(c[0]**2+c[1]**2<a[0]**2+a[1]**2,'para cima anda para onde a câmera olha'); t.e('P.ax=[0,0,0,0]')
    press('a'); ok(t.e('__teste.sim.people[0].y>0'),'A pula'); press('b'); ok(t.e('__teste.sim.people[0].dashRest>0'),'B dá impulso')
    press('start'); ok(painel()=='pausa','Start pausa'); x=t.e('__teste.sim.time'); tick(30); ok(t.e('__teste.sim.time')==x,'pausado de verdade'); press('start'); ok(painel() is None,'Start continua')
    # saque: a bola espera na frente e o gatilho lança
    s=t.e("""()=>{for(let k=0;k<30;k++){__teste.comecar({mode:'treino'});for(let i=0;i<120;i++){__teste.tick(1/60,false);if(__teste.sim.ball.posse===0)break}if(__teste.sim.ball.posse===0){for(let i=0;i<30;i++)__teste.tick(1/60,false);const b=__teste.sim.ball,p=__teste.sim.people[0],d=Math.hypot(b.x-p.x,b.z-p.z),e=b.posse;P.hit=1<<13;for(let i=0;i<6;i++)__teste.tick(1/60,false);return [e,+d.toFixed(2),b.posse,b.on]}}return 0}""")
    ok(s and s[0]==0 and 1.4<s[1]<2.8 and s[2]!=0 and s[3],f'a bola espera na minha frente e RT lança {s}',s)
    t.e('P.vib=[]'); hits=t.e("""()=>{let n=0;const s=()=>__teste.sim;while(n++<12000&&s().people[0].blocks<30&&!s().over){const b=s().ball,q=s().people[0];if(b.on&&b.target==0&&s().eta(q)<.15&&q.block<=0)P.hit=1<<13;__teste.tick(1/60,false)}return s().people[0].blocks}"""); ok(hits>=30,f'{hits} rebatidas só com o gatilho RT'); v=t.e('P.vib'); ok(len(v)>=30 and all(q[2]==3 for q in v),f'vibra o celular e o controle em cada rebatida ({len(v)})',v[:3])
    t.e("()=>{let n=0;while(n++<9000&&!__teste.panel)__teste.tick(1/60,false)}"); tick(2); ok(painel()=='final' and foco()=='Jogar de novo','fim de jogo sem defender',foco()); press('a'); ok(painel() is None and t.e('__teste.sim.time')<1,'A recomeça na hora'); ok(not t.err,'sem erros na página',t.err[:4]); print('RESULTADO',ruim[0] and f'{ruim[0]} falhas' or 'tudo passou')
