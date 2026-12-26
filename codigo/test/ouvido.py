# O volume cai com a distância (medido no que sai do alto-falante) e o contador de bots derrubados no online. uso: python test/ouvido.py ESTILO [foto.png]
import sys,time,math; sys.path.insert(0,'test'); from base import *
E=sys.argv[1] if len(sys.argv)>1 else 'selva'; sv=servidor(9031); falhou=[]
def ok(c,m,x=''): print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else str(x)[:400],flush=True); c or falhou.append(m)
ESPIA=""";window.pcm=[];{const c=AudioNode.prototype.connect;AudioNode.prototype.connect=function(n){if(n===this.context.destination&&!window.gr){const g=window.gr=this.context.createScriptProcessor(1024,1,1);g.onaudioprocess=e=>{if(window.grava)for(const v of e.inputBuffer.getChannelData(0))pcm.push(v)};c.call(this,g);c.call(g,this.context.destination)}return c.apply(this,arguments)}};
setTimeout(function f(){if(window.__teste&&!window.dorme){const n=performance.now(),d=Math.min(.05,(n-(window.u||n))/1000);window.u=n;try{window.antes&&antes();__teste.tick(d,false)}catch(e){console.error(String(e.stack))}}setTimeout(f,16)},50);"""
db=lambda v:20*math.log10(max(v,1e-6))
with sync_playwright() as p:
    b=navegador(p); L=lambda nome,**k: Tela(b,dict(estilo=E,viu=1,nome=nome,gfx='baixo',learned=9,top=50,idioma='en',music=False,**k),nova=dict(codigo=9,versao='8.0',online=dict(servidores=[dict(url='ws://127.0.0.1:9031',ritmo=10)],sala='teste/2/s1')),tam=(827,372),escala=1.5,extra=ESPIA)
    def ate(t,js,s=20):
        fim=time.time()+s
        while time.time()<fim:
            v=t.e(js)
            if v: return v
            t.g.wait_for_timeout(60)
        return None
    t=L('Kuro'); e=t.e; w=t.g.wait_for_timeout; t.g.click('#menu [data-vai=ajustes]'); t.g.click('#ajustes [data-vai=voltarAjustes]'); w(1300)
    e("()=>{const T=__teste;T.comecar({mode:'arena',bots:3,level:'facil'});window.D=3;window.antes=()=>{const s=T.sim;s.people.forEach((p,i)=>{p.lives=2;p.x=i===1?0:i?19:0;p.z=i===1?20-D:i?8:20;p.vx=p.vz=0;p.block=0});s.ball.on=false;s.ball.posse=-1;s.ball.wait=9}}"); w(400)
    def mede(ev,d):
        L=[]
        for _ in range(5): e("d=>{window.D=d}",d); w(120); e("()=>{pcm.length=0;window.grava=true}"); e("v=>{const s=__teste.sim,p=s.people[v.who];s.events.push({x:p.x,y:1.2,z:p.z,target:0,hits:1,kind:'reta',speed:12,lives:1,de:-1,...v})}",ev); w(700); L.append(e("()=>{window.grava=false;let s=0;for(const v of pcm)s+=v*v;return Math.sqrt(s/8000)}"))
        return sorted(L)[2]
    for nome,ev in (('a rebatida',dict(type='rebate',who=1)),('quem leva a bola',dict(type='acerto',who=1))):
        v=[db(mede(ev,d)) for d in(2,11,24,40)]; print('  ',nome,[round(x,1) for x in v]); ok(v[0]>v[1]+2 and v[1]>v[2]+2 and v[2]>v[3]+2 and v[0]>v[3]+10,f'{nome}: cada vez mais baixo com a distância',v)
    ok(e("[__teste.volumeDe(0),+__teste.volumeDe(1).toFixed(2)]")[0]==1,'o que é seu continua no volume cheio'); e("()=>{window.antes=null;document.querySelector('#mortos').hidden||console.error('contador fora do online')}")
    ok(e("document.querySelector('#mortos').hidden"),'fora do online não aparece contador')
    # o contador, com duas pessoas na mesma sala
    e("()=>{__teste.input.tap.pause=true}"); w(300); t.g.click('#bsair'); A=t; B=L('Bia',mortos=7)
    for q in(A,B): q.g.click('[data-vai=online]'); ate(q,"__teste.online.estado==='porta'"); q.g.click('#bentrar')
    ok(ate(B,"__teste.online.estado==='dentro'&&!__teste.sim.people[0].fora&&__teste.sim.people.filter(p=>!p.bot).length===2",60) and ate(A,"__teste.sim.people.filter(p=>!p.bot).length===2",30),'as duas na rodada'); n=lambda q:q.e("document.querySelector('#mortos b').textContent"); ok(n(A)=='0 bots' and n(B)=='7 bots' and not A.e("document.querySelector('#mortos').hidden"),'começa do que cada um já tinha',[n(A),n(B)])
    for q in(A,B): q.e("window.antes=()=>{for(const p of __teste.sim.people)if(p.alive)p.lives=Math.max(p.lives,2)}")
    H=next(q for q in(A,B) if q.e('__teste.online.sala.mando')); O=B if H is A else A; h0,o0=int(n(H).split()[0]),int(n(O).split()[0]); io=O.e('__teste.store.eu')
    MATA="([quem,vidas])=>{const s=__teste.sim,b=s.ball,k=s.people.findIndex(p=>p.bot&&p.alive),i=quem?s.people.findIndex(p=>p.net===quem):0;window.antes=null;const q=s.people[k];q.lives=vidas;Object.assign(b,{on:true,posse:-1,from:i,target:k});s.hit(q);return k}"
    H.e(MATA,['',2]); w(700); ok(n(H)==f'{h0} bots','tirar só uma vida ainda não conta',n(H)); H.e(MATA,['',1]); w(900); ok(n(H).split()[0]==str(h0+1),'derrubou um bot: soma um',n(H)); ok(n(O).split()[0]==str(o0),'e não soma para a outra pessoa',n(O))
    ok(H.e('__teste.store.mortos')==h0+1,'fica guardado no celular'); print('   uma só:',n(H)); len(sys.argv)>2 and H.foto(sys.argv[2])
    O.e("()=>{const s=__teste.sim,k=s.people.findIndex(p=>p.bot&&p.alive);window.antes=null;Object.assign(s.ball,{on:true,posse:-1,from:0,target:k,dx:0,dz:1});s.recebeAcerto(k,0,s.flight+1)}"); O.g.wait_for_timeout(700); ok(n(O).split()[0]==str(o0+1),'quem não comanda a sala também soma os seus',n(O))
    er=[q.err for q in(A,B) if q.err]; ok(not er,'sem erros',er); print('RESULTADO','tudo passou' if not falhou else falhou)
