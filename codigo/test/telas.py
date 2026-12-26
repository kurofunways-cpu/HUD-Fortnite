# Fotos das telas novas: python3 test/telas.py estilo [largura altura]
import sys; sys.path.insert(0,'test'); from base import *
E=sys.argv[1] if len(sys.argv)>1 else 'selva'; W,H=(int(sys.argv[2]),int(sys.argv[3])) if len(sys.argv)>3 else (780,360); servidor(); n=[0]
with sync_playwright() as p:
    t=Tela(navegador(p),dict(estilo=E,viu=1,top=22,learned=3,nome='Kuro',on=dict(v=7,d=4,m=19)),tam=(W,H),escala=1.5); g=t.g
    def shot(k): t.foto(f'/tmp/v{n[0]}.png'); print(n[0],k,end=' | '); n[0]+=1
    t.tick(150); shot('menu'); g.click('#bnovas'); shot('novas'); g.click('#novas [data-vai=menu]'); g.click('[data-vai=ajustes]'); shot('jogo')
    for k in('som','toque','voz'): g.click(f'.painel:not([hidden]) .abas [data-vai={k}]'); shot(k)
    g.click('.painel:not([hidden]) .abas [data-vai=toque]'); g.click('[data-vai=layout]'); shot('layout')
    r=g.locator('#bpulo').bounding_box(); g.mouse.move(r['x']+20,r['y']+20); g.mouse.down(); g.mouse.move(260,120,steps=4); g.mouse.up(); 
    for _ in range(4): g.click('#ferramentas [data-passo=ltam] button:last-child'); g.click('#ferramentas [data-passo=ltra] button:last-child')
    shot('layout mexido'); g.click('[data-vai=fechaLayout]'); g.click('#toque [data-vai=voltarAjustes]'); g.click('[data-vai=online]'); g.wait_for_timeout(700); t.tick(5); shot('online'); g.click('#bentrar')
    for _ in range(40):
        g.wait_for_timeout(100); t.tick(6)
        if t.e("__teste.estado")=='jogo': break
    t.tick(60); g.evaluate("__teste.input.tap.mic=true"); t.tick(3); g.wait_for_timeout(700); g.evaluate("falar(12)"); t.tick(2); shot('falando'); g.evaluate("__teste.input.tap.pause=true"); t.tick(2); shot('pausa'); g.click('#bgente'); shot('sala'); print('\n',t.e('[__teste.voz.estado,__teste.voz.db,__teste.voz.lim]'),'erros',t.err[:6])
