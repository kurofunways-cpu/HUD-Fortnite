# Cenário miúdo: cada árvore, pedra ou arco é guardado uma vez só (molde) e cada cópia vira posição, giro, tamanho e um pouco de luz por ponto.
# O jogo monta tudo de novo ao abrir (src/cena.js). Saída: dados/<tema>/cena.bin
import numpy as np,json,sys,pickle,zlib,math
from scipy.spatial import cKDTree
from scipy.interpolate import LinearNDInterpolator
E=80/32767; TILE=dict(pedra=4.0,lisa=2.6); US=dict(casca=20.0,pedra=45.0,lisa=60.0)
def rotY(a): c,s=math.cos(a),math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def mat3(yaw,tx=0,tz=0):
    cx,sx,cz,sz=math.cos(tx),math.sin(tx),math.cos(tz),math.sin(tz); return rotY(yaw)@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
def solda(V,N,U,F):
    k=np.round(np.concatenate([V*1500,N*30,U*3000],1)).astype('i8'); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); o=np.argsort(ix); r=np.empty(len(ix),int); r[o]=np.arange(len(ix)); return ix[o],r[inv][F]
def ordena(F):   # pontos na ordem em que os triângulos usam: comprime melhor
    seen={}; G=np.empty(F.size,int)
    for k,v in enumerate(F.reshape(-1)): G[k]=seen.setdefault(int(v),len(seen))
    o=np.empty(len(seen),int)
    for v,i in seen.items(): o[i]=v
    return o,G.reshape(-1,3)
faixas=lambda I:np.searchsorted(I,np.arange(I.max()+2))
def abre(t):
    c=np.load({'selva':'cena.npz','ruinas':'cena_r.npz'}[t]); a=np.load({'selva':'/tmp/assada.npz','ruinas':'/tmp/assada_r.npz'}[t])
    if t=='selva': from cena_h import H
    else: T_=LinearNDInterpolator(a['tV'][:,[0,2]],a['tV'][:,1]); H=lambda x,z:np.nan_to_num(T_(x,z))
    return c,a,H
def simples(t,g,c,a,H):
    V,N,U,F,T,S,I=[c[g+k] for k in 'VNUFTSI']; aV,aN,aU,aL,aI=[a[g+k] for k in('V','N','U','L','I')]; st=faixas(I); fi=np.searchsorted(I[F[:,0]],np.arange(I.max()+2)); M={}; pior=0
    for i in range(I.max()+1):
        s,e=st[i],st[i+1]; v,n,u,sw,tt=V[s:e].astype(float),N[s:e].astype(float),U[s:e].astype(float),S[s:e],T[s:e]; f=F[fi[i]:fi[i+1]]-s
        if not len(f): continue
        if g=='casca': u=u-np.floor(u.min(0))
        def molde(key): ix,F2=solda(v,n,u,f); o,F3=ordena(F2); ix=ix[o]; M[key]=dict(v=v[ix],u=u[ix],f=F3,ix=ix,cp=[],s0=sw[ix]); return M[key]
        key=(len(v),zlib.crc32(f.tobytes()),zlib.crc32(np.round(u,3).tobytes())); m=M.get(key) or molde(key); ix=m['ix']; A,_,_,_=np.linalg.lstsq(np.c_[m['v'],np.ones(len(ix))],v[ix],rcond=1e-6); err=np.abs(np.c_[m['v'],np.ones(len(ix))]@A-v[ix]).max()
        if err>.02: m=molde((i,'só')); ix=m['ix']; A=np.eye(4,3); err=0
        pior=max(pior,err); j=np.nonzero(aI==i)[0]; _,k=cKDTree(np.c_[aV[j],aN[j]*.05,aU[j]*.3]).query(np.c_[v[ix],n[ix]*.05,U[s:e][ix]*.3]); L=aL[j[k]]*tt[ix]; w=v[ix]; ce=w[m['f']].mean(1); keep=np.hypot(ce[:,0],ce[:,2])<(82 if t=='selva' else 90)
        if g in('casca','rocha'): p=w[m['f']]; keep&=(p[...,1]-H(p[...,0],p[...,2])).max(1)>-.12
        if keep.any(): m['cp'].append((A,np.sqrt(np.clip(L/8,0,1)),sw[ix],keep,None,None))
    print(t,g,'moldes',len(M),'cópias',sum(len(m['cp']) for m in M.values()),'erro',round(float(pior),4)); return M
