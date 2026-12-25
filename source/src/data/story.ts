/* THE TIMELINE OF THE WHOLE PAGE. Everything that happens because somebody scrolls stands here, and only here.
   Every number is a distance in WINDOWS, counted from the moment the section takes over the window. 1 = one window height of scrolling.
   Phones walk the same story in PHONE times the way. */
import { LEAVES, MOMENT } from "../places/Trail/timeline";

/** how much of the way a phone has to scroll */
export const PHONE = .76;
/** from this width down the picture stands above the words, and `narrow` replaces the cues it names */
export const NARROW = 900;

/** [begins to be lit, is lit]  or  [begins to be lit, is lit, begins to go, is gone] */
export type Cue = readonly [number, number] | readonly [number, number, number, number];
export type Id = "top" | "agent" | "control" | "keep-going" | "fire" | "team" | "install";
type Part = {
  /** windows of scrolling while this place stands in the window */ long: number;
  /** how many of them, at the start, it shares with the place before it. In that time one camera or one light carries the visitor over */ over: number; by?: "climb" | "cleft" | "gate" | "flight" | "dark";
  /** where a link to this section lands */ at: number;
  /** the moment that is shown when nothing scrolls: less motion, a very low window */ rest: number;
  /** words. A list means: one after the other, each is lit within LIGHT windows. Every word of a place is gone before the next place comes */
  cues: Record<string, Cue | readonly number[]>; narrow?: Record<string, Cue | readonly number[]>;
  /** moments at which everything is lit and nothing happens. Space and the page keys go from one to the next: no more than 1.6 windows apart */ stays: readonly number[];
};
/** how long one item of a list takes to be lit */
export const LIGHT = .14;
const part = <T extends Part>(p: T) => p;

/* The second: the walk, its six stops, and when each line of the transcript is written. What he does when inside it: src/places/Trail/timeline.ts, where every beat has its length */
export const WALK: Cue = [.98, 4.53];
const walk = (p: number) => WALK[0] + p * (WALK[1] - WALK[0]);
/** the six stops: here the transcript of each begins. LEAVE: here he goes on to the next one */
export const STOPS = [.78, walk(MOMENT.plan), walk(MOMENT.read), walk(MOMENT.edit), walk(MOMENT.test), walk(MOMENT.done)] as const, LEAVE = LEAVES.map(walk);
/** counted from its stop. In the fifth stop the words wait for the stones: it tips and the test fails, he brings a better one, it holds */
const at = (stop: number, p: number) => walk(p) - STOPS[stop];
export const LINES: readonly (readonly number[])[] = [
  [0],
  [0, .015, .03, .05, .07, .09, .115, .135],
  [0, .04, at(2, MOMENT.lit) - .02, at(2, MOMENT.lit) + .03],
  [0, .03, at(3, MOMENT.landed)],
  [at(4, MOMENT.failed), at(4, MOMENT.failed) + .06, at(4, MOMENT.fix) - .05, at(4, MOMENT.fix), at(4, MOMENT.passed) - .04],
  [0, .05, .15],
], /** and how long it takes at most */ WRITE = .06;

/** three calls come to the gate: when, and which of CALLS. Each answer has its own picture, and both stay together until the next call. Then the stone rolls away, and he walks through into the night behind it */
export const KNOCKS = [{ at: 1.78, call: 1 }, { at: 2.28, call: 2 }, { at: 2.78, call: 6 }] as const, ROLL: Cue = [3.98, 4.32], THROUGH: Cue = [4.22, 4.74];
/** he comes out of the cleft and waits until the headline has been read, then he goes up to the gate */
export const COMES: Cue = [.02, .74], GOES: Cue = [1.4, 1.74];
/** snow at the pass: from here to here it gets thicker */
export const SNOW: Cue = [.3, 1.8];

/** the names of the models are lit one after the other: when each of SHOWN has its turn */
export const NAMES = [1.28, 1.62, 1.96] as const;

