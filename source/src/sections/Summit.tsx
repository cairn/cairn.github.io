import { useRef } from "react";
import { BEFORE, INSTALL, OFFICIAL, SYSTEMS, THEN, type Way } from "../data/install";
import { FOOT, LINKS } from "../data/links";
import { Install } from "../parts/Install";
import { Mark } from "../parts/Mark";
import { useStill } from "../parts/motion";
import { place } from "../parts/Place";
import { Stage } from "../parts/stage";
import { useLight } from "../world/light";
const Top = place(() => import("../places/Summit"));
const SUN = [1, .62, .36] as const;
/** the words of the data files may name a command between two backticks */
const Text = ({ t }: { t: string }) => t.split("`").map((s, i) => (i % 2 ? <code key={i}>{s}</code> : s));
const TO = { changelog: LINKS.changelog } as const;

/** The headline is dark ink from the start. It can be read because the sun comes up behind it. */
export function Summit({ built }: { built: number }) {
  const still = useStill(), section = useRef<HTMLElement>(null); useLight(section, still, { colour: SUN });
  return (
    <Stage id="install" className="summit" label="install-title" section={section} picture={(scroll) => <Top built={built} still={still} scroll={scroll} />}
      after={<div className="ground">
        <ul className="before" aria-label="Before you install">{BEFORE.map((b) => <li key={b.head}><h3>{b.head}</h3><p>{b.body}{b.link && <> <a href={TO[b.link.to]}>{b.link.name}</a>.</>}</p></li>)}</ul>
        <p className="first">First run: <code>/provider</code> connects a model. <a href={LINKS.start}>Getting started</a></p>
        <p className="official"><Text t={OFFICIAL} /> It runs on {SYSTEMS}</p>
        <footer><a className="name" href="#top"><Mark className="mark" />Cairn</a><ul>{FOOT.map((l) => <li key={l.name}><a href={l.href}>{l.name}</a></li>)}</ul><small>© 2026 Cairn Software</small></footer>
      </div>}>
      <h2 id="install-title" data-keep data-cue="head">Keep going.</h2>
      <div className="begin" data-keep data-cue="begin">
        <p className="lead">Install Cairn, open a project, and tell it what is wrong.</p>
        <Install ways={Object.keys(INSTALL) as Way[]} then={THEN} choose="before" seed={41} help />
      </div>
      <div className="figure" data-figure />
    </Stage>
  );
}