def pedras(t,g,c,a,H,reg):
    """Pedra lavrada: o molde é a peça do kit; cada cópia escolhe, triângulo por triângulo, de que lado a textura entra."""
    tile=TILE[g]; aV,aN,aU,aL,aI,aT=[a[g+k] for k in('V','N','U','L','I','T')]; cV,cN,cU,cI,cF=[c[g+k] for k in('V','N','U','I','F')]; st=faixas(cI); fi=np.searchsorted(cI[cF[:,0]],np.arange(cI.max()+2)); K={}; pior=0
    for i in range(cI.max()+1):
        s,e=st[i],st[i+1]; f=cF[fi[i]:fi[i+1]]-s; v=cV[s:e].astype(float); u=cU[s:e].astype(float); r=reg.get((g,i))
        if r: _,_,kid,(P,N,F,*_),pos,yaw,sc,tx,tz=r; A=np.vstack([np.diag(sc)@mat3(yaw,tx,tz).T,pos])
        else: kid=('só',i); P,N,F=v[f].reshape(-1,3),cN[s:e][f].reshape(-1,3).astype(float),np.arange(len(f)*3).reshape(-1,3); A=np.eye(4,3)
        m=K.get(kid)
        if m is None: ix,F2=solda(P,N,np.zeros((len(P),2)),F); o,F3=ordena(F2); m=K[kid]=dict(v=P[ix[o]],f=F3,s0=np.zeros(len(o)),cp=[])
        w=np.c_[m['v'],np.ones(len(m['v']))]@A; d=np.abs(w[m['f']]-v[f]).max(); assert d<4e-3,(g,i,d)
        q=v[f]; ax=np.abs(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])).argmax(1); a3=ax[:,None]; ru=np.where(a3==0,q[...,2],q[...,0])/tile; rv=np.where(a3==1,q[...,2],q[...,1])/tile; du,dv=u[f][...,0]-ru,u[f][...,1]-rv; pior=max(pior,np.ptp(np.percentile(du,[2,98])),np.ptp(np.percentile(dv,[2,98]))); of=np.array([np.median(du),np.median(dv)]); of-=np.floor(np.array([ru.min(),rv.min()])+of)
        j=np.nonzero(aI==i)[0]; _,k=cKDTree(np.c_[aV[j],aN[j]*.05,aU[j]*.02]).query(np.c_[v,cN[s:e]*.05,u*.02]); L=np.sqrt(np.clip(aL[j[k]]*aT[j[k]]/8,0,1)); ce=q.mean(1); keep=(np.hypot(ce[:,0],ce[:,2])<90)&((q[...,1]-H(q[...,0],q[...,2])).max(1)>-.12)
        if not keep.any(): continue
        novo={}; Lv=[]
        for tri in np.nonzero(keep)[0]:
            for h in range(3):
                y=(int(m['f'][tri,h]),int(ax[tri]))
                if y not in novo: novo[y]=1; Lv.append(L[f[tri,h]])
        m['cp'].append((A,np.array(Lv),np.zeros(len(m['s0'])),keep,ax[keep],of))
    print(t,g,'moldes',len(K),'cópias',sum(len(m['cp']) for m in K.values()),'textura fora do lugar no máximo',round(float(pior),3)); return K
# ---------------------------------------------------------------- gravação
class Fluxo:
    def __init__(s): s.b={}
    def u8(s,n,a): s.b.setdefault(n,[]).append(np.asarray(a).astype('u1').tobytes())
    def i16(s,n,a):   # diferença para o anterior, em zigue-zague, com os bytes baixos e altos separados
        a=np.asarray(a).astype('i4').reshape(-1); d=np.diff(a,prepend=0); d=((d+32768)&65535)-32768; z=zz(d).astype('u2'); s.u8(n+'0',z&255); s.u8(n+'1',z>>8)
    def f4(s,n,a): s.b.setdefault(n,[]).append(np.asarray(a,'<f4').tobytes())
