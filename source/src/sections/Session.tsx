import { useEffect, useRef, useState } from "react";
import { TASKS, VERB, own, type Task } from "../data/session";
import { Braille } from "../parts/Screen";
import { Mark } from "../parts/Mark";
import { Slab } from "../parts/Slab";
import { PLACES, type Lantern } from "../places/Lantern/world";

/** what he does while each of the three rows is written: he reads, digs, and looks on */
const POSE = ["read", "dig", "stand"] as const;
/** the button that interrupts comes under the finger that has just started the job: a second quick press is not meant for it */
const TWICE = 600;
/** place 0 is the cairn that already stands behind him. New ones go up the path, and then it starts again */
const spot = (n: number) => 1 + (n % (PLACES - 1));

/** Give it work, and see how a turn goes: three real tools, one stone for each, and the top stone when it is done. */
export function Session({ world, still, onBuilt, onBegin }: { world: React.RefObject<Lantern | null>; still: boolean; onBuilt: (n: number) => void; onBegin: () => void }) {
  const [task, setTask] = useState<Task | null>(null), [done, setDone] = useState(0), [cairns, setCairns] = useState(0), [text, setText] = useState(""), [used, setUsed] = useState<string[]>([]), [foot, setFoot] = useState("");
  const timers = useRef<number[]>([]), box = useRef<HTMLDivElement>(null), end = task && done === 4, place = useRef(0), lit = ((cairns - 1) % (PLACES - 1)) + 1, since = useRef(0), typed = useRef(""), keyed = useRef(false);
  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms)), quiet = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => quiet, []); useEffect(() => onBuilt(Math.min(cairns, PLACES - 1)), [cairns, onBuilt]);
  /* only somebody who works with the keyboard has a place to keep, and only while the panel can be seen. When it has left the window it lets go of the keys, so that Space scrolls again */
  const focus = (sel: string) => requestAnimationFrame(() => { const el = box.current, b = el?.getBoundingClientRect(); if (!el || !b || !keyed.current || b.bottom < 1 || b.top > innerHeight || !(el.contains(document.activeElement) || document.activeElement === document.body)) return; el.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true }); });
  useEffect(() => { const el = box.current!, io = new IntersectionObserver(([e]) => { if (!e.isIntersecting && el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); }); io.observe(el); return () => io.disconnect(); }, []);

  const give = (t: Task) => {
    quiet(); onBegin(); since.current = performance.now(); const w = world.current, k = spot(place.current); if (k === 1) for (let i = 1; i < PLACES; i++) w?.clear(i);
    setTask(t); setDone(0); setText(""); w?.setPose(POSE[0], "busy"); const beat = still ? 700 : 1350;
    t.steps.forEach((_, i) => later(beat * (i + 1), () => { setDone(i + 1); w?.place(k, i); later(still ? 0 : 170, () => w?.setPose(POSE[i + 1] ?? "stand", "busy")); }));
    later(beat * 3 + 620, () => w?.place(k, 3));
    later(beat * 3 + (still ? 640 : 980), () => { setFoot(t.foot ?? `${VERB} for ${Math.max(1, Math.round((performance.now() - since.current) / 1000))}s · done ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`); setDone(4); w?.setPose("stand", "glad"); place.current++; setCairns((n) => n + 1); setUsed((u) => [...u, t.ask]); typed.current = ""; focus("[data-next]"); });
    focus("[data-stop]");
  };
  const stop = () => { quiet(); world.current?.clear(spot(place.current)); world.current?.setPose("stand", "calm"); setTask(null); setDone(0); /* his own words are not lost */ setText(typed.current); focus(typed.current ? "input" : "button"); typed.current = ""; };
  /* "Esc interrupts" is true wherever the focus is, as long as the panel can be seen */
  const halt = useRef(stop); halt.current = stop; const runs = !!task && !end;
  useEffect(() => { if (!runs) return; const key = (e: KeyboardEvent) => { const b = box.current!.getBoundingClientRect(); if (e.key !== "Escape" || e.defaultPrevented || b.bottom < 1 || b.top > innerHeight) return; e.preventDefault(); halt.current(); }; document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key); }, [runs]);
  const next = () => { world.current?.setPose("stand", "calm"); setTask(null); setDone(0); focus("button:not([data-used])"); };

  return (
    <Slab className="session" seed={5} inner={box} onKeyDownCapture={() => { keyed.current = true; }} onPointerDownCapture={() => { keyed.current = false; }}>
      {!task ? (
        <>
          <div className="top"><h2>{cairns ? "What next?" : "Give it some work"}</h2><small>Recorded runs</small></div>
          <ul>{TASKS.map((t) => <li key={t.ask}><button type="button" className="ask" data-used={used.includes(t.ask) || undefined} onClick={() => give(t)}><span>{t.ask}</span>{used.includes(t.ask) && <Mark className="tiny" />}</button></li>)}</ul>
          <form onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) { typed.current = t; give(own(t)); } else box.current?.querySelector("input")?.focus(); }}>
            <label><span aria-hidden="true">&gt;</span><input value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="Or say it your way" aria-label="Your own task" enterKeyHint="go" autoComplete="off" spellCheck={false} /></label>
            <button type="submit" className="go" data-on={!!text.trim() || undefined}>Start</button>
          </form>
        </>
      ) : (
        <div className="run">
          <div className="top"><p className="said t-you">{task.ask}</p><small>{task.foot ? "Recorded run" : "Sample"}</small></div>
          <ol>{task.steps.map((s, i) => <li key={i} data-at={done > i ? "done" : done === i ? "now" : "later"}><i className="t-ok" aria-hidden="true">●</i>{s.tool && <b>{s.tool}</b>}<span className={s.link ? "t-link" : undefined}>{s.on}</span>{done > i && s.out && <em>→ {s.out}</em>}{done > i && s.more && <small>+{s.more}</small>}</li>)}</ol>
          <div className="foot">
            {end ? <><p className="recap"><i aria-hidden="true">●</i>{task.recap}</p><p className="verb"><i className="t-ok" aria-hidden="true"><Braille t="⣠⣦⡀" /></i>{foot}</p><button type="button" className="next" data-next onClick={next}>Give it more work</button></> : <button type="button" className="stop" data-stop onClick={() => { if (performance.now() - since.current > TWICE) stop(); }}><span className="with-keys">esc to interrupt</span><span className="by-touch">Interrupt</span></button>}
          </div>
        </div>
      )}
      <p className="sr" role="status">{end ? `${VERB}. ${task.recap} ${lit} new ${lit === 1 ? "cairn" : "cairns"} on the path.` : task && done ? `${task.steps[done - 1]?.tool.split(" ")[0] || task.steps[done - 1]?.on} finished` : ""}</p>
    </Slab>
  );
}
