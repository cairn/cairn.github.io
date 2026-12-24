import { AMBER, blend, clamp, mix, World, type Box, type RGB } from "../../world/engine";
import { HOURS, hourAt } from "../../world/hours";
import { robot9 } from "../../world/robot/robot9";
import type { Fire as Flame, Hour, Place } from "../../world/types";
import { STORY, comes } from "../../data/story";
import { MAP, Solid, blank, solidParts, type SolidPlace } from "../solid/solid";
import { LIGHTS, PAINT } from "./shader";
import meta from "./meta.json"; import far from "./far.webp"; import lantern from "./lantern.bin?url"; import land from "./land.bin?url";

const COL = 330, ROW = 300, F = 672, PITCH = 4;
export const FIRE: Place = {
  size: MAP, camera: { kind: "eye", focal: F, col: COL, row: ROW, eye: 0, stand: 1, pitch: PITCH }, maps: [blank, blank, blank], robot: robot9, lantern: false, hour: HOURS.violet, key: [.80, -.50, .22], air: [80, 560],
  far: { src: far, kind: "data", size: meta.far as [number, number], y: 118, speed: 1, repeat: true, ranges: [[1, .7, .62], [.8, 1.2, .34], [.6, .8, .1]] },
  sky: { row: 262, rise: 250, floor: 236 }, clouds: { banks: 3, row: 262, gap: 15, from: 220, speed: .8 }, grain: .8, sink: 30, uniforms: ["uFlame", "uMid", "uAt", "uShut", "uOld", "uCalm", "uEast", "uSpark", "uJewel", "uLight"], glsl: LIGHTS,
};
/** the good moment at which the page rests when it tells no story */
export const REST = STORY.fire.rest / STORY.fire.long;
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

const STONES: SolidPlace = { meshes: [lantern, land], grain: 7, line: .34, edge: 1.42, paintTop: PAINT[0], paint: PAINT[1] };
/** what the graphics chip has to learn for it (see world/warm.ts) */
export const parts = solidParts(FIRE, STONES);
export class FireWorld extends Solid {
  /** where the scroll wants to be, and where the picture is */ private aim: number; private p: number; private old: Flame; private rise = 9; private shut: number; private closing: boolean; private flare = 0; private sparks: Spark[] = []; private zone: Box = { x: 0, y: 0, w: 1, h: 1 }; private near = 9.4; private words = 0; private next: string | null = null; private hex: string; private mid: RGB; private wasMid: RGB; private seed = 7;
  constructor(canvas: HTMLCanvasElement, still: boolean, colour: string, local: boolean, p: number) { super(canvas, FIRE, STONES, still); this.aim = this.p = p; this.hex = colour; this.mid = this.wasMid = tone(colour); this.fire = this.old = flame(colour); this.closing = local; this.shut = local ? 1 : 0; this.sunPower = 1; this.pivot = 3.42; this.place(); }

  // ---------------------------------------------------------------- what the page says
  /** 0 the lantern is a star far down the ridge, about .34 it stands before you, then you go round it while the names pass, 1 the sky gets light */
  scroll(p: number) { this.aim = clamp(p, 0, 1); if (this.still || !this.ready) { this.p = this.aim; this.place(); this.redraw(); } this.wake(); }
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
  /** everything that follows from the position and nothing else */
  private place() {
    this.veil = this.still ? 1 : ease(part(comes("fire", this.p * STORY.fire.long), .36, .94)); const p = this.p, t = part(p, 0, .34), c = ease(this.shut), late = ease(part(p, .82, 1)), go = 1 - (1 - t) ** 1.55, D = Math.exp(mix(Math.log(620), Math.log(this.near), go)) * (1 + .46 * c * go) * (1 + .10 * late), round = part(p, .20, .92);
    this.turn = (-.34 * Math.exp(-(D - this.near) / 30) + .66 * ease(round)); const lift = Math.tan(((PITCH + mix(3.4, 0, clamp(go * 1.15, 0, 1)) + 2.6 * c * go + 2.2 * late) * Math.PI) / 180); this.cam = [0, -D, HEART[2] + D * lift];
    this.parts[2][2] = .17 * (1 - c); this.parts[3][2] = .15 * (1 - c); this.parts[4][2] = .17 * (1 - c); this.parts[4][3] = .09 + .30 * c;
    const h = p < .30 ? blend(HOURS_[0], HOURS_[1], ease(p / .30)) : p < .75 ? blend(HOURS_[1], HOURS_[2], (p - .30) / .45) : blend(HOURS_[2], HOURS_[3], (p - .75) / .25); this.hour = c ? shade(h, 1 - .42 * c * go) : h; this.sunward = [.80, .50, .22]; if (this.home) this.view(this.home.x, this.home.y + Math.round(17 * c * go));
  }
  /** the lantern goes round, so the sky behind it does too */
  protected step(dt: number, ticked: boolean) {
    let busy = false; if (this.still) return false; const d = this.aim - this.p; if (d) { this.p = Math.abs(d) < .0002 ? this.aim : this.p + d * (1 - Math.exp(-dt / .085)); busy = true; }
    const s = this.closing ? 1 : 0; if (this.shut !== s) { this.shut = clamp(this.shut + Math.sign(s - this.shut) * dt / .95, 0, 1); busy = true; }
    if (this.rise < 1.6) { /* when the names go by quickly the flame keeps up with them */ this.rise += dt * (this.next ? 7 : 1.75); busy = true; if (this.rise > .50 && this.next) this.light(this.next); } if (this.flare > 0) { this.flare = Math.max(0, this.flare - dt * 1.3); busy = true; }
    if (busy) this.place(); if (ticked && this.shut < .4 && F / Math.abs(this.cam[1]) > 14 && this.tick % 5 === 0) this.spark(false);
    if (this.sparks.length) { for (const q of this.sparks) { q.age += dt; q.x += (q.vx + Math.sin(q.age * 5 + q.life * 9) * .25) * dt; q.y += q.vy * dt; q.z += q.vz * dt; } this.sparks = this.sparks.filter((q) => q.age < q.life); }
    return busy;
  }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** sparks leave through the slots of the hood while the lantern is open: something goes out into the world. Shut, nothing leaves it */
  private spark(burst: boolean) { if (this.sparks.length > 13) return; const a = this.rnd() * 6.28, inside = burst && this.shut > .5; if (inside) return; this.sparks.push({ x: Math.cos(a) * .9, y: Math.sin(a) * .9, z: 3.85 + (burst ? -.5 : 0), vx: .35 + this.rnd() * .55, vy: (this.rnd() - .5) * .4, vz: .8 + this.rnd() * 1.1, age: 0, life: 1.4 + this.rnd() * 1.8 }); }

