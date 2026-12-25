import numpy as np, math
R=22.0; AGUA=-0.38
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def noise(x,z,s,seed=0):
    x=np.asarray(x)/s+seed*17.3; z=np.asarray(z)/s+seed*9.1; X=np.floor(x); Z=np.floor(z); a=x-X; b=z-Z; a=a*a*(3-2*a); b=b*b*(3-2*b)
    h=lambda i,j: np.modf(np.abs(np.sin(i*127.1+j*311.7)*43758.5453))[0]
    return (h(X,Z)*(1-a)+h(X+1,Z)*a)*(1-b)+(h(X,Z+1)*(1-a)+h(X+1,Z+1)*a)*b
LC=(1.0,-42.0); LR=(27.0,18.5)   # centro e raios da lagoa
def E(x,z): return np.sqrt(((x-LC[0])/LR[0])**2+((z-LC[1])/LR[1])**2)
FALL=(1.5,-60.0)                 # onde a cachoeira cai
def H(x,z):
    x=np.asarray(x,float); z=np.asarray(z,float); r=np.hypot(x,z); e=E(x,z)
    h=ss(27,48,r)*2.6*(.4+.9*noise(x,z,11,1))+ (noise(x,z,3.1,2)-.5)*.35*ss(23.5,27,r)
    lagoon=ss(1.06,.80,e)*ss(R+.6,R+3.2,r); h=h*(1-ss(1.25,1.0,e))*(1)-2.3*lagoon
    back=ss(-34,-46,z)                                       # paredão atrás da lagoa
    h=h+back*ss(1.02,1.30,e)*(12.5+3*noise(x,z,9,3))*(1-.80*np.exp(-((x-FALL[0])/4.4)**2)*ss(-50,-58,z)*0)
    side=ss(40,58,r)*(1-back); h=h+side*(3.5+5*noise(x,z,13,4))
    canal=np.exp(-((x-FALL[0])/3.6)**4)*ss(-57,-61,z); h=h*(1-canal)+canal*np.minimum(h,11.4)
    return h
