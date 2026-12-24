/* One listener and one animation frame for the whole page. It reads the scroll position once for each picture and tells every section where it is.
   Sizes are read only when something changes its size, never while the page scrolls. */
import type { Scroll } from "../places/types";
import { ORDER, STORY, type Id } from "../data/story";
import { beyond } from "./beyond";
import { Glide } from "./glide";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** a finger already moves the page smoothly by itself */ const mouse = typeof matchMedia === "function" ? matchMedia("(any-hover: hover) and (any-pointer: fine)") : { matches: false };

/** the position inside one section. Exists before the section is on the page, so that a place can take it right away */
export class Track implements Scroll {
  p: number; /** where it begins on the page, and how many pixels long it is */ top = 0; way = 0; private subs = new Set<(p: number) => void>();
  constructor(readonly id: Id) { this.p = STORY[id].rest / STORY[id].long; }
  get = () => this.p;
  on = (fn: (p: number) => void) => { this.subs.add(fn); return () => void this.subs.delete(fn); };
  tell(p: number) { if (p === this.p) return; this.p = p; for (const f of [...this.subs]) f(p); }
}
type Soft = { track: Scroll; now: number; fn: (p: number) => void; ms: number };

class Page {
  /** true while the page tells its story. False: less motion, a very low window, no room */
  story = false; tracks = new Map<Id, Track>(); private runs = new Map<Id, [HTMLElement, HTMLElement]>(); private softs = new Set<Soft>(); private raf = 0; private last = 0; private busy = false; private heard = false; private measured = false;
  private place: { id: Id; p: number } | null = null; /** where the visitor was in the story when the window became too low for it. Forgotten when he moves the page himself, not when a new size moves it */ private kept: { id: Id; p: number; y: number } | null = null; private size = 0; private here_: Id = "top"; private hears = new Set<(id: Id, y: number) => void>(); private modes = new Set<(story: boolean) => void>(); private ro: ResizeObserver | null = null; private glide: Glide | null = null;
  track(id: Id) { let t = this.tracks.get(id); if (!t) this.tracks.set(id, t = new Track(id)); return t; }
  /** `run` is the tall box, `stage` stands still in it */
  add(id: Id, run: HTMLElement, stage: HTMLElement) {
    this.runs.set(id, [run, stage]); this.listen(); this.ro!.observe(run); this.ro!.observe(stage); this.measure();
    return () => { this.runs.delete(id); this.ro?.unobserve(run); this.ro?.unobserve(stage); };
  }
  private listen() {
    if (this.heard) return; this.heard = true; this.glide = new Glide(() => this.story && mouse.matches, this.ask, (y, d) => this.stay(y, d)); this.ro = new ResizeObserver(() => this.measure()); addEventListener("scroll", this.ask, { passive: true }); addEventListener("resize", this.ask); addEventListener("load", () => this.measure());
    new MutationObserver(() => this.measure()).observe(document.documentElement, { attributeFilter: ["data-story"] });
  }
  /** after a change of size the visitor is where he was in the story, not at the same number of pixels */
  private measure() {
    const story = "story" in document.documentElement.dataset, turned = story !== this.story, y = window.scrollY, { up, down } = beyond(); let moved = false; this.story = story;
    for (const [id, [run, stage]] of this.runs) { const t = this.track(id), lead = story ? parseFloat(getComputedStyle(run).getPropertyValue("--lead")) || 0 : 0, top = run.getBoundingClientRect().top + y + lead, way = story ? run.offsetHeight - (stage.offsetHeight - up - down) - lead : 0; if (Math.abs(top - t.top) > 1 || Math.abs(way - t.way) > 1) moved = true; t.top = top; t.way = way; }
    const back = turned && story ? this.kept : null, at = back ?? this.place; if (this.measured && (moved || turned) && at) { const t = this.track(at.id), to = story ? t.top + at.p * t.way : t.top; if (Math.abs(to - y) > 2 && y > 2) scrollTo({ top: to, behavior: "instant" }); if (turned && !story) this.kept = { ...at, y: window.scrollY }; }
    if (this.runs.size === ORDER.length) this.measured = true; if (turned) for (const f of [...this.modes]) f(story); this.ask();
  }
  ask = () => { this.raf ||= requestAnimationFrame(this.frame); };
  /** a long gap between two pictures counts in full while something still follows, so that a busy machine shows fewer steps but is not late */
  private frame = (now: number) => {
    this.raf = 0; const y = this.glide?.step(now) ?? window.scrollY, even = !!this.glide?.on, gap = now - this.last, dt = this.busy || gap < 200 ? Math.min(250, gap) : 16; this.last = now; let here: Id = "top";
    if (this.kept && !this.story) { const size = innerWidth * 1e4 + innerHeight; if (size === this.size && Math.abs(y - this.kept.y) > 4) this.kept = null; else this.kept.y = y; this.size = size; }
    for (const id of ORDER) { const t = this.tracks.get(id); if (!t) continue; const s = STORY[id], p = this.story && t.way > 0 ? clamp((y - t.top) / t.way) : s.rest / s.long; if (y >= t.top - (this.story ? 0 : innerHeight * .4) + (this.story ? t.way * s.over / s.long * .6 : 0)) here = id; t.tell(p); }
    const t = this.track(here); this.place = { id: here, p: t.p }; if (here !== this.here_) this.here_ = here; for (const f of [...this.hears]) f(here, y);
    let busy = false; for (const s of [...this.softs]) { const to = s.track.get(), far = to - s.now; if (!far) continue; s.now = Math.abs(far) < .0006 ? to : s.now + far * (1 - Math.exp(-dt / (even ? Math.min(30, s.ms) : s.ms))); if (s.now !== to) busy = true; s.fn(s.now); }
    this.busy = busy; if (busy || even) this.ask();
  };
  /** follows a position softly. Calls back once at the start, then whenever it moves */
  follow(track: Scroll, fn: (p: number) => void, ms = 85) { const s: Soft = { track, now: track.get(), fn, ms }; this.softs.add(s); fn(s.now); this.ask(); return () => void this.softs.delete(s); }
  /** which section, and how far down the page: at most once for each picture */
  onHere(fn: (id: Id, y: number) => void) { this.hears.add(fn); this.ask(); return () => void this.hears.delete(fn); }
  onMode(fn: (story: boolean) => void) { this.modes.add(fn); return () => void this.modes.delete(fn); }
  /** the next moment, up or down, at which everything is lit: for Space and the page keys. The way over a change of place may be longer than a window: nothing is skipped, because the words stand still and the picture shows the way. Where the story is over the page goes on by itself */
  private stay(y: number, d: number) {
    let best = d > 0 ? Infinity : 0; for (const id of ORDER) { const t = this.track(id), s = STORY[id]; for (const w of s.stays) { const at = Math.round(t.top + (w / s.long) * t.way) - (w ? 0 : t.top); if (d > 0 ? at > y + 12 && at < best : at < y - 12 && at > best) best = at; } }
    const step = innerHeight * .85, far = innerHeight * 1.62, last = this.track("install"); if (d > 0 ? best === Infinity : y > last.top + last.way + 12 + step) return y + d * step; return d > 0 ? Math.min(best, y + far) : Math.max(best, y - far);
  }
  /** go to a moment of a section, in windows of the timeline */
  go(id: Id, w: number, how: ScrollBehavior = "smooth") { const t = this.track(id); scrollTo({ top: Math.round(t.top + (this.story ? (w / STORY[id].long) * t.way : -80)), behavior: how }); }
}
export const page = new Page();
