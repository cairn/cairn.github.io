/* A terminal screen, as far as Cairn needs one: it takes what a program prints and keeps the cells. */
export type Cell = { ch: string; /** its colours and weight, as the program set them */ style: string };
const BLANK: Cell = { ch: " ", style: "" };

export class Screen {
  cells: Cell[][] = [];
  private x = 0; private y = 0; private top = 0; private bottom = 0; private saved = [0, 0]; private rest = "";
  private pen = new Map<string, string>(); private style = "";
  constructor(public cols: number, public rows: number) { this.resize(cols, rows); }

  resize(cols: number, rows: number) {
    this.cells = Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => this.cells[y]?.[x] ?? BLANK));
    this.cols = cols; this.rows = rows; this.top = 0; this.bottom = rows - 1; this.x = Math.min(this.x, cols - 1); this.y = Math.min(this.y, rows - 1);
  }
  /** the rows as text, without the blanks at their ends */
  text() { return this.cells.map((row) => row.map((c) => c.ch).join("").trimEnd()); }
  /** the rows as runs of one style */
  runs(): [string, string][][] {
    return this.cells.map((row) => {
      const out: [string, string][] = [];
      for (const { ch, style } of row) { const last = out.at(-1); if (last && last[0] === style) last[1] += ch; else out.push([style, ch]); }
      while (out.length && !out.at(-1)![1].trim() && !/bg|rev/.test(out.at(-1)![0])) out.pop();
      return out;
    });
  }

  write(data: string) {
    const s = this.rest + data; this.rest = ""; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === "\x1b") { const n = this.escape(s, i); if (n < 0) { this.rest = s.slice(i); return; } i = n; continue; }
      if (c === "\r") this.x = 0; else if (c === "\n") this.down(); else if (c === "\b") this.x = Math.max(0, this.x - 1); else if (c === "\t") this.x = Math.min(this.cols - 1, (this.x | 7) + 1);
      else if (c >= " " && c !== "\x7f") { const ch = String.fromCodePoint(s.codePointAt(i)!); this.put(ch); i += ch.length; continue; }
      i++;
    }
  }

  private put(ch: string) {
    const wide = Bun.stringWidth(ch);
    if (!wide) { const at = this.cells[this.y][this.x - 1] ? this.x - 1 : -1, back = at > 0 && this.cells[this.y][at].ch === "" ? at - 1 : at; if (back >= 0) this.cells[this.y][back] = { ...this.cells[this.y][back], ch: this.cells[this.y][back].ch + ch }; return; }
    if (this.x + wide > this.cols) { this.x = 0; this.down(); }
    this.cells[this.y][this.x] = { ch, style: this.style }; if (wide === 2) this.cells[this.y][this.x + 1] = { ch: "", style: this.style };
    this.x += wide;
  }
  private down() { if (this.y === this.bottom) this.scroll(1); else this.y = Math.min(this.rows - 1, this.y + 1); }
  private blank() { return Array.from({ length: this.cols }, () => this.empty()); }
  private empty(): Cell { const bg = this.pen.get("bg"); return bg ? { ch: " ", style: `bg=${bg}` } : BLANK; }
  private scroll(n: number, from = this.top) {
    for (let k = 0; k < Math.abs(n); k++) if (n > 0) { this.cells.splice(from, 1); this.cells.splice(this.bottom, 0, this.blank()); } else { this.cells.splice(this.bottom, 1); this.cells.splice(from, 0, this.blank()); }
  }

  /** reads one escape sequence and gives the place behind it, or -1 when its end has not come yet */
  private escape(s: string, i: number): number {
    const k = s[i + 1]; if (k === undefined) return -1;
    if (k === "]" || k === "P" || k === "_" || k === "^") { for (let j = i + 2; j < s.length; j++) { if (s[j] === "\x07") return j + 1; if (s[j] === "\x1b") { if (j + 1 >= s.length) return -1; if (s[j + 1] === "\\") return j + 2; } } return -1; }
    if (k !== "[") {
      if ("()*+#%".includes(k)) return i + 2 < s.length ? i + 3 : -1;
      if (k === "7") this.saved = [this.x, this.y]; else if (k === "8") [this.x, this.y] = this.saved; else if (k === "M") { if (this.y === this.top) this.scroll(-1); else this.y--; } else if (k === "D") this.down(); else if (k === "E") { this.x = 0; this.down(); }
      return i + 2;
    }
    let j = i + 2; while (j < s.length && (s[j] < "@" || s[j] > "~")) j++; if (j >= s.length) return -1;
    this.control(s.slice(i + 2, j), s[j]); return j + 1;
  }

  private control(body: string, end: string) {
    if (end === "m") { if (!/^[<>?]/.test(body)) this.colour(body); return; }
    const p = body.replace(/^[?<=>]/, "").split(";").map((v) => parseInt(v) || 0), n = Math.max(1, p[0]), row = this.cells[this.y], keep = (v: number, max: number) => Math.min(max, Math.max(0, v));
    const wipe = (from: number, to: number) => { for (let x = from; x < Math.min(to, this.cols); x++) row[x] = this.empty(); };
    if (/^[?<=>]/.test(body)) { if (/^\?(1049|1047|47)$/.test(body)) { this.cells = this.cells.map(() => this.blank()); this.x = this.y = 0; } return; }
    switch (end) {
      case "H": case "f": this.y = keep(n - 1, this.rows - 1); this.x = keep((p[1] || 1) - 1, this.cols - 1); break;
      case "A": this.y = keep(this.y - n, this.rows - 1); break; case "B": this.y = keep(this.y + n, this.rows - 1); break;
      case "C": this.x = keep(this.x + n, this.cols - 1); break; case "D": this.x = keep(this.x - n, this.cols - 1); break;
      case "E": this.x = 0; this.y = keep(this.y + n, this.rows - 1); break; case "F": this.x = 0; this.y = keep(this.y - n, this.rows - 1); break;
      case "G": this.x = keep(n - 1, this.cols - 1); break; case "d": this.y = keep(n - 1, this.rows - 1); break;
      case "K": wipe(p[0] === 0 ? this.x : 0, p[0] === 1 ? this.x + 1 : this.cols); break;
      case "J": if (p[0] === 0) wipe(this.x, this.cols); if (p[0] === 1) wipe(0, this.x + 1); this.cells = this.cells.map((r, y) => (p[0] >= 2 || (p[0] === 0 && y > this.y) || (p[0] === 1 && y < this.y) ? this.blank() : r)); break;
      case "X": wipe(this.x, this.x + n); break;
      case "P": row.splice(this.x, n); while (row.length < this.cols) row.push(this.empty()); break;
      case "@": row.splice(this.x, 0, ...Array.from({ length: n }, () => this.empty())); row.length = this.cols; break;
      case "L": this.scroll(-n, this.y); break; case "M": this.scroll(n, this.y); break; case "S": this.scroll(n); break; case "T": this.scroll(-n); break;
      case "r": this.top = n - 1; this.bottom = (p[1] || this.rows) - 1; this.x = this.y = 0; break;
      case "s": this.saved = [this.x, this.y]; break; case "u": [this.x, this.y] = this.saved; break;
    }
  }

  private colour(body: string) {
    const p = body.split(/[;:]/).map((v) => parseInt(v) || 0), pen = this.pen;
    for (let i = 0; i < p.length; i++) {
      const v = p[i], side = v === 38 || (v >= 30 && v < 38) || (v >= 90 && v < 98) ? "fg" : "bg";
      if (v === 0) pen.clear(); else if (v === 1) pen.set("bold", "1"); else if (v === 2) pen.set("dim", "1"); else if (v === 3) pen.set("italic", "1"); else if (v === 4) pen.set("under", "1"); else if (v === 7) pen.set("rev", "1"); else if (v === 9) pen.set("strike", "1");
      else if (v === 22) { pen.delete("bold"); pen.delete("dim"); } else if (v === 23) pen.delete("italic"); else if (v === 24) pen.delete("under"); else if (v === 27) pen.delete("rev"); else if (v === 29) pen.delete("strike"); else if (v === 39) pen.delete("fg"); else if (v === 49) pen.delete("bg");
      else if (v === 38 || v === 48) { if (p[i + 1] === 2) { pen.set(side, "#" + p.slice(i + 2, i + 5).map((c) => c.toString(16).padStart(2, "0")).join("")); i += 4; } else { pen.set(side, String(p[i + 2])); i += 2; } }
      else if (v === 58) i += p[i + 1] === 2 ? 4 : 2;
      else if ((v >= 30 && v < 48) || (v >= 90 && v < 108)) pen.set(side, String(v % 10 + (v >= 90 ? 8 : 0)));
    }
    this.style = [...pen].sort().map(([k, v]) => `${k}=${v}`).join(" ");
  }
}
