# Muitas partidas seguidas, sozinho e no online: a memória e as peças de vídeo não podem crescer.
import sys; sys.path.insert(0,'test'); from base import *
E=sys.argv[1] if len(sys.argv)>1 else 'selva'; servidor()
MED="(gc(),{heap:+(performance.memory.usedJSHeapSize/1e6).toFixed(1),geo:__teste.gl.info.memory.geometries,tex:__teste.gl.info.memory.textures,prog:__teste.gl.info.programs.length,nos:document.getElementsByTagName('*').length})"
with sync_playwright() as p:
    t=Tela(navegador(p),dict(estilo=E,viu=1,top=50,cps=True,nome='Kuro',micJa=True)); m=[]; bom=lambda a,b:b['tex']<=a['tex'] and b['geo']<=a['geo']+3 and b['heap']<a['heap']+3 and b['nos']<=a['nos']+12
    t.e('__teste.piloto(true)')
    for k in range(80):
        t.e("k=>{__teste.store.arma.tipo=['escudo','espada','fogo'][k%3];__teste.store.arma[__teste.store.arma.tipo]=Math.floor(k/3)%3;__teste.comecar({mode:'arena',bots:5,level:'medio'})}",k); t.tick(240,True)
        if k in(35,79): m.append(t.e(MED))
    print('sozinho, depois de 36 e de 80 partidas:',m); print('PASSOU' if bom(*m) else 'FALHOU','memória estável')
    t.e("window.voltar&&0"); t.e("()=>{__teste.input.tap.pause=true}"); t.tick(2); t.g.click('[data-vai=sairJogo]'); t.g.click('[data-vai=online]'); t.g.wait_for_selector('#bentrar:not([disabled])',timeout=20000); t.g.click('#bentrar'); m=[]; r=0
    for k in range(400):
        t.tick(50,k%10==0); t.e('falar(2)'); t.g.wait_for_timeout(15)
        if k in(130,399): m.append(t.e(MED))
    print('online, depois de 130 e de 400 passos:',m,t.e('[__teste.online.estado,__teste.store.on]')); print('PASSOU' if bom(*m) else 'FALHOU','memória estável no online'); print('erros:',t.err or 'nenhum')