export const STORY = {
  /* 1. The light goes up the mountain. The first words are not fixed here: they leave by themselves, with the page. Then, on the empty night, what a cairn says */
  top: part({ long: 2.98, over: 0, at: 0, rest: 0, stays: [0, .99, 1.96],
    cues: { origin: [.8, .96, 2.2, 2.32], vows: [.86, .96, 2.2, 2.32], vow: [1.12, 1.3, 1.48] },
    narrow: { origin: [1.22, 1.36, 2.2, 2.32], vow: [1.4, 1.54, 1.68] } }),
  /* 2. The trail. One whole job, and then all of it once more as it stands in a terminal. */
  agent: part({ long: 6.72, over: .64, by: "climb", at: .76, rest: 4.5, stays: [.78, 1.36, 1.94, 2.46, 3.1, 4.0, 4.56, 5.5],
    cues: { head: [.5, .7, 4.84, 4.94], lead: [.56, .72, 1.46, 1.56], sheet: [.66, .76, 4.84, 4.94], term: [4.9, 5.12, 5.84, 5.96] },
    narrow: { head: [.42, .58, .84, .92], lead: [.48, .62, .84, .92], sheet: [.93, 1.0, 4.84, 4.94] } }),
  /* 3. The gate. Three calls, then who makes the rules, then through. */
  control: part({ long: 4.8, over: .74, by: "cleft", at: 1.0, rest: 1.6, stays: [1.06, 2.1, 2.6, 3.12, 3.7],
    cues: { head: [.62, .86, 1.34, 1.44], lead: [.7, .9, 1.34, 1.44], calls: [1.56, 1.68, 3.26, 3.36], answer: [1.8, 1.86, 3.26, 3.36], terms: [3.36, 3.5, 3.86, 3.96] } }),
  /* 4. The valley. Seen through the gate, then from far above. Five ways are lit one after the other, and stay. */
  "keep-going": part({ long: 3.8, over: .82, by: "gate", at: 1.12, rest: 2.4, stays: [1.16, 2.4],
    cues: { head: [.84, 1.06, 2.66, 2.76], lead: [.92, 1.1, 2.66, 2.76], all: [.9, 1, 2.66, 2.76], ways: [1.24, 1.42, 1.6, 1.78, 1.96] },
    narrow: { head: [.84, 1.02, 1.24, 1.32], lead: [.9, 1.06, 1.24, 1.32], ways: [1.34, 1.5, 1.66, 1.82, 1.98] } }),
  /* 5. The fire. One flight: the eye comes down from the valley to the lantern on the lone rock (src/places/flight.ts). All names stand there, three of them are lit. */
  fire: part({ long: 3.58, over: 1.02, by: "flight", at: 1.22, rest: 1.46, stays: [1.22, 1.5, 1.84, 2.2],
    cues: { head: [.76, 1.0, 2.36, 2.48], lead: [.86, 1.06, 2.36, 2.48], names: [1.04, 1.2, 2.36, 2.48] } }),
  /* 6. The camp. What the stones mean is said in the dark, then five faces. */
  team: part({ long: 3.3, over: 1.1, by: "dark", at: 1.34, rest: 2.3, stays: [.72, 2.2],
    cues: { quote: [.2, .24, .8, .88], promise: [.24, .34, .44, .54], head: [1.0, 1.24, 2.46, 2.56], all: [1.3, 1.32, 2.46, 2.56], people: [1.36, 1.48, 1.6, 1.72, 1.84], join: [1.94, 2.06, 2.46, 2.56] } }),
  /* 7. The summit. The sun comes up behind the words. */
  install: part({ long: 1.66, over: .74, by: "climb", at: 1.4, rest: 1.66, stays: [1.22, 1.6],
    cues: { head: [.56, .8], begin: [.96, 1.2] } }),
} as const satisfies Record<Id, Part>;
export const ORDER = Object.keys(STORY) as Id[];

/** the moment at which the next place begins to come */
export const ends = (id: Id) => { const n: Part | undefined = STORY[ORDER[ORDER.indexOf(id) + 1]]; return STORY[id].long - (n?.over ?? 0); };
/** 0 to 1 while a place comes, and while it goes */
export const comes = (id: Id, w: number) => { const o = STORY[id].over; return o ? clamp(w / o) : 1; }, goes = (id: Id, w: number) => { const e = ends(id), l = STORY[id].long; return e < l ? clamp((w - e) / (l - e)) : 0; };

/* ── what happens in the pictures, in the same windows. The places import these ── */

/** the climb of the first screen: six cairns are stacked and burn, the camera rises, the lights run up to the summit. What happens when inside it: src/places/Lantern/world.ts */
export const CLIMB: Cue = [0, 1.92];

/** the valley: the camera is up, the light runs along one way for so long, all five shine, the last picture */
export const VALLEY = { up: 1.16, run: .18, all: 2.22, end: 2.6 } as const;

/** the lantern comes near */
export const NEAR: Cue = [0, 1.36];

/** the camp: the fire has grown, the first stone and the twelfth lie, a face takes so long to come out, all five are lit, the last picture */
export const CAMP = { fire: 1.12, stone: .9, dozen: 1.3, run: .08, all: 2.0, end: 2.56 } as const;

/** the sun: where it touches the edge, and where it stands */
export const SUN: Cue = [.3, 1.56];

/* ── helpers ── */
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** 0 to 1 between the first two numbers of a cue */
export const between = (w: number, c: readonly number[]) => clamp((w - c[0]) / (c[1] - c[0]));
/** soft start, soft end */
export const ease = (t: number) => t * t * (3 - 2 * t);
/** the last one in a list that has begun, or -1 */
export const reached = (list: readonly number[], w: number) => { let n = -1; while (n + 1 < list.length && w >= list[n + 1]) n++; return n; };
export const cueOf = (id: Id, name: string, narrow: boolean): Cue => {
  const s: Part = STORY[id], [key, n] = name.split("."), c = (narrow ? s.narrow?.[key] : undefined) ?? s.cues[key];
  if (!c) return [0, 0]; if (n === undefined) return c as Cue; const from = c[+n]; return [from, from + LIGHT];
};
