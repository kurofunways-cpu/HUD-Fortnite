# Todas as telas em todos os idiomas: o que ainda está em inglês e o que não coube (botão que quebra linha, texto cortado, tela que passou a rolar).
import sys; sys.path.insert(0,'test'); from base import *
W,H=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (780,360); foto=sys.argv[3] if len(sys.argv)>3 else ''; ruim=[]; import os; SO=os.environ.get('SO')
MEDE="""()=>{const P=[...document.querySelectorAll('.painel')].find(p=>!p.hidden),o={};if(!P)return o;o.rola=P.scrollHeight-P.clientHeight;o.L=[];const vis=e=>e.getClientRects().length;for(const e of P.querySelectorAll('button,h2,h3,.linha>span,.passo b,td,th,p,.rotulo')){if(!vis(e)||e.closest('#notas'))continue;const r=document.createRange();r.selectNodeContents(e);const q=r.getClientRects(),li=new Set([...q].map(x=>Math.round(x.top/6))).size,b=e.getBoundingClientRect(),R=r.getBoundingClientRect(),par=(e.closest('.fim,.linha,.abas,.lista')||P).getBoundingClientRect();o.L.push([e.innerText.slice(0,60),e.tagName,li,Math.round(Math.max(R.right-b.right,b.right-par.right-3,R.bottom-b.bottom-2,0))])}return o}"""
with sync_playwright() as p:
    b=navegador(p)
    for est in (['selva','ruinas'] if len(sys.argv)<=4 else [sys.argv[4]]):
        t=Tela(b,dict(estilo=est,viu=1,learned=3,nome='Kuro',visto='',best=22,wins=3,on=dict(v=7,d=4,m=19),tk='a'*64),tam=(W,H),escala=1); base={}
        PA=['cofre','cofre2','cofre3','dono','sala'] if SO else ['menu','novas','estilo','arena','online','conta','visual','ajustes','som','toque','voz','cofre','cofre2','cofre3','controles','pausa','final','novidade','banido','pessoa','dono','torneio','sala']
        for l in ['en','pt','es','de','fr','it']:
            t.e("l=>{__teste.store.idioma=l;__teste.traduz(l);document.querySelector('[data-passo=idioma] b').textContent='Same as phone'}",l)
            for k in PA:
                t.e("k=>{__teste.mostra(k.startsWith('cofre')?'cofre':k);if(k=='cofre2')document.querySelector('#btroca').click();if(k=='cofre3')document.querySelector('#bver').click();if(k=='sala'){const e=document.querySelector('#sregra');e.hidden=false;e.textContent='The owner set the rules. Everyone comes back after falling. Lives: 9.'}if(k=='dono')document.querySelector('#dregra').textContent='It stops after 3 minutes, so the round can end. These rounds do not count as wins or losses.';for(const q of ['#bgente','#bchave','#btorneio'])document.querySelector(q).hidden=false;const x=(q,v)=>document.querySelector(q).textContent=v;if(k=='final'){x('#ftitulo','You came second');x('#ftexto','You blocked 14 times. Just one more to beat.')}if(k=='novidade'){x('#ntitulo','Update available');x('#ntexto','Version 8.2 is ready to download.')}if(k=='banido')x('#btexto','No connection. Try again later.');if(k=='pausa'){document.querySelector('#psons').hidden=false;x('#nsons','If you block someone, you hear the game sound instead. They get a message.')}}",k); t.g.wait_for_timeout(30); m=t.e(MEDE)
                if l=='en': base[k]=m; continue
                if m['rola']>max(0,base[k]['rola'])+4: ruim.append(f'{est} {l} {k}: a tela passou a rolar {m["rola"]} (inglês {base[k]["rola"]})')
                for x in m['L']:
                    if x[3]>2: ruim.append(f'{est} {l} {k}: não coube {x}')
                    if x[1] in('BUTTON','H2') and x[2]>1 and '\n' not in x[0] and not any(y[2]>1 and y[1]==x[1] for y in base[k]['L']): ruim.append(f'{est} {l} {k}: quebrou linha {x}')
                if foto: t.g.screenshot(path=f'/tmp/i_{est}_{l}_{k}.png')
        print(est,'sem tradução:',t.e('[...__teste.faltam]'),'erros',t.err[:4])
    print(len(ruim),'problemas'); print('\n'.join(ruim[:70]))
