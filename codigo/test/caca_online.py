# A caçada entre dois aparelhos: um vivo e um zumbi na mesma sala, cada um no seu celular. uso: python test/caca_online.py
import sys,time; sys.path.insert(0,'/home/claude/jogo/test'); from base import *
sv=servidor(9013); falhou=[]
def ok(c,m,x=''): print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else x,flush=True); c or falhou.append(m)
ANDA=";setTimeout(function f(){if(window.__teste&&!window.dorme){const n=performance.now(),d=Math.min(.05,(n-(window.u||n))/1000);window.u=n;try{__teste.tick(d,false)}catch(e){console.error(String(e.stack))}}setTimeout(f,16)},50);"
with sync_playwright() as p:
    b=navegador(p); L=lambda nome,e: Tela(b,dict(estilo=e,viu=1,nome=nome,gfx='baixo',learned=9,top=50),nova=dict(codigo=9,versao='8.0',online=dict(servidores=[dict(url='ws://127.0.0.1:9013',ritmo=10)],sala='teste/2/s1')),tam=(480,220),escala=1,extra=ANDA)
    def ate(t,js,s=20):
        fim=time.time()+s
        while time.time()<fim:
            v=t.e(js)
            if v: return v
            t.g.wait_for_timeout(60)
        return None
    A,B,C=L('Ana','selva'),L('Bia','ruinas'),L('Caio','selva')
    for t,papel in((A,1),(B,0),(C,0)): t.e("p=>{__teste.destino=p}",papel); t.g.click('[data-vai=online]'); ate(t,"__teste.online.estado==='porta'"); t.g.click('#bentrar')
    ok(ate(C,"__teste.online.estado==='dentro'&&!__teste.sim.people[0].fora&&__teste.sim.people.filter(p=>!p.bot).length===3",60),'as três na rodada'); ia,ib=A.e('__teste.store.eu'),B.e('__teste.store.eu'); C.e('__teste.piloto(true)')
    # ninguém pode acabar a rodada durante a prova: quem está na arena fica com muitas vidas
    for t in(A,B,C): t.e("(()=>{const s=__teste.sim;setInterval(()=>{for(const p of __teste.sim.people)if(p.alive&&(p.bot&&!window.mortal||!p.i0&&window.eterno&&p===__teste.sim.people[0]))p.lives=9},50)})()")
    C.e("window.eterno=1")
    for t in(A,B):
        for k in range(12):
            t.e("(()=>{const s=__teste.sim,p=s.people[0];if(p.alive){p.lives=1;s.ball.target=0}})()")
            if ate(t,"!__teste.sim.people[0].alive",6): break
    ok(ate(A,"__teste.passeio.eu&&__teste.passeio.eu.papel===1",10) and ate(B,"__teste.passeio.eu&&__teste.passeio.eu.papel===0",10),'uma volta à vida, a outra vira zumbi')
    for t in(A,B): t.e("(()=>{const w=__teste.passeio.eu;w.nasce=99})()")
    ok(ate(B,f"(()=>{{const w=__teste.passeio.de('{ia}');return w&&w.papel===1&&w.modo===0}})()",8),'Bia vê que Ana está viva'); ok(ate(A,f"(()=>{{const w=__teste.passeio.de('{ib}');return w&&w.papel===0}})()",8),'Ana vê que Bia é zumbi')
    enc="""([id,d])=>{const T=__teste,w=T.passeio.eu,o=T.passeio.de(id);w.inv=0;w.tonto=0;w.tAtq=9;w.tEmp=9;if(!o)return false;w.x=o.x+d;w.z=o.z;w.y=T.mundo().solido.chao(w.x,o.y+2,w.z).h;w.modo=0;w.yaw=Math.atan2(-d,0);return true}"""
    def morde(n): 
        for k in range(6):
            B.e(enc,[ia,1.3]); B.g.wait_for_timeout(350); B.e("__teste.dep.golpe()"); v=ate(A,f"__teste.passeio.eu.cor<={2-n}",2)
            if v: return True
        return False
    ok(morde(1),'o golpe de Bia tira um coração de Ana, do outro lado da rede',A.e("__teste.passeio.eu.cor")); ok(ate(B,f"__teste.passeio.de('{ia}').cor===1",4),'Bia vê o coração que falta'); ok(ate(B,"/Hit/.test(document.querySelector('#aviso').textContent)",3),'Bia recebe o aviso do acerto')
    # empurrão
    A.e("__teste.passeio.eu.inv=0"); r=False
    for k in range(5):
        A.e(enc,[ib,1.3]); A.g.wait_for_timeout(300); A.e("(()=>{const w=__teste.passeio.eu;w.tEmp=99;__teste.dep.golpe()})()"); r=ate(B,"__teste.passeio.eu.tonto>0",1.5)
        if r: break
    ok(r,'o empurrão de Ana derruba Bia no outro celular'); B.g.wait_for_timeout(1800); A.e("__teste.passeio.eu.inv=0")
    ok(morde(2),'o segundo golpe transforma Ana em zumbi',A.e("[__teste.passeio.eu.cor,__teste.passeio.eu.papel]")); ok(ate(B,f"__teste.passeio.de('{ia}').papel===0",4) and ate(C,f"__teste.passeio.de('{ia}')&&__teste.passeio.de('{ia}').papel===0",4),'todo mundo vê'); ok(B.e("__teste.passeio.eu.infecta")>=1,'conta para Bia',B.e("__teste.passeio.eu.infecta"))
    # rodada seguinte: Ana cai e depois um bot; ele entra na caçada, movido pelo anfitrião, e os outros celulares o veem
    C.e("window.eterno=0;window.mortal=1;__teste.piloto(false)"); ok(ate(A,"__teste.sim.people[0].alive&&!__teste.passeio.eu",150),'na rodada seguinte todo mundo volta inteiro')
    for t in(A,B,C): t.e("window.mortal=1;window.eterno=1")
    A.e("window.eterno=0"); h=next(t for t in(A,B,C) if t.e("__teste.online.sala.mando")); CAI="k=>{const s=__teste.sim,p=s.people[k];if(p&&p.alive){p.lives=1;p.block=0;p.rest=1;s.ball.target=k}}"
    for k in range(15):
        A.e(CAI,0)
        if ate(A,"!__teste.sim.people[0].alive",5): break
    n=h.e("(()=>{const p=__teste.sim.people.find(p=>p.bot&&p.alive);return p?p.net:''})()"); ok(n,'tem um bot na rodada')
    for k in range(20):
        h.e("n=>{const s=__teste.sim,k=s.people.findIndex(p=>p.net===n),p=s.people[k];if(p&&p.alive){p.lives=1;p.block=0;p.rest=3;p.remoto=false;s.ball.target=k}}",n)
        if ate(h,f"!!__teste.passeio.de('{n}')",3): break
    ok(ate(h,f"!!__teste.passeio.de('{n}')",3),'o bot que caiu entra na caçada'); o=C if h is not C else B; ok(ate(o,f"!!__teste.passeio.de('{n}')",8),'e os outros celulares também o veem'); x=h.e(f"(()=>{{const w=__teste.passeio.de('{n}');return w&&[w.x,w.z,w.papel]}})()"); y=o.e(f"(()=>{{const w=__teste.passeio.de('{n}');return w&&[w.x,w.z,w.papel]}})()"); ok(x and y and abs(x[0]-y[0])<3 and abs(x[1]-y[1])<3 and x[2]==y[2],'no mesmo lugar e com o mesmo papel',[x,y])
    er=[t.err for t in(A,B,C) if t.err]; ok(not er,'sem erros',er); print('RESULTADO','tudo passou' if not falhou else falhou)
