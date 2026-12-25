/* The jobs of the first screen. Three of them were recorded (recorded.ts). The visitor's own is a sample: it has the form in which Cairn 0.5.0 draws a turn, and nothing is made up about it. */
export { TASKS } from "./recorded";
export type Step = { /** as Cairn draws the row: its mark, the tool with the name of its input, the input */ icon: string; tool: string; on: string; /** what Cairn writes behind the arrow */ out?: string; /** rows of the recording that are left out here */ more?: string };
export type Task = { ask: string; steps: Step[]; recap: string; /** the last row of a recorded turn. The visitor's own job takes as long as it took here */ foot?: string };

/** Cairn has several closing words and takes them in turn: this is the one for the first turn of a session */
export const VERB = "Stacked";
/** the visitor’s own words: we do not know their project, so nothing is made up about it */
export const own = (ask: string): Task => ({ ask, steps: [{ icon: "📖", tool: "read_file | file_path=", on: "…" }, { icon: "🖊", tool: "edit_file | file_path=", on: "…" }, { icon: "💻", tool: "shell(bash) | command=", on: "…" }], recap: "This page cannot see your code. In your terminal, Cairn can." });
