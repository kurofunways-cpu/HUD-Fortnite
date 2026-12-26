# Empacota corpos, peças, movimentos e armas: números menores, em diferenças, e tudo comprimido junto. O jogo desfaz ao abrir (src/pacote.js).
import json,sys,zlib,numpy as np
def zz(d): d=((np.asarray(d,'i8')+32768)&65535)-32768; return np.where(d>=0,2*d,-2*d-1).astype('u2')
class Cano:
    def __init__(s): s.S={}; s.L=[]; s.off=0
    def poe(s,n,b): s.S.setdefault(n,[]).append(np.asarray(b).astype('u1').tobytes())
    def novo(s,bytes_): o=s.off; s.off+=bytes_+(-bytes_%4); return o
    def f(s,a,passo):   # números com vírgula: inteiros de um passo fixo por conjunto
        a=np.asarray(a,'f8').reshape(len(a),-1); lo=a.min(0); st=max(passo,np.ptp(a,axis=0).max()/32000); q=np.round((a-lo)/st).astype(int); o=s.novo(a.size*4); s.L.append(['f',o,len(a),a.shape[1],[round(float(x),6) for x in lo],float(st)])
        for c in range(a.shape[1]): z=zz(np.diff(q[:,c],prepend=0)); s.poe('f0',z&255); s.poe('f1',z>>8)
        return o
    def b(s,a,sig,bits=8):   # bytes
        a=np.asarray(a).astype('i4').reshape(len(a),-1); k=8-bits; o=s.novo(a.size); s.L.append(['b',o,len(a),a.shape[1],k])
        for c in range(a.shape[1]): v=(a[:,c]&255)>>k if not sig else ((a[:,c]+128)>>k); s.poe('b'+('s' if sig else 'u'),np.diff(v,prepend=0)&255)
        s.L[-1].append(int(sig)); return o
    def i(s,F):   # triângulos: pontos novos viram zero
        F=np.asarray(F).reshape(-1); o=s.novo(len(F)*2); hi=0; d=np.empty(len(F),int)
        for k,x in enumerate(F): d[k]=hi-x; hi=max(hi,x+1)
        s.L.append(['i',o,len(F)]); s.poe('i0',d&255); s.poe('i1',d>>8); return o
    def q(s,a,canais,k):   # movimento: cada canal ao longo do tempo, sem os bits que não aparecem
        a=np.asarray(a,'i4').reshape(-1,canais)>>k; o=s.novo(a.size*2); s.L.append(['q',o,len(a),canais,k])
        for c in range(canais): z=zz(np.diff(a[:,c],prepend=0)); s.poe('q0',z&255); s.poe('q1',z>>8)
        return o
    def fecha(s,extra,arq):
        S={};off=0;bl=[]
        for k,v in s.S.items(): b=b''.join(v); S[k]=[off,len(b)]; off+=len(b); bl.append(b)
        J=json.dumps(dict(L=s.L,S=S,T=s.off,X=extra),separators=(',',':')).encode(); raw=np.uint32(len(J)).tobytes()+J+b''.join(bl); z=zlib.compressobj(9,zlib.DEFLATED,-15,9); z=z.compress(raw)+z.flush(); open(arq,'wb').write(z); print(arq,len(raw),'->',len(z),{k:len(zlib.compress(b''.join(v),9)) for k,v in s.S.items()})
def ordem(*Fs):
    seen={}
    for F in Fs:
        for v in F: seen.setdefault(int(v),len(seen))
    o=np.empty(len(seen),int)
    for v,i in seen.items(): o[i]=v
    return o,[np.array([seen[int(v)] for v in F]) for F in Fs]
