import { expect, test } from "bun:test";
import { heading } from "../src/format/receipt";

test("a receipt starts with the shop and the day", () => {
  const shop = { name: "Baker Street", timeZone: "Europe/London" };
  expect(heading(shop, new Date("2026-03-09T12:00:00Z"))).toBe("Baker Street, 2026-03-09");
});
