import { World, clamp, pixels, type Box, type Piece } from "../../world/engine";
import { HOURS, hourAt } from "../../world/hours";
import { Robot } from "../../world/robot/actor";
import { robot3 } from "../../world/robot/robot3";
import { robot9 } from "../../world/robot/robot9";
import type { Place } from "../../world/types";
import { MELT, SEAM } from "../seams";
import meta from "./meta.json";
import nearA from "./near-a.webp"; import nearB from "./near-b.webp"; import nearC from "./near-c.webp"; import far from "./far.webp"; import cairnA from "./cairn-a.webp"; import cairnB from "./cairn-b.webp"; import cairnC from "./cairn-c.webp";

/* The first screen, on the shared engine, and the climb that the scroll makes of it.
   At position 0 the camera rests. Then it rises: the stones near by sink away faster than those far off, and what they had covered comes to light
   (it lies below the main picture in the same maps). Three cards by distance: nearer than 18.5 m, up to 34 m, and the mountainside. */
export type Pose = "stand" | "read" | "dig";
export type Mood = "calm" | "busy" | "glad";
/** The robot, his cairn, his lantern and his heap of stones, in picture pixels. The page gives this box a zone and nothing leaves it. */
export const FIGURE: Box = { x: 518, y: 110, w: 175, h: 156 };
const HAND = { x: 619, y: 146 }, HOME = { stand: { x: 530, y: 111 }, read: { x: 518, y: 115 }, dig: { x: 527, y: 112 } };
/** the lantern is never nearer to his face than when he carries it himself */ const NEAR = 24, FACE = { stand: [583, 162], read: [592, 165], dig: [603, 163] };
/** the visitor has the lantern while the first screen stands. From here on, some 200 pixels down, it is back in his hand */ const LENT = .11;
/** all he may ever cover, in picture pixels */ const HIM = { x: 512, y: 96, w: 142, h: 176 };
const KEY: Record<Pose, "a" | "b" | "c"> = { stand: "a", read: "b", dig: "c" };
export const PLACES = meta.cairns.length;

/* ---------- the climb */
const TALL = 410, UNDER = meta.under, SPLIT = [4 / 18.5 * 65535, 4 / 34 * 65535], CARD = meta.cairns.map((c) => (c.D < 18.5 ? 0 : c.D < 34 ? 1 : 2));
/** how fast each card moves when the camera rises: near, middle, mountainside, and the far mountain with the sky */
const SPEED = [1, .62, .28, .05];
/** and how far it sinks, in windows, when the trail comes */ const GONE = [1.25, 1.15, 1.05, .06];
const ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); }, part = (p: number, a: number, b: number) => clamp((p - a) / (b - a), 0, 1);
/** when each cairn on the path is stacked, and how long that takes, as scroll positions */
const WHEN = [-1, .02, .09, .165, .235, .30, .36], LASTS = .085;
/** the way to the summit on the far mountain, from below, in pixels of far.webp */
const TOP = [[716, 92], [700, 82], [688, 88], [676, 76], [690, 66], [680, 56], [668, 48], [676, 38], [669, 30], [672, 20]] as const, FAR = TOP.length, PEAK = 672;
/** where he hops up the path, far away and small: column, row, distance. He comes out from behind the blue crystals */
const STEPS = [[666, 200, 40.5], [700, 181, 38.4], [731, 174, 39.2], [734, 158, 47.5], [731, 148, 51], [738, 138, 55]] as const, SET_OFF = .67, THERE = .96;
/** when something happens, for the page */
export const CLIMB = { cairns: WHEN.map((t) => t + LASTS), summit: .80, end: 1 };

