/* The world draws in to one light, a spark of it flies through the dark, and where it lands the next place opens. Drawn on the page's pixel grid. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16), DARK = [6, 4, 18], WARM = [255, 150, 54], EDGE = 15, SHUT = .19, OPEN = .80;
const part = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
export type Point = { x: number; y: number };
/** where the light of a place is, in css pixels of its stage. A place puts itself in while it exists */
export const hearts = new Map<Element, () => Point | null>();

export class Iris {
  private c = document.createElement("canvas"); private g = this.c.getContext("2d")!; private image: ImageData | null = null; private key = ""; private top = 0; private high = 0;
  constructor(host: HTMLElement) { this.c.style.cssText = "position:absolute;left:0;top:0;max-width:none;image-rendering:pixelated"; host.append(this.c); }
  remove() { this.c.remove(); }
  /** `up` and `down`: how much of the height lies outside the window */ size(w: number, h: number, px: number, up = 0, down = 0) { this.top = up; this.high = h - up - down; const a = Math.ceil(w / px), b = Math.ceil(h / px); this.key = ""; if (this.c.width === a && this.c.height === b && this.image) return; this.c.width = a; this.c.height = b; this.c.style.width = `${a * px}px`; this.c.style.height = `${b * px}px`; this.image = this.g.createImageData(a, b); }
  /** t 0 to 1: it closes round `from` (until SHUT), one spark flies through the dark, and it opens round `to` (from OPEN). In the dark there is room for words */
  draw(t: number, from: Point, to: Point, px: number) {
    const im = this.image; if (!im) return; const shut = t < .5, at = shut ? from : to, X = Math.round(at.x / px), Y = Math.round(at.y / px), W = im.width, H = im.height, far = Math.hypot(Math.max(X, W - X), Math.max(Y, H - Y)) + EDGE;
    const k = shut ? 1 - part(t, 0, SHUT) : part(t, OPEN, 1), r = Math.round(k ** 1.5 * (far + EDGE)) - EDGE, fly = part(t, SHUT - .04, OPEN + .03), key = `${r},${X},${Y},${fly > 0 && fly < 1 ? Math.round(fly * 400) : 0}`; if (key === this.key) return; this.key = key;
    const d = im.data, warm = Math.min(34, Math.max(0, r + EDGE) * .5);
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
      const e = Math.sqrt((x - X) * (x - X) + (y - Y) * (y - Y)) - r, b = BAYER[(y & 3) * 4 + (x & 3)];
      if (e > EDGE * b) { const glow = warm > 0 && 1 - (e - EDGE * .4) / warm > b * 1.5 ? .22 : 0; d[o] = DARK[0] + (WARM[0] - DARK[0]) * glow; d[o + 1] = DARK[1] + (WARM[1] - DARK[1]) * glow; d[o + 2] = DARK[2] + (WARM[2] - DARK[2]) * glow; d[o + 3] = 255; } else d[o + 3] = 0;
    }
    if (fly > 0 && fly < 1) this.spark(im, fly, from, to, px); this.g.putImageData(im, 0, 0);
  }
  /** the fire is carried from one place to the other: a spark, with what it loses on the way behind it. It keeps low, under the words that stand in the dark, and climbs to its new place when they have gone */
  private spark(im: ImageData, fly: number, from: Point, to: Point, px: number) {
    const d = im.data, W = im.width, H = im.height, soft = (v: number) => { const x = Math.min(1, Math.max(0, v)); return x * x * (3 - 2 * x); }, low = this.top + this.high * .91, way = (v: number) => { const y = from.y + (low - from.y) * soft(v / .46); return [(from.x + (to.x - from.x) * soft(v / .9)) / px, (y + (to.y - y) * soft((v - .82) / .16)) / px]; };
    const dot = (x: number, y: number, size: number, c: readonly number[]) => { for (let j = -size; j <= size; j++) for (let i = -size; i <= size; i++) { if (i * i + j * j > size * size + .6) continue; const a = Math.round(x) + i, b = Math.round(y) + j; if (a < 0 || b < 0 || a >= W || b >= H) continue; const o = (b * W + a) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; } };
    const u = fly, [x, y] = way(u), live = Math.min(1, fly * 6, (1 - fly) * 6), R = Math.round(Math.min(W * .24, 52) * live);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = Math.round(x) + i, b = Math.round(y) + j; if (a < 0 || b < 0 || a >= W || b >= H) continue; const g = Math.max(0, 1 - Math.hypot(i, j) / R), v = Math.floor(g * g * 5 + BAYER[(b & 3) * 4 + (a & 3)]) / 5, o = (b * W + a) * 4; if (!g || v <= 0 || !d[o + 3]) continue; d[o] = Math.max(d[o], DARK[0] + (WARM[0] - DARK[0]) * v * .55); d[o + 1] = Math.max(d[o + 1], DARK[1] + (WARM[1] - DARK[1]) * v * .42); d[o + 2] = Math.max(d[o + 2], DARK[2] + (WARM[2] - DARK[2]) * v * .42); }
    for (let i = 9; i > 0; i--) { const q = u - i * .016; if (q <= 0) continue; const [a, b] = way(q); dot(a + Math.sin(i * 2.4) * i * .5, b + i * i * .28, i < 2 ? 2 : i < 5 ? 1 : 0, i > 6 ? [96, 40, 34] : i > 3 ? [176, 74, 38] : [238, 128, 44]); }
    dot(x, y, 4, [255, 150, 54]); dot(x, y, 3, [255, 208, 104]); dot(x, y, 2, [255, 250, 222]);
  }
}
