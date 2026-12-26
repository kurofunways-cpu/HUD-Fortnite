# Embute os arquivos de cada estilo num script próprio: só o escolhido é carregado (a página abre de file://, onde não dá para buscar arquivos).
import base64,os,sys,json
def enxuga(D):   # tira as armas antigas do pacote das pessoas (as novas vêm em armas.bin)
    g=json.load(open(D+'gente.json')); B=open(D+'gente.bin','rb').read(); o=bytearray(); T=dict(p=lambda e:e['n']*12,nn=lambda e:e['n']*4,c=lambda e:e['n']*4,u=lambda e:e['n']*8,j=lambda e:e['n']*4,w=lambda e:e['n']*4,i=lambda e:e['t']*2); C=dict(q=lambda e:e['n']*22*8,d=lambda e:e['n']*12)
    g['pecas']={k:v for k,v in g['pecas'].items() if not k.startswith(('espada','arma','escudo'))}
    for grupo,F in((g['pessoas'],T),(g['pecas'],T),(g['clipes'],C)):
        for e in grupo.values():
            for k,f in F.items():
                if k in e: a=e[k]; e[k]=len(o); o+=B[a:a+f(e)]; o+=b'\0'*(-len(o)%4)
    return base64.b64encode(json.dumps(g).encode()).decode(),base64.b64encode(bytes(o)).decode()
for t in ('selva','ruinas'):
    D=f'/home/claude/arte/dados/{t}/'; o={}
    for f in sorted(os.listdir(D)):
        n,e=os.path.splitext(f); b=base64.b64encode(open(D+f,'rb').read()).decode()
        if e in('.webp','.jpg'): o[n]=f'data:image/{"webp" if e==".webp" else "jpeg"};base64,'+b
        elif e=='.json': o[n+'Json']=b
        elif e=='.bin': o[n]=b
    o['genteJson'],o['gente']=enxuga(D); s='window.DADOS='+json.dumps(o)+';'; open(f'www/dados-{t}.js','w').write(s); print(t,'%.1f MB'%(len(s)/1e6),list(o))
