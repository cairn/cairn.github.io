import type { Place } from "./types";
export const VERT = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

const f = (n: number) => { const s = String(+n.toFixed(6)); return /[.e]/.test(s) ? s : `${s}.`; };
const v3 = (c: readonly number[]) => `vec3(${c.map(f).join()})`;
export const QUIET = 8;

/* One shader draws the night. Every pixel knows its colour, which way it faces and how far away it is,
   so the lantern can light it, and a short walk from the pixel to the flame tells whether a stone stands in between.
   The text is put together for one place: what the place does not have is not in its shader. */
export function frag(o: Place) {
  const c = o.camera, [W, H] = o.size, eye = c.kind === "eye", p = ((c.pitch ?? 0) * Math.PI) / 180, sp = f(Math.sin(p)), cp = f(Math.cos(p)), lay = o.layers, main = lay ? lay.findIndex((l) => l.speed === 1) : 0, mw = lay ? lay[main].rect.w : W, mh = lay ? lay[main].rect.h : H;
  const NG = o.gems?.length ?? 0, NS = o.glows?.length ?? 0, NL = o.lamps ?? 0, L = o.robot.lamp, z = o.robot.size, R = o.river, K = o.clouds, S = o.sky, M = o.disc, far = o.far, lantern = o.lantern !== false, bias = f(o.bias ?? .05), gr = o.grain ?? 1, w34 = f(.34 * gr), soft = f(.65 * gr), hard = f(1 - .65 * gr);
  /* the camera, both ways: picture and distance to place in the world, and back */
  const free = c.kind === "eye" && c.free, tilt = c.kind === "eye" && (c.pitch || free), fo = free ? "uLens.x" : f(c.kind === "eye" ? c.focal : 1), co = free ? "uLens.y" : f(c.col), ro = free ? "uLens.z" : f(c.row), sq = free ? "uTilt.x" : sp, cq = free ? "uTilt.y" : cp;
  const cam = c.kind === "eye"
    ? !tilt ? `const float F=${fo};
vec3 at(vec2 a,float D){ return vec3((a.x+.5-${co})/F*D,D-${f(c.stand)},${f(c.eye)}-(a.y+.5-${ro})/F*D); }
float away(vec3 q){ return q.y+${f(c.stand)}; }
vec2 pic(vec3 q,float D){ return vec2(q.x/D*F+${co},(${f(c.eye)}-q.z)/D*F+${ro}); }
vec3 turn(vec2 n){ return vec3(n.x,-sqrt(max(0.,1.-dot(n,n))),n.y); }`
      : `${free ? "uniform vec3 uLens; uniform vec2 uTilt; // focal length, column and row straight ahead; the look downwards\n#define F uLens.x" : `const float F=${fo};`}
vec3 at(vec2 a,float D){ float u=(${ro}-a.y-.5)/F*D; return vec3((a.x+.5-${co})/F*D,-${f(c.stand)}+D*${cq}+u*${sq},${f(c.eye)}-D*${sq}+u*${cq}); }
float away(vec3 q){ return (q.y+${f(c.stand)})*${cq}-(q.z-${f(c.eye)})*${sq}; }
vec2 pic(vec3 q,float D){ float u=(q.y+${f(c.stand)})*${sq}+(q.z-${f(c.eye)})*${cq}; return vec2(q.x/D*F+${co},${ro}-u/D*F); }
vec3 turn(vec2 n){ float t=sqrt(max(0.,1.-dot(n,n))); return vec3(n.x,n.y*${sq}-t*${cq},n.y*${cq}+t*${sq}); }`
    : `const float F=${f(c.ppm)};
vec3 at(vec2 a,float D){ float u=(${f(c.row)}-a.y-.5)/F, e=D-${f(c.stand)}; return vec3((a.x+.5-${f(c.col)})/F,u*${sp}+e*${cp},u*${cp}-e*${sp}); }
float away(vec3 q){ return q.y*${cp}-q.z*${sp}+${f(c.stand)}; }
vec2 pic(vec3 q,float D){ return vec2(q.x*F+${f(c.col)},${f(c.row)}-(q.y*${sp}+q.z*${cp})*F); }
vec3 turn(vec2 n){ float t=sqrt(max(0.,1.-dot(n,n))); return vec3(n.x,n.y*${sp}-t*${cp},n.y*${cp}+t*${sp}); }`;
  const far_ = c.kind === "eye" ? "v>0.?4./v:1e4" : `v>0.?${f(c.near)}+(1.-v)*${f(c.range)}:1e4`;
  return `#version 300 es
precision highp float; precision highp int;
uniform sampler2D tA,tB,tC,tF,tL${o.extra ? ",tX" : ""};
uniform vec2 uRes,uOff,uSkyOff; uniform vec3 uFarOff; uniform vec4 uQuiet[${QUIET}];
uniform float uTick,uDawn,uSnow,uGust,uReach,uVeil;
uniform vec4 uLamp;            // the lantern: place in the world, strength
uniform vec4 uLantern;         // left, top in picture pixels, swing, 1 when it hangs in the robot's hand
uniform vec3 uFire[3];         // its colour: edge, core, air
uniform vec3 uHour[15];
uniform vec2 uNight;           // stars, river
${M ? "uniform vec3 uDisc;            // moon or sun: column, row, strength" : ""}
#define SKY0 uHour[0]
#define SKY1 uHour[1]
#define SKY2 uHour[2]
#define UP uHour[3]
#define LOW uHour[4]
#define KEY uHour[5]
#define AIR uHour[6]
#define HALO uHour[7]
#define SNOW uHour[8]
#define DEEP uHour[9]
#define FARC uHour[10]
${NS ? `uniform vec4 uStone[${NS}]; uniform vec3 uStoneAt[${NS}]; // glowing stones: place and strength; column, row, size` : ""}
${NG ? `uniform vec4 uGem[${NG}];         // crystals: place, 1 violet or -1 blue` : ""}
${NL ? `uniform vec4 uBulb[${NL}]; uniform vec4 uBulbCol[${NL}]; uniform vec3 uBulbAt[${NL}]; // lamps: place and strength; colour and reach; column, row, size of the glow` : ""}
${lay ? `uniform vec4 uLay[${lay.length}]; const vec4 RECT[${lay.length}]=vec4[${lay.length}](${lay.map((l) => `vec4(${[l.rect.x, l.rect.y, l.rect.w, l.rect.h].map(f)})`)});` : ""}
out vec4 frag;
const float W=${f(mw)},H=${f(mh)};
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17; }
const float B4[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bay(vec2 a){ ivec2 i=ivec2(mod(a,4.)); return (B4[i.y*4+i.x]+.5)/16.; }
/* flat steps with a narrow dithered seam between them */
float steps(float v,float n,float d,float w){ v*=n; float f=fract(v); return (floor(v)+step(.5+(d-.5)*w,f))/n; }
${cam}
float dec(vec2 c){ float v=(c.r*65280.+c.g*255.)/65535.; return ${far_}; }
float dist(vec2 a){ return dec(texelFetch(tC,ivec2(a),0).rg); }

float shade(vec3 P,vec3 L,float d){
  float s=1.; const int N=26;
  for(int i=0;i<N;i++){
    float t=(float(i)+${hard}+d*${soft})/float(N); t=t*t*.96+.015; vec3 q=mix(P,L,t); float D=away(q); if(D<1.) continue;
    vec2 a=pic(q,D); if(a.x<0.||a.y<0.||a.x>=W||a.y>=H) continue;
    float g=D-dist(floor(a)); if(g>(${bias}+${bias}*t)*uReach&&g<.95*uReach) return 0.;
  }
  return s;
}
${o.glsl?.top ?? ""}
void main(){
  vec2 g=vec2(gl_FragCoord.x-.5,uRes.y-.5-gl_FragCoord.y), a=g+uOff, b=g+uSkyOff; float d=bay(a), under=max(0.,a.y-(H-1.)); if(a.y>H-1.) a.y=2.*(H-1.)-a.y; ${lay ? "" : "b=vec2(b.x,a.y);"} float D=1e4; int m=-1, hit=${main};
  bool in_=a.x>=0.&&a.x<W&&a.y>=0.&&a.y<H; vec2 t_=a; ${lay
    ? `vec4 C=vec4(0.);
  for(int k=0;k<${lay.length};k++){ vec2 s=k==${main}?a:g+uLay[k].xy; vec4 r=RECT[k]; if(uLay[k].z>0.) s.x=mod(s.x,r.z); else if(uLay[k].z==0.) { if(s.x<0.) s.x=-1.-s.x; if(s.x>=r.z) s.x=2.*r.z-1.-s.x; }
    if(s.x>=0.&&s.x<r.z&&s.y>=0.&&s.y<r.w){ vec4 q=texelFetch(tC,ivec2(s+r.xy),0); if(q.r+q.g>0.){ C=q; t_=s+r.xy; hit=k; break; } } }`
    : "vec4 C=in_?texelFetch(tC,ivec2(a),0):vec4(0.);"}
  ${o.glsl?.cut ?? ""}
  bool hush=false; for(int i=0;i<${QUIET};i++) if(g.x>uQuiet[i].x&&g.x<uQuiet[i].z&&g.y>uQuiet[i].y&&g.y<uQuiet[i].w) hush=true;
  float al=1.; vec3 col=vec3(0.); vec2 lp=uLantern.xy+vec2(${f(L.x)},${f(L.y)}); float ld=length((a-lp)*vec2(1.,1.06))${z === 1 ? "" : `*${f(1 / z)}`};
  if(C.r+C.g>0.){
    int code=int(C.b*255.+.5); m=code&7; float ao=float(code>>3)/31.; D=${lay ? "dec(C.rg)+uLay[hit].w" : "dist(a)"};
    vec4 A=texelFetch(tA,ivec2(t_),0),B=texelFetch(tB,ivec2(t_),0); vec3 alb=pow(A.rgb,vec3(2.2));
    vec3 N=turn(B.rg*2.-1.); vec3 P=at(${lay ? "vec2(g.x+uOff.x,a.y)" : "a"},D);
    // the night: one colour from above, one from below, and the moon or the sun, whose shadows are already in the maps
    vec3 li=(mix(LOW,UP,N.z*.5+.5))*(.28+ao*.92);
    li+=B.b*KEY*(m==7?1.9:1.);
    ${NG ? `// crystals tint what stands near them
    for(int i=0;i<${NG};i++){ vec3 v=uGem[i].xyz-P; float r=length(v); float R=${eye ? `.030*(uGem[i].y+16.)+.35` : `abs(uGem[i].w)`}; if(r<R*4.){ float k=steps(max(0.,dot(N,v)/r*.7+.3)*.5/(1.+r*r/(R*R*.55))*smoothstep(R*4.,R*2.,r),7.,d,${f(.7 * gr)}); li+=k*(uGem[i].w>0.?vec3(.40,.16,1.0):vec3(.10,.42,1.05)); } }` : ""}
    ${NS ? `// finished cairns
    for(int i=0;i<${NS};i++){ if(uStone[i].w<=0.) continue; vec3 v=uStone[i].xyz-P; float r=length(v),s=.62+.020*uStone[i].y; float k=max(0.,dot(N,v)/r*.8+.2)*1.5/(1.+r*r/(s*s))*smoothstep(s*6.,s*2.,r)*uStone[i].w; k=steps(k,7.,d,${f(.6 * gr)}); li+=k*mix(vec3(1.,.30,.09),vec3(1.,.66,.34),min(1.,k)); }` : ""}
    ${NL ? `// lamps that belong to the place
    for(int i=0;i<${NL};i++){ if(uBulb[i].w<=0.) continue; vec3 v=uBulb[i].xyz-P; float r=length(v), e=r/uBulbCol[i].w; float k=max(0.,dot(N,v)/r*.84+.16)*3.9/(1.+e*e/4.2)*smoothstep(15.,4.,e)*uBulb[i].w*(.5+.5*ao);
      if(k>.02){ ${o.shadows ? `if(i<${o.shadows}&&m!=3&&m!=7) k*=mix(.07,1.,shade(P+N*.05,uBulb[i].xyz,d)); ` : ""}k=steps(min(k,2.5),6.,d,m==7?.16:${w34}); vec3 q=uBulbCol[i].rgb; li+=k*mix(q*q*.92,mix(q,vec3(1.),.30),smoothstep(.0,1.25,k)); } }` : ""}
    ${lantern ? `// the lantern
    vec3 v=uLamp.xyz-P; float r=length(v), nl=dot(N,v)/r; r/=uReach;
    float q=max(0.,nl*.84+.16)*3.9/(1.+r*r/4.2)*smoothstep(15.,4.,r)*uLamp.w*(.5+.5*ao);
    if(q>.02){ if(m!=3&&m!=7) q*=mix(.07,1.,shade(P+N*.05*uReach,uLamp.xyz,d)); float k=steps(min(q,2.5),6.,d,m==7?.16:${w34}); li+=k*mix(uFire[0],uFire[1],smoothstep(.0,1.25,k)); }` : ""}
    ${o.glsl?.lit ?? ""}
    col=alb*li;
    if(m==3) col+=alb*(.34+.07*step(.93,h1(floor(a/3.)+floor(uTick/5.))));
    ${NS ? `if(m==5){ float o=0.; for(int i=0;i<${NS};i++) if(length(a-uStoneAt[i].xy)<uStoneAt[i].z) o=max(o,uStone[i].w); col=mix(col,alb*vec3(1.25,.98,.62),o); }` : ""}
    if(m==6) col=alb*(1.05+.10*sin(uTick*.35));
    ${o.water ? WATER : ""}
    float air=1.-exp(-max(0.,D-${f(o.air[0])})/${f(o.air[1])}); col=mix(col,AIR*.62,steps(air,8.,d,${f(.8 * gr)}));
    ${(lay ?? []).map((l, k) => (l.mist ? `if(hit==${k}) col=mix(col,uHour[12],steps(smoothstep(0.,1.,(t_.y-${f(l.rect.y + l.rect.h - l.mist)})/${f(l.mist)}),10.,d,.9));` : "")).join("")}
    ${o.glsl?.fade ?? ""}
  } else { al=steps(uVeil,16.,d,1.);
    ${S ? `// sky
    float y=(${f(S.row)}-b.y)/${f(S.rise)}; float t=steps(clamp(y,0.,1.),20.,d,.5);
    col=mix(SKY0,SKY1,smoothstep(0.,.40,t)); col=mix(col,SKY2,smoothstep(.30,1.,t));` : "col=DEEP;"}
    ${R ? `// the river of stars
    vec2 q=b-vec2(${f(R.x)},${f(R.y)}); float u=q.x*${f(R.dx)}+q.y*${f(R.dy)}, w=-q.x*${f(R.dy)}+q.y*${f(R.dx)}; float n=fb(vec2(w*.017,u*.030)+3.), n2=fb(vec2(w*.034,u*.05)+11.);
    float band=exp(-pow((u-24.+34.*(n2-.5))/${f(R.width)},2.))*uNight.y; float cloud=steps(clamp(band*(n*1.7-.2),0.,1.),8.,d,.45), dark=smoothstep(.50,.66,fb(vec2(w*.03,u*.055)+29.))*band;
    vec3 neb=mix(vec3(.19,.055,.36),vec3(.055,.20,.44),smoothstep(.35,.65,n2)); neb=mix(neb,vec3(.48,.20,.42),smoothstep(.62,.95,cloud)); col+=neb*cloud*.62*(1.-.72*steps(dark,4.,d,.8));` : "const float band=0.,dark=0.,cloud=0.;"}
    ${S ? `float s=hush?0.:h1(b+.5), dens=1.-.0034*uNight.x-.012*band*(1.-dark)*step(.12,cloud);
    if(s>dens&&b.y<${f(S.floor)}){ float e=h1(b+91.7); float tw=e>.72?.55+.45*step(.35,h1(vec2(floor(uTick/3.+e*40.),e*977.))):1.; col+=uNight.x*(e>.86?vec3(1.,.86,.66):e>.5?vec3(.72,.84,1.):vec3(.55,.60,1.))*(.10+.80*e*e*e)*tw; }
    if(!hush) for(int k=0;k<4;k++){ vec2 e=k==0?vec2(1,0):k==1?vec2(-1,0):k==2?vec2(0,1):vec2(0,-1); if(h1(b+e+.5)>dens&&h1(b+e+91.7)>.93&&b.y<${f(S.floor)}) col+=uNight.x*vec3(.16,.19,.36); }` : ""}
    ${M ? DISC(M) : ""}
    ${o.glsl?.sky ?? ""}
    ${!far ? "" : `// far ranges
    { vec2 e=${far.speed === undefined && !lay ? "a" : "vec2(g.x+uFarOff.x,g.y+uFarOff.y)"}; ${far.repeat ? `e.x=mod(e.x,${f(far.size[0])});` : ""} vec4 far=e.x>=0.&&e.y>=0.&&e.x<${f(far.size[0])}&&e.y<${f(far.size[1])}?texelFetch(tF,ivec2(e),0):vec4(0.); if(far.a>.5${far.mist ? `&&(${f(far.size[1])}-e.y)/${f(far.mist)}>d` : ""}){ ${far.kind === "picture" ? "col=pow(far.rgb,vec3(2.2))*FARC;" : `
      const vec3 RG[${far.ranges!.length}]=vec3[${far.ranges!.length}](${far.ranges!.map(v3)}); int id=int(far.b*255.+.5); vec3 k=RG[(id>>2)&3], al=(id&1)==1?vec3(.59,.70,.88):vec3(.143,.148,.236);
      col=mix(al*(far.r*far.r*1.69*UP*k.x+far.g*far.g*KEY*k.y),AIR,k.z)*FARC;`} } }`}
    ${K ? `// a sea of cloud in the valley: banks with light along their upper edge
    if(b.y>${f(K.from)}) for(int k=0;k<${K.banks};k++){ float fk=float(k), top=${f(K.row)}+fk*${f(K.gap)}, x=b.x+fk*317.+uTick*(.10+.09*fk)${K.speed !== undefined ? `*${f(K.speed)}` : ""};
      float big=vn(vec2(x*.0090,fk*3.)), puff=big*30.; puff+=sqrt(max(0.,1.-pow(fract(x/37.+big)*2.-1.,2.)))*9.*vn(vec2(floor(x/37.+big)*.7,fk)); puff+=sqrt(max(0.,1.-pow(fract(x/15.+big*3.)*2.-1.,2.)))*5.*vn(vec2(floor(x/15.+big*3.)*.9,fk+9.));
      float e=b.y-(top+16.-puff); if(e<0.) continue; float body=vn(vec2(x*.030,b.y*.075+fk*5.)); float lit=exp(-e/5.)*.85+smoothstep(.52,.80,body)*exp(-e/40.)*.75; vec3 low=mix(uHour[11],uHour[12],fk*.5), hi=mix(uHour[13],uHour[14],fk*.5);
      vec3 c=mix(low,hi,steps(clamp(lit,0.,1.),5.,d,.3)); col=mix(col,c,steps(clamp(.70+e/9.,0.,1.),4.,d,.4)); }` : ""}
  }
  // light hangs in the air around every flame. All of it is added up first, so there is one pattern and not seven
  if(m!=6){ float nearby=D<18.?.26:1.; vec3 glow=${lantern ? `uLamp.w*.50/(1.+ld*ld/330.)*smoothstep(125.,20.,ld)*uFire[2]${o.haze !== undefined ? `*${f(o.haze)}` : ""}` : "vec3(0.)"};
    ${NS ? `for(int i=0;i<${NS};i++){ if(uStone[i].w<=0.) continue; float r=length(a-uStoneAt[i].xy)/uStoneAt[i].z; glow+=uStone[i].w*.36/(1.+r*r*.9)*smoothstep(8.,1.5,r)*vec3(1.,.40,.11); }` : ""}
    ${NL ? `for(int i=0;i<${NL};i++){ float r=length(a-uBulbAt[i].xy)/uBulbAt[i].z; vec3 q=uBulbCol[i].rgb; glow+=uBulb[i].w*.36/(1.+r*r*.9)*smoothstep(8.,1.5,r)*q*q; }` : ""}
    float k=max(glow.r,max(glow.g,glow.b))*nearby; if(k>.001) col+=glow/max(glow.r,max(glow.g,glow.b))*steps(k,30.,d,D<18.?.3:.75); al=max(al,min(1.,k*2.5)); }
  ${lantern ? `// the lantern itself, on its handle. It swings one whole pixel at a time
  vec2 l=a-uLantern.xy; l.x-=floor(uLantern.z*l.y/18.+.5);
  if(${lay ? `hit>=${main}&&` : ""}l.x>=0.&&l.x<${f(L.w)}&&l.y>=0.&&l.y<${f(L.h)}){ vec4 t=texelFetch(tL,ivec2(l),0); if(t.a>.3&&!(uLantern.w>.5&&l.y<${f(L.fist)}&&m==7)){ vec3 c=pow(t.rgb,vec3(2.2)); ${o.fire ? "if(t.a>.8){ float e=max(c.r,max(c.g,c.b)); c=mix(uFire[0]*e*1.4,uFire[1]*1.15,smoothstep(.25,.95,e+c.b*.4)); } " : ""}al=1.; col=t.a>.8?c*(.22+1.18*uLamp.w):c*(vec3(.05,.07,.16)+vec3(.95,.62,.36)*uLamp.w); } }` : ""}
  ${o.snow ? `// snow, three depths
  for(int k=0;k<3;k++){ if(uSnow<=0.||hush) break; float fk=float(k), cs=46.+fk*24., sp=.55+fk*.42; vec2 p=a+vec2(uTick*(.35+fk*.3)*uGust+sin(uTick*.05+fk*2.)*3.,-uTick*sp); vec2 ci=floor(p/cs); vec2 pp=floor((vec2(h1(ci+fk*17.),h1(ci+fk*31.+5.)))*(cs-3.)); vec2 e=p-ci*cs-pp;
    bool on=k==2?(e.x>=0.&&e.x<2.&&e.y>=0.&&e.y<2.):(e.x>=0.&&e.x<1.&&e.y>=0.&&e.y<1.); if(on&&h1(ci+fk*7.+.3)<uSnow*(.75-.15*fk)){ float w2=uLamp.w*1.7/(1.+ld*ld/900.); col=mix(col,SNOW*(.6+.35*fk)+w2*uFire[1]*vec3(1.,.861,.737),.80); } }` : ""}
  ${o.glsl?.over ?? ""}
  // below the picture the ground runs out into the night
  col=mix(col,DEEP,steps(1.-exp(-under/${f(o.sink ?? 34)}),8.,d,.8));
  col*=uDawn;
  col=col/(1.+max(vec3(0.),col-.75)*.55);
  frag=vec4(pow(clamp(col,0.,1.),vec3(1./2.2))*al,al);
  ${o.glsl?.end ?? ""}
}`;
}

/* running water. Level water mirrors the sky and breaks every light into short bars; falling water is drawn in long threads */
const WATER = `if(m==4){ float fall=1.-smoothstep(.35,.6,N.z), t=uTick; vec2 w=vec2(g.x+uOff.x,a.y);
      float th=h1(vec2(floor(w.x/2.),3.)), run=vn(vec2(w.x*.55+th,(w.y-t*(1.6+th*.9))*.11)), rip=vn(vec2(w.x*.16+sin(t*.09)*.5,w.y*.75+t*.16))+.35*vn(vec2(w.x*.4-t*.12,w.y*1.4));
      vec3 deep_=mix(UP*1.6+AIR*.25,AIR*.9,.35), lit_=UP*3.+KEY*1.5+vec3(.02,.05,.07);
      float k=mix(steps(smoothstep(.72,1.12,rip),3.,d,.35),steps(smoothstep(.42,.92,run),4.,d,.35),fall); col=mix(deep_,lit_,k);
      float near_=exp(-pow((w.x-lp.x)/26.,2.))*step(lp.y,a.y)*uLamp.w*(1.-fall*.55); float gl=step(.78-.34*near_,rip)*near_; col+=gl*mix(uFire[0],uFire[1],near_)*.95; col+=li*vec3(.10,.11,.12)*(.5+k); }`;

const DISC = (M: NonNullable<Place["disc"]>) => `{ // ${M.kind}
    if(uDisc.z>0.){ vec2 q=b-uDisc.xy; float r=length(q), R=${f(M.r)}; float h=steps(clamp(${f(M.halo)}/(1.+pow(max(0.,r-R)/(R*1.1),2.)),0.,1.),14.,d,.8); col+=HALO*h*uDisc.z; vec3 was=col;
    if(r<R){ ${M.kind === "moon" ? `vec2 s=q/R; float n=vn(s*2.6+4.)*.6+vn(s*6.+9.)*.4, sh=dot(vec3(s,sqrt(max(0.,1.-dot(s,s)))),vec3(-.45,-.40,.80)); float k=steps(clamp(sh*1.15-.12-smoothstep(.48,.62,n)*.26,0.,1.),5.,d,.4); col=mix(col,${v3(M.colour)}*(.30+.80*k),.35+.65*step(.16,k)); ` : `col=max(col*1.06,${v3(M.colour)}*(1.55+.55*steps(1.-r/R,4.,d,.4)));`} col=mix(was,col,steps(uDisc.z,8.,d,1.)); } } }`;
