# Céu das ruínas: serras secas, um castelo partido ao longe e bruma dourada do lado do sol.
import numpy as np,cv2; from PIL import Image
W,H=2048,570; a=np.fromfile('/tmp/ceu_r.raw','f4').reshape(H,W,3).copy(); lu=a@np.array([.3,.55,.15]); a=np.clip(lu[...,None]+(a-lu[...,None])*1.35,.01,None)*np.array([1.05,.98,.86]); az=np.arange(W)/W*2*np.pi-np.pi; el=90-100*(np.arange(H)+.5)/H; rg=np.random.RandomState(6)
S=np.array([.36,.40,-.84]); S/=np.linalg.norm(S); ce=np.cos(np.radians(el))[:,None]; D=np.stack([np.sin(az)[None]*ce,np.repeat(np.sin(np.radians(el))[:,None],W,1),np.cos(az)[None]*ce],-1); mu=(D@S); m2=(.5+.5*mu)**2; bruma=np.stack([.36+.62*m2,.285+.37*m2,.245+.13*m2],-1)+(np.clip(mu,0,1)**14*.55)[...,None]*np.array([1,.68,.34])
from scipy.ndimage import gaussian_filter
def pinta(m,c,hz,neb=14):
    global a
    h=(hz+(1-hz)*np.clip(1-(el[:,None]+3)/neb,0,1)*.7)[...,None] if np.ndim(hz) else hz+(1-hz)*np.clip(1-(el[:,None,None]+3)/neb,0,1)*.7; a=a*(1-m[...,None])+(c*(1-h)+bruma*h)*m[...,None]
def serra(b,amp,seed,rug):
    r=np.random.RandomState(seed); y=np.zeros(W)
    tri=lambda x:np.abs((x/6.2832)%1-.5)*4-1
    for f in(2,3,5,7,11,13,17,23,31,43,59,79,109,151,211): y+=tri(az*f+r.rand()*6.28)*r.uniform(.55,1)/f**(.95 if f<20 else .82)*(1 if f<14 else rug)
    y=np.where(y>0,y**1.25 if False else np.abs(y)**1.25,y*.6); y-=y.min(); return y/y.max()*amp+b
for b,amp,seed,rug,near,hz in((3.0,15,31,.8,(.07,.06,.055),.66),(1.0,8.0,18,.8,(.045,.037,.03),.44)):
    top=serra(b,amp,seed,rug); n=gaussian_filter(rg.randn(H,W),(5,1.6),mode='wrap'); n/=n.std(); n2=gaussian_filter(rg.randn(H,W),(9,8),mode='wrap'); n2/=n2.std(); m=np.clip((top[None]-el[:,None])/.16+.5,0,1); pinta(m,np.array(near)*np.clip(1+.35*n+.4*n2,.2,2.4)[...,None],hz)
    if seed==31:   # castelo partido, recortado contra a luz
        M=np.zeros((H*4,W*4),'u1'); X=lambda g:((g+180)%360)/360*W*4; Y=lambda e:(90-e)/100*H*4; q=np.random.RandomState(4)
        def torre(g,w,e0,e1,tipo):
            p=[(X(g-w/2),Y(e0)),(X(g-w/2),Y(e1)),(X(g+w/2),Y(e1)),(X(g+w/2),Y(e0))]; cv2.fillPoly(M,[np.array(p).astype('i4')],255)
            if tipo=='ponta': cv2.fillPoly(M,[np.array([(X(g-w*.62),Y(e1)),(X(g),Y(e1+w*2.6)),(X(g+w*.62),Y(e1))]).astype('i4')],255)
            elif tipo=='ameia':
                for k in range(3): u=g-w*.62+k*w*.48; cv2.rectangle(M,(int(X(u)),int(Y(e1+.42))),(int(X(u+w*.27)),int(Y(e1-.35))),255,-1)
            else: cv2.fillPoly(M,[np.array([(X(g-w/2),Y(e1)),(X(g-w/2),Y(e1+w*1.7)),(X(g-w*.2),Y(e1+w*1.1)),(X(g),Y(e1+w*.3)),(X(g+w/2),Y(e1))]).astype('i4')],255)
        c=201.5   # à esquerda do sol, visto da arena
        for g,w,e1,t in((0,2.2,18.0,'ponta'),(-2.6,1.4,14.0,'ameia'),(2.7,1.6,15.0,'quebra'),(-4.7,1.9,11.4,'quebra'),(5.0,1.3,12.6,'ponta'),(7.0,2.0,9.4,'ameia'),(-7.0,1.2,10.6,'ponta'),(1.4,.8,21.5,'ponta')): torre(c+g,w,0,e1,t)
        for g0,g1,e1 in((-7,7,8.2),(-2.6,2.7,11.6)): cv2.fillPoly(M,[np.array([(X(c+g0),Y(0)),(X(c+g0),Y(e1))]+[(X(c+g0+(g1-g0)*k/9),Y(e1+q.uniform(-.5,.3))) for k in range(1,9)]+[(X(c+g1),Y(e1)),(X(c+g1),Y(0))]).astype('i4')],255)
        for g in np.arange(-6.4,6.6,1.05): cv2.ellipse(M,(int(X(c+g)),int(Y(6.3))),(int(.26/360*W*4),int(1.5/100*H*4)),0,180,360,0,-1); 
        M=cv2.resize(M,(W,H),interpolation=cv2.INTER_AREA).astype('f4')/255; pinta(M,np.ones((H,W,3))*np.array([.045,.037,.032]),.50,11)
Image.fromarray((np.sqrt(np.clip(a/3.2,0,1))*255).astype('u1')).save('dados/ruinas/ceu.webp',quality=90,method=6)
v=np.clip(a*.9,0,None); v=v/(1+v*.55); Image.fromarray((np.clip(np.roll(v,W//2,1),0,1)**(1/2.2)*255).astype('u1')).save('/tmp/ceu.png')
