/* THE FLIGHT: from the view over the whole valley down to the lantern on the lone rock. The valley and the fire are two pictures, one behind the other, but for this way they have ONE eye.
   The valley paints rock, cloud and sky, the fire paints its lantern and the ground it stands on, on top of that rock and with the same camera, new for every picture. So nothing is faded into something else: the lantern is
   there from the first moment, two pixels high, and it only comes nearer. Where the eye is follows from the scroll and from nothing else, so the way back is the same way. */
import { STORY, clamp, ease, ends } from "../data/story";
type V3 = [number, number, number];

/** An eye, as both places understand it. `e`: where it stands, seen from the flame, in metres of the valley (right, away, up). Where it looks in radians, yaw to the right and pitch downwards.
    Focal length and the point straight ahead in css pixels of the stage */
export type Eye = { e: V3; yaw: number; pitch: number; focal: number; x: number; y: number };

/** the flame in the valley, metres of the valley for one of the fire's, and how far the fire's ground is turned on the rock: at the end no other mountain stands behind the lantern */
export const FLAME: V3 = [95.3, 2.1, 26.7], METRE = .17, TURNED = (80 * Math.PI) / 180;
/** the way in windows of the fire: here the eye has arrived. And the start of the valley on the same line */
export const LANDED = 1.3228, VALLEY0 = -ends("keep-going");

/** here the valley goes; so near to its start the lantern may still be when it goes; how far the picture may be behind the page, as a share of what is left */
const OVER = STORY.fire.over, NEAR = .04, SLACK = 1.7;

const mix = (a: number, b: number, t: number) => a + (b - a) * t, part = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
/** where the flame stands in the window, seen by this eye */
export function flameIn(v: Eye) {
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw), S = Math.sin(v.pitch), C = Math.cos(v.pitch), [x, y, z] = v.e.map((q) => -q), right = x * c - y * s, away = x * s + y * c, D = away * C - z * S;
  return { x: v.x + (right / D) * v.focal, y: v.y - ((away * S + z * C) / D) * v.focal };
}
/** the eye on its way, 0 to 1. It comes down steeply, swings round the rock, and only near the ground it lifts its look to the horizon. The flame goes in a straight line from its place in the first picture to that in the last one */
export function between(a: Eye, b: Eye, t: number): Eye {
  const far = Math.hypot(...a.e), near = Math.hypot(...b.e), round = (v: Eye) => Math.atan2(-v.e[0], -v.e[1]), high = (v: Eye) => Math.asin(v.e[2] / Math.hypot(...v.e));
  const go = 1 - (1 - t ** 1.3) ** 2.2, swing = ease(part(t, .04, 1)), level = ease(part(t, .16, .86)), len = Math.exp(mix(Math.log(far), Math.log(near), go)), A = mix(round(a), round(b), swing), H = mix(high(a), high(b), level);
  const v: Eye = { e: [-Math.sin(A) * Math.cos(H) * len, -Math.cos(A) * Math.cos(H) * len, Math.sin(H) * len], yaw: mix(a.yaw, b.yaw, swing), pitch: mix(a.pitch, b.pitch, level), focal: mix(a.focal, b.focal, ease(t)), x: 0, y: 0 };
  const p = flameIn(a), q = flameIn(b), n = flameIn(v), m = ease(part(t, 0, .8)); v.x = mix(p.x, q.x, m) - n.x; v.y = mix(p.y, q.y, m) - n.y; return v;
}

/** where the page stands and where the picture is on its way there, in windows of the fire. Both places ask, and in one frame both get the same answer: otherwise the lantern would tremble on its rock */
class Flight {
  /** the last view over the valley, and the first one of the lantern. null while that place has no living picture */ from: (() => Eye) | null = null; to: (() => Eye) | null = null;
  /** how far down the window the fire's own sky hides the valley, in css pixels, seen by this eye. 0 as long as nobody sees the fire. The valley need not paint there */ hides: ((v: Eye) => number) | null = null;
  /** 0 to 1: the lantern is shut, and its light stays with it */ shut = 0;
  w = NaN; private aim = NaN; private last = 0;
  go(w: number) { this.aim = w; if (Number.isNaN(this.w)) this.w = w; }
  /** at once, when there is nothing to follow */ stand(w: number) { this.w = this.aim = w; }
  /** `now` is the time of the frame. The picture follows the page softly, but at both ends of the way it has to be there when the page is: from there on the page shows only one of the two pictures (parts/stage.tsx) */
  step(now: number) {
    if (now === this.last) return; const dt = clamp((now - this.last) / 1000, 0, .05), a = this.aim, d = a - this.w; this.last = now; if (!d) return; this.w = Math.abs(d) < .0008 ? a : this.w + d * (1 - Math.exp(-dt / .1));
    if (a < OVER) this.w = Math.min(this.w, NEAR + Math.max(0, a) * SLACK); if (a > 0) this.w = Math.max(this.w, OVER - Math.max(0, OVER - a) * SLACK);
  }
  /** one of the two places is missing: this stands in for it */
  eye(from: Eye | null, to: Eye | null): Eye { const a = from ?? this.from?.() ?? START, b = to ?? this.to?.() ?? { ...END, x: a.x, y: a.y }; return this.w <= 0 ? a : between(a, b, part(this.w, 0, LANDED)); }
}
const START: Eye = { e: [-46, -270, 206], yaw: .14, pitch: .65, focal: 1300, x: 200, y: 200 }, END: Eye = { e: [-1.9, -1.1, .16], yaw: 1.06, pitch: .07, focal: 1344, x: 200, y: 200 };
export const flight = new Flight();
