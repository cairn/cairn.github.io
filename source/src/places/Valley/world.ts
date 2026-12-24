import { World, clamp, mix, type Box } from "../../world/engine";
import { dimmed, hourAt } from "../../world/hours";
import { robot9 } from "../../world/robot/robot9";
import type { Place } from "../../world/types";
import type { WayId } from "../../data/ways";
import { LAND, land, type V3 } from "./land";
import { Painter, project, type Scene, type View } from "./paint";
import { TIMES, wayAt } from "./timeline";
import { STORY } from "../../data/story";
import { FLAME, VALLEY0, flight, type Eye } from "../flight";

/** the engine wants to know what a place is made of. The valley paints itself, so these are only the numbers World reads */
const VALLEY: Place = { size: [480, 300], camera: { kind: "eye", focal: 560, col: 240, row: 150, eye: 100, stand: 290 }, maps: ["", "", ""], robot: robot9, hour: hourAt(3), key: [0, 0, 1], air: [1, 1], lantern: false };
export const WAY: WayId[] = ["continue", "worktree", "parallel", "loop", "standby"];
const FOCAL = 560, PITCH = 36, W = LAND.ways, ease = (t: number) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); }, smooth = (a: number, b: number, v: number) => ease((v - a) / (b - a));
/** his hops, in metres from where he sat */ const GONE: V3[] = [[0, 0, 0], [-.4, 1.6, 0], [.2, 3.3, 0], [.9, 5.0, -2.6], [1.3, 6.4, -6.5], [1.6, 7.6, -13]];
const NONE = new Float32Array(32), LONG = STORY["keep-going"].long;
/** how far the flight to the next place has come, in windows */ const flown = (p: number) => p * LONG + VALLEY0;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], lerp = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

/* ---------------------------------------------------------------- the lamps along the ways */
type Lamp = { way: number; /** place on its way, 0 to 1 */ s: number; p: V3; /** how strong it is when all is lit */ k: number; big?: boolean };
type Line = { pts: V3[]; len: number[]; way: number };
const line = (pts: V3[], way: number): Line => { const len = [0]; pts.forEach((p, i) => i && len.push(len[i - 1] + Math.hypot(...sub(p, pts[i - 1])))); return { pts, len, way }; };
const along = (l: Line, s: number): V3 => { const d = clamp(s, 0, 1) * l.len.at(-1)!; let i = 1; while (i < l.len.length - 1 && l.len[i] < d) i++; return lerp(l.pts[i - 1], l.pts[i], (d - l.len[i - 1]) / (l.len[i] - l.len[i - 1] || 1)); };
const LINES: Record<string, Line> = { continue: line(W.continue, 0), worktree: line(W.worktree, 1), p1: line(W.p1, 2), p2: line(W.p2, 2), p3: line(W.p3, 2), p4: line(W.p4, 2), loop: line(W.loop, 3), main: line(W.main, 5), gate: line(W.gate, 6), out: line(W.out, 7) };
const LAMPS: Lamp[] = Object.entries(LINES).flatMap(([n, l]) => { const total = l.len.at(-1)!, num = Math.round(total / (n === "main" ? 4.4 : 3.5)), out: Lamp[] = []; for (let i = n === "continue" || n === "gate" ? 0 : 1; i < num; i++) { const s = i / num, [x, y, z] = along(l, s); out.push({ way: l.way, s, p: [x, y, z + 1.05], k: l.way === 5 ? .40 : l.way > 5 ? .55 : 1 }); } return out; });
/* where ways meet stands a larger one */
for (const [x, y, z, way, s] of [[...W.main[0], 0, 1], [...W.main.at(-1)!, 1, 1], [...W.loop[0], 2, 1]] as number[][]) LAMPS.push({ way, s, p: [x, y, z + 1.5], k: 1.25, big: true });
const REST = LAMPS.length; LAMPS.push({ way: 4, s: .5, p: FLAME, k: 1.5, big: true });
/** what has to lie in the box of the figure when all is seen */
const ALL: V3[] = [...Object.entries(LINES).filter(([n]) => n !== "gate").flatMap(([, l]) => l.pts.filter((_, i) => i % 4 === 0)), [LAND.rock[0] + 5, LAND.rock[1], LAND.rock[2] + 4], [5, 30, LAND.top - 5], [LAND.rock[0], LAND.rock[1] - 6, 4]];
const EACH: V3[][] = [LINES.continue.pts, [...LINES.worktree.pts, ...LINES.main.pts], [...LINES.p1.pts, ...LINES.p4.pts, [5, 30, LAND.top]], LINES.loop.pts, [[LAND.rock[0], LAND.rock[1], LAND.rock[2] + 9], [LAND.rock[0] - 26, LAND.rock[1], 8], [LAND.rock[0] + 20, LAND.rock[1], 2]]];
const GEMS: [V3, number][] = ([[-97, -21, 11, 1], [-116, 1, 11, 2], [-46, -12, 11, 2], [-51, -8, 11, 1], [-18, -13, 11, 1], [36, 18, 13, 2], [72, 10, 11, 1], [60, -20, 10, 2], [99, -3, 25, 1], [-60, 14, 15, 1]] as number[][]).map(([x, y, z, c]) => [[x, y, z], c]);

