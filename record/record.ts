/* Gives Cairn the jobs of jobs.ts and keeps what it draws. Run it in a real terminal: bun record.ts [job ...]
   You see each session live and it is yours: read the plan and press Enter to approve it, and answer what Cairn asks. The script only types the job and turns pages.
   It uses the provider and model your Cairn starts with, on your account. For another: CAIRN_PROVIDER=... CAIRN_MODEL=... bun record.ts
   A build from the source reports the number of the last release: say what it is with CAIRN_BUILD="...". Projects and recordings go to a new folder in the system's temp folder.
   Nothing is sent anywhere. Your names, home folder and host name are taken out of cairn-run.json before it is written. */
import { cpSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { homedir, hostname, tmpdir, userInfo } from "node:os";
import { join } from "node:path";
import { JOBS, WIDTHS, type Job } from "./jobs";
import { Screen } from "./screen";

const COLS = 100, ROWS = 40, TALL = 1500;
const say = (t: string) => process.stdout.write(`\r\x1b[K${t}\r\n`), stop = (t: string): never => { say(t); process.exit(1); };
const run = (cmd: string[], cwd?: string) => { const r = Bun.spawnSync(cmd, { cwd, stderr: "pipe" }); return { ok: r.success, out: (r.stdout.toString() + r.stderr.toString()).trim() }; };
const sleep = Bun.sleep, FOOT = /\bfor [\dhms ]+ · done \d{1,2}:\d\d/, PLAN = "Plan approval required", BEGUN = "Approved implementation plan";

/* ── what must not leave this machine ── */
const git = (k: string) => run(["git", "config", "--get", k]).out, me = userInfo(), gecos = process.platform === "linux" ? run(["getent", "passwd", me.username]).out.split(":")[4] ?? "" : run(["id", "-F"]).out;
const names = [homedir(), hostname(), hostname().split(".")[0], me.username, git("user.name"), git("user.email"), gecos, ...`${git("user.name")} ${gecos}`.split(/[\s,]+/)];
const SECRET = [...new Set(names)].filter((v) => v.length > 1 && v !== "root").sort((a, b) => b.length - a.length).map((v) => { const t = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); return new RegExp(v.length < 5 ? `\\b${t}\\b` : t, "gi"); });
SECRET.push(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, /\b(sk|pk|ghp|gho|github_pat|glpat|xai)[-_][\w-]{12,}/g);
let hidden = 0;
const hide = (t: string) => SECRET.reduce((all, s) => all.replace(s, (m) => { hidden++; return "x".repeat(m.length); }), t);
/** hides them in a screen: same length, so that no cell moves. Once row by row, and once over the ends of the rows, where a long path breaks */
const clean = (rows: [string, string][][]) => {
  const text = rows.map((r) => hide(r.map(([, t]) => t).join(""))), lead = text.map((t) => t.length - t.trimStart().length), body = text.map((t) => t.trim());
  const over = hide(body.join("")); let from = 0;
  return rows.map((row, y) => {
    const part = over.slice(from, (from += body[y].length)), all = text[y].slice(0, lead[y]) + part + text[y].slice(lead[y] + part.length); let at = 0;
    return row.map(([style, t]) => [style, all.slice(at, (at += t.length))] as [string, string]);
  });
};

/* ── before it starts ── */
if (typeof Bun.Terminal !== "function") stop("This needs a newer Bun: bun upgrade.");
if (!process.stdin.isTTY || !process.stdout.isTTY) stop("Run this in a terminal.");
if (process.stdout.columns < COLS || process.stdout.rows < ROWS) stop(`This terminal has ${process.stdout.columns} x ${process.stdout.rows} cells. Make it at least ${COLS} x ${ROWS} and start again.`);
const cairn = Bun.which("cairn") ?? stop("cairn is not on your PATH."), version = run([cairn, "--version"]).out;
const build = await Bun.file(realpathSync(cairn)).bytes(), sha256 = new Bun.CryptoHasher("sha256").update(build).digest("hex");
const asked = process.argv.slice(2), jobs = asked.length ? asked.map((id) => JOBS.find((j) => j.id === id) ?? stop(`There is no job "${id}".`)) : JOBS;
const base = mkdtempSync(join(tmpdir(), "cairn-run-"));
say(`${jobs.length} ${jobs.length === 1 ? "job" : "jobs"} for ${version}, with the model it starts with, on your account.`);
say("In the first, read the plan and press Enter to approve it. Answer anything Cairn asks. The rest runs by itself. Ctrl+C here now, or press Enter to begin.");
await new Promise<void>((go) => process.stdin.once("data", () => go()));

