# Armas modeladas peça por peça: lâminas com fio e sulco, cabos, guardas, tambor, canos, escudos com tábuas e rebites.
# Eixos: espada com a lâmina em +z, largura em x; arma de fogo com o cano em -x e o topo em +z; escudo de frente para +z. A mão fica na origem.
import sys,math,json,numpy as np; sys.path.insert(0,'/home/claude/arte')
import bpy
from mathutils.bvhtree import BVHTree; from mathutils import Vector
ACO,FERRO,LATAO,PAU,COURO,FITA,PEDRA,OXI,TINTA=range(9); TAM={ACO:.12,FERRO:.12,LATAO:.10,PAU:.11,COURO:.10,FITA:.085,PEDRA:.16,OXI:.10,TINTA:.16}
pi=math.pi; A_=np.array; sin,cos=np.sin,np.cos
class Peca:
    def __init__(s): s.V=[];s.N=[];s.U=[];s.C=[];s.M=[];s.F=[];s.n=0
    def junta(s,V,F,U,m,cor,brilho=0,ang=38,gasto=1.0):
        """V pontos, F triângulos, U em metros; separa as normais onde o ângulo passa de ang."""
        V=A_(V,float); F=A_(F,int); U=A_(U,float); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); a=np.linalg.norm(fn,axis=1); ok=a>1e-12; F=F[ok]; fn=fn[ok]/a[ok,None]; a=a[ok]; key=np.round(V*2e5).astype('i8'); _,pid=np.unique(key,axis=0,return_inverse=True); pid=pid.reshape(-1); inc={}
        for fi,f in enumerate(F):
            for v in f: inc.setdefault(pid[v],[]).append(fi)
        ca=math.cos(math.radians(ang)); novo={}; NV=[];NN=[];NU=[];NF=np.zeros_like(F)
        for fi,f in enumerate(F):
            for k,v in enumerate(f):
                L=inc[pid[v]]; g=[q for q in L if fn[q]@fn[fi]>ca]; n=(fn[g]*a[g,None]).sum(0); n/=np.linalg.norm(n)+1e-12; c=(v,tuple(np.round(n*40).astype(int)))
                if c not in novo: novo[c]=len(NV); NV.append(V[v]); NN.append(n); NU.append(U[v])
                NF[fi,k]=novo[c]
        NV,NN,NU=map(A_,(NV,NN,NU)); m_=np.broadcast_to(np.asarray(m),(len(V),)) if np.ndim(m) else None; cc=np.broadcast_to(np.asarray(cor,float),(len(NV),3)) if np.ndim(cor)==1 else None
        inv=np.zeros(len(NV),int)
        for (v,_),i in novo.items(): inv[i]=v
        C=cc if cc is not None else np.asarray(cor,float)[inv]; MM=np.full(len(NV),m) if m_ is None else m_[inv]; B=np.broadcast_to(np.asarray(brilho,float),(len(V),))[inv] if np.ndim(brilho) else np.full(len(NV),brilho)
        s.V.append(NV);s.N.append(NN);s.U.append(NU/A_([TAM[int(q)] for q in MM])[:,None]);s.C.append(np.array(C));s.M.append(np.stack([MM,B,np.full(len(NV),gasto)],1)); s.F.append(NF+s.n); s.n+=len(NV); return s
