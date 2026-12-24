import { useRef } from "react";
import { CALLS, RULES, SAYS } from "../data/calls";
import { LINKS } from "../data/links";
import { KNOCKS, STORY, reached } from "../data/story";
import { useStill } from "../parts/motion";
import { useOnTop } from "../parts/onTop";
import { place } from "../parts/Place";
import { Slab } from "../parts/Slab";
import { Stage, useStory } from "../parts/stage";
import { useLight } from "../world/light";
import { page } from "../world/scroll";
import { useEffect, useState } from "react";
const Gate = place(() => import("../places/Gate"));

/** Three calls come to the gate by themselves. The other five can be tried. */
export function Control() {
  const still = useStill(), section = useRef<HTMLElement>(null), told = useRef(-1), [picked, pick] = useOnTop<number>("control"), [last, setLast] = useState(2), [knock, setKnock] = useState(0); useLight(section, still, { lantern: true });
  const show = (n: number) => { if (n === told.current || !section.current) return; told.current = n; section.current.querySelectorAll<HTMLElement>("[data-call]").forEach((el) => { const on = +el.dataset.call! === n; el.toggleAttribute("data-now", on); if (el.tagName === "BUTTON") el.setAttribute("aria-pressed", String(on)); }); };
  const now = useRef(KNOCKS[0].call as number), over = useRef<number | null>(null); over.current = picked;
  useStory("control", (w) => { now.current = KNOCKS[Math.max(0, reached(KNOCKS.map((k) => k.at), w))].call; if (over.current === null) show(now.current); });
  useEffect(() => { show(picked ?? (page.story ? now.current : last)); }, [picked, last]);
  const call = (n: number) => { pick(n); setLast(n); setKnock((k) => k + 1); };
  const list = (from: number, to: number) => (
    <ul className="calls" data-keep data-cue="calls">
      {CALLS.slice(from, to).map((c, i) => <li key={from + i}><Slab as="button" type="button" className="call" seed={70 + from + i} data-call={from + i} onClick={() => call(from + i)}><b>{c.what}</b><span>{c.where}</span><em>{SAYS[c.result]} {c.why}</em></Slab></li>)}
    </ul>
  );
  return (
    <Stage id="control" className="control" label="control-title" section={section} picture={(scroll) => <Gate result={CALLS[last].result} knock={knock} still={still} scroll={scroll} />}
      moment={(el) => { const n = el.closest<HTMLElement>("[data-call]")?.dataset.call, k = KNOCKS.find((q) => String(q.call) === n); return n === undefined ? undefined : k ? [k.at + .1, KNOCKS[KNOCKS.indexOf(k) + 1]?.at ?? STORY.control.cues.answer[2]] : [STORY.control.cues.calls[1], STORY.control.cues.calls[2]]; }}>
      <div className="head" data-keep>
        <h2 id="control-title" className="sweep" data-cue="head">Not every call gets through.</h2>
        <p data-cue="lead">Before Cairn edits a file, runs a command or opens a connection, it checks the rules. It goes ahead, asks you, or stops.</p>
      </div>
      <div className="figure" data-figure />
      {list(0, 4)}{list(4, 8)}
      <div className="answer" data-keep data-cue="answer">
        {CALLS.map((c, i) => <p key={i} data-call={i} data-find=""><span className="sr">{c.what} {c.where}: </span><strong>{SAYS[c.result]}</strong> <span>{c.why}</span></p>)}
      </div>
      <p className="sr" role="status">{picked === null ? "" : `${SAYS[CALLS[picked].result]} ${CALLS[picked].why}`}</p>
      <div className="terms">
        <Slab className="rules" seed={27} data-keep data-cue="terms"><p>New sessions start in Auto. It decides call by call and can block one outright. Or set a rule for each tool:{" "}
          {RULES.map((r, i) => <span key={r.word}><code>{r.word}</code> {r.says}{i < RULES.length - 1 ? ", " : ". "}</span>)}
          <a href={LINKS.config}>How to set rules</a></p></Slab>
      </div>
    </Stage>
  );
}
