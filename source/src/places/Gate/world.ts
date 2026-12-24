import { AMBER, World, clamp, mix, pixels, type Box, type RGB } from "../../world/engine";
import { HOURS, hourAt } from "../../world/hours";
import type { Place } from "../../world/types";
import lantern from "../../world/robot/robot9-l.webp";
import { FULL, HALOS, LIGHTS, flyF, flyV, grainF, lightF, manF, manV, mapsF, mapsV, shadeF, shadeV, spriteF, spriteV } from "./glsl";
import { INFO, NET, STONE, unpack, type Run } from "./stones";
import type { Part, Take } from "../../world/warm";
import type { Result } from "../../data/calls";
import { STORY, between, type Cue } from "../../data/story";
import { CLOSED, HIT, LONG, PULL, SHUTS, TIME, clip, closing, ending, mixed, story, type Moment } from "./story";
import man from "./robot.json"; import manA from "./robot-a.webp"; import manB from "./robot-b.webp"; import far from "./far.webp";

/* The gate is the one place with an eye that travels, so its maps are not baked: the stones themselves are here, and the graphics chip draws colour, facing and distance anew for every step, on the same grid of whole pixels, one sample for each.
   The light is the light of the other places. Time, loading, the lantern and its string come from the shared engine. */
const F = 430, TALL = 1.6, HIGH = 1.7, NEARER = (TALL * F) / 49 /* he is always as far away as 49 pixels ask for */, /** how far he holds the lantern away from him */ HOLD = .35, START = -66, END = .6, GATE = -.95, ROLL = 6.5, HUB = INFO.base + 3.1, HAND: RGB = [1, .52, .17], ICE: RGB = [.15, .34, .95], WARM: RGB = [1, .60, .24], MOON: RGB = [.40, .56, 1];
const TILL = (y: number) => INFO.base * clamp((y + 8.6) / 3.9, 0, 1), LEVEL = (y: number) => (y < -8.2 ? 0 : y < -6.7 ? .25 : y < -5.2 ? .5 : INFO.base), CAIRN = [INFO.cairns[2], INFO.cairns[0], INFO.cairns[1]], LAST = { x: 1.55, y: 11.1, z: CAIRN[0][2] + .35 };
const PLACE: Place = { size: [1, 1], camera: { kind: "eye", focal: F, col: 0, row: 0, eye: HIGH, stand: NEARER }, maps: ["", "", ""], robot: { colour: "", facing: "", lantern: "", rects: {}, face: {}, lamp: man.lamp, size: 1 / 3 }, hour: HOURS.darkest, key: [0, 0, 1], air: [0, 1], fire: AMBER };
/** a box of words, in css pixels of the section, and when they are lit */
export type Words = Box & { cue: Cue; /** they stand on a panel of their own */ panel: boolean };
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
const ONE: Take[] = [[3, "float"], [4, "float"], [3, "float", "", true], [3, "float", "", true], [4, "float", "", true], ...Array.from({ length: 4 }, (): Take => [4, "byte", "part", true])], SKIN: Take[] = [[3, "float"], [4, "int8", "part"], [4, "byte", "part"], [4, "byte", "part"]], SHADE = { colour: [], depth: true }, MAPS: Part["into"] = { colour: ["RGBA8", "RGBA8", "RGBA8"], depth: true };
/** the programs of the gate, and how each one is used */
const PROGRAMS: Record<string, Part> = {
  stone: { v: mapsV(true), f: mapsF, takes: ONE, into: MAPS }, net: { v: mapsV(false), f: mapsF, takes: SKIN, into: MAPS }, sprite: { v: spriteV, f: spriteF, into: MAPS, shape: "TRIANGLE_STRIP" }, shadeStone: { v: shadeV(true), f: shadeF, takes: ONE, into: SHADE }, shadeNet: { v: shadeV(false), f: shadeF, takes: SKIN, into: SHADE },
  man: { v: manV, f: manF, into: SHADE, shape: "TRIANGLE_STRIP" }, grain: { v: FULL, f: grainF, into: { colour: ["RG8"] } }, light: { v: FULL, f: lightF(INFO.gems.length, 3, INFO.far, 300, INFO.base) }, fly: { v: flyV, f: flyF, takes: [[4, "float"]], shape: "POINTS" },
};
export const parts = Object.values(PROGRAMS);
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class GateWorld extends World {
  /** the column of the gate, the row of the horizon, how far away the stone is when he stands before it */
  eye = { x: 240, row: 232, stand: 20 };
  /** what is drawn now, and what it is made of: the way of the page, and the call that was picked last */
  now: Moment = { ...CLOSED }; private way = 1; private goal: number | null = null; private pick: { r: Result; t: number; wait: number; from: Moment } | null = null; private hold_ = 0; /** snow and embers that were let loose fall to the end, whatever is asked next */ private loose = { fall: 1, ember: 1 };
  private cam = { x: 0, y: -20, z: HIGH }; private him = { x: -.9, y: -6, z: 0, step: 0 }; private speed = 0; private lastRoll = 0; /** how fast the stone is closing */ private shuts = 0; private dust = 0; private side = 1; private thud = 9; private blink = 0; private next = 30; private words: Words[] = []; private told_ = false; private hushes = new Float32Array(32); private hushed = new Float32Array(8); private calm = new Float32Array(8);
  private prog: Record<string, Prog> = {}; private vao: Record<string, WebGLVertexArrayObject> = {}; private runs!: ReturnType<typeof unpack>; private stoneBuffer!: WebGLBuffer; private tex: Record<string, WebGLTexture> = {}; private fbo: Record<string, WebGLFramebuffer> = {}; private sized = ""; private beamKey = ""; private beamM = new Float32Array(16); private moonM = new Float32Array(16);
  /** `at`: how far the page has been scrolled, or null when it tells no story */
  constructor(canvas: HTMLCanvasElement, still: boolean, result: Result, at: number | null) { super(canvas, PLACE, still); this.rigid = true; this.rest_ = ending(result); if (at !== null && !still) { this.way = this.goal = at; this.now = story(at); } else this.now = this.rest_; this.lastRoll = this.now.roll; }
  /** the moment without a scroll: the last result */ private rest_: Moment;

  // ---------------------------------------------------------------- what the page says
  /** 0 to 1: how far the page has been scrolled through the place */
  scroll(p: number, at_once = false) { const q = clamp(p, 0, 1); if (this.goal === q && !at_once) return; const first = this.goal === null; this.goal = q; if (at_once || first || !this.ready) this.way = q; if (!this.ready) this.other(story(q)); if (this.pick && this.hold_ === 1) { this.hold_ = .999; this.let_(); } this.wake(); }
  /** the page tells no story (any more): the picture of this result */
  stay(r: Result) { if (this.goal === null) return; this.goal = null; this.pick = null; this.hold_ = 0; this.rest_ = ending(r); this.other(this.rest_); this.lastRoll = this.now.roll; this.wake(); }
  /** the words of the section: where they are lit no snow falls and no star stands, and the lantern keeps away */
  hush(list: Words[], tells: boolean) { this.words = list.slice(0, 8); this.told_ = tells; this.wake(); }
  private lit_() { const w = this.way * LONG, S = this.scale; this.keep = []; this.hushes.fill(0); this.words.forEach((k, i) => { const c = k.cue, on = !this.told_ || this.goal === null ? 1 : between(w, c) * (c.length > 2 ? 1 - between(w, c.slice(2)) : 1); this.hushed[i] = on; this.calm[i] = k.panel ? 0 : on; this.hushes.set([(k.x - 16) / S, (k.y - 16) / S, (k.x + k.w + 16) / S, (k.y + k.h + 16) / S], i * 4); if (on > .1) this.keep.push({ x: k.x / S, y: k.y / S, w: k.w / S, h: k.h / S }); }); }
  /** a call was picked: the gate answers, from wherever it is */
  knock(r: Result) { if (this.still || !this.ready) { this.rest_ = ending(r); this.other(this.rest_); this.wake(); return; } this.let_(); /* a refused call reaches the stone when it has closed, not before */ const wait = r === "shut" ? Math.max(0, closing(this.now.roll) - HIT) : 0; this.pick = { r, t: -wait, wait, from: this.now }; this.hold_ = 1; this.wake(); }

  /** another moment at once. Without a living picture the still one changes with it */
  private other(m: Moment) { const old = this.picture; this.now = m; if (!this.ready && this.picture !== old) this.onStill?.(); }
  private let_() { const m = this.now; if (m.fall > 0 && m.fall < 1) this.loose.fall = m.fall; if (m.ember > 0 && m.ember < 1) this.loose.ember = m.ember; }

  // ---------------------------------------------------------------- time
  private base_(): Moment { return this.goal === null ? this.rest_ : story(this.way); }
  protected step(dt: number, ticked: boolean) {
    let busy = false; if (this.still) { this.settle(); return false; }
    if (this.goal !== null && this.way !== this.goal) { const d = this.goal - this.way; this.way = Math.abs(d) < .0002 ? this.goal : this.way + d * (1 - Math.exp(-dt / .12)); busy = true; }
    let m = this.base_();
    if (this.pick) {
      const k = this.pick; k.t += dt; const c = clip(k.r, clamp(k.t, 0, TIME[k.r])), end = ending(k.r).roll, b = this.base_(); c.walk = b.walk > 1 ? 1 : b.walk; c.hour = Math.min(2, b.hour); c.snow = Math.max(.7, Math.min(.9, b.snow)); const q = mixed({ ...k.from, call: c.call, light: Math.min(c.light, k.from.light + c.light), fall: c.fall, ember: c.ember }, c, smooth(0, .5, k.t + k.wait)); /* from one answer straight to the next: a stone that stands open does not close first */ q.roll = end < k.from.roll ? end : Math.max(k.from.roll, c.roll); if (this.hold_ < 1) q.fall = q.ember = 0;
      if (this.hold_ < 1) { this.hold_ -= dt / .5; busy = true; } if (this.hold_ <= 0) { this.pick = null; this.hold_ = 0; } else m = mixed(m, q, smooth(0, 1, this.hold_)); if (k.t < TIME[k.r]) busy = true; else if (this.goal === null) { this.rest_ = q; this.pick = null; }
    }
    for (const [n, v] of [["fall", .4], ["ember", .75]] as const) if (this.loose[n] < 1) { this.loose[n] = Math.min(1, this.loose[n] + dt * v); busy = true; if (m[n] <= 0 || m[n] >= 1) m = { ...m, [n]: this.loose[n] }; else this.loose[n] = 1; }
    /* the stone never closes at once, whoever asks: it gathers way and rolls shut. Only the last way through belongs to the page alone */
    if (m.roll < this.now.roll && !m.hole && !this.now.hole) { this.shuts = Math.min(SHUTS, this.shuts + dt * PULL); const roll = Math.max(m.roll, this.now.roll - this.shuts * dt); if (roll > m.roll) { /* no frost before it has closed */ const free = smooth(0, .12, roll); m = { ...m, roll, cold: m.cold * (1 - free), left: mix(m.left, this.now.left, free), right: mix(m.right, this.now.right, free) }; if (m.cold > 0 || free) m.fall = m.ember = 0; busy = true; } else this.shuts = 0; } else this.shuts = 0;
    /* the weight of the stone: dust while it moves, a jolt when it stops */
    const v = dt ? ((m.roll - this.lastRoll) * ROLL) / dt : 0; this.lastRoll = m.roll; if (Math.abs(this.speed) > 1.6 && Math.abs(v) < .5) this.thud = 0; this.speed += (v - this.speed) * (1 - Math.exp(-dt / .05)); if (Math.abs(this.speed) < .02) this.speed = 0; else busy = true; if (Math.abs(v) > .3) this.side = Math.sign(v);
    const want = clamp(Math.abs(this.speed) * .8, 0, 1), old = this.dust; this.dust += (want - this.dust) * (1 - Math.exp(-dt / (want > this.dust ? .08 : .9))); if (this.dust < .012) this.dust = 0; if (this.dust !== old) busy = true; if (this.thud < 1) { this.thud += dt; busy = true; }
    if (ticked && this.tick >= this.next) { this.blink = this.tick + 2; this.next = this.tick + 26 + Math.floor(Math.random() * 40); }
    this.now = m; this.settle(); return busy;
  }
  /** where the eye stands and where he walks, for the moment that is drawn */
  private settle() {
    const m = this.now, stand = GATE - this.eye.stand, y = m.walk <= 1 ? mix(START, stand, m.walk) : mix(stand, END, m.walk - 1); const r = this.him; r.y = y + NEARER; r.z = r.y > .8 ? INFO.base - (r.y - .8) * .62 /* behind the gate the path goes down */ : r.y > -8.6 ? LEVEL(r.y) : 0; r.step = Math.floor((r.y - START) / .46); this.cam = { x: 0, y, z: HIGH + TILL(r.y) };
  }
  /** he stands still when the eye does */
  private frameOf() { const m = this.now; if (m.turn > .5) return this.tick < this.blink ? "blink" : "front"; const walking = m.walk < .999 || (m.walk > 1.001 && m.walk < 1.999); return !walking ? "back" : ["back", "left", "back", "right"][((this.him.step % 4) + 4) % 4]; }
  private corner() { const f = this.frameOf() as keyof typeof man.rects, [, , w, h] = man.rects[f], jolt = this.shake(), feet = Math.round(this.eye.row + ((this.cam.z - this.him.z) / NEARER) * F) + jolt, x = Math.round(this.eye.x + (this.him.x / NEARER) * F) - (f === "front" || f === "blink" ? 19 : 20); return { x, y: feet - h, w, h, f }; }
  /** the ground shakes by whole pixels */
  private shake() { return Math.abs(this.speed) > 1.2 ? this.tick % 2 : this.thud < .28 ? (this.thud < .07 ? 2 : this.thud < .14 ? 0 : this.thud < .21 ? 1 : 0) : 0; }

  // ---------------------------------------------------------------- the window
  framing(w: number, h: number, zone: Box) {
    const dpr = window.devicePixelRatio || 1, grid = w < 600 ? 2 : w < 1700 ? 3 : w < 2200 ? 4 : 5, scale = Math.max(1, Math.round(grid * dpr)) / dpr, gw = w / scale, gh = h / scale, x = gw / 2 /* a gate stands in the middle */, foot = Math.min((zone.y + zone.h) / scale - 3, gh - 6), row = Math.round(foot - (HIGH / NEARER) * F), top = (this.beyond.up + (zone.y - this.beyond.up) * .55) / scale, tall = clamp(Math.min(row - top - 2, (x - 8) / .95, zone.w < w * .6 ? (zone.w / scale) * .79 /* between two columns of boards the stone has room on both sides */ : 999), 58, 112);
    this.eye = { x: Math.round(x), row, stand: (5.95 * F) / tall }; return { scale, off: { x: 0, y: 0 } };
  }
  frame(w: number, h: number, zone: Box, keep: Box[], quiet: Box[]) { super.frame(w, h, zone, keep, quiet); this.lit_(); this.settle(); this.wake(); }

  // ---------------------------------------------------------------- the lantern
  protected rest() { const c = this.corner(), [hx, hy] = c.f === "front" || c.f === "blink" ? man.fist.front : man.fist.back; return { x: c.x + hx - 4, y: c.y + hy - 1 + (c.h - 49) }; }
  protected inHand() { return true; }
  /** he holds it out in front of him: beyond him while he looks at the gate, on our side when he has turned round */
  protected reach() { return NEARER + (this.now.turn > .5 ? -HOLD : HOLD); }

  // ---------------------------------------------------------------- the chip
  private program(name: string, v: string, f: string) { const gl = this.gl, p = gl.createProgram()!; for (const [t, x] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, x); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); this.prog[name] = { p, u: {} }; return p; }
  private at_(name: string, u: string) { const P = this.prog[name]; return u in P.u ? P.u[u] : (P.u[u] = this.gl.getUniformLocation(P.p, u)); }
  private texture(name: string, w: number, h: number, kind: "colour" | "depth", data: ArrayBufferView | null = null) { const gl = this.gl; if (this.tex[name]) gl.deleteTexture(this.tex[name]); const t = (this.tex[name] = gl.createTexture()!); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); if (kind === "depth") gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  private target(name: string, colours: string[], depth: string) { const gl = this.gl; if (this.fbo[name]) gl.deleteFramebuffer(this.fbo[name]); const b = (this.fbo[name] = gl.createFramebuffer()!); gl.bindFramebuffer(gl.FRAMEBUFFER, b); colours.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, this.tex[c], 0)); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tex[depth], 0); gl.drawBuffers(colours.length ? colours.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("no framebuffer: " + name); }
  private bind(unit: number, name: string, prog: string, u: string) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, this.tex[name]); gl.uniform1i(this.at_(prog, u), unit); }

  async start() {
    this.marks.start = performance.now(); const gl = this.canvas.getContext("webgl2", { antialias: false, alpha: true, depth: false, powerPreference: "low-power", preserveDrawingBuffer: false }); if (!gl) throw new Error("no webgl2"); this.gl = gl; const side = gl.getExtension("KHR_parallel_shader_compile");
    const all = Object.entries(PROGRAMS).map(([n, { v, f }]) => this.program(n, v, f));
    const [ma, mb, la, fa] = await Promise.all([manA, manB, lantern, far].map(pixels)); this.runs = unpack(); this.marks.decoded = performance.now(); while (side && !gl.isContextLost() && !all.every((p) => gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 16));
    await this.whenCalm(); if (gl.isContextLost()) throw new Error("context lost"); for (const [n, { p }] of Object.entries(this.prog)) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${n}: ${gl.getProgramInfoLog(p)} ${(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join(" ")}`); this.marks.linked = performance.now();
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    /* the lantern: metal is lit, glass is a light */
    for (let i = 0; i < la.data.length; i += 4) if (la.data[i + 3]) { const r = la.data[i], b = la.data[i + 2], y = Math.floor(i / 4 / la.width), z = man.lamp.h / 56; la.data[i + 3] = y > 20 * z && y < 46 * z && ((r > 70 && r > b * 1.8) || r > 190) ? 255 : 128; }
    this.texture("manA", ma.width, ma.height, "colour", new Uint8Array(ma.data)); this.texture("manB", mb.width, mb.height, "colour", new Uint8Array(mb.data)); this.texture("lantern", la.width, la.height, "colour", new Uint8Array(la.data)); this.texture("far", fa.width, fa.height, "colour", new Uint8Array(fa.data));
    const G = 128, grain = (this.tex.grain = gl.createTexture()!); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, grain); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RG8, G, G, G); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
    const empty = (this.vao.empty = gl.createVertexArray()!), fb = gl.createFramebuffer(); gl.bindVertexArray(empty); gl.useProgram(this.prog.grain.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, G, G); for (let z = 0; z < G; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, grain, 0, z); gl.uniform1f(this.at_("grain", "uZ"), z + .5); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.deleteFramebuffer(fb);
    const buffer = (d: ArrayBufferView | ArrayBuffer) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d as ArrayBuffer, gl.STATIC_DRAW); return b; }, attr = (i: number, n: number, type: number, norm: boolean, stride: number, at: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, at); };
    this.vao.stone = gl.createVertexArray()!; gl.bindVertexArray(this.vao.stone); buffer(this.runs.shape); attr(0, 3, gl.FLOAT, false, 28, 0); attr(1, 4, gl.FLOAT, false, 28, 12); this.stoneBuffer = buffer(this.runs.stones); for (let i = 2; i < 9; i++) gl.vertexAttribDivisor(i, 1);
    this.vao.net = gl.createVertexArray()!; gl.bindVertexArray(this.vao.net); buffer(this.runs.nets); attr(0, 3, gl.FLOAT, false, NET, 0); attr(1, 4, gl.BYTE, true, NET, 12); attr(2, 4, gl.UNSIGNED_BYTE, true, NET, 16); attr(3, 4, gl.UNSIGNED_BYTE, true, NET, 20);
    this.vao.fly = gl.createVertexArray()!; gl.bindVertexArray(this.vao.fly); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; buffer(Float32Array.from({ length: 1500 * 4 }, rnd)); attr(0, 4, gl.FLOAT, false, 16, 0); gl.bindVertexArray(null);
    this.texture("beam", 1024, 1024, "depth"); this.target("beam", [], "beam"); this.texture("moon", 2048, 1024, "depth"); this.target("moon", [], "moon"); this.matrices(); this.moon();
    if (this.canvas.width) this.sized = ""; this.marks.uploaded = this.marks.ready = performance.now(); this.ready = true; this.born = performance.now(); this.lamp.power = 1; this.settle(); Object.assign(this.lamp, this.rest(), { D: this.reach() }); this.wake();
  }
  /** the maps are drawn for every picture, so there is nothing to put back */
  protected compose() {}
  private matrices() {
    /* from the last cairn through the gate: x and z over the way towards us, shifted so that the doorway fills the map */
    const n = 1, f = 62, sx = 1 / .37, sz = 1 / .32, hx = -.10, hz = -.09, { x, y, z } = LAST, a = (f + n) / (f - n), b = (-2 * f * n) / (f - n); this.beamM.set([sx, 0, 0, 0, hx * sx, hz * sz, -a, -1, 0, sz, 0, 0, -x * sx - y * hx * sx, -z * sz - y * hz * sz, a * y + b, y]);
    const L = [-.24, -.60, .76], l = Math.hypot(...L), k = L.map((v) => v / l), dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], u0 = [-k[0] * k[1], 1 - k[1] * k[1], -k[2] * k[1]], ul = Math.hypot(...u0), u = u0.map((v) => v / ul), v = [k[1] * u[2] - k[2] * u[1], k[2] * u[0] - k[0] * u[2], k[0] * u[1] - k[1] * u[0]], c: number[][] = []; for (const X of [-14, 14]) for (const Y of [-66, 19]) for (const Z of [-1, 23]) c.push([X, Y, Z]);
    const row = (d: number[], neg = false) => { const e = c.map((p) => dot(p, d)), lo = Math.min(...e), hi = Math.max(...e), s = (neg ? -2 : 2) / (hi - lo); return [d[0] * s, d[1] * s, d[2] * s, ((neg ? 1 : -1) * (hi + lo)) / (hi - lo)]; }, r = [row(u), row(v), row(k, true), [0, 0, 0, 1]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) this.moonM[i * 4 + j] = r[j][i];
  }
  /** which stone of a run is the first that lies beyond y */
  private static after(ys: Float32Array, y: number) { let a = 0, b = ys.length; while (a < b) { const m = (a + b) >> 1; if (ys[m] < y) a = m + 1; else b = m; } return a; }
  private stones(prog: string, runs: Run[], from: number, to = 1e9) {
    const gl = this.gl; gl.bindVertexArray(this.vao.stone); gl.bindBuffer(gl.ARRAY_BUFFER, this.stoneBuffer); void prog;
    for (const r of runs) { const a = from < -1e8 ? 0 : GateWorld.after(r.ys, from), b = to > 1e8 ? r.stones : GateWorld.after(r.ys, to); if (b <= a) continue; const o = (r.from + a) * STONE; gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, STONE, o); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, STONE, o + 12); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, STONE, o + 24); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, STONE, o + 40); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.UNSIGNED_BYTE, true, STONE, o + 44); gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 4, gl.UNSIGNED_BYTE, true, STONE, o + 48); gl.enableVertexAttribArray(8); gl.vertexAttribPointer(8, 4, gl.UNSIGNED_BYTE, true, STONE, o + 52); gl.drawArraysInstanced(gl.TRIANGLES, r.first, r.count, b - a); }
  }
  /** the great stone where it is now. 0/0/0 and no turn: everything else */
  private pose(prog: string, great: boolean) { const gl = this.gl, x = great ? this.now.roll * ROLL : 0, t = great ? x / (INFO.rad * .985) : 0; gl.uniform3f(this.at_(prog, "uAt"), x, great ? GATE : 0, great ? HUB : 0); gl.uniform2f(this.at_(prog, "uTurn"), Math.sin(t), Math.cos(t)); }
  private solid(stone: string, net: string, set: (p: string) => void, from: number, to: number, nets: number[], great: boolean) {
    const gl = this.gl, R = this.runs; gl.useProgram(this.prog[stone].p); set(stone); this.pose(stone, false); this.stones(stone, R.still, from, to); if (great) { this.pose(stone, true); this.stones(stone, R.rolling, -1e9); }
    gl.useProgram(this.prog[net].p); set(net); gl.bindVertexArray(this.vao.net); this.pose(net, false); for (const k of nets) { const p = R.part[k]; let a = p.first; if (k === 0 && from > -1e8) { let i = 0; while (i < p.ys!.length - 1 && p.ys![i + 1] < from) i++; a = p.first + (p.row![i] - p.row![0]); } gl.drawArrays(gl.TRIANGLES, a, p.first + p.count - a); } if (great) { this.pose(net, true); const p = R.part[R.part.length - 1]; gl.drawArrays(gl.TRIANGLES, p.first, p.count); }
  }
  private moon() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.moon); gl.viewport(0, 0, 2048, 1024); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); this.solid("shadeStone", "shadeNet", (p) => gl.uniformMatrix4fv(this.at_(p, "uM"), false, this.moonM), -1e9, 1e9, [0, 1, 2, 3, 4], false); }
  private beam(m: Moment, c: ReturnType<GateWorld["corner"]>) {
    const key = [Math.round(m.roll * 2000), c.f, Math.round(this.him.y * 40)].join(); if (key === this.beamKey) return; this.beamKey = key; const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.beam); gl.viewport(0, 0, 1024, 1024); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); const M = (p: string) => gl.uniformMatrix4fv(this.at_(p, "uM"), false, this.beamM); this.solid("shadeStone", "shadeNet", M, Math.max(-34, this.cam.y - 2), 10.6, [3, 4], true);
    const [x, y, w, h] = man.rects[c.f as keyof typeof man.rects]; if (this.him.y < LAST.y - 1.2) { gl.useProgram(this.prog.man.p); M("man"); gl.uniform3f(this.at_("man", "uFeet"), this.him.x, this.him.y, this.him.z); gl.uniform2f(this.at_("man", "uSize"), (w * NEARER) / F, (h * NEARER) / F); gl.uniform4f(this.at_("man", "uCut"), x, y, w, h); this.bind(0, "manA", "man", "tS"); gl.bindVertexArray(this.vao.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  }

  draw() {
    const gl = this.gl, m = this.now, { w, h } = this.grid, jolt = this.shake(), E = { ...this.eye, row: this.eye.row + jolt }, cam = this.cam, L = this.lamp; if (!w || !h) return; this.lit_();
    if (this.sized !== `${w}x${h}`) { this.sized = `${w}x${h}`; for (const t of ["A", "B", "C"]) this.texture(t, w, h, "colour"); this.texture("D", w, h, "depth"); this.target("maps", ["A", "B", "C"], "D"); }
    const c = this.corner(), open = m.roll > .004; gl.disable(gl.BLEND); if (open) this.beam(m, c);
    // the maps
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.maps); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const eye = (p: string) => { gl.uniform3f(this.at_(p, "uCam"), cam.x, cam.y, cam.z); gl.uniform3f(this.at_(p, "uEye"), E.x, E.row, F); gl.uniform2f(this.at_(p, "uRes"), w, h); };
    this.solid("stone", "net", (p) => { eye(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, this.tex.grain); gl.uniform1i(this.at_(p, "tG"), 0); }, cam.y - 1.5, 1e9, cam.y < 4 ? [0, 1, 2, 3, 4] : [0], true);
    gl.useProgram(this.prog.sprite.p); eye("sprite"); gl.bindVertexArray(this.vao.empty); const [rx, ry] = man.rects[c.f as keyof typeof man.rects]; gl.uniform1i(this.at_("sprite", "uWhat"), 0); gl.uniform4f(this.at_("sprite", "uBox"), c.x, c.y, c.w, c.h); gl.uniform4f(this.at_("sprite", "uCut"), rx, ry, c.w, c.h); gl.uniform1f(this.at_("sprite", "uD"), NEARER); this.bind(0, "manA", "sprite", "tS"); this.bind(1, "manB", "sprite", "tN"); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const lx = Math.round(L.x), ly = Math.round(L.y), P = this.def.robot.lamp; gl.uniform1i(this.at_("sprite", "uWhat"), 1); gl.uniform4f(this.at_("sprite", "uBox"), lx, ly, P.w, P.h); gl.uniform4f(this.at_("sprite", "uCut"), 0, 0, P.w, P.h); gl.uniform1f(this.at_("sprite", "uD"), L.D); this.bind(0, "lantern", "sprite", "tS"); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // the light
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.useProgram(this.prog.light.p); this.night("light", m, eye, open); this.bind(0, "A", "light", "tA"); this.bind(1, "B", "light", "tB"); this.bind(2, "C", "light", "tC"); this.bind(3, "D", "light", "tD"); this.bind(4, "far", "light", "tF"); this.bind(5, "beam", "light", "tBeam"); this.bind(6, "moon", "light", "tMoon"); gl.bindVertexArray(this.vao.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // what flies
    gl.useProgram(this.prog.fly.p); this.night("fly", m, eye, open); this.bind(3, "D", "fly", "tD"); this.bind(5, "beam", "fly", "tBeam"); this.bind(6, "moon", "fly", "tMoon"); gl.bindVertexArray(this.vao.fly); const go = (kind: number, n: number, a = 0, b = 0, d = 0) => { gl.uniform1i(this.at_("fly", "uKind"), kind); gl.uniform4f(this.at_("fly", "uGo"), a, b, d, 0); gl.drawArrays(gl.POINTS, 0, n); };
    if (this.dust > 0) go(2, 110, m.roll * ROLL, this.dust, this.side); if (m.fall > 0 && m.fall < 1) { go(1, 1500, m.fall); go(4, 460, m.fall); } if (m.ember > 0 && m.ember < 1) go(3, 26, m.ember, HUB); if (m.light > .02) go(5, 9); go(0, 1100, m.snow);
    const x = Math.round((L.x + P.x) * this.scale), y = Math.round((L.y + P.y) * this.scale); this.tell(x, y);
  }
  private told = ""; private tell(x: number, y: number) { const k = `${x},${y}`; if (k !== this.told) { this.told = k; this.onLight?.(x, y); } }
  /** a point of the picture at a distance, in metres */
  private spot(px: number, py: number, D: number): RGB { return [this.cam.x + ((px + .5 - this.eye.x) / F) * D, this.cam.y + D, this.cam.z + ((this.eye.row - py - .5) / F) * D]; }
  /** 0: boards stand in front of this lamp. It still lights the stones, but its flame is not drawn: a flame that looks out between two boards is a mistake in the picture */
  private free(i: number) { const [lx, ly, lz] = INFO.lamps[i], D = ly - this.cam.y, x = this.eye.x + ((lx - this.cam.x) / D) * F, y = this.eye.row - ((lz - this.cam.z) / D) * F; let v = 1; for (let k = 0; k < 8; k++) { const q = this.hushes, o = k * 4; if (x > q[o] - 4 && x < q[o + 2] + 4 && y > q[o + 1] && y < q[o + 3]) v = Math.min(v, 1 - this.hushed[k]); } return v; }
  /** everything that shines, for the stones and for the snow */
  private night(p: string, m: Moment, eye: (p: string) => void, open: boolean) {
    const gl = this.gl, U = (n: string) => this.at_(p, n), a = hourAt(m.hour), b = hourAt(m.dawn), H = [a, b].flatMap((q) => [...q.sky, q.up, q.low, q.key, q.air, q.halo, q.snow, q.deep, q.far, ...q.cloud].flat()), t = this.tick, live = !this.still, fl = live ? 1 + .045 * Math.sin(t * 1.7) + .035 * Math.sin(t * .73 + 1) : 1, L = this.lamp, Q = this.def.robot.lamp; eye(p);
    gl.uniform3fv(U("uHour"), H); gl.uniform2fv(U("uStars"), [a.stars, a.river, b.stars, b.river]); gl.uniform3fv(U("uFire"), [...this.fire.edge, ...this.fire.core, ...this.fire.air]); gl.uniform1f(U("uTick"), live ? t : 40); gl.uniform4fv(U("uQuiet"), this.hushes); gl.uniform1fv(U("uHush"), this.hushed); gl.uniform1fv(U("uCalm"), this.calm);
    const swell = live ? .5 + .5 * Math.sin(t * .42) : 1, tint = (c: number): RGB => [mix(HAND[0], ICE[0], c), mix(HAND[1], ICE[1], c), mix(HAND[2], ICE[2], c)], cold = tint(m.cold), left = m.left * mix(1, .28 + 1.15 * swell, m.pulse), right = m.right, lantern_ = this.spot(L.x + Q.x + L.swing, L.y + Q.y, L.D), flick = (i: number) => (live ? 1 + .05 * Math.sin(t * 1.3 + i * 2.1) : 1);
    const lights = [...lantern_, .66 * fl, ...[left, right].flatMap((v, i) => [INFO.lamps[i][0], INFO.lamps[i][1] - .5, INFO.lamps[i][2] + .1, v * 1.05 * flick(i)])], shade = [0, 0, 0, 1.4, ...cold, 1.08, ...cold, 1.08]; gl.uniform4fv(U("uLight"), lights.slice(0, LIGHTS * 4)); gl.uniform4fv(U("uLightC"), shade.slice(0, LIGHTS * 4));
    /* the call: a spark from his lantern to the stone, and through */
    const s = this.spark(m), warm: RGB = [1, .62, .26]; gl.uniform4f(U("uSpark"), s[0], s[1], s[2], m.light * (1 + (m.wait > .5 ? .35 * (swell - .5) : 0))); gl.uniform3fv(U("uSparkC"), warm);
    gl.uniform4f(U("uBeam"), LAST.x, LAST.y, LAST.z, open ? 1.05 * smooth(0, .06, m.roll) * (1 - smooth(.42, .92, m.walk - 1)) : 0); gl.uniform3fv(U("uBeamC"), WARM.map((v, i) => mix(v, MOON[i], m.pale))); gl.uniformMatrix4fv(U("uBeamM"), false, this.beamM); gl.uniformMatrix4fv(U("uMoonM"), false, this.moonM); if (p !== "light") return;
    gl.uniform4fv(U("uGem"), INFO.gems.flatMap(([x, y, z, h, v]) => [x, y, z, (.45 + .55 * h) * (v ? 1 : -1)])); const seen = m.hole ? 0 : this.sees(), on = [1, 1, 2].map((_, i) => (i === 0 ? 1 : smooth(-1.5, 1.5, this.him.y - CAIRN[i][1]) * smooth(2.6, 6, CAIRN[i][1] - this.cam.y) /* it stays behind him, and so does its light */)); gl.uniform4fv(U("uStone"), CAIRN.flatMap((c, i) => [c[0], c[1] - .45, c[2] + .2, on[i] * (1 + .03 * Math.sin(t * .5 + i * 2))]));
    const halo: number[] = [], tone: number[] = [], glow = (x: number, y: number, z: number, size: number, power: number, c: readonly number[]) => { const D = y - this.cam.y; halo.push(this.eye.x + ((x - this.cam.x) / D) * F, this.eye.row - ((z - this.cam.z) / D) * F, Math.max(1.5, (size / D) * F), D > 1.2 ? power : 0); tone.push(...c, 1); };
    glow(CAIRN[0][0], CAIRN[0][1], CAIRN[0][2], .42, seen * 1.3, [1, .62, .30]); INFO.lamps.forEach((l, i) => glow(l[0], l[1], l[2], .40, (i ? right : left) * .85 * this.free(i), cold)); glow(s[0], s[1], s[2], .20, m.light * (s[1] > GATE ? seen : 1) * 1.5, [1, .66, .30]); for (const i of [1, 2]) glow(CAIRN[i][0], CAIRN[i][1], CAIRN[i][2], .24, on[i] * .9, [1, .60, .28]); glow(m.roll * ROLL, GATE - .8, HUB, 2.1, m.mark * .22, cold); while (halo.length < HALOS * 4) { halo.push(0, 0, 1, 0); tone.push(0, 0, 0, 1); }
    gl.uniform4fv(U("uHalo"), halo.slice(0, HALOS * 4)); gl.uniform4fv(U("uHaloC"), tone.slice(0, HALOS * 4)); gl.uniform4f(U("uMark"), m.mark * (m.pulse > 0 ? mix(1, .45 + .65 * swell, m.pulse) : 1), m.count, m.cold, 0); gl.uniform3fv(U("uMarkC"), [mix(1, .22, m.cold), mix(.56, .52, m.cold), mix(.19, 1.05, m.cold)]);
    gl.uniform1f(U("uCome"), m.come); gl.uniform1f(U("uHole"), m.hole); gl.uniform2f(U("uBeyond"), mix(1, -3, clamp(m.walk - 1, 0, 1)), mix(7, -1.6, clamp(m.walk - 1, 0, 1))); gl.uniform1f(U("uLampOn"), fl); gl.uniform4f(U("uLantern"), Math.round(L.x) + Q.x, Math.round(L.y) + Q.y, 0, 0); gl.uniform1f(U("uDust"), 1.6 * this.dust); gl.uniform1f(U("uHim"), NEARER);
  }
  /** where the call is */
  private spark(m: Moment): RGB {
    const L = this.lamp, Q = this.def.robot.lamp, from = this.spot(L.x + Q.x, L.y + Q.y, L.D), hit: RGB = [mix(0, -1.75, m.wait), mix(GATE - 1.15, GATE - 1.5, m.wait), mix(HUB, INFO.base + 1.9 + .10 * Math.sin(this.tick * .21), m.wait)], u = clamp(m.call, 0, 1), v = clamp(m.call - 1, 0, 1), on = (a: number, b: number, t: number) => a + (b - a) * t; if (v > 0) return [on(hit[0] - 1.2 * Math.sin(v * 3.14), LAST.x, v), on(hit[1], CAIRN[0][1] - .5, v), on(hit[2], CAIRN[0][2] + .2, v) - 1.1 * Math.sin(v * 3.14)];
    return [on(from[0], hit[0], u) + .35 * Math.sin(u * 6.28), on(from[1], hit[1], u), on(from[2], hit[2], u) + .9 * Math.sin(u * 3.14)];
  }
  /** how much of the last cairn's light can be seen from the eye: through the doorway, past the stone */
  private sees() { const [x, y, z] = CAIRN[0], c = this.cam; if (c.y > .5) return 1; let n = 0; for (const [a, b] of [[0, 0], [.25, 0], [-.25, 0], [0, .25], [0, -.25]]) { const t = (GATE - c.y) / (y - c.y), px = mix(c.x, x + a, t) - this.now.roll * ROLL, pz = mix(c.z, z + b, t) - HUB; if (Math.hypot(px, pz) > INFO.rad) n++; } return n / 5; }

  /** the still pictures: 0 far away, 1 open, 2 it asks, 3 shut, 4 through the gate, 5 closed and quiet, then the same six for an upright window. x and y count from the column of the gate and the row of the horizon */
  portrait(n: number, x: number, y: number, w: number, h: number) {
    (this as { still: boolean }).still = true; this.eye = { x: -x, row: -y, stand: w > h ? 22.84 : 31 }; this.loose = { fall: 1, ember: 1 }; const k = n % 6; this.now = k === 0 ? story(0) : k === 4 ? story(1) : k === 5 ? story(STORY.control.at / LONG) : ending((["open", "ask", "shut"] as const)[k - 1]); this.dust = 0; this.speed = 0; this.thud = 9; this.settle(); Object.assign(this.lamp, this.rest(), { power: 1, swing: 0, D: this.reach() }); this.beamKey = ""; return { x, y, w, h, src: this.photograph(0, 0, w, h) };
  }
  photograph(_x: number, _y: number, w: number, h: number) { this.scale = 1; this.grid = { w, h }; this.words = []; this.canvas.width = w; this.canvas.height = h; this.beamKey = ""; this.draw(); return this.canvas.toDataURL("image/png"); }
  /** which still picture fits the moment */
  get picture() { const m = this.now; if (m.walk < .55) return 0; if (m.walk > 1.5) return 4; return m.turn > .5 || (m.wait > .5 && m.roll > .2) ? 2 : m.roll > .5 ? 1 : m.cold > .5 ? 3 : 5; }
}