const look = (eye: V3, at: V3, focal: number, col: number, row: number, dist: number): View => { const fwd = unit(sub(at, eye)), right = unit(cross(fwd, [0, 0, 1])), up = cross(right, fwd); return { eye, right, up, fwd, focal, col, row, dist }; };

export class ValleyWorld extends World {
  private art_!: Painter; private zone: Box = { x: 20, y: 80, w: 440, h: 170 }; private boxes = new Float32Array(32); private seenView: View | null = null; private moved = true;
  private lampData = new Float32Array(400 * 8); private lampCount = 0;
  /** where the page stands, and where the picture is on its way there */ private aim: number; private p: number;
  /** a way the visitor asked for by hand: it plays on top, until the page scrolls on */ private asked = -1; private askT = 0; private askAt = 0; private extra = [0, 0, 0, 0, 0]; private weight = [0, 0, 0, 0, 0];
  private hand_: { x: number; y: number } | null = null; private handPower = 0; private handAt: V3 = [0, 0, 20]; private sway = 0;
  /** half a step of the clock: the clouds and the water move with it */ private wind = 0;
  private T = TIMES;
  constructor(canvas: HTMLCanvasElement, still: boolean, p: number) { super(canvas, VALLEY, still); this.aim = this.p = still ? 1 : p; this.settle(1); }

  // ---------------------------------------------------------------- what the page says
  /** the scroll: 0 to 1 */
  go(p: number) { if (this.still) return; if (p < 1 || !flight.to) flight.go(p * LONG + VALLEY0); if (this.asked >= 0 && Math.abs(p - this.askAt) > .004) this.asked = -1; this.aim = clamp(p, 0, 1); if (!this.ready) { this.p = this.aim; this.settle(1); } this.wake(); }
  /** the visitor picks a way: the light runs along it once more */
  pick(way: number) { this.asked = way; this.askT = 0; this.askAt = this.aim; if (this.still) { this.weight = this.weight.map((_, i) => (i === way ? 1 : 0)); } this.redraw(); }
  /** the way that lies nearest to a point of the section, in css pixels */
  nearest(x: number, y: number) { const X = x / this.scale, Y = y / this.scale, v = this.view_(); let best = -1, d = 26; LAMPS.forEach((l) => { const w = l.way === 5 ? 1 : l.way; if (w > 4) return; const q = project(v, l.p), e = Math.hypot(q.x - X, q.y - Y) - (l.big ? 6 : 0); if (e < d) { d = e; best = w; } }); return best < 0 ? null : WAY[best]; }
  hold(q: { x: number; y: number } | null) { this.hand_ = q && { x: q.x / this.scale, y: q.y / this.scale }; this.wake(); }
  get held() { return !!this.hand_; }
  /** what the picture shows, for the tests: the same p gives the same words */
  state() { const v = this.view_(); return [this.p.toFixed(4), ...v.eye.map((e) => e.toFixed(2)), v.col.toFixed(1), v.row.toFixed(1), [0, 1, 2, 3, 4].map((k) => this.run(k).toFixed(3)), this.weight, this.extra].join(); }

