import { useEffect, useRef } from "react";
import type { World } from "./engine";
import { beyond } from "./beyond";
import { hearts } from "./iris";
import type { Box } from "./types";
import { quiet } from "./work";

/** A still picture of the place: its file, its size in picture pixels, and where its left upper corner lies in the main strip */
export type Still = { src: string; x: number; y: number; w: number; h: number; /** it keeps its scale and its place even where the stage is higher, and goes out softly there: the sky of the section does the rest. In an upright window every still does this, because the words stand below the picture */ soft?: boolean };
type Props<W extends World> = {
  /** makes the world. Called when the section is about one window away, and again after it was far away */
  make: (canvas: HTMLCanvasElement) => W;
  /** the still picture for the moment the world is in now */
  still: (w: W) => Still;
  /** called with the world as soon as it exists, before anything is loaded: tell it here what the page wants */
  onWorld?: (w: W | null) => void;
  /** true: the lantern follows the hand of the visitor */
  hand?: boolean;
  /** true: the slabs of this section take their light from the lantern of the picture (see useLight in light.ts) */
  lamp?: boolean;
  /** the words lie beside the stage, not in it: the element that holds both, and the one the words are measured in */
  room?: string; words?: string;
  /** your own use of mouse and finger. Return a function that takes it all back */
  touch?: (section: HTMLElement, world: () => W | null) => () => void;
};
const LOOK = "position:absolute;left:0;top:0;max-width:none;image-rendering:pixelated;display:block;";

/** Fills the nearest element with data-place and looks after one place: loads it one window ahead, shows the still picture first, draws only in view,
    gives the graphics context back when it is far away, and tries again when a driver takes it. It never touches the page while it scrolls. */
