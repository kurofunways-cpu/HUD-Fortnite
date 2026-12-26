# Aperta as texturas: guarda/tex tem as originais; aqui saem as que vão no jogo.
from PIL import Image; import os,glob
tot=[0,0]
for f in sorted(glob.glob('guarda/tex/*/*.webp')):
    d='dados/'+f[11:]; n=os.path.basename(f)[:-5]; q=78 if n.startswith('pele') else 75 if n.startswith(('relevo','mat','solo','ceu','ondas')) else 86 if n=='chao' else 66
    if os.path.getsize(f)<20000 and n!='chao': continue
    i=Image.open(f); i.save('/tmp/x.webp','WEBP',quality=q,method=6,alpha_quality=70); a,b=os.path.getsize(f),os.path.getsize('/tmp/x.webp'); tot[0]+=a; tot[1]+=min(a,b)
    if b<a*.93: os.replace('/tmp/x.webp',d)
print(tot)
