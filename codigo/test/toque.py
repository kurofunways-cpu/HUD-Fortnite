# Dois dedos ao mesmo tempo, câmera por arrasto, e nível dos sons.
import sys,json,os; E=sys.argv[1] if len(sys.argv)>1 else 'selva'; INI="if(!localStorage.natampa) localStorage.natampa='%s';"%json.dumps(dict(estilo=E,viu=1,top=20))
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    c=b.new_context(viewport={'width':915,'height':412},has_touch=True,is_mobile=True); g=c.new_page(); err=[]; g.on('pageerror',lambda e:err.append(str(e)))
    g.add_init_script(INI); g.add_init_script("""window.requestAnimationFrame=()=>0;const A=window.AudioContext;window.AudioContext=class extends A{constructor(o){super(o);window.__a=this}};
      const con=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...r){if(d===window.__a?.destination&&!window.__an){window.__an=window.__a.createAnalyser();window.__an.fftSize=32768;con.call(this,window.__an)}return con.call(this,d,...r)}""")
    g.goto('file:///home/claude/jogo/www/index.html'); g.wait_for_function('window.__teste',timeout=60000,polling=200); s=c.new_cdp_session(g); ok=lambda c,m:print(('PASSOU ' if c else 'FALHOU ')+m)
    touch=lambda t,pts:s.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,x,y in pts]})
    tick=lambda n=1:g.evaluate('n=>{for(let i=0;i<n;i++)__teste.tick(1/60,false)}',n)
    P=lambda:g.evaluate('(()=>{const p=__teste.sim.people[0];return [p.x,p.z,p.block,p.y,p.dashRest]})()')
    tick(3); g.tap('[data-vai=treino]'); tick(20); a=P()
    touch('touchStart',[(1,150,300)]); touch('touchMove',[(1,150,240)]); tick(20); m=P(); ok(((a[0]-m[0])**2+(a[1]-m[1])**2)**.5>1.5,'primeiro dedo anda')
    r=g.evaluate("(()=>{const r=document.querySelector('#bbloqueio').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"); touch('touchStart',[(1,150,240),(2,*r)]); tick(2); n=P(); ok(n[2]>0,'segundo dedo bloqueia sem soltar o primeiro'); tick(15); q=P(); ok(((q[0]-n[0])**2+(q[1]-n[1])**2)**.5>1,'continua andando enquanto bloqueia')
    touch('touchEnd',[]); touch('touchStart',[(1,150,240)]); touch('touchStart',[(1,150,240),(3,600,150)]); print(g.evaluate('JSON.stringify([__teste.input.look,__teste.input.stick,document.elementFromPoint(600,150).id])')); y0=g.evaluate('__teste.camera'); touch('touchMove',[(1,150,240),(3,700,150)]); tick(2); y1=g.evaluate('__teste.camera'); ok(y1!=y0,f'arrastar no lado direito vira a câmera ({y0:.2f} para {y1:.2f})'); touch('touchEnd',[]); tick(40); z=P(); tick(20); w=P(); ok(abs(z[0]-w[0])+abs(z[1]-w[1])<.2,'soltar o dedo para o personagem')
    out=g.evaluate("""async()=>{const o={},w=ms=>new Promise(r=>setTimeout(r,ms)),pk=()=>{const f=new Float32Array(32768);__an.getFloatTimeDomainData(f);let p=0,s=0;for(const x of f){p=Math.max(p,Math.abs(x));s+=x*x}return [p,Math.sqrt(s/f.length)].map(x=>+x.toFixed(3))};
      o.estado=__a.state;__teste.store.music=false;__teste.som({music:false});await w(800);for(const k of ['escudo','tampa','espada','tiro','armar','alerta','tomou','pulo','impulso','conta','toque','venceu','perdeu']){__teste.toca[k](5);await w(330);o[k]=pk();await w(900)}
      __teste.som({music:true});for(let i=0;i<50;i++){__teste.tick(1/60,false);await w(33)}o.musica=pk();return o}"""); print(out); ok(all(v[0]>.02 for k,v in out.items() if k!='estado'),'todos os sons saem'); ok(max(v[0] for k,v in out.items() if k!='estado')<1,'nenhum estoura')
    g.evaluate("window.name='natampa:'+JSON.stringify({best:27,top:27,wins:2,lid:'pandeiro',shirt:'#f0437a',learned:3,bots:4})"); g.wait_for_timeout(500); g.reload(); g.wait_for_function('window.__teste',timeout=60000,polling=200)
    m=g.evaluate("({b:__teste.store.best,w:__teste.store.wins,s:__teste.store.arma.escudo,p:__teste.panel,t:document.querySelector('#recTreino').textContent})"); print(m); ok(m['b']==27 and m['w']==2 and m['s']==2 and m['p']=='estilo' and '27' in m['t'],'recorde e escudo da versão 1.0 continuam, e a escolha de estilo aparece')
    g.evaluate("window.name='natampa:'+JSON.stringify({best:12,top:41,wins:1,shield:'jade',shirt2:'#2f5f8f',learned:3,bots:4})"); g.wait_for_timeout(500); g.reload(); g.wait_for_function('window.__teste',timeout=60000,polling=200); m=g.evaluate("({s:__teste.store.arma,c:__teste.store.cor,p:__teste.panel,e:__teste.estilo})"); print(m); ok(m['s']['escudo']==3 and m['c']==3 and m['p']=='estilo' and m['e']=='selva','escudo e camisa da 2.1 continuam')
    for e in('ruinas','laje','selva'):
        if g.evaluate('__teste.panel')!='estilo': g.tap('[data-vai=estilo]')
        g.evaluate('window.velha=1'); g.tap(f'[data-estilo={e}]') if e!='selva' or g.evaluate('__teste.estilo')!='selva' else None; g.wait_for_function("!window.velha&&window.__teste",timeout=60000,polling=200); ok(g.evaluate('__teste.estilo')==e and g.evaluate('__teste.panel')=='menu',f'toque troca para {e} e volta ao menu'+str(g.evaluate('[__teste.estilo,__teste.panel,__teste.store.viu]')))
    print('erros:',err or 'nenhum'); b.close()
