# As telas novas (conta, torneio, painel do dono) só com o controle. uso: python test/controle6.py PORTA ESTILO
import sys,time; sys.path.insert(0,'test'); from base import *
PT=sys.argv[1]; E=sys.argv[2] if len(sys.argv)>2 else 'selva'; falhou=[]
BT=['a','b','x','y','lb','rb','start','select','up','down','left','right']
def ok(c,m,x=''): print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else str(x)[:400],flush=True); c or falhou.append(m)
with sync_playwright() as p:
    t=Tela(navegador(p),dict(estilo=E,viu=1,gfx='baixo',learned=9),nova=dict(codigo=7,versao='6.0',online=dict(servidor=f'http://127.0.0.1:{PT}')),tam=(800,360),escala=1.5)
    def press(k,n=1):
        for _ in range(n): t.e("b=>{P.on=1;P.bits=1<<b;P.hit=1<<b}",BT.index(k)); t.tick(2); t.e("P.bits=0"); t.tick(2)
    painel=lambda:t.e('__teste.panel'); foco=lambda:t.e('__teste.focus') or ''
    def ate(f,s=10):
        fim=time.time()+s
        while time.time()<fim:
            if f(): return True
            t.tick(1); t.g.wait_for_timeout(60)
    onde=lambda:t.e("(()=>{const f=document.querySelector('.foco');if(!f)return '';const r=f.getBoundingClientRect();return r.x+' '+r.y})()")
    def vai(nome,_=0):
        for d in ('down','up'):
            for _ in range(9):
                for l in ('right','left'):
                    for _ in range(5):
                        if foco().startswith(nome): return True
                        a=onde(); press(l)
                        if onde()==a: break
                a=onde(); press(d)
                if onde()==a: break
        return foco().startswith(nome)
    press('down'); ok(vai('Online',('down','up')),'chega em Online',foco()); press('a'); ok(ate(lambda:painel()=='conta'),'abre a conta',painel()); t.g.wait_for_timeout(100); t.tick(2)
    press('up'); vistos=set()
    for d in('up','up','up','down','down','down','right'): press(d); vistos.add(foco())
    ok({'cnome','csenha'}<=vistos,'os campos podem ser marcados',vistos); [press('up') for _ in range(4)]; press('a'); ok(t.e('document.activeElement.id')=='cnome','A abre o campo do nome',t.e('document.activeElement.id')); t.g.keyboard.type('Pad'); t.g.keyboard.press('Enter'); ok(t.e('document.activeElement.id')=='csenha','Enter passa para a senha'); t.g.keyboard.type('prova-pad'); t.g.keyboard.press('Enter'); ok(vai('Create account'),'marca Create account',foco()); press('a'); ok(ate(lambda:painel()=='online' and t.e('__teste.online.estado')=='porta'),'conta criada pelo controle',[painel(),t.e("document.querySelector('#caviso').textContent")])
    ok(vai('Tournament'),'marca Tournament',foco()); press('a'); ok(painel()=='torneio','abre o torneio'); ok(vai('Create'),'marca Create',foco()); press('a'); ok(ate(lambda:t.e('!!__teste.online.tor')),'cria'); t.tick(3); ok(foco() in('Start','Invite','Leave'),'a marca vai para um botão que aparece',foco()); L=set()
    for d in('up','up','down','down','right','right','left'): press(d); L.add(foco())
    ok('+' in L or '−' in L,'alcança Play in it too',L); press('b'); ok(painel()=='torneio','B não sai do torneio sem querer'); ok(vai('Leave'),'marca Leave',foco()); press('a'); ok(ate(lambda:painel()=='torneio' and not t.e('!!__teste.online.tor')),'sai do torneio',painel()); press('b'); ok(ate(lambda:painel()=='online'),'B volta para o Online',painel()); ate(lambda:t.e('__teste.online.estado')=='porta')
    ok(vai('Owner panel'),'marca Owner panel',foco()); press('a'); ok(ate(lambda:'Pad' in t.e("document.querySelector('#dlista').textContent")),'abre o painel'); L=set()
    for d in('up','up','up','right','down','down','down'): press(d); L.add(foco())
    ok('dbusca' in L and ('+' in L or '−' in L),'alcança a busca e o voto',L); press('b'); ok(painel()=='online','B volta'); press('b'); ok(painel()=='menu','B volta ao menu',painel()); print('erros',t.err); print('RESULTADO','tudo passou' if not falhou else falhou)
