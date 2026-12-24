import { QUIET, VERT, frag } from "./shader";
import type { Box, Hour, Place, RGB } from "./types";
export type { Box, Hour, Place, RGB } from "./types";
import type { Part } from "./warm";

/* The light engine. A place gives it maps (colour, facing, distance) and numbers; it lights every pixel, once, on the graphics chip.
   A new place is a class that extends World and fills in: rest() where the lantern hangs, step() what moves, cast() who stands in the picture. */

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const AMBER = { edge: [.92, .20, .045] as RGB, core: [1, .72, .38] as RGB, air: [1, .33, .06] as RGB };

/** one hour between two others */
export function blend(a: Hour, b: Hour, t: number): Hour {
  const m = (x: unknown, y: unknown): unknown => (typeof x === "number" ? mix(x, y as number, t) : (x as unknown[]).map((v, i) => m(v, (y as unknown[])[i])));
  return Object.fromEntries(Object.keys(a).map((k) => [k, m(a[k as keyof Hour], b[k as keyof Hour])])) as unknown as Hour;
}

type Pic = { width: number; height: number; data: Uint8ClampedArray };
export async function pixels(src: string): Promise<Pic> {
  const i = new Image(); i.src = src; await i.decode();
  const c = document.createElement("canvas"); c.width = i.width; c.height = i.height;
  const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height);
}

/** what can be pasted into the maps besides the robot: a small picture with its own facing and distance */
export type Piece = { maps: [Pic, Pic, Pic]; x: number; y: number; w: number; h: number };

/** the program of a place that is made of maps */
export const parts = (def: Place): Part[] => [{ v: VERT, f: frag(def) }];

export class World {
  protected gl!: WebGL2RenderingContext; protected u: Record<string, WebGLUniformLocation | null> = {};
  protected base: Uint8ClampedArray[] = []; protected live: Uint8Array[] = []; protected art!: { colour: Pic; facing: Pic; lantern: Pic };
  private _depth!: Float32Array; private _raf = 0; private _timer = 0; private _last = 0; private _carry = 0; private _touched = 0; private _seen = true; private _asleep = false; private _drawn = ""; private _dirty: Box[] = []; private _grown = false;
  protected ready = false; protected born = 0; /** the time of this frame: the same for every place that is drawn in it */ protected clock = 0;
  /** size of the main strip in the maps */ readonly mw: number; readonly mh: number; private _main: number;
  /** how far the stage reaches above and below the window, in css pixels: behind the bars of a phone. The size, the boxes and all points a place is told are those of the whole stage. Living sets it before frame() */ beyond = { up: 0, down: 0 };
  /** css pixels for one picture pixel; picture pixel in the upper left corner of the canvas; canvas size */
  scale = 3; off = { x: 0, y: 0 }; grid = { w: 480, h: 300 };
  /** twelve a second: everything that moves by itself counts in these */
  tick = 0; hour: Hour; on = 1; falling: number;
  lamp = { x: 0, y: 0, vx: 0, vy: 0, D: 15, swing: 0, vs: 0, power: 0 }; want: { x: number; y: number } | null = null; fire = AMBER;
  protected keep: Box[] = []; private _quiet: number[] = [];
  /** moon or sun: column and row in the sky, and how much of it is there */ disc: { x: number; y: number }; discPower = 1;
  /** how much of the background is there, 0 to 1: while a place comes, its sky grows over the sky of the place before it, and its ground slides in from below (`low`: rows by which each layer lies too low). */ veil = 1; protected low: number[] = [];
  /** strength of every glowing stone, and of every lamp with its place and colour */
  glow: number[]; bulbs: { x: number; y: number; D: number; power: number; colour: RGB; reach?: number; size?: number }[] = [];
  /** time in ms the last pictures took to prepare, for measuring */ cost: number[] = []; marks: Record<string, number> = {};
  /** true when the still picture was shown first: then the light is already on */ lit = false;
  /** Stage sets it: call it when the picture should change although nothing is drawn (no WebGL) */ onStill?: () => void;
  /** where the light of the place is in css pixels, for a change of place that draws in to it (iris.ts) */ heart(): { x: number; y: number } | null { return null; }
  /** Living sets it: resolves when it is a good moment for work that stops the page */ whenCalm: () => Promise<void> = () => Promise.resolve();
  /** called with the flame's place in css pixels whenever it has moved */ onLight?: (x: number, y: number) => void; private _told = "";

