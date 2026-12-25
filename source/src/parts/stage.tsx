/* A section with a stage that stands still in the window while the visitor scrolls through it.
   This file gives it its height, its position 0 to 1, tells it when it comes and goes, and lights its words. When what happens stands in src/data/story.ts. */
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode, type Ref } from "react";
import { NARROW, STORY, clamp, cueOf, ends, type Cue, type Id } from "../data/story";
import type { Scroll } from "../places/types";
import { beyond } from "../world/beyond";
import { Iris, hearts } from "../world/iris";
import { page } from "../world/scroll";

type Lit = { el: HTMLElement; name: string; cue: Cue; a: number; b: number };
type Range = readonly [number, number];
/** the moment at which an element can be read, or from when to when, for the keyboard, the search of the browser and links. Sections with stacked words give their own */
export type Moment = (el: Element) => number | Range | undefined;
const moments = new Map<Id, Moment>();
const STEPS = 40, narrow = () => innerWidth <= NARROW;

/** lights every [data-cue] of a stage. Writes only what has changed, reads nothing */
function words(stage: HTMLElement, id: Id) {
  const n = narrow(), list: Lit[] = [...stage.querySelectorAll<HTMLElement>("[data-cue]")].map((el) => ({ el, name: el.dataset.cue!, cue: cueOf(id, el.dataset.cue!, n), a: -1, b: -1 }));
  return (w: number) => {
    for (const l of list) {
      const c = l.cue, a = Math.round(clamp((w - c[0]) / Math.max(.001, c[1] - c[0])) * STEPS) / STEPS, b = c.length > 2 ? Math.round(clamp((w - c[2]!) / (c[3]! - c[2]!)) * STEPS) / STEPS : 0;
      if (a !== l.a) { l.a = a; l.el.style.setProperty("--in", String(a)); l.el.toggleAttribute("data-lit", a === 1); l.el.toggleAttribute("data-dark", a === 0); }
      if (b !== l.b) { l.b = b; l.el.style.setProperty("--out", String(b)); l.el.toggleAttribute("data-out", b > .5); }
    }
  };
}

/** one place after the other. The pictures themselves make the way (a camera, a light); here the stages only learn that they come and go, and which of them lies on top.
    `--rise`, 0 to 1, is for a place without a living picture: it then comes as a plain fade. The way through the dark (iris.ts) is drawn here, because it lies over both */
