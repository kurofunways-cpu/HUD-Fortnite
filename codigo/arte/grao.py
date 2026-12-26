# O grão de perto: fotos de pedra, chão de mata e casca (Poly Haven, CC0) viram três canais de uma textura só, repetível. 128 = não muda nada.
import cv2,numpy as np,glob,sys
P='/home/claude/arte/ph/'
def abre(n,k): f=[q for q in glob.glob(f'{P}*/{n}/1k/*{k}*') if q.endswith(('jpg','png'))]; return cv2.imread(f[0]).astype('f4')/255
def bor(a,s): n=int(s*4)|1; return cv2.GaussianBlur(np.tile(a,(3,3)),(0,0),s)[a.shape[0]:2*a.shape[0],a.shape[1]:2*a.shape[1]]
def canal(n,rel,forca,rep=1):
    d=abre(n,'diff'); L=(d@np.array([.1,.6,.3],'f4')); N=abre(n,'nor_gl')[...,::-1]*2-1; l=np.array([-.45,.55,.70]); s=np.clip(N@(l/np.linalg.norm(l)),0,1); L=L/bor(L,36); s=s/bor(s,36); v=np.log(np.clip(L,.15,5))*(1-rel)+np.log(np.clip(s,.15,5))*rel
    v=cv2.resize(v,(512,512),interpolation=cv2.INTER_AREA); v=v/v.std()*forca; v-=v.mean(); return np.clip(np.exp(v)*.5,0,1)
R=canal(sys.argv[1],.55,.30); G=canal(sys.argv[2],.45,.34); B=canal(sys.argv[3],.6,.34); o=(np.stack([B,G,R],-1)*255).round().astype('u1'); cv2.imwrite('/tmp/grao.png',o); print([x.mean().round(3) for x in(R,G,B)]); cv2.imwrite('/tmp/c.jpg',np.hstack([o[...,2],o[...,1],o[...,0]]))
for t in('selva','ruinas'): cv2.imwrite(f'/home/claude/arte/dados/{t}/grao.webp',o,[cv2.IMWRITE_WEBP_QUALITY,58])
import os; print(os.path.getsize('/home/claude/arte/dados/selva/grao.webp'))
