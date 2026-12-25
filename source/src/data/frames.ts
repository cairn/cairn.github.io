/* Written by record/draw.ts: do not edit. A run of Cairn (the development build of 22 December 2026, newer than 0.5.0), recorded on 25 December 2026 and copied cell by cell, from the first word to the last.
   The project is small and was made for this, but its bug, the edits and what the tests printed are real. No provider was connected: Claude answered Cairn's requests over a local address. */
export type Tone = "ink" | "strong" | "dim" | "faint" | "rule" | "ok" | "bad" | "clay" | "mode" | "link" | "you" | "cut" | "add" | "chip" | "word" | "num" | "name" | "str";
export type Cells = [Tone, string][];

/** how many cells a row has: in a wide panel, in a slim one */
export const COLS = { step: [64, 44], term: [100, 46] } as const;

/** for each stop its blocks, and for each block its rows */
export const WIDE: Cells[][][] = [
  [
    [
      [["you"," A $50 order still pays for shipping. It should be free from    "]],
      [["you","$50 up. Write a failing test first, then fix it.                "]],
    ],
  ],
  [
    [
      [["ok","●  "], ["dim","Searched 1 pattern, read 2 files"], ["faint"," (ctrl+o to expand)"]],
    ],
    [
      [],
      [["ink","● "], ["strong","Goal:"], ["ink"," a $50 order ships free. The check says total > 50, so "]],
      [["ink"," exactly $50 falls through to $5."]],
    ],
    [
      [],
      [["ink"," 1. test/shipping.test.ts: add a test for a $50 order. It "]],
      [["ink","    fails today."]],
    ],
    [
      [["ink"," 2. src/cart/shipping.ts: change total > 50 to total >= 50."]],
    ],
    [
      [["ink"," 3. "], ["strong","Verify:"], ["ink"," run the shipping tests after each step, then all "]],
      [["ink","    tests."]],
    ],
    [
      [],
      [["ink"," "], ["strong","Risk:"], ["ink"," low. Only an order of exactly $50 changes, and nothing "]],
      [["ink"," else calls shipping."]],
    ],
    [
      [],
      [["ok"," ⣠⣦⡀"], ["dim"," Stacked for 5s · done 8:24 AM"]],
    ],
    [
      [],
      [["clay","Plan approval required"], ["dim"," | "], ["clay","/plan approve"], ["dim"," | "], ["clay","reply to revise"], ["dim"," | "]],
      [["clay","/artifact"], ["dim"," | "], ["clay","/plan cancel"]],
    ],
  ],
  [
    [
      [["you"," Approved implementation plan. Beginning execution...           "]],
    ],
    [
      [],
      [["ok","●  "], ["dim","read_file | file_path="], ["link","src/cart"], ["dim","… → src/cart/shipping.ts:3 (sh…"]],
    ],
    [
      [],
      [["ink","● Line 3 lets an order through only when it is over $50, so "]],
      [["ink"," exactly $50 still pays:"]],
    ],
    [
      [],
      [["faint"," ╭─ "], ["dim","ts"], ["faint"," ─────────────────────────────────────────────────"], ["chip"," copy "], ["faint","╮"]],
      [["ink"," "], ["faint","│ "], ["ink","if (total > 50) return 0;"], ["ink","                                  "], ["faint","│"]],
      [["faint"," ╰────────────────────────────────────────────────────────────╯"]],
    ],
  ],
  [
    [
      [["ink"," First, a test that shows it."]],
    ],
    [
      [["ok","●  "], ["dim","edit_file | file_path="], ["link","test/shipping.tes"], ["dim","… → Added 4 lines (1s)"]],
    ],
    [
      [["faint"," ╭─ "], ["dim","diff"], ["faint"," ─────────────────────────────────────────────────────╮"]],
      [["ink"," "], ["faint","│ "], ["dim"," 8  test(\"a large order ships free\", () => {               "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["dim"," 9    expect(shipping(80)).toBe(0);                        "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["dim","10  });                                                    "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","11+                                                        "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","12+ test(\"a $50 order ships free\", () => {                 "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","13+   expect(shipping(50)).toBe(0);                        "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","14+ });                                                    "], ["faint","│"]],
      [["faint"," ╰────────────────────────────────────────────────────────────╯"]],
    ],
  ],
  [
    [
      [["bad","✗  "], ["dim","shell(bash) | command=bun tes… → Error: exit code 1 bun… (1s)"]],
    ],
    [
      [],
      [["ink","● The new test fails as it should: it expects 0 and gets 5. Now"]],
      [["ink"," the fix."]],
    ],
    [
      [["ok","●  "], ["dim","edit_file | file_path="], ["link","src/ca"], ["dim","… → Added 1 line, removed 1… (1s)"]],
    ],
    [
      [["faint"," ╭─ "], ["dim","diff"], ["faint"," ─────────────────────────────────────────────────────╮"]],
      [["ink"," "], ["faint","│ "], ["cut","3-   if (total > 50) return 0;                             "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","3+   if (total >= 50) return 0;                            "], ["faint","│"]],
      [["faint"," ╰────────────────────────────────────────────────────────────╯"]],
    ],
    [
      [["ok","●  "], ["dim","Ran 2 shell commands"], ["faint"," (ctrl+o to expand)"]],
    ],
  ],
  [
    [
      [["ink","● A $50 order ships free now. One character was missing in "]],
      [["ink"," src/cart/shipping.ts: > is now >=. The new test failed before"]],
      [["ink"," the fix, and all 6 tests pass after it."]],
    ],
    [
      [],
      [["ok"," ⣠⣦⡀"], ["dim"," Settled for 8s · done 8:24 AM"]],
    ],
    [
      [],
      [["rule","────────────────────────────────────────────────────────────────"]],
      [["ink","> "]],
      [["rule","────────────────────────────────────────────────────────────────"]],
      [["faint","  "], ["mode","∞ auto mode on"], ["faint"," (shift+tab to cycle) · llama/claude"]],
    ],
  ],
];

export const SLIM: Cells[][][] = [
  [
    [
      [["you"," A $50 order still pays for shipping. It    "]],
      [["you","should be free from $50 up. Write a failing "]],
      [["you","test first, then fix it.                    "]],
    ],
  ],
  [
    [
      [["ok","●  "], ["dim","Searched 1 pattern, read 2 files"]],
    ],
    [
      [],
      [["ink","● "], ["strong","Goal:"], ["ink"," a $50 order ships free. The check "]],
      [["ink"," says total > 50, so exactly $50 falls "]],
      [["ink"," through to $5."]],
    ],
    [
      [],
      [["ink"," 1. test/shipping.test.ts: add a test for "]],
      [["ink","    a $50 order. It fails today."]],
    ],
    [
      [["ink"," 2. src/cart/shipping.ts: change total > "]],
      [["ink","    50 to total >= 50."]],
    ],
    [
      [["ink"," 3. "], ["strong","Verify:"], ["ink"," run the shipping tests after "]],
      [["ink","    each step, then all tests."]],
    ],
    [
      [],
      [["ink"," "], ["strong","Risk:"], ["ink"," low. Only an order of exactly $50 "]],
      [["ink"," changes, and nothing else calls shipping."]],
    ],
    [
      [],
      [["ok"," ⣠⣦⡀"], ["dim"," Stacked for 5s · done 8:24 AM"]],
    ],
    [
      [],
      [["clay","Plan approval required"], ["dim"," | "], ["clay","/plan approve"], ["dim"," | "]],
      [["clay","reply to revise"], ["dim"," | "], ["clay","/artifact"], ["dim"," | "], ["clay","/plan cancel"]],
    ],
  ],
  [
    [
      [["you"," Approved implementation plan. Beginning    "]],
      [["you","execution...                                "]],
    ],
    [
      [],
      [["ok","●  "], ["dim","read_file | file_path=… → src/cart/shipp…"]],
    ],
    [
      [],
      [["ink","● Line 3 lets an order through only when it"]],
      [["ink"," is over $50, so exactly $50 still pays:"]],
    ],
    [
      [],
      [["faint"," ╭─ "], ["dim","ts"], ["faint"," ─────────────────────────────"], ["chip"," copy "], ["faint","╮"]],
      [["ink"," "], ["faint","│ "], ["ink","if (total > 50) return 0;"], ["ink","              "], ["faint","│"]],
      [["faint"," ╰────────────────────────────────────────╯"]],
    ],
  ],
  [
    [
      [["ink"," First, a test that shows it."]],
    ],
    [
      [["ok","●  "], ["dim","edit_file | file_pat… → Added 4 lin… (1s)"]],
    ],
    [
      [["faint"," ╭─ "], ["dim","diff"], ["faint"," ─────────────────────────────────╮"]],
      [["ink"," "], ["faint","│ "], ["dim"," 8  test(\"a large order ships free\", ()"], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["dim","    => {                               "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["dim"," 9    expect(shipping(80)).toBe(0);    "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["dim","10  });                                "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","11+                                    "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","12+ test(\"a $50 order ships free\", ()  "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["ink","  "], ["add","+ => {                               "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","13+   expect(shipping(50)).toBe(0);    "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","14+ });                                "], ["faint","│"]],
      [["faint"," ╰────────────────────────────────────────╯"]],
    ],
  ],
  [
    [
      [["bad","✗  "], ["dim","shell(bash) | command… → Error: exi… (1s)"]],
    ],
    [
      [],
      [["ink","● The new test fails as it should: it "]],
      [["ink"," expects 0 and gets 5. Now the fix."]],
    ],
    [
      [["ok","●  "], ["dim","edit_file | file_pat… → Added 1 lin… (1s)"]],
    ],
    [
      [["faint"," ╭─ "], ["dim","diff"], ["faint"," ─────────────────────────────────╮"]],
      [["ink"," "], ["faint","│ "], ["cut","3-   if (total > 50) return 0;         "], ["faint","│"]],
      [["ink"," "], ["faint","│ "], ["add","3+   if (total >= 50) return 0;        "], ["faint","│"]],
      [["faint"," ╰────────────────────────────────────────╯"]],
    ],
    [
      [["ok","●  "], ["dim","Ran 2 shell commands"], ["faint"," (ctrl+o to expand)"]],
    ],
  ],
  [
    [
      [["ink","● A $50 order ships free now. One character"]],
      [["ink"," was missing in src/cart/shipping.ts: > is"]],
      [["ink"," now >=. The new test failed before the "]],
      [["ink"," fix, and all 6 tests pass after it."]],
    ],
    [
      [],
      [["ok"," ⣠⣦⡀"], ["dim"," Settled for 8s · done 8:24 AM"]],
    ],
    [
      [],
      [["rule","────────────────────────────────────────────"]],
      [["ink","> "]],
      [["rule","────────────────────────────────────────────"]],
      [["faint","  "], ["mode","∞ auto mode on"], ["faint"," (shift+tab to cycle)"]],
    ],
  ],
];

/** the last rows of the whole session, as they stand in the window when the job is done */
export const TERM: { wide: Cells[]; slim: Cells[] } = { wide: [
  [["bad","✗  "], ["dim","shell(bash) | command=bun test shipping → Error: exit code 1 bun test v1.4.5 (a7733435c) --… (1s)"]],
  [],
  [["ink","● The new test fails as it should: it expects 0 and gets 5. Now the fix."]],
  [["ok","●  "], ["dim","edit_file | file_path="], ["link","src/cart/shipping.ts"], ["dim"," → Added 1 line, removed 1 line (1s)"]],
  [["faint"," ╭─ "], ["dim","diff"], ["faint"," ─────────────────────────────────────────────────────────────────────────────────────────╮"]],
  [["ink"," "], ["faint","│ "], ["cut","3-   if (total > 50) return 0;                                                                 "], ["faint","│"]],
  [["ink"," "], ["faint","│ "], ["add","3+   if (total >= 50) return 0;                                                                "], ["faint","│"]],
  [["faint"," ╰────────────────────────────────────────────────────────────────────────────────────────────────╯"]],
  [["ok","●  "], ["dim","Ran 2 shell commands"], ["faint"," (ctrl+o to expand)"]],
  [],
  [["ink","● A $50 order ships free now. One character was missing in src/cart/shipping.ts: > is now >=. The "]],
  [["ink"," new test failed before the fix, and all 6 tests pass after it."]],
  [],
  [["ok"," ⣠⣦⡀"], ["dim"," Settled for 8s · done 8:24 AM"]],
  [],
  [["rule","────────────────────────────────────────────────────────────────────────────────────────────────────"]],
  [["ink","> "]],
  [["rule","────────────────────────────────────────────────────────────────────────────────────────────────────"]],
  [["faint","  "], ["mode","∞ auto mode on"], ["faint"," (shift+tab to cycle) · llama/claude"]],
], slim: [
  [["bad","✗  "], ["dim","shell(bash) | command=… → Error: exit… (1s)"]],
  [],
  [["ink","● The new test fails as it should: it expects"]],
  [["ink"," 0 and gets 5. Now the fix."]],
  [["ok","●  "], ["dim","edit_file | file_pat… → Added 1 line,… (1s)"]],
  [["faint"," ╭─ "], ["dim","diff"], ["faint"," ───────────────────────────────────╮"]],
  [["ink"," "], ["faint","│ "], ["cut","3-   if (total > 50) return 0;           "], ["faint","│"]],
  [["ink"," "], ["faint","│ "], ["add","3+   if (total >= 50) return 0;          "], ["faint","│"]],
  [["faint"," ╰──────────────────────────────────────────╯"]],
  [["ok","●  "], ["dim","Ran 2 shell commands"], ["faint"," (ctrl+o to expand)"]],
  [],
  [["ink","● A $50 order ships free now. One character "]],
  [["ink"," was missing in src/cart/shipping.ts: > is "]],
  [["ink"," now >=. The new test failed before the fix,"]],
  [["ink"," and all 6 tests pass after it."]],
  [],
  [["ok"," ⣠⣦⡀"], ["dim"," Settled for 8s · done 8:24 AM"]],
  [],
  [["rule","──────────────────────────────────────────────"]],
  [["ink","> "]],
  [["rule","──────────────────────────────────────────────"]],
  [["faint","  "], ["mode","∞ auto mode on"], ["faint"," (shift+tab to cycle)"]],
] };
