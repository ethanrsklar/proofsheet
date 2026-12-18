// A second set of procedural placeholder images: stage light, neon, long exposures, chrome. CC0.
// gcc -O3 -march=native -ffast-math -fopenmp lights.c -lm -o lights && ./lights <scene> <w> <h> > out.ppm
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
static float noise(float x,float y){float fx=floorf(x),fy=floorf(y);int i=fx,j=fy;x-=fx;y-=fy;float u=x*x*(3-2*x),w=y*y*(3-2*y);return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-w)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*w;}
static float fbm(float x,float y,int o){float s=0,a=.5;for(int i=0;i<o;i++){s+=a*noise(x,y);float t=x*1.6f+y*1.2f;y=-x*1.2f+y*1.6f;x=t;a*=.5f;}return s;}
static int S;static float A;
static float smin(float a,float b,float k){float h=cl(.5f+.5f*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h);}
/* x in [-A,A], y in [-1,1] with y up */
static float person(float x,float y,float s){x/=s;y/=s;float head=(hypotf(x*1.22f,y)-.215f);float neck=fmaxf(fabsf(x)-.095f+.05f*(y+.2f),fabsf(y+.24f)-.12f);float bx=fabsf(x)-.17f,by=fabsf(y+.82f+.16f*fabsf(x))-.20f;float sh=hypotf(fmaxf(bx,0),fmaxf(by,0))+fminf(fmaxf(bx,by),0)-.285f;return smin(smin(head,neck,.05f),sh,.13f)*s;}
static V stage(float x,float y){
 V c=mix(v(.020f,.012f,.05f),v(.10f,.02f,.13f),ss(-1,1,y));float hz=.55f+.9f*fbm(x*1.6f+3,y*1.6f,5);
 V L[7]={{1.3f,.12f,.55f},{.20f,.35f,1.5f},{1.4f,.25f,.35f},{.25f,.75f,1.5f},{1.3f,.10f,.75f},{.30f,.30f,1.5f},{1.4f,.45f,.20f}};
 for(int i=0;i<7;i++){float lx=(i-3)*.46f,ly=1.02f;float an=(i-3)*-.21f+.16f*sinf(i*2.3f);float dx=x-lx,dy=ly-y;float ax=dx*cosf(an)+dy*-sinf(an)*1.f,ay=dx*sinf(an)+dy*cosf(an);if(ay>0){float w=.018f+.145f*ay;float b=expf(-(ax*ax)/(w*w))*(.10f+.50f/(1+2.6f*ay));c=add(c,mul(L[i],b*hz));}
  float d2=dx*dx+(y-.97f)*(y-.97f);c=add(c,mul(add(L[i],v(.5f,.5f,.5f)),.0022f/(d2+.0012f)*.5f));}
 float gl=expf(-((x*x)*.5f+(y+.28f)*(y+.28f)*7));c=add(c,mul(v(1.5f,.42f,.55f),gl*.75f*hz));
 /* crowd rows with raised arms */
 for(int r=0;r<3;r++){float by=-.40f-r*.17f,sc=.20f+r*.10f;float cell=sc*.74f;float u=x/cell+r*.37f;int k=floorf(u);float d=1;for(int q=-1;q<2;q++){int id=k+q;float h=hash(id,r+11);float px=(u-id-.5f-(h-.5f)*.4f)*cell,py=y-by-(h-.5f)*.09f;d=fminf(d,person(px,py,sc));
   if(hash(id,r+40)>.60f){float sgn=hash(id,r+60)>.5f?1:-1;float t=cl((py+.12f*sc)/(sc*(1.05f+.5f*h)),0,1);float axx=px-sgn*(.27f*sc+.10f*sc*sinf(t*2.4f)+.10f*t*sc*(h-.4f)*2);float arm=fmaxf(fabsf(axx)-(.062f-.022f*t)*sc,fmaxf(-py-.5f*sc,py-sc*(.40f+.42f*h)));float hand=hypotf(axx,(py-sc*(.43f+.42f*h))*.8f)-.092f*sc;d=fminf(d,fminf(arm,hand));}}
  d=smin(d,y-by+.62f*sc,.05f);float f=.028f-.010f*r;V sc2=v(f*1.3f,f*.4f,f*1.6f);V edge=r==0?v(1.1f,.22f,.62f):r==1?v(.5f,.14f,.8f):v(.08f,.06f,.3f);V in=add(sc2,mul(edge,expf(fminf(d,0)*(150-r*20))*(.34f-.10f*r)*ss(-.9f,-.2f,y)));c=mix(in,c,ss(-.003f,.004f,d));}
 return c;}
