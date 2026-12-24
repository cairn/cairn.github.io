/* The jobs that Cairn is given for the page. Each starts from a fresh copy of shop/, a small project in which the four bugs are real. */
export type Job = { id: string; ask: string; /** starts in plan mode, and you approve the plan */ plan?: boolean };
export const JOBS: Job[] = [
  { id: "export", plan: true, ask: "The CSV export drops orders that were placed in the same second. The dashboard shows them all. Write a failing test first, then fix it." },
  { id: "login", ask: "The login test passes here but fails on CI." },
  { id: "dates", ask: "Receipts from our Auckland shop are a day off." },
  { id: "import", ask: "Make the price import skip empty rows." },
];
/** how wide the panels of the page are, in cells: COLS in ../src/data/frames.ts */
export const WIDTHS = [100, 64, 46, 44] as const;
