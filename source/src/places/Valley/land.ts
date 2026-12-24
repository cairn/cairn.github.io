import url from "./land.bin?url";
import info from "./land.json";
/* The land arrives as plain numbers and becomes triangles here: every corner knows its place, where its facet looks, its stone, and how much sky it sees. */
export type V3 = [number, number, number];
export const LAND = info as unknown as { head: number[]; lake: { x: number; y: number; rx: number; ry: number; z: number }; ways: Record<string, V3[]>; rock: V3; top: number };
export const MAT = { rock: 0, snow: 1, path: 2, violet: 3, blue: 4, water: 5, earth: 6, fir: 7 };
const hex = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as V3;
const STONE = ["#8b86a0", "#79778f", "#6a6b86"].map(hex), EARTH = hex("#66667f"), SNOW = hex("#c9d6ee"), GRASS = hex("#5b6f7c"), WAY = hex("#c9b8a2"), STEP = hex("#a99a92"), PILE = ["#85757f", "#a8979a"].map(hex), FIR = ["#33485e", "#3b5466", "#2c4056"].map(hex), VIO = hex("#9a6ce8"), BLU = hex("#6fb8f8"), CAIRN = ["#a3604c", "#c97a5c"].map(hex);
export type Mesh = { pos: Float32Array; nrm: Int8Array; col: Uint8Array; count: number; /** from this corner on it is the one who sits beside the light: he can get up and go */ him: number };

type Tri = [V3, V3, V3];
const UP: V3 = [0, 0, 1], RAD = Math.PI / 180, mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], part = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/* THE LONE ROCK is a few large faces in the file. The flight passes close by, so here they are cut into small ones and hewn: ribs from top to bottom, cracks between them, ledges across. Every corner moves
   by its place alone, so two faces that touch still do, and towards the foot and the brim nothing moves */