static V bokeh(float x,float y){V c=mix(v(.05f,.03f,.10f),v(.015f,.03f,.09f),ss(-1,1,y));V P[5]={{1.5f,.55f,.12f},{1.4f,.16f,.35f},{.14f,.75f,1.4f},{1.5f,1.0f,.45f},{.45f,.25f,1.4f}};
 for(int l=0;l<4;l++){float g=.62f-.11f*l;float u=x/g+l*7.3f,w=y/g+l*3.1f;int i0=floorf(u),j0=floorf(w);for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){int a=i0+i,b=j0+j;float h=hash(a+l*31,b+l*17);if(h<.42f)continue;float cx=(a+.2f+.6f*hash(a,b+l*5))*g-l*7.3f*g,cy=(b+.2f+.6f*hash(a+9,b+l))*g-l*3.1f*g;float r=g*(.16f+.30f*hash(a+3,b+l*2));float d=hypotf(x-cx,y-cy);float band=expf(-powf(cy*1.15f+.05f,2)*1.6f);float e=ss(r+.008f+.012f*l,r-.004f,d)*(.42f+.75f*ss(r*.70f,r,d));c=add(c,mul(P[(int)(hash(a+5,b+l)*4.99f)],e*band*(.22f+.30f*h)));}}
 return c;}
static V trails(float x,float y){float hy=.12f;V c=y>hy?mix(v(.98f,.36f,.22f),v(.055f,.07f,.24f),powf(cl((y-hy)/.75f,0,1),.62f)):v(.020f,.020f,.035f);
 if(y>hy){float m=hy+.10f*fbm(x*1.7f+4,1,5)+.02f;if(y<m)c=v(.05f,.035f,.09f);for(int i=0;i<2;i++){}}
 else{float z=.30f/(hy-y+.004f);float px=(x-.22f*ss(0,6,z)*1.4f)*z;float wet=fbm(px*2.2f,z*.6f,4);c=add(c,mul(v(.9f,.28f,.18f),.16f*expf(-(hy-y)*5)*(.4f+wet)));float lane=fabsf(fabsf(px)-1.9f);c=add(c,mul(v(.9f,.85f,.8f),.20f*expf(-lane*lane*260)/(1+z*.05f)));
  for(int s=0;s<2;s++)for(int i=0;i<9;i++){float o=(s?1:-1)*(.35f+i*.155f+.05f*hash(i,s));float w=.010f+.004f*z*.12f;float lift=0;float q=px-o-lift;float I=(.35f+hash(i+3,s))*(.6f+.4f*noise(z*.8f+i*9,s*3));float k=expf(-q*q/(w*w*(1+z*.4f)))*I*1.9f+expf(-q*q/(.018f*(1+z*.02f)))*I*.12f;c=add(c,mul(s?v(1.6f,.10f,.07f):v(1.5f,1.15f,.75f),k*(.55f+.45f*ss(.2f,4,z))));}}
 float g=hypotf(x-.30f,(y-hy)*2.2f);c=add(c,mul(v(1.5f,.75f,.42f),.030f/(g*g+.03f)));return c;}
static V ink(float x,float y){float px=x*.95f+2,py=y*.95f;float a=fbm(px+1.7f,py+9.2f,6),b=fbm(px+8.3f,py+2.8f,6);float q=fbm(px+2.6f*a,py+2.6f*b,6);float r=fbm(px+3.6f*q+1.7f,py+3.1f*a+9.2f,6);float f=fbm(px+3.2f*r,py+3.2f*q,6);
 V c=mix(v(.035f,.015f,.13f),v(.85f,.07f,.30f),ss(.28f,.66f,f));c=mix(c,v(1.05f,.48f,.10f),ss(.42f,.72f,q)*.85f);c=mix(c,v(.06f,.30f,.90f),ss(.46f,.70f,r)*.80f);c=mul(c,.35f+1.75f*f*f*1.9f);c=add(c,mul(v(1,.9f,.95f),powf(ss(.50f,.78f,f),3)*.40f));return c;}
