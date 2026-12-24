import { expect, test } from "bun:test";
import { exportCsv, page } from "../src/export/orders";
import type { Order } from "../src/orders/orders";

const order = (id: string, placedAt: number): Order => ({ id, placedAt, total: 20 });

test("an export has a header and one line for each order", () => {
  const csv = exportCsv([order("1", 100), order("2", 101)]);
  expect(csv).toBe("id,placedAt,total\n1,100,20\n2,101,20");
});

test("orders come out oldest first", () => {
  const { rows } = page([order("2", 101), order("1", 100)], null);
  expect(rows.map((row) => row.id)).toEqual(["1", "2"]);
});

test("a long export goes on with the next page", () => {
  const orders = [order("1", 100), order("2", 101), order("3", 102)];
  expect(exportCsv(orders, 2).split("\n")).toHaveLength(4);
});