  constructor(protected canvas: HTMLCanvasElement, readonly def: Place, readonly still: boolean) {
    this._main = def.layers ? def.layers.findIndex((l) => l.speed === 1) : 0; const r = def.layers?.[this._main].rect; this.mw = r?.w ?? def.size[0]; this.mh = r?.h ?? def.size[1];
    this.hour = def.hour; this.fire = def.fire ?? AMBER; this.glow = (def.glows ?? []).map(() => 0); this.falling = def.snow ?? 0; this.disc = { x: def.disc?.x ?? 0, y: def.disc?.y ?? 0 }; const c = def.camera; if (c.kind === "eye") this.lens = { focal: c.focal, col: c.col, row: c.row, pitch: c.pitch ?? 0 };
  }

  // ------------------------------------------------------------------ for a place to fill in
  /** where the lantern hangs when nobody holds it: its left upper corner, in picture pixels */
  protected rest(): { x: number; y: number } { return { x: this.off.x + this.grid.w / 2, y: this.off.y + this.grid.h / 2 }; }
  /** true while the lantern hangs in the robot's fist, so that his fingers are drawn over the handle */
  protected inHand(): boolean { return false; }
  /** how far away the lantern is at this point of the picture. The usual answer: a little nearer than the ground behind it */
  protected reach(fx: number, fy: number) { return clamp(this.distance(fx, fy + 14) * .955 - .5, 2, 90); }
  /** move your things by dt seconds. `ticked` is true twelve times a second. Return true while something still moves */
  protected step(_dt: number, _ticked: boolean): boolean { return false; }
  /** draw everything that is not in the maps, from far to near, with sprite(), piece(), contact() and dot(). It is only called when look() has changed */
  protected cast(): void {}
  /** a short text that changes when cast() would draw something else */
  protected look(): string { return ""; }
  /** once, after the pictures have arrived. Load your own here */
  protected async load(): Promise<void> {}
  /** set your own uniforms: this.gl, this.u.yourName */
  protected uniforms(): void {}