export const LANTERN: Place = {
  size: [900, UNDER.rows[0]], camera: { kind: "eye", focal: 1184, col: 450, row: 170, eye: 1.2, stand: 16 }, maps: [nearA, nearB, nearC], far: { src: far, kind: "picture", size: [900, 410], speed: 1 }, robot: robot3, hour: HOURS.deep, key: [-.60, -.30, .74], air: [20, 95],
  gems: [[752, 250, 17.2, 1.35, 1], [402, 284, 14.6, .78, 0], [672, 186, 36, 1.5, 0], [783, 160, 46, 2.3, 1], [560, 196, 32, .8, 1], [842, 300, 11.5, .9, 0], [236, 300, 13.4, .8, 1]],
  lamps: 1, glows: meta.cairns.map((c) => [c.cap[0], c.cap[1], c.D, Math.max(5, c.w * .30)]),
  sky: { row: 152, rise: 330, floor: 150 }, river: { x: 676, y: 30, dx: .80, dy: .60, width: 58 }, clouds: { banks: 3, row: 162, gap: 18, from: 96 }, snow: .55,
  uniforms: ["uMove", "uMelt", "uFarL", "uRidge"],
  glsl: {
    top: `uniform vec2 uMove[4]; uniform vec4 uMelt; uniform vec3 uFarL[${FAR}]; uniform float uRidge;
vec4 lampNow, stoneNow[${PLACES}]; vec3 farNow; vec2 gS=vec2(0.); bool deep_=false;
vec3 at0(vec2 p,float D){ return at(p,D); }
float shade0(vec3 P,vec3 L,float d){ return deep_?1.:shade(P,L,d); }
/* a light belongs to its card. Seen from another card it has moved */
void lights(){ lampNow=uLamp; if(gS!=vec2(0.)){ float D=away(uLamp.xyz); lampNow.xyz=at(pic(uLamp.xyz,D)+gS-.5,D); }
  const int CARD[${PLACES}]=int[${PLACES}](${CARD.join()}); for(int i=0;i<${PLACES};i++){ stoneNow[i]=uStone[i]; vec2 e=gS-uMove[CARD[i]]; if(e!=vec2(0.)&&uStone[i].w>0.){ float D=away(uStone[i].xyz); stoneNow[i].xyz=at(pic(uStone[i].xyz,D)+e-.5,D); } } }
#define at(p,D) at0((p)+gS,D)
#define dist(p) dec(C.rg)
#define shade(P,L,d) shade0(P,L,d)
#define uLamp lampNow
#define uStone stoneNow
#define uFarOff farNow`,
    /* which card is seen here, and which of its pixels. The render ends at its top row: the last rocks get a broken ridge instead of a flat cut */
    cut: `vec2 whole=g+uOff; a=whole; float fold=a.y>${TALL - 1}.?${2 * (TALL - 1)}.-a.y:a.y; b=vec2(g.x+uSkyOff.x,fold)+uMove[3]; farNow=vec3(uOff.x+uMove[3].x,fold-g.y+uMove[3].y,0.); /* below its last row the ground goes on as in a mirror. Only the stones do: a lantern is there once */ under=0.; C=vec4(0.);
    for(int k=0;k<3;k++){ vec2 n=whole+uMove[k]; float below=max(0.,n.y-${TALL - 1}.); if(n.y>${TALL - 1}.) n.y=${2 * (TALL - 1)}.-n.y; if(n.x<0.||n.x>=W) continue; if(k==0) under=below;
      if(n.x>740.&&n.y<44.-uRidge){ float u=n.x/17.; float r=mix(h1(vec2(floor(u),4.)),h1(vec2(floor(u)+1.,4.)),fract(u)), u2=n.x/7.; r=r*24.+mix(h1(vec2(floor(u2),9.)),h1(vec2(floor(u2)+1.,9.)),fract(u2))*7.+3.; if(n.y<r-uRidge) continue; }
      if(n.y>=0.){ vec4 c=texelFetch(tC,ivec2(n),0); float v=c.r*65280.+c.g*255.; if(v>0.&&(k==0?v>=${SPLIT[0].toFixed(1)}:k==1?v<${SPLIT[0].toFixed(1)}&&v>=${SPLIT[1].toFixed(1)}:v<${SPLIT[1].toFixed(1)})){ C=c; t_=n; gS=n-a; break; } }
      if(k>0){ float r0=k==1?${UNDER.mid[0]}.:${UNDER.back[0]}., r1=k==1?${UNDER.mid[1]}.:${UNDER.back[1]}., o=k==1?${UNDER.mid[2]}.:${UNDER.back[2]}.; if(n.y>=r0&&n.y<r1){ vec2 m_=vec2(n.x,n.y-r0+o); vec4 c=texelFetch(tC,ivec2(m_),0); if(c.r+c.g>0.){ C=c; t_=m_; gS=n-a; deep_=n.y>=0.; break; } } } }
    /* between the last stones of one card and the first of the next one there is the same dark, not a stripe of cloud */ if(C.r+C.g==0.&&uMove[1].y<0.&&whole.y+uMove[1].y>=${UNDER.mid[1]}.){ C=vec4(34./255.,34./255.,0.,1.); deep_=true; gS=uMove[1]; t_=vec2(0.); }
    lights();`,
    fade: `if(deep_&&hit==0){ float y=a.y+gS.y, D_=dec(C.rg), k=D_<34.&&y>160.&&gS.y==uMove[1].y?smoothstep(${UNDER.mid[1] - 46}.,${UNDER.mid[1] - 8}.,y+5.*vn(vec2(whole.x*.05,1.))):smoothstep(${UNDER.back[1] - 60}.,${UNDER.back[1] - 8}.,y+5.*vn(vec2(whole.x*.05,3.))); col=mix(col,uHour[12],steps(k,10.,d,.9)); }`,
    over: `
    if(C.r+C.g==0.){ vec2 e=vec2(g.x+uFarOff.x,g.y+uFarOff.y); vec3 add=vec3(0.); for(int i=0;i<${FAR};i++){ vec3 L=uFarL[i]; if(L.z<=0.) continue; float big=i==${FAR - 1}?2.6:1.; vec2 q=e-L.xy; if(abs(q.x)>18.*big||abs(q.y)>18.*big) continue; float r=length(q-.5)/big; add+=L.z*vec3(1.,.42,.12)*.50/(1.+r*r*.20)*smoothstep(17.,5.,r); if(q.x>=0.&&q.x<2.&&q.y>=0.&&q.y<2.) add+=vec3(.95,.70,.36)*L.z; } float k=max(add.r,add.g); if(k>.004) col+=add/k*steps(k,14.,d,.8); }
    ${MELT}`,
  },
};

