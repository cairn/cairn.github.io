/* One job from first words to checked result. What stands under each title is in frames.ts: a recorded run of Cairn on a small shop with this bug. The words here follow that run.
   How it was recorded: record/ at the root of the repository. */
export type Stop = { name: string; title: string; note: string; /** what the stone says when the stop is behind him */ past: string };

export const JOB: Stop[] = [
  { name: "Ask", title: "Say it in plain words.", note: "Paste up to four images, if your model can see them.", past: "A $50 order pays for shipping." },
  { name: "Plan", title: "See the plan first.", note: "Shift+Tab switches to plan mode and back. Nothing is written until you approve.", past: "The plan is approved." },
  { name: "Read", title: "It finds the line.", note: "It searches your project and reads the code before it changes any.", past: "It read src/cart/shipping.ts." },
  { name: "Edit", title: "The test comes first.", note: "Several edits in one go land together or not at all. Every write is checked after it lands.", past: "It wrote a test for $50." },
  { name: "Test", title: "The test fails. It fixes the line.", note: "It runs your own tests, reads what failed, and works on it until they pass.", past: "All 6 tests pass." },
  { name: "Done", title: "Done, and checked.", note: "A finished turn shows how long it took, and can add a short recap and a next step.", past: "" },
];
