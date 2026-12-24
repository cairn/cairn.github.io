import { blend, clamp, mix, type Box, type RGB } from "../../world/engine";
import { Robot } from "../../world/robot/actor";
import { robot5 } from "../../world/robot/robot5";
import type { Hour, Place } from "../../world/types";
import { STORY, SUN, comes } from "../../data/story";
import { MAP, Solid, blank, norm, solidParts, type SolidPlace } from "../solid/solid";
import { PUFF, sea } from "./clouds";
import { AFTER, PAINT, lights } from "./shader";
import meta from "./meta.json"; import far from "./far.webp"; import top from "./top.bin?url"; import land from "./land.bin?url";

/** column straight ahead, row of the horizon, focal length, distance of the robot and the great cairn */
const COL = 560, ROW = 300, F = 320, STAND = 8.2, SUNX = COL - 3;
/* three hours of one morning. Linear light */
const NIGHT: Hour = { sky: [[.62, .27, .33], [.31, .155, .39], [.17, .115, .36]], up: [.074, .066, .215], low: [.07, .03, .08], key: [.4, .16, .12], air: [.26, .13, .31], cloud: [[.25, .125, .32], [.10, .062, .23], [.62, .30, .42], [.40, .20, .40]], halo: [.90, .36, .20], snow: [.75, .60, .80], deep: [.014, .008, .036], far: [1, 1, 1], stars: .14, river: 0 };
const TOUCH: Hour = { sky: [[1, .52, .33], [.64, .31, .38], [.26, .165, .40]], up: [.15, .125, .32], low: [.16, .07, .12], key: [2.2, .85, .30], air: [.58, .29, .36], cloud: [[.40, .20, .38], [.17, .10, .32], [1.20, .60, .42], [1.05, .46, .36]], halo: [1, .42, .17], snow: [1, .74, .66], deep: [.018, .009, .038], far: [1, 1, 1], stars: .03, river: 0 };
const DAY: Hour = { sky: [[1, .80, .56], [.97, .62, .49], [.70, .47, .55]], up: [.34, .29, .50], low: [.42, .23, .25], key: [2.5, 1.35, .62], air: [.90, .57, .48], cloud: [[.66, .40, .53], [.36, .25, .50], [1.30, .97, .70], [1.28, .82, .52]], halo: [1, .60, .27], snow: [1.2, .95, .75], deep: [.024, .010, .040], far: [1, 1, 1], stars: 0, river: 0 };
export const SUMMIT: Place = {
  size: MAP, camera: { kind: "eye", focal: F, col: COL, row: ROW, eye: 0, stand: STAND }, maps: [blank, blank, blank], robot: robot5, hour: DAY, key: [-.62, -.30, .60], air: [16, 330],
  far: { src: far, kind: "data", size: meta.far as [number, number], y: ROW - 150, speed: 1, ranges: [[.9, .75, .70], [1.05, 1.2, .50], [.6, .8, .1]] },
  disc: { x: SUNX, y: ROW, r: 14, colour: [1, .88, .58], halo: .40, kind: "sun" }, sky: { row: ROW, rise: 250, floor: ROW - 20 }, haze: .55, grain: .55, sink: 30, uniforms: ["uPuffs", "uEye", "uSunTo", "uSpot", "uHeap", "uGlint", "uPage"], glsl: lights(COL, ROW, robot5.lamp),
};
const ease = (t: number) => t * t * (3 - 2 * t), part = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1);
/** where they stand, seen from the eye: right of the middle, away */
const CAIRN = -1.5, HIM = 1.45;

const STONES: SolidPlace = { meshes: [top, land], grain: 7, line: .42, edge: 1.40, paintTop: PAINT[0], paint: PAINT[1], afterTop: AFTER[0], after: AFTER[1], uniforms: ["uRim", "uRim2"], shadow: 2048 };
/** what the graphics chip has to learn for it (see world/warm.ts) */
export const parts = solidParts(SUMMIT, STONES);
export class SummitWorld extends Solid {
  private aim: number; private p: number; private him = new Robot(robot5); private lit_: number[]; private count: number; private lean = 0; private home = { feet: 288, words: [0, 0, 0] }; private s = 0; private day = 0; private down = 9; private sy = ROW; private sea: WebGLTexture | null = null; private field!: Uint8Array;
  constructor(canvas: HTMLCanvasElement, still: boolean, built: number, p: number) {
    super(canvas, SUMMIT, STONES, still);
    this.aim = this.p = p; this.count = built; this.lit_ = Array.from({ length: 6 }, (_, i) => (i < built ? 1 : 0)); this.rigid = true; this.shadeAt = { at: [-1, 1, 0], r: 9 }; this.him.D = STAND; this.place();
  }

  protected async load() { const [field] = await Promise.all([sea(), super.load()]); this.field = field; }

