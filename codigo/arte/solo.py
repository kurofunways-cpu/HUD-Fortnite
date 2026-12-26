# Assa no mapa do chão as variações grandes de cor (antes eram 3 a 4 leituras de textura por ponto na tela) e, nas ruínas, a luz no desenho do piso.
# dados/<tema>: chao0.webp e arena0.webp são os originais (guardados em guarda/); saem solo.webp, chao.webp pequeno (luz de quem anda e da água) e arena.webp.
import numpy as np, cv2, os, shutil, sys
from PIL import Image
def le(f): return np.asarray(Image.open(f)).astype('f4')/255
lin=lambda s:np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4).astype('f4')
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def pega(t,u,v,texel):   # textura que se repete, já com o borrão certo para o tamanho do ponto de destino
    h,w=t.shape[:2]; k=max(1,int(round(texel*w))); 
    if k>1: r=max(1,w//k); t=cv2.resize(t,(r,r),interpolation=cv2.INTER_AREA); h=w=r
    P=np.pad(t,((1,1),(1,1))+((0,0),)*(t.ndim-2),mode='wrap'); return cv2.remap(P,((u%1)*w+.5).astype('f4'),((v%1)*h+.5).astype('f4'),cv2.INTER_LINEAR)
M=46.0
def salva(a,f,q): Image.fromarray(np.clip(a*255+.5,0,255).astype('u1')).save(f,'WEBP',quality=q,method=6,alpha_quality=80); print(f,os.path.getsize(f))
for tema in sys.argv[1:] or ('selva','ruinas'):
    D=f'dados/{tema}/'; G=f'guarda/{tema}-'
    for f in ('chao','arena'):
        if os.path.exists(D+f+'.webp') and not os.path.exists(G+f+'.webp'): shutil.copy(D+f+'.webp',G+f+'.webp')
    m=le(G+'chao.webp'); T=lin(le(D+'terra.webp')); B=lin(le(D+'relva.webp')); bm=B.reshape(-1,3).mean(0); rui=tema=='ruinas'
    def base(x,z,texel):
        g=np.clip((pega(m[...,3],(x/(2*M)+.5),(z/(2*M)+.5),texel/(2*M))*255-40)/215,0,1); L=pega(m[...,:3],x/(2*M)+.5,z/(2*M)+.5,texel/(2*M))**2*4
        if rui: L=.34*(L@np.array([.32,.50,.18],'f4'))[...,None]+.66*L
        return g,L
    n=1024; q=(np.arange(n)+.5)/n*2*M-M; x,z=np.meshgrid(q,q); e=2*M/n; g,L=base(x,z,e)
    a2=pega(T,z*.083+.37,x*.083+.37,e*.083); va=pega(T[...,1],x*.021+.11,z*.021+.11,e*.021)
    fa=(.3+.7*(.45+a2*1.6)); va=ss(.42,.66,va)[...,None]; fa=fa*(np.array([.60,.54,.50])*(1-va)+np.array([1,.98,.93])*va); fb=(.72+a2[...,:1]*.62)
    k=ss(.30,.62,g+(bm@np.array([.6,1.1,.2])-.30)*.7)[...,None]; S=L*(fa*(1-k)+fb*k); o=np.empty((n,n,4),'f4'); o[...,:3]=np.sqrt(np.clip(S/4,0,1)); o[...,3]=np.clip(m[...,3],0,1)
    salva(o,D+'solo.webp',84 if not rui else 84); c=cv2.resize(m[...,:3],(256,256),interpolation=cv2.INTER_AREA); salva(c,D+'chao.webp',86); print('média da relva',bm)
    if rui:
        A=le(G+'arena.webp'); n=2048; q=((np.arange(n)+.5)/n-.5)*48; x,z=np.meshgrid(q.astype('f4'),q.astype('f4')); e=48/n; g,L=base(x,z,e); Z=lin(le(D+'lisa.webp')); z2=pega(Z,z*.13+.3,x*.13+.3,e*.13)
        s=ss(.55,.95,A[...,3])*.62; b=bm*np.array([.52,.56,.42]); r=lin(A[...,:3])*(.62+z2*1.05)*(1-s[...,None])+b*s[...,None]; r*=L; print('máximo',np.percentile(r,99.9)); o=np.empty((n,n,4),'f4'); o[...,:3]=np.sqrt(np.clip(r/2,0,1)); o[...,3]=1-s   # a cobertura fica cheia na pedra: o navegador guarda a cor já multiplicada por ela
        ra=np.hypot(x,z); fora=ra>23.45; o[fora]=o[~fora].mean(0); salva(o,D+'arena.webp',int(os.environ.get('QA','76')))
