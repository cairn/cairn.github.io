/* The lines of GLSL that belong to the fire: how the flame lights the lantern and the ground, the glass, the flame itself. They are put into the shared shader of src/world. */
const FIRE = `
uniform vec4 uFlame;    // the flame: place as the engine counts, strength
uniform vec4 uAt;       // the flame in the maps: column, row, pixels for one unit, turn of the world
uniform vec4 uShut;     // steepest light that leaves above, 0 open to 1 shut, how far the new colour has climbed, flare
uniform vec3 uOld[3];   // the flame before this one: edge, core, air
uniform vec3 uMid[2];   // the colour itself, before and now
uniform vec4 uCalm;     // from this column on it stays quiet for the words, over so many columns, what is left of the light, row below which the ground goes out
uniform vec4 uEast;     // column and row of the first light in the east, its width, its strength
uniform vec4 uSpark[14];// column, row, strength, 1: the old colour
uniform vec4 uJewel[10];// crystals: place, height (below 0 blue)
uniform vec4 uLight[6]; // small cairns: place, size
uniform vec2 uShift;    // columns and rows by which the sky lies elsewhere, while the eye still comes down
uniform vec4 uThru;     // 1: the valley is seen behind this picture; below this row, over so many rows, its cloud goes on instead of the sky; how much of the quiet behind the words is there
vec3 edge_,core_,air_; float haze_=0.;
/* a colour laid over a picture of which only a part is there */
void lay(inout vec3 c,inout float al,vec3 v,float k){ float n=1.-(1.-al)*(1.-k); if(n>0.) c=(c*al*(1.-k)+v*k)/n; al=n; }
/* from the dark rim of a fire to its white heart */
vec3 ramp(float t,vec3 e,vec3 m,vec3 c){ vec3 r=mix(e*.34,mix(e,m,.35)*.80,smoothstep(0.,.34,t)); r=mix(r,m*1.06,smoothstep(.30,.60,t)); r=mix(r,mix(m,c,.70)*1.22,smoothstep(.58,.80,t)); return mix(r,mix(c,vec3(1.),.72)*1.42,smoothstep(.80,.97,t)); }
float fl(vec2 p){ return vn(p)*.62+vn(p*2.3+5.)*.38; }
/* what the lantern lets out in one direction: six straps, the foot below, the hood above */
float cage(vec3 w,float d){ float h=length(w.xy), e=w.z/max(h,.001), t=atan(w.y,w.x)/1.0471976, f=abs(fract(t+.5)-.5), s=smoothstep(.062,.082,f+(d-.5)*.012); s=mix(s,1.,smoothstep(34.,60.,h)); float up=uShut.x+(d-.5)*.03*abs(uShut.x); return (e>up?0.:1.)*(e<-1.28+(d-.5)*.05?0.:1.)*s; }
/* the way from a point to the flame, through what stands on the ground. The lantern itself is left out: cage() knows it better */
float hide(vec3 P,vec3 L,float d,float r){ float far=max(0.,1.-1.7/r); for(int i=0;i<20;i++){ float t=(float(i)+.3+d*.7)/20.; t=t*t*far+.01; vec3 q=mix(P,L,t); float D=away(q); if(D<1.) continue; vec2 a=pic(q,D); if(a.x<0.||a.y<0.||a.x>=W||a.y>=H) continue; vec4 c=texelFetch(tC,ivec2(a),0); if((int(c.b*255.+.5)&7)==7) continue; float g=D-dec(c.rg); if(g>.05+.006*D+.05*t&&g<2.2) return 0.; } return 1.; }
`;
export const LIGHTS = { top: FIRE, cut: `b=a-uShift;`, lit: `
  float rise=uShut.z; edge_=mix(uOld[0],uFire[0],clamp(rise,0.,1.)); core_=mix(uOld[1],uFire[1],clamp(rise,0.,1.)); air_=mix(uOld[2],uFire[2],clamp(rise,0.,1.));
  vec3 Lv=uFlame.xyz-P; float Lr=length(Lv), nl=dot(N,Lv)/Lr, ct=cos(uAt.w), st=sin(uAt.w); vec3 Lw=-Lv; Lw.xy=vec2(Lw.x*ct+Lw.y*st,-Lw.x*st+Lw.y*ct);
  float calm=mix(1.,uCalm.z,smoothstep(uCalm.x,uCalm.x+uCalm.y,a.x)), shut=uShut.y;
  if(m==7){ // the lantern: its inside is flooded, its outside sees only the sky and the lit ground
    float inner=max(0.,nl)*2.6/(1.+Lr*Lr*.42); float e=Lw.z/length(Lw.xy); if(e<-.9&&Lr>1.05) inner*=.30; inner=steps(min(inner,2.5),7.,d,.30); li=li*.9+inner*mix(edge_,core_,smoothstep(.1,1.1,inner))*1.35;
    vec3 V=normalize(P+vec3(0.,1.,0.)), Rf=reflect(V,N); float b=Rf.z, gl=steps(clamp(pow(max(0.,dot(Rf,normalize(vec3(.80,.50,.22)))),7.)*1.25,0.,1.),4.,d,.45), sky_=steps(smoothstep(-.02,.75,b),4.,d,.5);
    float gz=uFlame.z-P.z; li+=(mix(SKY0,SKY1,sky_)*1.15+gl*HALO*3.0)*step(0.,b)*(.35+.65*ao);
    vec2 Rh=normalize(Rf.xy); float s1=dot(Rh,vec2(.79,-.61)), s2=dot(Rh,vec2(-.95,-.31)); li+=(step(.955,s1+(d-.5)*.012)*.62+step(.990,s1)*.55+step(.982,s2+(d-.5)*.006)*.34)*(SKY0*1.6+HALO*.55+UP*2.)*step(abs(N.z),.93)*(.3+.7*ao); float back=steps(clamp((.12-b)*1.1,0.,1.)*clamp(.35+gz*.45,0.,1.),4.,d,.45); li+=back*edge_*.42*(1.-.45*shut)*(.3+.7*ao); }
  else { float k=0.; if(Lr<74.){ k=max(0.,nl*.84+.16)*3.6/(1.+Lr*Lr/58.)*smoothstep(74.,20.,Lr)*uFlame.w*(.45+.55*ao)*cage(Lw,d); if(k>.02&&m!=3) k*=mix(.05,1.,hide(P+N*.04,uFlame.xyz,d,Lr)); }
    k*=calm; k=steps(min(k,2.5),7.,d,.34); li+=k*mix(edge_,core_,smoothstep(.0,1.15,k)); }
  for(int i=0;i<10;i++){ float R=abs(uJewel[i].w); if(R<=0.) continue; vec3 v=uJewel[i].xyz-P; v.z+=R*.45; float r=length(v), q=.55*R+.3; if(r<q*4.){ float k=steps(max(0.,dot(N,v)/r*.7+.3)*.55/(1.+r*r/(q*q*.6))*smoothstep(q*4.,q*2.,r),6.,d,.5); li+=k*calm*(uJewel[i].w>0.?vec3(.40,.16,1.0):vec3(.10,.42,1.05)); } }
  for(int i=0;i<6;i++){ float R=uLight[i].w; if(R<=0.) continue; vec3 v=uLight[i].xyz-P; float r=length(v), q=R*1.5; float k=steps(max(0.,dot(N,v)/r*.8+.2)*1.7/(1.+r*r/(q*q))*smoothstep(q*6.,q*2.,r),7.,d,.5); li+=k*mix(vec3(1.,.30,.09),vec3(1.,.66,.34),min(1.,k)); }
  if(m==5){ float s5=steps(clamp(dot(N,vec3(-.30,-.55,.78))*.55+.5,0.,1.),4.,d,.4); alb=mix(vec3(1.,.40,.11),vec3(1.,.80,.48),s5); li=vec3(1.38); }
  if(m==7&&alb.r>alb.b*2.4&&abs(P.z)<900.&&uAt.z>30.){ float w0=uFlame.z-P.z; if(w0>1.05&&w0<1.45) li+=vec3(.10,.09,.10); }
  if(m==6){ alb=mix(edge_,uMid[1],.65)*1.05*(1.-.80*shut); }
`,
  sky: `{ vec2 q=(b-uEast.xy)/vec2(uEast.z,uEast.z*.42); q.y*=q.y<0.?.62:1.5; float e=steps(clamp(uEast.w/(1.+dot(q,q)*1.5),0.,1.),16.,d,.75); col+=HALO*e; }`,
  over: `
  { vec2 q=(a+.5-uAt.xy)/uAt.z; float rise=uShut.z, dim=mix(1.,.94,uShut.y), Fd=away(uFlame.xyz);
    edge_=mix(uOld[0],uFire[0],clamp(rise,0.,1.)); core_=mix(uOld[1],uFire[1],clamp(rise,0.,1.)); air_=mix(uOld[2],uFire[2],clamp(rise,0.,1.));
    float calm=mix(1.,uCalm.z,smoothstep(uCalm.x,uCalm.x+uCalm.y,a.x)); float near_=smoothstep(8.,26.,uAt.z); bool free=D>Fd-.12;
    vec4 G=vec4(texelFetch(tA,ivec2(a),0).a,texelFetch(tB,ivec2(a),0).a,texelFetch(tC,ivec2(a),0).a,0.); bool glass=C.a>.002;
    // the flame: a drop with a restless edge, in flat rings. A new colour climbs up from the wick
    float v=-q.y+.53, t=uTick, big=1.+.14*uShut.w; v/=big; float sway=(fl(vec2(v*1.5-t*.16,t*.05))-.5)*.62*max(0.,v)*.72, lick=(fl(vec2(q.x*4.+7.,v*2.4-t*.34))-.5);
    float wv=v<0.?0.:.300*pow(max(0.,sin(3.14159*pow(clamp(v/1.52,0.,1.),.62))),.86), x=abs(q.x/big-sway), body=v>0.&&v<1.52?1.-(x-lick*.12*smoothstep(.2,1.,v))/max(wv,.001):-1.;
    if(free&&!(near_<=0.)){ float up_=rise*1.95-v+.34*lick, climb=body>0.?smoothstep(-.06,.06,up_):steps(smoothstep(-.42,.30,up_),7.,d,.9); vec3 e2=mix(uOld[0],uFire[0],climb), c2=mix(uOld[1],uFire[1],climb);
      float r=length(vec2(q.x*1.12,q.y+.06)), room=glass?1.:0.; vec3 gN=vec3(G.x*2.-1.,G.y*2.-1.,0.); gN.z=sqrt(max(0.,1.-dot(gN.xy,gN.xy))); float hgt=G.z*5.;
      vec3 m2=mix(uMid[0],uMid[1],climb);
      if(glass){ // the air in the glass glows, darker towards its rim and under the hood where the soot is
        float soot=smoothstep(2.20,3.10,hgt+.60*(fl(vec2(q.x*5.,hgt*3.))-.5)), limb=pow(1.-gN.z,1.5), g2=1.10/(1.+r*r*1.75); g2*=(1.-.45*limb)*(1.-.66*soot); g2=steps(clamp(g2,0.,1.),11.,d,.40); col=mix(col,ramp(g2*.86,e2,m2,c2),.52+.44*g2); }
      if(body>0.){ float i=steps(clamp(pow(body,.80)*1.06+.12*lick,0.,1.),6.,d,.40), low=smoothstep(.30,.04,v)*(1.-smoothstep(.0,.55,body)); vec3 f=ramp(.50+.50*i*(1.-.30*smoothstep(.75,1.4,v)),e2,m2,c2); f=mix(f,mix(vec3(.07,.20,.95),e2,.18)*.85,low*.62); col=f; }
      if(glass){ // what the glass itself shows: the sky in the east, the flame a second time on its inner wall, scratches, a rim
        float wob=(fl(vec2(hgt*2.2,3.))-.5)*.10; float s1=step(abs(gN.x+wob-.67),.034)*step(1.30,hgt)*step(hgt,2.58)*step(.14,fract(hgt*1.31+.2)), s2=step(abs(gN.x+wob-.765),.012)*step(1.5,hgt)*step(hgt,2.3); col+=(s1*.30+s2*.22)*(HALO*1.1+SKY0*1.1+UP*2.+m2*.12);
        float s3=step(abs(gN.x-wob+.60),.030)*step(1.55,hgt)*step(hgt,2.75); col+=s3*m2*.42; float s4=step(abs(abs(gN.x)-.90),.026)*step(1.12,hgt)*step(hgt,2.7); col+=s4*mix(m2,c2,.4)*.46*dim;
        float rim=smoothstep(.86,1.,length(gN.xy)); col=mix(col,e2*.16+HALO*.10,steps(rim,3.,d,.5)*.62); }
    }
    // light in the air round it. Small and far it is a star
    float px=length((a+.5-uAt.xy)*vec2(1.,1.04)), R=clamp(uAt.z*1.35,7.,58.), ring=px/R, hz=uFlame.w*(1.-.55*uShut.y)*.50/(1.+ring*ring*1.25)*smoothstep(6.4,.8,ring)*calm; if(uThru.x>.5) hz*=smoothstep(.6,5.,uAt.z); if(m==7) hz=0.; else if(glass) hz*=.25; else if(D<Fd-.2) hz*=.5;
    float k=steps(hz,30.,d,.75); haze_=k; if(k>.004) col+=air_*k*1.25; bool on_=m>=0||glass||(free&&body>0.);
    if(near_<1.){ float s=(1.-near_); float c0=step(px,1.1+uAt.z*.42)*s; float arm=max(step(abs(a.x+.5-uAt.x),.6)*step(abs(a.y+.5-uAt.y),2.5+uAt.z*.8),step(abs(a.y+.5-uAt.y),.6)*step(abs(a.x+.5-uAt.x),2.5+uAt.z*.8)); col=mix(col,core_*1.35,max(c0,arm*.55*s)); if(px<1.2) col=mix(col,vec3(1.5,1.35,1.1),s); if(max(c0,arm)*s>.3) on_=true; }
    for(int i=0;i<14;i++){ vec4 s=uSpark[i]; if(s.z<=0.) continue; vec2 e=abs(a+.5-s.xy); float o=max(e.x,e.y); if(o<.6){ col=mix(col,mix(uFire[1],uOld[1],s.w)*1.45,step(d*.8,s.z)); on_=true; } else if(o<1.6&&min(e.x,e.y)<.6&&s.z>.6) col+=mix(uFire[0],uOld[0],s.w)*.30*s.z*calm; }
    { bool glass_=C.a>.002; // behind the words the picture keeps its breath: the same colours, hardly an edge
      float q2=smoothstep(uCalm.x-(m==7||glass_?14.:48.),uCalm.x+uCalm.y,a.x); vec3 bg=mix(SKY1*1.05+SKY0*.10,AIR*.55,smoothstep(190.,330.,a.y)); bg=mix(bg,DEEP*2.4+AIR*.12,smoothstep(330.,450.,a.y)); al=uThru.x<.5||on_?1.:steps(smoothstep(uThru.y+uThru.z,uThru.y,b.y),16.,d,1.); lay(col,al,bg,steps(q2,8.,d,.9)*mix(.70,.82,smoothstep(300.,350.,a.y))*uThru.w); }
    float out_=smoothstep(uCalm.w,uCalm.w+40.,a.y)*.93; lay(col,al,DEEP,steps(out_*uThru.w,8.,d,.8));
    /* by itself, without the valley behind it, the place grows out of its own light */ if(uThru.x<.5){ vec2 e_=max(uAt.xy-uOff,uOff+uRes-uAt.xy); al=steps(clamp((uVeil*1.45-length(a+.5-uAt.xy)/length(e_))/.4,0.,1.),16.,d,1.); }
  }`,
  end: `if(uThru.x>.5){ float q=(1.-al)*min(1.,haze_*1.2); frag+=vec4(pow(air_,vec3(1./2.2))*q,q*.6); }`,
};

