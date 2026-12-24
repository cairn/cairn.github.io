import { World, parts } from "../../world/engine";
import type { Place, RGB } from "../../world/types";
import { STRIDE, mesh, type Mesh } from "./mesh";
import type { Part, Take } from "../../world/warm";
import blank from "./blank.webp";
export { blank };

/* Places whose camera or sun moves cannot use pictures that were rendered before. This class draws the stones themselves, triangle by triangle, into the three maps the engine reads
   (colour, facing, distance), one sample for each picture pixel, with the same grain and the same ink lines as the rendered pictures. From there on everything is the shared engine: its light, its dither, its steps.
   So every position of the camera is a true new picture in the one pixel grid, never an enlarged one. It is only done when the camera, the sun or a part has moved. */

/** picture of the maps: larger than any window in picture pixels. framing() has to keep the window inside */
export const MAP: [number, number] = [1024, 640];
export type SolidPlace = { meshes: string[]; /** size of the grain in pixels */ grain?: number; /** changes `c` (colour, linear) or `N` of a point: W is the place in the world, m its material, D the distance, id its object */ paint?: string; paintTop?: string; /** changes the finished maps: A colour, n facing, sun, ao of pixel `a` */ after?: string; afterTop?: string; uniforms?: string[]; /** how dark the ink is and how light the edges */ line?: number; edge?: number; /** rows and columns of the shadow picture of the sun. 0: the sun throws no shadow */ shadow?: number };
type Target = { fb: WebGLFramebuffer; tex: WebGLTexture[] };
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

