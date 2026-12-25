import { AMBER, blend, clamp, mix, World, type Box, type RGB } from "../../world/engine";
import { HOURS, hourAt } from "../../world/hours";
import { robot9 } from "../../world/robot/robot9";
import type { Fire as Flame, Hour, Place } from "../../world/types";
import { STORY, comes } from "../../data/story";
import { LANDED, METRE, TURNED, flight, type Eye } from "../flight";
import { MAP, Solid, blank, solidParts, type SolidPlace } from "../solid/solid";
import { LIGHTS, PAINT } from "./shader";
import meta from "./meta.json"; import far from "./far.webp"; import lantern from "./lantern.bin?url"; import land from "./land.bin?url";

const COL = 330, ROW = 300, F = 672, PITCH = 4;
export const FIRE: Place = {
  size: MAP, camera: { kind: "eye", focal: F, col: COL, row: ROW, eye: 0, stand: 1, pitch: PITCH, free: true }, maps: [blank, blank, blank], robot: robot9, lantern: false, hour: HOURS.violet, key: [.80, -.50, .22], air: [80, 560],
  far: { src: far, kind: "data", size: meta.far as [number, number], y: 118, speed: 1, repeat: true, ranges: [[1, .7, .62], [.8, 1.2, .34], [.6, .8, .1]] },
  sky: { row: 262, rise: 250, floor: 236 }, clouds: { banks: 3, row: 262, gap: 15, from: 220, speed: .8 }, grain: .8, sink: 30, uniforms: ["uFlame", "uMid", "uAt", "uShut", "uOld", "uCalm", "uEast", "uSpark", "uJewel", "uLight", "uShift", "uThru"], glsl: LIGHTS,
};
/** the way through this place in windows. Up to `late` the flight has the picture to itself; from there on everything the lantern does goes by `own` windows */
const LONG = STORY.fire.long, LATE = .16, OWN = LONG - LATE, RAD = Math.PI / 180;
/** the good moment at which the page rests when it tells no story */
export const REST = STORY.fire.rest / STORY.fire.long;
/** down to this row the sky is the fire's own. At first that is the horizon, and at the end of the flight all of it */
const edge = (w: number) => mix(268, 460, ease(part(w, .80, STORY.fire.over - .02)));
/** the flame inside the lantern, and the lantern from foot to cap */
const HEART: RGB = [0, 0, 1.86], TALL = 4.7;
const shade = (h: Hour, k: number): Hour => ({ ...dim(h, k), stars: h.stars + (1 - k) * .9, halo: h.halo.map((v) => v * k) as RGB });
const dim = (h: Hour, k: number): Hour => ({ ...h, sky: h.sky.map((c) => c.map((v) => v * k) as RGB), cloud: h.cloud.map((c) => c.map((v) => v * k) as RGB), air: h.air.map((v) => v * k) as RGB, far: h.far.map((v) => v * k) as RGB });
/** the hour goes on with the scroll: first violet, where the valley ended, then a breath of rose */
const HOURS_ = [dim(blend(HOURS.darkest, hourAt(3.8), .62), .8), dim(hourAt(3.8), .34), dim(hourAt(4.15), .42), dim(hourAt(4.5), .43)];
const ease = (t: number) => t * t * (3 - 2 * t), part = (p: number, a: number, b: number) => clamp((p - a) / (b - a), 0, 1);
const lin = (hex: string): RGB => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2) as RGB; };
/** three tones of one flame from one colour: where the light ends, where it is strong, how it hangs in the air */
export function flame(hex: string): Flame {
  if (hex.toLowerCase() === "#ffb547") return AMBER; const c = lin(hex), top = Math.max(...c), q = c.map((v) => v / top) as RGB, low = Math.min(...q), deep = q.map((v) => (v - low * .72) / (1 - low * .72)) as RGB;
  return { edge: deep.map((v, i) => clamp(v ** 1.35 * .92 + q[i] * .04, 0, 1)) as RGB, core: q.map((v) => .30 + .70 * v ** .62) as RGB, air: deep.map((v) => v ** 1.15 * .85 + .04) as RGB };
}
const tone = (hex: string): RGB => { const c = lin(hex), t = Math.max(...c), l = Math.min(...c); return c.map((v) => ((v - l * .5) / (t - l * .5))) as RGB; };
type Spark = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number };