def anel(S,fecha=True,tampas=(1,1)):
    """S: [seções][pontos][3] → malha; u = volta, v = comprimento, em metros."""
    S=A_(S,float); m,k=S.shape[:2]
    if fecha: S=np.concatenate([S,S[:,:1]],1); k+=1
    d=np.linalg.norm(np.diff(S,axis=1),axis=2).mean(0); u=np.concatenate([[0],np.cumsum(d)]); c=S.mean(1); v=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]); 
    if v[-1]<1e-6: v=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(S,axis=0),axis=2).mean(1))])
    V=S.reshape(-1,3); U=np.stack(np.broadcast_arrays(u[None],v[:,None]),-1).reshape(-1,2); F=[]
    for i in range(m-1):
        for j in range(k-1): a=i*k+j; F+=[(a,a+1,a+k+1),(a,a+k+1,a+k)]
    V=list(V);U=list(U)
    for e,t in((0,tampas[0]),(m-1,tampas[1])):
        if not t: continue
        b=len(V); P=S[e]; q=P[:-1] if fecha else P; ax=np.abs(np.cross(q[len(q)//3]-q[0],q[2*len(q)//3]-q[0])).argmax(); ij=[x for x in range(3) if x!=ax]; V+=list(q)+[q.mean(0)]; U+=[x[ij] for x in q]+[q.mean(0)[ij]]; n=len(q)
        for j in range(n): F.append((b+n,b+(j+1)%n,b+j) if e==0 else (b+n,b+j,b+(j+1)%n))
    return A_(V),A_(F),A_(U)
def vira(F): return A_(F)[:,::-1]
def certo(V,F):   # triângulos para fora
    c=V.mean(0); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); vol=(V[F[:,0]]*np.cross(V[F[:,1]],V[F[:,2]])).sum(); return F if vol>0 else F[:,::-1]
def solido(p,S,m,cor,R=None,t=(0,0,0),**k):
    tp=k.pop('tampas',(1,1)); V,F,U=anel(S,tampas=tp); F=certo(V,F) if all(tp) else F
    if R is not None: V=V@A_(R).T
    return p.junta(V+A_(t),F,U,m,cor,**k)
EIXO={'z':np.eye(3),'x':A_([[0,0,1],[0,1,0],[-1,0,0.]]),'-x':A_([[0,0,-1],[0,1,0],[1,0,0.]]),'y':A_([[1,0,0],[0,0,1],[0,-1,0.]]),'-y':A_([[1,0,0],[0,0,-1],[0,1,0.]])}
def torno(p,perfil,m,cor,seg=28,eixo='z',t=(0,0,0),raio=None,ex=1.0,**k):
    """perfil: [(raio, altura)] girado no eixo; raio(θ,h) opcional muda o contorno (estrias); ex achata em y."""
    a=np.arange(seg)/seg*2*pi; S=[np.stack([(r*(raio(a,h) if raio else 1))*cos(a),(r*(raio(a,h) if raio else 1))*sin(a)*ex,np.full(seg,h)],1) for r,h in perfil]; return solido(p,S,m,cor,EIXO[eixo],t,**k)
def cx(p,x0,x1,y0,y1,z0,z1,m,cor,b=.002,R=None,t=(0,0,0),**k):   # caixa com quinas chanfradas
    def r(e,z): xa,xb,ya,yb=x0+e,x1-e,y0+e,y1-e; q=min(b,(xb-xa)/2.01,(yb-ya)/2.01); return [(xa+q,ya,z),(xb-q,ya,z),(xb,ya+q,z),(xb,yb-q,z),(xb-q,yb,z),(xa+q,yb,z),(xa,yb-q,z),(xa,ya+q,z)]
    bz=min(b,(z1-z0)/2.01); return solido(p,[r(b,z0),r(0,z0+bz),r(0,z1-bz),r(b,z1)],m,cor,R,t,**k)
def tubo(p,pts,r,m,cor,seg=10,ex=1.0,**k):   # cano que segue uma linha
    P=A_(pts,float); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; up=A_([0,1,0.]) if abs(T[0]@A_([0,1,0]))<.8 else A_([1,0,0.]); S=[]; a=np.arange(seg)/seg*2*pi; r=np.broadcast_to(r,(len(P),))
    sv=np.cross(T[0],up); sv/=np.linalg.norm(sv)
    for q,tt,rr in zip(P,T,r): sv=sv-tt*(sv@tt); sv/=np.linalg.norm(sv); u=np.cross(sv,tt); S.append(q+np.outer(cos(a)*rr,sv)+np.outer(sin(a)*rr*ex,u))
    return solido(p,S,m,cor,**k)
def rebite(p,c,n,r,m,cor,h=.45):   # meia esfera virada para n
    n=A_(n,float); n/=np.linalg.norm(n); s=np.cross(n,[0,0,1] if abs(n[2])<.9 else [1,0,0]); s/=np.linalg.norm(s); u=np.cross(n,s); a=np.arange(10)/10*2*pi; S=[A_(c)+np.outer(cos(a)*rr,s)+np.outer(sin(a)*rr,u)+n*hh for rr,hh in((r,-r*.2),(r,0),(r*.86,r*h*.62),(r*.5,r*h*.93),(r*.12,r*h))]; return solido(p,S,m,cor,ang=60)
# ---- lâminas: cada seção tem fio, chanfro, plano e sulco
def lamina(p,z0,L,larg,esp,m,cor,ponta='reta',sulco=(0,0,0),curva=None,onda=None,n=46,fio=.0012,chanfro=.24,cor2=None,brilho=0,mel=None,ang=24):
    """larg(t), esp(t): meia largura e meia espessura ao longo de t (0 a 1). sulco: (meia largura relativa, fundo relativo, até onde vai). mel: brilho no sulco."""
    ts=np.concatenate([np.linspace(0,.86,n-12),np.linspace(.875,1,12)]); S=[];CO=[];BR=[]
    for t in ts:
        w=larg(t); e=esp(t); 
        if ponta=='reta': k=1 if t<.88 else math.sqrt(max(0,1-((t-.88)/.12)**1.7))
        elif ponta=='longa': k=1 if t<.74 else max(0,1-((t-.74)/.26)**1.35)
        else: k=1
        w=max(w*k,.0006); e=max(e*(k**.55),.0004); sw=sulco[0]*w*(1 if t<sulco[2] else max(0,1-(t-sulco[2])/.05)) if sulco[0] else 0; sd=e*(1-sulco[1]) if sw>0 else e; c=(1-chanfro)*w
        pf=[(w,0),(c,e*.93),(max(sw*1.18,w*.06),e),(max(sw*.55,w*.03),sd),(0,sd),(-max(sw*.55,w*.03),sd),(-max(sw*1.18,w*.06),e),(-c,e*.93),(-w,0),(-c,-e*.93),(-max(sw*1.18,w*.06),-e),(-max(sw*.55,w*.03),-sd),(0,-sd),(max(sw*.55,w*.03),-sd),(max(sw*1.18,w*.06),-e),(c,-e*.93)]
        if onda: pf=[(x+ (onda(t,np.sign(x)) if abs(x)>w*.5 else 0)*k,y) for x,y in pf]
        dx=curva(t) if curva else (0,0,0); S.append([(x+dx[0],y+dx[1],z0+t*L+dx[2]) for x,y in pf])
        CO+=[A_(cor)*(1.12 if abs(x)>c*.98 else 1) if cor2 is None or abs(x)>c*.98 else A_(cor2 if abs(x)<=max(sw*1.2,w*.07) and sw>0 else cor) for x,y in pf]; BR+=[(mel or 0) if (sw>0 and abs(x)<=sw*.6 and t<sulco[2]) else 0 for x,y in pf]
    V,F,U=anel(S,tampas=(1,1)); F=certo(V,F); k=17; m0=len(ts)*k; C=np.zeros((len(V),3)); B=np.zeros(len(V)); C[:]=cor
    for i in range(len(ts)):
        for j in range(k): C[i*k+j]=CO[i*16+j%16]; B[i*k+j]=BR[i*16+j%16]
    U=U.copy(); return p.junta(V,F,U,m,C,brilho=B,ang=ang)
cres=lambda pts:(lambda t:float(np.interp(t,[q[0] for q in pts],[q[1] for q in pts])))
def punho(p,z0,z1,r0,r1,m,cor,ex=.78,seg=20,bojo=.12,voltas=0,cor2=None):   # cabo com leve bojo; voltas: aros de arame
    h=np.linspace(0,1,14); torno(p,[((r0+(r1-r0)*q)*(1+bojo*math.sin(pi*q)),z0+(z1-z0)*q) for q in h],m,cor,seg=seg,ex=ex,ang=60)
    for i in range(voltas): q=(i+.5)/voltas; r=(r0+(r1-r0)*q)*(1+bojo*math.sin(pi*q))+.0004; z=z0+(z1-z0)*q; a=np.linspace(0,2*pi,21); tubo(p,[(r*cos(x),r*sin(x)*ex,z) for x in a],.0011,LATAO,cor2,seg=6)
AO_=(.62,.63,.65); FE=(.33,.32,.31); OURO=(1.0,.70,.27); LT=(.80,.56,.25); BRZ=(.62,.36,.17); NOG=(.20,.095,.045); PRE=(.055,.050,.048); COU=(.17,.085,.042); AZ=(.075,.080,.095)
def espada(i,T):
    p=Peca(); sel=T=='selva'
    if sel and i==0:   # espada curta, larga, de mato
        lamina(p,.085,.62,cres([(0,.026),(.12,.024),(.55,.031),(.80,.034),(1,.030)]),cres([(0,.0044),(1,.0026)]),ACO,AO_,sulco=(.20,.45,.62),chanfro=.30); cx(p,-.068,.068,-.013,.013,.066,.086,LATAO,LT,.004); [torno(p,[(.001,-.013),(.010,-.010),(.0135,0),(.010,.010),(.001,.013)],LATAO,LT,seg=16,eixo='x',t=(s*.070,0,.076),ang=60) for s in(-1,1)]
        punho(p,-.062,.066,.0165,.0150,PAU,NOG,voltas=5,cor2=LT); torno(p,[(.015,-.064),(.0235,-.070),(.0275,-.084),(.0235,-.099),(.012,-.106),(.001,-.107)],LATAO,LT,seg=26,ex=.8,ang=50); rebite(p,(0,.0185,-.084),(0,1,0),.0085,LATAO,OURO); return p,.705
    if sel and i==1:   # katana: curva, linha de têmpera, guarda vazada e cabo trançado
        L=.72; cv=lambda t:(.050*(t**1.9),0,0); ts=np.concatenate([np.linspace(0,.93,40),np.linspace(.945,1,7)]); S=[];CO=[]
        for t in ts:
            k=1 if t<.945 else max(.03,1-((t-.945)/.055)**1.7); w=.0158-.0035*t; e=(.0036-.0008*t)*k**.6; x0=cv(t)[0]; f=w*(1-2*k); cst=w; ln=cst-f; h=f+ln*(.31+(.05*math.sin(t*46)+.025*math.sin(t*97+1))*k); rd=f+ln*.68; pf=[(f,0),(h,e*.62),(rd,e),(cst,e*.72),(cst+.0006,0),(cst,-e*.72),(rd,-e),(h,-e*.62)]; S.append([(x+x0,y,.075+t*L) for x,y in pf]); CO+=[(.93,.94,.96),(.90,.91,.93),(.50,.51,.54),(.44,.45,.48),(.44,.45,.48),(.44,.45,.48),(.50,.51,.54),(.90,.91,.93)]
        V,F,U=anel(S); F=certo(V,F); C=np.zeros((len(V),3)); C[:]=(.6,.6,.62)
        for a in range(len(ts)):
            for j in range(9): C[a*9+j]=CO[a*8+j%8]
        p.junta(V,F,U,ACO,C,ang=20); torno(p,[(.0165,.068),(.018,.073),(.0165,.086)],LATAO,LT,seg=20,ex=.55); a8=lambda a,h:1+.045*cos(4*a); torno(p,[(.020,.0615),(.037,.0610),(.0392,.0635),(.037,.0670),(.020,.0668)],FERRO,(.10,.095,.09),seg=48,raio=a8,ang=35); [rebite(p,(.026*cos(q),.026*sin(q),.0672),(0,0,1),.0052,LATAO,OURO) for q in(0,pi/2,pi,3*pi/2)]
        torno(p,[(.0165,.061),(.0175,.056),(.0165,.052)],LATAO,LT,seg=22,ex=.74); punho(p,-.165,.053,.0158,.0148,FITA,(.105,.10,.115),ex=.74,bojo=-.06); torno(p,[(.0152,-.163),(.0175,-.168),(.0170,-.178),(.010,-.184),(.001,-.185)],LATAO,(.12,.11,.10),seg=22,ex=.76); return p,.795
    if sel and i==2:   # dourada, com pedra de jade
        lamina(p,.100,.74,cres([(0,.021),(.06,.027),(.5,.024),(.78,.029),(1,.024)]),cres([(0,.0050),(1,.0028)]),LATAO,OURO,ponta='longa',sulco=(.30,.55,.70),cor2=(.55,.30,.08)); torno(p,[(.024,.070),(.030,.080),(.026,.102),(.001,.104)],LATAO,OURO,seg=26,ex=.62)
        for s in(-1,1): q=np.linspace(0,1,18); tubo(p,[(s*(.018+.082*x),0,.082+.050*x**2.2-.018*math.sin(pi*x)) for x in q],.0105*(1-.62*q)+.001,LATAO,OURO,seg=12,ex=.75); torno(p,[(.001,-.012),(.009,-.007),(.011,0),(.009,.007),(.001,.012)],LATAO,LT,seg=14,t=(s*.101,0,.136),ang=60)
        for s in(-1,1): torno(p,[(.013,0),(.0125,.004),(.008,.0072),(.001,.0082)],PEDRA,(.10,.55,.33),seg=20,eixo='y' if s>0 else '-y',t=(0,s*.0155,.085),ang=60); torno(p,[(.0165,-.001),(.0165,.003),(.0130,.0036)],LATAO,OURO,seg=22,eixo='y' if s>0 else '-y',t=(0,s*.0150,.085),tampas=(0,0))
        punho(p,-.075,.070,.0168,.0155,FITA,(.13,.035,.030),voltas=0); torno(p,[(.0158,-.073),(.022,-.079),(.0245,-.088),(.018,-.098),(.001,-.100)],LATAO,OURO,seg=24,ex=.85); torno(p,[(.0125,0),(.0140,-.006),(.009,-.015),(.001,-.018)],PEDRA,(.10,.55,.33),seg=20,t=(0,0,-.097),ang=60); return p,.84
    if i==0:   # espadão das ruínas: aço velho e cheio de dentes
        rg=np.random.RandomState(4); de=[(rg.uniform(.12,.9),rg.choice([-1,1]),rg.uniform(.002,.0055),rg.uniform(.004,.010)) for _ in range(15)]; on=lambda t,s:-s*sum(a*math.exp(-((t-c)/w)**2) for c,q,a,w in de if q==s)
        lamina(p,.135,1.02,cres([(0,.034),(.10,.036),(.13,.043),(.75,.038),(1,.034)]),cres([(0,.0075),(1,.0040)]),FERRO,(.27,.262,.25),sulco=(.26,.5,.55),onda=on,n=90,chanfro=.26,cor2=(.13,.122,.115)); cx(p,-.026,.026,-.0085,.0085,.085,.140,FERRO,(.36,.35,.33),.003)
        cx(p,-.128,.128,-.014,.014,.070,.092,FERRO,FE,.005); [solido(p,[[(s*(.118+.004*q)+x*(1-.55*q),y*(1-.5*q),.074+.052*q) for x,y in((-.009,-.012),(.009,-.012),(.011,0),(.009,.012),(-.009,.012),(-.011,0))] for q in np.linspace(0,1,5)],FERRO,FE) for s in(-1,1)]
        punho(p,-.205,.070,.0185,.0165,COURO,COU,bojo=.06); [torno(p,[(.0178,z-.004),(.0205,z-.002),(.0205,z+.002),(.0178,z+.004)],FERRO,FE,seg=20,ex=.8,tampas=(0,0)) for z in(-.198,-.068,.062)]; torno(p,[(.001,-.017),(.022,-.016),(.031,-.009),(.033,0),(.031,.009),(.022,.016),(.001,.017)],FERRO,FE,seg=34,eixo='y',t=(0,0,-.236)); [rebite(p,(0,s*.016,-.236),(0,s,0),.011,LATAO,BRZ) for s in(-1,1)]; return p,1.155
    if i==1:   # lâmina longa, fina e clara
        lamina(p,.105,.95,cres([(0,.0235),(.7,.0185),(1,.0140)]),cres([(0,.0052),(1,.0028)]),ACO,(.58,.60,.63),ponta='longa',sulco=(.24,.6,.60),cor2=(.34,.35,.38),n=54); cx(p,-.019,.019,-.0095,.0095,.078,.108,ACO,(.42,.43,.45),.003)
        for s in(-1,1): q=np.linspace(0,1,20); tubo(p,[(s*(.012+.105*x),0,.080+.034*x**2.4) for x in q],.0078-.0025*q,ACO,(.40,.41,.43),seg=12,ex=.9); torno(p,[(.001,-.0105),(.008,-.007),(.0105,0),(.008,.007),(.001,.0105)],ACO,(.44,.45,.47),seg=16,t=(s*.119,0,.117),ang=60)
        torno(p,[(.001,-.013),(.0130,-.0125),(.0150,0),(.0130,.0125),(.001,.013)],ACO,(.40,.41,.43),seg=22,eixo='y',t=(0,0,.082)); punho(p,-.160,.072,.0162,.0142,FITA,(.075,.095,.16),bojo=.05); torno(p,[(.0146,-.158),(.0170,-.163),(.0150,-.169)],ACO,(.42,.43,.45),seg=22,ex=.8); torno(p,[(.013,-.167),(.021,-.180),(.0275,-.200),(.0255,-.212),(.012,-.217),(.001,-.218)],ACO,(.42,.43,.45),seg=6,ex=.72,ang=20); return p,1.055
    # montante vermelho: lâmina ondulada com brasa no sulco
    ond=lambda t,s:.0085*math.sin(t*2*pi*7.5+.4)*min(1,t*7); lamina(p,.150,1.08,cres([(0,.0285),(.8,.0245),(1,.020)]),cres([(0,.0066),(1,.0036)]),FERRO,(.21,.055,.046),ponta='longa',sulco=(.22,.75,.74),onda=ond,n=120,cor2=(.30,.05,.02),mel=1.0,chanfro=.34); solido(p,[[(x,y,z) for x,y in((-w,0),(-w*.7,-.0085),(w*.7,-.0085),(w,0),(w*.7,.0085),(-w*.7,.0085))] for w,z in((.024,.085),(.022,.10),(.030,.132),(.052,.146),(.030,.158),(.026,.166))],FERRO,(.17,.15,.145),ang=25)
    for s in(-1,1): q=np.linspace(0,1,22); tubo(p,[(s*(.016+.120*x),0,.084+.030*math.sin(x*pi*.9)+.020*x**4) for x in q],.0115*(1-.75*q)+.0012,FERRO,(.16,.145,.14),seg=10,ex=.8); tubo(p,[(s*(.055+.020*x),0,.106+.040*x) for x in np.linspace(0,1,8)],.006*(1-np.linspace(0,1,8))+.0008,FERRO,(.16,.145,.14),seg=8)
    torno(p,[(.019,.070),(.025,.082),(.019,.098)],LATAO,BRZ,seg=20,ex=.75); punho(p,-.230,.072,.0180,.0160,COURO,(.10,.030,.026),bojo=.05,voltas=9,cor2=BRZ); torno(p,[(.0165,-.228),(.024,-.236),(.030,-.254),(.022,-.274),(.010,-.288),(.001,-.300)],FERRO,(.17,.15,.145),seg=8,ex=.85,ang=22); rebite(p,(0,.024,-.254),(0,1,0),.0105,PEDRA,(.55,.05,.03),h=.8); return p,1.23
def guarda(p,x0,x1,z0,prof,m,cor,r=.0032): a=np.linspace(0,pi,22); xm,h=(x0+x1)/2,(x1-x0)/2; tubo(p,[(xm-h*cos(q),0,z0-prof*math.sin(q)**.72) for q in a],r,m,cor,seg=8,ex=1.5)
def gatilho(p,x,z,m,cor,h=.021): q=np.linspace(0,1,9); tubo(p,[(x+.0055*math.sin(k*pi)-.002*k,0,z-h*k) for k in q],.0026-.0011*q,m,cor,seg=8,ex=1.7)
def fogo(i,T):
    p=Peca(); sel=T=='selva'; ME=(.46,.465,.475) if sel else (.085,.085,.092); MM=ACO if sel else OXI; PA=NOG if sel else (.070,.034,.020); DE=LT if sel else (.42,.27,.11)
    if i==0:   # revólver de seis tiros
        zc=.070; oct_=lambda a,h:1/np.maximum(cos((a+pi/8)%(pi/4)-pi/8),.5)*.96
        torno(p,[(.0072,.196),(.0098,.1962),(.0105,.1945),(.0105,.055)],MM,ME,seg=24,eixo='-x',t=(.0,0,zc),raio=None,tampas=(0,0)); torno(p,[(.0046,.150),(.0046,.196),(.0074,.1964)],OXI,(.02,.02,.022),seg=16,eixo='-x',t=(0,0,zc),tampas=(1,0)); cx(p,-.194,-.050,-.0032,.0032,zc+.0085,zc+.0140,MM,ME,.0012); cx(p,-.193,-.181,-.0016,.0016,zc+.0135,zc+.0215,MM,ME,.0008)
        torno(p,[(.0062,.178),(.0070,.1765),(.0070,.055)],MM,ME,seg=16,eixo='-x',t=(0,0,zc-.0165)); torno(p,[(.0030,.187),(.0042,.186),(.0042,.177)],MM,ME,seg=12,eixo='-x',t=(0,0,zc-.0165)); es=lambda a,h:1-.115*np.clip(cos(6*a),.35,1)*np.where((h>-.016)&(h<.0135),1,0)*0+0
        R0=.0225; a=np.arange(72)/72*2*pi; S=[]
        for h in np.concatenate([[-.0212,-.0205],np.linspace(-.016,.010,8),[.0145,.0205,.0212]]):   # tambor com seis caneluras
            k=np.clip((h+.017)/.006,0,1)*1.0 if h<.012 else 0; k=1 if -.012<h<.0125 else np.clip((.0160-h)/.0035,0,1) if h>=.0125 else np.clip((h+.0160)/.004,0,1); c=np.clip((np.cos(6*a)-.45)/.55,0,1)**.6; r=(R0-(.0009 if abs(h)>.0208 else 0))*(1-.17*c*(k if h>-.006 else k*np.clip((h+.016)/.010,0,1))); S.append(np.stack([np.full(72,-.0265+h*-1.0),r*cos(a),r*sin(a)+zc-.0085],1))
        solido(p,S,MM,ME,ang=30)
        for q in range(6): b=q*pi/3+pi/6; torno(p,[(.0050,0),(.0050,.0006)],OXI,(.015,.015,.017),seg=12,eixo='-x',t=(-.0265-.0212,.0140*cos(b),.0140*sin(b)+zc-.0085))
        cx(p,-.0530,.0020,-.0088,.0088,zc+.0125,zc+.0195,MM,ME,.0022); cx(p,-.0545,-.0480,-.0110,.0110,zc-.034,zc+.0180,MM,ME,.002); cx(p,-.0030,.0230,-.0115,.0115,zc-.036,zc+.0165,MM,ME,.0035); cx(p,-.0545,.0190,-.0090,.0090,zc-.0385,zc-.0315,MM,ME,.002)   # armação
        solido(p,[[(x+.0165+dx,y*w,zc+.004+z) for x,y in((0,-1),(0,1),(l,1),(l,-1))] for z,dx,l,w in((0,0,.012,.0042),(.012,.003,.011,.0042),(.021,.009,.009,.0050),(.026,.017,.007,.0062),(.0285,.0215,.003,.0060))],MM,ME)   # cão
        guarda(p,-.0400,.0090,zc-.0370,.027,LATAO if not sel else MM,DE if not sel else ME); gatilho(p,-.0130,zc-.0365,MM,ME)
        S=[]                                                                                                         # cabo curvo de madeira
        for k in np.linspace(0,1,18): x=.0075+.052*k**1.35; z=zc-.030-.082*k; w=.0148+.0045*math.sin(pi*k*.9)+.006*k**3; e=.0125+.0030*math.sin(pi*k)+.0025*k**2; an=.55*k; q=np.arange(20)/20*2*pi; S.append([(x+w*cos(b)*cos(an*.6),e*sin(b),z+w*cos(b)*math.sin(an*.6)*.6) for b in q])
        solido(p,S,PAU,PA,ang=50); [rebite(p,(.0185,s*.0150,zc-.058),(0,s,0),.0050,LATAO,DE) for s in(-1,1)]; [rebite(p,(-.045+.014*k,s*.0112,zc-.026),(0,s,0),.0022,MM,ME) for s in(-1,1) for k in(0,3.7)]
        pv=Peca(); [pv.__dict__.update({q:getattr(p,q)}) for q in('V','N','U','C','M','F','n')]; return p,(-.200,0,zc),(.026,0,zc-.062)
    if i==1:   # dois canos serrados, cães por fora
        zc=.052
        for s in(-1,1): torno(p,[(.0092,.300),(.0112,.3005),(.0122,.2985),(.0125,.10),(.0138,.030)],MM,ME,seg=26,eixo='-x',t=(0,s*.0126,zc),tampas=(0,0)); torno(p,[(.0088,.225),(.0088,.2995),(.0094,.3003)],OXI,(.018,.018,.02),seg=18,eixo='-x',t=(0,s*.0126,zc),tampas=(1,0))
        cx(p,-.300,-.030,-.0045,.0045,zc+.0075,zc+.0128,MM,ME,.0012); cx(p,-.296,-.030,-.0040,.0040,zc-.0120,zc-.0075,MM,ME,.001); rebite(p,(-.292,0,zc+.0125),(0,0,1),.0028,LATAO,OURO)
        S=[]                                                                                                         # telha de madeira
        for k in np.linspace(0,1,12): x=-.225+.185*k; w=.0225+.0035*math.sin(pi*k); h=.0165+.0060*math.sin(pi*k**.8)-.007*(1-k)**4; q=np.linspace(pi,2*pi,15); S.append([(x,w*cos(b),zc-.0035+h*1.2*sin(b)) for b in q]+[(x,w*.55,zc-.002),(x,-w*.55,zc-.002)])
        solido(p,S,PAU,PA,ang=45); cx(p,-.040,.040,-.0245,.0245,zc-.028,zc+.0135,MM,ME,.0045); [cx(p,-.032,.030,s*.0245-.0008,s*.0245+.0008,zc-.022,zc+.006,LATAO,DE,.0006) for s in(-1,1)]
        for s in(-1,1): q=np.linspace(0,1,12); tubo(p,[(.004+.020*k+.010*k**3,s*(.0225),zc+.008+.024*math.sin(k*pi*.62)) for k in q],.0052*(1-.35*q),MM,ME,seg=10,ex=.75); rebite(p,(.006,s*.0275,zc+.002),(0,s,0),.0048,MM,ME)
        guarda(p,-.026,.038,zc-.0270,.029,MM,ME); gatilho(p,-.003,zc-.0270,LATAO,DE); gatilho(p,.012,zc-.0270,LATAO,DE)
        S=[]
        for k in np.linspace(0,1,20): x=.032+.105*k**.95; z=zc-.006-.080*k**1.25; w=.0205-.0035*math.sin(pi*k)+.0040*k**3; e=.0190-.0045*math.sin(pi*k*.9)+.002*k; an=.62*min(1,k*1.4); q=np.arange(20)/20*2*pi; S.append([(x+w*sin(b)*math.sin(an),e*cos(b),z+w*sin(b)*math.cos(an)) for b in q])
        solido(p,S,PAU,PA,ang=50); [rebite(p,(.105,s*.0155,zc-.047),(0,s,0),.0040,LATAO,DE) for s in(-1,1)]; return p,(-.304,0,zc),(.082,0,zc-.040)
    zc=.058   # espingarda de repetição
    torno(p,[(.0090,.560),(.0112,.5605),(.0118,.5585),(.0118,.060),(.0135,.020)],MM,ME,seg=26,eixo='-x',t=(0,0,zc),tampas=(0,0)); torno(p,[(.0086,.47),(.0086,.5595),(.0092,.5602)],OXI,(.018,.018,.02),seg=18,eixo='-x',t=(0,0,zc),tampas=(1,0)); torno(p,[(.0060,.505),(.0095,.500),(.0112,.490),(.0112,.03)],MM,ME,seg=20,eixo='-x',t=(0,0,zc-.0255)); rebite(p,(-.548,0,zc+.0112),(0,0,1),.0032,LATAO,OURO); cx(p,-.500,-.482,-.0135,.0135,zc-.036,zc+.0125,MM,ME,.003)
    S=[]                                                                                                             # telha com sulcos para a mão
    for k in np.linspace(0,1,49): x=-.365+.170*k; g=.0014*(.5+.5*math.cos(k*2*pi*12)) if .10<k<.90 else 0; r=.0205+.0020*math.sin(pi*k)-g-(.004*(1-min(1,k/.05))+.004*(1-min(1,(1-k)/.05))); q=np.arange(20)/20*2*pi; S.append([(x,r*cos(b),zc-.0255+r*.92*sin(b)) for b in q])
    solido(p,S,PAU,PA,ang=50); cx(p,-.060,.095,-.0185,.0185,zc-.040,zc+.0170,MM,ME,.0050); cx(p,-.020,.045,-.0192,-.0178,zc-.010,zc+.010,OXI,(.02,.02,.022),.0006); cx(p,-.050,.030,-.0070,.0070,zc-.0415,zc-.0385,OXI,(.02,.02,.022),.0008); [rebite(p,(x,s*.0186,zc-.028),(0,s,0),.0030,MM,ME) for s in(-1,1) for x in(.015,.078)]
    if not sel: [cx(p,-.040,.080,s*.0187-.0006,s*.0187+.0006,zc-.022,zc-.013,LATAO,DE,.0005) for s in(-1,1)]
    guarda(p,.030,.092,zc-.0390,.030,MM,ME); gatilho(p,.056,zc-.0390,LATAO,DE,h=.023); S=[]                          # coronha
    for k in np.linspace(0,1,26): x=.088+.300*k; f=1/(1+math.exp(-(k-.36)*17)); z=zc-.012-.030*math.sin(min(1,k/.36)*pi/2)-.034*k; hh=.0190*(1-f)+.0190+(.020*f)*(.55+.45*k)+(-.0085 if k<.02 else 0); hh=(.0205 if k<.12 else .0185)*(1-f)+(.034+.018*k)*f; w=.0165*(1-f)+(.0178+.003*k)*f; q=np.arange(22)/22*2*pi; S.append([(x+.010*k*sin(b)*0,w*np.sign(cos(b))*abs(cos(b))**.85,z+hh*np.sign(sin(b))*abs(sin(b))**.9) for b in q])
    solido(p,S,PAU,PA,ang=50); x=.388; S=[[(x+dx,.0205*e*np.sign(cos(b))*abs(cos(b))**.8,zc-.076+.0515*e*np.sign(sin(b))*abs(sin(b))**.85) for b in np.arange(22)/22*2*pi] for dx,e in((-.002,.99),(.000,1.02),(.012,1.02),(.015,.94))]; solido(p,S,COURO,(.05,.042,.038),ang=40); return p,(-.564,0,zc),(.135,0,zc-.038)
def aro(p,R,larg,alt,m,cor,z=0,seg=64,ex=None):   # aro de metal com meia-cana na frente e dobra atrás
    pf=[(R-larg,z+.002),(R-larg*.92,z+alt*.75),(R-larg*.5,z+alt),(R-larg*.08,z+alt*.75),(R+.003,z+alt*.1),(R+.002,z-.014),(R-larg*.4,z-.015),(R-larg,z-.004)]; a=np.arange(seg)/seg*2*pi; fx=ex or (lambda a:1); S=[[(r*fx(b)*cos(b),r*fx(b)*sin(b),h) for r,h in pf] for b in list(a)+[2*pi]]; V,F,U=anel(S,tampas=(0,0)); 
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); c=V[F].mean(1); m_=A_([(R-larg/2)*c[:,0]/np.hypot(c[:,0],c[:,1]),(R-larg/2)*c[:,1]/np.hypot(c[:,0],c[:,1]),np.full(len(c),z)]).T; F=F if ((c-m_)*fn).sum()>0 else F[:,::-1]; return p.junta(V,F,U[:,::-1],m,cor,ang=45)
def costas(p,r,z,m=COURO,cor=COU):   # correias de segurar
    q=np.linspace(-1,1,16); [tubo(p,[(sx,.13*k,z-.030*(1-k*k)-.004) for k in q],.0055,m,cor,seg=8,ex=2.6) for sx in(-.055,.075)]
def escudo(i,T):
    p=Peca()
    if T=='selva':   # madeira: sete tábuas arqueadas, aro de ferro, rebites e umbo
        R=.305; cor=[(.30,.155,.075),(.25,.125,.058),(.33,.175,.085),(.27,.14,.066),(.31,.16,.078),(.24,.12,.056),(.29,.15,.072)]; W=2*R/7; bo=lambda x,y:.045*(1-(x*x+y*y)/(R*R))
        for k in range(7):
            x0,x1=-R+k*W+.0012,-R+(k+1)*W-.0012; q=np.linspace(-1,1,17); S=[]
            for u in q:
                xs=[x0,x0+.0025,(x0*2+x1)/3,(x0+2*x1)/3,x1-.0025,x1]; mx=max(abs(x0),abs(x1)); ym=math.sqrt(max(1e-4,(R-.004)**2-min(abs(x0),abs(x1))**2)) if x0*x1>0 else R-.004; fr=[]; tr=[]
                for x,d in zip(xs,(-.003,0,.0006,.0006,0,-.003)): y=u*math.sqrt(max(1e-5,(R-.004)**2-x*x)); fr.append((x,y,bo(x,y)+d)); tr.append((x,y,bo(x,y)-.013))
                S.append(fr+tr[::-1])
            solido(p,S,PAU,cor[k],ang=35)
        aro(p,R,.030,.013,FERRO,(.42,.41,.40)); [rebite(p,((R-.015)*cos(a),(R-.015)*sin(a),.0125),(0,0,1),.0065,FERRO,(.50,.49,.47)) for a in np.arange(18)/18*2*pi]
        torno(p,[(.098,.043),(.100,.047),(.092,.050),(.074,.051),(.068,.060),(.058,.080),(.040,.095),(.018,.103),(.001,.105)],FERRO,(.44,.43,.42),seg=40,ang=32); [rebite(p,(.085*cos(a),.085*sin(a),.0500),(0,0,1),.0058,LATAO,LT) for a in np.arange(8)/8*2*pi]
        for a in(pi/4,3*pi/4,5*pi/4,7*pi/4): c,s=cos(a),sin(a); q=np.linspace(.095,.285,9); S=[[(r*c-w*s,r*s+w*c,bo(r*c,r*s)+h) for w,h in((-.013,.000),(-.011,.0045),(.011,.0045),(.013,.000))] for r in q]; solido(p,S,FERRO,(.40,.39,.38),ang=30); [rebite(p,(r*c,r*s,bo(r*c,r*s)+.0045),(0,0,1),.0050,FERRO,(.50,.49,.47)) for r in(.135,.19,.245)]
        costas(p,R,-.012); return p
    if i==0:   # broquel de ferro: anéis batidos, ponta no meio e amassados
        R=.265; pf=[(R-.020,.020),(.215,.030),(.205,.036),(.196,.030),(.150,.042),(.142,.049),(.133,.043),(.100,.052),(.092,.058)]; torno(p,[(R-.012,.004),(R-.020,.018)]+pf[1:]+[(.080,.060),(.001,.061)],FERRO,(.36,.35,.34),seg=56,ang=30,raio=lambda a,h:1+.006*np.sin(3*a+1)+.004*np.sin(7*a),tampas=(0,0)); torno(p,[(.001,-.004),(R-.012,-.004),(R-.012,.004)],COURO,COU,seg=48,tampas=(0,0)); aro(p,R,.024,.016,FERRO,(.44,.43,.41),z=.004)
        torno(p,[(.078,.058),(.082,.064),(.070,.069),(.055,.075),(.038,.090),(.022,.112),(.010,.140),(.001,.158)],FERRO,(.40,.39,.38),seg=10,ang=24); [rebite(p,((R-.012)*cos(a),(R-.012)*sin(a),.0195),(0,0,1),.0062,LATAO,BRZ) for a in np.arange(16)/16*2*pi]; [rebite(p,(.172*cos(a),.172*sin(a),.0375),(0,0,1),.0055,FERRO,(.48,.47,.45)) for a in np.arange(12)/12*2*pi+.13]; costas(p,R,-.004); return p
    if i in(1,2):   # escudo de cavaleiro: chapa curva em ponta, moldura, campo pintado e espinhos no centro
        al,la=(.40,.275) if i==1 else (.47,.245); campo=(.055,.075,.115) if i==1 else (.66,.60,.48); mold=(.46,.455,.45) if i==1 else LT; mm=ACO if i==1 else LATAO
        def larg(v): return la*(1.0 if v<.42 else max(0,1-((v-.42)/.58)**2.05)**.72) if i==1 else la*min(1,(v/.10+.35))**.35*(1.0 if v<.36 else max(0,1-((v-.36)/.64)**1.75)**.80)
        Zc=lambda x,y:.075*(1-(x/la)**2)-.018*(y/al)**2; ny,nx=30,22
        def chapa(esc,dz,m,cor,ang=40,gros=0):
            S=[]
            for j in range(ny+1):
                v=j/ny; y=(1-2*v)*al*esc; w=max(.002,larg(min(1,v))*esc); fr=[((2*k/nx-1)*w,y+(.030*(1-abs(2*k/nx-1)**1.5)*(1-v)**9 if i==1 else .0),0) for k in range(nx+1)]; S.append([(x,yy,Zc(x,yy)+dz) for x,yy,_ in fr])
            V,F,U=anel(S,fecha=False,tampas=(0,0)); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); F=F if fn[:,2].sum()>0 else F[:,::-1]; p.junta(V,F,U,m,cor,ang=ang)
        chapa(.93,.004,TINTA,campo); S=[]; 
        vs=np.linspace(0,1,40); bor=[(-larg(v)*1,(1-2*v)*al+(.0),v) for v in vs]+[(larg(v),(1-2*v)*al,v) for v in vs[::-1][1:]]; topo=[((2*k/14-1)*larg(0),al+(.030*(1-abs(2*k/14-1)**1.5) if i==1 else 0),0) for k in range(14,-1,-1)][1:-1]; P=[(x,y,Zc(x,y)) for x,y,_ in bor+topo]; P=A_(P+[P[0]]); d=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]); P=np.stack([np.interp(np.linspace(0,d[-1],88),d,P[:,k]) for k in range(3)],1); tubo(p,P,.0125,mm,mold,seg=10,ex=.8)
        chapa(.99,-.010,PAU if i==1 else COURO,(.15,.08,.04)); V0=p.F[-1]; p.F[-1]=V0[:,::-1]; p.N[-1]=-p.N[-1]
        def fita(pts,w,m,cor,h=.0055): S=[]; Q=A_(pts,float); T=np.gradient(Q,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; w=np.broadcast_to(w,(len(Q),)); [S.append([(x-t[1]*o,y+t[0]*o,Zc(x-t[1]*o,y+t[0]*o)+.004+hh) for o,hh in((-ww,0),(-ww*.8,h),(ww*.8,h),(ww,0))]) for (x,y),t,ww in zip(Q,T,w)]; solido(p,S,m,cor,ang=30)
        if i==1:   # faixa em cruz com espinhos
            fita([(0,y) for y in np.linspace(al*.90,-al*.88,20)],.017,ACO,mold); fita([(x,al*.24) for x in np.linspace(-la*.90,la*.90,16)],.017,ACO,mold); torno(p,[(.062,0),(.064,.006),(.052,.010),(.030,.022),(.001,.030)],ACO,mold,seg=8,t=(0,al*.24,Zc(0,al*.24)+.004),ang=22)
            for a in(pi/4,3*pi/4,5*pi/4,7*pi/4): q=np.linspace(.055,.150,8); fita([(r*cos(a),al*.24+r*sin(a)) for r in q],.0095*(1-(q-.055)/.098)+.0008,LATAO,LT)
        else:      # espiral de espinhos sobre osso rachado
            for s in(-1,1): fita([(s*(.030+.105*k)*cos(2.6*k-.6),.09+s*0-(.36*k)+.05*sin(5*k)) for k in np.linspace(0,1,26)],.0085*(1-.75*np.linspace(0,1,26)),LATAO,LT)
            fita([(0,y) for y in np.linspace(al*.86,-al*.82,22)],.0120,LATAO,LT); torno(p,[(.050,0),(.052,.005),(.044,.009),(.030,.012),(.026,.020),(.016,.027),(.001,.030)],LATAO,LT,seg=30,t=(0,.10,Zc(0,.10)+.004),ang=32); rebite(p,(0,.10,Zc(0,.10)+.031),(0,0,1),.0150,PEDRA,(.30,.22,.55),h=.8)
        for x,y,_ in [(-larg(v)*.985,(1-2*v)*al,0) for v in(.03,.2,.38,.56,.72)]+[(larg(v)*.985,(1-2*v)*al,0) for v in(.03,.2,.38,.56,.72)]: rebite(p,(x,y,Zc(x,y)+.0095),(0,0,1),.0060,mm,mold)
        costas(p,al,.02); return p
    # trançado: tiras de ferro por cima e por baixo, sobre madeira escura
    al,la=.36,.255; Zc=lambda x,y:.070*(1-(x/la)**2*.55-(y/al)**2*.45); dentro=lambda x,y:(x/la)**2+(y/al)**2
    S=[[(la*.97*r*cos(b),al*.97*r*sin(b),Zc(la*r*cos(b),al*r*sin(b))-.006) for b in np.linspace(0,2*pi,41)[:-1]] for r in(1,.8,.6,.4,.2,.01)]; V,F,U=anel(S,tampas=(0,0)); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); F=F if fn[:,2].sum()>0 else F[:,::-1]; p.junta(V,F,U,PAU,(.085,.045,.026),ang=60); p.junta(V-[0,0,.010],F[:,::-1],U,PAU,(.15,.08,.045),ang=60)
    n=7; sp=.078
    for fam in(0,1):
        d=A_([1,1])/2**.5 if fam==0 else A_([1,-1])/2**.5; e=A_([-d[1],d[0]])
        for k in range(-n//2,n//2+2):
            o=e*k*sp; q=[t for t in np.linspace(-.42,.42,85) if dentro(*(o+d*t))<.93]
            if len(q)<6: continue
            S=[]
            for t in q: c=o+d*t; w=.0245; f=((t/sp)+(k if fam else -k)*0)*pi; tr=cos(pi*(t/sp))*(1 if (k%2==0)==(fam==0) else -1); S.append([(c[0]+e[0]*a,c[1]+e[1]*a,Zc(*(c+e*a))+.0045+.0042*tr+h) for a,h in((-w,-.001),(-w*.86,.0028),(w*.86,.0028),(w,-.001))])
            solido(p,S,FERRO,(.40,.385,.365) if fam else (.34,.33,.315),ang=30)
    a=np.linspace(0,2*pi,73); tubo(p,[(la*cos(b),al*sin(b),Zc(la*cos(b),al*sin(b))+.001) for b in a],.0150,LATAO,LT,seg=10,ex=.8); torno(p,[(.066,0),(.068,.007),(.055,.012),(.046,.024),(.026,.036),(.001,.041)],LATAO,LT,seg=34,t=(0,0,.076),ang=32); [rebite(p,(la*cos(b),al*sin(b),Zc(la*cos(b),al*sin(b))+.0125),(0,0,1),.0062,FERRO,(.5,.49,.47)) for b in np.arange(14)/14*2*pi]; costas(p,al,.02); return p
# ---- sombra nos cantos e brilho nas quinas gastas
def acaba(p,o=(0,0,0),gira=None):
    V,N,U,C,M,F=[np.concatenate(getattr(p,k)) for k in 'VNUCMF']; V=V-A_(o); bv=BVHTree.FromPolygons([tuple(v) for v in V],[tuple(int(x) for x in f) for f in F]); rg=np.random.RandomState(2); D=rg.randn(48,3); D/=np.linalg.norm(D,axis=1)[:,None]; ao=np.zeros(len(V)); ext=np.ptp(V,axis=0).max(); al=min(.10,ext*.16)
    for i,(v,n) in enumerate(zip(V,N)):
        c=D@n; s=Vector(v+n*.0006); w=0;h=0
        for d,q in zip(D,c):
            if q<.12: continue
            r=bv.ray_cast(s,Vector(d),al); w+=q; h+=q*(1-(r[3]/al)**.5*0-r[3]/al*.55) if r[0] is not None else 0
        ao[i]=1-h/w
    # convexidade: vizinhos abaixo do plano = quina gasta
    cv=np.zeros(len(V)); k=np.zeros(len(V)); key=np.round(V*2e5).astype('i8'); _,pid=np.unique(key,axis=0,return_inverse=True); pid=pid.reshape(-1); nm=np.zeros((pid.max()+1,3)); np.add.at(nm,pid,N); nm/=np.linalg.norm(nm,axis=1)[:,None]+1e-9
    for a,b in((0,1),(1,2),(2,0),(1,0),(2,1),(0,2)): i,j=F[:,a],F[:,b]; e=V[j]-V[i]; e/=np.linalg.norm(e,axis=1)[:,None]+1e-9; np.add.at(cv,i,-(e*nm[pid[i]]).sum(1)); np.add.at(k,i,1)
    cv/=np.maximum(k,1); g=np.zeros(pid.max()+1); np.maximum.at(g,pid,cv); gasto=np.clip((g[pid]-.16)*2.6,0,1)*M[:,2]*np.clip(ao*1.3-.2,0,1); ao=np.clip(ao,0.05,1)
    if gira is not None: V=V@A_(gira).T; N=N@A_(gira).T
    return dict(V=V,N=N,U=U,C=np.clip(C*(.30+.70*ao[:,None]),0,1),M=M[:,0],G=gasto,E=M[:,1]*ao,F=F,ao=ao)
PALMA=A_([-.0811,-.035,0.])
def tudo(T):
    blobs=[];off=0;man={}
    def push(a):
        nonlocal off
        b=a.tobytes(); b+=b'\0'*(-len(b)%4); o=off; blobs.append(b); off+=len(b); return o
    def sai(nome,q,**ex):
        k=np.round(np.concatenate([q['V']*4e4,q['N']*60,q['U']*300,q['C']*200,q['M'][:,None]*9],1)).astype('i8'); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); F=inv[q['F']]; n=len(ix); u0=np.floor(q['U'].min(0)); 
        man[nome]=dict(n=n,t=int(F.size),p=push(q['V'][ix].astype('<f4')),nn=push(np.concatenate([np.round(q['N'][ix]*127),np.zeros((n,1))],1).astype('i1')),u=push((q['U'][ix]-u0).astype('<f4')),c=push(np.concatenate([np.round(np.sqrt(q['C'][ix])*255),np.round(q['ao'][ix]*255)[:,None]],1).astype('u1')),m=push(np.stack([q['M'][ix],np.round(q['G'][ix]*255),np.round(np.clip(q['E'][ix],0,1)*255),np.zeros(n)],1).astype('u1')),i=push(F.astype('<u2')),**ex); print(T,nome,'triângulos',len(F),'pontos',n)
    for i in range(3): p,z=espada(i,T); q=acaba(p); q['V']=q['V']+PALMA; sai(f'espada{i}',q,ponta=[float(PALMA[0]),float(PALMA[1]),float(z)])
    for i in range(3): p,b,o=fogo(i,T); q=acaba(p,o); q['V']=q['V']+PALMA; sai(f'arma{i}',q,ponta=[float(x) for x in A_(b)-A_(o)+PALMA])
    for i in ([0] if T=='selva' else [0,1,2,3]): q=acaba(escudo(i,T)); sai(f'escudo{i}',q)
    open(f'dados/{T}/armas.bin','wb').write(b''.join(blobs)); json.dump(man,open(f'dados/{T}/armas.json','w')); print(T,'armas.bin %.2f MB'%(off/1e6))
if __name__=='__main__':
    for T in sys.argv[1:] or ('selva','ruinas'): tudo(T)