export function Living<W extends World>(p: Props<W>) {
  const host = useRef<HTMLDivElement>(null), props = useRef(p); props.current = p;
  useEffect(() => {
    const el = host.current!, section = (el.closest("[data-place], section") ?? el.parentElement!) as HTMLElement, room = ((p.room && el.closest(p.room)) || section) as HTMLElement, sheet = ((p.words && room.querySelector(p.words)) || section) as HTMLElement;
    let world: W | null = null, canvas: HTMLCanvasElement | null = null, img: HTMLImageElement | null = null, near = false, crossing = false, seen = false, live = false, broken = 0, round = 0, dead = false;
    const box = (n: Element): Box => { const a = n.getBoundingClientRect(), b = sheet.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top + (sheet === section ? 0 : beyond().up), w: a.width, h: a.height }; }, all = (q: string) => [...sheet.querySelectorAll(q)].map(box);
    const picture = () => { if (!world || live) return; const s = props.current.still(world); if (!img) { img = new Image(); img.alt = ""; img.style.cssText = LOOK; el.append(img); } if (img.getAttribute("src") !== s.src) img.src = s.src; const w = section.clientWidth, h = section.clientHeight;
      /* it always fills the stage: larger by whole pixels if it has to, and never with an edge in view */ let k = world.scale; if (s.soft || (w <= 900 && s.w * k >= w)) { const top = (s.y - world.off.y) * k, end = top + s.h * k; Object.assign(img.style, { width: `${s.w * k}px`, height: `${s.h * k}px`, left: `${(s.x - world.off.x) * k}px`, top: `${top}px`, maskImage: `linear-gradient(${top > 0 ? "transparent, #000 90px" : "#000 0"}, ${end < h ? "#000 calc(100% - 90px), transparent" : "#000 100%"})` }); return; } while (s.w * k < w - 2 || s.h * k < h - 2) k += 1 / (window.devicePixelRatio || 1); const at = (v: number, all: number, seen: number) => `${Math.min(0, Math.max(v, seen - all))}px`;
      Object.assign(img.style, { width: `${s.w * k}px`, height: `${s.h * k}px`, left: at((s.x - world.off.x) * k, s.w * k, w), top: at((s.y - world.off.y) * k, s.h * k, h) }); };
    const fit = () => { if (!world || !section.clientWidth) return; const { up, down } = beyond(), w = section.clientWidth, h = section.clientHeight; world.beyond = { up, down }; world.frame(w, h, all("[data-figure]")[0] ?? { x: 0, y: up, w, h: h - up - down }, all("[data-keep]"), all("[data-keep], [data-quiet]")); room.style.setProperty("--px", `${world.scale}px`); picture(); };
    const lost = (e: Event) => { e.preventDefault(); if (!live && !world) return; live = false; broken++; delete section.dataset.live; canvas?.remove(); drop(false); if (near && broken < 3) window.setTimeout(() => !dead && near && load(), 900 * broken); };
    /* the slabs hear of the lantern only when it has gone a little way: they are drawn anew for it */
    let lx = NaN, ly = NaN; const shines = (x: number, y: number) => { if (Math.hypot(x - lx, y - ly) < 9) return; lx = x; ly = y; section.dispatchEvent(new CustomEvent("lamp", { detail: { x, y }, bubbles: true })); };
    /* the first picture of a place stops the page for a moment: it waits until the visitor reads, but not longer than until the place is about to come into view */
    const calm = () => quiet(() => dead || !near || section.getBoundingClientRect().top < innerHeight * .3);
    const load = () => {
      if (world && live) return; const mine = ++round; canvas = document.createElement("canvas"); canvas.style.cssText = LOOK; const w = props.current.make(canvas); world = w; w.lit = true; w.whenCalm = calm; w.onStill = () => { if (!live) fit(); }; if (props.current.lamp) w.onLight = shines; if (import.meta.env.MODE === "look") Object.assign(section, { world: w }); props.current.onWorld?.(w); fit(); if (broken >= 3) return;
      canvas.addEventListener("webglcontextlost", lost); const c = canvas;
      /* the still picture is on the screen before the graphics driver gets its work */
      new Promise((r) => requestAnimationFrame(() => setTimeout(r))).then(() => { if (mine !== round || dead) throw new Error("left"); return calm(); }).then(() => { if (mine !== round || dead) throw new Error("left"); return w.start(); }).then(() => { if (mine !== round || dead) { w.end(); return; } live = true; w.show(true); fit(); /* one picture is drawn before anybody sees the canvas */ requestAnimationFrame(() => requestAnimationFrame(() => { if (mine !== round) return; el.append(c); section.dataset.live = ""; img?.remove(); img = null; w.show(seen && !document.hidden); if (early) move(early); })); })
        .catch((e) => { if (mine !== round || dead) return; console.warn("Still picture:", String(e)); broken = 3; live = false; c.remove(); section.dispatchEvent(new CustomEvent("flat", { bubbles: true })); });
    };
    const drop = (quiet = true) => { round++; live = false; delete section.dataset.live; const w = world, c = canvas; if (c) c.removeEventListener("webglcontextlost", lost); if (quiet) { props.current.onWorld?.(null); img?.remove(); img = null; world = null; } c?.remove(); canvas = null; w?.end(); if (!quiet) picture(); };
    const ahead = new IntersectionObserver(([e]) => { if (e.isIntersecting && !near) { near = true; load(); } }, { rootMargin: "160% 0px" });
    const far = new IntersectionObserver(([e]) => { if (!e.isIntersecting && near) { near = false; drop(); } }, { rootMargin: "250% 0px" });
    /* a stage that waits below the cloud of the one before it stands in the window, but nobody sees it: its first picture is drawn, and then it is quiet */
    const look = () => { seen = crossing && section.dataset.is !== "wait" && section.dataset.gone === undefined; if (live) world?.show(seen && !document.hidden); };
    const here = new IntersectionObserver(([e]) => { crossing = e.isIntersecting; look(); }); for (const o of [ahead, far, here]) o.observe(section); const turn = new MutationObserver(look); turn.observe(section, { attributeFilter: ["data-is", "data-gone"] });
    hearts.set(section, () => world?.heart() ?? null); const ro = new ResizeObserver(fit); ro.observe(section); ro.observe(sheet); sheet.querySelectorAll("[data-figure], [data-keep], [data-quiet]").forEach((n) => ro.observe(n)); document.fonts.ready.then(() => !dead && fit());
    const tab = () => live && world?.show(seen && !document.hidden); document.addEventListener("visibilitychange", tab);
    /* the light follows the hand. A finger may still scroll the page: only sideways movement is ours */
    let back = 0, early: PointerEvent | null = null; /* the hand was there before the picture: it goes there as soon as it can */ const give = (ms: number) => { clearTimeout(back); back = window.setTimeout(() => world?.hold(null), ms); }, outside = (e: PointerEvent) => !(e.target as Element).closest?.("[data-keep], a, button, input");
    const move = (e: PointerEvent) => { early = live ? null : e; if (!world || !live || (e.pointerType !== "mouse" && !(e.type === "pointerdown" || e.buttons))) return; clearTimeout(back); if (!outside(e)) { if (e.pointerType === "mouse") give(120); return; } const b = section.getBoundingClientRect(); world.hold({ x: e.clientX - b.left, y: e.clientY - b.top }); if (e.pointerType !== "mouse") give(5000); };
    const leave = (e: PointerEvent) => { if (e.pointerType === "mouse") give(500); }; const own = props.current.touch?.(section, () => (world ? world : null));
    const before = room.style.touchAction; if (props.current.hand) { room.style.touchAction = "pan-y"; room.addEventListener("pointermove", move); room.addEventListener("pointerdown", move); room.addEventListener("pointerleave", leave); }
    return () => { dead = true; hearts.delete(section); if (props.current.hand) room.style.touchAction = before; clearTimeout(back); own?.(); for (const o of [ahead, far, here, ro, turn]) o.disconnect(); document.removeEventListener("visibilitychange", tab); room.removeEventListener("pointermove", move); room.removeEventListener("pointerdown", move); room.removeEventListener("pointerleave", leave); drop(); };
  }, []);
  return <div ref={host} aria-hidden="true" data-stage style={{ position: "absolute", inset: 0, zIndex: -1, overflow: "hidden" }} />;
}