const STONES: SolidPlace = { meshes: [lantern, land], grain: 7, line: .34, edge: 1.42, paintTop: PAINT[0], paint: PAINT[1], uniforms: ["uFloor"] };
/** what the graphics chip has to learn for it (see world/warm.ts) */
export const parts = solidParts(FIRE, STONES);
export class FireWorld extends Solid {
  /** where the scroll wants to be, and where the picture is */ private aim: number; private p: number; private old: Flame; private rise = 9; private shut: number; private closing: boolean; private flare = 0; private sparks: Spark[] = []; private zone: Box = { x: 0, y: 0, w: 1, h: 1 }; private near = 9.4; /** the valley is behind this picture, and seen through it */ private thru = false; /** columns and rows by which the sky lies elsewhere than at the end of the flight */ private shift = [0, 0]; private words = 0; private next: string | null = null; private hex: string; private mid: RGB; private wasMid: RGB; private seed = 7;
  constructor(canvas: HTMLCanvasElement, still: boolean, colour: string, local: boolean, p: number) { super(canvas, FIRE, STONES, still); this.aim = this.p = p; this.hex = colour; this.mid = this.wasMid = tone(colour); this.fire = this.old = flame(colour); this.closing = local; this.shut = local ? 1 : 0; this.sunPower = 1; this.pivot = 3.42; this.place(); }

  // ---------------------------------------------------------------- what the page says
  /** 0 the lantern is a star on a rock in the valley, about .37 it stands before you, then you go round it while the names pass, 1 the sky gets light */
  scroll(p: number) { this.aim = clamp(p, 0, 1); if (!this.still && p > 0) flight.go(this.aim * LONG); if (this.still || !this.ready) { this.p = this.aim; this.place(); this.redraw(); } this.wake(); }
  /** another flame. It climbs up from the wick, and what it lights follows. While one is still climbing the next one waits a moment */
  colour(hex: string) { if (hex === (this.next ?? this.hex)) { return; } if (this.still || !this.ready) { this.hex = hex; this.next = null; this.fire = this.old = flame(hex); this.mid = this.wasMid = tone(hex); this.rise = 9; this.redraw(); return; } if (this.rise < .50) this.next = hex; else this.light(hex); this.wake(); }
  private light(hex: string) { this.old = this.fire; this.wasMid = this.mid; this.hex = hex; this.fire = flame(hex); this.mid = tone(hex); this.rise = -.06; this.flare = 1; this.next = null; for (let i = 0; i < 5; i++) this.spark(true); }
  local(on: boolean) { this.closing = on; if (this.still || !this.ready) { this.shut = on ? 1 : 0; this.place(); this.redraw(); } this.wake(); }

