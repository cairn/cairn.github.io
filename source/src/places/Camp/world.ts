import { AMBER, World, clamp, mix, parts as partsOf, pixels, type Box, type Piece } from "../../world/engine";
import { hourAt } from "../../world/hours";
import { Robot } from "../../world/robot/actor";
import { robot9 } from "../../world/robot/robot9";
import type { Place } from "../../world/types";
import { CUT, LIT, OVER, SKY, TOP } from "./light";
import { TIMES } from "./timeline";
import { STORY, goes } from "../../data/story";
import meta from "./meta.json";
import a from "./a.webp"; import b from "./b.webp"; import c from "./c.webp"; import far from "./far.webp"; import faces from "./faces.webp"; import pa from "./pieces-a.webp"; import pb from "./pieces-b.webp"; import pc from "./pieces-c.webp";

const CAP = meta.stones[11];
/** what the place is made of. Everything here is built into its shader */
export const CAMP: Place = {
  size: meta.size as [number, number], camera: { kind: "eye", ...meta.camera }, maps: [a, b, c], robot: robot9, hour: hourAt(4), key: [.55, -.62, .34] /* SUN of the 3D scene, y turned round */, air: [17, 30],
  far: { src: far, kind: "data", size: meta.far as [number, number], y: 0, speed: .5, repeat: true, mist: 80, ranges: [[1, .9, .62], [.8, 1.0, .36], [.6, .8, .1]] }, gems: meta.gems, glows: [[CAP.x0 + CAP.w / 2, CAP.y0 + 2, 12.2, 5]],
  sky: { row: 152, rise: 210, floor: 92 }, clouds: { banks: 3, row: 166, gap: 15, from: 120, speed: .6 }, grain: .8, haze: .5, fire: AMBER, bias: .06, glsl: { top: TOP, cut: CUT, lit: LIT, sky: SKY, over: OVER }, lamps: 1, uniforms: ["uFresh", "uHearth", "uBlaze", "uFeel", "uWho", "uCalm"], extra: faces,
};
/** the part of the picture that has to lie in [data-figure]: the five faces, the fire, the cairn and the robot */
const BOX: Box = { x: 345, y: 178, w: 190, h: 112 }, MID = 440, [FX, FY, FD] = meta.fire[0], ease = (t: number) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); }, smooth = (p: number, q: number, v: number) => ease((v - p) / (q - p));

/** the moment at which everybody is there, for a page or a picture that stands still */ const FULL = STORY.team.stays[1] / STORY.team.long;
/** what the graphics chip has to learn for it (see world/warm.ts) */
export const parts = partsOf(CAMP);
export class CampWorld extends World {
  heart() { return { x: (FX - this.off.x) * this.scale, y: (FY - 6 - this.off.y) * this.scale }; }
  private T = TIMES; robot = new Robot(robot9); private bits!: Piece["maps"];
  /** where the page stands, and where the picture is on its way there */ private aim: number; private p: number;
  /** the visitor points at somebody: this plays on top of the scroll */ private asked: number | null = null; private askedNow = [0, 0, 0, 0, 0]; private over_ = 0;
  private faces_ = [0, 0, 0, 0, 0]; private lean = 0; private boxes = new Float32Array(32); private soft = 1700; private mid = MID;
  constructor(canvas: HTMLCanvasElement, still: boolean, p: number) { super(canvas, CAMP, still); this.aim = this.p = still ? FULL : p; this.pull = 60; Object.assign(this.robot, { pose: "b", flip: true, x: meta.sit[0], y: meta.sit[1] + 1, D: meta.sit[2] }); this.bulbs = [{ x: meta.door[0], y: meta.door[1] + 6, D: meta.door[2] - .15, power: .34, colour: [1, .55, .2], reach: .62, size: 0 }]; this.dress(); }

  // ---------------------------------------------------------------- what the page says
  /** the scroll: 0 to 1 */
  go(p: number) { if (this.still) return; this.aim = clamp(p, 0, 1); if (!this.ready) { this.p = this.aim; this.dress(); } this.wake(); }
  /** one of the five, or null: then the scroll decides again */
  who(n: number | null) { this.asked = n; if (this.still || !this.ready) { this.over_ = n === null ? 0 : 1; this.askedNow = this.askedNow.map((_, i) => (i === n ? 1 : .22)); this.dress(); } this.redraw(); }
  /** whose stone lies at a point of the section, in css pixels */
  whose(x: number, y: number) { const X = x / this.scale + this.off.x, Y = y / this.scale + this.off.y, n = meta.faces.findIndex(([l, t]) => X >= l - 1 && X < l + meta.face[0] + 2 && Y > t - 14 && Y < t + meta.face[1] + 3); return n < 0 ? null : n; }
  /** what the picture shows, for the tests: the same p gives the same words */
  state() { return [this.p.toFixed(4), this.faces_.map((v) => v.toFixed(3)), this.stones().map(([, , y]) => y), this.lean.toFixed(2), this.glow[0].toFixed(3), this.over_.toFixed(2)].join(); }

