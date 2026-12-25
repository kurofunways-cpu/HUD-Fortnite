import sys; from PIL import Image
f=sys.argv[2].split(','); im=[Image.open('/home/claude/jogo/test/'+x+'.png').convert('RGB').resize((1000,450),Image.LANCZOS) for x in f]
o=Image.new('RGB',(2008,((len(f)+1)//2)*458)); [o.paste(a,((i%2)*1008,(i//2)*458)) for i,a in enumerate(im)]; o.save(sys.argv[1])
