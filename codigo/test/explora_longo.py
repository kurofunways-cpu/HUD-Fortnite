# Sair da cova e explorar muitas vezes seguidas: a memória e as peças de vídeo não podem crescer. uso: python test/explora_longo.py ESTILO
import sys; sys.path.insert(0,'test'); from base import *
E=sys.argv[1] if len(sys.argv)>1 else 'selva'
MED="(gc(),{heap:+(performance.memory.usedJSHeapSize/1e6).toFixed(1),geo:__teste.gl.info.memory.geometries,tex:__teste.gl.info.memory.textures,prog:__teste.gl.info.programs.length,nos:document.getElementsByTagName('*').length,cel:__teste.world.mata.cel.size})"
with sync_playwright() as p:
    t=Tela(navegador(p),dict(estilo=E,viu=1,top=50,nome='Kuro',gfx='baixo',learned=9),tam=(480,220),escala=1); m=[]
    for k in range(40):
        t.e("()=>{document.querySelector('[data-vai=explorar]').onclick()}"); t.tick(200,k%8==0); t.e("()=>{const w=__teste.passeio.eu;w.nasce=7.35}"); t.tick(5,True)
        if k==1: t.e("()=>{const T=__teste,w=T.passeio.eu,M=T.mundo(),p=T.sim.people[2];T.dep.ceu.malhas();T.dep.ceu.fora();if(M.agua!==null){w.x=6;w.z=-38;w.y=M.agua+9;w.modo=1;for(let i=0;i<200;i++)T.tick(1/60,i%20===0)}T.dep.anuncia({who:2},T.sim);for(let i=0;i<60;i++)T.tick(1/60,i%6===0)}")   # o que só nasce quando aparece já nasce aqui, para a conta ser justa
        t.e("""k=>{const T=__teste,O=T.input.read.bind(T.input);let a=k;T.input.read=d=>{const c=O(d);c.x=Math.sin(a);c.y=-Math.cos(a);return c};for(let i=0;i<1500;i++){if(i%80===0)a+=Math.random()-.4;T.tick(1/60,false)}T.input.read=O}""",k); t.tick(1,True); t.e("()=>{__teste.input.tap.pause=true}"); t.tick(2); t.g.click('#bsair'); t.tick(2,True)
        if k in(12,39): m.append(t.e(MED))
    a,b=m; print(E,m); print('PASSOU' if b['tex']<=a['tex'] and b['geo']<=a['geo']+7 and b['heap']<a['heap']+4 and b['nos']<=a['nos']+4 and b['prog']<=a['prog']+2 else 'FALHOU','memória estável explorando'); print('erros:',t.err or 'nenhum')