  // ------------------------------------------------------------------ life
  async start() {
    this.marks.start = performance.now(); const o = this.def, gl = this.canvas.getContext("webgl2", { antialias: false, alpha: true, depth: false, powerPreference: "low-power", preserveDrawingBuffer: false });
    if (!gl) throw new Error("no webgl2"); this.gl = gl;
    /* the shader is translated beside the page, not in front of it: a graphics driver may take seconds over it */
    const side = gl.getExtension("KHR_parallel_shader_compile"), p = gl.createProgram()!, parts = ([[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag(o)]] as const).map(([t, x]) => { const s = gl.createShader(t)!; gl.shaderSource(s, x); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p);
    const [a, b, c, sa, sb, l, f, x] = await Promise.all([...o.maps, o.robot.colour, o.robot.facing, o.robot.lantern, o.far?.src, o.extra].map((s) => (s ? pixels(s) : null))); await this.load();
    this.marks.decoded = performance.now(); this.base = [a!.data, b!.data, c!.data]; this.live = this.base.map((d) => new Uint8Array(d)); this.art = { colour: sa!, facing: sb!, lantern: l! };
    /* the lantern: metal is lit, glass is a light. The alpha tells them apart */
    const z = o.robot.lamp.h / 56; if (!l!.data.some((v, i) => i % 4 === 3 && v === 128)) for (let i = 0; i < l!.data.length; i += 4) if (l!.data[i + 3]) { const r = l!.data[i], u = l!.data[i + 2], y = Math.floor(i / 4 / l!.width); l!.data[i + 3] = y > 20 * z && y < 46 * z && ((r > 70 && r > u * 1.8) || r > 190) ? 255 : 128; }
    while (side && !gl.isContextLost() && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16));
    await this.whenCalm();
    if (gl.isContextLost()) throw new Error("context lost"); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(parts.map((s) => gl.getShaderInfoLog(s)).join(" ") || "link");
    this.marks.linked = performance.now(); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
    for (const n of ["uRes", "uOff", "uSkyOff", "uFarOff", "uTick", "uDawn", "uSnow", "uGust", "uLamp", "uLantern", "uFire", "uHour", "uNight", "uStone", "uStoneAt", "uGem", "uBulb", "uBulbCol", "uBulbAt", "uLay", "uReach", "uQuiet", "uDisc", "uVeil", "uLens", "uTilt", ...(o.uniforms ?? [])]) this.u[n] = gl.getUniformLocation(p, n);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const [W, H] = o.size, put = (i: number, name: string, d: ArrayBufferView, w: number, h: number) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(gl.getUniformLocation(p, name), i);
    };
    this.live.forEach((d, i) => put(i, ["tA", "tB", "tC"][i], d, W, H)); put(4, "tL", new Uint8Array(l!.data), l!.width, l!.height); if (f) put(3, "tF", new Uint8Array(f.data), f.width, f.height); if (x) put(5, "tX", new Uint8Array(x.data), x.width, x.height);
    if (o.gems?.length) gl.uniform4fv(this.u.uGem, o.gems.flatMap(([x, y, D, h, v]) => { const q = this.at(x, y, D), R = o.camera.kind === "eye" ? 1 : .35 + .30 * h; return [q[0], q[1] - .1 * h, q[2] + h * .45, v ? R : -R]; }));
    if (o.glows?.length) gl.uniform3fv(this.u.uStoneAt, o.glows.flatMap(([x, y, , s]) => [x, y, s]));
    this.marks.uploaded = performance.now(); this._soften(); this.marks.ready = performance.now(); this.ready = true; this.born = performance.now(); if (this.still || this.lit) this.lamp.power = 1; this.compose(true); this.wake();
  }
  /** the picture stops, and the graphics memory goes back to the page */
  end() { cancelAnimationFrame(this._raf); clearTimeout(this._timer); this._raf = this._timer = 0; this.ready = false; const gl = this.gl; /* given back a little later: while the graphics card is still at its last picture, the whole page would wait for it */ if (gl) setTimeout(() => { if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext(); }, 1200); this.base = []; this.live = []; }
  show(on: boolean) { this._seen = on; if (on) this.wake(); }
  wake() { this._touched = performance.now(); this._asleep = false; if (this.ready && this._seen && !this._raf) { clearTimeout(this._timer); this._timer = 0; this._raf = requestAnimationFrame(this._loop); } }
  get sleeping() { return this._asleep; }
  get held() { return !!this.want; }
  redraw() { this._drawn = ""; this.wake(); }

  // ------------------------------------------------------------------ where things are
  /** picture pixel and distance to metres: right, away from you, up */
  at(px: number, row: number, D: number): RGB {
    const c = this.def.camera, l = this.lens, p = ((c.kind === "eye" ? l.pitch : c.pitch) * Math.PI) / 180, s = Math.sin(p), k = Math.cos(p);
    if (c.kind === "eye") { const x = ((px + .5 - l.col) / l.focal) * D, u = ((row + .5 - l.row) / l.focal) * D; return l.pitch ? [x, -c.stand + D * k - u * s, c.eye - D * s - u * k] : [x, D - c.stand, c.eye - u]; }
    const u = (c.row - row - .5) / c.ppm, e = D - c.stand; return [(px + .5 - c.col) / c.ppm, u * s + e * k, u * k - e * s];
  }
  private _code(D: number) { const c = this.def.camera; return Math.round(clamp(c.kind === "eye" ? 4 / D : 1 - (D - c.near) / c.range, 0, 1) * 65535); }
  private _decode(v: number) { const c = this.def.camera; return c.kind === "eye" ? 4 / (v / 65535) : c.near + (1 - v / 65535) * c.range; }
  /** how far away the ground is, smoothed, so the light glides over it */
  private _soften() {
    const W = this.def.size[0], c = this.base[2], w = Math.floor(this.mw / 10), h = Math.floor(this.mh / 10), m = new Float32Array(w * h), eye = this.def.camera.kind === "eye";
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let n = 0, s = 0; for (let j = 0; j < 10; j += 3) for (let i = 0; i < 10; i += 3) { const o = ((y * 10 + j) * W + x * 10 + i) * 4, v = c[o] * 256 + c[o + 1]; if (v) { s += v / 65535; n++; } } m[y * w + x] = n ? s / n : 0; }
    let q = m; for (let k = 0; k < 3; k++) { const r = new Float32Array(q.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = clamp(x + i, 0, w - 1), Y = clamp(y + j, 0, h - 1), v = q[Y * w + X]; if (v) { s += v; n++; } } r[y * w + x] = n ? s / n : 0; } q = r; }
    this._depth = eye ? q : q.map((v) => (v ? 4 / this._decode(v * 65535) : 0));
  }
  distance(x: number, y: number) { if (!this._depth) return this.def.camera.stand; const w = Math.floor(this.mw / 10), h = Math.floor(this.mh / 10), v = this._depth[clamp(Math.floor(y / 10), 0, h - 1) * w + clamp(Math.floor(x / 10), 0, w - 1)]; return v ? 4 / v : 60; }

  // ------------------------------------------------------------------ the window
  /** whole pixels of the screen for one picture pixel, as large as `figure` allows inside `zone` */
  static scaleFor(zone: Box, figure: { w: number; h: number }) { const dpr = window.devicePixelRatio || 1; return Math.max(1, Math.floor(Math.min(zone.w / figure.w, zone.h / figure.h) * dpr + .001)) / dpr; }
  /** the best free place for a round thing of radius r in the sky, in canvas pixels, away from every box of words: as near as possible to where you want it. null: there is none */
  protected space(r: number, x: number, y: number, low: number) { let best: { x: number; y: number } | null = null, score = 1e9; for (let cy = r + 6; cy < low - r; cy += 3) for (let cx = r + 8; cx < this.grid.w - r - 8; cx += 4) { const s = Math.abs(cx - x) + Math.abs(cy - y) * 1.3; if (s >= score) continue; if (this._screenKeep.every((k) => Math.hypot(cx - clamp(cx, k.x, k.x + k.w), cy - clamp(cy, k.y, k.y + k.h)) > r + 7)) { score = s; best = { x: cx, y: cy }; } } return best; }
  /** called with the size of the section in css pixels, the box for the figure, what the lantern may not cover, and where no star or snow may fall. A place that wants another crop overrides framing() */
  frame(w: number, h: number, zone: Box, keep: Box[], quiet: Box[]) {
    const s = this.framing(w, h, zone); this.scale = s.scale; this.off = s.off; this.grid = { w: Math.ceil(w / this.scale), h: Math.ceil(h / this.scale) }; const S = this.scale;
    if (this.canvas.width !== this.grid.w || this.canvas.height !== this.grid.h) { this.canvas.width = this.grid.w; this.canvas.height = this.grid.h; } this.canvas.style.width = `${this.grid.w * S}px`; this.canvas.style.height = `${this.grid.h * S}px`;
    this.level = this.off.y; this._screenKeep = keep.map((k) => ({ x: k.x / S, y: k.y / S, w: k.w / S, h: k.h / S })); this._quiet = quiet.slice(0, QUIET).flatMap((k) => [(k.x - 16) / S, (k.y - 16) / S, (k.x + k.w + 16) / S, (k.y + k.h + 16) / S]); while (this._quiet.length < QUIET * 4) this._quiet.push(0); this._follow(); this.redraw();
  }
  /** the eye of a place whose camera is `free`: focal length, column and row straight ahead, degrees downwards. For all others what the camera says */
  lens = { focal: 1, col: 0, row: 0, pitch: 0 };
  private _screenKeep: Box[] = []; private _follow() { this.keep = this._screenKeep.map((k) => ({ ...k, x: k.x + this.off.x, y: k.y + this.off.y })); }
  /** scale and upper left corner for a window. Override it */
  framing(w: number, h: number, zone: Box): { scale: number; off: { x: number; y: number } } { const scale = World.scaleFor(zone, { w: 160, h: 160 }); return { scale, off: { x: Math.round((this.mw - w / scale) / 2), y: Math.round((this.mh - h / scale) / 2) } }; }
  /** the column of the canvas round which strips of different speed slide. Take the middle of your figure: then the picture around it is the same in every window */
  anchor = 0; /** the row of the view when nobody climbs: sky and far strips follow a climb only by their own speed */ protected level = 0;
  /** move the view, in picture pixels. Only for a view that travels */
  view(x: number, y = this.off.y) { const X = Math.round(x), Y = Math.round(y); if (X === this.off.x && Y === this.off.y) return; this.off = { x: X, y: Y }; this._follow(); }

  // ------------------------------------------------------------------ the lantern in the hand of the visitor
  /** css point inside the section, or null to give the lantern back */
  hold(p: { x: number; y: number } | null) { const L = this.def.robot.lamp; this.want = p && { x: p.x / this.scale + this.off.x - L.x, y: p.y / this.scale + this.off.y - 4 };
    /* where he cannot follow, he takes the lantern back instead of leaving it in a corner */
    if (this.want) { const a = this.allowed(this.want); if (this.covers(a) || Math.hypot(a.x - this.want.x, a.y - this.want.y) > 60) this.want = null; } this.wake(); }
  nudge(dx: number, dy: number) { const w = this.want ?? { x: this.lamp.x, y: this.lamp.y }; const q = this.allowed({ x: w.x + dx, y: w.y + dy }); if (!this.covers(q)) this.want = q; this.wake(); }
  protected covers(p: { x: number; y: number }) { const L = this.def.robot.lamp; return this.keep.some((k) => p.x + L.w - 2 > k.x && p.x < k.x + k.w && p.y + L.h > k.y && p.y < k.y + k.h); }
  protected allowed(p: { x: number; y: number }) {
    const m = 5, L = this.def.robot.lamp; let { x, y } = p; const lo = { x: this.off.x + 3, y: this.off.y + this.beyond.up / this.scale + Math.max(3, (this.grid.h - (this.beyond.up + this.beyond.down) / this.scale) * .02) }, hi = { x: this.off.x + this.grid.w - L.w - 3, y: this.off.y + this.grid.h - this.beyond.down / this.scale - L.h - 3 };
    for (let n = 0; n < 4; n++) {
      x = clamp(x, lo.x, hi.x); y = clamp(y, lo.y, hi.y);
      for (const k of this.keep) { const l = x + L.w - 2 + m - k.x, r = k.x + k.w - x + m, t = y + L.h + m - k.y, b = k.y + k.h - y + m; if (l <= 0 || r <= 0 || t <= 0 || b <= 0) continue; const go = [[-l, 0], [r, 0], [0, -t], [0, b]].filter(([dx, dy]) => x + dx >= lo.x - .5 && x + dx <= hi.x + .5 && y + dy >= lo.y - .5 && y + dy <= hi.y + .5).sort((u, v) => Math.abs(u[0] + u[1]) - Math.abs(v[0] + v[1]))[0]; if (go) { x += go[0]; y += go[1]; } }
    }
    return { x, y };
  }
  /** where the lantern may be on its way. A place that wants something kept free, a face, moves it out of there */
  protected apart(p: { x: number; y: number }) { return p; }
  /** a spring with a pendulum below it */
  private _hang(dt: number) {
    const L = this.lamp, P = this.def.robot.lamp, goal = this.want ? this.allowed(this.want) : this.rest(); let busy = false;
    if (this.rigid && !this.want && !this.still) {      /* he carries it: the hand leads, only the swing is free */
      const vx = dt ? clamp((goal.x - L.x) / dt, -600, 600) : 0, vy = dt ? clamp((goal.y - L.y) / dt, -400, 400) : 0; L.vs += (-L.swing * 70 - L.vs * 3.4 - (vx - L.vx) * 1.1 - vx * .10 - vy * .06) * dt; L.vx = vx; L.swing = clamp(L.swing + L.vs * dt, -4.5, 4.5); L.x = goal.x; L.y = goal.y; if (Math.abs(L.swing) > .2 || Math.abs(L.vs) > 1) busy = true; else L.swing = L.vs = 0;
    } else if (this.still || (!this.want && Math.abs(goal.x - L.x) < 1.6 && Math.abs(goal.y - L.y) < 1.6 && Math.abs(L.vx) + Math.abs(L.vy) < 12 && Math.abs(L.swing) < .5)) { L.x = goal.x; L.y = goal.y; L.vx = L.vy = L.vs = L.swing = 0; } else {
      const k = this.want ? 260 : this.pull, c = 2 * Math.sqrt(k) * .92; for (let i = 0; i < 2; i++) { const h = dt / 2; L.vx += ((goal.x - L.x) * k - L.vx * c) * h; L.vy += ((goal.y - L.y) * k - L.vy * c) * h; L.x += L.vx * h; L.y += L.vy * h; L.vs += (-L.swing * 60 - L.vs * 4.2 - clamp(L.vx, -900, 900) * .16) * h; L.swing = clamp(L.swing + L.vs * h, -4, 4); }
      if (Math.abs(goal.x - L.x) + Math.abs(goal.y - L.y) > .3 || Math.abs(L.vx) + Math.abs(L.vy) > 3 || Math.abs(L.swing) > .28 || Math.abs(L.vs) > 1) busy = true; else { L.x = goal.x; L.y = goal.y; }
    }
    if (!this.still) { const c = this.apart(L); L.x = c.x; L.y = c.y; }
    const wantD = this.reach(L.x + P.x, L.y + P.y); L.D += (wantD - L.D) * (this.still ? 1 : 1 - Math.exp(-dt * 11)); if (Math.abs(wantD - L.D) > .05) busy = true; return busy;
  }
  /** how hard the lantern is pulled back to rest() */
  protected pull = 90;
  /** true: the lantern never leaves the hand of the robot, it only swings */
  protected rigid = false;

  // ------------------------------------------------------------------ time
  /** one step of time, without drawing. The page's clock calls it; it can also be called by hand, for frames at even distances */
  advance(dt: number, now = performance.now()) {
    this.clock = now; let busy = false, ticked = false; this._carry += dt * 12; while (this._carry >= 1 && !this.still) { this._carry--; this.tick++; ticked = true; }
    const age = (now - this.born) / 1000, L = this.lamp;
    if (!this.still && !this.lit && age < 1.1) { L.power = age < .25 ? 0 : clamp((age - .25) / .55, 0, 1) * (1.12 - .12 * clamp((age - .7) / .4, 0, 1)); busy = true; } else L.power = 1;
    if (this.step(dt, ticked)) busy = true;
    if (this.def.lantern !== false && this._hang(dt)) busy = true; return { busy, ticked };
  }
  private _loop = (now: number) => {
    this._raf = 0; if (!this.ready || !this._seen) return; if (now - this._last < 3.6) { this._raf = requestAnimationFrame(this._loop); return; } const t0 = performance.now(), dt = Math.min(.05, (now - (this._last || now)) / 1000); this._last = now;
    const { busy, ticked } = this.advance(dt, now);
    if (busy || ticked || this.still || !this._drawn) { this.compose(false); this.draw(); }
    this.cost.push(performance.now() - t0); if (this.cost.length > 600) this.cost.shift();
    if (busy) this._raf = requestAnimationFrame(this._loop);
    /* half a minute after the last touch the wind drops and nothing is drawn any more */
    else if (!this.still && now - this._touched < 30000) this._timer = window.setTimeout(() => { this._timer = 0; if (!this._raf) this._raf = requestAnimationFrame(this._loop); }, 78);
    else this._asleep = true;
  };

  // ------------------------------------------------------------------ pasting things into the maps, so they take light and throw shadows like the stones
  /** put back what was covered last time, let the place draw its cast, and send only the changed part to the chip */
  protected compose(all: boolean) {
    const key = `${this.look()}|`; if (!all && key === this._drawn) return; this._drawn = key; const old = this._dirty, W = this.def.size[0], V = this.live, B = this.base, gl = this.gl; this._dirty = [];
    for (const r of old) for (let y = r.y; y < r.y + r.h; y++) for (let n = 0; n < 3; n++) V[n].set(B[n].subarray((y * W + r.x) * 4, (y * W + r.x + r.w) * 4), (y * W + r.x) * 4);
    this._grown = true; this.cast(); this._grown = false;
    const send = [...old, ...this._dirty].reduce<Box[]>((l, r) => { const n = l.find((q) => r.x < q.x + q.w + 24 && q.x < r.x + r.w + 24 && r.y < q.y + q.h + 24 && q.y < r.y + r.h + 24); if (!n) l.push({ ...r }); else { const x = Math.min(n.x, r.x), y = Math.min(n.y, r.y); n.w = Math.max(n.x + n.w, r.x + r.w) - x; n.h = Math.max(n.y + n.h, r.y + r.h) - y; n.x = x; n.y = y; } return l; }, []);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, W); for (const r of send) { gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, r.x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, r.y); for (let n = 0; n < 3; n++) { gl.activeTexture(gl.TEXTURE0 + n); gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x, r.y, r.w, r.h, gl.RGBA, gl.UNSIGNED_BYTE, V[n]); } }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  }
  /** remember that this box is about to change. Returns it cut to the main strip */
  touch(x: number, y: number, w: number, h: number) { const X = Math.max(0, Math.floor(x)), Y = Math.max(0, Math.floor(y)), r = { x: X, y: Y, w: Math.min(this.mw, Math.ceil(x + w)) - X, h: Math.min(this.mh, Math.ceil(y + h)) - Y }; if (!this._grown) throw new Error("draw only inside cast()"); if (r.w > 0 && r.h > 0) this._dirty.push(r); return r; }
  /** darkens the ground where something stands on it: middle, half width, half height, how much light is left */
  contact(cx: number, cy: number, rx: number, ry: number, k: number) {
    const W = this.def.size[0], V = this.live, r = this.touch(cx - rx, cy - ry, rx * 2 + 1, ry * 2 + 1);
    for (let y = Math.max(r.y, Math.floor(cy - ry)); y <= cy + ry && y < this.mh; y++) for (let x = Math.max(r.x, Math.floor(cx - rx)); x <= cx + rx && x < this.mw; x++) { const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (e > 1) continue; const o = (y * W + x) * 4 + 2, c = V[2][o]; if ((c & 7) === 4 && this.def.water) continue; V[2][o] = (Math.round((c >> 3) * (e < .45 ? k : (1 + k) / 2)) << 3) | (c & 7); V[1][o] *= e < .45 ? k : (1 + k) / 2; }
  }
  /** every pixel of one of the robot's pictures, ready to be pasted: x, y, colour, way it faces, light of the hour, how far it stands out, kind. Made once for each picture and side of each robot (on the first screen a small one walks far up while the large one sits in front) */
  private _ready = new WeakMap<object, Map<string, Uint8Array>>();
  private _pixels(name: string, flip: boolean) {
    const id = `${name}${flip}`; let mine = this._ready.get(this.art.colour); if (!mine) this._ready.set(this.art.colour, (mine = new Map())); const had = mine.get(id); if (had) return had; const A = this.def.robot, [sx, sy, w, h] = A.rects[name], a = this.art.colour, b = this.art.facing, [kx, ky, kz] = this.def.key, word = flip ? A.letter?.[name] : undefined, o: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let q = flip ? w - 1 - x : x; /* the letters on his bag are not turned round with him */ if (word && q >= word[0] && q < word[0] + word[2] && y >= word[1] && y < word[1] + word[3]) q = 2 * word[0] + word[2] - 1 - q;
      const s = ((sy + y) * a.width + sx + q) * 4; if (!a.data[s + 3]) continue; const nx = (b.data[s] / 127.5 - 1) * (flip ? -1 : 1), nz = b.data[s + 1] / 127.5 - 1, ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz));
      o.push(x, y, a.data[s], a.data[s + 1], a.data[s + 2], flip ? 255 - b.data[s] : b.data[s], b.data[s + 1], Math.round(clamp(kx * nx + ky * ny + kz * nz, 0, 1) * 6) / 6 * 255, b.data[s + 2] >> 3, (27 << 3) | (b.data[s + 2] & 7));
    }
    const all = Uint8Array.from(o); mine.set(id, all); return all;
  }
  /** one of the robot's pictures at a point and a distance. Rows from `cut` down stay where they are, the rest moves by `drop`: that is how he breathes. `flip` turns him round */
  sprite(name: string, px: number, py: number, D: number, o: { thick?: number; cut?: number; drop?: number; flip?: boolean } = {}) {
    px = Math.round(px); py = Math.round(py); const { thick = .35, cut = 0, drop = 0, flip = false } = o, [, , w, h] = this.def.robot.rects[name], P = this._pixels(name, flip), [C, N, F] = this.live, W = this.def.size[0]; this.touch(px, py + Math.min(0, drop), w, h + Math.abs(drop));
    const far = Array.from({ length: 32 }, (_, i) => this._code(D - (i / 31) * thick)), before = this._code(D - .8);
    for (let i = 0; i < P.length; i += 10) {
      const X = px + P[i], Y = py + P[i + 1] + (P[i + 1] < cut ? drop : 0); if (X < 0 || Y < 0 || X >= this.mw || Y >= this.mh) continue; const p = (Y * W + X) * 4; if (F[p] * 256 + F[p + 1] > before) continue; const v = far[P[i + 8]];
      C[p] = P[i + 2]; C[p + 1] = P[i + 3]; C[p + 2] = P[i + 4]; N[p] = P[i + 5]; N[p + 1] = P[i + 6]; N[p + 2] = P[i + 7]; F[p] = v >> 8; F[p + 1] = v & 255; F[p + 2] = P[i + 9];
    }
  }
  /** a stone or anything else that was rendered by itself. `nearer` moves it towards you, in metres */
  piece(o: Piece, px: number, py: number, nearer = 0, tolerance = .1) {
    const [a, b, c] = o.maps, V = this.live, W = this.def.size[0]; this.touch(px, py, o.w, o.h);
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const X = px + x, Y = py + y; if (X < 0 || Y < 0 || X >= this.mw || Y >= this.mh) continue; const s = ((o.y + y) * a.width + o.x + x) * 4; if (!c.data[s] && !c.data[s + 1]) continue; const p = (Y * W + X) * 4; let iv = c.data[s] * 256 + c.data[s + 1]; if (nearer) iv = this._code(this._decode(iv) - nearer); const fr = V[2][p] * 256 + V[2][p + 1]; if (fr && this._decode(fr) < this._decode(iv) - tolerance) continue;
      for (let i = 0; i < 3; i++) { V[0][p + i] = a.data[s + i]; V[1][p + i] = b.data[s + i]; } V[2][p] = iv >> 8; V[2][p + 1] = iv & 255; V[2][p + 2] = c.data[s + 2]; }
  }
  /** one glowing pixel, for faces and small signs. Call touch() for the box first */
  dot(x: number, y: number, c: readonly number[] = [255, 221, 92]) { if (x < 0 || y < 0 || x >= this.mw || y >= this.mh) return; const o = (y * this.def.size[0] + x) * 4, V = this.live; V[0][o] = c[0]; V[0][o + 1] = c[1]; V[0][o + 2] = c[2]; V[2][o + 2] = (31 << 3) | 6; }

  // ------------------------------------------------------------------ one picture
  draw() {
    const gl = this.gl, u = this.u, L = this.lamp, d = this.def, P = d.robot.lamp, p = this.at(L.x + P.x + L.swing * 1.6 * (P.h / 56), L.y + P.y, L.D), fl = this.still ? 1 : 1 + .045 * Math.sin(this.tick * 1.7) + .035 * Math.sin(this.tick * .73 + 1), h = this.hour, eye = d.camera.kind === "eye";
    gl.viewport(0, 0, this.grid.w, this.grid.h); gl.uniform2f(u.uRes, this.grid.w, this.grid.h); gl.uniform2f(u.uOff, this.off.x, this.off.y); gl.uniform4fv(u.uQuiet, this._quiet.length ? this._quiet : new Array(QUIET * 4).fill(0));
    const slide = (v: number) => (v === 1 ? [this.off.x, this.off.y] : [Math.floor((this.off.x + this.anchor) * v) - this.anchor, this.level + Math.round((this.off.y - this.level) * v)]);
    const sky = slide(d.sky?.speed ?? 1), fo = slide(d.far?.speed ?? 1); gl.uniform2f(u.uSkyOff, sky[0], sky[1]); gl.uniform3f(u.uFarOff, fo[0], fo[1] - (d.far?.y ?? 0), 0);
    if (d.layers) gl.uniform4fv(u.uLay, d.layers.flatMap((l, k) => { const q = slide(l.speed); return [q[0] + (l.x ?? 0), (l.floor ? l.rect.h - this.grid.h + l.y : q[1] - l.y) - (this.low[k] ?? 0), l.repeat ? 1 : l.ends ? -1 : 0, l.away ?? 0]; }));
    if (d.disc) gl.uniform3f(u.uDisc, this.disc.x, this.disc.y, this.discPower);
    gl.uniform3fv(u.uHour, [...h.sky, h.up, h.low, h.key, h.air, h.halo, h.snow, h.deep, h.far, ...h.cloud].flat()); gl.uniform2f(u.uNight, h.stars, h.river); gl.uniform3fv(u.uFire, [...this.fire.edge, ...this.fire.core, ...this.fire.air]);
    gl.uniform1f(u.uVeil, this.veil); if (d.camera.kind === "eye" && d.camera.free) { const l = this.lens, p = (l.pitch * Math.PI) / 180; gl.uniform3f(u.uLens, l.focal, l.col, l.row); gl.uniform2f(u.uTilt, Math.sin(p), Math.cos(p)); } gl.uniform1f(u.uTick, this.tick); gl.uniform1f(u.uDawn, this.on); gl.uniform1f(u.uSnow, this.still ? 0 : this.falling); gl.uniform1f(u.uGust, 1); gl.uniform1f(u.uReach, eye ? Math.max(1, L.D / d.camera.stand) : 1);
    gl.uniform4f(u.uLamp, p[0], p[1], p[2], L.power * fl); gl.uniform4f(u.uLantern, Math.round(L.x), Math.round(L.y), L.swing, this.inHand() ? 1 : 0);
    if (d.glows?.length) gl.uniform4fv(u.uStone, d.glows.flatMap(([x, y, D], i) => { const q = this.at(x, y, D); return [q[0], q[1] - .25 - (eye ? D * .006 : 0), q[2], this.glow[i] * (1 + .03 * Math.sin(this.tick * .5 + i * 2))]; }));
    if (d.lamps) { const b = this.bulbs, n = d.lamps, a = new Float32Array(n * 4), c = new Float32Array(n * 4), s = new Float32Array(n * 3); for (let i = 0; i < Math.min(n, b.length); i++) { const q = this.at(b[i].x, b[i].y, b[i].D); a.set([...q, b[i].power * (this.still ? 1 : 1 + .05 * Math.sin(this.tick * 1.3 + i * 2.1))], i * 4); c.set([...b[i].colour, b[i].reach ?? 1], i * 4); s.set([b[i].x, b[i].y, b[i].size ?? 8], i * 3); } gl.uniform4fv(u.uBulb, a); gl.uniform4fv(u.uBulbCol, c); gl.uniform3fv(u.uBulbAt, s); }
    this.uniforms(); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const x = Math.round((L.x + P.x - this.off.x) * this.scale), y = Math.round((L.y + P.y - this.off.y) * this.scale), k = `${x},${y}`; if (k !== this._told) { this._told = k; this.onLight?.(x, y); }
  }
  /** the still picture of state n (a stop, a way, a colour). A place with several states sets the state here and then calls photograph() */
  portrait(_n: number, x: number, y: number, w: number, h: number) { return { x, y, w, h, src: this.photograph(x, y, w, h) }; }
  /** draws a part of the place at one css pixel for one picture pixel and returns it, for the still pictures */
  photograph(x: number, y: number, w: number, h: number, anchor = this.anchor, level = y) { this.scale = 1; this.off = { x, y }; this.level = level; this.anchor = anchor; this.grid = { w, h }; this._quiet = []; this.canvas.width = w; this.canvas.height = h; this.compose(true); this.draw(); return this.canvas.toDataURL("image/png"); }
}
