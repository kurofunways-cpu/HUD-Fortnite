# Roda de novo o gerador das ruínas anotando cada peça de pedra: qual molde, onde e como foi posta. (o sorteio é o mesmo, então sai igual)
import numpy as np,pickle
s=open('/home/claude/arte/cena2.py').read(); i=s.index('def tijolo('); s=s[:i]+'''REG=[]
_bota=bota
def bota(g,parte,pos,yaw,s,tint=(1,1,1),tx=0,tz=0,cor=None,ox=None):
    k=len(G[g]); _bota(g,parte,pos,yaw,s,tint,tx,tz,cor,ox); REG.append((g,k,id(parte[0]),[np.array(q,dtype='f8' if j<2 else 'i4') for j,q in enumerate(parte)],np.array(pos,float),yaw,np.broadcast_to(np.array(s,float),(3,)).copy(),tx,tz)); VIVO.append(parte)
VIVO=[]
'''+s[i:]
s=s.replace("np.savez('cena_r.npz',**out)","np.savez('/tmp/mold/cena_r.npz',**out)"); exec(s); pickle.dump(REG,open('/tmp/mold/reg.pkl','wb')); print('peças de pedra',len(REG))
