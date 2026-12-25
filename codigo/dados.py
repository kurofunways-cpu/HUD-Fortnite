# Embute os arquivos de cada estilo num script próprio: só o escolhido é carregado (a página abre de file://, onde não dá para buscar arquivos).
import base64,os,sys,json
for t in ('selva','ruinas'):
    D=f'/home/claude/arte/dados/{t}/'; o={}
    for f in sorted(os.listdir(D)):
        n,e=os.path.splitext(f); b=base64.b64encode(open(D+f,'rb').read()).decode()
        if e in('.webp','.jpg'): o[n]=f'data:image/{"webp" if e==".webp" else "jpeg"};base64,'+b
        elif e=='.json': o[n+'Json']=b
        elif e=='.bin': o[n]=b
    s='window.DADOS='+json.dumps(o)+';'; open(f'www/dados-{t}.js','w').write(s); print(t,'%.1f MB'%(len(s)/1e6),list(o))
