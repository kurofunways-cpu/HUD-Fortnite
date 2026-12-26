# Quem cai: o primeiro vira zumbi, os outros vivem, e só o dono escolhe. A tela de escolha aguenta quem está apertando sem parar. E o corpo fica na arena.
# antes: suba o servidor (servidor/README.md) e passe a porta: python test/escolha.py 8787 ESTILO
import sys,time,os; sys.path.insert(0,'test'); import base; from base import *
P=sys.argv[1]; E=sys.argv[2] if len(sys.argv)>2 else 'selva'; falhou=[]
if os.environ.get('WWW'): base.WWW='file://'+os.environ['WWW']+'/index.html'
def ok(c,m,x=''): print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else str(x)[:500],flush=True); c or falhou.append(m)
ANDA=";setTimeout(function f(){if(window.__teste&&!window.dorme){const n=performance.now(),d=Math.min(.05,(n-(window.u||n))/1000);window.u=n;try{__teste.tick(d,false)}catch(e){console.error(String(e.stack))}}setTimeout(f,16)},50);"
def ate(t,js,s=20):
    fim=time.time()+s
    while time.time()<fim:
        v=t.e(js)
        if v: return v
        t.g.wait_for_timeout(60)
    return None
cai="()=>{const s=__teste.sim,p=s.people[0];p.lives=1;s.hit(p)}"; T='__teste.'
with sync_playwright() as p:
    b=navegador(p); L=lambda nome,**k: Tela(b,dict(estilo=E,viu=1,gfx='auto',qv=6,q=4,learned=9,idioma='en',**k),nova=dict(codigo=9,versao='8.0',online=dict(servidor=f'http://127.0.0.1:{P}')),tam=(800,360),escala=1,extra=ANDA)
    def conta(t,nome): t.g.click('[data-vai=online]'); ate(t,"__teste.panel==='conta'"); t.g.fill('#cnome',nome); t.g.fill('#csenha','prova-'+nome); t.g.click('#bcriar'); return ate(t,"__teste.online.estado==='porta'",20)
    K,A,B=L('Kuro'),L('Ana'),L('Bia')
    for t,n in((K,'Kuro'),(A,'Ana'),(B,'Bia')): ok(conta(t,n),'conta '+n); t.g.click('#bentrar'); ate(t,"__teste.online.estado==='dentro'",25)
    dentro=lambda: all(ate(t,"__teste.sim.mode==='online'&&__teste.sim.people.filter(p=>!p.bot&&!p.fora).length===3&&__teste.sim.people[0].alive&&__teste.online.sala.fase==='jogo'",40) for t in(K,A,B)); ok(dentro(),'os três na mesma rodada')
    # a primeira a cair vira zumbi, sem perguntar; a segunda vive
    A.e('delete __teste.destino'); A.e(cai); ok(ate(A,"__teste.passeio.eu",8) and A.e('__teste.passeio.eu.papel')==0,'a primeira a cair vira zumbi',A.e('__teste.passeio.eu&&__teste.passeio.eu.papel')); ok(A.e("document.querySelector('#escolha').hidden"),'sem tela de escolha para quem não é o dono'); print('  aviso:',A.e("document.querySelector('#dica').textContent"))
    n=A.e("(()=>{let n=0;__teste.scene.traverse(o=>{if(o.isSkinnedMesh&&o.visible)n++});return n})()"); ok(ate(K,"__teste.passeio.gente.size>0",6),'os outros veem'); K.g.wait_for_timeout(2500)
    corpo="(()=>{const s=__teste.sim,c=__teste.corpos;return c.map(q=>[+q.p.x.toFixed(1),+q.p.z.toFixed(1),q.q.root.visible,Math.hypot(q.p.x,q.p.z)<22.5])})()"; v=[t.e(corpo) for t in(K,A,B)]; ok(all(len(c)==1 and c[0][2] and c[0][3] for c in v),'o corpo ficou na arena nos três',v)
    B.e('delete __teste.destino'); B.e(cai); ok(ate(B,"__teste.passeio.eu",8) and B.e('__teste.passeio.eu.papel')==1,'a segunda volta à vida',B.e('__teste.passeio.eu&&__teste.passeio.eu.papel'))
    # o dono, apertando sem parar o botão de defender (no toque)
    novaRodada=lambda: (K.e("__teste.online.sala.ordena('f')"),K.g.wait_for_timeout(1500),dentro())[-1]; ok(novaRodada(),'o dono acaba a rodada e começa outra'); ok(all(t.e('__teste.corpos.length')==0 for t in(K,A,B)),'na rodada nova os corpos somem')
    x,y=K.e("(()=>{const r=document.querySelector('#bbloqueio').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"); K.e('delete __teste.destino'); K.e(cai); t0=time.time(); viu=0; saiu=None
    while time.time()-t0<5.2:
        K.g.touchscreen.tap(x,y); K.g.wait_for_timeout(70)
        if os.environ.get('VE'): print(K.e("[+__teste.sim.people[0].gone.toFixed(1),__teste.sim.people[0].alive,__teste.sim.people[0].retorno,!!__teste.sim.over,__teste.online.sala.fase,__teste.panel,__teste.dep.escolhendo,__teste.online.dono]"))
        if K.e("(()=>{const e=document.querySelector('#bvida');return e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'})()"): viu=viu or time.time()-t0
        if K.e('!!__teste.passeio.eu'): saiu=time.time()-t0; break
    ok(viu and not saiu,'a tela aparece para o dono e espera, mesmo apertando sem parar',[viu,saiu,K.e('__teste.dep.papel')]); K.foto(f'/tmp/esc_{E}.png'); [(print(K.e("[__teste.dep.escolhendo,__teste.dep.papel,document.querySelector('#escolha').hidden,document.querySelector('#jogo').hidden,document.querySelector('#jogo').className,document.querySelector('#bvida').getClientRects().length,__teste.panel,__teste.online.sala.fase,__teste.sim.people[0].gone]")),K.g.wait_for_timeout(100)) for _ in range(6 if os.environ.get('VE') else 0)]; K.g.wait_for_timeout(600); K.g.click('#bvida'); ok(ate(K,"__teste.passeio.eu&&__teste.passeio.eu.papel===1",4),'e escolhe com um toque',K.e('__teste.passeio.eu&&__teste.passeio.eu.papel'))
    # agora no controle
    ok(novaRodada(),'mais uma rodada'); K.e("P.on=1;P.hit=0"); K.g.wait_for_timeout(300); K.e('delete __teste.destino'); K.e(cai); t0=time.time(); viu=0; saiu=None
    while time.time()-t0<5.2:
        K.e("P.hit|=1<<2"); K.g.wait_for_timeout(90)
        if K.e("(()=>{const e=document.querySelector('#bvida');return e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'})()"): viu=viu or time.time()-t0
        if K.e('!!__teste.passeio.eu'): saiu=time.time()-t0; break
    ok(viu and not saiu,'no controle também espera',[viu,saiu,K.e('__teste.dep.papel')]); K.g.wait_for_timeout(800); K.e("P.ax=[1,0,0,0]"); K.g.wait_for_timeout(200); K.e("P.ax=[0,0,0,0]"); K.g.wait_for_timeout(200); K.e("P.hit|=1"); ok(ate(K,"__teste.passeio.eu&&__teste.passeio.eu.papel===1",4) is None and K.e("__teste.passeio.eu&&__teste.passeio.eu.papel")==0,'analógico para o lado e A: zumbi',K.e('[__teste.passeio.eu&&__teste.passeio.eu.papel,__teste.dep.escolhendo]'))
    A.e('delete __teste.destino'); A.e(cai); ok(ate(A,"__teste.passeio.eu&&__teste.passeio.eu.papel===1",8),'já tem zumbi: a próxima vive')
    # o dono escolheu viver: quem cai depois vira o zumbi
    ok(novaRodada(),'mais uma rodada'); K.e('__teste.destino=1'); K.e(cai); ate(K,'__teste.passeio.eu',8); B.g.wait_for_timeout(1500); B.e(cai); ok(ate(B,"__teste.passeio.eu",8) and B.e('__teste.passeio.eu.papel')==0,'o dono escolheu viver: o próximo vira zumbi',B.e('__teste.passeio.eu&&__teste.passeio.eu.papel'))
    print('erros:',[t.err for t in(K,A,B) if t.err]); print('RESULTADO','tudo passou' if not falhou else falhou)
