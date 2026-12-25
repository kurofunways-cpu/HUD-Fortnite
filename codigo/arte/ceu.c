// Céu com nuvens cúmulo calculadas por raios. Saída: float RGB linear, W x H, de -10 a 90 graus.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <omp.h>
#define N 128
static float base[N*N*N], det[64*64*64];
static unsigned h3(int x,int y,int z,int s){unsigned h=x*374761393u+y*668265263u+z*2147483647u*3u+s*1274126177u;h=(h^(h>>13))*1274126177u;h=(h^(h>>15))*2246822519u;return h^(h>>16);}
static float rf(int x,int y,int z,int s){return h3(x,y,z,s)/4294967296.0f;}
static float sm(float t){return t*t*t*(t*(t*6-15)+10);}
static float grad(int x,int y,int z,int s,float a,float b,float c){unsigned h=h3(x,y,z,s)%12;static const float g[12][3]={{1,1,0},{-1,1,0},{1,-1,0},{-1,-1,0},{1,0,1},{-1,0,1},{1,0,-1},{-1,0,-1},{0,1,1},{0,-1,1},{0,1,-1},{0,-1,-1}};return g[h][0]*a+g[h][1]*b+g[h][2]*c;}
static float perlin(float x,float y,float z,int p,int s){int X=floorf(x),Y=floorf(y),Z=floorf(z);float a=x-X,b=y-Y,c=z-Z,u=sm(a),v=sm(b),w=sm(c),r=0;for(int i=0;i<8;i++){int dx=i&1,dy=i>>1&1,dz=i>>2;float g=grad((X+dx)%p,(Y+dy)%p,(Z+dz)%p,s,a-dx,b-dy,c-dz);r+=g*(dx?u:1-u)*(dy?v:1-v)*(dz?w:1-w);}return r;}
static float worley(float x,float y,float z,int p,int s){int X=floorf(x),Y=floorf(y),Z=floorf(z);float m=9;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)for(int k=-1;k<2;k++){int a=(X+i+p)%p,b=(Y+j+p)%p,c=(Z+k+p)%p;float dx=X+i+rf(a,b,c,s)-x,dy=Y+j+rf(a,b,c,s+7)-y,dz=Z+k+rf(a,b,c,s+13)-z,d=dx*dx+dy*dy+dz*dz;if(d<m)m=d;}return 1-fminf(1,sqrtf(m));}
static float tex(const float*t,int n,float x,float y,float z){x=(x-floorf(x))*n;y=(y-floorf(y))*n;z=(z-floorf(z))*n;int X=x,Y=y,Z=z;float a=x-X,b=y-Y,c=z-Z;X%=n;Y%=n;Z%=n;int X1=(X+1)%n,Y1=(Y+1)%n,Z1=(Z+1)%n;
#define T(i,j,k) t[((k)*n+(j))*n+(i)]
 float l=(T(X,Y,Z)*(1-a)+T(X1,Y,Z)*a)*(1-b)+(T(X,Y1,Z)*(1-a)+T(X1,Y1,Z)*a)*b,h=(T(X,Y,Z1)*(1-a)+T(X1,Y,Z1)*a)*(1-b)+(T(X,Y1,Z1)*(1-a)+T(X1,Y1,Z1)*a)*b;return l*(1-c)+h*c;}
static float remap(float v,float a,float b,float c,float d){return c+(v-a)/(b-a)*(d-c);}
static float cl(float v){return v<0?0:v>1?1:v;}
#define LO 0.9f
#define HI 3.6f
static float dens(float x,float y,float z,int fine){float h=(y-LO)/(HI-LO);if(h<0||h>1)return 0;
 float cov=tex(base,N,x/21+.31f,.37f,z/21+.12f)*.62f+tex(base,N,x/7.5f,.71f,z/7.5f)*.38f;cov=cl(remap(cov,.40f,.66f,0,1));if(cov<=0)return 0;
 float top=.25f+.75f*cov;float g=cl(h/.06f)*cl((top-h)/(.45f*top));
 float b=tex(base,N,x/4.6f,y/4.6f,z/4.6f);float d=remap(b*g,1-cov*.82f,1,0,1);if(d<=0)return 0;
 if(fine){float e=tex(det,64,x/.82f,y/.82f,z/.82f);d=remap(d,e*.42f,1,0,1);if(d<=0)return 0;}
 return fminf(d*3.2f,1.4f);}
