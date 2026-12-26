# Quem sai da rodada anda em volta da arena, e os outros veem. Duas pessoas na mesma sala. uso: python test/passeio.py ESTILO
import sys,time; sys.path.insert(0,'test'); from base import *
E=sys.argv[1] if len(sys.argv)>1 else 'selva'; sv=servidor(9003); falhou=[]
def ok(c,m,x=''): print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else x,flush=True); c or falhou.append(m)
ANDA=";setTimeout(function f(){if(window.__teste&&!window.dorme){const n=performance.now(),d=Math.min(.05,(n-(window.u||n))/1000);window.u=n;try{__teste.tick(d,false)}catch(e){console.error(String(e.stack))}}setTimeout(f,16)},50);"
W="(()=>{const w=__teste.passeio.eu,s=__teste.sim;return w&&{x:w.x,y:w.y,z:w.z,r:Math.hypot(w.x,w.z),chao:__teste.passeio.chao.altura(w.x,w.z),livre:__teste.passeio.chao.passa(w.x,w.z),vivo:s.people[0].alive}})()"
with sync_playwright() as p:
    b=navegador(p); L=lambda nome,e: Tela(b,dict(estilo=e,viu=1,nome=nome,gfx='auto',qv=6,q=2,learned=9,top=50),nova=dict(codigo=7,versao='6.0',online=dict(servidores=[dict(url='ws://127.0.0.1:9003',ritmo=10)],sala='teste/2/s1')),tam=(800,360),escala=1.5,extra=ANDA)
    def ate(t,js,s=20):
        fim=time.time()+s
        while time.time()<fim:
            v=t.e(js)
            if v: return v
            t.g.wait_for_timeout(100)
        return None
    A,B=L('Ana',E),L('Bia',E)
    for t in(A,B): t.g.click('[data-vai=online]'); ate(t,"__teste.online.estado==='porta'"); t.g.click('#bentrar')
    ok(ate(B,"__teste.online.estado==='dentro'&&!__teste.sim.people[0].fora&&__teste.sim.people.filter(p=>!p.bot).length===2",40),'as duas na rodada'); B.e('__teste.piloto(true)')
    # Ana perde de propósito
    A.e("__teste.sim.people[0].lives=1;__teste.sim.ball.target=0"); ok(ate(A,"!__teste.sim.people[0].alive",60),'Ana saiu da rodada'); w=ate(A,W,8); ok(w and w['r']>22.5 and w['livre'],'aparece do lado de fora',w); A.g.wait_for_timeout(700); A.foto('/tmp/v0.png'); ok('eye' in A.e("document.querySelector('#dica').textContent"),'a dica explica',A.e("document.querySelector('#dica').textContent")); ok(A.e("getComputedStyle(document.querySelector('.olho')).display")=='block','o botão grande vira olho')
    # anda para todo lado: nunca entra na arena nem atravessa parede, e acompanha a altura do chão
    r=A.e("""async()=>{const T=__teste,P=T.passeio;const pp=T.online.passo;T.online.passo=()=>{};let n=0,mau=[],area=new Set(),ymin=9,ymax=-9;window.dorme=1;const O=T.input.read.bind(T.input);let a=0;T.input.read=d=>{const c=O(d);c.x=Math.sin(a);c.y=-Math.cos(a);c.dash=n%90===0;return c};for(let i=0;i<60*150;i++){if(i%50===0)a+=(Math.random()-.4)*2.4;T.tick(1/60,false);const w=P.eu;if(!w){mau.push('sumiu '+i);break}n++;const r=Math.hypot(w.x,w.z);if(r<22.55||r>43.7||!P.chao.passa(w.x,w.z))mau.push([w.x,w.z]);if(w.ground&&Math.abs(w.y-P.chao.altura(w.x,w.z))>.5)mau.push(['alt',w.y,P.chao.altura(w.x,w.z)]);area.add(Math.round(w.x/3)+','+Math.round(w.z/3));ymin=Math.min(ymin,w.y);ymax=Math.max(ymax,w.y);const c=T.cam.position;if(c.y<P.chao.altura(c.x,c.z)+.2)mau.push(['cam',c.y]);if(P.chao.tapa(c.x,c.z)&&T.passeio.eu&&!P.chao.tapa(w.x,w.z)&&!P.chao.tapa(T.vista.x,T.vista.z))window.tapou=(window.tapou||0)+1}T.input.read=O;T.online.passo=pp;window.dorme=0;return {n,mau:mau.slice(0,5),nm:mau.length,area:area.size,ymin,ymax,tapou:window.tapou||0}}"""); print(r); ok(r['nm']==0 and r['area']>=25,'andou por toda a volta sem atravessar nada',r); ok(r['tapou']<r['n']*.02,'a câmera não fica dentro de tronco nem de parede',r['tapou'])
    if not A.e(W): ate(A,W,40)
    ia=A.e('__teste.store.eu'); a=A.e(W); v=ate(B,f"(()=>{{const w=__teste.passeio.de('{ia}');return w&&Math.hypot(w.x-({a['x']}),w.z-({a['z']}))<3&&[w.x,w.z]}})()",10); ok(v and a and ((v[0]-a['x'])**2+(v[1]-a['z'])**2)**.5<3,'Bia vê Ana no lugar certo',[v,a])
    # Bia perto de Ana? foto do ponto de vista de Bia, de dentro da arena
    A.e("window.dorme=1"); B.e(f"(()=>{{const w=__teste.passeio.de('{ia}'),p=__teste.sim.people[0];if(w){{const r=Math.hypot(w.x,w.z);p.x=w.x/r*19;p.z=w.z/r*19;__teste.vista.yaw=Math.atan2(w.x,w.z)}}}})()"); B.g.wait_for_timeout(100); A.e("window.dorme=0"); B.foto('/tmp/v1.png')
    ate(A,"!__teste.panel&&__teste.passeio.eu",30) or (A.e("__teste.sim.people[0].lives=1;__teste.piloto(false)"),ate(A,"!__teste.panel&&__teste.passeio.eu",90)); A.e("__teste.input.tap.block=true"); A.g.wait_for_timeout(300); ok(A.e("document.querySelector('#jogo').classList.contains('assiste')"),'o olho troca para acompanhar a bola'); A.foto('/tmp/v2.png'); A.e("__teste.input.tap.block=true"); A.g.wait_for_timeout(300); ok(A.e("document.querySelector('#jogo').classList.contains('passeia')||!!__teste.panel||__teste.sim.people[0].alive"),'e volta a andar')
    # um lugar bonito: de costas para a mata, olhando a arena
    A.foto('/tmp/v3.png'); rr=B.e('__teste.online.sala.rod.r'); B.e('__teste.piloto(true)'); v=ate(B,f"__teste.online.sala.fase==='jogo'&&__teste.online.sala.rod.r!=={rr}",160); ok(v,'a rodada seguinte começou'); ok(ate(A,"__teste.sim.people[0].alive&&!__teste.passeio.eu",12),'Ana voltou para dentro da arena'); ok(ate(B,f"!__teste.passeio.de('{ia}')",3),'e parou de aparecer do lado de fora')
    # quem chega no meio também anda, com corpo e apelido
    C=L('Caio',E); C.g.click('[data-vai=online]'); ate(C,"__teste.online.estado==='porta'"); C.g.click('#bentrar'); ok(ate(C,W,15),'quem chega no meio da rodada já pode andar',C.e('__teste.online.estado')); ok(ate(A,"__teste.extras.size===1&&[...document.querySelectorAll('#etiquetas b')].some(b=>b.textContent==='Caio')",8),'os outros veem quem chegou, com apelido'); C.c.close(); ok(ate(A,"__teste.extras.size===0",12),'some quando sai')
    print('erros',[t.err for t in(A,B) if t.err]); print('RESULTADO','tudo passou' if not falhou else falhou)
