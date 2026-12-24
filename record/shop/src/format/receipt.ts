export type Shop = { name: string; timeZone: string };

/** 2026-03-09 */
const day = (at: Date) => at.toISOString().slice(0, 10);

/** The first line of a receipt: "Queen Street, 2026-03-09". */
export function heading(shop: Shop, at: Date): string {
  return `${shop.name}, ${day(at)}`;
}
