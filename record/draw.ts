/* Writes source/src/data/frames.ts and recorded.ts from a recording: bun draw.ts [cairn-run.json]
   It only sorts rows. No word and no cell is changed. Where the first screen of the page has no room for a whole answer, it ends in "…" after a sentence. */
import { join } from "node:path";

type Shot = { at: string; cols: number; rows: [string, string][][] };
type Run = { build: string; jobs: { id: string; ask: string; began: string; shots: Shot[] }[] };
const run = (await Bun.file(process.argv[2] ?? join(import.meta.dir, "cairn-run.json")).json()) as Run, OUT = join(import.meta.dir, "../source/src/data");
const job = (id: string) => run.jobs.find((j) => j.id === id)!, text = (row: [string, string][]) => row.map(([, t]) => t).join(""), J = JSON.stringify;
/** the recorder's window is far taller than any session, so the input line stands at its foot. The empty rows above it are left out, but for one */
const shot = (id: string, at: string, cols: number) => job(id).shots.find((s) => s.at === at && s.cols === cols)!.rows.filter((r, y, all) => y === 0 || text(r).trim() || text(all[y - 1]).trim());

/** the colours of Cairn's own theme, by the names they have on the page */
const TONES: Record<string, string> = {
  "fg=#f0ece8": "ink", "bold=1 fg=#f0ece8": "strong", "fg=#b5b4b5": "dim", "fg=#6b6a6b": "faint", "fg=#525355": "rule", "fg=#9dbb7e": "ok", "fg=#e0654f": "bad", "fg=#e69a80": "clay", "bold=1 fg=#e69a80": "clay", "bold=1 fg=#8fa3d9": "mode", "fg=#8fa3d9 under=1": "link", "": "ink",
  "bg=#6f6061 fg=#f0ece8": "you", "bg=#643834 fg=#f0ece8": "cut", "bg=#4b5946 fg=#f0ece8": "add", "bg=#e69a80 bold=1 fg=#181c23": "chip",
  "fg=#c0c5ce": "ink", "fg=#b48ead": "word", "fg=#d08770": "num", "fg=#8fa1b3": "name", "fg=#a3be8c": "str",
};
const cells = (row: [string, string][]) => row.map(([style, t]) => { const tone = TONES[style]; if (!tone) throw new Error(`The page has no name for the style "${style}" of "${t}"`); return [tone, t]; });

/** cuts rows into blocks, each from the row in which its pattern stands to the next. Blank rows go with the block after them */
function blocks(rows: [string, string][][], marks: RegExp[], end?: RegExp) {
  let y = 0; const from = marks.map((m) => { while (y < rows.length && !m.test(text(rows[y]))) y++; if (y === rows.length) throw new Error(`No row has ${m}`); let at = y++; while (at > 0 && !text(rows[at - 1]).trim()) at--; return at; });
  let last = rows.length; if (end) { last = rows.findIndex((r, n) => n > from.at(-1)! && end.test(text(r))); while (!text(rows[last - 1]).trim()) last--; } else while (!text(rows[last - 1]).trim()) last--;
  return from.map((a, n) => rows.slice(a, from[n + 1] ?? last).map(cells));
}

const RULE = /^─{20}/;
/** the walk: the whole run, from the first word to the last, over six stops */
function walk(cols: number) {
  const plan = shot("shipping", "plan", cols), done = shot("shipping", "done", cols), after = done.slice(done.findIndex((r) => /Approved implementation/.test(text(r))));
  const [ask, ...planned] = blocks(plan, [/^ A \$50 order/, /Searched/, /● Goal/, / 1\. /, / 2\. /, / 3\. /, / Risk/, / · done /, /Plan approval/], RULE);
  const [ok, read, line, code, first, edit, diff, fails, why, fix, change, ran, answer, foot, box] = blocks(after, [/Approved/, /read_file/, /● Line 3/, /╭─ ts/, /First, a test/, /edit_file/, /╭─ diff/, /✗/, /● The new test/, /edit_file/, /╭─ diff/, /Ran 2/, /● A \$50/, / · done /, RULE]);
  const stops = [[ask], planned, [ok, read, line, code], [first, edit, diff], [fails, why, fix, change, ran], [answer, foot, box]];
  /* each stop has a panel of its own: it does not begin with a blank row */
  for (const s of stops) while (!s[0][0].length) s[0].shift();
  return stops;
}
/** the last rows of the same session, as they stand in a window */
const term = (cols: number) => { const rows = shot("shipping", "done", cols), from = rows.findIndex((r) => text(r).startsWith("✗")); return blocks(rows.slice(from), [/✗/])[0]; };

