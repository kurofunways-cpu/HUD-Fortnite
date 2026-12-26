# Fotos de todas as telas e do jogo num estilo: python3 test/fotos.py ruinas [tipo de arma]
import sys; sys.path.insert(0,'test'); from base import *
E=sys.argv[1] if len(sys.argv)>1 else 'selva'; A=sys.argv[2] if len(sys.argv)>2 else 'escudo'; servidor(); n=[0]
with sync_playwright() as p:
    t=Tela(navegador(p),dict(estilo=E,viu=1,top=22,cps=True,learned=3,arma=dict(tipo=A,escudo=0,espada=1,fogo=0),nome='Kuro',on=dict(v=7,d=4,m=19))); g=t.g
    def shot(k): t.foto(f'/tmp/v{n[0]}.png'); print(n[0],k,end=' | '); n[0]+=1
    t.tick(150); shot('menu'); g.click('[data-vai=estilo]'); shot('estilo'); g.click('#estilo [data-vai=menu]')
    g.click('[data-vai=online]'); g.wait_for_timeout(700); t.tick(5); shot('online'); g.click('[data-vai=fechaOnline]')
    g.click('[data-vai=visual]'); g.click(f'[data-tipo={A}]'); t.tick(60); shot('armas'); g.click('#visual [data-vai=menu]')
    g.click('[data-vai=ajustes]'); shot('ajustes'); g.click('[data-vai=som]'); shot('som'); g.click('#som [data-vai=ajustes]'); g.click('[data-vai=voltarAjustes]')
    g.click('[data-vai=arena]'); shot('arena'); g.click('#arena [data-vai=menu]')
    g.click('[data-vai=treino]'); t.e("()=>{let n=0;const s=()=>__teste.sim;while(n++<4000&&s().ball.posse!==0){__teste.tick(1/60,false);if(s().ball.on)__teste.comecar({mode:'treino'})}}"); t.tick(40); shot('posse')
    t.e('__teste.piloto(true)'); t.e("()=>{let n=0;while(n++<4000&&__teste.sim.people[0].blocks<5)__teste.tick(1/60,false)}"); t.tick(2); shot('golpe'); t.tick(4); shot('golpe+4')
    t.e("()=>{__teste.comecar({mode:'arena',bots:5,level:'medio'});let n=0;while(n++<2500&&__teste.sim.hits<9)__teste.tick(1/60,false)}"); t.tick(3); shot('arena5'); print('\ninfo',t.e('__teste.info()'),'erros',t.err[:6])
