// Procedural placeholder "photographs" for Proofsheet templates. CC0.
// gcc -O3 -march=native -ffast-math -fopenmp render.c -lm -o render && ./render <scene> <w> <h> > out.ppm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
typedef struct {float x,y,z;} V;
static inline V v(float x,float y,float z){V a={x,y,z};return a;}
static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);}
static inline V had(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline float len(V a){return sqrtf(dot(a,a));}
static inline V norm(V a){return mul(a,1.f/len(a));}
static inline V cross(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline V mix(V a,V b,float t){return add(mul(a,1-t),mul(b,t));}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static inline float hash(int x,int y){unsigned h=x*374761393u+y*668265263u;h=(h^(h>>13))*1274126177u;return ((h^(h>>16))&0xffffff)/(float)0xffffff;}
static float noise(float x,float y){float fx=floorf(x),fy=floorf(y);int i=fx,j=fy;x-=fx;y-=fy;float u=x*x*x*(x*(x*6-15)+10),w=y*y*y*(y*(y*6-15)+10);
 return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-w)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*w;}
static float fbm(float x,float y,int o){float s=0,a=.5;for(int i=0;i<o;i++){s+=a*noise(x,y);float t=x*1.6f+y*1.2f;y=-x*1.2f+y*1.6f;x=t;a*=.5f;}return s;}
static float box(V p,V b,float r){V q=v(fabsf(p.x)-b.x+r,fabsf(p.y)-b.y+r,fabsf(p.z)-b.z+r);V m=v(fmaxf(q.x,0),fmaxf(q.y,0),fmaxf(q.z,0));return len(m)+fminf(fmaxf(q.x,fmaxf(q.y,q.z)),0)-r;}
static float cyl(V p,float r,float h,float e){float dx=hypotf(p.x,p.z)-r+e,dy=fabsf(p.y)-h+e;return fminf(fmaxf(dx,dy),0)+hypotf(fmaxf(dx,0),fmaxf(dy,0))-e;}
static float tor(V p,float R,float r){float q=hypotf(p.x,p.y)-R;return hypotf(q,p.z)-r;}
static int S; static __thread int mat;
static float sminf(float a,float b,float k){float h=cl(.5f+.5f*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h);}
#define U(d,m) {float _d=(d);if(_d<r){r=_d;mat=m;}}
static float vase(V p,float h,float a,float b,float f){float y=p.y/h;float rr=a+b*sinf(cl(y,0,1)*3.1f*f+.5f);float d=hypotf(p.x,p.z)-rr;d=fabsf(d)-.02f;return fmaxf(d*.6f,fmaxf(-p.y,p.y-h))-.012f;}
static float terr(float x,float z){
 if(S==6){float a=x*.35f+z*.18f+fbm(x*.16f,z*.16f,3)*3.2f;float t=a-floorf(a);float h=t<.72f?ss(0,.72f,t):1-ss(.72f,1,t);return h*1.05f*(0.5f+fbm(x*.12f+9,z*.12f,2))+.008f*sinf((x*.5f+z)*26+fbm(x*2,z*2,3)*9);}
 if(S==7){float h=0,a=1,f=.16f;for(int i=0;i<7;i++){float n=1-fabsf(2*noise(x*f+31,z*f+7)-1);h+=a*n*n;a*=.46f;f*=2.1f;}return h*2.1f*ss(1,14,z+2)-1.0f;}
 return 0;}
static float map(V p){float r=1e9;mat=0;
 switch(S){
 case 0:{ // arch and sphere
  U(p.y,0);V q=sub(p,v(0,0,2.2f));float wall=box(sub(q,v(0,2.5f,0)),v(6,3.5f,.35f),.01f);float hole=fminf(fmaxf(hypotf(q.x+.6f,q.y-1.7f)-.95f,1.7f-q.y),fmaxf(fabsf(q.x+.6f)-.95f,q.y-1.71f));U(fmaxf(wall,-hole),0);
  for(int i=0;i<4;i++)U(box(sub(p,v(1.55f,.14f+i*.28f,1.2f+i*.0f)),v(.95f-i*.22f,.14f,.55f),.01f),1);
  U(len(sub(p,v(-.75f,.42f,.6f)))-.42f,2);U(len(sub(p,v(1.95f,1.31f,1.2f)))-.19f,3);break;}
 case 1:{ // vessels
  U(p.y,0);U(4.f-p.z,0);U(vase(sub(p,v(-.85f,0,.4f)),1.75f,.3f,.2f,1.25f),1);U(vase(sub(p,v(.25f,0,-.15f)),.85f,.28f,.26f,1.0f),2);U(vase(sub(p,v(1.05f,0,.75f)),1.25f,.2f,.14f,1.9f),3);U(len(sub(p,v(-.35f,.13f,-.75f)))-.13f,3);break;}
 case 2:{ // balance
  U(p.y,0);U(5.f-p.z,0);U(box(sub(p,v(0,.3f,0)),v(.75f,.3f,.5f),.015f),1);U(len(sub(p,v(-.28f,.98f,0)))-.38f,2);U(box(sub(p,v(.02f,1.41f,0)),v(1.0f,.05f,.28f),.01f),3);U(cyl(sub(p,v(.55f,1.74f,0)),.2f,.28f,.01f),1);U(len(sub(p,v(-.6f,1.61f,0)))-.15f,3);U(tor(sub(p,v(.55f,2.33f,0)),.24f,.065f),2);break;}
 case 3:{ // colonnade
  U(p.y,0);U(box(sub(p,v(-2,4.6f,0)),v(4.25f,.2f,60),0),0);V q=p;q.z=q.z-1.6f*floorf(q.z/1.6f+.5f);U(box(sub(q,v(1.9f,2.2f,0)),v(.32f,2.2f,.3f),.01f),1);U(p.x+1.9f,0);break;}
 case 4:{ // stairs
  float st=fabsf(p.x)+0;(void)st;V q=p;float k=floorf((q.z)/.5f+.5f);for(int i=-1;i<2;i++){float n=k+i;U(box(sub(p,v(0,n*.26f-2.f,n*.5f)),v(2.2f,2.f,.252f),.008f),1);}
  U(box(sub(p,v(2.5f,1.2f,2)),v(.3f,4.f,9),.01f),2);U(box(sub(p,v(-3.2f,0,2)),v(1.f,9,14),.01f),0);U(len(sub(p,v(.9f,1.04f+.3f,2.02f)))-.3f,3);break;}
 case 5:{ // paper discs
  U(3.f-p.z,0);float R[6]={1.35f,1.02f,.74f,.5f,.9f,.34f},X[6]={-.35f,.35f,-.1f,.55f,-1.15f,1.25f},Y[6]={1.5f,1.25f,1.75f,1.95f,.6f,.75f};for(int i=0;i<6;i++){V q=sub(p,v(X[i],Y[i],2.85f-i*.17f));U(cyl(v(q.x,q.z,q.y),R[i],.025f,.005f),i%4);}break;}
 case 8:{ // monoliths in water
  U(p.y,0);float X[5]={-1.6f,-.3f,1.1f,2.9f,-4.2f},Z[5]={3,5,2.2f,7,9},H[5]={1.5f,2.4f,.8f,2.0f,3.0f};for(int i=0;i<5;i++)U(box(sub(p,v(X[i],0,Z[i])),v(.26f+.05f*i,H[i],.26f),.02f)-.02f*fbm(p.x*4+i,p.y*4+p.z*3,3),1);break;}
 case 9:{ // folded cloth
  float h=.35f*sinf(p.x*2.2f+fbm(p.x*.6f,p.y*.5f,2)*5+p.y*.5f)+.12f*sinf(p.x*5.1f+p.y*1.1f+3*noise(p.x,p.y*.6f));U((3.f-p.z+h*.8f)*.45f,0);break;}
 }
 return r;}
static V P[10][4]={
 {{.80f,.47f,.36f},{.86f,.60f,.48f},{.93f,.86f,.78f},{.22f,.30f,.42f}},
 {{.72f,.75f,.73f},{.24f,.33f,.33f},{.88f,.84f,.76f},{.74f,.46f,.28f}},
 {{.93f,.78f,.30f},{.95f,.90f,.82f},{.80f,.25f,.20f},{.16f,.26f,.45f}},
 {{.78f,.74f,.69f},{.86f,.82f,.77f},{.5f,.5f,.5f},{.5f,.5f,.5f}},
 {{.42f,.56f,.70f},{.88f,.87f,.85f},{.93f,.62f,.50f},{.95f,.80f,.32f}},
 {{.30f,.46f,.42f},{.88f,.55f,.42f},{.94f,.88f,.78f},{.18f,.28f,.34f}},
 {{.86f,.62f,.42f}},{{.42f,.45f,.50f}},
 {{.35f,.42f,.48f},{.16f,.18f,.20f}},
 {{.62f,.64f,.78f}}};
static float march(V o,V d,float mx){float t=.01f;for(int i=0;i<260&&t<mx;i++){float h=map(add(o,mul(d,t)));if(h<.0006f*(1+t))return t;t+=h*.8f;}return -1;}
static float shadow(V o,V d,float k){float r=1,t=.02f;for(int i=0;i<80&&t<12;i++){float h=map(add(o,mul(d,t)));r=fminf(r,k*h/t);t+=cl(h,.015f,.3f);if(r<.004f)break;}return cl(r,0,1);}
static V nrm(V p){float e=.0012f;return norm(v(map(add(p,v(e,0,0)))-map(sub(p,v(e,0,0))),map(add(p,v(0,e,0)))-map(sub(p,v(0,e,0))),map(add(p,v(0,0,e)))-map(sub(p,v(0,0,e)))));}
static V sdf(V o,V d,float uy){
 V L[10]={{-.75f,.85f,-.6f},{.8f,.7f,-.55f},{-.6f,.9f,-.7f},{.9f,.55f,.28f},{-.55f,1.f,-.35f},{-.6f,.75f,-.9f},{0},{0},{-.7f,.35f,.3f},{-.95f,.35f,-.35f}};
 V sun=norm(L[S]);float t=march(o,d,40);
 V sky=S==8?mix(v(.86f,.80f,.78f),v(.45f,.55f,.66f),ss(0,.6f,d.y+.02f)):v(.9f,.86f,.8f);
 if(t<0)return sky;
 V p=add(o,mul(d,t));map(p);int m=mat;V n=nrm(p);V al=P[S][m];
 if(S==8&&m==0){V nn=norm(v(.02f*(noise(p.x*3,p.z*9)-.5f),1,.05f*(noise(p.x*2+9,p.z*7)-.5f)));V r=sub(d,mul(nn,2*dot(d,nn)));V ro=add(p,v(0,.02f,0));float tt=march(ro,r,30);V c=tt<0?mix(v(.86f,.80f,.78f),v(.45f,.55f,.66f),ss(0,.6f,r.y)):v(.2f,.23f,.26f);c=had(c,v(.82f,.88f,.92f));return mix(c,sky,1-expf(-t*.045f));}
 float ndl=fmaxf(dot(n,sun),0),sh=ndl>0?shadow(add(p,mul(n,.022f)),sun,S==3||S==4?60:22):0;
 float ao=0,sc=1;for(int i=1;i<6;i++){float h=.07f*i;ao+=(h-map(add(p,mul(n,h))))*sc;sc*=.72f;}ao=cl(1-1.5f*ao,0,1);
 V key=v(2.5f,2.25f,1.95f),amb=v(.40f,.46f,.56f);V c=add(mul(key,ndl*sh),mul(amb,ao*(.6f+.4f*n.y)));c=add(c,mul(v(.28f,.2f,.15f),ao*fmaxf(-n.y*.5f+.5f,0)*.6f));
 c=had(c,al);V h=norm(sub(sun,d));c=add(c,mul(key,.06f*powf(fmaxf(dot(n,h),0),40)*sh));
 float g=.97f+.06f*noise(p.x*60+p.z*40,p.y*60);c=mul(c,g);if(S==8)c=mix(c,sky,1-expf(-t*.06f));if(S==3)c=mix(c,v(1.25f,1.15f,1.0f),1-expf(-t*.02f));(void)uy;return mul(c,.62f);}
static V land(V o,V d){
 V sun=norm(S==6?v(-.85f,.30f,.25f):v(.7f,.32f,.55f));float t=.05f;int hit=0;for(int i=0;i<420&&t<60;i++){V p=add(o,mul(d,t));float h=p.y-terr(p.x,p.z);if(h<.0007f*t){hit=1;break;}t+=h*(S==6?.4f:.32f)+.0004f*t;}
 V sky=S==6?mix(v(.98f,.80f,.62f),v(.50f,.62f,.74f),ss(-.02f,.45f,d.y)):mix(v(.90f,.86f,.84f),v(.50f,.60f,.72f),ss(0,.5f,d.y));
 if(S==6)sky=add(sky,mul(v(.5f,.3f,.1f),powf(fmaxf(dot(d,sun),0),6)));
 if(!hit)return sky;V p=add(o,mul(d,t));float e=.0015f*t+.002f;V n=norm(v(terr(p.x-e,p.z)-terr(p.x+e,p.z),2*e,terr(p.x,p.z-e)-terr(p.x,p.z+e)));
 float sh=1,st=.04f;for(int i=0;i<90&&st<12;i++){V q=add(p,mul(sun,st));float h=q.y-terr(q.x,q.z);sh=fminf(sh,16*h/st);if(sh<0){sh=0;break;}st+=cl(h*.7f,.02f,.5f);}
 V al=P[S][0];if(S==7)al=mix(al,v(.92f,.94f,.97f),ss(.55f,.8f,n.y+.12f*noise(p.x*5,p.z*5))*ss(.5f,1.6f,p.y));
 V c=had(al,add(mul(v(1.75f,1.35f,1.0f),fmaxf(dot(n,sun),0)*sh*1.5f),mul(v(.42f,.46f,.60f),.5f+.5f*n.y)));
 float f=1-expf(-t*(S==6?0.022f:.016f)-(S==7?.35f*expf(-fmaxf(p.y,-1)*2.2f)*ss(3,12,t):0));return mix(c,sky,cl(f,0,1));}
int main(int c,char**a){S=atoi(a[1]);int W=atoi(a[2]),H=atoi(a[3]);unsigned char*o=malloc(W*H*3);
 V cam[10]={{.15f,1.5f,-4.6f},{0,1.15f,-4.8f},{0,1.5f,-5.2f},{-.2f,1.3f,-5},{-.3f,2.9f,-4.4f},{0,1.4f,-3.2f},{0,2.1f,-6},{0,1.5f,-5},{0,.75f,-4.5f},{0,1.4f,-1.2f}};
 V tgt[10]={{.1f,1.35f,1},{.1f,.72f,0},{0,1.15f,0},{.3f,1.65f,4},{.15f,1.35f,2},{0,1.35f,3},{0,1.0f,4},{0,2.0f,8},{0,.95f,5},{0,1.4f,3}};
 float fov[10]={2.3f,2.6f,2.3f,1.15f,1.55f,1.7f,1.5f,1.5f,1.6f,1.3f};
 V f=norm(sub(tgt[S],cam[S])),r=norm(cross(v(0,1,0),f)),u=cross(f,r);float mn=W<H?W*1.15f:H;
 #pragma omp parallel for schedule(dynamic,8)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){V s=v(0,0,0);for(int k=0;k<4;k++){float px=(x+.25f+.5f*(k&1)-W*.5f)/mn*2,py=-(y+.25f+.5f*(k>>1)-H*.5f)/mn*2;V d=norm(add(add(mul(r,px),mul(u,py)),mul(f,fov[S])));s=add(s,(S==6||S==7)?land(cam[S],d):sdf(cam[S],d,py));}
  s=mul(s,.25f);float vx=(x/(float)W-.5f),vy=(y/(float)H-.5f);s=mul(s,1-.45f*(vx*vx+vy*vy));float g=(hash(x*3+1,y*7+5)+hash(x*5+3,y*11+1)-1)*.028f;float q[3]={s.x,s.y,s.z};
  for(int k=0;k<3;k++){float z=q[k];z=z*(2.2f*z+.1f)/(z*(1.9f*z+.5f)+.16f);o[(y*W+x)*3+k]=cl(powf(cl(z,0,1),1/1.55f)+g,0,1)*255;}}
 printf("P6 %d %d 255\n",W,H);fwrite(o,3,W*H,stdout);return 0;}