const row = (r: unknown[]) => `[${r.map((c) => J(c)).join(", ")}]`;
const table = (stops: unknown[][][][]) => `[\n${stops.map((s) => `  [\n${s.map((b) => `    [\n${b.map((r) => `      ${row(r)},\n`).join("")}    ],\n`).join("")}  ],\n`).join("")}]`;
const day = new Date(job("shipping").began).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
await Bun.write(join(OUT, "frames.ts"), `/* Written by record/draw.ts: do not edit. A run of Cairn (${run.build}), recorded on ${day} and copied cell by cell, from the first word to the last.
   The project is small and was made for this, but its bug, the edits and what the tests printed are real. No provider was connected: Claude answered Cairn's requests over a local address. */
export type Tone = "ink" | "strong" | "dim" | "faint" | "rule" | "ok" | "bad" | "clay" | "mode" | "link" | "you" | "cut" | "add" | "chip" | "word" | "num" | "name" | "str";
export type Cells = [Tone, string][];

/** how many cells a row has: in a wide panel, in a slim one */
export const COLS = { step: [64, 44], term: [100, 46] } as const;

/** for each stop its blocks, and for each block its rows */
export const WIDE: Cells[][][] = ${table(walk(64))};

export const SLIM: Cells[][][] = ${table(walk(44))};

/** the last rows of the whole session, as they stand in the window when the job is done */
export const TERM: { wide: Cells[]; slim: Cells[] } = { wide: [
${term(100).map((r) => `  ${row(r)},\n`).join("")}], slim: [
${term(46).map((r) => `  ${row(r)},\n`).join("")}] };
`);

/* ── the first screen: three short jobs, three rows each ── */
const LONG = 104, /** two blanks behind the mark: a tool. One: what Cairn says */ TOOL = /^● {2}/;
const tasks = ["login", "dates", "import"].map((id) => {
  const drawn = shot(id, "done", 100), rows = drawn.map(text), tools = drawn.filter((r) => TOOL.test(text(r))).map((cells) => {
    const all = text(cells).replace(TOOL, "").trimEnd(), m = all.match(/^(\w+(?:\(\w+\))? \| \w+=)(.*?) → (.*)$/);
    return m ? { tool: m[1], on: m[2], ...(cells.some(([style]) => TONES[style] === "link") && { link: true }), out: m[3] } : { tool: "", on: all };
  });
  const edits = tools.filter((t) => t.tool.startsWith("edit")), steps = tools.filter((t) => !edits.slice(1).includes(t)).map((t) => (t === edits[0] && edits.length > 1 ? { ...t, more: `${edits.length - 1} edit${edits.length > 2 ? "s" : ""}` } : t));
  if (steps.length !== 3 || rows.some((r) => r.startsWith("✗"))) throw new Error(`${id} has ${steps.length} rows, or one that failed. The first screen has room for three that did not`);
  const at = rows.findLastIndex((r) => /^● \S/.test(r)), foot = rows.findIndex((r, n) => n > at && / · done /.test(r)), whole = rows.slice(at, foot).join("").replace(/\s+/g, " ").slice(2).trim();
  let recap = whole; while (recap.length > LONG) recap = recap.replace(/\s*[^.]+\.$/, ""); if (recap !== whole) recap += " …";
  return { ask: job(id).ask, steps, recap, foot: rows[foot].replace(/^[\s\u2800-\u28ff]+/, "") };
});
await Bun.write(join(OUT, "recorded.ts"), `/* Written by record/draw.ts: do not edit. Three short runs of Cairn (${run.build}), recorded on ${day} like the one in frames.ts. An answer that ends in "…" is longer in the recording, and "more" says how many rows are left out. */
import type { Task } from "./session";

export const TASKS: Task[] = ${J(tasks, null, 2)};
`);
console.log("frames.ts and recorded.ts are up to date");