const NOISE = `float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
const VERT = `#version 300 es
precision highp float; layout(location=0) in vec3 aAt; layout(location=1) in uvec2 aInfo; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aNor; layout(location=4) in float aSmooth;
uniform vec3 uLo,uSpan,uCam,uTurn; uniform vec2 uTilt; uniform vec4 uLens; uniform vec4 uPart[8]; uniform float uPivot;
out vec3 vW,vP,vN; out float vAo; flat out vec3 vC; flat out ivec3 vI; flat out float vFar;
vec3 oct(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
void main(){
  vec3 p=uLo+aAt*uSpan, n=oct(aNor); int part=int(aInfo.y>>4); vec4 q=uPart[part]; if(q.w!=0.){ float s=sin(q.w),c=cos(q.w); p.z-=uPivot; p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c); p.z+=uPivot; n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); } p+=q.xyz; vW=p;
  // the world turns round the place uTurn.xy says nothing about: x cos, y sin
  p.xy=vec2(p.x*uTurn.x-p.y*uTurn.y,p.x*uTurn.y+p.y*uTurn.x); n.xy=vec2(n.x*uTurn.x-n.y*uTurn.y,n.x*uTurn.y+n.y*uTurn.x); vN=n; vec3 v=p-uCam; vP=v;
  float D=v.y*uTilt.y-v.z*uTilt.x, u=v.y*uTilt.x+v.z*uTilt.y; vFar=D; vAo=float(aInfo.x)/15.; vC=aCol.rgb; vI=ivec3(int(aInfo.y&15u),int(aCol.a*255.+.5),int(aSmooth+.5));
  gl_Position=vec4((v.x*uLens.x+(uLens.y-${MAP[0] / 2}.)*D)/${MAP[0] / 2}.,((uLens.z-${MAP[1] / 2}.)*D-u*uLens.x)/${MAP[1] / 2}.,D*1.0003-1.0003,D);
}`;
const body = (o: SolidPlace) => `#version 300 es
precision highp float; precision highp int; in vec3 vW,vP,vN; in float vAo; flat in vec3 vC; flat in ivec3 vI; flat in float vFar;
uniform vec2 uTilt; uniform vec4 uLens; uniform vec4 uSunAt; uniform highp sampler2D uShade; uniform mat4 uSunM; uniform float uPass;
/* three pictures of 4 x 8 bits in ONE output: Chrome on Windows translates a shader with several outputs a second time at its first use, and the page stood still for half a second */
layout(location=0) out uvec4 oS; uint pk(vec4 v){ uvec4 q=uvec4(clamp(v,0.,1.)*255.+.5); return q.x|(q.y<<8)|(q.z<<16)|(q.w<<24); }
${NOISE}
${o.paintTop ?? ""}
void main(){
  int m=vI.x, id=vI.y; if((m==9)!=(uPass>.5)) discard; vec3 N=vI.z==1?normalize(vN):normalize(cross(dFdx(vP),dFdy(vP))); if(dot(N,vP)>0.) N=vI.z==1?normalize(N-vP*dot(N,vP)/dot(vP,vP)*1.02):-N;
  vec3 V=vec3(N.x,N.y*uTilt.y-N.z*uTilt.x,N.y*uTilt.x+N.z*uTilt.y); float D=vP.y*uTilt.y-vP.z*uTilt.x;
  if(m==9){ oS=uvec4(pk(vec4(V.x*.5+.5,V.z*.5+.5,clamp(vW.z*.2,.004,1.),1.)),0u,0u,0u); return; }
  vec3 c=pow(vC,vec3(2.2)), W=vW; float ao=vAo, rough=m==0?1.:m==1?.35:m==2?.8:0.;
  if(rough>0.){ float k=exp2(floor(log2(uLens.x/(max(1.,vFar)*${(o.grain ?? 8).toFixed(1)}))+.5)); vec3 q=W*k+float(id)*7.31; float n=n3(q)*.66+n3(q*2.03+9.)*.34; c*=n<.40?1.-.30*rough:n>.645?1.+.26*rough:1.; if(m!=1){ float e=abs(n3(q*.42+31.)*.7+n3(q*.95+3.)*.3-.5); if(e<.0085) c*=1.-.5*(m==0?1.:.7); } }
  ${o.paint ?? ""}
  float sun=max(0.,dot(N,uSunAt.xyz));
  ${o.shadow ? `if(sun>0.){ vec4 s=uSunM*vec4(vP+N*(.02+.0012*D),1.); s.xyz=s.xyz*.5+.5; if(s.x>0.&&s.y>0.&&s.x<1.&&s.y<1.&&s.z<1.&&texture(uShade,s.xy).r<s.z-.0008) sun=0.; }` : ""}
  int iv=int(clamp(4./D,0.,1.)*65535.+.5);
  oS=uvec4(pk(vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),float(id)/255.)),pk(vec4(V.x*.5+.5,V.z*.5+.5,sun*uSunAt.w,1.)),pk(vec4(float(iv>>8)/255.,float(iv&255)/255.,float((int(ao*31.+.5)<<3)|(m&7))/255.,1.)),0u);
}`;
const FULL = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const INK = (o: SolidPlace) => `#version 300 es
precision highp float; precision highp int; uniform highp usampler2D gS,gG; uniform sampler2D kA,kB,kC; uniform vec3 uSunAt3; uniform vec4 uLens; uniform vec2 uTilt; uniform float uTick;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oC;
vec4 un(uint v){ return vec4(uvec4(v,v>>8,v>>16,v>>24)&255u)/255.; }
float dec(vec2 c){ float v=(c.r*65280.+c.g*255.)/65535.; return v>0.?4./v:1e5; }
vec3 nor(vec4 b){ vec2 n=b.rg*2.-1.; return vec3(n,sqrt(max(0.,1.-dot(n,n)))); }
${NOISE}
${o.afterTop ?? ""}
void main(){
  ivec2 a=ivec2(gl_FragCoord.xy); uvec4 S=texelFetch(gS,a,0); vec4 A=un(S.r),B=un(S.g),C=un(S.b),G=un(texelFetch(gG,a,0).r); float D=dec(C.rg), k=1., sun=B.b; vec3 n=nor(B);
  const ivec2 E[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1)); float far4=0.; int m=int(C.b*255.+.5)&7;
  for(int i=0;i<4;i++){ uvec4 q=texelFetch(gS,a+E[i],0); float d=dec(un(q.b).rg); if(abs(un(q.r).a-A.a)>.002&&d<D-.006*D) k=${(o.line ?? .3).toFixed(3)}; far4=max(far4,d-D); }
  if(C.r+C.g>0.&&k==1.){ uvec4 b=texelFetch(gS,a+ivec2(0,1),0); vec3 q=nor(un(b.g)); if(abs(un(b.r).a-A.a)<.002&&dot(q,n)<.93&&n.y>q.y+.05) k=${(o.edge ?? 1.38).toFixed(3)}; else { b=texelFetch(gS,a+ivec2(1,0),0); q=nor(un(b.g)); if(abs(un(b.r).a-A.a)<.002&&dot(q,n)<.90&&n.y>q.y+.1) k=${(1 + ((o.edge ?? 1.38) - 1) * .6).toFixed(3)}; } }
  vec4 Z=texelFetch(kC,a,0); bool put=Z.r+Z.g>0.&&dec(Z.rg)<D; if(put){ A=texelFetch(kA,a,0); B=texelFetch(kB,a,0); C=Z; D=dec(C.rg); n=nor(B); k=1.; m=int(C.b*255.+.5)&7; sun=B.b; }
  A.rgb=clamp(pow(pow(A.rgb,vec3(2.2))*k,vec3(1./2.2)),0.,1.);
  ${o.after ?? ""}
  oA=vec4(A.rgb,G.r); oB=vec4(B.rg,sun,G.g); oC=vec4(C.rgb,G.a>.5?max(G.b,.004):0.);
}`;
const SUN = `#version 300 es
precision highp float; layout(location=0) in vec3 aAt; layout(location=1) in uvec2 aInfo; uniform vec3 uLo,uSpan,uCam,uTurn; uniform mat4 uSunM; uniform vec4 uPart[8];
void main(){ vec3 p=uLo+aAt*uSpan+uPart[int(aInfo.y>>4)].xyz; p.xy=vec2(p.x*uTurn.x-p.y*uTurn.y,p.x*uTurn.y+p.y*uTurn.x); gl_Position=uSunM*vec4(p-uCam,1.); }`;
/** a flat figure that turns to the sun, for the shadow of the robot */
const CARD = `#version 300 es
precision highp float; uniform mat4 uSunM; uniform vec3 uFoot,uSide; uniform vec4 uBox; out vec2 vT;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vT=q; vec3 p=uFoot+uSide*mix(uBox.x,uBox.y,q.x)+vec3(0,0,mix(uBox.z,uBox.w,q.y)); gl_Position=uSunM*vec4(p,1.); }`;
const CARDF = `#version 300 es
precision highp float; in vec2 vT; uniform sampler2D kC; uniform vec4 uCut; void main(){ vec4 c=texelFetch(kC,ivec2(uCut.xy+vec2(vT.x,1.-vT.y)*uCut.zw),0); if(c.r+c.g<=0.) discard; }`;

/** the programs of the stones, and how each one is used */
const programs = (o: SolidPlace): Part[] => { const takes: Take[] = [[3, "short", "part"], [2, "byte", "whole"], [4, "byte", "part"], [2, "int8", "part"], [1, "byte"]], shade = { colour: [], depth: true }; return [{ v: VERT, f: body(o), takes, into: { colour: ["RGBA32UI"], depth: true } }, { v: FULL, f: INK(o), into: { colour: ["RGBA8", "RGBA8", "RGBA8"] } }, ...(o.shadow ? [{ v: SUN, f: `#version 300 es\nvoid main(){}`, takes, into: shade }, { v: CARD, f: CARDF, into: shade, shape: "TRIANGLE_STRIP" as const }] : [])]; };
/** everything a place of this kind has to learn: the light first, then its stones */
export const solidParts = (def: Place, o: SolidPlace): Part[] => { const [stone, ...more] = programs(o); return [...parts(def), stone, { ...stone, into: { colour: ["R32UI"], depth: true } }, ...more]; };