  // ---------------------------------------------------------------- what the page says
  /** 0 a violet morning before the sun, 1 full daylight. The sun moves as src/data/story.ts says */
  scroll(p: number) { this.aim = clamp(p, 0, 1); if (this.still || !this.ready) { this.p = this.aim; this.place(); this.redraw(); } this.wake(); }
  /** so many of the six cairns of the way glow */
  cairns(n: number) { this.count = clamp(Math.round(n), 0, 6); if (this.still || !this.ready) { this.lit_ = this.lit_.map((_, i) => (i < this.count ? 1 : 0)); this.redraw(); } this.wake(); }

  /** his eyes follow the hand of the visitor, in css pixels of the section. null: he looks at the morning again */
  watch(at: { x: number; y: number } | null) { this.hand = at && { x: at.x / this.scale + this.off.x, y: at.y / this.scale + this.off.y }; this.place(); this.wake(); }
  private hand: { x: number; y: number } | null = null;

  // ---------------------------------------------------------------- the eye
  framing(w: number, h: number, zone: Box) {
    const dpr = window.devicePixelRatio || 1, css = w < 600 || (w < 1200 && zone.w < 330) ? 2 : w < 1700 ? 3 : w < 2200 ? 4 : 5, least = Math.max(w / 860, (h - this.beyond.up - this.beyond.down) / 520); let s = Math.max(1, Math.round(css * dpr)) / dpr; while (s < least) s += 1 / dpr;
    /* in a high window the way winds towards the sun instead of towards the words: the whole summit is turned, the two stay where they are */
    const W = w / s, H = h / s, tall = zone.w > w * .7, mid = tall ? W / 2 - 3 : Math.min((zone.x + zone.w / 2) / s, W - 100), under = clamp(zone.h / s - 150, 5, 32); this.lean = tall ? -.80 : 0; this.home = { feet: Math.round(Math.min(H - 13, (zone.y + zone.h) / s - under)), words: tall ? [0, 0, 0] : [Math.round(zone.x / s) - 14, Math.round(zone.y / s) + 88, 1] };
    this.off = { x: Math.round(COL + 6 - mid), y: 0 }; return { scale: s, off: { x: this.off.x, y: this.row() } };
  }
  frame(w: number, h: number, zone: Box, keep: Box[], quiet: Box[]) { super.frame(w, h, zone, keep, quiet); this.place(); }
  /** the first row of the picture, so that his feet stand on theirs */
  private row() { return ROW + Math.round((this.cam[2] / STAND) * F) - this.home.feet; }
  /** everything that follows from the position and nothing else */
  private place() {
    const w = this.p * STORY.install.long, s = part(w, SUN[0], SUN[1]), up = ease(part(w, -.1, 1.0)); this.s = s; this.day = ease(part(s, .20, .74)); this.cam = [this.lean ? 0 : -.42 * (1 - up), -STAND, mix(1.25, 2.20, up)]; this.turn = this.lean - .05 * (1 - up);
    this.sy = mix(ROW + 15, ROW - 27, 1 - (1 - s) ** 1.35); this.down = s < .52 ? mix(4.6, -.4, part(s, .20, .52)) : mix(-.4, -26, part(s, .52, .80)); const el = Math.max(0, ROW - this.sy) / F; this.sunward = norm([(SUNX - COL) / F, 1, el + .055]) as RGB; this.sunPower = s > .16 ? 1 : 0; this.disc = { x: SUNX, y: this.sy }; this.discPower = mix(.35, 1, part(s, .02, .32));
    this.hour = s < .36 ? blend(NIGHT, TOUCH, ease(s / .36)) : blend(TOUCH, DAY, ease(part(s, .36, .96)));
    /* the great cairn keeps its place in the picture however the summit is turned */
    const c = Math.cos(this.turn), z = Math.sin(this.turn), x = CAIRN; this.parts[1] = [x * c - CAIRN, -x * z, 0, 0]; const second = this.meshes[1]?.lean ?? []; for (let i = 0; i < 6; i++) this.parts[2 + i] = this.lean && second[i] ? [...second[i], 0] : [0, 0, 0, 0]; const m = F / STAND; this.him.x = Math.round(COL + (HIM - this.cam[0]) * m); this.him.y = ROW + Math.round(this.cam[2] * m) + 1; this.him.mood = s > .34 ? "glad" : "calm"; if (this.hand) this.him.watch(this.hand.x, this.hand.y); else this.him.gaze = s < .20 ? [1, 0] : [-1, s > .5 ? 0 : 1];
    /* it comes up from below, and its sky grows over the one of the camp */ const come = this.still ? 1 : comes("install", w); this.veil = ease(part(come, .08, .66)); this.view(this.off.x, this.row() - Math.round(this.grid.h * 1.05 * (1 - ease(part(come, .12, 1))))); const k = this.him.corner(), R = robot5.rects.a; this.cards = [{ foot: this.unturn([HIM, 0, .0]), x: k.x, y: k.y, w: R[2], h: R[3], mid: this.him.x - k.x, D: STAND }];
  }
  /** a place as the eye sees it, back to the summit before it was turned */
  private unturn(p: RGB): RGB { const c = Math.cos(this.turn), s = Math.sin(this.turn); return [p[0] * c + p[1] * s, -p[0] * s + p[1] * c, p[2]]; }
  protected step(dt: number, ticked: boolean) {
    if (this.still) return false; let busy = false; const d = this.aim - this.p; if (d) { this.p = Math.abs(d) < .0003 ? this.aim : this.p + d * (1 - Math.exp(-dt / .085)); busy = true; this.place(); }
    this.lit_.forEach((v, i) => { const t = i < this.count ? 1 : 0; if (v !== t) { this.lit_[i] = clamp(v + Math.sign(t - v) * dt / .7, 0, 1); busy = true; } }); if (ticked) this.him.tick(this.tick); return busy;
  }