static V vinyl(float x,float y){float X=x-.30f,Y=(y+.12f);float ca=cosf(-.35f),sa=sinf(-.35f);float rx=X*ca-Y*sa,ry=(X*sa+Y*ca)*1.42f;float r=hypotf(rx,ry),t=atan2f(ry,rx);V bg=mix(v(1.0f,.30f,.08f),v(.80f,.09f,.16f),ss(-.9f,.9f,x*.5f-y*.6f));float sh=ss(1.22f,.82f,hypotf(rx-.10f,ry+.20f));bg=mul(bg,1-.62f*sh);
 if(r>1.02f)return bg;V c;if(r<.345f){c=mix(v(.98f,.86f,.55f),v(.95f,.70f,.32f),ss(-.3f,.3f,ry));if(fabsf(r-.30f)<.004f||fabsf(r-.16f)<.003f)c=v(.75f,.16f,.12f);if(r<.16f&&fabsf(ry)<.030f)c=v(.75f,.16f,.12f);if(r<.035f)c=v(.10f,.04f,.04f);return mul(c,.85f);}
 float gv=.5f+.5f*sinf(r*520);float tr=(fabsf(r-.50f)<.006f||fabsf(r-.66f)<.006f||fabsf(r-.83f)<.006f||r<.385f||r>.985f)?0:1;float s=0;float A0[4]={.75f,.75f+3.1416f,2.25f,2.25f+3.1416f};for(int i=0;i<4;i++){float d=t-A0[i];d=atan2f(sinf(d),cosf(d));s+=expf(-d*d*(i<2?14:60))*(i<2?1.f:.55f);}
 c=add(v(.018f,.018f,.022f),mul(mix(v(1.0f,.50f,.30f),v(.45f,.55f,1.0f),ss(.4f,1,r)),s*(.16f+.34f*gv*tr)));if(r>.99f)c=add(c,v(.10f,.07f,.06f));return c;}
static V sky2(float x,float y,int refl){V c=y>-.2f?mix(mix(v(1.08f,.50f,.26f),v(.72f,.18f,.42f),ss(-.2f,.25f,y)),v(.07f,.08f,.30f),ss(.1f,1.05f,y)):v(0,0,0);c=add(c,mul(v(.5f,.2f,.2f),.35f*ss(.45f,.75f,fbm(x*1.1f,y*4,5))*ss(1.1f,.1f,y)));float s=hypotf(x+.5f,y-.06f);c=add(c,mul(v(1.5f,.85f,.45f),ss(.125f,.118f,s)*.8f+.03f/(s*s+.05f)));
 for(int l=0;l<3;l++){float cw=.21f-.045f*l+.02f;float u=x/cw+l*5.7f;int k=floorf(u);float h=hash(k,l+70);float H=-.20f+(.16f+.17f*l)*(.35f+h*1.15f)+(h>.86f?.16f:0);float fx=(u-k);float gap=.04f;float top=H;if(h>.6f&&fx>.3f&&fx<.7f)top+=.045f;if(h>.86f&&fabsf(fx-.5f)<.03f)top+=.12f;if(y<top&&fx>gap*(l==0)){V bc=l==0?v(.40f,.15f,.33f):l==1?v(.17f,.07f,.22f):v(.035f,.025f,.085f);c=bc;if(l){float wx=fx*cw*(62-8*l),wy=(y+2)*(58-8*l);int a=floorf(wx),b=floorf(wy);if(hash(a+k*97,b+l*13)>(l==1?.80f:.66f)&&wx-a>.28f&&wy-b>.36f&&y<top-.015f)c=add(c,mul(hash(a+k*7,b)>.8f?v(.5f,.8f,1.2f):v(1.35f,.80f,.34f),.35f+.6f*hash(b,a+k)));}}}
 (void)refl;return c;}
static V skyline(float x,float y){float w=-.34f;if(y>w)return sky2(x,y+.10f,0);float d=w-y;float rp=.020f*sinf(d*95+6*noise(x*3,d*26))*(.3f+d*1.6f)+.03f*(noise(x*16,d*52)-.5f);V c=sky2(x+rp,w+d*1.05f+.10f+rp*1.5f,1);return mul(had(c,v(.62f,.60f,.78f)),.95f-.45f*d);}
static V sil(float x,float y){float n=fbm(x*1.4f+5,y*1.4f,5);V c=mix(v(.05f,.22f,1.10f),v(1.20f,.10f,.36f),ss(-.75f,.75f,x*.85f+.35f*(n-.5f)));float g=hypotf(x*.9f,y-.1f);c=mul(c,.28f+1.05f*expf(-g*g*1.15f)+.28f*n);float ring=fabsf(hypotf(x,y-.22f)-.78f);c=add(c,mul(v(1.4f,1.15f,1.25f),.0034f/(ring*ring+.0011f)*.36f));
 float d=person(x*.96f,y-.24f,1.28f);float hair=hypotf((x+.015f)*1.10f,(y-.315f)*1.0f)-.262f+.045f*noise(x*9+3,y*9)+.016f*noise(x*38,y*38);if(y<.16f)hair=1;d=fminf(d,hair);float e=expf(fminf(d,0)*26);V rim=x<0?v(.18f,.55f,1.8f):v(1.9f,.25f,.50f);V in=add(v(.018f,.010f,.035f),mul(rim,e*.75f*ss(.02f,.34f,fabsf(x)+.10f*y)));return mix(in,c,ss(-.004f,.004f,d));}
