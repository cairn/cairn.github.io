import type { CSSProperties } from "react";
import type { Cells } from "../data/frames";

/** lines and boxes of the terminal. The font does not have them, so they are drawn: each fills its cells exactly */
const LINE: Record<string, string> = { "─": "h", "│": "v", "╭": "tl", "╮": "tr", "╰": "bl", "╯": "br" };
const parts = (t: string) => t.match(/─+|[│╭╮╰╯]|[●✗→∞…·⣠⣦⡀]|[🔍📖🖊💻]|[^─│╭╮╰╯●✗→∞…·⣠⣦⡀🔍📖🖊💻]+/gu) ?? [];
/** a braille letter, drawn dot by dot: the font has none, and those of other fonts stand too low. Its dots are the bits of its number */
const DOTS = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [0, 3], [1, 3]];
export const Braille = ({ t }: { t: string }) => <>{[...t].map((c, i) => <svg key={i} className="braille" viewBox="0 0 2 4" aria-hidden="true">{DOTS.map(([x, y], b) => (c.charCodeAt(0) >> b) & 1 ? <circle key={b} cx={x + .5} cy={y + .5} r=".34" /> : null)}</svg>)}</>;
const Bit = ({ t }: { t: string }) => (LINE[t[0]] ? <i className={`ln ${LINE[t[0]]}`} style={{ "--n": t.length } as CSSProperties} aria-hidden="true" /> : /[⣠⣦⡀]/.test(t) ? <Braille t={t} /> : /^[🔍📖🖊💻]$/u.test(t) ? <i className={`cell icon${t === "🖊" ? "" : " two"}`}>{t}</i> : /^[●✗→∞…·⣠⣦⡀]$/.test(t) ? <i className={`cell${t === "→" ? " arrow" : t === "…" ? " dots" : ""}`}>{t}</i> : t);

/** Rows of Cairn's screen, cell by cell. Each word is an element of its own, so that they can be written one after the other */
export function Rows({ rows, className = "" }: { rows: Cells[]; className?: string }) {
  return <span className={`rows ${className}`}>{rows.map((r, y) => <span className="line-of" key={y}>{r.flatMap(([tone, t], x) => t.split(/(?<=\s)(?=\S)/).map((w, i) => <span className={`w t-${tone}`} key={`${x}.${i}`}>{parts(w).map((p, k) => <Bit t={p} key={k} />)}</span>))}</span>)}</span>;
}