  // ---------------------------------------------------------------- who stands there
  protected rest() { return this.him.fist() ?? { x: this.him.x, y: this.him.y }; }
  protected inHand() { return true; }
  protected reach() { return STAND - .35; }
  protected look() { return this.him.key(this.tick); }
  protected cast() { this.him.draw(this); }
  protected mine(u: Record<string, WebGLUniformLocation | null>, gl: WebGL2RenderingContext) { gl.uniform4f(u.uRim, SUNX, this.sy, part(this.s, .18, .34), 0); gl.uniform4f(u.uRim2, this.down, this.cam[2], 0, 0); }
  protected sight() { return `${this.s.toFixed(4)}`; }
  protected uniforms() {
    const gl = this.gl, u = this.u, t = this.tick; gl.activeTexture(gl.TEXTURE14);
    if (!this.sea) { this.sea = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.sea); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, PUFF.size, PUFF.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.field); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(u.uPuffs, 14); } else gl.bindTexture(gl.TEXTURE_2D, this.sea);
    const L = this.lamp, P = robot5.lamp, q = this.at(L.x + P.x + L.swing * .97, L.y + P.y, L.D); gl.uniform4f(u.uLamp, q[0], q[1], q[2], L.power * mix(.66, .36, this.day) * (this.still ? 1 : 1 + .04 * Math.sin(t * 1.7)));
    gl.uniform4f(u.uEye, this.cam[2], t * .055, part(this.s, .16, .62), this.day); gl.uniform3f(u.uSunTo, ...this.sunward); gl.uniform4f(u.uSpot, SUNX, this.sy, this.down, mix(.12, .85, part(this.s, .05, .55)));
    const heap = new Float32Array(24), ice = new Float32Array(40), m = this.meshes[1]; m.caps.slice(0, 6).forEach(([x, y, z, k], i) => heap.set([...this.here([x + this.parts[2 + i][0], y + this.parts[2 + i][1], z - .16 * k + this.parts[2 + i][2]]), k * .9 * this.lit_[i]], i * 4));
    m.spots.slice(0, 6).forEach((q, i) => { const e = this.spot(q); ice.set([e[0], e[1], this.flash(i)], i * 4); }); ([[-1.85, 2.62], [-1.02, 1.92], [-2.0, 1.36], [-.92, .98]] as const).forEach(([x, z], i) => { const e = this.spot([...this.unturn([x, -.4, z])]); ice.set([e[0], e[1], this.flash(i + 6) * (z > this.down ? 1 : 0)], (i + 6) * 4); });
    gl.uniform4fv(u.uHeap, heap); gl.uniform4fv(u.uGlint, ice); gl.uniform4f(u.uPage, this.off.y + this.grid.h, this.off.x + this.home.words[0], this.off.y + this.home.words[1], this.home.words[2]);
  }
  /** every piece of ice has its own moment, and scrolling brings new ones */
  private flash(i: number) { const v = Math.sin((this.still ? 9 : this.tick) * .085 + i * 2.3 + this.s * 17); return clamp((v - .62) / .38, 0, 1) * part(this.s, .30, .5); }
  /** the still pictures: before sunrise and in full daylight, for a wide and for a high window */
  portrait(n: number) { const tall = n > 1, [w, h, zone] = tall ? [819, 1440, { x: 40, y: 800, w: 739, h: 405 }] as const : [1536, 960, { x: 768, y: 378, w: 700, h: 582 }] as const; (this as { still: boolean }).still = true; this.p = this.aim = n % 2; this.frame(w, h, zone, [], []); this.advance(.01); const { x, y } = this.off; return { x, y, w: this.grid.w, h: this.grid.h, src: this.photograph(x, y, this.grid.w, this.grid.h) }; }
  /** which of them is nearest, and where it has to lie so that his feet stand on theirs */
  nearest(list: { x: number; y: number; w: number; h: number }[]) { const late = this.aim > .30 ? 1 : 0, n = (this.lean ? 2 : 0) + late, was = this.cam[2], then = mix(1.25, 2.20, ease(part(late * STORY.install.long, -.1, 1))); return { n, box: { ...list[n], y: list[n].y + Math.round((was / STAND) * F) - Math.round((then / STAND) * F) } }; }
}
