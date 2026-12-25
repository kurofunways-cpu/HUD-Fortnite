# Desenha folhas (cor e recorte) que depois viram ramos 3D fotografados de cima.
import cairo, math, random, numpy as np, cv2
def leaf(path,w,h,prof,base,tip,rib,veins=11,ang=.75,tears=0,seed=1,lobes=0):
    random.seed(seed); S=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h); c=cairo.Context(S)
    pts=[]; n=90
    for i in range(n+1):
        t=i/n; r=prof(t)
        if lobes: r*=.62+.38*abs(math.sin(t*math.pi*lobes))**.55 if .12<t<.94 else 1
        pts.append((t,r))
    y=lambda t:h*(.985-.97*t); X=w/2
    def outline():
        c.move_to(X,y(0)); 
        for t,r in pts: c.line_to(X-r*w*.48,y(t))
        for t,r in reversed(pts): c.line_to(X+r*w*.48,y(t))
        c.close_path()
    c.save(); outline(); c.clip()
    g=cairo.LinearGradient(0,y(0),0,y(1)); g.add_color_stop_rgb(0,*[v*.72 for v in base]); g.add_color_stop_rgb(.35,*base); g.add_color_stop_rgb(1,*tip); c.set_source(g); c.paint()
    # metade mais escura: a folha dobra na nervura
    c.set_source_rgba(0,.05,0,.17); c.rectangle(X,0,w/2,h); c.fill()
    for i in range(veins*2):
        t=(i+.5)/(veins*2)*1.02; r=prof(min(t,1)); 
        for s in(-1,1):
            c.move_to(X,y(t)); ex=X+s*w*.5; ey=y(t)-w*.5*ang; c.curve_to(X+s*w*.16,y(t)-w*.16*ang*.7,X+s*w*.33,ey+w*.1*ang,ex,ey-w*.04)
            c.set_line_width(w*(.010 if i%2 else .018)); c.set_source_rgba(*(rib if i%2==0 else (0,.08,.0)),.26 if i%2==0 else .16); c.stroke()
    e=cairo.LinearGradient(0,0,w,0)
    for k in range(260):
        px,py=random.random()*w,random.random()*h; c.set_source_rgba(*random.choice([(1,1,.6),(0,.12,.02),(.3,.2,0)]),random.random()*.05); c.arc(px,py,random.random()*w*.06,0,7); c.fill()
    outline(); c.set_line_width(w*.03); c.set_source_rgba(.75,.85,.3,.28); c.stroke()
    c.restore(); c.move_to(X,h); c.line_to(X,y(.97)); c.set_line_width(w*.045); c.set_source_rgba(*rib,.9)
    c.save(); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke(); c.restore()
    if tears:
        c.set_operator(cairo.OPERATOR_CLEAR)
        for k in range(tears):
            t=random.uniform(.12,.9); s=random.choice([-1,1]); d=random.uniform(.12,.3)*w; a=X+s*w*.5; b=y(t)-w*.5*ang; c.move_to(a+s*4,b-random.uniform(3,9)); c.line_to(a-s*d,b+d*ang); c.line_to(a+s*4,b+random.uniform(3,11)); c.fill()
    a=np.ndarray((h,w,4),np.uint8,S.get_data()).copy(); al=a[...,3:].astype('f4')/255; rgb=np.where(al>0,a[...,:3]/np.maximum(al,1e-3),0); m=(al>.02).astype('u1')[...,0]
    rgb=cv2.inpaint(np.clip(rgb,0,255).astype('u1'),1-m,3,cv2.INPAINT_TELEA) if w<=256 else rgb
    cv2.imwrite(path,np.dstack([np.clip(rgb,0,255).astype('u1'),(al*255).astype('u1')]))
ov=lambda t:math.sin(math.pi*min(1,t**.78))**.72*.98*(1-.12*t)
la=lambda t:math.sin(math.pi*min(1,t**.70))**.85*.95
bn=lambda t:(min(1,(t/.10)**.6) if t<.10 else 1)*(1-max(0,(t-.72)/.28)**2.2)**.6*.98
leaf('tex/f1.png',192,320,ov,(.10,.27,.045),(.19,.40,.07),(.55,.68,.28),9,.7,seed=2)
leaf('tex/f2.png',192,320,ov,(.15,.33,.05),(.30,.48,.09),(.65,.75,.32),9,.7,seed=3)
leaf('tex/f3.png',128,384,la,(.085,.235,.05),(.17,.36,.08),(.5,.62,.26),13,1.1,seed=4)
leaf('tex/f4.png',128,384,la,(.16,.32,.055),(.29,.45,.09),(.6,.7,.3),13,1.1,seed=5)
leaf('tex/banana.png',384,1024,bn,(.13,.33,.05),(.25,.47,.08),(.66,.76,.34),20,.32,tears=16,seed=7)
leaf('tex/filo.png',512,640,lambda t:math.sin(math.pi*min(1,t**.62))**.6*.98,(.06,.22,.05),(.12,.33,.07),(.5,.65,.3),8,.55,seed=9,lobes=6)