  // ---------------------------------------------------------------- the eye
  heart() { const q = this.spot(HEART); return { x: (q[0] - this.off.x) * this.scale, y: (q[1] - this.off.y) * this.scale }; }
  framing(w: number, h: number, zone: Box) {
    const dpr = window.devicePixelRatio || 1, css = w < 600 ? 2 : w < 1700 ? 3 : w < 2200 ? 4 : 5, least = Math.max(w / 690, (h - this.beyond.up - this.beyond.down) / 460); let s = Math.max(1, Math.round(css * dpr)) / dpr; while (s < least) s += 1 / dpr; this.zone = { x: zone.x / s, y: zone.y / s, w: zone.w / s, h: zone.h / s }; const z = this.zone, tall = zone.h > zone.w * 1.05;
    /* as large as the box is wide, and cropped by the edges of the window: beside the words by the left and the upper one, above them by the upper one */
    const px = tall ? Math.min((z.w * 1.02) / 2.72, (z.h * 1.12) / TALL) : Math.min((z.h * 1.34) / TALL, (z.w * .80) / 2.72); this.near = F / px; this.words = tall ? z.x + z.w : 1e4; const cx = tall ? z.x + z.w - px * 1.47 : z.x + z.w / 2, foot = z.y + z.h * (tall ? .965 : .93), row = foot - px * 1.80;
    return { scale: s, off: { x: Math.round(COL - cx), y: Math.round(ROW - row) } };
  }
  frame(w: number, h: number, zone: Box, keep: Box[], quiet: Box[]) { super.frame(w, h, zone, keep, quiet); this.home = { ...this.off }; this.place(); }
  private home: { x: number; y: number } | null = null;
  /** where the eye stands when this place is by itself, at `p` of its own way: how far away, how much higher than the flame, how far the world is turned */
  private round(p: number) {
    const c = ease(this.shut), late = ease(part(p, .82, 1)), go = 1 - (1 - part(p, 0, .34)) ** 1.55, D = Math.exp(mix(Math.log(620), Math.log(this.near), go)) * (1 + .46 * c * go) * (1 + .10 * late);
    return { go, D, up: D * Math.tan((PITCH + mix(3.4, 0, clamp(go * 1.15, 0, 1)) + 2.6 * c * go + 2.2 * late) * RAD), turn: -.34 * Math.exp(-(D - this.near) / 30) + .66 * ease(part(p, .20, .92)) };
  }
  /** the first view of the lantern, for the flight that ends there */
  private landing = (): Eye => { const { D, up, turn } = this.round((LANDED - LATE) / OWN), yaw = turn + TURNED, S = this.scale, o = this.home ?? this.off; return { e: [-Math.sin(yaw) * D * METRE, -Math.cos(yaw) * D * METRE, up * METRE], yaw, pitch: PITCH * RAD, focal: F * S, x: (COL - o.x) * S, y: (ROW - o.y - Math.round(17 * ease(this.shut))) * S }; };
  private hides = (v: Eye) => !this.canvas.isConnected ? 0 : v.y - v.focal * Math.tan(v.pitch) + (edge(flight.w) - ROW + F * Math.tan(PITCH * RAD) - 2) * this.scale;
  /** everything that follows from the position and nothing else */
  private place() {
    const w = this.p * LONG, p = clamp((w - LATE) / OWN, 0, 1), c = ease(this.shut), { go, D, up, turn } = this.round(p); this.veil = this.still ? 1 : ease(part(comes("fire", w), .36, .94)); this.thru = false; this.shift = [0, 0]; if (!this.still) flight.shut = c;
    if (this.home) this.view(this.home.x, this.home.y + Math.round(17 * c * go)); const sun: RGB = [.80, .50, .22];
    if (this.still || !this.home || w >= LANDED) { this.cam = [0, -D, HEART[2] + up]; this.turn = turn; this.lens = { focal: F, col: COL, row: ROW, pitch: PITCH }; this.sunward = sun; }
    else { /* the flight: the same eye as the valley behind it */
      const end = this.landing(), v = flight.eye(null, end), S = this.scale, s = Math.sin(v.yaw), k = Math.cos(v.yaw), [x, y, z] = v.e.map((q) => q / METRE); this.thru = !!flight.from && w < STORY.fire.over; this.cam = [x * k - y * s, x * s + y * k, z + HEART[2]]; this.turn = v.yaw - TURNED; this.view(this.off.x, this.home.y + Math.round(17 * c));
      const L = (this.lens = { focal: v.focal / S, col: v.x / S + this.off.x, row: v.y / S + this.off.y, pitch: v.pitch / RAD }), a = v.yaw - end.yaw; this.sunward = [sun[0] * Math.cos(a) - sun[1] * Math.sin(a), sun[0] * Math.sin(a) + sun[1] * Math.cos(a), sun[2]];
      /* the sky hangs on the horizon, and goes aside when the eye turns */ this.shift = [Math.round(L.col - COL - L.focal * a), Math.round(L.row - L.focal * Math.tan(v.pitch) - ROW + F * Math.tan(PITCH * RAD))];
    }
    this.parts[2][2] = .17 * (1 - c); this.parts[3][2] = .15 * (1 - c); this.parts[4][2] = .17 * (1 - c); this.parts[4][3] = .09 + .30 * c;
    const h = p < .30 ? blend(HOURS_[0], HOURS_[1], ease(p / .30)) : p < .75 ? blend(HOURS_[1], HOURS_[2], (p - .30) / .45) : blend(HOURS_[2], HOURS_[3], (p - .75) / .25); this.hour = c ? shade(h, 1 - .42 * c * go) : h;
  }
  /** while the valley is behind: below this height, in front of this line and farther out than this its rock is seen instead of the ground of this place */
  protected mine(u: Record<string, WebGLUniformLocation | null>, gl: WebGL2RenderingContext) { const near = ease(part(this.p * LONG, .84, 1)); if (this.thru) gl.uniform3f(u.uFloor, mix(-2.4, -14, near), mix(-12.5, -26, near), mix(12.5, 26, near)); else gl.uniform3f(u.uFloor, -1e4, -1e4, 1e4); }
  protected sight() { return this.thru ? this.p.toFixed(4) : ""; }
  /** the lantern goes round, so the sky behind it does too */
  protected step(dt: number, ticked: boolean) {
    let busy = false; if (this.still) return false; flight.step(this.clock); /* the page is on the way already, but the picture is not: the lantern is still the lamp of the valley */ const early = flight.w < 0 && !!flight.from ? "hidden" : ""; if (this.canvas.style.visibility !== early) this.canvas.style.visibility = early; const at = clamp(flight.w / LONG, 0, 1); if (at !== this.p) { this.p = at; busy = true; }
    const s = this.closing ? 1 : 0; if (this.shut !== s) { this.shut = clamp(this.shut + Math.sign(s - this.shut) * dt / .95, 0, 1); busy = true; }
    if (this.rise < 1.6) { /* when the names go by quickly the flame keeps up with them */ this.rise += dt * (this.next ? 7 : 1.75); busy = true; if (this.rise > .50 && this.next) this.light(this.next); } if (this.flare > 0) { this.flare = Math.max(0, this.flare - dt * 1.3); busy = true; }
    if (busy) this.place(); if (ticked && this.shut < .4 && F / Math.abs(this.cam[1]) > 14 && this.tick % 5 === 0) this.spark(false);
    if (this.sparks.length) { for (const q of this.sparks) { q.age += dt; q.x += (q.vx + Math.sin(q.age * 5 + q.life * 9) * .25) * dt; q.y += q.vy * dt; q.z += q.vz * dt; } this.sparks = this.sparks.filter((q) => q.age < q.life); }
    return busy;
  }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** sparks leave through the slots of the hood while the lantern is open: something goes out into the world. Shut, nothing leaves it */
  private spark(burst: boolean) { if (this.sparks.length > 13) return; const a = this.rnd() * 6.28, inside = burst && this.shut > .5; if (inside) return; this.sparks.push({ x: Math.cos(a) * .9, y: Math.sin(a) * .9, z: 3.85 + (burst ? -.5 : 0), vx: .35 + this.rnd() * .55, vy: (this.rnd() - .5) * .4, vz: .8 + this.rnd() * 1.1, age: 0, life: 1.4 + this.rnd() * 1.8 }); }