const ZERO = new Uint32Array(4);

export abstract class Solid extends World {
  /** the eye: metres right, away, up. Everything the engine knows is counted from here: use here() */ cam: RGB = [0, -10, 2];
  /** the world turned round the middle, in radians */ turn = 0;
  /** towards the sun or moon, and how much of it there is */ sunward: RGB = [0, 0, 1]; sunPower = 1; /** middle and half size of what throws shadows */ shadeAt: { at: RGB; r: number } = { at: [0, 0, 0], r: 12 };
  /** moves of the parts: right, away, up, and leaning (parts turn round the height `pivot`) */ parts: number[][] = Array.from({ length: 8 }, () => [0, 0, 0, 0]); pivot = 0;
  /** figures that throw a shadow: their feet, and the box of the maps they are drawn in */ cards: { foot: RGB; x: number; y: number; w: number; h: number; mid: number; D: number }[] = [];
  protected meshes: Mesh[] = []; private vao: { a: WebGLVertexArrayObject; n: number; m: Mesh }[] = []; private g!: Target; private glassy!: Target; private out!: Target; private own!: WebGLTexture[]; private pBody!: Prog; private pInk!: Prog; private pSun?: Prog; private pCard?: Prog; private shade_?: Target; private main!: WebGLProgram; private none!: WebGLVertexArrayObject; private before = ""; private built = false;
  constructor(canvas: HTMLCanvasElement, def: Place, readonly solidDef: SolidPlace, still: boolean) { super(canvas, def, still); }
  protected async load() {
    /* the shaders are translated beside the page, while the stones are still on their way */
    const gl = this.gl, o = this.solidDef, both = ["uLo", "uSpan", "uCam", "uTurn", "uTilt", "uLens", "uPart", "uPivot", "uSunM", "uSunAt", "uShade", "uPass", "uTick", ...(o.uniforms ?? [])], side = gl.getExtension("KHR_parallel_shader_compile");
    const jobs = programs(o).map(({ v, f }, i) => this.begin(v, f, [both, ["gS", "gG", "kA", "kB", "kC", "uSunAt3", "uLens", "uTilt", "uTick", ...(o.uniforms ?? [])], both, ["uSunM", "uFoot", "uSide", "uBox", "uCut", "kC"]][i]));
    this.meshes = await Promise.all(solidOnce(o.meshes)); for (const j of jobs) while (side && !gl.isContextLost() && !gl.getProgramParameter(j.p, side.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16));
    if (gl.isContextLost()) throw new Error("context lost"); [this.pBody, this.pInk, this.pSun, this.pCard] = jobs.map((j) => j.done()) as [Prog, Prog, Prog?, Prog?];
  }