int main(int c,char**v){int W=atoi(v[1]),H=atoi(v[2]),D=c>4;float sx=D?.36f:-.62f,sy=D?.40f:.72f,sz=D?-.84f:.30f,l=sqrtf(sx*sx+sy*sy+sz*sz);sx/=l;sy/=l;sz/=l;
#pragma omp parallel for collapse(2)
 for(int k=0;k<N;k++)for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=i/(float)N,y=j/(float)N,z=k/(float)N,p=0,a=.55f;int f=4;for(int o=0;o<5;o++){p+=a*perlin(x*f,y*f,z*f,f,o);a*=.5f;f*=2;}p=cl(p*.75f+.5f);float w=worley(x*6,y*6,z*6,6,91)*.6f+worley(x*12,y*12,z*12,12,92)*.27f+worley(x*24,y*24,z*24,24,93)*.13f;base[(k*N+j)*N+i]=cl(remap(p,w*.55f-.35f>0?w*.55f-.35f:0,1,0,1)*.55f+w*.5f);}
#pragma omp parallel for collapse(2)
 for(int k=0;k<64;k++)for(int j=0;j<64;j++)for(int i=0;i<64;i++){float x=i/64.f,y=j/64.f,z=k/64.f;det[(k*64+j)*64+i]=1-(worley(x*5,y*5,z*5,5,31)*.6f+worley(x*10,y*10,z*10,10,32)*.28f+worley(x*20,y*20,z*20,20,33)*.12f);}
 float*o=malloc(W*H*12);
#pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){float el=(90-100.f*(j+.5f)/H)*M_PI/180,az=((i+.5f)/W)*2*M_PI-M_PI;float dx=sinf(az)*cosf(el),dy=sinf(el),dz=cosf(az)*cosf(el);
  float mu=dx*sx+dy*sy+dz*sz,up=fmaxf(dy,0),q=powf(1-up,4.2f);
  float R=.105f*(1-q)+.60f*q,G=.265f*(1-q)+.82f*q,B=.72f*(1-q)+1.0f*q;float gl=powf(fmaxf(mu,0),9)*.28f+powf(fmaxf(mu,0),120)*1.1f;if(!D){R+=gl;G+=gl*.93f;B+=gl*.78f;}else{float m2=.5f+.5f*mu;m2*=m2;float hr=.40f+.62f*m2,hg=.31f+.36f*m2,hb=.26f+.13f*m2;q=powf(1-up,2.6f);R=.085f*(1-q)+hr*q;G=.125f*(1-q)+hg*q;B=.175f*(1-q)+hb*q;gl=powf(fmaxf(mu,0),7)*.55f+powf(fmaxf(mu,0),60)*1.0f+powf(fmaxf(mu,0),700)*3.0f;R+=gl;G+=gl*.68f;B+=gl*.34f;}
  if(dy>.012f){float t0=LO/dy,t1=HI/dy;if(t1>t0+14)t1=t0+14;int S=110;float dt=(t1-t0)/S,T=1,cr=0,cg=0,cb=0,far=0,wt=0,t=t0+dt*rf(i,j,0,5);
   float ph=.62f+.9f*powf(fmaxf(mu,0),6);
   for(int s=0;s<S&&T>.01f;s++,t+=dt){float x=dx*t,y=dy*t,z=dz*t,d=dens(x,y,z,1);if(d<=0)continue;float tau=0,ls=.09f,lt=0;for(int m=0;m<6;m++){lt+=ls;tau+=dens(x+sx*lt,y+sy*lt,z+sz*lt,m<3)*ls;ls*=1.6f;}
    float be=expf(-tau*5.5f)*.80f+expf(-tau*1.3f)*.24f,pw=1-.45f*expf(-d*6),h=(y-LO)/(HI-LO),am=.30f+.42f*h;float a=1-expf(-d*dt*17);
    if(D){float p2=.55f+1.5f*powf(fmaxf(mu,0),8);cr+=T*a*(be*pw*p2*2.5f+am*.42f);cg+=T*a*(be*pw*p2*1.62f+am*.40f);cb+=T*a*(be*pw*p2*.80f+am*.46f);}else{cr+=T*a*(be*pw*ph*2.35f+am*.78f);cg+=T*a*(be*pw*ph*2.24f+am*.90f);cb+=T*a*(be*pw*ph*2.02f+am*1.08f);}wt+=T*a;far+=T*a*t;T*=1-a;}
   if(wt>0){float hz=1-expf(-powf(far/wt/17.f,1.5f));float fade=cl((dy-.012f)/.05f);float A=(1-T)*fade;cr/=wt;cg/=wt;cb/=wt;{float m2=.5f+.5f*mu;m2*=m2;cr=cr*(1-hz)+(D?.42f+.62f*m2:.70f)*hz;cg=cg*(1-hz)+(D?.32f+.38f*m2:.86f)*hz;cb=cb*(1-hz)+(D?.27f+.14f*m2:1.0f)*hz;}R=R*(1-A)+cr*A;G=G*(1-A)+cg*A;B=B*(1-A)+cb*A;}}
  float*p=o+(j*W+i)*3;p[0]=R;p[1]=G;p[2]=B;}
 FILE*f=fopen(v[3],"wb");fwrite(o,12,W*H,f);fclose(f);return 0;}