function rising(id: Id, stage: HTMLElement, dark: HTMLElement | null, before: HTMLElement | null) {
  const s = STORY[id] as { over: number; by?: string }, iris = s.by === "dark" && dark ? new Iris(dark) : null, through = s.by === "gate", flown = s.by === "flight"; let state = "", px = 3, high = 0, wide = 0;
  const size = () => { px = Math.max(1, Math.round(parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--px")) || 3)); high = stage.offsetHeight; wide = stage.offsetWidth; const { up, down } = beyond(); iris?.size(wide, high, px, up, down); }; size();
  const set = (w: number, raw: number) => {
    /* a flight needs both pictures, and on a fast way back it is there before the words are */ if (flown) w = Math.min(w, raw * STORY[id].long);
    const t = !s.over ? 1 : raw <= 0 ? 0 : clamp(w / s.over), now = t <= 0 ? "wait" : t >= 1 ? "here" : "rise";
    if (now !== state) { state = now; stage.dataset.is = now; if (before) { before.toggleAttribute("data-gone", now === "here"); before.toggleAttribute("data-goes", now === "rise"); before.closest("section")!.toggleAttribute("data-above", through && now === "rise"); } }
    if (now !== "rise") return; for (const el of [stage, before]) el?.style.setProperty("--rise", t.toFixed(3));
    if (iris) { stage.toggleAttribute("data-open", t >= .5); const heart = (el: Element | null) => (el && hearts.get(el)?.()) || { x: wide / 2, y: high * .6 }; iris.draw(t, heart(before), heart(stage), px); }
  };
  return { set, size, end: () => iris?.remove() };
}

type Props = { id: Id; className?: string; label?: string; section?: Ref<HTMLElement>; picture: (scroll: Scroll) => ReactNode; children: ReactNode; /** normal page before the stage in the reading order, and after it */ first?: ReactNode; after?: ReactNode; /** words that are said in the dark before the place opens */ dark?: ReactNode; /** when something in the stage can be read */ moment?: Moment; style?: CSSProperties };
export function Stage({ id, className = "", label, section, picture, children, first, after, dark, moment, style }: Props) {
  const run = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), night = useRef<HTMLElement>(null), scroll = useMemo(() => page.track(id), [id]), s = STORY[id] as { long: number; over: number; at: number; by?: string };
  if (moment) moments.set(id, moment);
  useEffect(() => {
    const r = run.current!, el = stage.current!, off = page.add(id, r, el), before = (r.closest("section")!.previousElementSibling?.querySelector(".stage") ?? null) as HTMLElement | null; let end = () => {};
    const begin = () => {
      end(); end = () => {}; if (!page.story) { delete el.dataset.is; for (const k of ["data-gone", "data-goes"]) el.removeAttribute(k); r.closest("section")!.removeAttribute("data-above"); return; }
      let light = words(el, id); const rise = rising(id, el, night.current, before); let last = 0;
      const stop = page.follow(scroll, (p) => { last = p; const w = p * s.long; light(w); rise.set(w, scroll.get()); });
      const again = () => { light = words(el, id); rise.size(); light(last * s.long); rise.set(last * s.long, scroll.get()); }; addEventListener("resize", again); end = () => { stop(); rise.end(); removeEventListener("resize", again); };
    };
    begin(); const mode = page.onMode(begin); return () => { end(); mode(); off(); };
  }, [id, scroll, s.long]);
  return (
    <section className={className} id={id} ref={section} aria-labelledby={label} style={{ ...style, "--long": s.long, "--over": s.over, "--at": s.at } as CSSProperties}>
      {first}
      <div className="tall" ref={run}><div className="stage" ref={stage} data-place="" data-by={s.by}>{picture(scroll)}{dark && <div className="dark">{dark}</div>}<div className="set">{children}</div>{s.by === "dark" && <i className="iris" ref={night} aria-hidden="true" />}</div></div>
      {after}
    </section>
  );
}

/** calls back with the softly followed position, in windows. Only while the page tells its story */
export function useStory(id: Id, fn: (w: number) => void) {
  const now = useRef(fn); now.current = fn;
  useEffect(() => { const t = page.track(id); let stop = () => {}; const begin = () => { stop(); stop = page.story ? page.follow(t, (p) => now.current(p * STORY[id].long)) : () => {}; }; begin(); const off = page.onMode(begin); return () => { stop(); off(); }; }, [id]);
}

/* ── words that are not lit yet can still be reached: by the keyboard and by the search of the browser ── */
const idOf = (el: Element) => el.closest("main > section")?.id as Id | undefined;
/** from when to when an element can be read: never while the next place already comes */
function readable(el: Element): Range | undefined {
  const id = idOf(el); if (!id || !(id in STORY) || !el.closest(".stage")) return; const own = moments.get(id)?.(el); let a = STORY[id].over, b = ends(id);
  if (own !== undefined) { [a, b] = typeof own === "number" ? [own, own] : [own[0], Math.min(own[1], b)]; return [a, Math.max(a, b)]; }
  for (let c = el.closest<HTMLElement>("[data-cue]"); c; c = c.parentElement?.closest<HTMLElement>("[data-cue]") ?? null) { const q = cueOf(id, c.dataset.cue!, narrow()); a = Math.max(a, q[1]); b = Math.min(b, q[2] ?? b); } return [a, Math.max(a, b)];
}
export function reveal(el: Element) {
  const id = idOf(el), r = id && readable(el); if (!id || !r || !page.story) return; const now = page.track(id).get() * STORY[id].long, room = Math.min(.04, (r[1] - r[0]) / 2), a = r[0] + room, b = r[1] - room;
  if (now < a || now > b) page.go(id, now < a ? a : b, "instant");
}
/** is it in sight, wholly or in part? Counted through everything it lies in */
function seen(el: Element) {
  const stage = el.closest<HTMLElement>(".stage")!; if (stage.dataset.is === "wait" || "gone" in stage.dataset || stage.getBoundingClientRect().bottom < 1 || stage.getBoundingClientRect().top > innerHeight) return false; let o = 1; for (let e: Element | null = el; e && e !== stage; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o > .02;
}
export function listenForReaders() {
  const root = document.documentElement; document.addEventListener("focusin", (e) => { const el = e.target as Element; if (page.story && el.matches(":focus-visible") && el.closest(".stage")) requestAnimationFrame(() => document.activeElement === el && reveal(el)); });
  /* The search bar takes the focus away from the page. What is not lit then becomes "hidden until found", so the browser tells us which words it has found, and we go to their moment. What can be seen now is never touched */
  if (!("onbeforematch" in root)) return; let hidden: HTMLElement[] = [], again = 0;
  const show = () => { clearTimeout(again); for (const el of hidden) { el.removeAttribute("hidden"); el.style.containIntrinsicSize = ""; } hidden = []; };
  const hide = () => {
    show(); if (!page.story || document.hasFocus()) return; const all = [...document.querySelectorAll<HTMLElement>("main .stage :is([data-cue], [data-find])")].filter((el) => !el.querySelector("[data-cue], [data-find]") && !el.matches(".sweep[data-dark]"));
    const go = all.filter((el) => readable(el) && !seen(el)), sizes = go.map((el) => `${el.offsetWidth}px ${el.offsetHeight}px`);
    go.forEach((el, i) => { el.style.containIntrinsicSize = sizes[i]; el.setAttribute("hidden", "until-found"); }); hidden = go;
  };
  addEventListener("blur", hide); addEventListener("focus", show); addEventListener("beforeprint", show); for (const t of ["wheel", "touchstart", "pointerdown"]) addEventListener(t, show, { passive: true });
  document.addEventListener("beforematch", (e) => { const el = e.target as Element; show(); requestAnimationFrame(() => { reveal(el); again = window.setTimeout(hide, 700); }); });
}
