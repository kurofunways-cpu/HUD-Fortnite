"""Abre o jogo no Chrome como se fosse o aplicativo: ponte do Android de mentira, um servidor local para o online e o relógio na mão do teste."""
import json, subprocess, time, atexit, os
WWW='file://'+os.environ.get('WWW','/home/claude/jogo/www')+'/index.html'
from playwright.sync_api import sync_playwright
ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--enable-precise-memory-info','--js-flags=--expose-gc']
def servidor(porta=9001):
    p=subprocess.Popen(['node','test/rede/servidor.mjs',str(porta)],cwd='/home/claude/jogo',stdout=subprocess.PIPE,text=True); assert 'pronto' in p.stdout.readline(); atexit.register(p.kill); return p
PONTE="""if(/^LS:/.test(window.name)){const d=JSON.parse(window.name.slice(3));for(const k in d)localStorage[k]=d[k];window.name=""} window.requestAnimationFrame=()=>0; window.P=window.P||{on:0,bits:0,hit:0,ax:[0,0,0,0],vib:[],motor:0,som:''}; window.CODIGO=%(codigo)d; window.NOVA=%(nova)s;
window.Nativo={aparelho(){let a=localStorage.apar;if(!a){a='';for(let i=0;i<64;i++)a+='0123456789abcdef'[Math.random()*16|0];localStorage.apar=a}return a},compartilhar(t){P.convite=t},controle(){const h=P.hit;P.hit=0;return [P.on,P.bits,h,...P.ax,P.on?'Controle de teste':''].join('|')},vibrar(m,f,o){P.vib.push([m,f,o])},motor(){return !!P.motor},versao(){return '8.0'},codigo(){return CODIGO},bordas(){return '30|0'},pronto(){},atualizar(){P.atualizou=1},reabrir(){location.reload()},conferir(){setTimeout(()=>novidade('conferida',NOVA?JSON.stringify(NOVA):''),30)},
gravar(ms){P.gravou=ms;setTimeout(()=>{gravacao('ouvindo','');gravacao('gravando','');const n=Math.round(22.05*ms);let s='';for(let i=0;i<n;i++){const v=Math.round(9000*Math.sin(i*.12)*Math.exp(-i/6000))&65535;s+=String.fromCharCode(v&255,v>>8)}gravacao('fim',btoa(s))},30)},pararGravacao(){},guarda(t){localStorage.cofre=t},guardada(){return localStorage.cofre||''},voz(s){P.voz=s;clearTimeout(P.tv);if(s)P.tv=setTimeout(()=>{vozAqui('fone','0');vozAqui('ligado','1')},30)}};
window.falar=(n,amp=6000,f=180)=>{for(let k=0;k<n;k++){let s='';for(let i=0;i<960;i++){const t=(P.ft=(P.ft||0)+1)/16000,v=Math.round(amp*(Math.sin(t*6.283*f)+.5*Math.sin(t*6.283*f*3.1)+.25*Math.sin(t*6.283*f*7.3))*(.6+.4*Math.sin(t*25))+(Math.random()-.5)*60)&65535;s+=String.fromCharCode(v&255,v>>8)}vozAqui('som',btoa(s))}};
if(!localStorage.natampa) localStorage.natampa=%(store)s;"""
def ponte(store, codigo=9, nova=None, porta=9001):
    if nova is None: nova=dict(codigo=9,versao='8.0',novidades='',online=dict(servidores=[dict(url=f'ws://127.0.0.1:{porta}',ritmo=10)],sala='teste/2/s1',nome='Server 1'))
    return PONTE%dict(codigo=codigo,nova=json.dumps(nova),store=json.dumps(json.dumps(store)))
class Tela:
    def __init__(self,b,store,codigo=9,nova=None,tam=(915,412),escala=1.6,toque=True,extra=''):
        self.c=b.new_context(viewport={'width':tam[0],'height':tam[1]},device_scale_factor=escala,has_touch=toque); self.g=self.c.new_page(); self.err=[]; rec=self.g.reload; self.g.reload=lambda *a,**k:(self.g.evaluate("/^natampa:/.test(window.name)||(window.name='LS:'+JSON.stringify(localStorage))"),rec(*a,**k))  # o Chrome de teste às vezes perde o que foi guardado há pouco ao recarregar um arquivo local
        self.g.on('console',lambda m:self.err.append(m.text) if m.type=='error' and 'ReadPixels' not in m.text else None); self.g.on('pageerror',lambda e:self.err.append(str(e)))
        self.g.add_init_script(ponte(store,codigo,nova)+extra); self.g.goto(WWW); self.espera()
    def espera(self):
        try: self.g.wait_for_function('window.__teste',timeout=60000,polling=200)
        except Exception: print('ERRO ao abrir',self.err[:5]); raise
        self.g.evaluate('document.fonts.ready'); self.g.evaluate('__teste.destino=0');  # os testes antigos viram zumbi sem perguntar; test/caca.py testa a escolha
        self.g.wait_for_timeout(300)
    def e(self,js,a=None): return self.g.evaluate(js,a) if a is not None else self.g.evaluate(js)
    def tick(self,n=1,pinta=False): self.g.evaluate('([n,p])=>{for(let i=0;i<n;i++)__teste.tick(1/60,p&&i==n-1)}',[n,pinta])
    def foto(self,f): self.tick(1,True); self.g.wait_for_timeout(100); self.g.screenshot(path=f)
def navegador(p): return p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
