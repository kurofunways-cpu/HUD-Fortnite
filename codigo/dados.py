# Embute os arquivos de cada estilo num script próprio: só o escolhido é carregado (a página abre de file://, onde não dá para buscar arquivos).
# O que é igual nos dois estilos vai uma vez só, em dados-comum.js.
import base64,os,json,hashlib
T=('selva','ruinas'); D={t:f'/home/claude/arte/dados/{t}/' for t in T}; FORA=('mundo.','anda.','gente.','armas.','garra.')
A={t:{f:open(D[t]+f,'rb').read() for f in sorted(os.listdir(D[t])) if not f.startswith(FORA)} for t in T}; comum=[f for f in A['selva'] if A['ruinas'].get(f)==A['selva'][f]]
def grava(nome,arqs,var):
    o={}
    for f,b in arqs.items(): n,e=os.path.splitext(f); b=base64.b64encode(b).decode(); o[n]=f'data:image/webp;base64,{b}' if e=='.webp' else b
    s=('window.DADOS=' if var else 'Object.assign(window.DADOS,')+json.dumps(o,separators=(',',':'))+(';' if var else ');'); open(f'www/dados-{nome}.js','w').write(s); print(nome,'%.2f MB'%(len(s)*.75/1e6),list(o))
grava('comum',{f:A['selva'][f] for f in comum},True)
for t in T: grava(t,{f:b for f,b in A[t].items() if f not in comum},False)
