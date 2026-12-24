import { useEffect, useRef } from "react";
import { Living } from "../../world/Living";
import type { ValleyProps } from "../types";
import still0 from "./still-0.webp"; import still1 from "./still-1.webp"; import stills from "./stills.json";
import { ValleyWorld, WAY } from "./world";
export { parts } from "./paint";

/** The mountain from high above. `scroll` leads the camera out of the light and up, and lights the five ways one after the other (see timeline.ts for the moments).
    A new `way` plays that way once more on top of it, until the page scrolls on. onWay is called when the visitor touches a way in the picture. The hand carries a light over the land. */
export default function Valley({ way, onWay, still, scroll }: ValleyProps) {
  const world = useRef<ValleyWorld | null>(null), now = useRef({ way, onWay, scroll }), first = useRef(true); now.current = { way, onWay, scroll };
  useEffect(() => { if (first.current) { first.current = false; return; } world.current?.pick(WAY.indexOf(way)); }, [way]);
  useEffect(() => scroll.on((p) => world.current?.go(p)), [scroll]);
  return <Living<ValleyWorld> hand make={(c) => new ValleyWorld(c, still, now.current.scroll.get())} onWorld={(w) => { world.current = w; w?.go(now.current.scroll.get()); }}
    still={(w) => { const n = w.grid.w < 380 ? 1 : 0; return { src: n ? still1 : still0, ...w.stillAt(stills[n].w, stills[n].h, !!n) }; }}
    touch={(section, get) => { const ours = (e: Event) => !(e.target as Element).closest?.("[data-keep], a, button, input"), at = (e: PointerEvent | MouseEvent) => { const b = section.getBoundingClientRect(); return get()?.nearest(e.clientX - b.left, e.clientY - b.top) ?? null; };
      const click = (e: MouseEvent) => { const w = ours(e) ? at(e) : null; if (!w) return; if (w === now.current.way) get()?.pick(WAY.indexOf(w)); now.current.onWay(w); }, move = (e: PointerEvent) => { if (e.pointerType === "mouse") section.style.cursor = ours(e) && at(e) ? "pointer" : ""; };
      section.addEventListener("click", click); section.addEventListener("pointermove", move); return () => { section.removeEventListener("click", click); section.removeEventListener("pointermove", move); section.style.cursor = ""; }; }} />;
}
