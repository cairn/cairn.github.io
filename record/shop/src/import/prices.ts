export type Price = { sku: string; price: number };

/** Reads a price list: a header, then one `sku,price` on each line. */
export function readPrices(csv: string): Price[] {
  return csv
    .split("\n")
    .slice(1)
    .map((line) => {
      const [sku, price] = line.split(",");
      return { sku, price: Number(price) };
    });
}