zz=lambda d:np.where(d>=0,2*d,-2*d-1)
def grava(t):
    c,a,H=abre(t); reg={(r[0],r[1]):r for r in pickle.load(open('/tmp/mold/reg.pkl','rb'))} if t=='ruinas' else {}; W=Fluxo(); man=dict(e=E,g=[])
    for g in('folha','casca','rocha','longe','capim','menu','pedra','lisa'):
        if g+'V' not in c.files: continue
        pedra=g in TILE; M=pedras(t,g,c,a,H,reg) if pedra else simples(t,g,c,a,H); L=[]
        for m in M.values():
            if not m['cp']: continue
            v=m['v']; lo=v.min(0); st=max(np.ptp(v,axis=0).max()/8191,1e-5); W.f4('mb',[*lo,st]); q=np.round((v-lo)/st).astype(int); [W.i16('v'+'xyz'[k],q[:,k]) for k in range(3)]
            if not pedra: us=US.get(g,1.0); u=np.round((m['u']/us).clip(0,1)*(4095 if us==1 else 16383)).astype(int); W.i16('ua',u[:,0]); W.i16('ub',u[:,1])
            hi=0; F=m['f'].reshape(-1); d=np.empty(len(F),int)
            for k,x in enumerate(F): d[k]=hi-x; hi=max(hi,x+1)
            W.u8('f0',d&255); W.u8('f1',d>>8); s0=m['s0']; tem=bool(s0.max()>0)
            if tem: W.u8('s',np.diff(np.round(s0.clip(0,1)*255).astype(int),prepend=0)&255)
            L.append([len(v),len(m['f']),len(m['cp']),int(tem)])
            for A,l,sw,keep,ax,of in m['cp']:
                esc=np.abs(A[:3]).max(); W.f4('ce',[esc]); W.i16('cm',np.round(A[:3]/esc*32767)); W.i16('cp',np.round(A[3]/E))
                if tem: b,a0=np.polyfit(s0,sw,1) if np.ptp(s0)>1e-3 else (0,sw.mean()); W.f4('cs',[a0,b])
                W.u8('k',[0 if keep.all() else 1])
                if not keep.all(): W.u8('kb',np.packbits(keep,bitorder='little'))
                if pedra: W.u8('n0',[len(l)&255]); W.u8('n1',[len(l)>>8]); W.u8('ax',np.pad(ax,(0,-len(ax)%4)).reshape(-1,4)@np.array([1,4,16,64])); W.f4('uo',of)
                l=l*255; mu=l.mean(0); X=l-mu; x=np.linalg.svd(X,full_matrices=False)[2][0] if len(l)>2 else np.ones(3)/3**.5; x=x*np.sign(x.sum() or 1); p=X@x; a_,b_=p.min(),p.max(); q=np.round((p-a_)/max(b_-a_,1e-6)*31).astype(int); W.u8('c0',np.round((mu+x*a_).clip(0,255))); W.u8('c1',np.round((mu+x*b_).clip(0,255))); W.u8('l',zz(np.diff(q,prepend=0)))
        man['g'].append([g,L])
    # terreno: malha polar, só a altura e a luz
    tv,tl=a['tV'],a['tL']; ra=np.hypot(tv[:,0],tv[:,2]); na=int(np.argmax(ra>1e-6)); rr=ra[::na]; assert len(rr)*na==len(tv); an=np.arange(na)/na*2*np.pi; assert np.abs(tv[:,0]-(np.sin(an)[None]*rr[:,None]).reshape(-1)).max()<1e-3
    W.i16('ty',np.round(tv[:,1]/E)); l=np.round(np.sqrt(np.clip(tl/4,0,1))*255).astype(int); [W.u8('tl',np.diff(l[:,k],prepend=0)&255) for k in range(3)]; man['t']=[na,[round(float(x),4) for x in rr],46.0]
    if t=='selva':
        from cena_h import AGUA; X,Z=np.meshgrid(np.linspace(-31,34,100),np.linspace(-63.5,-20,76)); W.i16('ag',np.round((AGUA-H(X,Z))*500).clip(-30000,30000)); man['a']=dict(nx=100,nz=76,x=[-31,34],z=[-63.5,-20],y=AGUA)
    # onde dá para andar fora da arena
    j=json.load(open(f'dados/{t}/anda.json')); B=open(f'dados/{t}/anda.bin','rb').read(); n=j['n']; h=np.frombuffer(B,'<i2',n*n).reshape(n,n).astype(int); liv=np.unpackbits(np.frombuffer(B,'u1',offset=n*n*2),bitorder='little')[:n*n].reshape(n,n).astype(bool); alt=np.unpackbits(np.frombuffer(B,'u1',offset=n*n*2+(n*n+7)//8),bitorder='little')[:n*n].reshape(n,n)
    r=int(np.ceil((j['re']+2)/j['p'])); s0=n//2-r; h=h[s0:s0+2*r,s0:s0+2*r]; liv=liv[s0:s0+2*r,s0:s0+2*r]; perto=liv.copy()
    for _ in range(2): perto=perto|np.roll(perto,1,0)|np.roll(perto,-1,0)|np.roll(perto,1,1)|np.roll(perto,-1,1)
    h=np.where(perto,h//2,0); W.i16('nh',np.concatenate([x-(h[k-1] if k else 0) for k,x in enumerate(h)])); W.u8('nl',np.packbits(liv.reshape(-1),bitorder='little')); W.u8('nt',np.packbits(alt[s0:s0+2*r,s0:s0+2*r].reshape(-1),bitorder='little')); man['n']=dict(n=2*r,p=j['p'],ri=j['ri'],re=j['re'])
    off=0; S={}; blob=[]
    for k,v in W.b.items(): b=b''.join(v); S[k]=[off,len(b)]; off+=len(b); blob.append(b)
    man['s']=S; J=json.dumps(man,separators=(',',':')).encode(); raw=np.uint32(len(J)).tobytes()+J+b''.join(blob); z=zlib.compressobj(9,zlib.DEFLATED,-15,9); z=z.compress(raw)+z.flush(); open(f'dados/{t}/cena.bin','wb').write(z); print(t,'cena.bin',len(raw),'->',len(z),{k:len(zlib.compress(b''.join(v),9)) for k,v in W.b.items()})
if __name__=='__main__':
    for t in sys.argv[1:] or('selva','ruinas'): grava(t)
