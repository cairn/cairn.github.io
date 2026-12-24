/* The words of the graphics chip. First the stones are drawn as colour, facing and kind for every pixel of the picture (one sample each, nothing smoothed); then every pixel is lit, in the same flat steps with dithered seams as on the other places of the page. */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
`;
const DITHER = `const float B4[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bay(vec2 a){ ivec2 i=ivec2(mod(a,4.)); return (B4[i.y*4+i.x]+.5)/16.; }
float steps(float v,float n,float d,float w){ v*=n; float f=fract(v); return (floor(v)+step(.5+(d-.5)*w,f))/n; }
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
`;
/* eye: column and row the eye looks at, focal length; the picture's size. The eye always looks straight ahead, so a wall that stands upright stays upright */
const EYE = `uniform vec3 uCam; uniform vec3 uEye; uniform vec2 uRes;
const float NEAR=.25, FAR=170.;
vec4 project(vec3 p){ vec3 q=p-uCam; float D=q.y; return vec4(((q.x*uEye.z+uEye.x*D)/uRes.x*2.-D),(D-(uEye.y*D-q.z*uEye.z)/uRes.y*2.),(D*(FAR+NEAR)-2.*FAR*NEAR)/(FAR-NEAR),D); }
float away(float z){ return 2.*FAR*NEAR/((FAR+NEAR)-(z*2.-1.)*(FAR-NEAR)); }
`;
const TONE = `vec3 tone(vec3 c){ c=c/(1.+max(vec3(0.),c-.75)*.55); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
`;
export const FULL = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

/* where a corner of a stone or of a net is. uTurn rolls the great stone: middle, and sine and cosine of its turn */
const PLACE = (stone: boolean) => stone ? `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec4 iQ; layout(location=5) in vec4 iC; layout(location=6) in vec4 iK; layout(location=7) in vec4 iA; layout(location=8) in vec4 iB;
uniform vec3 uAt; uniform vec2 uTurn;
vec3 spin(vec3 v){ vec3 u=iQ.yzw; return v+2.*cross(u,cross(u,v)+iQ.x*v); }
vec3 roll(vec3 v){ return vec3(v.x*uTurn.y+v.z*uTurn.x,v.y,v.z*uTurn.y-v.x*uTurn.x); }
vec3 where(){ return roll(spin(aP*iS)+iP)+uAt; }` : `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aK;
uniform vec3 uAt; uniform vec2 uTurn;
vec3 roll(vec3 v){ return vec3(v.x*uTurn.y+v.z*uTurn.x,v.y,v.z*uTurn.y-v.x*uTurn.x); }
vec3 where(){ return roll(aP)+uAt; }`;

export const mapsV = (stone: boolean) => `${HEAD}${EYE}${PLACE(stone)}
float hh(float n){ return fract(sin(n*12.9898)*43758.5453); }
out vec3 vP; out vec3 vQ; flat out vec3 vN; flat out vec3 vC; flat out vec4 vK; out float vA;
void main(){
  vP=where(); gl_Position=project(vP);
  ${stone ? `vec3 n=spin(normalize(aN.xyz/iS)); vN=roll(n); float seed=iC.a*255.+iK.a*7., f=hh(aN.w*3.17+seed);
  vC=pow(iC.rgb,vec3(2.2))*(.86+.28*hh(aN.w*7.7+seed*1.3)); float m=floor(iK.r*255.+.5); vQ=aP*iS+vec3(seed*1.7,seed*.9,seed*2.3);
  if(m==3.) vC*=.80+.42*step(.5,fract(aN.w*.5))+.12*step(5.5,aN.w);
  if(iK.g>0.&&vN.z>.68&&f<iK.g){ m=1.; vC=vec3(.594,.675,.855)*(.90+.16*f); }
  vec3 w=n*n; vA=dot(w,mix(iB.xyz,iA.xyz,step(0.,n))); vK=vec4(m,floor(iK.b*255.+.5),iC.a,0.);`
  : `vN=roll(aN.xyz); vC=pow(aC.rgb,vec3(2.2)); vQ=aP; vA=aK.g; vK=vec4(floor(aK.r*255.+.5),0.,(floor(aK.b*255.+.5)+243.)/255.,0.);`}
}`;
export const mapsF = `${HEAD}${DITHER}
uniform sampler3D tG; uniform vec3 uEye; uniform vec3 uCam;
in vec3 vP; in vec3 vQ; flat in vec3 vN; flat in vec3 vC; flat in vec4 vK; in float vA;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oC;
void main(){
  float D=vP.y-uCam.y, d=bay(gl_FragCoord.xy); int m=int(vK.x+.5); vec3 c=vC;
  /* the grain of the stone is as coarse as the pixels: it doubles when you come close */
  if(m<3||m==5){ float s=exp2(floor(log2(uEye.z/D)+(d-.5)*.22)); vec2 g=texture(tG,vQ*s/128.).rg; float r=m==0?1.:m==1?.35:m==5?.6:.8; c*=g.r<.33?1.-.30*r:g.r>.66?1.+.26*r:1.; if(m!=1&&g.g>.5) c*=m==0?.52:.66; }
  oA=vec4(pow(min(c,1.),vec3(1./2.2)),vK.z); oB=vec4(normalize(vN)*.5+.5,vA); oC=vec4(float(m)/15.,vK.y/255.,0.,1.);
}`;
/* the grain itself, once, into a block of 128 x 128 x 128: flat spots, and cracks between them */
export const grainF = `${HEAD}
uniform float uZ; out vec4 o;
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p,float n){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float s=0.; for(int k=0;k<8;k++){ vec3 e=vec3(k&1,(k>>1)&1,k>>2); vec3 w=mix(1.-f,f,e); s+=h3(mod(i+e,n)+.5)*w.x*w.y*w.z; } return s; }
void main(){
  vec3 p=vec3(gl_FragCoord.xy,uZ)/128.; float v=vn(p*16.,16.)*.62+vn(p*32.+3.,32.)*.38;
  vec3 q=p*4.+(vec3(vn(p*16.+5.,16.),vn(p*16.+9.,16.),vn(p*16.+2.,16.))-.5)*.34, i=floor(q); float a=9.,b=9.; for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){ vec3 e=vec3(x,y,z)+i, r=vec3(h3(mod(e,4.)+.3),h3(mod(e,4.)+7.7),h3(mod(e,4.)+3.9)); float t=length(e+.5+(r-.5)*.8-q); if(t<a){ b=a; a=t; } else if(t<b) b=t; }
  o=vec4(v<.345?0.:v>.665?1.:.5,b-a<.030?1.:0.,0.,1.);
}`;
/* the robot and his lantern: his own drawing, one pixel for one pixel, standing upright in the pass */
export const spriteV = `${HEAD}${EYE}
uniform vec4 uBox; uniform vec4 uCut; uniform float uD; uniform vec2 uSheet; out vec2 vT;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vT=uCut.xy+c*uCut.zw; vec2 p=uBox.xy+c*uBox.zw; float z=((FAR+NEAR)-2.*FAR*NEAR/uD)/(FAR-NEAR); gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,z,1.); }`;
export const spriteF = `${HEAD}
uniform sampler2D tS,tN; uniform int uWhat; in vec2 vT; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oC;
void main(){ ivec2 t=ivec2(vT); vec4 c=texelFetch(tS,t,0); if(c.a<.3) discard;
  if(uWhat==1){ oA=vec4(c.rgb,.99); oB=vec4(.5,.1,.6,1.); oC=vec4((c.a>.8?6.:7.)/15.,30./255.,0.,1.); return; }
  /* rows are counted downwards on the sheet, and so is the way he faces: up is a low green */ vec3 b=texelFetch(tN,t,0).rgb; vec2 n=b.rg*2.-1.; int m=int(b.b*255.+.5)&7; oA=vec4(c.rgb,.98); oB=vec4(vec3(n.x,-sqrt(max(0.,1.-dot(n,n))),-n.y)*.5+.5,.9); oC=vec4(float(m)/15.,31./255.,0.,1.); }`;

/* shadows: how far the light of the far cairn, and the moon, can see */
export const shadeV = (stone: boolean) => `${HEAD}${PLACE(stone)}
uniform mat4 uM; void main(){ gl_Position=uM*vec4(where(),1.); }`;
export const shadeF = `#version 300 es
precision mediump float; void main(){}`;
export const manV = `${HEAD}uniform mat4 uM; uniform vec3 uFeet; uniform vec2 uSize; uniform vec4 uCut; out vec2 vT;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vT=uCut.xy+vec2(c.x,1.-c.y)*uCut.zw; gl_Position=uM*vec4(uFeet+vec3((c.x-.5)*uSize.x,0.,c.y*uSize.y),1.); }`;
export const manF = `#version 300 es
precision highp float; uniform sampler2D tS; in vec2 vT; void main(){ if(texelFetch(tS,ivec2(vT),0).a<.3) discard; }`;

const f = (n: number) => { const s = String(+n.toFixed(5)); return /[.e]/.test(s) ? s : `${s}.`; };
export const LIGHTS = 3, HALOS = 8;
/* what lights a snowflake as well as a stone */
const NIGHT = `uniform vec3 uHour[30]; uniform vec2 uStars[2]; uniform vec3 uFire[3]; uniform float uTick;
uniform vec4 uLight[${LIGHTS}]; uniform vec4 uLightC[${LIGHTS}];   // the robot's lantern and the two lamps: place, strength; colour, reach
uniform vec4 uSpark; uniform vec3 uSparkC; uniform vec4 uBeam; uniform vec3 uBeamC; uniform mat4 uBeamM; uniform highp sampler2D tBeam,tMoon; uniform mat4 uMoonM; uniform vec4 uQuiet[8]; uniform float uHush[8]; uniform float uCalm[8];
#define HR(i) mix(uHour[i],uHour[i+15],far)
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float lit(vec3 P,vec2 j){ vec4 q=uBeamM*vec4(P,1.); if(q.w<.1) return 0.; vec3 s=q.xyz/q.w*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return 0.; return step(s.z-.0004,textureLod(tBeam,s.xy+j,0.).r); }
`;
export const lightF = (gems: number, cairns: number, farSize: number[], rise: number, base: number) => `${HEAD}${DITHER}${EYE}${TONE}${NIGHT}
uniform sampler2D tA,tB,tC,tF; uniform highp sampler2D tD;
uniform vec4 uGem[${gems}]; uniform vec4 uStone[${cairns}]; uniform vec4 uHalo[${HALOS}]; uniform vec4 uHaloC[${HALOS}]; uniform vec4 uMark; uniform vec3 uMarkC; uniform float uCome,uHole; uniform vec2 uBeyond; uniform float uLampOn; uniform vec4 uLantern; uniform float uDust,uHim;
out vec4 frag;
float deep(vec2 a){ return away(texelFetch(tD,ivec2(a.x,uRes.y-1.-a.y),0).r); }
ivec2 T(vec2 a){ return ivec2(a.x,uRes.y-1.-a.y); }
bool drawn(vec2 s){ int g=int(texelFetch(tC,T(s),0).g*255.+.5); return g==30||g==31; }
/* what stands between a stone and a light. The stones are felt for step by step, as thick as they look. He and his lantern are drawings without any thickness: the lantern hides nothing of its own light, and he hides only what lies behind his outline, seen from the light */
float shade(vec3 P,vec3 L,float own,float d){
  vec3 a=P-uCam,b=L-uCam; { float t=(uHim-a.y)/(b.y-a.y); if(t>0.&&t<1.){ vec3 q=mix(a,b,t); vec2 s=floor(vec2(q.x/q.y*uEye.z+uEye.x,uEye.y-q.z/q.y*uEye.z)); if(s.x>=0.&&s.y>=0.&&s.x<uRes.x&&s.y<uRes.y&&int(texelFetch(tC,T(s),0).g*255.+.5)==31) return 0.; } }
  float r=length(L-P); const int N=20;
  for(int i=0;i<N;i++){ float t=(float(i)+.45+d*.55)/float(N); t=(t*t*.985+.012)*max(.1,1.-own/r); vec3 q=mix(a,b,t); if(q.y<.6) continue; vec2 s=vec2(q.x/q.y*uEye.z+uEye.x,uEye.y-q.z/q.y*uEye.z); if(s.x<0.||s.y<0.||s.x>=uRes.x||s.y>=uRes.y) continue; float g=q.y-deep(floor(s)); if(g>.05+.004*q.y+.05*t&&g<1.5&&!drawn(floor(s))) return 0.; }
  return 1.;
}
void main(){
  vec2 a=vec2(gl_FragCoord.x-.5,uRes.y-.5-gl_FragCoord.y); float d=bay(a), z=texelFetch(tD,T(a),0).r, D=away(z); vec3 ray=vec3((a.x+.5-uEye.x)/uEye.z,1.,(uEye.y-a.y-.5)/uEye.z), P=uCam+ray*D, col; int m=-1, tag_=0; bool sky=z>=1., he=false;
  float hush=0., calm=0.; for(int i=0;i<8;i++){ if(uHush[i]<=0.) continue; vec2 o=max(uQuiet[i].xy-a,a-uQuiet[i].zw); if(max(o.x,o.y)<0.) hush=max(hush,uHush[i]); calm=max(calm,uCalm[i]*smoothstep(20.,-2.,length(max(o,vec2(0.))))); }
  float far; vec2 lp=uLantern.xy; float ld=length((a-lp)*vec2(1.,1.06));
  if(!sky){
    far=smoothstep(1.,4.5,P.y); vec4 A=texelFetch(tA,T(a),0),B=texelFetch(tB,T(a),0),C=texelFetch(tC,T(a),0); m=int(C.r*15.+.5); int tag=int(C.g*255.+.5); tag_=tag; he=tag==30||tag==31; vec3 alb=pow(A.rgb,vec3(2.2)), N=normalize(B.rgb*2.-1.); float ao=B.a;
    /* a dark line where one stone ends in front of another, a light one along the edges that face up */
    float line=1.; if(m!=6){ const vec2 E[4]=vec2[4](vec2(-1,0),vec2(1,0),vec2(0,1),vec2(0,-1)); for(int i=0;i<4;i++){ vec2 q=clamp(a+E[i],vec2(0.),uRes-1.); float o=texelFetch(tA,T(q),0).a, e=deep(q); if(abs(o-A.a)>.002&&e<D-.006*D-.03) line=.30; }
      if(line==1.&&m<3){ for(int i=0;i<2;i++){ vec2 q=max(a+(i==0?vec2(0,-1):vec2(-1,0)),vec2(0.)); if(abs(texelFetch(tA,T(q),0).a-A.a)<.002){ vec3 n=normalize(texelFetch(tB,T(q),0).rgb*2.-1.); if(dot(n,N)<.93&&N.z>n.z+.06) line=max(line,i==0?1.38:1.22); } } } }
    /* what stands close keeps the sky away */
    float near_=0.; for(int i=0;i<8;i++){ float k=float(i)*.785+.4, r=i%2==0?3.:6.; float e=(D-deep(clamp(a+floor(vec2(cos(k),sin(k))*r+.5),vec2(0.),uRes-1.)))*uEye.z/D; near_+=step(r*.55,e)*step(e,r*9.); } if(m!=7) ao*=1.-.62*near_/8.;
    alb*=line; ao=steps(ao,8.,d,.5);
    vec3 li=mix(HR(4),HR(3),N.z*.5+.5)*(.28+ao*.92);
    vec4 q=uMoonM*vec4(P+N*.06,1.); vec3 s=q.xyz*.5+.5; float moon=(s.x<0.||s.y<0.||s.x>1.||s.y>1.)?1.:step(s.z-.0012,textureLod(tMoon,s.xy,0.).r); if(m==7) moon=.6; moon*=steps(max(0.,dot(N,normalize(vec3(-.24,-.60,.76)))),4.,d,.3); li+=moon*HR(5)*(m==7?4.2:1.);
    for(int i=0;i<${gems};i++){ vec3 v=uGem[i].xyz-P; float r=length(v), R=abs(uGem[i].w); if(r<R*4.){ float k=steps(max(0.,dot(N,v)/r*.7+.3)*.55/(1.+r*r/(R*R*.55))*smoothstep(R*4.,R*2.,r),7.,d,.5); li+=k*(uGem[i].w>0.?vec3(.34,.13,.92):vec3(.08,.36,.95)); } }
    for(int i=0;i<${cairns};i++){ if(uStone[i].w<=0.) continue; vec3 v=uStone[i].xyz-P; float r=length(v), s=i==0?3.4:1.25; float k=max(0.,dot(N,v)/r*.8+.2)*1.5/(1.+r*r/(s*s))*smoothstep(s*6.,s*2.,r)*uStone[i].w; k=steps(k,7.,d,.4); li+=k*mix(vec3(1.,.30,.09),vec3(1.,.66,.34),min(1.,k)); }
    /* the lantern's light runs on over the ground ahead of him and fades there; on what stands upright it is gone before the gate. On him (31) it also comes back a little from the stones around, or his back would be black */
    for(int i=0;i<${LIGHTS};i++){ if(uLight[i].w<=0.) continue; vec3 v=uLight[i].xyz-P; float r=length(v), e=r/uLightC[i].w, nl=dot(N,v)/r; float k=max(0.,tag==31?nl*.62+.50:nl*.84+.16)*3.9/(1.+e*e/(i==0?5.2:4.2))*(i==0?smoothstep(mix(6.7,12.5,smoothstep(.3,.8,N.z)),2.4,e):smoothstep(13.,3.5,e))*uLight[i].w*(.45+.55*ao)*(i==0?1.:1.-.80*smoothstep(.22,.80,-v.z/r));
      if(k>.03){ if(m!=3&&m!=7&&m!=6) k*=mix(.07,1.,shade(P+N*.06,uLight[i].xyz,i==0?.25:.85,d)); k=steps(min(k,2.5),6.,d,m==7?.16:.34); vec3 c=uLightC[i].rgb; li+=k*(i==0?mix(uFire[0],uFire[1],smoothstep(.0,1.25,k)):mix(c*c*.92,mix(c,vec3(1.),.30),smoothstep(.0,1.25,k))); } }
    if(uSpark.w>0.){ vec3 v=uSpark.xyz-P; float r=length(v); float k=max(0.,dot(N,v)/r*.8+.2)*2.6/(1.+r*r/1.6)*smoothstep(9.,3.,r)*uSpark.w; k=steps(min(k,2.5),6.,d,.34); li+=k*mix(uSparkC*uSparkC*.9,mix(uSparkC,vec3(1.),.35),smoothstep(0.,1.2,k)); }
    /* the light from behind the gate: long, low and warm. Its shadows are drawn from where it stands */
    if(uBeam.w>0.){ vec3 v=uBeam.xyz-P; float r=length(v), nl=dot(N,v)/r; vec2 j=(vec2(d,bay(a.yx+vec2(1.,2.)))-.5)*(.0026+.00016*r); float k=max(0.,nl*.72+(m==1||m==2?.36:.22))*step(-.35,nl); if(k>0.) k*=lit(P+N*.05+v/r*.10,j); k*=uBeam.w*2.3/(1.+r*r/330.)*(.5+.5*ao)*mix(.30,1.,smoothstep(-17.,-9.5,P.y)); k=steps(min(k,2.5),6.,d,m==7?.16:.34); li+=k*mix(uBeamC*uBeamC*.95,mix(uBeamC,vec3(1.),.42),smoothstep(0.,1.35,k)); }
    li*=1.-.5*steps(calm,8.,d,1.);   /* behind words the light is lower */
    li*=1.-.58*steps(smoothstep(118.,270.,a.y-uEye.y),9.,d,1.);   /* in upright windows the ground at our feet lies in the dark */
    col=alb*li;
    if(m==3) col+=alb*(.30+.07*step(.93,h1(floor(a/3.)+floor(uTick/5.))));
    if(m==5){ if(tag>=10){ int i=tag-10; float on=uMark.x*step(float(i),uMark.y+.5); vec3 e=mix(alb,vec3(.30,.42,.52),uMark.z)*uMarkC*(line>1.?2.9:N.z>.12?2.3:N.z<-.12?1.35:1.75); col=mix(col*.80,e,on*.9); } else { float o=uStone[tag].w; col=mix(col,vec3(1.25,.98,.62)*(.72+.5*max(0.,N.z)),min(1.,o)); } }
    if(m==6){ if(tag<2){ float on=min(1.4,uHalo[1+tag].w*1.2), r=length((a-uHalo[1+tag].xy)*vec2(1.25,.80))/uHalo[1+tag].z; vec3 c=uLightC[1+tag].rgb; col=mix(mix(c,vec3(1.),.42)*2.0,c*c*1.3+c*.40,steps(clamp(r*1.05-.12,0.,1.),5.,d,.6))*(.10+.95*on); } else if(tag==30){ float e=max(alb.r,max(alb.g,alb.b)); col=mix(uFire[0]*e*1.4,uFire[1]*1.15,smoothstep(.25,.95,e+alb.b*.4))*(.22+1.18*uLampOn); } else col=alb*1.1; }
    if(m==7&&tag==30) col=alb*(vec3(.05,.07,.16)+vec3(.95,.62,.36)*uLampOn);
    vec3 air=HR(6)*.62; float k=1.-exp(-max(0.,D-mix(24.,9.,far))/mix(46.,60.,far)); col=mix(col,air,steps(k,8.,d,.6));
  } else {
    /* what the pass leaves of the sky is darkest night; what stands in the open gate is another hour */
    float up=uCam.z+ray.z*(1.-uCam.y); far=uCam.y>1.||up<${f(base + 8.2)}?1.:0.; vec2 b=a-vec2(uEye.x,uEye.y);
    float y=-b.y/${f(rise)}, t=steps(clamp(y,0.,1.),20.,d,.5); col=mix(HR(0),HR(1),smoothstep(0.,.40,t)); col=mix(col,HR(2),smoothstep(.30,1.,t)); float st=mix(uStars[0].x,uStars[1].x,far); { vec2 g=vec2(b.x/190.,(b.y+46.)/70.); col+=(1.-far)*HR(7)*.85*steps(exp(-dot(g,g)),10.,d,.8); }
    float e=h1(b+37.3)<hush?0.:h1(b+.5); if(e>1.-(.0022+.0040*st)&&b.y<-30.){ float w=h1(b+91.7); col+=st*(w>.86?vec3(1.,.86,.66):w>.5?vec3(.72,.84,1.):vec3(.55,.60,1.))*(.16+.95*w*w*w)*(w>.72?.55+.45*step(.35,h1(vec2(floor(uTick/3.+w*40.),w*977.))):1.); }
    if(far>.5){
      vec2 e=vec2(mod(b.x*1.+${f(farSize[0] / 2)}+uCam.x*2.,${f(farSize[0])}),b.y+${f(170)}); vec4 F=e.y>=0.&&e.y<${f(farSize[1])}?texelFetch(tF,ivec2(e),0):vec4(0.);
      if(F.a>.5){ const vec3 RG[3]=vec3[3](vec3(1.,1.1,.62),vec3(.85,1.6,.26),vec3(.6,.8,.16)); int id=int(F.b*255.+.5); vec3 k=RG[min(2,id>>2)], al=(id&1)==1?vec3(.59,.70,.88):vec3(.143,.148,.236); col=mix(al*(F.r*F.r*1.69*HR(3)*k.x+F.g*F.g*HR(5)*k.y),HR(6),k.z)*mix(vec3(1.),HR(10),.5); }
      if(b.y>-30.) for(int k=0;k<3;k++){ float fk=float(k), top=-6.+fk*15., x=b.x+fk*317.+uTick*(.10+.09*fk)*.8, big=vn(vec2(x*.0090,fk*3.)), puff=big*26.; puff+=sqrt(max(0.,1.-pow(fract(x/37.+big)*2.-1.,2.)))*9.*vn(vec2(floor(x/37.+big)*.7,fk)); puff+=sqrt(max(0.,1.-pow(fract(x/15.+big*3.)*2.-1.,2.)))*5.*vn(vec2(floor(x/15.+big*3.)*.9,fk+9.));
        float g=b.y-(top+16.-puff); if(g<0.) continue; float body=vn(vec2(x*.030,b.y*.075+fk*5.)), l=exp(-g/5.)*.85+smoothstep(.52,.80,body)*exp(-g/40.)*.75; vec3 lo=mix(HR(11),HR(12),fk*.5), hi=mix(HR(13),HR(14),fk*.5); vec3 c=mix(lo,hi,steps(clamp(l,0.,1.),5.,d,.3)); col=mix(col,c,steps(clamp(.70+g/9.,0.,1.),4.,d,.4)); }
    }
    D=far>.5?60.:70.;
  }
  /* how much of this pixel is there. While the place comes, the rocks near by are there first and the sky last. He himself waits until the one on the trail is gone: nobody sees two of him. When the gate opens for the last time, what lies behind it is left out: the next place stands there */
  float al=steps(clamp((mix(1.1,6.2,uCome)-log(sky?200.:he?max(D,46.):D))/.5,0.,1.),16.,d,1.); if(uHole>0.) al*=sky?1.-far:1.-steps(smoothstep(uBeyond.x,uBeyond.y,P.y),8.,d,1.); vec3 was=col;
  /* light that hangs in the air: the beam through the open gate, cut by the stone and by him */
  if(uBeam.w>0.){ float g=0., e=min(D,uBeam.y-uCam.y-.6), b0=max(.4,-17.-uCam.y); if(e>b0){ const int N=20; for(int i=0;i<N;i++){ float t=b0+(e-b0)*(float(i)+d)/float(N); vec3 q=uCam+ray*t; if(q.y>4.) break; vec3 v=q-uBeam.xyz; vec2 u=v.xz/-v.y; float ray_=.18+1.35*smoothstep(.34,.80,vn(u*vec2(26.,26.)+vec2(uTick*.012,4.)))*(.5+.7*vn(u*61.+9.));
        g+=lit(q,vec2(0.))*(q.y>-.2?.16:exp(-max(0.,-1.-q.y)/4.2)*ray_*(.72+.9*exp(-max(0.,q.z-.75)*.8)+uDust*1.4*exp(-max(0.,q.z-.75)*.45))); } g*=(e-b0)/float(N); }
    g=1.-exp(-g*.092*uBeam.w); g=steps(g,26.,d,.8); if(sky||P.y>1.) g*=.42; col+=g*mix(mix(vec3(.98,.255,.115),vec3(1.08,.70,.33),smoothstep(.0,.62,g)),mix(vec3(.10,.17,.50),vec3(.34,.50,.95),smoothstep(.0,.62,g)),uHole); }
  { vec3 glow=uLampOn*.46/(1.+ld*ld/170.)*smoothstep(80.,12.,ld)*uFire[2]; for(int i=0;i<${HALOS};i++){ if(uHalo[i].w<=0.) continue; float r=length(a-uHalo[i].xy)/uHalo[i].z; glow+=uHalo[i].w*.40/(1.+r*r*.9)*smoothstep(8.,1.5,r)*uHaloC[i].rgb*uHaloC[i].rgb; }
    float k=max(glow.r,max(glow.g,glow.b))*(tag_==31?.08:m==7?.25:m==6?0.:.62); if(k>.001) col+=glow/max(glow.r,max(glow.g,glow.b))*steps(k,30.,d,.75); }
  frag=vec4(tone(col)*al+tone(max(vec3(0.),col-was))*(1.-al)*uCome,al);
}`;

/* everything small that flies: snow, the slab of snow that falls from the edge, dust under the stone, embers of a call that was refused */
export const flyV = `${HEAD}${DITHER}${EYE}${TONE}${NIGHT}
layout(location=0) in vec4 aS; uniform int uKind; uniform vec4 uGo; uniform highp sampler2D tD; uniform float uEdge; flat out vec4 vCol; flat out float vSize; flat out float vHole; flat out float vSeed;
const float BASE=.75;
void main(){
  vSeed=aS.w*61.+aS.x*17.; vec3 p; float size=1., k=1., hole=0.; vec3 alb=vec3(.60,.68,.86);
  if(uKind==0){ vec3 L=vec3(30.,34.,17.); vec3 w=vec3((.55+.5*aS.w)*uTick*.05+sin(uTick*.05+aS.w*40.)*.35,-uTick*.012,-uTick*(.085+.075*aS.w)); vec3 q=aS.xyz*L+w; q=mod(q-uCam+vec3(L.x*.5,0.,6.),L); p=uCam+q-vec3(L.x*.5,-.8,6.); if(aS.w>uGo.x) k=0.; float D=q.y+.8; size=D<4.5?3.:D<10.?2.:1.; }
  else if(uKind==1){ float t=uGo.x*2.5-aS.x*.55-pow(abs(aS.y-.5)*2.,1.6)*.60, w=fract(aS.w*7.7); float x=(aS.y-.5)*(10.6+1.6*aS.z)+(aS.w-.5)*.7*max(0.,t), z0=BASE+8.55+aS.z*.75, y=-2.35-aS.z*.7-max(0.,t)*.5*aS.w, z=z0-5.4*t*t*step(0.,t)*(w>.86?1.:w>.6?.93:.80); float g=BASE+.05+aS.w*.10; if(t<0.) k=0.; if(z<g){ float u=t-sqrt(max(0.,(z0-g)/5.4)); z=g+max(0.,(.9+aS.w*1.7)*u-4.*u*u); x+=(aS.x-.5)*2.6*min(u,.45); y-=aS.w*1.7*min(u,.45); k=smoothstep(1.05,.75,u+aS.x*.35); hole=smoothstep(.35,1.,u); } p=vec3(x,y,z); size=w>.965?.36:w>.86?.21:w>.45?.12:.05; size=max(1.,floor(size*uEye.z/max(1.,p.y-uCam.y)+.5)); alb*=.80+.45*aS.z; }
  else if(uKind==4){ float t=uGo.x*2.5; float u=t-1.12-aS.x*.45; if(aS.z>.5){ /* the veil behind it, still in the air */ float q=(aS.z-.5)*2., f=max(0.,t-.25-q*.5); p=vec3((aS.y-.5)*11.5+sin(aS.w*30.+uTick*.05)*.2,-2.7-aS.w*.6,max(BASE+.3,BASE+8.6-5.0*f*f*(.55+.35*aS.x))); if(t<.25+q*.5) k=0.; size=.22+.55*aS.w*aS.w; hole=.55+.42*smoothstep(.5,1.8,t)+.15*aS.x; }
    else { if(u<0.) k=0.; u=max(u,0.); p=vec3((aS.y-.5)*12.4*(1.+.12*u),-2.7-aS.z*4.2*sqrt(u),BASE+.05+(.25+2.1*aS.w*aS.w)*(1.-exp(-u*2.4))); size=.30+1.05*fract(aS.w*5.3)*sqrt(u)+.45*u; hole=.22+.66*u; } hole=max(hole,smoothstep(1.75,2.45,t)); size=floor(size*uEye.z/max(1.,p.y-uCam.y)+.5); alb*=vec3(.84,.96,1.16); }
  else if(uKind==5){ p=uSpark.xyz; if(uSpark.w<=.02) k=0.; size=3.; if(gl_VertexID>0){ float a_=fract(aS.x+uTick*.09); p+=vec3((aS.y-.5)*.5,.1,(aS.z-.5)*.4-a_*.8); size=1.; hole=a_; } }
  else if(uKind==2){ float R=6.5, r=aS.x*R, age=(uGo.x-r)*uGo.z; float life=1.+1.9*aS.w; if(age<-.55||age>life) k=0.; float u=clamp((age+.55)/(life+.55),0.,1.); p=vec3(r-uGo.z*(.5+aS.y*1.3)*u*1.6+sin(uTick*.05+aS.w*30.)*.12,-1.75-aS.z*1.35*sqrt(u)-.2,BASE+.10+u*(.25+1.25*aS.y)); size=floor((.28+.95*aS.w*sqrt(u)+.35*u)*uEye.z/max(1.,p.y-uCam.y)+.5); hole=.30+.66*u+.5*(1.-uGo.y); if(uGo.y<=.01) k=0.; alb=vec3(.54,.45,.40); }
  else { float t=uGo.x*1.5; vec3 v=vec3((aS.x-.5)*3.4,-1.2-aS.y*2.2,.4+aS.z*2.4); p=vec3(0.,-2.05,uGo.y)+v*t+vec3(0.,0.,-2.9*t*t); if(p.z<BASE+.04) p.z=BASE+.04; if(uGo.x<=0.||uGo.x>=1.) k=0.; size=aS.w>.6?2.:1.; }
  vec4 c=project(p); float D=p.y-uCam.y; vec2 s=floor(vec2((c.x/c.w*.5+.5)*uRes.x,(.5-c.y/c.w*.5)*uRes.y)); if(D<.7||s.x<0.||s.y<0.||s.x>=uRes.x||s.y>=uRes.y) k=0.;
  for(int i=0;i<8;i++) if(uHush[i]>fract(aS.z*7.3+.001)&&s.x+size>uQuiet[i].x&&s.x-size<uQuiet[i].z&&s.y+size>uQuiet[i].y&&s.y-size<uQuiet[i].w) k=0.;
  if(k>0.){ float e=away(texelFetch(tD,ivec2(s.x,uRes.y-1.-s.y),0).r); if(e<D-(uKind==2?.5:.02)) k=0.; }
  if(k<=.02){ gl_Position=vec4(3.,3.,0.,1.); gl_PointSize=1.; vCol=vec4(0.); vSize=1.; vHole=0.; return; }
  float far=smoothstep(1.,4.5,p.y); vec3 li=HR(8)*(uKind==0?.62:.30)/.68; if(uKind==1||uKind==4) li+=vec3(.16,.21,.30);
  for(int i=0;i<${LIGHTS};i++){ vec3 v=uLight[i].xyz-p; float e=length(v)/uLightC[i].w; float q=1.9/(1.+e*e/3.6)*smoothstep(13.,4.,e)*uLight[i].w; li+=q*(i==0?uFire[1]:uLightC[i].rgb); }
  if(uSpark.w>0.){ vec3 v=uSpark.xyz-p; li+=uSparkC*uSpark.w*1.6/(1.+dot(v,v)/1.2); }
  if(uBeam.w>0.){ vec3 v=uBeam.xyz-p; li+=uBeamC*uBeam.w*2.1/(1.+dot(v,v)/330.)*lit(p,vec2(0.)); }
  float L_=dot(li,vec3(.25,.5,.25)); if(uKind==1||uKind==4) li=mix(li,vec3(L_)*vec3(.86,.98,1.22),.55); vec3 col=alb*li*(floor(L_*6.+.7)/6.)/max(L_,.001); if(uKind==5) col=gl_VertexID==0?vec3(2.4,1.9,1.1):vec3(1.5,.75,.25); if(uKind==3){ float t=uGo.x; col=mix(vec3(1.5,.75,.25),vec3(.30,.05,.04),smoothstep(.15,.8,t+aS.w*.2)); }
  float a_=1.-exp(-max(0.,D-20.)/40.); col=mix(col,HR(6)*.62,a_*.8);
  size=clamp(size,1.,26.); vCol=vec4(tone(col),k); vSize=size; vHole=hole; vec2 o=s+(mod(size,2.)<.5?vec2(0.):vec2(.5)); gl_Position=vec4(o.x/uRes.x*2.-1.,1.-o.y/uRes.y*2.,0.,1.); gl_PointSize=size;
}`;
export const flyF = `${HEAD}${DITHER}
flat in vec4 vCol; flat in float vSize; flat in float vHole; flat in float vSeed; out vec4 frag;
float clump(vec2 q){ vec2 i=floor(q), f=q-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
void main(){ vec2 a=floor(gl_FragCoord.xy); float d=bay(a); if(d>vCol.a*1.05) discard;
  if(vSize>3.){ /* a puff: a round body with a lit and a dark side. It goes by being eaten away in lumps, not by turning into a net of dots */
    vec2 g=floor(gl_PointCoord*vSize)+.5, q=g/vSize*2.-1.; float r=dot(q,q), n=clump(g/max(2.,vSize*.21)+vec2(vSeed,vSeed*1.7)); float v=1.-r+(n-.5)*(.50+.40*vHole)-vHole*1.02; if(v<.07+(d-.5)*.10) discard;
    float s_=1.02-.44*smoothstep(-.55,.75,q.y*.85+q.x*.42-(n-.5)*.7+(d-.5)*.22)+.10*step(q.y*.9+q.x*.4,-.50); s_*=1.04-.26*vHole; frag=vec4(vCol.rgb*floor(s_*7.+.5)/7.,1.); return; }
  if(d<vHole) discard; frag=vec4(vCol.rgb,1.); }`;
