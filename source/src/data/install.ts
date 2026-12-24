import { VERSION } from "./version";
const RAW = `https://raw.githubusercontent.com/cairn/cairn/v${VERSION}`;

/** `not`: what helps when the shell does not know the command afterwards */
type How = { name: string; sign: string; line: string; not?: string };
/* Homebrew is not in this list on purpose: the tap still installs 0.3.12 (checked 24 December 2026). When it carries VERSION, add
   brew: { name: "Homebrew", sign: "$", line: "brew install cairn/tap/cairn" } and take the last words out of OFFICIAL. */
export const INSTALL = {
  unix: { name: "macOS and Linux", sign: "$", line: `curl -fsSL ${RAW}/install.sh | sh`, not: "If your shell cannot find cairn, add ~/.local/bin to your PATH. The installer shows how." },
  windows: { name: "Windows PowerShell", sign: "PS>", line: `irm ${RAW}/install.ps1 | iex` },
  npm: { name: "npm", sign: "$", line: "npm install -g cairn-code" },
  bun: { name: "Bun", sign: "$", line: "bun add -g cairn-code" },
} as const satisfies Record<string, How>;
export type Way = keyof typeof INSTALL;

/** The two lines after it. */
export const THEN = ["cd your-project", "cairn"] as const;

/** What somebody should know before the first run. The third text is a link in the page */
export const BEFORE: { head: string; body: string; link?: { name: string; to: "changelog" } }[] = [
  { head: `It is ${VERSION}, not 1.0.`, body: "It is early and changes often." },
  { head: "It is closed source.", body: "You may download the official builds and run them on your own machine." },
  { head: "You bring the model.", body: "A key, a sign-in, or a model that runs on your own machine." },
  { head: "A model can be wrong.", body: "Read the diff before you ship it." },
  { head: "It counts, anonymously.", body: "Once a day: version, system, architecture. Once per machine: that a provider works. In Auto mode, once a day: how the approval check went. Turn it off in settings.", link: { name: "Details in the changelog", to: "changelog" } },
];
export const OFFICIAL = "Official builds come from three places only: GitHub, npm and the Homebrew tap, which still has 0.3.12. `cairn update` only installs signed releases.";
export const SYSTEMS = "macOS on Apple Silicon and Intel, Linux on x86_64 and ARM64, Windows on x86_64.";
