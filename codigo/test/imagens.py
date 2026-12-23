"""Remonta as imagens que o emulador.py deixou no registro. uso: imagens.py registro.log saida.png"""
import base64, io, re, sys
from PIL import Image, ImageDraw
ims = []
for l in open(sys.argv[1], encoding="utf8", errors="replace"):
    m = re.match(r"IMAGEM (\S+) (.+)", l.strip())
    if m:
        try: ims.append((m[1], Image.open(io.BytesIO(base64.b64decode(m[2].replace(" ", "")))).convert("RGB")))
        except Exception as e: print(m[1], e, len(l))
o = Image.new("RGB", (sum(i.width + 10 for _, i in ims), max(i.height for _, i in ims) + 22), "#777"); x = 0
for n, i in ims: o.paste(i, (x, 22)); ImageDraw.Draw(o).text((x + 4, 4), n, "white"); x += i.width + 10
o.save(sys.argv[2]); print([n for n, _ in ims], o.size)