  // ---------------------------------------------------------------- the window
  framing(w: number, _h: number, zone: Box) { const dpr = window.devicePixelRatio || 1, px = w >= 2200 ? 5 : w >= 1800 ? 4 : w >= 700 ? 3 : 2, scale = Math.max(1, Math.round(px * dpr)) / dpr; this.zone = { x: zone.x / scale, y: zone.y / scale, w: zone.w / scale, h: zone.h / scale }; return { scale, off: { x: 0, y: 0 } }; }
  frame(w: number, h: number, zone: Box, keep: Box[], quiet: Box[]) { super.frame(w, h, zone, keep, quiet); const S = this.scale; this.boxes.fill(0); keep.slice(0, 8).forEach((k, i) => this.boxes.set([k.x / S, k.y / S, (k.x + k.w) / S, (k.y + k.h) / S], i * 4)); this.cache.clear(); this.moved = true; }
  /** where the camera has to stand so that these points fill the box: distance and middle, by trying a few times */
  private fit(pts: V3[], yaw: number, pitch: number, max: number, min = 0) {
    const z = this.zone, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), back: V3 = [-sy * cp, -cy * cp, sp]; let at: V3 = [-9, 4, 14], dist = 320;
    for (let n = 0; n < 7; n++) { const v = look([at[0] + back[0] * dist, at[1] + back[1] * dist, at[2] + back[2] * dist], at, FOCAL, 0, 0, dist); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of pts) { const q = project(v, p); a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.y); d = Math.max(d, q.y); } const k = Math.max((b - a) / z.w, (d - c) / z.h), mx = (a + b) / 2, my = (c + d) / 2, s = dist / FOCAL; at = [at[0] + v.right[0] * mx * s - v.up[0] * my * s, at[1] + v.right[1] * mx * s - v.up[1] * my * s, at[2] + v.right[2] * mx * s - v.up[2] * my * s]; dist = clamp(dist * k, FOCAL / max, min ? FOCAL / min : 9999); }
    return { at, dist };
  }
  private cache = new Map<string, { at: V3; dist: number }>();
  private near_(name: string, pts: V3[], yaw: number, max: number, min = 0) { const k = `${name}${yaw.toFixed(3)}`, q = this.cache.get(k); if (q) return q; const v = this.fit(pts, yaw, (PITCH * Math.PI) / 180, max, min); this.cache.set(k, v); return v; }
  /** the camera at this moment. Out of the light, up, slowly round the mountain, and at the end a little further away.
      Where the window is narrow it walks along with the light, and only at the end stands back to see everything */
  private view_(): View { return !this.still && flown(this.p) > 0 ? this.down(this.over_(-VALLEY0 / LONG)) : this.over_(this.p); }
  private over_(p: number): View {
    const up = ease(p / this.T.up), swing = (mix(-9, 8, smooth(this.T.up * .6, this.T.end + .06, p)) * Math.PI) / 180, all = this.fit(ALL, swing, (PITCH * Math.PI) / 180, 2.6), wide = clamp((this.zone.w - 215) / 120, 0, 1); let at = all.at, dist = all.dist;
    const show = smooth(this.T.up * .8, this.T.up + .03, p) * (1 - smooth(this.T.all - .03, this.T.all + .055, p)); if (show > 0) { /* between the ways it glides from one to the next */
      let t = 0; for (let k = 1; k < 5; k++) { const gap = this.T.ways[k] - this.T.ways[k - 1]; t += ease((p - this.T.ways[k]) / (gap * .42) + .62); } const k = Math.min(3, Math.floor(t)), f = t - k, a = this.near_(`w${k}`, EACH[k], 0, 1.75), b = this.near_(`w${k + 1}`, EACH[k + 1], 0, k === 3 ? 2.9 : 1.75), n = { at: lerp(a.at, b.at, f), dist: mix(a.dist, b.dist, f) }, much = show * mix(1, .07, wide); at = lerp(at, n.at, much); dist = mix(dist, Math.max(n.dist, all.dist * .33), much * (wide > .9 ? .25 : 1)); }
    dist *= 1 + .07 * smooth(this.T.all, this.T.end, p) - .05 * wide * (1 - smooth(this.T.all - .1, this.T.end, p)) * up; const pitch = ((PITCH + 1.5 * smooth(this.T.all, this.T.end, p)) * Math.PI) / 180, back: V3 = [-Math.sin(swing + this.sway) * Math.cos(pitch), -Math.cos(swing + this.sway) * Math.cos(pitch), Math.sin(pitch)];
    const high: V3 = [at[0] + back[0] * dist, at[1] + back[1] * dist, at[2] + back[2] * dist], low: V3 = [-66, -118, 17], from: V3 = [2, 24, 30];
    if (up >= 1) return look(high, at, FOCAL, this.zone.x + this.zone.w / 2, this.zone.y + this.zone.h / 2, dist);
    /* the climb: first the eye goes up, then back, and it never loses the mountain */
    const e: V3 = [mix(low[0], high[0], up), mix(low[1], high[1], up ** 1.25), mix(low[2], high[2], up ** .9)], a = lerp(from, at, ease(p / this.T.up * 1.05)); return look(e, a, FOCAL, mix(this.grid.w / 2, this.zone.x + this.zone.w / 2, up), mix(this.grid.h * .52, this.zone.y + this.zone.h / 2, up), mix(150, dist, up));
  }

  /** the last view from up here, as the flight wants it */
  private eyeOf(v: View): Eye { const S = this.scale; return { e: sub(v.eye, FLAME), yaw: Math.atan2(v.fwd[0], v.fwd[1]), pitch: -Math.asin(v.fwd[2]), focal: v.focal * S, x: v.col * S, y: v.row * S }; }
  private leaving = (): Eye => this.eyeOf(this.over_(-VALLEY0 / LONG));
  /** down to the lamp that waits on the lone rock: see src/places/flight.ts */
  private down(from: View): View {
    const f = flight.eye(this.eyeOf(from), null), hid = flight.hides?.(f) ?? 0, S = this.scale, s = Math.sin(f.yaw), c = Math.cos(f.yaw), P = Math.sin(f.pitch), C = Math.cos(f.pitch), near = Math.hypot(...f.e);
    return { eye: [FLAME[0] + f.e[0], FLAME[1] + f.e[1], FLAME[2] + f.e[2]], right: [c, -s, 0], up: [s * P, c * P, C], fwd: [s * C, c * C, -P], focal: f.focal / S, col: f.x / S, row: f.y / S, dist: Math.max(130, Math.min(from.dist, near * 1.4 + 60)), hid: Math.max(0, Math.floor(hid / S)) };
  }

  // ---------------------------------------------------------------- time
  /** how far the light has run along way k when the page stands at p */
  private run(k: number) { return clamp((this.p - this.T.ways[k]) / this.T.run, 0, 1); }
  private settle(q: number) { const on = wayAt(this.p); for (let k = 0; k < 5; k++) { const w = this.asked >= 0 ? (this.asked === k ? 1 : 0) : on === k ? 1 : 0; this.weight[k] = Math.abs(w - this.weight[k]) < .01 ? w : mix(this.weight[k], w, q); } }
  protected step(dt: number, ticked: boolean) {
    if (this.still) return false; let busy = false; if (ticked) { this.wind++; this.moved ||= false; }
    flight.step(this.clock); const at = clamp((flight.w - VALLEY0) / LONG, 0, 1); if (at !== this.p) { this.p = at; this.moved = true; busy = true; }
    const was = this.weight.join(); this.settle(1 - Math.exp(-dt * 6)); if (this.weight.join() !== was) busy = true;
    if (this.asked >= 0) { this.askT += dt; if (this.askT < 2.4) busy = true; const k = this.asked; if (this.run(k) < 1) this.extra[k] = Math.min(1, this.extra[k] + dt / 1.25); }
    for (let k = 0; k < 5; k++) if (this.asked !== k && this.extra[k] > 0) { this.extra[k] = Math.max(0, this.extra[k] - dt / .5); busy = true; }
    const h = this.hand_ ? 1 : 0; if (this.handPower !== h) { this.handPower = Math.abs(h - this.handPower) < .02 ? h : mix(this.handPower, h, 1 - Math.exp(-dt * 7)); busy = true; } if (this.hand_) { const g = this.ground(this.hand_.x, this.hand_.y), f = 1 - Math.exp(-dt * 14); if (Math.hypot(...sub(g, this.handAt)) > .2) { this.handAt = lerp(this.handAt, g, this.handPower < .1 ? 1 : f); busy = true; } }
    return busy;
  }
  /** the point of the land below the hand: a table at the height of the ways is near enough, and the mountain is a cone */
  private ground(x: number, y: number): V3 { const v = this.view_(), X = (x - v.col) / v.focal, Y = (v.row - y) / v.focal, r: V3 = [v.fwd[0] + v.right[0] * X + v.up[0] * Y, v.fwd[1] + v.right[1] * X + v.up[1] * Y, v.fwd[2] + v.right[2] * X + v.up[2] * Y]; for (let t = 20; t < 900; t += 3) { const q: V3 = [v.eye[0] + r[0] * t, v.eye[1] + r[1] * t, v.eye[2] + r[2] * t], h = Math.max(9, 60 - 2.0 * Math.hypot((q[0] - 5) * .8, q[1] - 30)); if (q[2] < h + 5) return q; } return [0, 0, 20]; }

  // ---------------------------------------------------------------- one picture
  protected compose() { /* the valley has no maps to paste into */ }
  private light() {
    const A = this.lampData, P = this.weight, any = Math.max(...P); let n = 0; const add = (p: V3, w: number, reach: number, colour: number, glow: number, air: number) => { if (w <= .02 || n >= 399) return; A.set([p[0], p[1], p[2], w, reach, colour, glow, air], n++ * 8); };
    const runs = [0, 1, 2, 3, 4].map((k) => Math.max(this.run(k), this.extra[k])), t = this.wind / 12, start = 1, done = smooth(this.T.all, this.T.end, this.p), near = FOCAL / (this.seenView?.dist ?? 300), glow = clamp(2.1 * near + .8, 2, 5.5);
    const pulse = (k: number, s: number, i: number) => { let q = 0; if (!this.still) { if (k === 3 && runs[3] >= 1) { const d = ((s - t * .115) % 1 + 1) % 1; q += .9 * Math.exp(-(((d > .5 ? d - 1 : d) / .05) ** 2)); } else if (runs[k] >= 1) { const d = s - ((t * .13 + k * .37) % 1.8); q += .55 * Math.exp(-((d / .06) ** 2)); } if (this.asked === k && this.askT < 2.2) { const d = s - this.askT / 1.25; q += 1.3 * Math.exp(-((d / .07) ** 2)); } q += .07 * Math.sin(this.wind * .9 + i * 2.3); } return q; };
    LAMPS.forEach((l, i) => {
      let w: number; if (i === REST) { const r = runs[4], breath = this.still ? 1 : .72 + .28 * Math.sin(t * 1.55); w = r <= 0 ? .16 * start : (.35 + .95 * ease(r)) * mix(breath, 1, done * .5) * (1 + .35 * P[4]) * (1 - .8 * flight.shut * smooth(0, .5, flown(this.p))); add(l.p, w, 24, 0, glow * 2.4 + 4 * r * near / 1.7, .45 + .30 * r); return; }
      const k = l.way, r = k < 5 ? runs[k] : k === 5 ? clamp(runs[1] * 3, 0, 1) : k === 6 ? start * (1 - smooth(this.T.up - .07, this.T.up, this.p)) : clamp(runs[4] * 2, 0, 1) * .6, on = clamp((r * 1.08 - l.s) * 14, 0, 1); if (on <= 0) return; const f = k < 5 ? mix(mix(.74, .95, done), 1.12, P[k]) * (any > .5 && P[k] < .5 ? .86 : 1) : 1;
      w = on * l.k * f * (1 + (k < 5 ? pulse(k, l.s, i) : 0)); add(l.p, w * (l.big ? .85 : .52), l.big ? 12 : 8.5, 0, glow * (l.big ? 1.5 : 1), l.big ? .62 : .36);
    });
    /* the light itself, on its way */
    for (const l of Object.values(LINES)) { if (l.way > 4) continue; const s = runs[l.way]; if (s > 0 && s < 1) { const [x, y, z] = along(l, s), k = Math.min(1, s * 8, (1 - s) * 8); add([x, y, z + 2], (l.way === 2 ? .62 : 1.05) * k, l.way === 2 ? 12 : 16, 0, glow * (l.way === 2 ? 1.6 : 2.2), l.way === 2 ? .45 : .75); } }
    if (runs[3] >= 1 && !this.still) { const [x, y, z] = along(LINES.loop, (t * .115) % 1); add([x, y, z + 1.8], .55 + .4 * P[3], 12, 0, glow * 1.7, .6); }
    for (const [[x, y, z], c] of GEMS) add([x, y, z + 1], .5, 8, c, 3, 0);
    if (this.handPower > .02) add([this.handAt[0], this.handAt[1], this.handAt[2] + 7], .95 * this.handPower, 46, 0, glow * 4, .35);
    this.lampCount = n;
  }
  /** the moon hangs behind the mountain, above the window: nobody sees it but the lake. It is put where the last pictures mirror it in the middle of the water */
  private moon(v: View): V3 { const l = LAND.lake, a = unit(sub([l.x + 2, l.y + 1.5, l.z], v.eye)); return [a[0], a[1], -a[2]]; }
  draw() {
    const v = this.view_(), a = this.seenView; if (!a || a.eye.some((e, i) => e !== v.eye[i]) || a.col !== v.col || a.row !== v.row || a.fwd[0] !== v.fwd[0]) this.moved = true; this.seenView = v; this.light(); const p = this.p;
    const s: Scene = { view: v, moved: this.moved, tick: this.wind, hour: dimmed(hourAt(3 + .42 * smooth(this.T.ways[3], this.T.end + .06, p)), 1 - .55 * ease(flown(p) / .6)), lamps: this.lampData, lampCount: this.lampCount, dawn: smooth(this.T.ways[3], this.T.end + .06, p), keep: this.words_() > .02 ? this.boxes : NONE, calm: this.words_(), moon: this.moon(v), him: this.gone(flown(p)) };
    this.art_.draw(this.grid.w, this.grid.h, s); this.moved = false; const h = this.head(); if (h) { const q = project(v, h), k = `${Math.round(q.x)},${Math.round(q.y)}`; if (k !== this.told_) { this.told_ = k; this.onLight?.(q.x * this.scale, q.y * this.scale); } }
  }
  /** he has kept the light while it waited. When somebody comes for it he gets up, hops past it and down the far side of the rock, and leaves it to you */
  private gone(w: number): V3 { const t = clamp((w - .02) / .30, 0, 1) * (GONE.length - 1), i = Math.min(GONE.length - 2, Math.floor(t)), f = t - i, q = lerp(GONE[i], GONE[i + 1], f); return [q[0], q[1], q[2] + 1.3 * 4 * f * (1 - f)]; }
  /** how quiet it is behind the words: only while they stand there */
  private words_() { return this.still ? 1 : smooth(this.T.words, this.T.read, this.p) * (1 - smooth(this.T.gone[0], this.T.gone[1], this.p)); }
  private told_ = "";
  /** where the light is now, for slabs on the page that want to be lit by it */
  private head(): V3 | null { const k = this.asked >= 0 ? this.asked : wayAt(this.p); if (k === null) return null; if (k === 4) return LAMPS[REST].p; const r = Math.max(this.run(k), this.extra[k]); return along(LINES[["continue", "worktree", "p2", "loop"][k]], r); }

  // ---------------------------------------------------------------- life
  async start() {
    this.marks.start = performance.now(); const gl = this.canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "low-power" }); if (!gl) throw new Error("no webgl2"); this.gl = gl; const P = (this.art_ = new Painter(gl)), sh = P.compile(), mesh = await land(LAMPS.slice(0, REST).map((l) => [l.p[0], l.p[1], l.p[2] - (l.big ? 1.5 : 1.05)])); this.marks.decoded = performance.now();
    while (!sh.done()) await new Promise((r) => setTimeout(r, 16)); await this.whenCalm(); if (gl.isContextLost()) throw new Error("context lost"); sh.take(); this.marks.linked = performance.now(); P.upload(mesh); this.marks.ready = performance.now(); this.ready = true; this.born = performance.now(); this.moved = true; flight.from = this.leaving; this.wake();
  }
  end() { if (flight.from === this.leaving) flight.from = null; super.end(); }
  /** the still picture: n 0 wide, 1 for narrow windows. Quiet where the words will be. x and y are not used */
  portrait(n: number, _x: number, _y: number, w: number, h: number) {
    (this as { still: boolean }).still = true; this.p = this.aim = 1; this.asked = -1; this.weight = [0, 0, 0, 0, 0]; const W = n ? 380 : w, H = n ? 540 : h, [cx, cy] = [W / 2, MID[n]]; this.scale = 1; this.grid = { w: W, h: H }; this.canvas.width = W; this.canvas.height = H; this.boxes.fill(0);
    this.boxes.set(n ? [cx - 400, cy - 138, cx + 400, cy - 72, cx - 400, cy + 72, cx + 400, cy + 400] : [cx - 221, cy - 134, cx + 73, cy - 89, cx - 221, cy + 62, cx + 221, cy + 300]); this.zone = n ? { x: cx - 88, y: cy - 64, w: 176, h: 128 } : { x: cx - 221, y: cy - 82, w: 442, h: 164 };
    this.cache.clear(); this.moved = true; this.draw(); return { x: 0, y: 0, w: W, h: H, src: this.canvas.toDataURL("image/png") };
  }
  /** where the still picture lies in this window: its middle on the middle of the figure */
  stillAt(w: number, h: number, narrow: boolean) { return { x: Math.round(this.zone.x + this.zone.w / 2 - w / 2), y: Math.round(this.zone.y + this.zone.h / 2 - MID[narrow ? 1 : 0]), w, h }; }
}
/** how far below the upper edge of the two still pictures the middle of the figure lies */
const MID = [200, 240];
