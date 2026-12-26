# As cinco voltas e as cinco quedas de cada papel, feitas num celular e vistas por outro ao mesmo tempo (o segundo no modo de celular fraco). uso: python test/cenas.py ESTILO [fotos]
import sys,time; sys.path.insert(0,'test'); from base import *
E=sys.argv[1] if len(sys.argv)>1 else 'selva'; F=len(sys.argv)>2; sv=servidor(9021); falhou=[]
def ok(c,m,x=''): print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else str(x)[:400],flush=True); c or falhou.append(m)
ANDA=";setTimeout(function f(){if(window.__teste&&!window.dorme){const n=performance.now(),d=Math.min(.05,(n-(window.u||n))/1000);window.u=n;try{__teste.tick(d,false)}catch(e){console.error(String(e.stack))}}setTimeout(f,16)},50);"
QU=[[2,6,7,8,9],[0,1,3,4,5]]
with sync_playwright() as p:
    b=navegador(p); L=lambda nome,q: Tela(b,dict(estilo=E,viu=1,nome=nome,gfx='auto',qv=6,q=q,learned=9,top=50),nova=dict(codigo=9,versao='8.0',online=dict(servidores=[dict(url='ws://127.0.0.1:9021',ritmo=10)],sala='teste/2/s1')),tam=(480,240),escala=1,extra=ANDA)
    def ate(t,js,s=20):
        fim=time.time()+s
        while time.time()<fim:
            v=t.e(js)
            if v: return v
            t.g.wait_for_timeout(60)
        return None
    A,B,C=L('Ana',2),L('Bia',5),L('Caio',2)
    for t in(A,B,C): t.e("()=>{__teste.som({sound:false,music:false});__teste.destino=1}"); t.g.click('[data-vai=online]'); ate(t,"__teste.online.estado==='porta'"); t.g.click('#bentrar')
    ok(ate(C,"__teste.online.estado==='dentro'&&!__teste.sim.people[0].fora&&__teste.sim.people.filter(p=>!p.bot).length===3",60),'as três na rodada'); ia=A.e('__teste.store.eu')
    for t in(A,B,C): t.e("(()=>{setInterval(()=>{for(const p of __teste.sim.people)if(p.alive&&!window.cai)p.lives=9},50)})()")
    for t in(A,B):
        t.e("window.cai=1")
        for k in range(12):
            t.e("(()=>{const s=__teste.sim,p=s.people[0];if(p.alive){p.lives=1;s.hit(p)}})()")
            if ate(t,"!__teste.sim.people[0].alive",2): break
        ok(ate(t,"!!__teste.passeio.eu",10),'está fora da arena')
        t.e("__teste.passeio.eu.nasce=99"); t.e("window.cai=0")
    ok(ate(A,"__teste.passeio.eu.modo===0",5) and ate(B,"__teste.passeio.eu.modo===0",5),'as duas andando')
    PERTO=f"""()=>{{const T=__teste,w=T.passeio.eu,o=T.passeio.de('{ia}'),M=T.mundo();if(!o)return;const r=Math.hypot(o.x,o.z)||1;let q=5;for(let k=0;k<24;k++){{const a=k*.2618,x=o.x+Math.sin(a)*q,z=o.z+Math.cos(a)*q;if(Math.hypot(x,z)<75&&Math.hypot(x,z)>25&&M.solido.empurra({{x,y:M.terreno.altura(x,z),z}},.6)<.01){{w.x=x;w.z=z;break}}}}w.y=M.solido.chao(w.x,60,w.z).h;w.modo=0;T.vista.x=w.x;T.vista.y=w.y+1.6;T.vista.z=w.z;T.vista.yaw=Math.atan2(o.x-w.x,o.z-w.z);T.vista.pitch=.1}}"""
    for papel in(1,0):
        for c in range(5):
            m=('zumbi','vivo')[papel]; A.e("([p,c])=>{const T=__teste,w=T.passeio.eu;T.passeio.forca={volta:c};T.passeio.sai('eu');T.destino=p;T.passeio.comeca(w.x,w.z,p)}",[papel,c])
            v=ate(B,f"(()=>{{const w=__teste.passeio.de('{ia}');return w&&w.modo===4&&w.papel==={papel}&&w.cena==={c}&&w.nasce>.2&&1}})()",5); ok(v,f'{m}, volta {c}: o outro celular vê a mesma cena',B.e(f"(()=>{{const w=__teste.passeio.de('{ia}');return w&&[w.modo,w.papel,w.cena,w.nasce]}})()")); B.e(PERTO)
            if F:
                for q in(2.2,3.6,4.8): ate(B,f"(__teste.passeio.de('{ia}')||{{nasce:99}}).nasce>{q}",6); B.foto(f'/tmp/cn_{E}_v{papel}{c}_{int(q*10)}.png')
            ok(ate(A,"__teste.passeio.eu.modo===0",12),f'{m}, volta {c}: levanta e anda'); a=A.e("(()=>{const w=__teste.passeio.eu,M=__teste.mundo();return [w.x,w.z,w.y-M.solido.chao(w.x,w.y+1,w.z).h,w.papel]})()"); ok(abs(a[2])<.3 and a[3]==papel,'de pé no chão',a)
            v=ate(B,f"(()=>{{const w=__teste.passeio.de('{ia}');return w&&w.modo===0&&Math.hypot(w.x-({a[0]}),w.z-({a[1]}))<.6}})()",4); ok(v,'no mesmo lugar para os dois')
        for k in QU[papel]:
            A.e("k=>{const T=__teste,w=T.passeio.eu,M=T.mundo(),a=2.1;T.passeio.forca={queda:k};w.x=Math.sin(a)*(M.raio-.2);w.z=Math.cos(a)*(M.raio-.2);w.y=M.solido.chao(w.x,60,w.z).h;w.modo=1;w.vy=3;w.vx=Math.sin(a)*9;w.vz=Math.cos(a)*9;const r=T.input.read.bind(T.input);window.lida=window.lida||r;T.vista.yaw=a;T.input.read=d=>{const c=window.lida(d);if(w.modo!==7)c.y=-1;return c}}",k)
            ok(ate(A,"__teste.passeio.eu.modo===7",4),f'{m}, queda {k}: passou da beira'); A.e("()=>{__teste.input.read=window.lida}"); v=ate(B,f"(()=>{{const w=__teste.passeio.de('{ia}');return w&&w.modo===7&&w.fim&&w.fim.k==={k}}})()",4); ok(v,f'{m}, queda {k}: o outro celular vê a mesma',B.e(f"(()=>{{const w=__teste.passeio.de('{ia}');return w&&[w.modo,w.fim&&w.fim.k]}})()"))
            if F:
                B.e(f"()=>{{const T=__teste,w=T.passeio.eu,M=T.mundo(),a=2.1+.13;w.x=Math.sin(a)*(M.raio-1);w.z=Math.cos(a)*(M.raio-1);w.y=M.solido.chao(w.x,60,w.z).h;w.modo=0;const o=T.passeio.de('{ia}');T.vista.x=w.x;T.vista.y=w.y+1.6;T.vista.z=w.z;T.vista.yaw=Math.atan2(Math.sin(2.1)*85-w.x,Math.cos(2.1)*85-w.z);T.vista.pitch=.25}}")
                for q in(1.6,2.4,3.4): ate(B,f"((__teste.passeio.de('{ia}')||{{}}).fim||{{t:99}}).t>{q}",5); B.foto(f'/tmp/cn_{E}_q{papel}{k}_{int(q*10)}.png')
            ok(ate(A,"__teste.passeio.eu.modo===0",10),f'{m}, queda {k}: volta para o mapa'); a=A.e("(()=>{const w=__teste.passeio.eu,M=__teste.mundo();return [w.x,w.z,w.y-M.solido.chao(w.x,w.y+1,w.z).h,Math.hypot(w.x,w.z)]})()"); ok(abs(a[2])<.4 and 24<a[3]<73,'de pé dentro do mapa',a)
            v=ate(B,f"(()=>{{const w=__teste.passeio.de('{ia}');return w&&w.modo===0&&Math.hypot(w.x-({a[0]}),w.z-({a[1]}))<.8}})()",4); ok(v,'no mesmo lugar para os dois')
    # pular
    for papel in(1,0):
        A.e("p=>{const T=__teste,w=T.passeio.eu;T.passeio.forca={volta:2};T.passeio.sai('eu');T.passeio.comeca(w.x,w.z,p)}",papel); A.g.wait_for_timeout(1500); A.e("()=>{__teste.input.tap.jump=true}"); ok(ate(A,"__teste.passeio.eu.modo===0",2.5),'dá para pular a cena',A.e('[__teste.passeio.eu.modo,__teste.passeio.eu.nasce]'))
    er=[t.err for t in(A,B,C) if t.err]; ok(not er,'sem erros',er); print('RESULTADO','tudo passou' if not falhou else falhou)
