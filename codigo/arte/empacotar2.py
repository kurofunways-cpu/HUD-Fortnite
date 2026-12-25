# Compacta as ruínas para o celular (mesmo formato da selva; pedra lavrada e pedra lisa são grupos novos).
import re
s=open('empacotar.py').read()
def r(a,b):
    global s
    assert s.count(a)>=1,a[:70]; s=s.replace(a,b)
r("/tmp/assada.npz","/tmp/assada_r.npz"); r("from cena_h import H,AGUA\n","from scipy.interpolate import LinearNDInterpolator\n_h=LinearNDInterpolator(c['tV'][:,[0,2]],c['tV'][:,1]); H=lambda x,z:np.nan_to_num(_h(np.asarray(x),np.asarray(z)))\n")
r("('menu',1.0)):","('menu',1.0),('pedra',45.0),('lisa',60.0)):"); r("if g in('casca','rocha'): keep&=","if g in('casca','rocha','lisa','pedra'): keep&="); r("if g=='casca': u-=np.floor(u.min(0))","if g in('casca','pedra','lisa'): u-=np.floor(u.min(0)); assert u.max()<=us,(g,u.max())")
r("keep&=r<82","keep&=r<90"); s=s.replace("dados/mundo","dados/ruinas/mundo")
a=s.index("# água: profundidade"); b=s.index("open('dados/ruinas/mundo.bin'"); s=s[:a]+s[b:]
a=s.index("# mapa do chão"); s=s[:a]+'''# mapa do chão: luz + quanto tem de capim
from cena_h import noise
R=1024; g=(np.arange(R)+.5)/R*92-46; X,Z=np.meshgrid(g,g); r=np.hypot(X,Z); ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); n=noise(X,Z,2.3,5)*.5+noise(X,Z,.9,6)*.3+noise(X,Z,.35,7)*.2; big=noise(X,Z,7.5,8)
A=ss(23.9,25.6,r+(n-.5)*3)*(.45+.55*ss(.30,.62,big*.5+n*.5)); nave=ss(3.4,1.8,np.abs(X-.5+(n-.5)*2))*ss(-23,-26,Z); A*=1-nave*.8
m=np.dstack([np.sqrt(np.clip(c['chaoL']/4,0,1))*255,40+A*215]).astype('u1'); D='dados/ruinas/'; Image.fromarray(m,'RGBA').save(D+'chao.webp',quality=90,exact=True,method=6); q=dict(quality=84,method=6)
at=cv2.imread('tex/longe.png',-1); Image.fromarray(cv2.resize(cv2.cvtColor(at,cv2.COLOR_BGRA2RGBA),(1024,512),interpolation=cv2.INTER_AREA)).save(D+'longe.webp',exact=True,alpha_quality=88,**q)
at=cv2.imread('tex/atlas.png',-1); Image.fromarray(cv2.cvtColor(at,cv2.COLOR_BGRA2RGBA)).save(D+'folhas.webp',exact=True,alpha_quality=90,**q)
for a,b,s in(('tex/terra2.png','terra',1024),('tex/relva2.png','relva',1024),(K+'Rocks_Diffuse.png','rochas',1024),('tex/parede.png','parede',512),(K+'Bark_TwistedTree.png','casca',512),('tex/blocos.png','blocos',1024),('tex/lisa.png','lisa',512)): Image.open(a).convert('RGB').resize((s,s),Image.LANCZOS).save(f'{D}{b}.webp',**q)
j=cv2.imread('tex/arena_junta.png',0); a=np.asarray(Image.open('tex/arena.png').convert('RGB')); Image.fromarray(np.dstack([a,j])).save(D+'arena.webp',exact=True,alpha_quality=80,quality=80,method=6)
'''
exec(s)