export class Lantern extends World {
  private pose: Pose = "stand"; private next: Pose = "stand"; private hop = 0; private mood: Mood = "calm"; private blink = 0; private nextBlink = 30; private breath = 0;
  /** how far the page is scrolled, followed softly, and where it wants to be */ p = 0; private aim = 0; private move = new Float32Array(8); private rise = 0;
  /** 0 to 1: the camera goes on up, and everything sinks out of the picture, because the trail comes */ private away = 0; private leave = 0;
  /** he, far up on the path */ private small = new Robot(robot9); private smallArt: Record<"colour" | "facing" | "lantern", ImageData> | null = null; private free = 0; private under = 0;
  private stage: number[]; private fall: { k: number; j: number; y: number; v: number } | null = null; private cairn!: Piece["maps"];
  constructor(canvas: HTMLCanvasElement, still: boolean, lit: number) { super(canvas, LANTERN, still); this.off = { x: 280, y: 9 }; Object.assign(this.lamp, HAND, { D: 15.2 }); this.stage = Array.from({ length: PLACES }, (_, i) => (i < lit ? 4 : 0)); this.glow = this.stage.map((s) => (s === 4 ? 1 : 0)); }
  protected async load() { this.cairn = (await Promise.all([cairnA, cairnB, cairnC].map(pixels))) as Piece["maps"]; const [colour, facing, lantern] = (await Promise.all([robot9.colour, robot9.facing, robot9.lantern].map(pixels))) as ImageData[]; this.smallArt = { colour, facing, lantern }; }