  // ---------------------------------------------------------------- the window
  framing(w: number, _h: number, zone: Box) { const s = Math.min(w >= 2200 ? 6 : w >= 1800 ? 5 : w >= 1200 ? 4 : w >= 700 ? 3 : 2, World.scaleFor(zone, BOX)); this.soft = w > 900 ? 1700 : 130; const wide = w > 900 ? 0 /* every name stands under its face */ : Math.round(clamp((zone.w / s - 215) / 2, 0, 20)); this.mid = MID + wide; return { scale: s, off: { x: Math.round(this.mid - (zone.x + zone.w / 2) / s), y: Math.round(BOX.y + BOX.h - (zone.y + zone.h) / s) } }; }
  frame(w: number, h: number, zone: Box, keep: Box[], quiet: Box[]) { super.frame(w, h, zone, keep, quiet); const S = this.scale; this.boxes.fill(0); keep.slice(0, 8).forEach((k, i) => this.boxes.set([k.x < 80 ? -999 : k.x / S, k.y - this.beyond.up < 130 ? -999 : k.y / S, k.x + k.w > w - 80 ? 9999 : (k.x + k.w) / S, k.y + k.h > h - this.beyond.down - 80 ? 9999 : (k.y + k.h) / S], i * 4)); this.home = { ...this.off }; this.rise(); this.anchor = this.mid - this.off.x; if (!this.ready) Object.assign(this.lamp, this.rest()); /* the lantern stands there from the first picture on, it does not fly in */ }

  private home: { x: number; y: number } | null = null;
  /** when the place goes, the eye rises out of the camp: rock and fire sink, the sky stays */
  private rise() { if (this.home) this.view(this.home.x, this.home.y - this.gone()); }
  private gone() { return Math.round(Math.min(this.grid.h * 1.3, this.grid.h * .4 + 200) * ease(goes("team", this.p * STORY.team.long) / .8)); }
  /** the dark ground behind the words goes with them: the upper one draws back upwards, the lower one sinks with the rock */
  private calm() { const r = this.gone(); return r ? this.boxes.map((v, i) => (i % 4 === 3 && this.boxes[i - 2] === -999 ? v - r : i % 4 === 1 && v !== -999 && this.boxes[i + 1] > this.boxes[i - 1] ? v + r : v)) : this.boxes; }

  // ---------------------------------------------------------------- time
  /** everything that follows from the place on the page */
  private dress() {
    this.rise(); const { p, T } = this, on = T.faces.map((s) => ease((p - s + .008) / T.run) /* a little ahead: the picture follows the page softly, the word does not */), all = smooth(T.all - .025, T.all + .008, p);
    this.faces_ = on.map((v, i) => mix(mix(v * mix(1, .46, on[i + 1] ?? 0), .92, all), this.askedNow[i], this.over_)); const f = this.faces_, sum = f.reduce((s, v) => s + v ** 4, 1e-4); this.lean = (f.reduce((s, v, i) => s + v ** 4 * (i - 2), 0) / sum) * 7.5;
    this.hour = hourAt(3.5 + 1.12 * smooth(.1, T.end + .1, p)); this.glow = [smooth(T.dozen - .01, T.dozen + .05, p)]; this.robot.mood = p > T.all ? "glad" : "calm";
  }
  protected step(dt: number, ticked: boolean) {
    if (ticked) this.robot.tick(this.tick); this.lamp.power = .48; if (this.still) return false; let busy = false; const d = this.aim - this.p; if (d) { this.p = Math.abs(d) < .0004 ? this.aim : this.p + d * (1 - Math.exp(-dt / .12)); busy = true; }
    const o = this.asked === null ? 0 : 1, k = 1 - Math.exp(-dt * 8); if (this.over_ !== o) { this.over_ = Math.abs(o - this.over_) < .01 ? o : mix(this.over_, o, k); busy = true; } if (o) this.askedNow = this.askedNow.map((v, i) => { const g = i === this.asked ? 1 : .22; if (v === g) return v; busy = true; return Math.abs(g - v) < .01 ? g : mix(v, g, k); });
    if (busy) this.dress(); return busy;
  }
  /** when each of the twelve stones falls, and how long that takes. The first four take their time */
  private when(i: number): [number, number] { const { T } = this, gap = (T.dozen - T.stone) / 16; return i < 4 ? [T.stone + i * gap * 1.7, gap * 1.8] : [T.stone + (6.8 + (i - 4) * 1.12) * gap, gap * 1.6]; }
  /** each stone falls from a hand's height and settles. [number, column, row] of those that are there */
  private stones() { const out: [number, number, number][] = []; meta.stones.forEach((s, i) => { const [at, run] = this.when(i), t = (this.p - at) / run; if (t <= 0) return; const u = Math.min(1, t), y = u < .7 ? -30 * (1 - (u / .7) ** 2) : -3 * Math.sin(((u - .7) / .3) * Math.PI); out.push([i, s.x0, s.y0 + Math.round(y)]); }); return out; }