  /** from the world to what the engine counts in: the eye stands at 0 / -stand / eye */
  here(p: readonly number[]): RGB { const c = this.def.camera, s = Math.sin(this.turn), k = Math.cos(this.turn), e = c.kind === "eye" ? c.eye : 0; return [p[0] * k - p[1] * s - this.cam[0], p[0] * s + p[1] * k - this.cam[1] - c.stand, p[2] - this.cam[2] + e]; }
  /** from the world to the maps: column, row, distance */
  spot(p: readonly number[]): RGB { const c = this.def.camera; if (c.kind !== "eye") throw new Error("eye camera only"); const q = this.here(p), l = this.lens, t = (l.pitch * Math.PI) / 180, s = Math.sin(t), k = Math.cos(t), y = q[1] + c.stand, z = q[2] - c.eye, D = y * k - z * s, u = y * s + z * k; return [(q[0] / D) * l.focal + l.col, l.row - (u / D) * l.focal, D]; }
  /** set your own uniforms of paint and after */
  protected mine(_u: Prog["u"], _gl: WebGL2RenderingContext): void {}
  /** a text of everything that changes the stones besides the camera, the sun and the parts */
  protected sight(): string { return ""; }

  private begin(vs: string, fs: string, names: string[]): { p: WebGLProgram; done: () => Prog } { const gl = this.gl, p = gl.createProgram()!, s = ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([t, x]) => { const q = gl.createShader(t)!; gl.shaderSource(q, x); gl.compileShader(q); gl.attachShader(p, q); return q; }); gl.linkProgram(p); return { p, done: () => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(s.map((q) => gl.getShaderInfoLog(q)).join(" ") || "link"); return { p, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) }; } }; }
  private target(n: number, w: number, h: number, depth: WebGLRenderbuffer | null, format: number = this.gl.RGBA8): Target { const gl = this.gl, fb = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const tex = Array.from({ length: n }, (_, i) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); this.hard(); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; }); gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); return { fb, tex }; }
  private hard() { const gl = this.gl; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
  private build() {
    const gl = this.gl, o = this.solidDef; this.built = true; this.main = gl.getParameter(gl.CURRENT_PROGRAM); this.none = gl.getParameter(gl.VERTEX_ARRAY_BINDING); this.own = [0, 1, 2].map((i) => { gl.activeTexture(gl.TEXTURE0 + i); return gl.getParameter(gl.TEXTURE_BINDING_2D); });
    const depth = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, ...MAP); this.g = this.target(1, ...MAP, depth, gl.RGBA32UI); this.glassy = this.target(1, ...MAP, depth, gl.R32UI); this.out = this.target(3, ...MAP, null);
    if (o.shadow) { const fb = gl.createFramebuffer()!, t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, o.shadow, o.shadow); this.hard(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); this.shade_ = { fb, tex: [t] }; }
    for (const m of this.meshes) { const a = gl.createVertexArray()!; gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, STRIDE, 0); gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_BYTE, STRIDE, 6); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, STRIDE, 8); gl.vertexAttribPointer(3, 2, gl.BYTE, true, STRIDE, 12); gl.vertexAttribPointer(4, 1, gl.UNSIGNED_BYTE, false, STRIDE, 14); this.vao.push({ a, n: m.corners, m }); }
    this.meshes = this.meshes.map((m) => ({ ...m, data: m.data.subarray(0, 0) })); gl.bindVertexArray(this.none); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  protected compose(all: boolean) {
    const first = !this.built; if (first) this.build(); const gl = this.gl, key = [this.look(), this.sight(), ...this.cam.map((v) => v.toFixed(4)), this.turn.toFixed(4), ...Object.values(this.lens).map((v) => v.toFixed(3)), ...this.sunward.map((v) => v.toFixed(4)), this.sunPower.toFixed(3), this.off.x, this.off.y, this.grid.w, this.grid.h, this.parts.map((q) => q.map((v) => v.toFixed(3)))].join(); if (!all && key === this.before) return; this.before = key;
    this.own.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); super.compose(all); this.stones(); this.out.tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    if (first) gl.flush(); // a canvas nobody sees keeps its orders to itself: do the first, long one now, while the place is still a window away
  }
  /** the sun looks at the stones from far away: a box round shadeAt */
  private sunBox() { const L = norm(this.sunward), s = norm([L[1], -L[0], 0]), u: RGB = [s[1] * L[2] - s[2] * L[1], s[2] * L[0] - s[0] * L[2], s[0] * L[1] - s[1] * L[0]], c = this.here(this.shadeAt.at), cm = this.def.camera, e: RGB = [c[0], c[1] + cm.stand, c[2] - (cm.kind === "eye" ? cm.eye : 0)], r = this.shadeAt.r, row = (v: RGB, k: number) => [v[0] / k, v[1] / k, v[2] / k, -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) / k], X = row(s, r), Y = row(u, r), Z = row([-L[0], -L[1], -L[2]], r * 4); return { m: [X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0, X[3], Y[3], Z[3], 1], side: s }; }
  private stones() {
    const gl = this.gl, c = this.def.camera, l = this.lens, t = (l.pitch * Math.PI) / 180, [W, H] = MAP, o = this.solidDef, L = norm(this.sunward), box = this.sunBox(), F = l.focal, row = l.row, col = l.col;
    const set = (u: Prog["u"]) => { gl.uniform3f(u.uCam, ...this.cam); gl.uniform3f(u.uTurn, Math.cos(this.turn), Math.sin(this.turn), 0); gl.uniform2f(u.uTilt, Math.sin(t), Math.cos(t)); gl.uniform4f(u.uLens, F, col, row, 0); gl.uniform4fv(u.uPart, this.parts.flat()); gl.uniform1f(u.uPivot, this.pivot); gl.uniformMatrix4fv(u.uSunM, false, box.m); gl.uniform1f(u.uTick, this.tick); }, all = (u: Prog["u"]) => { for (const v of this.vao) { gl.bindVertexArray(v.a); gl.uniform3f(u.uLo, v.m.lo[0], v.m.lo[1], v.m.lo[2]); gl.uniform3f(u.uSpan, v.m.hi[0] - v.m.lo[0], v.m.hi[1] - v.m.lo[1], v.m.hi[2] - v.m.lo[2]); gl.drawArrays(gl.TRIANGLES, 0, v.n); } };
    const tex = (unit: number, t_: WebGLTexture, l: WebGLUniformLocation | null) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t_); gl.uniform1i(l, unit); };
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    if (this.pSun && this.shade_ && this.sunPower > 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade_.fb); gl.viewport(0, 0, o.shadow!, o.shadow!); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.pSun.p); set(this.pSun.u); all(this.pSun.u);
      if (this.cards.length) { gl.useProgram(this.pCard!.p); const u = this.pCard!.u; gl.bindVertexArray(this.none); gl.uniformMatrix4fv(u.uSunM, false, box.m); tex(10, this.own[2], u.kC); gl.uniform3f(u.uSide, ...norm([-L[1], L[0], 0].map((v) => (Math.abs(L[1]) > .05 ? v * -Math.sign(L[1]) * -1 : v)) as RGB)); for (const k of this.cards) { const q = this.here(k.foot), m = F / k.D; gl.uniform3f(u.uFoot, q[0], q[1] + c.stand, q[2] - (c.kind === "eye" ? c.eye : 0)); gl.uniform4f(u.uBox, -k.mid / m, (k.w - k.mid) / m, 0, k.h / m); gl.uniform4f(u.uCut, k.x, k.y, k.w, k.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    }
    gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, this.off.x - 2), Math.max(0, this.off.y - 2), this.grid.w + 4, this.grid.h + 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.g.fb); gl.clearBufferuiv(gl.COLOR, 0, ZERO); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.pBody.p); const u = this.pBody.u; set(u); gl.uniform4f(u.uSunAt, ...L, this.sunPower > 0 ? 1 : 0); if (this.shade_) tex(9, this.shade_.tex[0], u.uShade); this.mine(u, gl); gl.uniform1f(u.uPass, 0); all(u);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.glassy.fb); gl.clearBufferuiv(gl.COLOR, 0, ZERO); gl.uniform1f(u.uPass, 1); all(u);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.none); gl.bindFramebuffer(gl.FRAMEBUFFER, this.out.fb); gl.useProgram(this.pInk.p); const k = this.pInk.u; tex(6, this.g.tex[0], k.gS); tex(9, this.glassy.tex[0], k.gG); this.own.forEach((t_, i) => tex(10 + i, t_, k[["kA", "kB", "kC"][i]])); gl.uniform3f(k.uSunAt3, ...L); gl.uniform4f(k.uLens, F, col, row, 0); gl.uniform2f(k.uTilt, Math.sin(t), Math.cos(t)); gl.uniform1f(k.uTick, this.tick); this.mine(k, gl); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(this.main);
  }
}
export const norm = (v: readonly number[]): RGB => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** the files stay in memory: a place that is left and visited again does not load them twice */
const kept = new Map<string, Promise<Mesh>>(); const solidOnce = (src: string[]) => src.map((s) => { let m = kept.get(s); if (!m) { m = mesh(s); kept.set(s, m); m.catch(() => kept.delete(s)); } return m; });
