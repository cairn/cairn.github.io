import url from "./land.bin?url";
import info from "./land.json";
/* The land arrives as plain numbers and becomes triangles here: every corner knows its place, where its facet looks, its stone, and how much sky it sees. */
export type V3 = [number, number, number];
export const LAND = info as unknown as { head: number[]; lake: { x: number; y: number; rx: number; ry: number; z: number }; ways: Record<string, V3[]>; rock: V3; top: number };
export const MAT = { rock: 0, snow: 1, path: 2, violet: 3, blue: 4, water: 5, earth: 6, fir: 7 };
const hex = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as V3;
const STONE = ["#8b86a0", "#79778f", "#6a6b86"].map(hex), EARTH = hex("#66667f"), SNOW = hex("#c9d6ee"), GRASS = hex("#5b6f7c"), WAY = hex("#c9b8a2"), FIR = ["#33485e", "#3b5466", "#2c4056"].map(hex), VIO = hex("#9a6ce8"), BLU = hex("#6fb8f8"), CAIRN = ["#a3604c", "#c97a5c"].map(hex);
export type Mesh = { pos: Float32Array; nrm: Int8Array; col: Uint8Array; count: number; /** from this corner on it is the one who sits beside the light: he can get up and go */ him: number };

const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export async function land(cairns: V3[]): Promise<Mesh> {
  const raw = await (await fetch(url)).arrayBuffer(), [nv, nf, nrv, nrf, nt] = LAND.head; let o = 0; const i16 = (n: number) => { const a = new Int16Array(raw.slice(o, o + n * 2)); o += n * 2; return Float32Array.from(a, (v) => v / 150); }, u16 = (n: number) => { const a = new Uint16Array(raw.slice(o, o + n * 2)); o += n * 2; return a; }, u8 = (n: number) => { const a = new Uint8Array(raw.slice(o, o + n)); o += n; return a; };
  const V = i16(nv * 3), RV = i16(nrv * 3), F = u16(nf * 3), RF = u16(nrf * 3), T = i16(nt * 4), AO = u8(nv), M = u8(nf), K = u8(nt * 2), P: number[] = [], N: number[] = [], Q: number[] = [];
  let seed = 9; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const tri = (a: V3, b: V3, c: V3, col: V3, m: number, ao: [number, number, number], up = false) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1, s = (up && n[2] < 0 ? -127 : 127) / l; n = n.map((q) => Math.round(q * s));
    [a, b, c].forEach((q, i) => { P.push(q[0], q[1], q[2]); N.push(n[0], n[1], n[2], Math.round(ao[i] * 127)); Q.push(col[0], col[1], col[2], m); });
  };
  const at = (A: Float32Array, i: number): V3 => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], dim = (c: V3, k: number) => c.map((v) => Math.min(255, v * k)) as V3;
  for (let i = 0; i < nf; i++) { const k = M[i] >> 4, j = .88 + (M[i] & 15) / 15 * .22, [a, b, c] = [F[i * 3], F[i * 3 + 1], F[i * 3 + 2]]; tri(at(V, a), at(V, b), at(V, c), dim(k < 3 ? STONE[k] : k === 3 ? EARTH : k === 4 ? SNOW : GRASS, k === 4 ? .94 + (M[i] & 15) / 200 : j), k < 3 ? MAT.rock : k === 4 ? MAT.snow : MAT.earth, [AO[a] / 255, AO[b] / 255, AO[c] / 255], true); }
  for (let i = 0; i < nrf; i++) { const j = dim(WAY, .84 + rnd() * .26); tri(at(RV, RF[i * 3]), at(RV, RF[i * 3 + 1]), at(RV, RF[i * 3 + 2]), j, MAT.path, [.9, .9, .9], true); }
  /* a stone: a ball of eight faces, pushed about */
  const stone = (x: number, y: number, z: number, s: number, flat: number, col: V3, m: number) => { const R = [[1, 0, 0], [.2, 1, 0], [-1, .1, 0], [0, -1, 0], [.1, 0, 1], [0, 0, -1]].map((q) => q.map((v) => v + (rnd() - .5) * .5)), t = rnd() * 6.3, c = Math.cos(t), d = Math.sin(t), p = R.map(([a, b, e]): V3 => [x + (a * c - b * d) * s, y + (a * d + b * c) * s, z + e * s * flat]); for (const [a, b, e] of [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]]) tri(p[a], p[b], p[e], dim(col, .86 + rnd() * .26), m, e === 4 ? [.8, .8, 1] : [.6, .6, .4]); };
  for (let i = 0; i < nt; i++) {
    const [x, y, z, s] = [T[i * 4], T[i * 4 + 1], T[i * 4 + 2], T[i * 4 + 3]], k = K[i * 2], t = (K[i * 2 + 1] / 255) * 6.3;
    if (k === 0) stone(x, y, z + s * .3, s, .75, STONE[i % 3], MAT.rock);
    else if (k === 1) { const col = FIR[i % 3]; for (const [r, a, b] of [[.40, .06, .66], [.27, .42, 1]]) for (let q = 0; q < 5; q++) { const g = (q / 5) * 6.2832 + t, h = ((q + 1) / 5) * 6.2832 + t; tri([x + Math.cos(g) * r * s, y + Math.sin(g) * r * s, z + a * s], [x + Math.cos(h) * r * s, y + Math.sin(h) * r * s, z + a * s], [x, y, z + b * s], col, MAT.fir, [.45, .45, 1]); } }
    else { const r = s * .17, lx = Math.cos(t) * .3 * s * .5, ly = Math.sin(t) * .3 * s * .5, col = k === 2 ? VIO : BLU, m = k === 2 ? MAT.violet : MAT.blue; for (let q = 0; q < 6; q++) { const g = (q / 6) * 6.2832 + t, h = ((q + 1) / 6) * 6.2832 + t, p = (f: number, a: number, e: number): V3 => [x + Math.cos(f) * r * e + lx * a, y + Math.sin(f) * r * e + ly * a, z + s * a], c = dim(col, q % 2 ? 1.12 : .8); tri(p(g, 0, .8), p(h, 0, .8), p(h, .66, 1), c, m, [.6, .6, 1]); tri(p(g, 0, .8), p(h, .66, 1), p(g, .66, 1), c, m, [.6, 1, 1]); tri(p(g, .66, 1), p(h, .66, 1), [x + lx, y + ly, z + s], dim(col, q % 2 ? 1.1 : 1.35), m, [1, 1, 1]); } }
  }
  for (const [x, y, z] of cairns) { stone(x, y, z + .10, .52, .55, CAIRN[0], MAT.rock); stone(x, y, z + .55, .38, .6, CAIRN[1], MAT.rock); }
  { const l = LAND.lake, n = 40; for (let q = 0; q < n; q++) { const p = (i: number): V3 => [l.x + Math.cos((i / n) * 6.2832) * l.rx * 1.22, l.y + Math.sin((i / n) * 6.2832) * l.ry * 1.22, l.z]; tri(p(q), p(q + 1), [l.x, l.y, l.z], BLU, MAT.water, [1, 1, 1], true); } }
  const him = P.length / 3;
  { /* somebody sits up there beside the light that waits: five pixels tall, crystal hair and all */
    const [X, Y, Z] = LAND.rock, box = (x: number, y: number, z: number, w: number, d: number, h: number, c: V3, m: number) => { const q = (i: number): V3 => [x + (i & 1 ? w : -w), y + (i & 2 ? d : -d), z + (i & 4 ? h : 0)]; for (const [a, b, e, f] of [[0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5], [4, 5, 7, 6]]) { const s = c; for (const t of [[a, b, e], [a, e, f]]) { const [i, j, k] = t.map(q); const mid = [(q(a)[0] + q(e)[0]) / 2 - x, (q(a)[1] + q(e)[1]) / 2 - y, (q(a)[2] + q(e)[2]) / 2 - z - h / 2], u = sub3(j, i), v = sub3(k, i), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) tri(i, k, j, s, m, [1, 1, 1]); else tri(i, j, k, s, m, [1, 1, 1]); } } };
    const x = X - 1.5, y = Y - 1.2; box(x, y, Z, .62, .7, .8, hex("#b9a184"), MAT.fir); box(x - .75, y + .1, Z + .5, .3, .4, .8, hex("#7a4a2c"), MAT.fir); box(x, y, Z + .8, .5, .4, .7, hex("#cbb697"), MAT.fir); box(x, y, Z + 1.5, .8, .5, 1.05, hex("#e0cfae"), MAT.fir); for (const [a, h, c] of [[-.6, .9, VIO], [0, 1.25, BLU], [.6, .9, VIO]] as [number, number, V3][]) box(x + a, y, Z + 2.5, .28, .3, h, c, c === VIO ? MAT.violet : MAT.blue); }
  return { pos: new Float32Array(P), nrm: new Int8Array(N), col: new Uint8Array(Q), count: P.length / 3, him };
}
