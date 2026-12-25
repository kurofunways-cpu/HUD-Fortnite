import numpy as np,cv2,subprocess,sys,time,os
c=dict(np.load('cena.npz')); MAPA=46.0; RES=1024
# solda vértices repetidos da folhagem
def weld(g):
    V,N,U,F,T,S,I=[c[g+k] for k in 'VNUFTSI']; k=np.round(np.concatenate([V*1500,N*20,U*4000,T*50,I[:,None]*1.0],1)).astype('i8'); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1)
    for a,v in zip('VNUTSI',(V,N,U,T,S,I)): c[g+a]=v[ix]
    c[g+'F']=inv[F].astype('i4'); print(g,len(V),'->',len(ix))
for g in('folha','casca','rocha','longe','capim','menu'): weld(g)
A=cv2.imread('tex/atlas.png',cv2.IMREAD_UNCHANGED); al=np.vstack([cv2.resize(A[...,3],(512,512),interpolation=cv2.INTER_AREA),cv2.resize(cv2.imread('tex/longe.png',-1)[...,3],(512,512),interpolation=cv2.INTER_AREA)])
sky=np.fromfile('/tmp/ceu.raw','f4').reshape(444,1600,3); sky=cv2.resize(cv2.GaussianBlur(sky,(0,0),9),(128,36),interpolation=cv2.INTER_AREA)*np.array([.92,.95,1.02],'f4')
col={'capim':(.17,.26,.07),'longe':(.10,.17,.05),'folha':(.17,.26,.07),'casca':(.17,.13,.09),'rocha':(.30,.30,.24)}
tv=[];tu=[];tc=[];tm=[]
for g,m in(('folha',1),('casca',0),('rocha',0),('longe',1),('capim',1)):
    F=c[g+'F']; tv.append(c[g+'V'][F].reshape(-1,9)); uu=c[g+'U'][F].astype('f4')*[1,.5]+[0,.5 if g!='longe' else 0]; tu.append(uu.reshape(-1,6)); tc.append(np.tile(np.array(col[g],'f4'),(len(F),1))*np.clip(c[g+'T'][F[:,0]],.5,1.6)); tm.append(np.full(len(F),m,'i4'))
F=c['tF']; tv.append(c['tV'][F].reshape(-1,9)); tu.append(np.zeros((len(F),6),'f4')); tc.append(np.tile(np.array((.30,.24,.15),'f4'),(len(F),1))); tm.append(np.zeros(len(F),'i4'))
W=np.array([[-80,-.38,-80],[80,-.38,-80],[80,-.38,80],[-80,-.38,80]],'f4')  # a água também clareia o entorno
# pontos: vértices + mapa do chão
g=(np.arange(RES)+.5)/RES*2*MAPA-MAPA; X,Z=np.meshgrid(g,g); from scipy.interpolate import LinearNDInterpolator
hi=LinearNDInterpolator(c['tV'][:,[0,2]],np.concatenate([c['tV'][:,1:2],c['tN']],1)); q=hi(X.ravel(),Z.ravel()).astype('f4'); q=np.nan_to_num(q); rr=np.hypot(X.ravel(),Z.ravel()); gp=np.stack([X.ravel(),q[:,0]+np.clip((rr-24)*.012,0,.16),Z.ravel()],1).astype('f4'); gn=q[:,1:]
P=np.concatenate([c['folhaV'],c['capimV'],c['menuV'],c['longeV'],c['cascaV'],c['rochaV'],c['tV'],gp]).astype('f4'); N=np.concatenate([c['folhaN'],c['capimN'],c['menuN'],c['longeN'],c['cascaN'],c['rochaN'],c['tN'],gn]).astype('f4'); n=[len(c[k]) for k in('folhaV','capimV','menuV','longeV','cascaV','rochaV','tV')]+[len(gp)]; pm=np.concatenate([np.full(sum(n[:4]),1),np.zeros(sum(n[4:7])),np.full(n[7],2)]).astype('i4')
with open('/tmp/luz.bin','wb') as f:
    np.array([sum(map(len,tv)),len(P)],'i4').tofile(f)
    for a in(np.concatenate(tv).astype('f4'),np.concatenate(tu).astype('f4'),np.concatenate(tc).astype('f4'),np.concatenate(tm),P,N,pm): a.tofile(f)
    al.tofile(f); sky.astype('f4').tofile(f)
t=time.time(); subprocess.run(['./luz','/tmp/luz.bin','/tmp/luz.out',sys.argv[1],sys.argv[2]],check=True); L=np.fromfile('/tmp/luz.out','f4').reshape(-1,3); print('luz',len(P),'pontos em %.0f s'%(time.time()-t))
i=0
for k,m in zip(('folhaL','capimL','menuL','longeL','cascaL','rochaL','tL','chaoL'),n): c[k]=L[i:i+m]; i+=m
m=c['chaoL'].reshape(RES,RES,3); c['chaoL']=cv2.bilateralFilter(m,5,.35,1.4); np.savez('/tmp/assada.npz',**c); print({k:np.percentile(c[k].mean(-1),[5,50,95]).round(2).tolist() for k in('folhaL','cascaL','rochaL','chaoL')})
cv2.imwrite('/tmp/chao.png',(np.clip(c['chaoL']/4.5,0,1)**(1/2.2)*255).astype('u1')[...,::-1])
