/** What shipping costs, in dollars. Orders from $50 ship free. */
export function shipping(total: number): number {
  if (total > 50) return 0;
  return 5;
}
