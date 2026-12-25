import cv2,numpy as np,cairo,random,math
K='ext/tilakverse-assets/quaternius/stylized-nature-megakit/glTF/'
A=np.zeros((2048,2048,4),np.uint8)
def put(im,x,y,w,h):
    im=cv2.resize(im,(w-12,h-12),interpolation=cv2.INTER_AREA); A[y+6:y+h-6,x+6:x+w-6]=im
rd=lambda n:cv2.imread(n,cv2.IMREAD_UNCHANGED)
put(rd('tex/ramo1.png'),0,0,1024,1024); put(rd('tex/ramo2.png'),1024,0,1024,1024); put(rd('tex/banana.png'),0,1024,384,1024); put(rd('tex/filo.png'),384,1024,512,640)
f=rd('tex/feto.png'); xs=np.where(f[...,3].max(0)>20)[0]; put(f[:,xs[0]:xs[-1]+1],896,1408,512,640); put(rd('tex/ramo3.png'),1408,1408,640,640); put(rd(K+'Flowers.png'),384,1664,384,384)
# capim: lâminas com degradê
w,h=640,384; S=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h); c=cairo.Context(S); random.seed(4)
for k in range(95):
    x=random.uniform(30,w-30); H=h*random.uniform(.45,.97); lean=random.uniform(-70,70); b=random.uniform(5,10); g=cairo.LinearGradient(0,h,0,h-H); v=random.uniform(.75,1.2); d=k/95
    g.add_color_stop_rgb(0,.05*v,.11*v,.02); g.add_color_stop_rgb(.5,.16*v*(.7+.5*d),.31*v*(.7+.5*d),.05); g.add_color_stop_rgb(1,.42*v,.52*v,.14); c.set_source(g)
    c.move_to(x-b/2,h); c.curve_to(x-b/2,h-H*.5,x+lean*.4,h-H*.8,x+lean,h-H); c.curve_to(x+lean*.4+b*.6,h-H*.78,x+b/2,h-H*.45,x+b/2,h); c.fill()
a=np.ndarray((h,w,4),np.uint8,S.get_data()).astype('f4'); al=np.maximum(a[...,3:],1)/255; a[...,:3]/=al; put(np.clip(a,0,255).astype('u1'),896,1024,640,384)
put(rd('tex/f1.png'),1536,1024,230,384); put(rd('tex/f3.png'),1766,1024,140,384)
# espalha a cor para fora do recorte (evita borda escura de longe)
rgb=A[...,:3].astype('f4'); m=(A[...,3:]>96).astype('f4'); acc=rgb*m; wt=m.copy(); out=acc.copy(); ow=wt.copy(); 
p=[(acc,wt)]
while p[-1][0].shape[0]>2: p.append((cv2.resize(p[-1][0],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),cv2.resize(p[-1][1],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)[...,None]))
cur=p[-1][0]/np.maximum(p[-1][1],1e-6)
for a_,w_ in reversed(p[:-1]):
    cur=cv2.resize(cur,(a_.shape[1],a_.shape[0]),interpolation=cv2.INTER_LINEAR); q=np.clip(w_,0,1); cur=np.where(q>.002,a_/np.maximum(w_,1e-6),cur)*np.minimum(1,q*50)+cur*(1-np.minimum(1,q*50))
A[...,:3]=np.where(m>0,rgb,cur).clip(0,255)
cv2.imwrite('tex/atlas.png',A)
bg=np.full((2048,2048,3),(190,150,120),'f4'); al=A[...,3:]/255.; cv2.imwrite('/tmp/atlas.jpg',cv2.resize((bg*(1-al)+A[...,:3]*al).astype('u1'),(1000,1000),interpolation=cv2.INTER_AREA))
