# Duas pessoas na mesma sala: trocar de roupa no meio da rodada, ver quem tem som de arma próprio, bloquear, avisar, desbloquear. Uma em inglês, outra em português.
import sys,time; sys.path.insert(0,'test'); from base import *
sv=servidor(9012); falhou=[]
def ok(c,m,x=''): print(('PASSOU ' if c else 'FALHOU ')+m,'' if c else x,flush=True); c or falhou.append(m)
ANDA=";setTimeout(function f(){if(window.__teste&&!window.dorme){const n=performance.now(),d=Math.min(.05,(n-(window.u||n))/1000);window.u=n;try{__teste.tick(d,false)}catch(e){console.error(String(e.stack))}}setTimeout(f,16)},50); window.recados=[]; addEventListener('DOMContentLoaded',()=>new MutationObserver(()=>{const t=document.querySelector('#ligacao').textContent;t&&recados.push(t)}).observe(document.querySelector('#ligacao'),{childList:true,characterData:true,subtree:true}));"
S="(()=>{const o=__teste.online,s=__teste.sim,S=o.sala;return {e:o.estado,painel:__teste.panel,fase:S&&S.fase,gente:S?S.dentro:0,bots:s.people.filter(p=>p.bot).length,fora:s.people[0].fora}})()"
with sync_playwright() as p:
    b=navegador(p); L=lambda nome,**k: Tela(b,dict(estilo='selva' if nome!='Bia' else 'ruinas',viu=1,nome=nome,gfx='baixo',**k),nova=dict(codigo=9,versao='8.0',online=dict(servidores=[dict(url='ws://127.0.0.1:9012',ritmo=10)],sala='teste/2/s1')),tam=(915,412),escala=1,extra=ANDA)
    def ate(t,f,s=20):
        fim=time.time()+s
        while time.time()<fim:
            v=t.e(f if isinstance(f,str) else S)
            if (v if isinstance(f,str) else f(v)): return v
            t.g.wait_for_timeout(120)
        return None
    def entra(t): t.g.click('[data-vai=online]'); ate(t,lambda v:v['e']=='porta'); t.g.click('#bentrar'); return ate(t,lambda v:v['e']=='dentro' and v['fase']=='jogo' and not v['fora'],30)
    pausa=lambda t:(t.e("__teste.panel||(__teste.input.tap.pause=true)"),ate(t,"__teste.panel==='pausa'",6)); texto=lambda t,q:t.e("q=>document.querySelector(q).innerText",q)
    A=L('Ana',somTodos=True,idioma='pt'); A.e("(()=>{const n=11025;let s='';for(let i=0;i<n;i++)s+=String.fromCharCode(128+60*Math.sin(i*.2)|0);localStorage.setItem('natampa-som',btoa(s))})()"); A.e("__teste.store.meuSom=true"); A.e("__teste.online.som=localStorage.getItem('natampa-som')"); ok(entra(A),'Ana entrou'); B=L('Bia',somTodos=True); ok(entra(B),'Bia entrou')
    ok(ate(B,"__teste.sons.tem.size===1",12),'o som da Ana chega na Bia'); pausa(B); ok('Ana' in texto(B,'#lsons') and 'Block sound' in texto(B,'#lsons'),'a pausa mostra quem tem som próprio',texto(B,'#psons')); B.foto('/tmp/r0.png')
    k="(()=>{const e=__teste.elencoDe;const i=__teste.sim.people.findIndex(p=>p.net&&!p.bot&&p.id>0);const q=__teste.gente()[i];return i>0?[q.skin,q.color,q.arma.tipo+q.arma.mod]:0})()"; ant=B.e(k)
    pausa(A); A.foto('/tmp/r1.png'); ok('Continuar' in texto(A,'#pausa') and 'Roupas e armas' in texto(A,'#pausa'),'pausa em português',texto(A,'#pausa')); A.g.click('#pausa [data-vai=visual]'); A.g.wait_for_timeout(700); A.g.click('#skins button:nth-child(5)'); A.g.click('#camisas button:nth-child(4)'); A.g.click('#tipos [data-tipo=fogo]'); A.g.click('#tampas button:nth-child(3)'); A.g.wait_for_timeout(500); A.foto('/tmp/r2.png')
    v=ate(B,"(()=>{const v=%s;return v&&v[0]===4&&v[2]==='fogo2'?v:null})()"%k,8); ok(v,'a Bia vê a roupa, a cor e a arma novas da Ana na mesma rodada',[ant,B.e(k)]); print('  antes',ant,'depois',B.e(k)); A.g.click('[data-vai=fechaVisual]'); ok(A.e("__teste.panel")=='pausa','volta para a pausa')
    ida=A.e("__teste.store.eu"); usa="id=>__teste.tocaDe(id)"; ok(B.e(usa,ida)=='proprio','antes do bloqueio, a Bia ouve o som da Ana'); B.g.click('#lsons button:last-child'); ok(B.e(usa,ida)=='padrao' and 'Unblock' in texto(B,'#lsons'),'bloqueou: volta ao som do jogo'); v=ate(A,"recados.find(t=>/Bia/.test(t))",5); ok(v=='Bia bloqueou o som da sua arma','a Ana recebe o aviso',A.e('recados')); A.foto('/tmp/r3.png'); B.foto('/tmp/r4.png')
    for _ in range(6): B.g.click('#lsons button:last-child')
    A.g.wait_for_timeout(1500); ok(A.e("recados.filter(t=>/Bia/.test(t)).length")==1,'ligar e desligar várias vezes não manda mais avisos',A.e('recados')); ok(B.e("__teste.sons.preso(%s)"%json.dumps(ida)),'continua bloqueada'); 
    B.g.click('#lsons button:last-child'); ok(B.e(usa,ida)=='proprio','desbloqueou: ouve de novo'); B.g.click('#psons [data-passo=somTodos] button'); ok(B.e(usa,ida)=='padrao' and 'Ana' in texto(B,'#lsons'),'troca de sons desligada: não ouve, mas ainda mostra quem tem',texto(B,'#psons'))
    A.e("document.querySelector('[data-passo=meuSom] button').click()"); ok(ate(B,"__teste.sons.tem.size===0",5),'a Ana desligou o som dela: sai da lista'); print('erros:',[t.err for t in(A,B) if t.err]); print('RESULTADO','tudo passou' if not falhou else falhou)