/* raymarched: chrome blobs, neon corridor, gel spheres */
static __thread int mat;
static float map(V p){mat=0;if(S==4){float d=1e9;for(int i=0;i<7;i++){float a=i*2.4f;V c=v(1.45f*cosf(a)*(.40f+.10f*i),.78f*sinf(a*1.3f+.5f),.4f*sinf(a*.7f));d=smin(d,len(sub(p,c))-(.50f+.17f*sinf(i*1.9f)),.55f);}return d+.035f*sinf(p.x*3.2f+1)*sinf(p.y*3.6f)*sinf(p.z*3+2);}
 if(S==8){float d=p.y;float R[7]={.70f,.42f,.30f,.52f,.22f,.18f,.34f},X[7]={-.55f,.62f,-1.55f,1.75f,.05f,1.12f,-2.35f},Z[7]={.2f,-.35f,-.4f,.9f,-.95f,-1.0f,.8f};for(int i=0;i<7;i++){float s=len(sub(p,v(X[i],R[i],Z[i])))-R[i];if(s<d){d=s;mat=i+1;}}return d;}
 return p.y;}
static V env(V d){float a=atan2f(d.x,d.z);float s=.5f+.5f*sinf(d.y*5.5f+a+1.6f*sinf(a*2+d.y*3));V c=mix(v(.06f,.05f,.20f),v(.95f,.62f,.95f),ss(.35f,.80f,s));c=mix(c,v(.35f,.85f,1.15f),ss(.55f,1,.5f+.5f*sinf(a*2-d.y*4)));c=mix(c,v(1.35f,.70f,.42f),ss(.72f,1,.5f+.5f*cosf(a*2+d.y*6+2)));float st=ss(.80f,.90f,d.y)+ss(.06f,.0f,fabsf(d.y-.28f))*ss(-.2f,.6f,d.x);return add(c,v(1.5f*st,1.5f*st,1.6f*st));}
static V nrm(V p){float e=.0015f;return norm(v(map(add(p,v(e,0,0)))-map(sub(p,v(e,0,0))),map(add(p,v(0,e,0)))-map(sub(p,v(0,e,0))),map(add(p,v(0,0,e)))-map(sub(p,v(0,0,e)))));}
static float march(V o,V d,float mx){float t=.01f;for(int i=0;i<180&&t<mx;i++){float h=map(add(o,mul(d,t)));if(h<.0008f)return t;t+=h*.85f;}return -1;}
static V gelsky(V d){V c=mix(v(.10f,.03f,.20f),v(.02f,.02f,.08f),ss(0,.6f,d.y));c=add(c,mul(v(1.6f,.16f,.42f),powf(fmaxf(dot(d,norm(v(-.8f,.22f,.55f))),0),9)));c=add(c,mul(v(.12f,.55f,1.7f),powf(fmaxf(dot(d,norm(v(.85f,.20f,.45f))),0),9)));c=add(c,mul(v(1.8f,1.3f,.9f),ss(.965f,.975f,dot(d,norm(v(-.35f,.75f,-.55f))))));c=add(c,mul(v(.6f,1.2f,1.9f),ss(.978f,.985f,dot(d,norm(v(.6f,.6f,-.5f))))));return c;}
static V gel(V o,V d){V acc=v(0,0,0),thr=v(1,1,1);for(int b=0;b<4;b++){float t=march(o,d,22);if(t<0){acc=add(acc,had(thr,gelsky(d)));break;}V p=add(o,mul(d,t));map(p);int m=mat;V n=nrm(p);float ao=cl(map(add(p,mul(n,.25f)))/.25f,0,1);V L1=norm(sub(v(-3,2.4f,-1),p)),L2=norm(sub(v(3.2f,2.2f,-1),p));
  float s1=march(add(p,mul(n,.01f)),L1,5)<0?1:0,s2=march(add(p,mul(n,.01f)),L2,5)<0?1:0;V lt=add(mul(v(2.0f,.22f,.50f),fmaxf(dot(n,L1),0)*s1),mul(v(.15f,.60f,2.1f),fmaxf(dot(n,L2),0)*s2));lt=add(lt,mul(v(.10f,.06f,.18f),ao));float fr=powf(1-fmaxf(-dot(d,n),0),4);float k=m==0?.22f+.45f*fr:(m%3==1?.92f:m%3==2?.10f+.5f*fr:.16f+.6f*fr);V al=m==0?v(.16f,.15f,.20f):m%3==2?v(.95f,.90f,.88f):v(.98f,.62f,.16f);if(m%3==1&&m)al=v(.1f,.1f,.1f);
  acc=add(acc,had(thr,mul(had(al,lt),1-k)));thr=mul(thr,k);d=sub(d,mul(n,2*dot(d,n)));o=add(p,mul(n,.01f));}return acc;}
