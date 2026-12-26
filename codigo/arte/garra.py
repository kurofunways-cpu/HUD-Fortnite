# Mão aberta em garra para os mortos: os mesmos pontos do corpo, com os dedos esticados e curvos em vez de fechados no cabo da arma.
# Sai um desvio por ponto (só os das mãos) em dados/<tema>/garra.npz; pacote.py leva para o jogo.
import sys,json,numpy as np
TEMA=sys.argv[1]; s=open('gente.py').read(); pre=s[:s.index("    # uma malha só, simplificada")]; k="    # fecha os dedos como quem segura o escudo\n"; assert k in pre
pre=pre.replace(k,k+"    w0=w.copy()\n").replace("os.makedirs(SAI,exist_ok=True)","0"); exec(pre+"\n    return V2,V,w0,D,head,al\n",globals())
def giro(R):
    a=np.arccos(np.clip((np.trace(R)-1)/2,-1,1)); v=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]]); return v/(np.linalg.norm(v)+1e-12),a
def rot(v,a): v=v/np.linalg.norm(v); K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
F1={'thumb':(.10,.35,.60),'index':(-.18,.42,.60),'middle':(-.10,.40,.62),'ring':(-.08,.44,.60),'pinky':(-.16,.50,.55)}; ABRE={'thumb':.30,'index':.20,'middle':.03,'ring':-.13,'pinky':-.30}
def garra(V2,w,D,head,al):
    acc=np.zeros_like(V2); RR=np.tile(np.eye(3),(len(V2),1,1)); tot=np.zeros(len(V2)); Rf=np.zeros((len(V2),3,3)); Rc=np.zeros((len(V2),3,3))
    for sd in 'lr':
        hi=al.index(f'hand_{sd}'); dedo=head[f'middle_01_{sd}']-head[f'hand_{sd}']; lado=head[f'index_01_{sd}']-head[f'pinky_01_{sd}']; palma=np.cross(dedo,lado); palma/=np.linalg.norm(palma)
        for d in F1:
            Rp=np.eye(3); tp=np.zeros(3); Rq=np.eye(3)
            for i in(1,2,3):
                n=f'{d}_0{i}_{sd}'; k=al.index(n); prev=hi if i==1 else al.index(f'{d}_0{i-1}_{sd}'); loc=np.linalg.inv(D[prev])@D[k]; e,a=giro(loc); L=rot(e,a*F1[d][i-1])
                if i==1:
                    b=rot(palma,.15)@dedo; s_=1 if b@lado>0 else -1; L=rot(palma,s_*ABRE[d])@L
                h=head[n]; Rn=Rp@L; tn=Rp@h+tp-Rn@h; ww=w[:,k]; acc+=ww[:,None]*((V2@Rn.T+tn)-V2); Rp,tp=Rn,tn; Rq=Rq@loc; Rc+=ww[:,None,None]*Rn; Rf+=ww[:,None,None]*Rq; tot+=ww
    r=(1-tot)[:,None,None]*np.eye(3); return V2+acc,Rc+r,Rf+r,tot
from scipy.spatial import cKDTree
G=json.load(open(f'dados/{TEMA}/gente.json')); B=open(f'dados/{TEMA}/gente.bin','rb').read(); sai={}
L=dict(selva=[('m','Male',7400,'Peasant',()),('f','Female',7600,'Peasant',())],ruinas=[('m','Male',8600,'Ranger',()),('f','Female',8600,'Ranger',()),('e','Male',7600,'Ranger',('Hood',))])[TEMA]
for k,sx,tris,tr,sem in L:
    V2,Vf,w0,D,head,al=corpo(sx,tris,tr,k,sem); Vc,Rc,Rf,tot=garra(V2,w0,D,head,al); e=G['pessoas'][k]; P=np.frombuffer(B,'<f4',e['n']*3,e['p']).reshape(-1,3).astype(float)@JOGO; N=np.frombuffer(B,'i1',e['n']*4,e['nn']).reshape(-1,4)[:,:3].astype(float)@JOGO
    hm=(w0[:,[i for i,n in enumerate(al) if n.split('_')[0] in('thumb','index','middle','ring','pinky','hand')]].sum(1)>.3); T=cKDTree(Vf[hm]); d,ix=T.query(P,k=6); perto=d[:,0]<.012; Wt=1/(d+.0008)**2; Wt/=Wt.sum(1,keepdims=True); dl=((Vc-Vf)[hm][ix]*Wt[...,None]).sum(1); dl[~perto]=0
    M=np.einsum('nij,nkj->nik',Rc[hm],Rf[hm]); Mi=(M[ix]*Wt[...,None,None]).sum(1); N2=np.einsum('nij,nj->ni',Mi,N); N2/=np.linalg.norm(N2,axis=1)[:,None]+1e-9; mexe=np.linalg.norm(dl,axis=1)>2e-4; print(k,'pontos da mão',mexe.sum(),'maior desvio',np.linalg.norm(dl,axis=1).max().round(3))
    sai[k+'_i']=np.where(mexe)[0]; sai[k+'_d']=(dl@JOGO.T)[mexe]; sai[k+'_n']=np.round((N2@JOGO.T)[mexe]*127)
np.savez(f'dados/{TEMA}/garra.npz',**sai)