  framing(w: number, h: number, zone: Box) {
    const dpr = window.devicePixelRatio || 1, W = this.mw; let s = World.scaleFor(zone, FIGURE);
    /* the picture is 900 wide: never show past its edge. Below, where only a margin is left to see, it folds back */
    if (w > 900) s = Math.min(s, Math.max(1, Math.floor((h / 265) * dpr)) / dpr); const need = w / W; if (s < need) s = Math.ceil(need * dpr) / dpr;
    const gw = Math.ceil(w / s), x = w > 900 ? FIGURE.x - Math.round(zone.x / s) : 582 - Math.round(gw / 2); return { scale: s, off: { x: clamp(x, 0, Math.max(0, W - gw)), y: FIGURE.y + FIGURE.h - Math.round((zone.y + zone.h) / s) } };
  }
  /** beside the picture everything on the left belongs to the words: the light does not go between them. A bar across the whole window hides no stars, only its words do */
  frame(w: number, h: number, zone: Box, keep: Box[], quiet: Box[]) {
    const bar = keep.filter((k) => k.w > w * .8 && k.y - this.beyond.up < 40), rest = keep.filter((k) => !bar.includes(k)), [title, words, work] = rest; let all = keep; /* in a tall window the words lie over the summit: it comes down below them */ const S = this.framing(w, h, zone); this.under = w <= 900 && words ? (words.y + words.h) / S.scale + S.off.y + 36 - TOP[FAR - 1][1] : 0; this.free = w > 900 && title ? (title.x + title.w) / World.scaleFor(zone, FIGURE) : 0;
    if (rest.length === 3 && (w > 900 || work.y < zone.y + 40)) all = [...bar, title, { x: 0, y: words.y, w: words.w + words.x, h: work.y - words.y }, { x: 0, y: words.y, w: work.x + work.w, h: h - words.y }];
    super.frame(w, h, zone, all, quiet.filter((q) => !(q.w > w * .8 && q.y - this.beyond.up < 40))); this.camera(); this.carry_();
  }
  /** after the window has changed the lantern is in his hand again, wherever that is now */
  private carry_() { if (!this.want && this.rise) Object.assign(this.lamp, this.rest()); }
  // ---------------------------------------------------------------- the climb
  /** the page was scrolled to p, 0 to 1. The camera follows softly, forwards and backwards */
  follow(p: number, leave = 0) { if (this.still) return; this.aim = clamp(p, 0, 1); this.leave = leave; if (this.want && this.aim > LENT) this.want = null; if (!this.ready) { this.p = this.aim; this.away = leave; this.camera(); } if (this.p !== this.aim || this.away !== leave) this.wake(); }
  /** a picture of position p at once, for the still picture and for tests */
  stand(p: number) { this.p = this.aim = clamp(p, 0, 1); const before = [this.move[0], this.move[1]]; this.camera(); this.carry(before); for (let k = 0; k < PLACES; k++) this.glow[k] = this.built(k) === 4 ? 1 : 0; this.redraw(); }
  /** everything the camera does follows from p */
  private camera() {
    const t = ease((this.p - .05) / .95), out = ease(this.away), full = this.off.y + this.grid.h - 110 + 34, room = clamp(this.mw - 3 - this.off.x - this.grid.w, 0, 400), want = clamp(PEAK - this.off.x - Math.max(this.grid.w * (this.grid.w < 300 ? .56 : .655), this.free + 14), 0, 130), T = Math.min(46, room * .3), Y = Math.min(want, room - T);
    this.rise = full * t; SPEED.forEach((v, k) => { this.move[k * 2] = Math.round((Y + T * v) * t); this.move[k * 2 + 1] = -Math.round((k === 3 ? t * clamp(Math.max(full * v, this.under), 0, 84) : this.rise * v) + this.grid.h * GONE[k] * out); }); this.hour = this.p > .5 ? hourAt(ease((this.p - .5) / .5)) : HOURS.deep;
  }
  /** the lantern in his hand goes down with him, without a delay */
  private carry(before: number[]) { if (this.want) return; const dx = before[0] - this.move[0], dy = before[1] - this.move[1]; if (dx || dy) { this.lamp.x += dx; this.lamp.y += dy; this.lamp.vs += clamp(dx * 2.4, -9, 9); } }
  /** how many stones lie on cairn k: what the visitor built, or what the scroll built, whichever is more */
  private built(k: number) { return Math.max(this.stage[k], k ? Math.floor(part(this.p, WHEN[k], WHEN[k] + LASTS) * 4 + .001) : 0); }
  /** the stone that the scroll lets fall on cairn k, and its height */
  private falling_(k: number) { if (!k || this.stage[k] === 4) return null; const u = part(this.p, WHEN[k], WHEN[k] + LASTS) * 4, j = Math.floor(u), f = u - j; if (j >= 4 || f <= 0 || j < this.stage[k]) return null; return { j, y: -26 * Math.max(.35, meta.cairns[k].w / 46) * (1 - Math.min(1, f / .82) ** 2) }; }
  protected uniforms() {
    const g = this.gl, u = this.u, m = this.move, p = this.p, n = part(p, .47, CLIMB.summit) * (FAR - 1); g.uniform2fv(u.uMove, m); g.uniform4f(u.uMelt, ...SEAM.trail, ease((p - .74) / .26)); g.uniform1f(u.uRidge, this.rise * .7);
    g.uniform3fv(u.uFarL, TOP.flatMap(([x, y], i) => { const s = i === FAR - 1 ? part(p, CLIMB.summit - .02, CLIMB.summit + .05) * 1.5 : clamp(n - i, 0, 1) * .85; return [x, y, s * (this.still ? 1 : .92 + .12 * Math.sin(this.tick * .31 + i * 2.3))]; }));
    const b = this.bulbs[0]; g.uniform3f(u.uBulbAt, b.x - m[4], b.y - m[5], b.size ?? 8);
    if (this.rise) g.uniform3fv(u.uStoneAt, LANTERN.glows!.flatMap(([x, y, , s], i) => [x - m[CARD[i] * 2], y - m[CARD[i] * 2 + 1], s])); else g.uniform3fv(u.uStoneAt, LANTERN.glows!.flatMap(([x, y, , s]) => [x, y, s]));
  }
  /** the small one on the path: everything follows from p */
  private hiker() {
    const r = this.small, on = this.p > SET_OFF && !!this.smallArt; if (!on) { this.bulbs = [{ x: 0, y: 0, D: 40, colour: [1, .56, .2], power: 0, size: 8 }]; return false; }
    const n = STEPS.length - 1, q = part(this.p, SET_OFF, THERE) * n, i = Math.min(n - 1, Math.floor(q)), h = clamp((q - i - .12) / .76, 0, 1), A = STEPS[i], Z = STEPS[i + 1], fly = h > 0 && h < 1, e = h >= 1 ? 1 : h;
    Object.assign(r, { x: A[0] + (Z[0] - A[0]) * e, y: A[1] + (Z[1] - A[1]) * e, D: A[2] + (Z[2] - A[2]) * e, pose: !fly ? "a" : h < .16 ? "c0" : h < .34 ? "c1" : h < .66 ? "c2" : h < .88 ? "c3" : "c4", lift: fly ? Math.round(4 * h * (1 - h) * 7) : 0, idle: !fly, mood: this.p > CLIMB.summit ? "glad" : "calm", gaze: this.p > CLIMB.summit ? [0, -1] : [1, 0], flip: false });
    const f = r.fist(), L = robot9.lamp; this.bulbs = [{ x: (f?.x ?? r.x) + L.x, y: (f?.y ?? r.y - 20) + L.y, D: r.D - 1.6, colour: [1, .56, .2], power: .72, reach: 2.1, size: 9 }]; return true;
  }
  private drawHiker() {
    const r = this.small, art = this.smallArt; if (!art || !this.hiker()) return; const me = this as unknown as { art: unknown; def: Place }, mine = me.art, def = me.def; r.tick(this.tick); this.contact(r.x, r.y - 1, 9, 2, .5); me.art = art; me.def = { ...def, robot: robot9 };
    /* his face is drawn dot by dot: not where a crystal or a rock stands before it */ const near = Math.round((4 / (r.D - 1)) * 65535), dot = this.dot; this.dot = (x, y, c) => { const o = (y * this.def.size[0] + x) * 4, V = this.live[2]; if (V[o] * 256 + V[o + 1] <= near) dot.call(this, x, y, c); };
    r.draw(this); this.dot = dot; me.art = mine; me.def = def;
    const f = r.fist(), l = art.lantern; if (!f) return; const W = this.def.size[0], V = this.live, iv = Math.round((4 / (r.D - .6)) * 65535); this.touch(f.x, f.y, l.width, l.height);
    for (let y = 0; y < l.height; y++) for (let x = 0; x < l.width; x++) { const o = (y * l.width + x) * 4; if (!l.data[o + 3]) continue; const X = f.x + x, Y = f.y + y, p = (Y * W + X) * 4; if (V[2][p] * 256 + V[2][p + 1] > iv * 1.04) continue; const u = l.data[o + 2], glass = y > l.height * .36 && y < l.height * .82 && ((l.data[o] > 70 && l.data[o] > u * 1.8) || l.data[o] > 190); this.dot(X, Y, [l.data[o], l.data[o + 1], u]); if (!glass) V[2][p + 2] = (31 << 3) | 7; V[2][p] = iv >> 8; V[2][p + 1] = iv & 255; }
  }
  distance(x: number, y: number) { if (!this.rise) return super.distance(x, Math.min(y, TALL - 1)); const m = this.move; for (let k = 0; k < 2; k++) { const v = super.distance(x + m[k * 2], clamp(y + m[k * 2 + 1], 0, TALL - 1)); if (v < (k ? 34 : 18.5) && (k || v > 0)) return v; } return super.distance(x + m[4], clamp(y + m[5], 0, TALL - 1)); }