const REACH = 12, away = (p: V3) => Math.hypot(p[0] - LAND.rock[0], p[1] - LAND.rock[1]) || .001;
const dice = (x: number, y: number, z: number) => { const h = Math.imul(x * 374761 + y * 668265 + z * 224682 + 1376, 1274126177); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const noise = (x: number, y: number, z: number) => { const [i, j, k] = [x, y, z].map(Math.floor), [a, b, c] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t)), m = (p: number, q: number, t: number) => p + (q - p) * t, e = (y_: number, z_: number) => m(dice(i, j + y_, k + z_), dice(i + 1, j + y_, k + z_), a); return m(m(e(0, 0), e(1, 0), b), m(e(0, 1), e(1, 1), b), c); };
/** how deep in a crack, 0 to 1 */
const crack = (p: V3) => { const r = away(p), x = (p[0] - LAND.rock[0]) / r, y = (p[1] - LAND.rock[1]) / r; return part(.16, .02, Math.abs(noise(x * 3.1 + 20, y * 3.1 + 20, p[2] * .10) - .5)) * part(LAND.rock[2] - .1, LAND.rock[2] - 1.6, p[2]); };
const hollow = (p: V3) => 1 - .62 * crack(p);
/** where a corner of the rock goes */
const lift = (p: V3): V3 => {
  const r = away(p), x = (p[0] - LAND.rock[0]) / r, y = (p[1] - LAND.rock[1]) / r, z = p[2], top = LAND.rock[2], much = part(4, 9, z) * part(REACH, REACH - 3, r) * part(1.6, 2.6, r); if (!much) return p;
  const rib = (noise(x * 5.5 + 9, y * 5.5 + 9, z * .09) - .5) * 2.1, shelf = z / 2.7 + noise(x * 1.7 + 5, y * 1.7 + 5, 0) * 2.4, d = (rib + ((shelf - Math.floor(shelf)) - .5) * .55 - crack(p) * .85) * part(top + .3, top - 1.8, z) + (noise(x * 4 + 3, y * 4 + 3, 7) - .62) * .55 * part(top - 2.5, top, z) + (noise(p[0] * 1.9, p[1] * 1.9, z * 1.9) - .5) * .28, k = 1 + (d * much) / r;
  return [LAND.rock[0] + (p[0] - LAND.rock[0]) * k, LAND.rock[1] + (p[1] - LAND.rock[1]) * k, z + (noise(p[0] * 1.3 + 50, p[1] * 1.3, z * 1.3) - .5) * .5 * much * part(top, top - 1, z)];
};
/** cuts a face until no side is too long. An edge is cut because of its own length, so its other side is cut in the same place */
const split = (t: Tri, ao: V3, out: (t: Tri, ao: V3) => void) => {
  let n = -1, most = 1; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], m = mid(a, b), l = Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] - b[2]) * .42) / (.58 + 1.1 * part(16, 7, m[2])); if (l > most && away(m) < REACH + 1) { most = l; n = i; } } if (n < 0) return out(t, ao);
  const [i, j, k] = [n, (n + 1) % 3, (n + 2) % 3], m = mid(t[i], t[j]), o = (ao[i] + ao[j]) / 2; split([t[i], m, t[k]], [ao[i], o, ao[k]], out); split([m, t[j], t[k]], [o, ao[j], ao[k]], out);
};
/** crystals in its cracks: where round the rock, how high, how long, 1 violet */
const GEMS = [[-128, 22.3, 1.0, 1], [-104, 18.6, 1.5, 0], [-146, 17.4, 1.7, 1], [-82, 21.4, 1.1, 1], [-160, 21.2, 1.0, 0], [-120, 14.2, 1.8, 0]];
const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export async function land(cairns: V3[]): Promise<Mesh> {
  const raw = await (await fetch(url)).arrayBuffer(), [nv, nf, nrv, nrf, nt] = LAND.head; let o = 0; const i16 = (n: number) => { const a = new Int16Array(raw.slice(o, o + n * 2)); o += n * 2; return Float32Array.from(a, (v) => v / 150); }, u16 = (n: number) => { const a = new Uint16Array(raw.slice(o, o + n * 2)); o += n * 2; return a; }, u8 = (n: number) => { const a = new Uint8Array(raw.slice(o, o + n)); o += n; return a; };
  const V = i16(nv * 3), RV = i16(nrv * 3), F = u16(nf * 3), RF = u16(nrf * 3), T = i16(nt * 4), AO = u8(nv), M = u8(nf), K = u8(nt * 2), P: number[] = [], N: number[] = [], Q: number[] = [], hewn: Tri[] = [];
  /** how far the hewn rock reaches in this direction at this height */
  const skin = (a: number, z: number) => { const c = Math.cos(a), s = Math.sin(a); let best = 0; for (const t of hewn) { if ((t[0][2] < z && t[1][2] < z && t[2][2] < z) || (t[0][2] > z && t[1][2] > z && t[2][2] > z)) continue; const [p, q, e] = t.map((v) => [(v[0] - LAND.rock[0]) * c + (v[1] - LAND.rock[1]) * s, (v[1] - LAND.rock[1]) * c - (v[0] - LAND.rock[0]) * s, v[2] - z]), D = (q[1] - p[1]) * (e[2] - p[2]) - (e[1] - p[1]) * (q[2] - p[2]); if (!D) continue; const u = (-p[1] * (e[2] - p[2]) + (e[1] - p[1]) * p[2]) / D, v = (-(q[1] - p[1]) * p[2] + p[1] * (q[2] - p[2])) / D; if (u >= 0 && v >= 0 && u + v <= 1) best = Math.max(best, p[0] + (q[0] - p[0]) * u + (e[0] - p[0]) * v); } return best; };
  let seed = 9; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const tri = (a: V3, b: V3, c: V3, col: V3, m: number, ao: [number, number, number], side?: V3) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1, s = (side && n[0] * side[0] + n[1] * side[1] + n[2] * side[2] < 0 ? -127 : 127) / l; n = n.map((q) => Math.round(q * s));
    [a, b, c].forEach((q, i) => { P.push(q[0], q[1], q[2]); N.push(n[0], n[1], n[2], Math.round(ao[i] * 127)); Q.push(col[0], col[1], col[2], m); });
  };
  const at = (A: Float32Array, i: number): V3 => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], dim = (c: V3, k: number) => c.map((v) => Math.min(255, v * k)) as V3;
  for (let i = 0; i < nf; i++) { const k = M[i] >> 4, j = .88 + (M[i] & 15) / 15 * .22, f = [F[i * 3], F[i * 3 + 1], F[i * 3 + 2]], q = f.map((v) => at(V, v)) as Tri, ao = f.map((v) => AO[v] / 255) as V3, col = dim(k < 3 ? STONE[k] : k === 3 ? EARTH : k === 4 ? SNOW : GRASS, k === 4 ? .94 + (M[i] & 15) / 200 : j), m = k < 3 ? MAT.rock : k === 4 ? MAT.snow : MAT.earth;
    if (k !== 4 && q.some((v) => away(v) < REACH)) split(q, ao, (t, o) => { const c = lift(mid(mid(t[0], t[1]), t[2])), p = t.map(lift) as Tri; hewn.push(p); tri(p[0], p[1], p[2], dim(col, .90 + dice(...(c.map((v) => Math.round(v * 40)) as V3)) * .2), m, o.map((v, n) => v * hollow(t[n])) as V3, [(c[0] - LAND.rock[0]) / away(c), (c[1] - LAND.rock[1]) / away(c), .6]); }); else tri(q[0], q[1], q[2], col, m, ao, UP); }
  for (let i = 0; i < nrf; i++) { const j = dim(WAY, .84 + rnd() * .26); tri(at(RV, RF[i * 3]), at(RV, RF[i * 3 + 1]), at(RV, RF[i * 3 + 2]), j, MAT.path, [.9, .9, .9], UP); }
  /* a stone: a ball of eight faces, pushed about */
  const stone = (x: number, y: number, z: number, s: number, flat: number, col: V3, m: number) => { const R = [[1, 0, 0], [.2, 1, 0], [-1, .1, 0], [0, -1, 0], [.1, 0, 1], [0, 0, -1]].map((q) => q.map((v) => v + (rnd() - .5) * .5)), t = rnd() * 6.3, c = Math.cos(t), d = Math.sin(t), p = R.map(([a, b, e]): V3 => [x + (a * c - b * d) * s, y + (a * d + b * c) * s, z + e * s * flat]); for (const [a, b, e] of [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]]) tri(p[a], p[b], p[e], dim(col, .86 + rnd() * .26), m, e === 4 ? [.8, .8, 1] : [.6, .6, .4]); };
  /* a crystal of six sides, leaning towards `t` */
  const gem = (x: number, y: number, z: number, s: number, t: number, lean: number, violet: boolean) => { const r = s * .17, lx = Math.cos(t) * lean * s, ly = Math.sin(t) * lean * s, col = violet ? VIO : BLU, m = violet ? MAT.violet : MAT.blue; for (let q = 0; q < 6; q++) { const g = (q / 6) * 6.2832 + t, h = ((q + 1) / 6) * 6.2832 + t, p = (f: number, a: number, e: number): V3 => [x + Math.cos(f) * r * e + lx * a, y + Math.sin(f) * r * e + ly * a, z + s * a], c = dim(col, q % 2 ? 1.12 : .8); tri(p(g, 0, .8), p(h, 0, .8), p(h, .66, 1), c, m, [.6, .6, 1]); tri(p(g, 0, .8), p(h, .66, 1), p(g, .66, 1), c, m, [.6, 1, 1]); tri(p(g, .66, 1), p(h, .66, 1), [x + lx, y + ly, z + s], dim(col, q % 2 ? 1.1 : 1.35), m, [1, 1, 1]); } };
  /* the way up the lone rock: slabs set into its side, all the way round to where the path of the fire begins. Small cairns beside it, crystals in the cracks */
  const climb = () => {
    const [X, Y] = LAND.rock, N = 54, slab = (a: number, r: number, z: number) => { const c = Math.cos(a), d = Math.sin(a), w = .24 + rnd() * .08, e = .42, h = .16, q = (i: number): V3 => { const u = (i & 1 ? 1 : -1) * w, v = i & 2 ? e : -e; return [X + c * (r + v) - d * u, Y + d * (r + v) + c * u, z - (i & 4 ? 0 : h)]; }, col = dim(STEP, .82 + rnd() * .34); for (const [i, j, k, l, s] of [[4, 5, 7, 6, [0, 0, 1]], [2, 3, 7, 6, [c, d, 0]], [0, 2, 6, 4, [d, -c, 0]], [1, 3, 7, 5, [-d, c, 0]], [0, 1, 3, 2, [0, 0, -1]]] as [number, number, number, number, V3][]) { tri(q(i), q(j), q(k), col, MAT.path, [.95, .95, .95], s); tri(q(i), q(k), q(l), col, MAT.path, [.95, .95, .95], s); } };
    const at = (i: number) => { const t = i / N; return [(-12 - 158 * t) * RAD, 12.4 + 13.5 * t]; }, reach = Array.from({ length: N + 1 }, (_, i) => { const [a, z] = at(i); return skin(a, Math.min(z + .1, LAND.rock[2] - .25)); });
    for (let i = 0; i <= N; i++) { const [a, z] = at(i); let r = 0, n = 0; for (let k = Math.max(0, i - 3); k <= Math.min(N, i + 3); k++) { r += reach[k]; n++; } r = Math.max(reach[i] - .1, r / n) + .08; slab(a, r, z); if (i % 9 === 4) { const x = X + Math.cos(a) * (r + .32), y = Y + Math.sin(a) * (r + .32); stone(x, y, z + .08, .19, .6, PILE[0], MAT.rock); stone(x, y, z + .25, .13, .7, PILE[1], MAT.rock); } }
    /* on the brim, outside the ground of the fire: rubble, and two cairns where the steps arrive */
    for (let i = 0; i < 26; i++) { const a = (-70 - i * 5.1 - rnd() * 4) * RAD, q = skin(a, LAND.rock[2] - .2) - .12 - rnd() * .45, s = .05 + rnd() ** 3 * .16; stone(X + Math.cos(a) * q, Y + Math.sin(a) * q, LAND.rock[2] + s * .3, s, .7, STONE[i % 3], MAT.rock); }
    for (const [d, k] of [[-157, 1], [-108, .8]]) { const a = d * RAD, q = skin(a, LAND.rock[2] - .2) - .32; let z = LAND.rock[2]; for (const [s, c] of [[.20, 0], [.155, 1], [.12, 0], [.08, 1]]) { stone(X + Math.cos(a) * q, Y + Math.sin(a) * q, z + s * k * .5, s * k, .62, PILE[c], MAT.rock); z += s * k * 1.02; } }
    for (const [a, z, s, v] of GEMS) { const r = skin(a * RAD, z); if (r) for (const [q, h, k, e] of [[0, 0, 1, .30], [5, .05, .70, .55], [-6, -.1, .55, .5], [2, -.25, .42, 1.1]]) { const b = (a + q) * RAD; gem(X + Math.cos(b) * (r - .10), Y + Math.sin(b) * (r - .10), z + h, s * k * 1.25, b, e, q > 0 ? !v : !!v); } }
  };
  for (let i = 0; i < nt; i++) {
    const [x, y, z, s] = [T[i * 4], T[i * 4 + 1], T[i * 4 + 2], T[i * 4 + 3]], k = K[i * 2], t = (K[i * 2 + 1] / 255) * 6.3;
    if (k === 0) stone(x, y, z + s * .3, s, .75, STONE[i % 3], MAT.rock);
    else if (k === 1) { const col = FIR[i % 3]; for (const [r, a, b] of [[.40, .06, .66], [.27, .42, 1]]) for (let q = 0; q < 5; q++) { const g = (q / 5) * 6.2832 + t, h = ((q + 1) / 5) * 6.2832 + t; tri([x + Math.cos(g) * r * s, y + Math.sin(g) * r * s, z + a * s], [x + Math.cos(h) * r * s, y + Math.sin(h) * r * s, z + a * s], [x, y, z + b * s], col, MAT.fir, [.45, .45, 1]); } }
    else gem(x, y, z, s, t, .15, k === 2);
  }
  for (const [x, y, z] of cairns) { stone(x, y, z + .10, .52, .55, CAIRN[0], MAT.rock); stone(x, y, z + .55, .38, .6, CAIRN[1], MAT.rock); }
  { const l = LAND.lake, n = 40; for (let q = 0; q < n; q++) { const p = (i: number): V3 => [l.x + Math.cos((i / n) * 6.2832) * l.rx * 1.22, l.y + Math.sin((i / n) * 6.2832) * l.ry * 1.22, l.z]; tri(p(q), p(q + 1), [l.x, l.y, l.z], BLU, MAT.water, [1, 1, 1], UP); } }
  climb();
  const him = P.length / 3;
  { /* somebody sits up there beside the light that waits: five pixels tall, crystal hair and all */
    const [X, Y, Z] = LAND.rock, box = (x: number, y: number, z: number, w: number, d: number, h: number, c: V3, m: number) => { const q = (i: number): V3 => [x + (i & 1 ? w : -w), y + (i & 2 ? d : -d), z + (i & 4 ? h : 0)]; for (const [a, b, e, f] of [[0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5], [4, 5, 7, 6]]) { const s = c; for (const t of [[a, b, e], [a, e, f]]) { const [i, j, k] = t.map(q); const mid = [(q(a)[0] + q(e)[0]) / 2 - x, (q(a)[1] + q(e)[1]) / 2 - y, (q(a)[2] + q(e)[2]) / 2 - z - h / 2], u = sub3(j, i), v = sub3(k, i), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) tri(i, k, j, s, m, [1, 1, 1]); else tri(i, j, k, s, m, [1, 1, 1]); } } };
    const x = X - 1.5, y = Y - 1.2; box(x, y, Z, .62, .7, .8, hex("#b9a184"), MAT.fir); box(x - .75, y + .1, Z + .5, .3, .4, .8, hex("#7a4a2c"), MAT.fir); box(x, y, Z + .8, .5, .4, .7, hex("#cbb697"), MAT.fir); box(x, y, Z + 1.5, .8, .5, 1.05, hex("#e0cfae"), MAT.fir); for (const [a, h, c] of [[-.6, .9, VIO], [0, 1.25, BLU], [.6, .9, VIO]] as [number, number, V3][]) box(x + a, y, Z + 2.5, .28, .3, h, c, c === VIO ? MAT.violet : MAT.blue); }
  return { pos: new Float32Array(P), nrm: new Int8Array(N), col: new Uint8Array(Q), count: P.length / 3, him };
}