  async start() { await super.start(); flight.to = this.landing; flight.hides = this.hides; }
  end() { if (flight.to === this.landing) flight.to = flight.hides = null; super.end(); }
  protected rest() { return { x: this.off.x, y: this.off.y }; }
  protected look() { return ""; }
  protected uniforms() {
    const gl = this.gl, u = this.u, f = this.here([HEART[0], HEART[1], HEART[2] + .02]), q = this.spot(HEART), px = this.lens.focal / q[2], c = ease(this.shut), t = this.tick, beat = this.still ? 1 : 1 + .05 * Math.sin(t * 1.7) + .04 * Math.sin(t * .73 + 1) + .22 * Math.sin(Math.min(1, this.flare) * Math.PI);
    gl.uniform4f(u.uFlame, f[0], f[1], f[2], beat); gl.uniform4f(u.uAt, q[0], q[1], px, this.turn); gl.uniform4f(u.uShut, mix(1.5, -.70, c) , c, this.rise, this.flare); gl.uniform3fv(u.uMid, [...this.wasMid, ...this.mid]); gl.uniform3fv(u.uOld, [...this.old.edge, ...this.old.core, ...this.old.air]);
    const w = this.still ? 9 : this.p * LONG, words = ease(part(w, .56, .98)); gl.uniform4f(u.uCalm, this.off.x + this.words - 6, 44, mix(1, .22, words), this.off.y + (this.words > 9e3 ? this.zone.y + this.zone.h - 20 : 2000)); gl.uniform4f(u.uEast, COL + 78, 258, 132, mix(.10, .85, part((this.p * LONG - LATE) / OWN, .1, 1)) * (1 - .5 * c));
    const [x, y] = this.shift; gl.uniform2f(u.uShift, x, y); gl.uniform3f(u.uFarOff, this.off.x - x, this.off.y - y - (FIRE.far!.y ?? 0), 0); gl.uniform4f(u.uThru, this.thru ? 1 : 0, edge(w), 26, words);
    const s = new Float32Array(56); this.sparks.forEach((k, i) => { if (i > 13) return; const w = this.spot([k.x, k.y, k.z]); s.set([w[0], w[1], Math.min(1, (k.life - k.age) * 1.6) * Math.min(1, k.age * 6), 0], i * 4); }); gl.uniform4fv(u.uSpark, s);
    const land_ = this.meshes[1], g = new Float32Array(40), l = new Float32Array(24); land_.gems.slice(0, 10).forEach(([x, y, z, h, v], i) => g.set([...this.here([x, y, z]), v ? h : -h], i * 4)); land_.caps.slice(0, 6).forEach(([x, y, z, k], i) => l.set([...this.here([x, y - .3 * k, z]), k * .62], i * 4)); gl.uniform4fv(u.uJewel, g); gl.uniform4fv(u.uLight, l);
  }
  /** the still pictures: far away and near, for a wide and for a high window */
  portrait(n: number) { const tall = n > 1, [w, h, zone] = tall ? [819, 1320, { x: 0, y: 0, w: 819, h: 480 }] as const : [1536, 960, { x: 0, y: 0, w: 565, h: 900 }] as const; (this as { still: boolean }).still = true; this.p = this.aim = n % 2 ? REST : LATE / LONG; this.frame(w, h, zone, [], []); const { x, y } = this.off; return { x, y, w: this.grid.w, h: this.grid.h, src: this.photograph(x, y, this.grid.w, this.grid.h) }; }
  /** which of them is nearest to where the visitor is */
  nearest(list: { x: number; y: number; w: number; h: number }[]) { const n = (this.words > 9e3 ? 2 : 0) + (this.aim * LONG > LATE + .44 ? 1 : 0); return { n, box: list[n] }; }
}
void World;
