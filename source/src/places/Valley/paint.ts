import type { Part, Take } from "../../world/warm";
import { AMBER } from "../../world/engine";
import type { Hour } from "../../world/types";
import { FLAME } from "../flight";
import { LAND, type Mesh, type V3 } from "./land";

/* The valley is drawn live, because here the camera climbs. Five short passes at the size of the pixel grid, never larger:
   1 the shadows of the moon (once) · 2 stone, facing, distance · 3 the lamps, each on its own small patch · 4 clouds, as balls · 5 the light, in the flat steps and dithered seams of the other places.
   2, 3 and 5 run a second time upside down for the lake, so what stands in the water is the real mountain with its real lights. */

const FULLV_ = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec3 uEye,uRight,uUp,uFwd; uniform vec4 uCam; uniform vec2 uRes; uniform float uMirror; // uCam: focal length in pixels, column and row the eye looks at, tick
const float LAKE=${LAND.lake.z.toFixed(3)}, NEAR=2., FAR=2600.;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float v3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1); return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z); }
const float B4[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bay(vec2 a){ ivec2 i=ivec2(mod(a,4.)); return (B4[i.y*4+i.x]+.5)/16.; }
float steps(float v,float n,float d,float w){ v*=n; float f=fract(v); return (floor(v)+step(.5+(d-.5)*w,f))/n; }
vec3 seen(vec3 p){ if(uMirror>.5) p.z=2.*LAKE-p.z; vec3 q=p-uEye; return vec3(dot(q,uRight),dot(q,uUp),dot(q,uFwd)); }
vec2 px(vec3 v){ return vec2(uCam.y+v.x/v.z*uCam.x,uCam.z-v.y/v.z*uCam.x); }
vec4 clip(vec3 v){ vec2 a=vec2(uCam.y*v.z+v.x*uCam.x,uCam.z*v.z-v.y*uCam.x); return vec4(a.x/uRes.x*2.-v.z,v.z-a.y/uRes.y*2.,(FAR+NEAR)/(FAR-NEAR)*v.z-2.*FAR*NEAR/(FAR-NEAR),v.z); }
float far_(float z){ return 2.*FAR*NEAR/((FAR+NEAR)-(z*2.-1.)*(FAR-NEAR)); }
vec3 ray(vec2 g){ vec3 r=uFwd+uRight*((g.x+.5-uCam.y)/uCam.x)+uUp*((uCam.z-g.y-.5)/uCam.x); if(uMirror>.5) r.z=-r.z; return r; }
vec3 spot(vec2 g,float D){ vec3 e=uEye; if(uMirror>.5) e.z=2.*LAKE-e.z; return e+ray(g)*D; }
`;
/* ---------------------------------------------------------------- 1 */
const SUNV = `#version 300 es
layout(location=0) in vec3 p; uniform mat3 uSun; void main(){ vec3 q=uSun*p; gl_Position=vec4(q.xy/200.,q.z/320.,1.); }`, SUNF = `#version 300 es
precision mediump float; void main(){}`;
/* ---------------------------------------------------------------- 2 */
const LANDV = `${HEAD}
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 c; uniform vec4 uHim; out vec3 P; out float A; flat out vec3 N; flat out vec4 K; flat out float G; // uHim: how far he has gone, and his first corner
void main(){ vec3 q=float(gl_VertexID)<uHim.w?p:p+uHim.xyz, v=seen(q); gl_Position=clip(v); P=q; N=n.xyz; A=n.w; K=c; G=exp2(floor(log2(max(4.,v.z)/uCam.x*7.)+.5)); }`;
const LANDF = `${HEAD}
in vec3 P; in float A; flat in vec3 N; flat in vec4 K; flat in float G; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ int m=int(K.a*255.+.5); if(uMirror>.5&&(P.z<LAKE+.05||m==5)) discard; vec3 c=K.rgb;
  // the grain of the stone, as coarse as in the other places: about seven pixels, whatever the distance
  vec3 q=P-vec3(${FLAME.map((v) => v.toFixed(2)).join()}); float lone=smoothstep(13.,9.,length(q.xy))*step(-20.,q.z); // the lone rock is seen from close by: its grain runs down the ribs
  if(m==0||m==6||m==2){ vec3 e=P/G*vec3(1.,1.,mix(1.,.30,lone*step(abs(normalize(N).z),.75))); float g=v3(e)*.62+v3(e*2.1+7.)*.38; c*=mix(1.,g<.38?.80:g>.64?1.14:1.,1.-.40*lone); if(m==0){ float s=v3(vec3(P.xy*.05,P.z*.55)+v3(P*.12)); c*=s<.36?.84:1.; } } else if(m==1){ float g=v3(P/G*.7); c*=g<.36?.90:1.; }
  // where the lantern waits the rock is worn to the same brown earth that the fire's own ground has: the one goes over into the other
  c*=mix(vec3(1.),vec3(.90,.84,.70),smoothstep(-3.4,-1.2,q.z)*smoothstep(7.,3.2,length(q.xy))*step(float(m),2.5));
  o0=vec4(c,K.a); o1=vec4(normalize(N)*.5+.5,A); }`;
/* ---------------------------------------------------------------- 3 */
const LAMPV = `${HEAD}
layout(location=0) in vec4 l; layout(location=1) in vec4 k; flat out vec4 L; flat out vec4 K; flat out vec2 C; flat out float S; // l: place, strength. k: reach in metres, colour 0 1 2, glow in pixels, share of glow
void main(){ vec3 v=seen(l.xyz); L=l; K=k; vec4 q=clip(v); C=px(v); float r=max(k.x*uCam.x/max(1.,v.z),k.z*4.)+2.; S=r; vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; gl_Position=l.w<=0.||v.z<.5?vec4(2.,2.,2.,1.):vec4(q.xy/q.w+e*r/uRes*2.,0.,1.); }`;
const LAMPF = `${HEAD}
uniform sampler2D tN,tD; flat in vec4 L; flat in vec4 K; flat in vec2 C; flat in float S; out vec4 o;
void main(){ vec2 g=vec2(gl_FragCoord.x-.5,uRes.y-.5-gl_FragCoord.y); ivec2 t=ivec2(gl_FragCoord.xy); float z=texelFetch(tD,t,0).r, k=0.; vec4 n=texelFetch(tN,t,0);
  if(z<1.){ vec3 P=spot(g,far_(z)), v=L.xyz-P; float r=length(v); if(r<K.x) k=(max(0.,dot(normalize(n.xyz*2.-1.),v)/max(.01,r))*.80+.20)*3.2/(1.+r*r/(K.x*K.x*.045))*smoothstep(K.x,K.x*.45,r)*(.4+.6*n.a); }
  float d=length(g-C)/K.z, h=.26/(1.+d*d*1.1)*smoothstep(4.,1.,d)*K.w; k*=L.w*.25; o=vec4(K.y<.5?k:0.,K.y>.5&&K.y<1.5?k:0.,K.y>1.5?k:0.,h*L.w); }`;
/* ---------------------------------------------------------------- 4 */
/* the sea of cloud is one surface: round heads on round heads on round heads. It is baked once into a tile (height, slope, depth of the folds) that repeats after 340 metres */
const TILE = 340, SEAF = `#version 300 es
precision highp float; uniform vec2 uRes; out vec4 o;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float heads(vec2 u,float n,float s){ u*=n; vec2 c=floor(u); float m=0.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 q=c+vec2(i,j), k=mod(q,n)+s; vec2 e=u-q-vec2(h1(k),h1(k+7.7)); float r=.62+.55*h1(k+3.1), h=.55+.45*h1(k+5.3); m=max(m,h*sqrt(max(0.,1.-dot(e,e)/(r*r)))); } return m; }
float sea(vec2 u){ float a=heads(u,9.,1.); vec2 w=u+.006*vec2(sin(u.y*44.),cos(u.x*50.)); return a*.56+heads(w,22.,40.)*.29+heads(w,49.,90.)*.15; }
void main(){ vec2 u=gl_FragCoord.xy/uRes; float e=1./340., h=sea(u), x=sea(u+vec2(e,0.))-h, y=sea(u+vec2(0.,e))-h; float f=heads(u,22.,40.)*.62+heads(u,49.,90.)*.38; o=vec4(h,clamp(x*4.+.5,0.,1.),clamp(y*4.+.5,0.,1.),f); }`;
const CLOUDF = `${HEAD}
uniform sampler2D tW,tD; layout(location=0) out vec4 o0; const float TOP=6.5, LOWEST=-10.;
float swell(vec2 p){ return vn(p*.0135+vec2(4.,9.))*.72+vn(p*.031)*.28; }
float high(vec2 p,out vec4 q,float s){ q=texture(tW,(p+vec2(uCam.w*.035,uCam.w*.006))/${TILE}.); return q.r*11.5-10.5+s*8.; }
void main(){ vec2 g=vec2(gl_FragCoord.x-.5,uRes.y-.5-gl_FragCoord.y); vec3 r=ray(g); if(r.z>-.012) discard; float a=max(3.,(TOP-uEye.z)/r.z), b=(LOWEST-uEye.z)/r.z; if(b<=a||far_(texelFetch(tD,ivec2(gl_FragCoord.xy),0).r)+.5<a) discard; /* the land is in front of all cloud here */ b=min(b,a+260.); vec4 q; float t=a, st=(b-a)/18., s0=0.; bool hit=false;
  for(int i=0;i<19;i++){ vec3 P=uEye+r*t; s0=swell(P.xy); if(P.z<high(P.xy,q,s0)){ hit=true; break; } t+=st; } if(!hit) discard;
  float lo=t-st, hi=t; for(int i=0;i<5;i++){ float m=(lo+hi)*.5; vec3 P=uEye+r*m; if(P.z<high(P.xy,q,swell(P.xy))) hi=m; else lo=m; } t=hi; vec3 P=uEye+r*t; float h=high(P.xy,q,swell(P.xy));
  vec3 n=normalize(vec3(-(q.g-.5)*.25*11.5*${(TILE / 340).toFixed(2)},-(q.b-.5)*.25*11.5,.62)); o0=vec4(n*.5+.5,clamp(q.a*.75+.25*clamp((h+6.)/11.,0.,1.),0.,1.)); gl_FragDepth=((FAR+NEAR)/(FAR-NEAR)-2.*FAR*NEAR/((FAR-NEAR)*t))*.5+.5; }`;
/* ---------------------------------------------------------------- 5 */
const v3s = (c: readonly number[]) => `vec3(${c.map((v) => v.toFixed(4)).join()})`;
const LASTF = `${HEAD}
uniform sampler2D tA,tN,tD,tL,tC,tE,tS,tM; uniform mat3 uSun; uniform vec3 uHour[15]; uniform vec2 uNight; uniform vec3 uKey,uMoon,uCres; uniform float uEast; uniform vec4 uAir; uniform vec4 uKeep[8]; out vec4 frag;
#define UP uHour[3]
#define LOW uHour[4]
#define KEY uHour[5]
#define AIR uHour[6]
const vec3 EAST=vec3(.86,.28,.42);
float D_(ivec2 t){ return far_(texelFetch(tD,clamp(t,ivec2(0),ivec2(uRes)-1),0).r); }
vec3 N_(ivec2 t){ return texelFetch(tN,clamp(t,ivec2(0),ivec2(uRes)-1),0).xyz*2.-1.; }
vec3 heaven(vec3 r,vec2 g,float d){ float u=r.z/length(r); float t=steps(clamp(u*1.55,0.,1.),20.,d,.5); vec3 c=mix(uHour[0],uHour[1],smoothstep(0.,.42,t)); c=mix(c,uHour[2],smoothstep(.34,1.,t));
  vec3 q=normalize(r); float m=dot(q,uMoon); if(uMoon.z>0.){ float a=acos(clamp(m,-1.,1.)); float h=steps(clamp(.60/(1.+pow(max(0.,a-.0125)/.022,2.)),0.,1.),10.,d,.8); c+=vec3(.10,.17,.34)*h; }
  return c; }
