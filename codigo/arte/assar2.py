# Luz das ruínas: sol baixo e dourado, vindo de trás do guardião.
import numpy as np,cv2,subprocess,sys,time,os
from scipy.interpolate import LinearNDInterpolator
c=dict(np.load('cena_r.npz')); MAPA=46.0; RES=1024
_s=open('assar.py').read(); exec(_s[_s.index('def weld(g):'):_s.index("for g in('folha'")]); GR=('folha','capim','menu','longe','casca','rocha','pedra','lisa')
for g in GR: weld(g)
A=cv2.imread('tex/atlas.png',cv2.IMREAD_UNCHANGED); al=np.vstack([cv2.resize(A[...,3],(512,512),interpolation=cv2.INTER_AREA),cv2.resize(cv2.imread('tex/longe.png',-1)[...,3],(512,512),interpolation=cv2.INTER_AREA)])
sky=np.fromfile('/tmp/ceu_r.raw','f4').reshape(570,2048,3); sky=np.minimum(sky,2.2); sky=cv2.resize(cv2.GaussianBlur(sky,(0,0),9),(128,36),interpolation=cv2.INTER_AREA)*np.array([1.75,1.70,1.72],'f4')
col={'capim':(.11,.15,.05),'longe':(.08,.10,.04),'folha':(.11,.17,.06),'casca':(.17,.13,.09),'rocha':(.30,.27,.22),'pedra':(.30,.28,.24),'lisa':(.33,.31,.27)}
tv=[];tu=[];tc=[];tm=[]
for g,m in(('folha',1),('casca',0),('rocha',0),('longe',1),('capim',1),('pedra',0),('lisa',0)):
    F=c[g+'F']; tv.append(c[g+'V'][F].reshape(-1,9)); uu=c[g+'U'][F].astype('f4')*[1,.5]+[0,.5 if g!='longe' else 0]; tu.append(uu.reshape(-1,6)); tc.append(np.tile(np.array(col[g],'f4'),(len(F),1))*np.clip(c[g+'T'][F[:,0]],.4,2.6)); tm.append(np.full(len(F),m,'i4'))
F=c['tF']; tv.append(c['tV'][F].reshape(-1,9)); tu.append(np.zeros((len(F),6),'f4')); tc.append(np.tile(np.array((.27,.23,.17),'f4'),(len(F),1))); tm.append(np.zeros(len(F),'i4'))
g=(np.arange(RES)+.5)/RES*2*MAPA-MAPA; X,Z=np.meshgrid(g,g); hi=LinearNDInterpolator(c['tV'][:,[0,2]],np.concatenate([c['tV'][:,1:2],c['tN']],1)); q=np.nan_to_num(hi(X.ravel(),Z.ravel()).astype('f4')); rr=np.hypot(X.ravel(),Z.ravel()); gp=np.stack([X.ravel(),q[:,0]+np.clip((rr-25)*.012,0,.16),Z.ravel()],1).astype('f4'); gn=q[:,1:]
P=np.concatenate([c[k+'V'] for k in GR]+[c['tV'],gp]).astype('f4'); N=np.concatenate([c[k+'N'] for k in GR]+[c['tN'],gn]).astype('f4'); n=[len(c[k+'V']) for k in GR]+[len(c['tV']),len(gp)]; pm=np.concatenate([np.full(sum(n[:4]),1),np.zeros(sum(n[4:9])),np.full(n[9],2)]).astype('i4')
with open('/tmp/luz.bin','wb') as f:
    np.array([sum(map(len,tv)),len(P)],'i4').tofile(f)
    for a in(np.concatenate(tv).astype('f4'),np.concatenate(tu).astype('f4'),np.concatenate(tc).astype('f4'),np.concatenate(tm),P,N,pm): a.tofile(f)
    al.tofile(f); sky.astype('f4').tofile(f)
t=time.time(); subprocess.run(['./luz','/tmp/luz.bin','/tmp/luz.out',sys.argv[1],sys.argv[2]],check=True,env=dict(os.environ,SOL='.44,.80,-.80',COR='5.4,3.55,1.80',AMB='.42,.38,.35')); L=np.fromfile('/tmp/luz.out','f4').reshape(-1,3); print('luz',len(P),'pontos em %.0f s'%(time.time()-t))
i=0
for k,m in zip([k+'L' for k in GR]+['tL','chaoL'],n): c[k]=L[i:i+m]; i+=m
c['chaoL']=cv2.bilateralFilter(c['chaoL'].reshape(RES,RES,3),5,.35,1.4); np.savez('/tmp/assada_r.npz',**c); print({k:np.percentile(c[k].mean(-1),[5,50,95]).round(2).tolist() for k in('folhaL','cascaL','pedraL','lisaL','chaoL')})
cv2.imwrite('/tmp/chao.png',(np.clip(c['chaoL']/4.5,0,1)**(1/2.2)*255).astype('u1')[...,::-1])
