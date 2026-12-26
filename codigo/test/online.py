# Duas e três telas do jogo na mesma sala, por um servidor de verdade (local): entrar, jogar, assistir, sair, cair, versão antiga e som próprio.
import sys,time; sys.path.insert(0,'test'); from base import *
sv=servidor(9002); falhou=[]
def ok(c,m,x=''): print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else x,flush=True); c or falhou.append(m)
ANDA=";setTimeout(function f(){if(window.__teste&&!window.dorme){const n=performance.now(),d=Math.min(.05,(n-(window.u||n))/1000);window.u=n;try{__teste.tick(d,false)}catch(e){console.error(String(e.stack))}}setTimeout(f,16)},50);"
S="(()=>{const o=__teste.online,s=__teste.sim,S=o.sala;return {e:o.estado,painel:__teste.panel,jogo:__teste.estado,fase:S&&S.fase,manda:!!S&&S.mando,gente:S?S.dentro:0,r:S&&S.rod?S.rod.r:0,h:s.hits,vivos:s.people.filter(p=>p.alive).length,n:s.people.filter(p=>!p.fora).length,bots:s.people.filter(p=>p.bot).length,f:s.flight,eu:s.people[0].alive,fora:s.people[0].fora,on:__teste.store.on}})()"
with sync_playwright() as p:
    b=navegador(p); L=lambda nome,**k: Tela(b,dict(estilo='selva' if nome!='Bia' else 'ruinas',viu=1,nome=nome,gfx='baixo',cps=True,**k),nova=dict(codigo=5,versao='4.0',online=dict(servidores=[dict(url='ws://127.0.0.1:9002',ritmo=10)],sala='teste/1/s1')),tam=(640,300),escala=1,extra=ANDA)
    def ate(t,f,s=20):
        fim=time.time()+s
        while time.time()<fim:
            v=t.e(S)
            if f(v): return v
            t.g.wait_for_timeout(120)
        return None
    A=L('Ana',meuSom=False,somTodos=True); A.g.click('[data-vai=online]'); v=ate(A,lambda v:v['e']=='porta'); ok(v,'acha o servidor',A.e(S)); A.g.click('#bentrar'); ok(ate(A,lambda v:v['e']=='dentro' and v['n']==4 and v['bots']==3,12),'sozinha, começa com 3 bots',A.e(S))
    ok(ate(A,lambda v:v['h']>1,40),'a bola anda e volta',A.e(S)); A.foto('/tmp/o0.png')
    B=L('Bia',somTodos=True); B.g.click('[data-vai=online]'); v=ate(B,lambda v:v['e']=='porta' and v['gente']==1); ok(v,'antes de entrar já vê 1 pessoa',B.e(S)); B.foto('/tmp/o1.png'); B.g.click('#bentrar'); v=ate(B,lambda v:v['e']=='dentro' and v['fase']=='jogo' and not v['fora'] and v['bots']==2,25); a=A.e(S); ok(v and a['r']==v['r'],'as duas na mesma rodada, com 2 bots',[a,B.e(S)])
    ok(B.e("[...document.querySelectorAll('#etiquetas b')].map(x=>x.textContent)").count('Ana')==1,'apelido em cima da cabeça'); A.e('__teste.piloto(true)'); B.e('__teste.piloto(true)'); time.sleep(6); ok(ate(B,lambda v:v['h']>4,40),'rebatidas chegam',B.e(S)); a,bb=A.e(S),B.e(S); ok(abs(a['f']-bb['f'])<=1 and a['vivos']==bb['vivos'],'as duas veem a mesma partida',[a,bb]); A.foto('/tmp/o2.png'); B.foto('/tmp/o3.png')
    pos=lambda t,k:t.e("n=>{const s=__teste.sim,p=s.people.find(p=>p.net===n);return [p.x,p.z]}",k); ia=A.e('__teste.store.eu'); q,w=pos(A,ia),pos(B,ia); ok(((q[0]-w[0])**2+(q[1]-w[1])**2)**.5<2.5,'posição da outra pessoa confere',[q,w])
    A.e("(()=>{const o=__teste.online;o.som=btoa('x'.repeat(5000));__teste.store.meuSom=true;o.compartilha()})()"); 
    A.e('__teste.piloto(false)'); v=ate(A,lambda v:not v['eu'] and v['fase']=='jogo',90); ok(v,'quem perde as vidas continua assistindo',A.e(S)); time.sleep(2.2); A.foto('/tmp/o4.png'); ok(ate(A,lambda v:v['on']['m']>=2,5),'mortes contadas',A.e(S))
    v=ate(B,lambda v:v['fase']=='intervalo',170); ok(v,'a rodada acaba',B.e(S)); time.sleep(3); a,bb=A.e(S),B.e(S); ok(a['on']['d']+a['on']['v']==1 and bb['on']['v']+bb['on']['d']==1,'vitória ou derrota contada',[a['on'],bb['on']]); B.foto('/tmp/o5.png'); r=bb['r']; v=ate(B,lambda v:v['fase']=='jogo' and v['r']!=r,15); ok(v and v['painel'] is None,'a próxima rodada começa sozinha',B.e(S))
    A.c.close(); v=ate(B,lambda v:v['gente']==1 and v['manda'],20); ok(v,'a anfitriã caiu e a outra assumiu',B.e(S)); ok(ate(B,lambda v:v['fase']=='jogo' and v['h']>0,40),'a partida segue',B.e(S))
    B.e('window.dorme=1;pausar()'); time.sleep(7); B.e('window.dorme=0;retomar()'); ok(ate(B,lambda v:v['e']=='dentro',25),'voltou do fundo e entrou de novo',B.e(S))
    if B.e('__teste.panel') is None: B.e('__teste.input.tap.pause=true')
    ate(B,lambda v:v['painel'] in('pausa','sala')); t0=B.e('__teste.sim.time'); time.sleep(1); ok(B.e('__teste.sim.time')>t0 or B.e(S)['fase']!='jogo','no online o menu não para a partida'); B.g.click('#bsair' if B.e('__teste.panel')=='pausa' else '[data-vai=sairSala]'); ok(ate(B,lambda v:v['e']=='fora' and v['painel']=='menu'),'sai para o menu',B.e(S)); B.g.click('[data-vai=treino]'); time.sleep(1.5); ok(B.e('__teste.sim.mode')=='treino' and B.e('__teste.sim.time')>0,'offline continua normal')
    V=Tela(b,dict(estilo='selva',viu=1),codigo=5,nova=dict(codigo=6,versao='4.1',novidades='Coisas novas.'),tam=(640,300),escala=1,extra=ANDA); V.g.click('[data-vai=online]'); ok(ate(V,lambda v:v['painel']=='novidade',6) and '4.1' in V.e("document.querySelector('#ntexto').textContent") and V.e('__teste.online.fio===null'),'versão antiga não entra e vê o aviso'); V.foto('/tmp/o6.png'); V.g.click('#novidade [data-vai=atualizarJa]'); ok(V.e('P.atualizou')==1,'o aviso leva ao Atualizar'); V.g.click('[data-vai=arena]'); V.g.click('[data-vai=jogarArena]'); time.sleep(.5); ok(V.e('__teste.sim.mode')=='arena','sem atualizar, o resto funciona')
    X=Tela(b,dict(estilo='selva',viu=1),nova=False,tam=(640,300),escala=1,extra=ANDA); X.g.click('[data-vai=online]'); ok(ate(X,lambda v:v['e']=='semrede',6),'sem internet avisa',X.e(S)); X.foto('/tmp/o7.png')
    print('erros:',[t.err for t in(B,V,X) if t.err]); print('RESULTADO','tudo passou' if not falhou else falhou)
