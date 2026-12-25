# Embute os arquivos do cenário e dos personagens num só script (a página abre de file://, onde não dá para buscar arquivos).
import base64,os,sys,json
D='/home/claude/arte/dados/'; o={}
for f in sorted(os.listdir(D)):
    n,e=os.path.splitext(f); b=base64.b64encode(open(D+f,'rb').read()).decode()
    if e in('.webp','.jpg'): o[n]=f'data:image/{"webp" if e==".webp" else "jpeg"};base64,'+b
    elif e=='.json': o[n+'Json']=b
    elif e=='.bin': o[n]=b
s='window.DADOS='+json.dumps(o)+';'; open('www/dados.js','w').write(s); print('dados.js %.1f MB'%(len(s)/1e6),list(o))