/* the ground is painted point by point: snow with soft tongues instead of white triangles, a trodden path, and the soot and the wear of the lantern */
export const PAINT = [`uniform vec3 uFloor; float bay4(){ ivec2 i=ivec2(gl_FragCoord.xy)&3; const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (B[i.y*4+i.x]+.5)/16.; }
float fb3(vec3 p){ return n3(p)*.55+n3(p*2.1+7.)*.29+n3(p*4.3+3.)*.16; }`, `
  if(m!=7&&m!=6){ float e=min(min((W.z-uFloor.x)*.9,(W.y-uFloor.y)*.25),(uFloor.z-length(W.xy))*.34)+(n3(W*.8)-.5)*.9; if(e<bay4()) discard; }
  if(id==2){ float side=11.*sin(W.y/62.)*clamp((-W.y-14.)/70.,0.,1.), u=abs(W.x-side+2.2*(fb3(W*.10)-.5)*2.), r=length(W.xy), s=fb3(vec3(W.xy*.11,2.))+.35*(fb3(vec3(W.xy*.42,9.))-.5); vec3 e=c;
    float path=smoothstep(3.6,3.0,u); bool snow=N.z>.70&&s>(r<9.?.60:.50)+.10*path&&r>2.6; if(snow){ m=1; c=vec3(.585,.685,.860)*(.94+.10*n3(W*1.7)); if(s<(r<9.?.60:.50)+.10*path+.018) c*=.80; } else { m=path>.5?2:0; float g=exp2(floor(log2(uLens.x/(max(1.,vFar)*7.))+.5)), n=n3(W*g*vec3(1.,1.,2.)); c=mix(vec3(.140,.128,.150),vec3(.205,.166,.140),path)*(n<.38?.74:n>.66?1.22:1.); } }
  if(m==7){ float z=W.z, a=atan(W.y,W.x); float n=fb3(vec3(W.xy*2.6,z*2.6)), soot=smoothstep(3.62,4.5,z+.5*(n-.5))*.62+smoothstep(.10,.0,z)*.4; bool brass=c.r>c.b*1.9; float worn=n3(vec3(W.xy*9.,z*9.)); if(brass){ if(n>.60) c=mix(c,vec3(.10,.17,.13),.55); if(worn>.70) c*=1.45; } else { if(n<.36) c=mix(c,vec3(.150,.065,.032),.62); if(worn>.735) c*=1.55; if(n3(vec3(a*30.,z*2.,1.))>.80&&n>.5) c*=1.35; } c*=1.-soot; }
`] as const;