  /** the stone that has just come to lie: column, row, how far its dust has flown 0 to 1, how brightly it still glows */
  private fresh(): number[] { let out = [0, 0, 0, 0]; meta.stones.forEach((s, i) => { const [at, run] = this.when(i), t = (this.p - at - run * .7) / (run * 1.1); if (t >= 0 && t < 1) out = [s.x0 + s.w / 2, s.y0 + s.h, t, (1 - t) * (i < 3 ? 1 : .7)]; }); return out; }

  // ---------------------------------------------------------------- who stands in the picture
  protected async load() { this.bits = (await Promise.all([pa, pb, pc].map(pixels))) as Piece["maps"]; }
  protected rest() { const L = robot9.lamp; return { x: Math.round(meta.lamp[0] - L.w / 2), y: Math.round(meta.lamp[1] - L.h) }; }
  protected reach() { return meta.lamp[2] - .1; }
  protected look() { return `${this.robot.key(this.tick)}|${this.stones().map((s) => s[2]).join()}`; }
  protected cast() {
    const s = this.stones(); if (s.length) this.contact(...(s.length > 3 ? [359, 268, 27, 3] : s.length > 1 ? [361, 267, 14, 2] : [351, 267, 9, 2]) as [number, number, number, number], .6);
    for (const [i, x, y] of s) this.piece({ maps: this.bits, x: meta.stones[i].x, y: 0, w: meta.stones[i].w, h: meta.stones[i].h }, x, y, 0, .03);
    this.contact(meta.lamp[0], meta.lamp[1] - 1, 7, 2, .5); this.contact(this.robot.x, this.robot.y - 2, 24, 4, .5); this.robot.draw(this);
  }
  protected uniforms() {
    const g = this.gl, u = this.u, { p, T } = this, grow = smooth(0, T.fire, p), flick = this.still ? 0 : .055 * Math.sin(this.tick * 1.9) + .04 * Math.sin(this.tick * .83 + 1), q = this.at(FX + this.lean * .5, FY - 9 - 5 * grow, FD - .06), tall = mix(15, 31, grow);
    g.uniform4f(u.uHearth, q[0], q[1], q[2], mix(.55, 1.02, grow) * (1 + flick)); g.uniform4f(u.uBlaze, FX - .5, FY + 1, tall, this.lean * grow); g.uniform3f(u.uFeel, mix(.42, 1, grow), smooth(.12, T.end + .1, p), this.soft); g.uniform4fv(u.uFresh, this.fresh()); g.uniform1fv(u.uWho, this.faces_); g.uniform4fv(u.uCalm, this.calm());
  }
  /** where the fire is, for slabs on the page that want to be lit by it, in css pixels */
  get flame() { return { x: (FX - this.off.x) * this.scale, y: (FY - 14 - this.off.y) * this.scale }; }
  /** the still pictures: everybody is there, everything is lit. 0 for wide windows, 1 for tall ones. The words are only on the page, so it is quiet where they stand */
  portrait(n: number) {
    const [x, y, w, h] = n ? [250, 70, 420, 620] : [180, 0, 520, 400]; (this as { still: boolean }).still = true; this.p = this.aim = FULL; this.asked = null; this.over_ = 0; this.dress(); this.boxes.fill(0); this.boxes.set(n ? [-999, 240, 9999, 9999] : [-999, 296, 9999, 9999, 62, -999, 458, 172], 0); this.soft = n ? 130 : 1700; Object.assign(this.lamp, this.rest(), { power: .48, swing: 0, D: meta.lamp[2] - .1 });
    return { x, y, w, h, src: this.photograph(x, y, w, h, (n ? MID + 10 : MID + 20) - x) };
  }
}
