export type Order = {
  id: string;
  /** when the order came in, in whole seconds */
  placedAt: number;
  total: number;
};

/** What the dashboard shows: every order, newest first. */
export function dashboard(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => b.placedAt - a.placedAt);
}
