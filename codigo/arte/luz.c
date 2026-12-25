// Luz pré-calculada: sol com sombra suave, céu e um rebatimento. Entrada: luz.bin; saída: float RGB por ponto.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <omp.h>
typedef struct{float x,y,z;}V; static V sub(V a,V b){return(V){a.x-b.x,a.y-b.y,a.z-b.z};} static V crs(V a,V b){return(V){a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};} static float dt(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static V mad(V a,V d,float t){return(V){a.x+d.x*t,a.y+d.y*t,a.z+d.z*t};} static V nrm(V a){float l=1/sqrtf(dt(a,a)+1e-20f);return(V){a.x*l,a.y*l,a.z*l};}
typedef struct{V a,e1,e2;float u[6];int m;V col;}Tr; typedef struct{V lo;int l;V hi;int n;}Nd;
static Tr*T;static int nT;static Nd*B;static int nB;static int*ix;static unsigned char*AL;static float*SKY;static V S={-.62f,.72f,.30f};static V SC={3.55f,3.22f,2.62f},AB={.42f,.50f,.55f};static void ev(const char*n,V*v){const char*e=getenv(n);if(e)sscanf(e,"%f,%f,%f",&v->x,&v->y,&v->z);}
static V cen(int i){Tr*t=T+i;return(V){t->a.x+(t->e1.x+t->e2.x)/3,t->a.y+(t->e1.y+t->e2.y)/3,t->a.z+(t->e1.z+t->e2.z)/3};}
static float ax(V v,int k){return k==0?v.x:k==1?v.y:v.z;}
static void grow(V*lo,V*hi,int i){Tr*t=T+i;V p[3]={t->a,{t->a.x+t->e1.x,t->a.y+t->e1.y,t->a.z+t->e1.z},{t->a.x+t->e2.x,t->a.y+t->e2.y,t->a.z+t->e2.z}};for(int k=0;k<3;k++){lo->x=fminf(lo->x,p[k].x);lo->y=fminf(lo->y,p[k].y);lo->z=fminf(lo->z,p[k].z);hi->x=fmaxf(hi->x,p[k].x);hi->y=fmaxf(hi->y,p[k].y);hi->z=fmaxf(hi->z,p[k].z);}}
static float ar(V l,V h){V d=sub(h,l);return d.x*d.y+d.y*d.z+d.z*d.x;}
static int build(int s,int e){int me=nB++;V lo={1e9,1e9,1e9},hi={-1e9,-1e9,-1e9},cl=lo,ch=hi;for(int i=s;i<e;i++){grow(&lo,&hi,ix[i]);V c=cen(ix[i]);cl.x=fminf(cl.x,c.x);cl.y=fminf(cl.y,c.y);cl.z=fminf(cl.z,c.z);ch.x=fmaxf(ch.x,c.x);ch.y=fmaxf(ch.y,c.y);ch.z=fmaxf(ch.z,c.z);}
 B[me].lo=lo;B[me].hi=hi;if(e-s<=4){B[me].l=s;B[me].n=e-s;return me;}
 float best=1e30;int bk=-1,bs=0;for(int k=0;k<3;k++){float a=ax(cl,k),w=ax(ch,k)-a;if(w<1e-6)continue;V L[16],H[16];int c[16]={0};for(int b=0;b<16;b++){L[b]=(V){1e9,1e9,1e9};H[b]=(V){-1e9,-1e9,-1e9};}for(int i=s;i<e;i++){int b=(ax(cen(ix[i]),k)-a)/w*15.99f;c[b]++;grow(&L[b],&H[b],ix[i]);}
  for(int q=1;q<16;q++){V l1={1e9,1e9,1e9},h1={-1e9,-1e9,-1e9},l2=l1,h2=h1;int n1=0,n2=0;for(int b=0;b<16;b++){V*l=b<q?&l1:&l2,*h=b<q?&h1:&h2;if(!c[b])continue;l->x=fminf(l->x,L[b].x);l->y=fminf(l->y,L[b].y);l->z=fminf(l->z,L[b].z);h->x=fmaxf(h->x,H[b].x);h->y=fmaxf(h->y,H[b].y);h->z=fmaxf(h->z,H[b].z);if(b<q)n1+=c[b];else n2+=c[b];}if(!n1||!n2)continue;float co=ar(l1,h1)*n1+ar(l2,h2)*n2;if(co<best){best=co;bk=k;bs=q;}}}
 int m=(s+e)/2;if(bk>=0){float a=ax(cl,bk),w=ax(ch,bk)-a;int i=s,j=e-1;while(i<=j){int b=(ax(cen(ix[i]),bk)-a)/w*15.99f;if(b<bs)i++;else{int t=ix[i];ix[i]=ix[j];ix[j]=t;j--;}}m=i;}if(m==s||m==e)m=(s+e)/2;
 B[me].n=0;build(s,m);B[me].l=build(m,e);return me;}
static int hit(V o,V d,float mx,int any,float*tt){V iv={1/d.x,1/d.y,1/d.z};int st[512],sp=0,r=-1;float best=mx;st[sp++]=0;while(sp){int k=st[--sp];for(;;){Nd*n=B+k;float a=(n->lo.x-o.x)*iv.x,b=(n->hi.x-o.x)*iv.x,c=(n->lo.y-o.y)*iv.y,e=(n->hi.y-o.y)*iv.y,f=(n->lo.z-o.z)*iv.z,g=(n->hi.z-o.z)*iv.z;float t0=fmaxf(fmaxf(fminf(a,b),fminf(c,e)),fmaxf(fminf(f,g),0)),t1=fminf(fminf(fmaxf(a,b),fmaxf(c,e)),fminf(fmaxf(f,g),best));if(t0>t1)break;
  if(n->n){for(int i=n->l;i<n->l+n->n;i++){Tr*t=T+ix[i];V p=crs(d,t->e2);float de=dt(t->e1,p);if(fabsf(de)<1e-12f)continue;de=1/de;V s=sub(o,t->a);float u=dt(s,p)*de;if(u<0||u>1)continue;V q=crs(s,t->e1);float v=dt(d,q)*de;if(v<0||u+v>1)continue;float h=dt(t->e2,q)*de;if(h<=1e-4f||h>=best)continue;if(t->m==1){float w=1-u-v;int X=(t->u[0]*w+t->u[2]*u+t->u[4]*v)*512,Y=(1-(t->u[1]*w+t->u[3]*u+t->u[5]*v))*1024;if(X<0||Y<0||X>511||Y>1023||AL[Y*512+X]<110)continue;}best=h;r=ix[i];if(any){*tt=best;return r;}}break;}
  st[sp++]=n->l;k=k+1;}}*tt=best;return r;}
static unsigned rs(unsigned*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return*s;}static float rf(unsigned*s){return(rs(s)>>8)/16777216.0f;}
static V sky(V d){float el=asinf(fmaxf(-1,fminf(1,d.y)))*57.29578f,az=atan2f(d.x,d.z);int j=(90-el)/100*36,i=(az+M_PI)/(2*M_PI)*128;if(j>35)return(V){.16f,.19f,.13f};if(i>127)i=127;if(i<0)i=0;float*p=SKY+(j*128+i)*3;return(V){p[0],p[1],p[2]};}
static V tan_(V n){return nrm(fabsf(n.y)<.9f?crs((V){0,1,0},n):crs((V){1,0,0},n));}
static V cosd(V n,V t,V b,float u,float v){float r=sqrtf(u),a=6.2831853f*v,z=sqrtf(1-u);return(V){t.x*r*cosf(a)+b.x*r*sinf(a)+n.x*z,t.y*r*cosf(a)+b.y*r*sinf(a)+n.y*z,t.z*r*cosf(a)+b.z*r*sinf(a)+n.z*z};}
static float sunv(V p,int n,unsigned*s,float o,float sp){V t=tan_(S),b=crs(S,t);float v=0,h;for(int i=0;i<n;i++){float r=sqrtf((i+rf(s))/n)*sp,a=2.3999632f*i+rf(s)*.4f;V d=nrm((V){S.x+(t.x*cosf(a)+b.x*sinf(a))*r,S.y+(t.y*cosf(a)+b.y*sinf(a))*r,S.z+(t.z*cosf(a)+b.z*sinf(a))*r});if(hit(mad(p,d,o),d,200,1,&h)<0)v++;}return v/n;}
static V amb(V p,V n,int N,unsigned*s,float o){V t=tan_(n),b=crs(n,t),c={0,0,0};float ju=rf(s),jv=rf(s);for(int i=0;i<N;i++){float u=(i+rf(s))/N,v=i*.61803399f+jv;v-=floorf(v);V d=cosd(n,t,b,u,v),r;float h;int k=hit(mad(p,d,o),d,200,0,&h);if(k<0)r=sky(d);else{V q=mad(p,d,o+h),m=nrm(crs(T[k].e1,T[k].e2));if(dt(m,d)>0)m=(V){-m.x,-m.y,-m.z};float g,l=dt(m,S);float w=T[k].m==1?.35f+.4f*fabsf(l):fmaxf(l,0);float vis=w>0&&hit(mad(mad(q,m,.02f),S,.03f),S,200,1,&g)<0?w:0;V a=T[k].col;r=(V){a.x*(SC.x*vis+AB.x),a.y*(SC.y*vis+AB.y),a.z*(SC.z*vis+AB.z)};}c.x+=r.x;c.y+=r.y;c.z+=r.z;}return(V){c.x/N,c.y/N,c.z/N};}
int main(int c,char**v){FILE*f=fopen(v[1],"rb");int nP;ev("SOL",&S);ev("COR",&SC);ev("AMB",&AB);S=nrm(S);fread(&nT,4,1,f);fread(&nP,4,1,f);float*tv=malloc(nT*9*4),*tu=malloc(nT*6*4),*tc=malloc(nT*3*4);int*tm=malloc(nT*4);float*P=malloc(nP*12),*Nn=malloc(nP*12);int*pm=malloc(nP*4);AL=malloc(512*1024);SKY=malloc(128*36*12);
 fread(tv,4,nT*9,f);fread(tu,4,nT*6,f);fread(tc,4,nT*3,f);fread(tm,4,nT,f);fread(P,4,nP*3,f);fread(Nn,4,nP*3,f);fread(pm,4,nP,f);fread(AL,1,512*1024,f);fread(SKY,4,128*36*3,f);fclose(f);
 T=malloc(nT*sizeof(Tr));B=malloc(2*nT*sizeof(Nd)+64);ix=malloc(nT*4);for(int i=0;i<nT;i++){float*p=tv+i*9;T[i].a=(V){p[0],p[1],p[2]};T[i].e1=(V){p[3]-p[0],p[4]-p[1],p[5]-p[2]};T[i].e2=(V){p[6]-p[0],p[7]-p[1],p[8]-p[2]};memcpy(T[i].u,tu+i*6,24);T[i].m=tm[i];T[i].col=(V){tc[i*3],tc[i*3+1],tc[i*3+2]};ix[i]=i;}build(0,nT);
 int NS=atoi(v[3]),NA=atoi(v[4]);float*o=malloc(nP*12);
#pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<nP;i++){unsigned s=i*2654435761u+12345;rs(&s);rs(&s);V p={P[i*3],P[i*3+1],P[i*3+2]},n=nrm((V){Nn[i*3],Nn[i*3+1],Nn[i*3+2]});V L;
  if(pm[i]==1){float l=dt(n,S),w=.30f+.62f*fmaxf(l,0)+.42f*fmaxf(-l,0),vis=sunv(p,NS,&s,.10f,.05f);V up=nrm((V){n.x*.7f,n.y*.7f+.45f,n.z*.7f}),a=amb(p,up,NA,&s,.08f);L=(V){SC.x*w*vis+a.x*1.12f,SC.y*w*vis+a.y*1.12f,SC.z*w*vis*.92f+a.z*1.05f};}
  else{V q=mad(p,n,.03f);float l=dt(n,S);float vis=l>0?l*sunv(q,NS,&s,.01f,pm[i]==2?.035f:.03f):0;V a=amb(q,n,NA,&s,.01f);L=(V){SC.x*vis+a.x,SC.y*vis+a.y,SC.z*vis+a.z};}
  o[i*3]=L.x;o[i*3+1]=L.y;o[i*3+2]=L.z;}
 f=fopen(v[2],"wb");fwrite(o,12,nP,f);fclose(f);return 0;}
