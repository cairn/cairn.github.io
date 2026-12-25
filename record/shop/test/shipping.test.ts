import { expect, test } from "bun:test";
import { shipping } from "../src/cart/shipping";

test("a small order pays for shipping", () => {
  expect(shipping(20)).toBe(5);
});

test("a large order ships free", () => {
  expect(shipping(80)).toBe(0);
});