  protected rest() { return { x: this.off.x, y: this.off.y }; }
  protected look() { return ""; }
  protected uniforms() {
    const gl = this.gl, u = this.u, f = this.here([HEART[0], HEART[1], HEART[2] + .02]), q = this.spot(HEART), px = F / q[2], c = ease(this.shut), t = this.tick, beat = this.still ? 1 : 1 + .05 * Math.sin(t * 1.7) + .04 * Math.sin(t * .73 + 1) + .22 * Math.sin(Math.min(1, this.flare) * Math.PI);
    gl.uniform4f(u.uFlame, f[0], f[1], f[2], beat); gl.uniform4f(u.uAt, q[0], q[1], px, this.turn); gl.uniform4f(u.uShut, mix(1.5, -.70, c) , c, this.rise, this.flare); gl.uniform3fv(u.uMid, [...this.wasMid, ...this.mid]); gl.uniform3fv(u.uOld, [...this.old.edge, ...this.old.core, ...this.old.air]);
    gl.uniform4f(u.uCalm, this.off.x + this.words - 6, 44, .22, this.off.y + (this.words > 9e3 ? this.zone.y + this.zone.h - 20 : 2000)); gl.uniform4f(u.uEast, COL + 78, 258, 132, mix(.10, .85, part(this.p, .1, 1)) * (1 - .5 * c));
    const s = new Float32Array(56); this.sparks.forEach((k, i) => { if (i > 13) return; const w = this.spot([k.x, k.y, k.z]); s.set([w[0], w[1], Math.min(1, (k.life - k.age) * 1.6) * Math.min(1, k.age * 6), 0], i * 4); }); gl.uniform4fv(u.uSpark, s);
    const land_ = this.meshes[1], g = new Float32Array(40), l = new Float32Array(24); land_.gems.slice(0, 10).forEach(([x, y, z, h, v], i) => g.set([...this.here([x, y, z]), v ? h : -h], i * 4)); land_.caps.slice(0, 6).forEach(([x, y, z, k], i) => l.set([...this.here([x, y - .3 * k, z]), k * .62], i * 4)); gl.uniform4fv(u.uJewel, g); gl.uniform4fv(u.uLight, l);
  }
  /** the still pictures: far away and near, for a wide and for a high window */
  portrait(n: number) { const tall = n > 1, [w, h, zone] = tall ? [819, 1320, { x: 0, y: 0, w: 819, h: 480 }] as const : [1536, 960, { x: 0, y: 0, w: 565, h: 900 }] as const; (this as { still: boolean }).still = true; this.p = this.aim = n % 2 ? REST : 0; this.frame(w, h, zone, [], []); const { x, y } = this.off; return { x, y, w: this.grid.w, h: this.grid.h, src: this.photograph(x, y, this.grid.w, this.grid.h) }; }
  /** which of them is nearest to where the visitor is */
  nearest(list: { x: number; y: number; w: number; h: number }[]) { const n = (this.words > 9e3 ? 2 : 0) + (this.aim > .13 ? 1 : 0); return { n, box: list[n] }; }
}
void World;
