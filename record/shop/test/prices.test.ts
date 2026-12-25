import { expect, test } from "bun:test";
import { readPrices } from "../src/import/prices";

test("reads one price from each line", () => {
  expect(readPrices("sku,price\ntea,4.5\nmug,12")).toEqual([
    { sku: "tea", price: 4.5 },
    { sku: "mug", price: 12 },
  ]);
});
