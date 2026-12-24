import type { Order } from "../orders/orders";

export type Page = {
  rows: Order[];
  /** the last order of this page, or null when there are no more */
  next: Order | null;
};

export const PAGE_SIZE = 100;

/** Oldest first, so that new orders never move an old page. */
const byTime = (a: Order, b: Order) => a.placedAt - b.placedAt;

/** The page that comes after the order `after`. */
export function page(orders: Order[], after: Order | null, size = PAGE_SIZE): Page {
  const sorted = [...orders].sort(byTime);
  const rest = after ? sorted.filter((order) => byTime(order, after) > 0) : sorted;
  const rows = rest.slice(0, size);
  return { rows, next: rest.length > size ? rows[rows.length - 1] : null };
}

/** The whole export, page by page. */
export function exportCsv(orders: Order[], size = PAGE_SIZE): string {
  const lines = ["id,placedAt,total"];
  let after: Order | null = null;
  do {
    const { rows, next } = page(orders, after, size);
    for (const row of rows) lines.push(`${row.id},${row.placedAt},${row.total}`);
    after = next;
  } while (after);
  return lines.join("\n");
}