def tema(t):
    D=f'dados/{t}/'; X=json.load(open(f'/tmp/mold/simples-{t}.json'))
    G=json.load(open(D+'gente.json')); B=open(D+'gente.bin','rb').read(); r=lambda e,k,c,ty,s:np.frombuffer(B,ty,e['n']*c,e[k]).reshape(-1,c) if s is None else None; P=Cano(); C=Cano()
    for k,e in G['pessoas'].items():
        rd=lambda q,c,ty:np.frombuffer(B,ty,e['n']*c,e[q]).reshape(-1,c); o,(a,l)=ordem(*X['gente'][k]); n=dict(ossos=e['ossos'],n=len(o),t=len(a),t2=len(l)); n['p']=P.f(rd('p',3,'<f4')[o],2e-4); n['nn']=P.b(rd('nn',4,'i1')[o],1,7); n['u']=P.f(rd('u',2,'<f4')[o],1/8192); n['j']=P.b(rd('j',4,'u1')[o],0); n['w']=P.b(rd('w',4,'u1')[o],0); n['i']=P.i(a); n['i2']=P.i(l); G['pessoas'][k]=n; g=np.load(D+'garra.npz'); inv=np.full(e['n'],-1); inv[o]=np.arange(len(o)); gi=inv[g[k+'_i']]; ok=np.where(gi>=0)[0]; ok=ok[np.argsort(gi[ok])]; n['ng']=len(ok); n['gi']=P.f(gi[ok][:,None],1); n['gd']=P.f(g[k+'_d'][ok],3e-4); n['gn']=P.b(g[k+'_n'][ok],1,7)
    G['pecas']={k:v for k,v in G['pecas'].items() if not k.startswith(('espada','arma','escudo'))}
    for k,e in G['pecas'].items():
        rd=lambda q,c,ty:np.frombuffer(B,ty,e['n']*c,e[q]).reshape(-1,c); I=np.frombuffer(B,'<u2',e['t'],e['i']); o,(a,)=ordem(I); e['n']=len(o); p,nn,c=rd2=(np.frombuffer(B,'<f4',0),)*3 if 0 else (None,)*3
        n0=None
    # (as peças são lidas com o tamanho antigo)
    G0=json.load(open(D+'gente.json'))
    for k,e in G['pecas'].items():
        z=G0['pecas'][k]; rd=lambda q,c,ty:np.frombuffer(B,ty,z['n']*c,z[q]).reshape(-1,c); I=np.frombuffer(B,'<u2',z['t'],z['i']); o,(a,)=ordem(I); e.update(n=len(o),t=len(a)); e['p']=P.f(rd('p',3,'<f4')[o],2e-4); e['nn']=P.b(rd('nn',4,'i1')[o],1,7); e['c']=P.b(rd('c',4,'u1')[o],0,7); e['i']=P.i(a)
    cl=G.pop('clipes'); P.fecha(G,D+'pessoas.bin')
    for k,e in cl.items(): q=np.frombuffer(B,'<i2',e['n']*88,e['q']); d=np.frombuffer(B,'<f4',e['n']*3,e['d']).reshape(-1,3); e['q']=C.q(q,88,3); e['d']=C.f(d,5e-4)
    A=json.load(open(D+'armas.json')); B=open(D+'armas.bin','rb').read(); W=Cano()
    for k,e in A.items():
        rd=lambda q,c,ty:np.frombuffer(B,ty,e['n']*c,e[q]).reshape(-1,c); o,(a,)=ordem(X['armas'][k]); n=dict(n=len(o),t=len(a)); n['p']=W.f(rd('p',3,'<f4')[o],8e-5); n['nn']=W.b(rd('nn',4,'i1')[o],1,7); n['u']=W.f(rd('u',2,'<f4')[o],1/256); n['c']=W.b(rd('c',4,'u1')[o],0,6); m=rd('m',4,'u1')[o].copy(); m[:,1]&=0xF0; n['m']=W.b(m,0)
        if 'ponta' in e: n['ponta']=e['ponta']
        n['i']=W.i(a); A[k]=n
    W.fecha(A,D+'armas2.bin'); C.fecha(cl,D+'clipes.bin'); return open(D+'clipes.bin','rb').read()
if __name__=='__main__':
    a,b=[tema(t) for t in('selva','ruinas')]; print('movimentos iguais nos dois?',a==b)
