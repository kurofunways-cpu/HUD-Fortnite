# Céu + serras cobertas de mata, já com o azul da distância.
import numpy as np; from PIL import Image
W,H=2048,570; a=np.fromfile('/tmp/ceu2.raw','f4').reshape(H,W,3).copy(); az=np.arange(W)/W*2*np.pi-np.pi; rg=np.random.RandomState(6)
def serra(b,amp,seed,cop):
    r=np.random.RandomState(seed); y=np.zeros(W)
    for f in range(1,26): y+=np.sin(az*f+r.rand()*6.28)/f**1.15*r.uniform(.5,1)
    y=y/np.abs(y).max()*amp+b
    for f in(60,97,151,233,331): y+=np.abs(np.sin(az*f/2*1.0+r.rand()*6.28))*cop/(f/60)**.7
    return y
el=90-100*(np.arange(H)+.5)/H
from scipy.ndimage import gaussian_filter
for b,amp,seed,cop,near,hz in((9.5,3.4,3,.12,(.10,.16,.10),.80),(6.2,2.6,8,.26,(.06,.12,.05),.58),(3.4,1.6,5,.42,(.045,.10,.03),.34)):
    top=serra(b,amp,seed,cop); n=gaussian_filter(rg.randn(H,W),(1.3,1.6),mode='wrap'); n=n/n.std(); n2=gaussian_filter(rg.randn(H,W),(3.2,4.5),mode='wrap'); n2/=n2.std(); sh=np.clip(1+.34*n+.38*n2+.25*np.clip((el[:,None]-top[None])/6+.8,0,1),.15,2.6)
    m=np.clip((top[None]-el[:,None])/.16+.5,0,1)[...,None]; c=np.array(near)*sh[...,None]*np.array([1.25,1.1,.8]); h=hz+(1-hz)*np.clip(1-(el[:,None]+2)/14,0,1)*.45; c=c*(1-h[...,None])+np.array([.50,.70,.86])*h[...,None]; a=a*(1-m)+c*m
Image.fromarray((np.sqrt(np.clip(a/3.2,0,1))*255).astype('u1')).save('dados/ceu.webp',quality=88,method=6)
