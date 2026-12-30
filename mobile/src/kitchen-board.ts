import type { KitchenTicket } from "./kitchen";

// The kitchen screen's rules, without any drawing.
type Dishes = Pick<KitchenTicket, "id" | "items">;

export const minutesSince = (time: string, now: number) =>
  Math.max(0, Math.floor((now - Date.parse(time)) / 60000));

export type WaitLevel = "new" | "calm" | "slow" | "late";
export const waitLevel = (minutes: number): WaitLevel =>
  minutes >= 10 ? "late" : minutes >= 5 ? "slow" : minutes >= 1 ? "calm" : "new";

/** One line of one ticket. A sent ticket never changes, so its index is enough. */
export const strikeKey = (ticketId: string, index: number) => ticketId + ":" + index;

export function keepStruck(struck: string[], tickets: Pick<KitchenTicket, "id">[]) {
  const ids = new Set(tickets.map((ticket) => ticket.id));
  return struck.filter((key) => ids.has(key.slice(0, key.lastIndexOf(":"))));
}

/** What is left to make per dish: struck-off lines are already cooked. */
export function dishTotals(tickets: Dishes[], struck: string[]) {
  const totals = new Map<string, number>();
  for (const ticket of tickets)
    ticket.items.forEach((item, index) => {
      if (struck.includes(strikeKey(ticket.id, index))) return;
      const name = item.name.trim();
      totals.set(name, (totals.get(name) ?? 0) + item.qty);
    });
  return [...totals].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty);
}

/**
 * Each ticket goes under the shortest column, oldest first. So a ticket never
 * starts higher than an older one, and one added at the end moves nothing.
 */
export function packTickets(heights: number[], columns: number, gap: number) {
  const ends = Array.from({ length: columns }, () => 0);
  const spots = heights.map((height) => {
    const column = ends.indexOf(Math.min(...ends));
    const top = ends[column];
    ends[column] = top + height + gap;
    return { column, top };
  });
  return { spots, height: Math.max(0, Math.max(...ends) - gap) };
}