static V neon(V o,V d){/* tubes in a dark hall with a wet floor */V c=v(0,0,0);float att=1;for(int b=0;b<2;b++){for(int i=0;i<9;i++){float z=1.2f+i*1.55f;float tz=(z-o.z)/d.z;if(tz<=0)continue;float x=o.x+d.x*tz,y=o.y+d.y*tz-1.35f;float s=.5f;V col=i%3==0?v(1.7f,.12f,.55f):i%3==1?v(.14f,.75f,1.7f):v(1.6f,.55f,.10f);float dd;if(i%3==1)dd=fabsf(hypotf(x,y)-1.12f);else{float q=fmaxf(fabsf(x)-1.25f,fabsf(y)-1.12f);dd=fabsf(q);if(fabsf(x)>1.25f&&fabsf(y)>1.12f)dd=hypotf(fabsf(x)-1.25f,fabsf(y)-1.12f);}if(b&&(y+1.35f)<0)continue;float f=expf(-.085f*z);c=add(c,mul(col,att*f*(s*.0030f/(dd*dd+.0011f)+.020f/(dd+.06f))));c=add(c,mul(v(1,1,1),att*f*ss(.022f,.008f,dd)*.9f));}
  if(b||d.y>=0)break;float tf=-o.y/d.y;V p=add(o,mul(d,tf));float n1=noise(p.x*5,p.z*2.4f)-.5f,n2=noise(p.x*17+4,p.z*9)-.5f;d=norm(v(d.x+.045f*n1+.02f*n2,-d.y+.03f*n1,d.z));o=p;o.y=.001f;att=.50f*(.55f+.8f*noise(p.x*1.3f,p.z*.7f));}return add(c,v(.010f,.008f,.022f));}
static V px(float x,float y){switch(S){case 0:return stage(x,y);case 1:return bokeh(x,y);case 2:return trails(x,y);case 3:return ink(x,y);case 5:return vinyl(x,y);case 6:return skyline(x,y);case 7:return sil(x,y);}
 if(S==4){V o=v(0,0,-4.0f),d=norm(v(x,y,2.3f));float t=march(o,d,12);V bg=mix(v(.82f,.84f,.94f),v(.55f,.58f,.80f),ss(-1,1,y*.8f+x*.3f));if(t<0)return bg;V p=add(o,mul(d,t)),n=nrm(p);V r=sub(d,mul(n,2*dot(d,n)));float f=.72f+.28f*powf(1-fmaxf(-dot(d,n),0),3);return mul(env(r),f);}
 if(S==8){V o=v(0,1.05f,-5.4f);V f=norm(sub(v(0,.58f,0),o)),r=norm(cross(v(0,1,0),f)),u=cross(f,r);return gel(o,norm(add(add(mul(r,x),mul(u,y)),mul(f,2.5f))));}
 return neon(v(.12f,1.0f,-1.6f),norm(v(x*.92f,y*.92f+.06f,1.25f)));}
int main(int c,char**a){S=atoi(a[1]);int W=atoi(a[2]),H=atoi(a[3]);unsigned char*o=malloc(W*H*3);float mn=W<H&&S!=7?W*1.25f:H;A=W/mn;
 #pragma omp parallel for schedule(dynamic,8)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){V s=v(0,0,0);for(int k=0;k<4;k++){float X=(x+.25f+.5f*(k&1)-W*.5f)/mn*2,Y=-(y+.25f+.5f*(k>>1)-H*.5f)/mn*2;V q=px(X,Y);s=add(s,v(fminf(q.x,4),fminf(q.y,4),fminf(q.z,4)));}s=mul(s,.25f);float g=(hash(x*3+1,y*7+5)+hash(x*5+3,y*11+1)-1)*.045f;float q[3]={s.x,s.y,s.z};for(int k=0;k<3;k++){float z=q[k];z=z*(2.2f*z+.2f)/(z*(1.9f*z+.75f)+.14f);o[(y*W+x)*3+k]=cl(powf(cl(z,0,1),1/1.45f)+g,0,1)*255;}}
 printf("P6 %d %d 255\n",W,H);fwrite(o,3,W*H,stdout);return 0;}
