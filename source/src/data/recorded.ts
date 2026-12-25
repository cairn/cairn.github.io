/* Written by record/draw.ts: do not edit. Three short runs of Cairn 0.5.0, recorded on 25 December 2026 like the one in frames.ts. An answer that ends in "…" is longer in the recording, and "more" says how many rows are left out. */
import type { Task } from "./session";

export const TASKS: Task[] = [
  {
    "ask": "The login test passes here but fails on CI.",
    "steps": [
      {
        "icon": "📖",
        "tool": "",
        "on": "Read 2 files (ctrl+o to expand)"
      },
      {
        "icon": "🖊",
        "tool": "edit_file | file_path=",
        "on": "src/auth/session.ts",
        "out": "Added 1 line, removed 1 line (1s)"
      },
      {
        "icon": "💻",
        "tool": "shell(bash) | command=",
        "on": "rm .cache/token.json && bu…",
        "out": "bun test v1.4.5 (a7733435c)… (+6 lines) (12s)"
      }
    ],
    "recap": "Signing in waits for the new token now. …",
    "foot": "Stacked for 33s · done 6:42 AM"
  },
  {
    "ask": "Receipts from our Auckland shop are a day off.",
    "steps": [
      {
        "icon": "📖",
        "tool": "",
        "on": "Read 2 files (ctrl+o to expand)"
      },
      {
        "icon": "🖊",
        "tool": "edit_file | file_path=",
        "on": "src/format/receipt.ts",
        "out": "Applied 2 edit(s) to src/format/receipt.ts (1s)",
        "more": "1 edit"
      },
      {
        "icon": "💻",
        "tool": "shell(bash) | command=",
        "on": "bun test receipt",
        "out": "bun test v1.4.5 (a7733435c)… (+6 lines) (1s)"
      }
    ],
    "recap": "Receipts show the shop's own day now. …",
    "foot": "Stacked for 19s · done 6:43 AM"
  },
  {
    "ask": "Make the price import skip empty rows.",
    "steps": [
      {
        "icon": "📖",
        "tool": "",
        "on": "Read 2 files (ctrl+o to expand)"
      },
      {
        "icon": "🖊",
        "tool": "edit_file | file_path=",
        "on": "src/import/prices.ts",
        "out": "Added 1 line (1s)",
        "more": "1 edit"
      },
      {
        "icon": "💻",
        "tool": "shell(bash) | command=",
        "on": "bun test prices",
        "out": "bun test v1.4.5 (a7733435c)… (+6 lines) (1s)"
      }
    ],
    "recap": "The import skips empty rows now, the one at the end of the file included. A new test covers both.",
    "foot": "Stacked for 18s · done 6:43 AM"
  }
];
