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

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Finished tickets, latest first. The server lists one for only 15 minutes, so
 * the tablet keeps it for a day: past that, one taken back would not show anyway.
 */
export function keepFinished(saved: KitchenTicket[], tickets: KitchenTicket[], now: number) {
  const listed = new Set(tickets.map((ticket) => ticket.id));
  return [...tickets, ...saved.filter((ticket) => !listed.has(ticket.id))]
    .filter((ticket) => ticket.doneAt && now - Date.parse(ticket.createdAt) < DAY_MS)
    .sort((a, b) => Date.parse(b.doneAt!) - Date.parse(a.doneAt!));
}

/** Takes a ticket back for only these lines: every other line counts as cooked. */
export const strikeOthers = (struck: string[], ticket: Dishes, missing: number[]) => [
  ...struck.filter((key) => !ticket.items.some((_, index) => key === strikeKey(ticket.id, index))),
  ...ticket.items.flatMap((_, index) =>
    missing.includes(index) ? [] : [strikeKey(ticket.id, index)],
  ),
];

/** How many of a line are missing, by strikeKey, where that is not all of it. */
export type Short = Record<string, number>;

/** Notes the missing amounts of a ticket taken back; ones for tickets long gone are dropped. */
export function shortWith(
  short: Short,
  ticket: Dishes,
  missing: Record<number, number>,
  known: Pick<KitchenTicket, "id">[],
): Short {
  const others = keepStruck(
    Object.keys(short),
    known.filter((other) => other.id !== ticket.id),
  );
  return Object.fromEntries([
    ...others.map((key) => [key, short[key]] as const),
    ...ticket.items.flatMap((item, index) =>
      missing[index] < item.qty ? [[strikeKey(ticket.id, index), missing[index]] as const] : [],
    ),
  ]);
}

/** Whether a ticket to cook has come in that was not on the list before. */
export const hasArrival = (known: Set<string>, tickets: KitchenTicket[]) =>
  tickets.some((ticket) => !ticket.doneAt && !known.has(ticket.id));

/** What is left to make per dish: struck-off lines are already cooked. */
export function dishTotals(tickets: Dishes[], struck: string[], short: Short = {}) {
  const totals = new Map<string, number>();
  for (const ticket of tickets)
    ticket.items.forEach((item, index) => {
      if (struck.includes(strikeKey(ticket.id, index))) return;
      const name = item.name.trim();
      totals.set(name, (totals.get(name) ?? 0) + (short[strikeKey(ticket.id, index)] ?? item.qty));
    });
  return [...totals].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty);
}

/**
 * Rows read left to right, oldest first, and every ticket in a row starts at
 * the same height. One added at the end moves nothing.
 */
export function placeTickets(heights: number[], columns: number, gap: number) {
  const spots: { column: number; top: number }[] = [];
  let top = 0;
  for (let start = 0; start < heights.length; start += columns) {
    const line = heights.slice(start, start + columns);
    line.forEach((_, column) => spots.push({ column, top }));
    top += Math.max(...line) + gap;
  }
  return { spots, height: Math.max(0, top - gap) };
}