  hold(p: { x: number; y: number } | null) { super.hold(this.aim > LENT ? null : p); }
  protected allowed(p: { x: number; y: number }) { return super.allowed(this.apart(super.allowed(p))); }
  /** out of his face, straight away from its middle */
  protected apart(p: { x: number; y: number }) {
    const L = robot3.lamp, [fx, fy] = FACE[this.next], cx = p.x + this.move[0] + L.w / 2 - fx, cy = p.y + this.move[1] + L.h / 2 - fy, far = (k: number) => Math.hypot(Math.max(Math.abs(cx + cx * k) - L.w / 2 - 11, 0), Math.max(Math.abs(cy + cy * k) - L.h / 2 - 7, 0)); if (far(0) >= NEAR) return p;
    const long = Math.hypot(cx, cy), ux = long ? cx / long : 1, uy = long ? cy / long : 0; let r = long; while (r < 120 && (long ? far(r / long - 1) : r - 24.5) < NEAR) r += .5; return { x: p.x + ux * (r - long), y: p.y + uy * (r - long) };
  }
  setPose(p: Pose, mood: Mood = "calm") { this.mood = mood; if (p !== this.next) { this.next = p; this.hop = this.still ? 0 : 1; if (this.still) this.pose = p; } this.redraw(); }
  /** put stone j (0 to 3) on cairn k */
  place(k: number, j: number) { if (this.still) { this.stage[k] = j + 1; if (j === 3) this.glow[k] = 1; } else { if (this.fall) { this.stage[this.fall.k] = this.fall.j + 1; this.fall = null; } this.fall = { k, j, y: -26 * Math.max(.35, meta.cairns[k].w / 46), v: 0 }; } this.redraw(); }
  /** what the visitor has built so far, to keep it when the world goes away and comes back */
  get work() { return [...this.stage]; } set work(s: number[]) { this.stage = [...s]; this.glow = s.map((v, k) => (v === 4 || this.built(k) === 4 ? 1 : 0)); this.redraw(); }
  clear(k: number) { this.fall = null; this.stage[k] = 0; this.glow[k] = 0; this.redraw(); }