void main(){
  vec2 g=vec2(gl_FragCoord.x-.5,uRes.y-.5-gl_FragCoord.y); ivec2 t=ivec2(gl_FragCoord.xy); float calm=1.; for(int i=0;i<8;i++){ vec4 b=uKeep[i]; if(b.z<=b.x) continue; vec2 e=max(max(b.xy-g,g-b.zw),0.); calm*=1.-exp(-dot(e,e)/1500.)*.999*uAir.w; } float d=bay(g), z=texelFetch(tD,t,0).r, D=far_(z); vec3 r=ray(g), col; bool land=z<1.; int m=-1; vec4 lamp=texelFetch(tL,t,0); float warm=lamp.r*4.;
  if(land){
    vec4 A=texelFetch(tA,t,0), B=texelFetch(tN,t,0); m=int(A.a*255.+.5); vec3 N=normalize(B.xyz*2.-1.), P=spot(g,D), alb=pow(A.rgb,vec3(2.2)); float ao=B.a*B.a;
    // ink: a dark line where something stands in front, a light one on the edge of a facet that faces up
    float k=1.; float gap=max(.9,.010*D); for(int i=0;i<4;i++){ ivec2 e=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1); if(D-D_(t+e)>gap) k=.42; }
    if(k==1.&&m!=5){ vec3 n=N_(t+ivec2(0,1)); if(dot(n,N)<.90&&N.z>n.z+.06&&abs(D_(t+ivec2(0,1))-D)<gap) k=1.28; }
    alb*=k;
    vec3 q=uSun*(P+N*.55); ivec2 s=ivec2((q.xy/200.*.5+.5)*float(textureSize(tS,0).x)); float lit=step(q.z/320.*.5+.5-.0022,texelFetch(tS,s,0).r); float key=steps(max(0.,dot(N,uKey))*lit,5.,d,.25);
    vec3 li=mix(LOW,UP,steps(N.z*.5+.5,6.,d,.3))*(.25+ao*1.25)+KEY*key*(m==1?2.5:1.75); li+=uEast*steps(max(0.,dot(N,EAST)),5.,d,.3)*vec3(.62,.20,.30)*(.3+.7*ao)*(m==1?1.5:1.);
    float gem=steps(min(lamp.g*4.,1.6),6.,d,.5), gb=steps(min(lamp.b*4.,1.6),6.,d,.5); li+=gem*vec3(.42,.16,1.05)+gb*vec3(.10,.42,1.05);
    float w=steps(min(warm,2.5),6.,d,.42); li+=w*mix(${v3s(AMBER.edge)},${v3s(AMBER.core)},smoothstep(0.,1.25,w));
    col=alb*li; if(m==3||m==4) col+=alb*.42;
    if(m==5&&uMirror<.5){ // the lake: the world upside down, broken a little by the wind
      float T=uCam.w; vec2 w2=P.xy; float a=vn(vec2(w2.x*.55+T*.05,w2.y*2.1-T*.07))-.5, b=vn(vec2(w2.x*.22-T*.03,w2.y*.9+T*.04))-.5; ivec2 o=ivec2(floor(vec2(a*1.5*uAir.z,b*1.4*uAir.z)+.5)); vec3 mir=pow(texelFetch(tM,clamp(t+o,ivec2(0),ivec2(uRes)-1),0).rgb,vec3(2.2));
      // every lamp on the shore draws a long broken bar down the water
      vec3 bar=vec3(0.); for(int i=1;i<9;i++){ vec3 q=pow(texelFetch(tM,clamp(t+ivec2(int(a*2.4),i),ivec2(0),ivec2(uRes)-1),0).rgb,vec3(2.2)); q*=step(.42,q.r)*step(q.b*1.3,q.r); bar=max(bar,q*(1.-float(i)*.10)); } mir+=bar*vec3(1.,.62,.25)*.9*step(.46,vn(vec2(w2.x*.5+T*.03,w2.y*2.6-T*.09)));
      float e=length((w2-vec2(${LAND.lake.x.toFixed(2)},${LAND.lake.y.toFixed(2)}))/vec2(${LAND.lake.rx.toFixed(2)},${LAND.lake.ry.toFixed(2)})); col=mir*vec3(.70,.82,1.02)+uHour[1]*.10; col+=uHour[13]*.20*step(.82,vn(vec2(w2.x*.9-T*.06,w2.y*3.6))); col=mix(col,uHour[13]*.8,step(1.-.10*step(.35,vn(w2*.8)),e)*.6)+w*vec3(.30,.13,.04);
      // the crescent lies on the water, whole, and a few broken strokes of its light below it
      vec2 c=g-uCres.xy; float R=uCres.z, row=c.y; if(R>1.){ c.x+=floor(vn(vec2(row*1.7,T*.10))*2.99-1.)*step(R*.55,row); bool in_=length(c)<R+.25&&length(c-vec2(R*.46,-R*.34))>R*.86; if(in_) col=vec3(.84,.92,1.06); else col+=vec3(.07,.12,.24)*steps(clamp(1.15-length(c)/(R*2.6),0.,1.),5.,d,.8);
        if(row>R+1.&&row<R*3.6&&mod(row,2.)<1.&&abs(c.x+floor(3.*vn(vec2(row*.9,T*.07)))-1.)<(R*.75)*(1.-(row-R)/(R*3.))) col=mix(col,vec3(.52,.66,.95),.7); } }
    // low ground sinks into the mist, far ground into the air
    float mist=smoothstep(4.6,-2.2,P.z+2.6*(vn(P.xy*.13+uCam.w*.004)-.5)); if(uMirror<.5) col=mix(col,mix(uHour[11],uHour[12],.35)*.9,steps(mist,6.,d,.8));
    float air=1.-exp(-max(0.,D-uAir.x)/uAir.y); col=mix(col,AIR*.80,steps(air,9.,d,.8));
  } else if(r.z<-.004&&uMirror<.5){ // far down: the floor of the sea of cloud
    float tt=(-3.5-uEye.z)/r.z; vec2 P=(uEye+r*tt).xy; float n=vn(P*.020+3.)*.6+vn(P*.055+uCam.w*.0006)*.4; col=mix(uHour[12],mix(uHour[11],uHour[14],.35),steps(smoothstep(.30,.85,n),4.,d,.6)); D=tt; col=mix(col*.62,mix(AIR,uHour[0],.22)*vec3(.80,.84,.95),steps(1.-exp(-max(0.,D-uAir.x*1.12)/(uAir.y*1.1)),12.,d,.8));
  } else { col=heaven(r,g,d); D=1e4; if(uMirror<.5||true){ vec2 c=floor(vec2(atan(r.x,r.y),r.z/length(r))*vec2(520.,560.)); float s=h1(c+.5); if(s>.9975) col+=uNight.x*2.2*vec3(.62,.74,1.)*(.25+.75*h1(c+9.)); } }
  if(uMirror<.5){ // clouds: balls with their own light, soft where they touch the land
    float cz=texelFetch(tE,t,0).r; if(cz<1.){ float C=far_(cz); vec4 q=texelFetch(tC,t,0); vec3 N=normalize(q.xyz*2.-1.); float deep=smoothstep(uAir.x*.75,uAir.x*1.7,C); vec3 lo=mix(uHour[12]*vec3(.55,.55,.80),uHour[11]*vec3(.62,.66,.80),deep), hi=mix(uHour[14],uHour[13],.30+.35*deep)*vec3(.74,.78,.92); float k=clamp(dot(N,uKey)*1.05-.12,0.,1.)*(.30+.70*smoothstep(.12,.62,q.a))+.10*smoothstep(.5,.9,q.a); k=mix(.24,k,.30+.70*calm);
      vec3 c=mix(lo*.82,hi,steps(k,5.,d,.42)); c+=uEast*steps(clamp(dot(N,EAST)*1.35-.30,0.,1.)*(.35+.65*smoothstep(.15,.7,q.a)),5.,d,.42)*vec3(.40,.105,.17)*(.15+.85*calm)*(.45+.75*g.x/uRes.x); c+=steps(min(warm*.55,1.),5.,d,.5)*vec3(.55,.20,.07); c=mix(c,mix(AIR,uHour[0],.22)*vec3(.80,.84,.95),steps(1.-exp(-max(0.,C-uAir.x*1.12)/(uAir.y*1.1)),10.,d,.8)); float over=smoothstep(-.5,6.,D-C); if(D>C-.5){ col=mix(col,c,steps(clamp(over,0.,1.),5.,d,.9)); if(over>.5) D=C; } } }
  // light hangs in the air round every lamp
  float hz=steps(min(1.,lamp.a),24.,d,.8); col+=hz*vec3(1.,.36,.08);
  // it is calm behind the words
  if(uMirror<.5){ col*=mix(vec3(.36,.39,.56),vec3(1.),steps(calm,14.,d,.9));
  }
  col=max(vec3(0.),mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.16));
  col=col/(1.+max(vec3(0.),col-.75)*.55); frag=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
}`;
/* the lamps themselves: a small cross of light, one pixel at a time */
const STARV = `${HEAD}
uniform sampler2D tD,tE; uniform vec4 uKeep[8]; layout(location=0) in vec4 l; layout(location=1) in vec4 k; flat out float W; flat out vec2 C; flat out float Z;
void main(){ vec3 v=seen(l.xyz); vec2 a=floor(px(v)); C=a; W=l.w; Z=k.z; ivec2 t=clamp(ivec2(int(a.x),int(uRes.y)-1-int(a.y)),ivec2(0),ivec2(uRes)-1); float D=v.z, s=far_(texelFetch(tD,t,0).r), c=far_(texelFetch(tE,t,0).r); bool off=l.w<=.02||k.y>.5||k.w<=0.||D<6.||s<D-max(1.4,D*.006)||c<D-3.||a.x<0.||a.y<0.||a.x>=uRes.x||a.y>=uRes.y;
  for(int i=0;i<8;i++){ vec4 b=uKeep[i]; if(b.z>b.x&&a.x>b.x-3.&&a.x<b.z+3.&&a.y>b.y-3.&&a.y<b.w+3.) off=true; }
  gl_PointSize=9.; gl_Position=off?vec4(2.,2.,2.,1.):vec4((a.x+.5)/uRes.x*2.-1.,1.-(a.y+.5)/uRes.y*2.,0.,1.); }`;
const STARF = `${HEAD}
flat in float W; flat in vec2 C; flat in float Z; out vec4 o;
void main(){ vec2 g=vec2(gl_FragCoord.x-.5,uRes.y-.5-gl_FragCoord.y)-C; float a=abs(g.x)+abs(g.y), m=max(abs(g.x),abs(g.y)); bool big=Z>9.; vec3 c;
  if(a<.5) c=W>.42?vec3(1.,.97,.86):vec3(1.,.80,.46); else if(a<1.5&&W>.42) c=W>.8?vec3(1.,.86,.52):vec3(.98,.66,.28); else if(big&&m<1.5) c=vec3(1.,.78,.36); else if(big&&(g.x==0.||g.y==0.)&&a<3.5) c=vec3(1.,.72,.30); else discard; o=vec4(c,1.); }`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Set_ = { land: WebGLFramebuffer; lamp: WebGLFramebuffer; A: WebGLTexture; N: WebGLTexture; D: WebGLTexture; L: WebGLTexture };
export type View = { eye: V3; right: V3; up: V3; fwd: V3; focal: number; col: number; row: number; dist: number; /** so many rows from above are hidden by the next place */ hid?: number };
export type Scene = { view: View; moved: boolean; tick: number; hour: Hour; lamps: Float32Array; lampCount: number; /** 0 to 1: the first light in the east */ dawn: number; keep: Float32Array; /** 0 to 1: how quiet it already is behind the words */ calm: number; moon: V3; /** how far the one beside the light has gone */ him: V3 };
/** where the light of the blue hour comes from: from the left, from behind, high */
export const KEY: V3 = (() => { const v: V3 = [-.60, .10, .66], l = Math.hypot(...v); return v.map((q) => q / l) as V3; })();
const SUN = 2048, clampR = (r: number) => Math.min(6, Math.max(2.5, Math.round(r * 2) / 2));

const SPARK: Take[] = [[4, "float", "", true], [4, "float", "", true]];
/** the programs of the valley, and how each one is used */
const PROGRAMS: Record<"sun" | "land" | "lamp" | "sea" | "cloud" | "last" | "star", Part> = {
  sun: { v: SUNV, f: SUNF, takes: [[3, "float"]], into: { colour: [], depth: true } }, land: { v: LANDV, f: LANDF, takes: [[3, "float"], [4, "int8", "part"], [4, "byte", "part"]], into: { colour: ["RGBA8", "RGBA8"], depth: true } }, lamp: { v: LAMPV, f: LAMPF, takes: SPARK, into: { colour: ["RGBA8"] }, shape: "TRIANGLE_STRIP", add: true },
  sea: { v: FULLV_, f: SEAF, into: { colour: ["RGBA8"] } }, cloud: { v: FULLV_, f: CLOUDF, into: { colour: ["RGBA8"], depth: true } }, last: { v: FULLV_, f: LASTF }, star: { v: STARV, f: STARF, takes: SPARK, shape: "POINTS" },
};
export const parts = Object.values(PROGRAMS);

export class Painter {
  private pr!: Record<keyof typeof PROGRAMS, Prog>; private real!: Set_; private mirror!: Set_; private cloud!: { f: WebGLFramebuffer; C: WebGLTexture; E: WebGLTexture }; private pool!: { f: WebGLFramebuffer; M: WebGLTexture }; private S!: WebGLTexture; private W!: WebGLTexture; private all: WebGLTexture[] = []; private fbs: WebGLFramebuffer[] = [];
  private vLand!: WebGLVertexArrayObject; private vLamp!: WebGLVertexArrayObject; private bLamp!: WebGLBuffer; private empty!: WebGLVertexArrayObject; private count = 0; private him = 0; private w = 0; private h = 0; private sun: Float32Array;
  constructor(private gl: WebGL2RenderingContext) { const k = KEY, x = [k[1], -k[0], 0], l = Math.hypot(x[0], x[1]), a = x.map((v) => v / l), b = [k[1] * a[2] - k[2] * a[1], k[2] * a[0] - k[0] * a[2], k[0] * a[1] - k[1] * a[0]]; this.sun = new Float32Array([a[0], b[0], -k[0], a[1], b[1], -k[1], a[2], b[2], -k[2]]); }
  /** translates the shaders beside the page. Returns true when they are ready */
  compile() {
    const gl = this.gl, side = gl.getExtension("KHR_parallel_shader_compile"), make = (v: string, f: string) => { const p = gl.createProgram()!, s = ([[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const).map(([t, x]) => { const s = gl.createShader(t)!; gl.shaderSource(s, x); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p); return { p, s }; };
    const list = Object.fromEntries(Object.entries(PROGRAMS).map(([n, { v, f }]) => [n, make(v, f)]));
    return { done: () => gl.isContextLost() || !side || Object.values(list).every((q) => gl.getProgramParameter(q.p, side.COMPLETION_STATUS_KHR)), take: () => { this.pr = Object.fromEntries(Object.entries(list).map(([n, { p, s }]) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${n}: ${s.map((q) => gl.getShaderInfoLog(q)).join(" ")} ${gl.getProgramInfoLog(p)}`); const u: Prog["u"] = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i)!; u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name); } return [n, { p, u }]; })) as typeof this.pr; } };
  }
  private tex(w: number, h: number, depth: boolean, keep = true) { const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); if (depth) gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); else gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (keep) this.all.push(t); return t; }
  private fbo(colour: WebGLTexture[], depth?: WebGLTexture, keep = true) { const gl = this.gl, f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); colour.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(colour.length ? colour.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); if (keep) this.fbs.push(f); return f; }
  upload(m: Mesh) {
    const gl = this.gl; this.count = m.count; this.him = m.him; const vao = () => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); return v; }, put = (d: ArrayBufferView | number, use: number) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); if (typeof d === "number") gl.bufferData(gl.ARRAY_BUFFER, d, use); else gl.bufferData(gl.ARRAY_BUFFER, d, use); return b; }, attr = (i: number, n: number, t: number, norm: boolean, stride = 0, off = 0, each = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, stride, off); gl.vertexAttribDivisor(i, each); };
    this.vLand = vao(); put(m.pos, gl.STATIC_DRAW); attr(0, 3, gl.FLOAT, false); put(m.nrm, gl.STATIC_DRAW); attr(1, 4, gl.BYTE, true); put(m.col, gl.STATIC_DRAW); attr(2, 4, gl.UNSIGNED_BYTE, true);
    this.vLamp = vao(); this.bLamp = put(400 * 32, gl.DYNAMIC_DRAW); attr(0, 4, gl.FLOAT, false, 32, 0, 1); attr(1, 4, gl.FLOAT, false, 32, 16, 1);
    this.empty = vao();
    /* the shadows of the moon, once */
    this.S = this.tex(SUN, SUN, true, false); const f = this.fbo([], this.S, false); gl.viewport(0, 0, SUN, SUN); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.pr.sun.p); gl.uniformMatrix3fv(this.pr.sun.u.uSun, false, this.sun); gl.bindVertexArray(this.vLand); gl.drawArrays(gl.TRIANGLES, 0, this.him); gl.deleteFramebuffer(f);
    /* the sea of cloud, once */
    const n = 512, W = (this.W = this.tex(n, n, false, false)), k = this.fbo([W], undefined, false); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, n, n); gl.useProgram(this.pr.sea.p); gl.uniform2f(this.pr.sea.u.uRes, n, n); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.deleteFramebuffer(k); gl.bindTexture(gl.TEXTURE_2D, W); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  }
  private size(w: number, h: number) {
    if (w === this.w && h === this.h) return false; const gl = this.gl; this.all.forEach((t) => gl.deleteTexture(t)); this.fbs.forEach((f) => gl.deleteFramebuffer(f)); this.all = []; this.fbs = []; this.w = w; this.h = h; const t = (d = false) => this.tex(w, h, d);
    const set = (): Set_ => { const A = t(), N = t(), D = t(true), L = t(); return { A, N, D, L, land: this.fbo([A, N], D), lamp: this.fbo([L]) }; }; this.real = set(); this.mirror = set(); const C = t(), E = t(true), M = t(); this.cloud = { C, E, f: this.fbo([C], E) }; this.pool = { M, f: this.fbo([M]) }; return true;
  }
  private use(n: keyof typeof this.pr, s: Scene, mirror: boolean) { const gl = this.gl, { p, u } = this.pr[n], v = s.view; gl.useProgram(p); gl.uniform3fv(u.uEye ?? null, v.eye); gl.uniform3fv(u.uRight ?? null, v.right); gl.uniform3fv(u.uUp ?? null, v.up); gl.uniform3fv(u.uFwd ?? null, v.fwd); gl.uniform4f(u.uCam ?? null, v.focal, v.col, v.row, s.tick); gl.uniform2f(u.uRes ?? null, this.w, this.h); gl.uniform1f(u.uMirror ?? null, mirror ? 1 : 0); return u; }
  private bind(u: Prog["u"], t: Record<string, WebGLTexture>) { const gl = this.gl; Object.entries(t).forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n] ?? null, i); }); }
  draw(w: number, h: number, s: Scene) {
    const gl = this.gl, fresh = this.size(w, h) || s.moved, clear = gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT; gl.viewport(0, 0, w, h); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bLamp); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.lamps, 0, s.lampCount * 8);
    /* the lake lies in a small part of the window: only there the world is drawn twice */
    const pool = this.lake(s.view), sets: [Set_, boolean][] = pool ? [[this.mirror, true], [this.real, false]] : [[this.real, false]];
    for (const [q, mirror] of sets) {
      const hid = Math.min(h, s.view.hid ?? 0); if (mirror) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...pool!); } else if (hid) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h - hid); }
      if (fresh) { gl.bindFramebuffer(gl.FRAMEBUFFER, q.land); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(clear); gl.uniform4f(this.use("land", s, mirror).uHim ?? null, ...s.him, this.him); gl.bindVertexArray(this.vLand); gl.drawArrays(gl.TRIANGLES, 0, this.count); }
      gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, q.lamp); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.bind(this.use("lamp", s, mirror), { tN: q.N, tD: q.D }); gl.bindVertexArray(this.vLamp); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.lampCount); gl.disable(gl.BLEND);
      if (!mirror) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.cloud.f); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.clear(clear); this.bind(this.use("cloud", s, false), { tW: this.W, tD: q.D }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LEQUAL); gl.disable(gl.DEPTH_TEST); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirror ? this.pool.f : null); const u = this.use("last", s, mirror), o = s.hour;
      this.bind(u, { tA: q.A, tN: q.N, tD: q.D, tL: q.L, tC: this.cloud.C, tE: mirror ? q.D : this.cloud.E, tS: this.S, tM: mirror ? this.cloud.C : this.pool.M });
      gl.uniformMatrix3fv(u.uSun, false, this.sun); gl.uniform3fv(u.uHour, [...o.sky, o.up, o.low, o.key, o.air, o.halo, o.snow, o.deep, o.far, ...o.cloud].flat()); gl.uniform2f(u.uNight, o.stars, o.river); gl.uniform3fv(u.uKey, KEY); gl.uniform3fv(u.uMoon, s.moon); { const l = LAND.lake, q = project(s.view, [l.x + 2, l.y + 2.5, l.z]); gl.uniform3f(u.uCres ?? null, Math.round(q.x), Math.round(q.y), clampR((s.view.focal / q.D) * 2.35)); } gl.uniform1f(u.uEast, s.dawn); gl.uniform4f(u.uAir, s.view.dist * 1.02, s.view.dist * 1.15, Math.min(1.6, s.view.focal / s.view.dist / 1.4), s.calm); gl.uniform4fv(u.uKeep, s.keep);
      gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); this.bind(this.use("star", s, mirror), { tD: q.D, tE: mirror ? q.D : this.cloud.E }); gl.uniform4fv(this.pr.star.u.uKeep, s.keep); gl.bindVertexArray(this.vLamp); gl.drawArraysInstanced(gl.POINTS, 0, 1, s.lampCount);
      gl.disable(gl.SCISSOR_TEST);
    }
  }
  /** the box of the lake in the window, as gl.scissor wants it */
  private lake(v: View): [number, number, number, number] | null { const l = LAND.lake; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < 16; i++) { const t = (i / 16) * 6.2832, q = project(v, [l.x + Math.cos(t) * l.rx * 1.15, l.y + Math.sin(t) * l.ry * 1.15, l.z]); if (q.D < 4) return [0, 0, this.w, this.h]; a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.y); d = Math.max(d, q.y); } const x = Math.max(0, Math.floor(a) - 6), X = Math.min(this.w, Math.ceil(b) + 6), y = Math.max(0, Math.floor(c) - 6), Y = Math.min(this.h, Math.ceil(d) + 6); return X <= x || Y <= y ? null : [x, this.h - Y, X - x, Y - y]; }
}
/** metres to pixels of the grid */
export function project(v: View, p: V3) { const q = [p[0] - v.eye[0], p[1] - v.eye[1], p[2] - v.eye[2]], k = (a: V3) => q[0] * a[0] + q[1] * a[1] + q[2] * a[2], D = k(v.fwd); return { x: v.col + (k(v.right) / D) * v.focal, y: v.row - (k(v.up) / D) * v.focal, D }; }
