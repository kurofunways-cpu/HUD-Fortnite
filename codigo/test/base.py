"""Abre o jogo no Chrome como se fosse o aplicativo: ponte do Android de mentira, um servidor local para o online e o relógio na mão do teste."""
import json, subprocess, time, atexit
from playwright.sync_api import sync_playwright
ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--enable-precise-memory-info','--js-flags=--expose-gc']
def servidor(porta=9001):
    p=subprocess.Popen(['node','test/rede/servidor.mjs',str(porta)],cwd='/home/claude/jogo',stdout=subprocess.PIPE,text=True); assert 'pronto' in p.stdout.readline(); atexit.register(p.kill); return p
PONTE="""window.requestAnimationFrame=()=>0; window.P=window.P||{on:0,bits:0,hit:0,ax:[0,0,0,0],vib:[],motor:0,som:''}; window.CODIGO=%(codigo)d; window.NOVA=%(nova)s;
window.Nativo={controle(){const h=P.hit;P.hit=0;return [P.on,P.bits,h,...P.ax,P.on?'Controle de teste':''].join('|')},vibrar(m,f,o){P.vib.push([m,f,o])},motor(){return !!P.motor},versao(){return '4.0'},codigo(){return CODIGO},bordas(){return '30|0'},pronto(){},atualizar(){P.atualizou=1},reabrir(){location.reload()},conferir(){setTimeout(()=>novidade('conferida',NOVA?JSON.stringify(NOVA):''),30)},
gravar(ms){P.gravou=ms;setTimeout(()=>{gravacao('ouvindo','');gravacao('gravando','');const n=Math.round(22.05*ms);let s='';for(let i=0;i<n;i++){const v=Math.round(9000*Math.sin(i*.12)*Math.exp(-i/6000))&65535;s+=String.fromCharCode(v&255,v>>8)}gravacao('fim',btoa(s))},30)},pararGravacao(){}};
if(!localStorage.natampa) localStorage.natampa=%(store)s;"""
def ponte(store, codigo=5, nova=None, porta=9001):
    if nova is None: nova=dict(codigo=5,versao='4.0',novidades='',online=dict(servidores=[dict(url=f'ws://127.0.0.1:{porta}',ritmo=10)],sala='teste/1/s1',nome='Servidor 1'))
    return PONTE%dict(codigo=codigo,nova=json.dumps(nova),store=json.dumps(json.dumps(store)))
class Tela:
    def __init__(self,b,store,codigo=5,nova=None,tam=(915,412),escala=1.6,toque=True,extra=''):
        self.c=b.new_context(viewport={'width':tam[0],'height':tam[1]},device_scale_factor=escala,has_touch=toque); self.g=self.c.new_page(); self.err=[]
        self.g.on('console',lambda m:self.err.append(m.text) if m.type=='error' and 'ReadPixels' not in m.text else None); self.g.on('pageerror',lambda e:self.err.append(str(e)))
        self.g.add_init_script(ponte(store,codigo,nova)+extra); self.g.goto('file:///home/claude/jogo/www/index.html'); self.espera()
    def espera(self):
        try: self.g.wait_for_function('window.__teste',timeout=60000,polling=200)
        except Exception: print('ERRO ao abrir',self.err[:5]); raise
        self.g.evaluate('document.fonts.ready'); self.g.wait_for_timeout(300)
    def e(self,js,a=None): return self.g.evaluate(js,a) if a is not None else self.g.evaluate(js)
    def tick(self,n=1,pinta=False): self.g.evaluate('([n,p])=>{for(let i=0;i<n;i++)__teste.tick(1/60,p&&i==n-1)}',[n,pinta])
    def foto(self,f): self.tick(1,True); self.g.wait_for_timeout(100); self.g.screenshot(path=f)
def navegador(p): return p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS)