  protected rest() { const X = this.move[0], Y = this.move[1]; return this.next === "stand" ? { x: HAND.x - X, y: HAND.y + this.breath - Y } : this.off.x + this.grid.w > 727 ? { x: 699 - X, y: 206 - Y } : { x: 617 - X, y: 213 - Y }; }
  protected inHand() { return !this.want && this.next === "stand" && Math.abs(this.lamp.x + this.move[0] - HAND.x) + Math.abs(this.lamp.y + this.move[1] - HAND.y) < 3; }
  protected reach(fx: number, fy: number) { const X = fx + this.move[0], Y = fy + this.move[1]; return X > 500 && X < 728 && Y > 100 && (!this.rise || !this.want) ? 14.9 : clamp(this.distance(fx, fy + 14) * .955 - .5, 9.5, 58); }

  protected step(dt: number, ticked: boolean) {
    let busy = false;
    if (this.p !== this.aim || this.away !== this.leave) { const before = [this.move[0], this.move[1]], soft = (v: number, to: number) => (Math.abs(to - v) < .0004 || !dt ? to : v + (to - v) * (1 - Math.exp(-dt / .12))); this.p = soft(this.p, this.aim); this.away = soft(this.away, this.leave); this.camera(); this.carry(before); busy = true; }
    if (this.hop > 0) { const before = this.hop; this.hop = Math.max(0, this.hop - dt / .34); if (before > .5 && this.hop <= .5) this.pose = this.next; busy = true; }
    if (ticked) { this.breath = Math.sin(this.tick / 12 * 1.9) > .1 ? 1 : 0; if (this.tick >= this.nextBlink) { this.blink = this.tick + 2; this.nextBlink = this.tick + 26 + Math.floor(Math.random() * 40); } }
    /* a stone falls, touches, and is still */
    if (this.fall) { const d = this.fall; d.v += 620 * dt; d.y += d.v * dt; if (d.y >= 0) { if (d.v > 95) { d.v *= -.22; d.y = 0; } else { this.stage[d.k] = d.j + 1; this.fall = null; } } busy = true; }
    for (let i = 0; i < PLACES; i++) { const g = this.built(i) === 4 ? 1 : 0; if (g && this.glow[i] < .1 && this.stage[i] !== 4 && !this.still) this.glow[i] = 1.8; if (this.glow[i] !== g) { this.glow[i] = this.still ? g : Math.abs(g - this.glow[i]) < .02 ? g : this.glow[i] + (g - this.glow[i]) * (1 - Math.exp(-dt * 4.5)); busy = true; } }
    return busy;
  }
  private eyes() { const dx = this.lamp.x + this.move[0] + 13 - 583, dy = this.lamp.y + this.move[1] + 34 - 162; return { look: [clamp(Math.round(dx / 34), -2, 2), clamp(Math.round(dy / 38), -1, 1)], shut: this.tick < this.blink && this.mood !== "glad", lift: this.hop > 0 ? Math.round(Math.sin(this.hop * Math.PI) * 9) : 0 }; }
  protected look() { const e = this.eyes(); return [this.pose, e.lift, this.pose === "dig" ? this.tick % 6 < 3 : this.breath, e.look, e.shut, this.mood, this.stage, this.fall && Math.round(this.fall.y), this.p > 0 && meta.cairns.map((_, k) => { const f = this.falling_(k); return `${this.built(k)}${f ? Math.round(f.y) : ""}`; }), this.hiker() && this.small.key(this.tick), this.below()].join(); }
  protected cast() {
    const [A0, A1, A2] = this.cairn.map((i) => i.data), cairn = (k: number) => {
      const c = meta.cairns[k], n = this.built(k), d = this.fall?.k === k ? this.fall : this.falling_(k), V = this.live, W = this.mw, w = this.cairn[0].width; if (!n && !d) return; if (k < 4) this.contact(c.cap[0], c.y + c.h - 2, c.w * .62, Math.max(2, c.w * .13), .45);
      const lay = (st: number, only: number, dy: number) => { this.touch(c.x, c.y + dy, c.w, c.h); for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const s = ((c.v + y) * w + st * c.w + x) * 4, q = A2; if (!q[s] && !q[s + 1]) continue; const e = q[s + 2], j = (e >> 3) & 3; if (only >= 0 && j !== only) continue; const Y = c.y + y + dy; if (Y < 0) continue; const o = (Y * W + c.x + x) * 4, iv = q[s] * 256 + q[s + 1], fr = V[2][o] * 256 + V[2][o + 1]; if (fr > iv * (k > 2 ? 1.6 : 1.03)) continue; for (let i = 0; i < 3; i++) { V[0][o + i] = A0[s + i]; V[1][o + i] = A1[s + i]; } V[2][o] = q[s]; V[2][o + 1] = q[s + 1]; V[2][o + 2] = (((e >> 5) * 4 + 3) << 3) | (e & 7); } };
      if (n) lay(n - 1, -1, 0); if (d) lay(d.j, d.j, Math.round(d.y));
    };
    for (let k = PLACES - 1; k > 1; k--) cairn(k); this.drawHiker();
    if (!this.below()) { this.touch(HIM.x, HIM.y, HIM.w, HIM.h); /* he is the largest thing in the picture: drawn anew only when he himself has changed */
      const key = this.himself(); if (key && key === this.himKey) this.patch(false); else { this.himself_(); this.himKey = key; if (key) this.patch(true); } }
    cairn(1); cairn(0);
  }
  /** he has sunk out of the window */
  private below() { return HIM.y + this.rise > this.off.y + this.grid.h + 30; }
  /** everything that changes how he looks. Empty while the small one is in front of the same rock */
  private himself() { return this.p > SET_OFF && this.small.x < HIM.x + HIM.w + 14 ? "" : JSON.stringify([this.eyes(), this.pose, this.mood, this.pose === "dig" ? this.tick % 6 < 3 : this.breath]); }
  private himKey = ""; private him: Uint8Array[] = [];
  private patch(keep: boolean) { const W = this.def.size[0], n = HIM.w * 4; if (keep && !this.him.length) this.him = this.live.map(() => new Uint8Array(n * HIM.h)); this.live.forEach((V, k) => { for (let y = 0; y < HIM.h; y++) { const o = ((HIM.y + y) * W + HIM.x) * 4; if (keep) this.him[k].set(V.subarray(o, o + n), y * n); else V.set(this.him[k].subarray(y * n, y * n + n), o); } }); }
  private himself_() {
    const { look, shut, lift } = this.eyes(); this.contact(583, 262, 58, 7, .5); this.sprite("p", HOME.read.x, HOME.read.y, 16.5, { thick: .7 });
    const p = this.pose, home = HOME[p], b = p === "dig" ? 0 : this.breath, bob = p === "dig" ? (this.tick % 6 < 3 ? 0 : 1) : 0;
    if (p === "stand") this.contact(578, 261, 36, 5, .4);
    this.sprite(KEY[p], home.x, home.y - lift - bob, 16, { cut: p === "stand" ? 101 : p === "read" ? 100 : 0, drop: b });
    /* the face is drawn fresh each time: two plus signs and a smile */
    const [f0, f1, f2, f3] = robot3.face[KEY[p]], cx = home.x + Math.round((f0 + f2) / 2), cy = home.y - lift - bob + b + Math.round((f1 + f3) / 2), half = 8, dot = (x: number, y: number) => this.dot(x, y);
    const lx = p === "read" ? 1 : look[0], ly = p === "read" ? 1 : look[1];
    for (const s of [-1, 1]) { const ex = cx + s * half + lx, ey = cy - 3 + ly; if (shut) { for (let i = -3; i < 3; i++) dot(ex + i, ey); } else if (this.mood === "glad") { for (const [i, j] of [[-3, 1], [-3, 0], [-2, 0], [-2, -1], [-1, -1], [-1, -2], [0, -2], [0, -1], [1, -1], [1, 0], [2, 0], [2, 1]]) dot(ex + i, ey + j); } else for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) if (i === -1 || i === 0 || j === -1 || j === 0) dot(ex + i, ey + j); }
    const mw = p === "read" ? 3 : 5; for (let i = -mw; i < mw; i++) dot(cx + i + lx, cy + 7 + ly); for (const s of [-1, 1]) { const e = s < 0 ? -mw - 1 : mw; dot(cx + e + lx, cy + 6 + ly); dot(cx + e + s + lx, cy + 5 + ly); dot(cx + e + lx, cy + 5 + ly); if (this.mood === "glad") for (let i = -mw + 1; i < mw - 1; i++) dot(cx + i + lx, cy + 8 + ly); }
  }
}