/* ── one job ── */
type Shot = { at: string; cols: number; rows: [string, string][][] };
async function record(job: Job) {
  const dir = join(base, job.id, "shop"); mkdirSync(join(base, job.id)); cpSync(join(import.meta.dir, "shop"), dir, { recursive: true });
  const commit = ["git", "-c", "user.name=shop", "-c", "user.email=shop@example.com", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", "commit", "-qm", "The shop"];
  for (const c of [["git", "init", "-qb", "main"], ["git", "add", "-A"], commit]) if (!run(c, dir).ok) stop(`Could not set up ${dir}.`);
  /* somebody signed in here yesterday. The file is ignored by git, so CI has none */
  mkdirSync(join(dir, ".cache")); writeFileSync(join(dir, ".cache/token.json"), JSON.stringify({ value: "token-for-ada", expires: 0 }));

  const screen = new Screen(COLS, ROWS), log: (string | number)[][] = [], from = Date.now(), decode = new TextDecoder(), shots: Shot[] = [];
  let show = true, over = false, last = Date.now(), before = "";
  const child = Bun.spawn([cairn], { cwd: dir, env: { ...process.env, CAIRN_NO_AUTO_UPDATE: "1", TERM: "xterm-256color", COLORTERM: "truecolor" },
    terminal: { cols: COLS, rows: ROWS, data(_, bytes) { const t = decode.decode(bytes, { stream: true }); log.push([(Date.now() - from) / 1000, "o", t]); screen.write(t); const now = screen.text().join("\n"); if (now !== before) { before = now; last = Date.now(); } if (show) process.stdout.write(bytes); } } });
  child.exited.then(() => { over = true; });
  const term = child.terminal!, keys = (b: Buffer) => { log.push([(Date.now() - from) / 1000, "i", b.toString()]); term.write(b); };
  process.stdin.setRawMode(true); process.stdin.on("data", keys);
  const until = async (is: (t: string) => boolean, quiet = 0) => { while (!(is(before) && Date.now() - last >= quiet)) { if (over) throw new Error("Cairn has ended."); await sleep(100); } };
  const type = async (t: string) => { for (const c of t) { term.write(c); await sleep(12); } await sleep(300); };
  /** the whole session so far, at each width the page has. Cairn draws it again for each */
  const shoot = async (at: string) => {
    process.stdin.off("data", keys); show = false;
    for (const cols of WIDTHS) { screen.resize(cols, TALL); screen.write("\x1b[2J"); term.resize(cols, TALL); log.push([(Date.now() - from) / 1000, "r", `${cols}x${TALL}`]); last = Date.now(); await sleep(400); await until(() => true, 1200); shots.push({ at, cols, rows: clean(screen.runs()) }); }
    process.stdout.write("\x1b[2J"); show = true; screen.resize(COLS, ROWS); term.resize(COLS, ROWS); log.push([(Date.now() - from) / 1000, "r", `${COLS}x${ROWS}`]); await sleep(600); process.stdin.on("data", keys);
  };
  const done = (t: string) => { const foot = [...t.matchAll(new RegExp(FOOT, "g"))].at(-1); return !!foot && foot.index > t.lastIndexOf(BEGUN); };
  try {
    await until((t) => /^\s*>/m.test(t) && /shift\+tab/.test(t), 1500);
    if (job.plan) for (let n = 0; n < 4 && !before.includes("plan mode on"); n++) { term.write("\x1b[Z"); await sleep(700); }
    await type(job.ask); term.write("\r");
    if (job.plan) { await until((t) => t.includes(PLAN), 2500); await shoot("plan"); await type("/plan approve"); await until((t) => t.includes(BEGUN)); }
    /* a next step can still come a moment after the last word */
    await until(done, 9000); await shoot("done");
    /* Cairn folds the steps of a finished turn. Ctrl+O opens them */
    term.write("\x0f"); await sleep(500); await shoot("open");
    await type("/exit"); term.write("\r"); await Promise.race([child.exited, sleep(5000)]);
  } finally {
    process.stdin.off("data", keys); child.kill(); await Promise.race([child.exited, sleep(3000)]); term.close();
    process.stdout.write("\x1b[?1049l\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1006l\x1b[?2004l\x1b[<u\x1b[?25h\x1b[0m\r\n"); process.stdin.setRawMode(false);
    writeFileSync(join(base, `${job.id}.cast`), [JSON.stringify({ version: 2, width: COLS, height: ROWS, timestamp: Math.floor(from / 1000) }), ...log.map((l) => JSON.stringify(l))].join("\n") + "\n");
  }
  const lines = (t: string) => clean(t.split("\n").map((l) => [["", l]])).map((r) => r[0][1]);
  return { id: job.id, ask: job.ask, began: new Date(from).toISOString(), shots, diff: lines(run(["git", "diff", "HEAD"], dir).out), fresh: lines(run(["git", "ls-files", "-o", "--exclude-standard"], dir).out), tests: lines(run(["bun", "test"], dir).out) };
}

const all = [];
for (const job of jobs) { try { all.push(await record(job)); say(`${job.id}: recorded.`); } catch (e) { say(`${job.id}: not recorded. ${(e as Error).message}`); } }
if (!all.length) stop("Nothing was recorded.");
const file = join(base, "cairn-run.json"); writeFileSync(file, JSON.stringify({ version, build: process.env.CAIRN_BUILD || version, sha256, system: `${process.platform} ${process.arch}`, jobs: all }));
say(""); say(`Send this file: ${file}`); say(`${hidden} private ${hidden === 1 ? "detail was" : "details were"} taken out of it. The .cast files beside it are the raw sessions: keep those, nothing was taken out of them.`);
process.exit(0);
