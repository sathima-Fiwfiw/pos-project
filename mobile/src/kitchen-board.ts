import type { BoardTicket, KitchenItem, KitchenTicket } from "./kitchen";

// The kitchen screen's rules, without any drawing.
type Dishes = Pick<BoardTicket, "id" | "items" | "cancelled">;

// A notice is a ticket whose id says what it is. It is never finished: the board
// applies it to the tickets it is about, for as long as the server lists them.
export const CANCEL = "cancel-";
export const MOVE = "move-";
const ARROW = "→";
export const moveText = (from: string, to: string) => from + ARROW + to;
export const isNotice = (ticket: Pick<KitchenTicket, "id">) =>
  ticket.id.startsWith(CANCEL) || ticket.id.startsWith(MOVE);

const sameDish = (a: KitchenItem, b: KitchenItem) =>
  a.name.trim() === b.name.trim() && a.detail === b.detail;

/** Applies cancellations and table moves to the tickets they are about. */
export function applyNotices(all: KitchenTicket[]): BoardTicket[] {
  const time = (ticket: KitchenTicket) => Date.parse(ticket.createdAt);
  const tickets: BoardTicket[] = all.filter((ticket) => !isNotice(ticket)).map((t) => ({ ...t }));
  const newestFirst = [...tickets].sort((a, b) => time(b) - time(a));
  for (const notice of all.filter(isNotice).sort((a, b) => time(a) - time(b))) {
    const move = notice.id.startsWith(MOVE);
    const [from, to] = move ? notice.table.split(ARROW) : [notice.table];
    // Joined tables are "1+2", and either may have ordered before they were joined.
    const tables = from.split("+");
    const pool = notice.items.map((item) => ({ ...item }));
    const mine = newestFirst.filter(
      (ticket) =>
        time(ticket) <= time(notice) && ticket.table.split("+").some((t) => tables.includes(t)),
    );
    const touched = new Set<BoardTicket>();
    if (move) {
      // Matched by dish too, so an earlier party's tickets keep their table.
      for (const ticket of mine)
        ticket.items.forEach((item, index) => {
          let qty = item.qty - (ticket.cancelled?.[index] ?? 0);
          for (const moved of pool) {
            if (!qty || !moved.qty || !sameDish(moved, item)) continue;
            const used = Math.min(qty, moved.qty);
            moved.qty -= used;
            qty -= used;
            touched.add(ticket);
          }
        });
      for (const ticket of touched) {
        const stay = ticket.table.split("+").filter((t) => !tables.includes(t));
        ticket.movedFrom = ticket.table;
        ticket.table = [...stay, to].join("+");
      }
    } else {
      // What was already finished by then cannot be stopped. The same note is tried first.
      for (const exact of [true, false])
        for (const ticket of mine) {
          if (ticket.doneAt && Date.parse(ticket.doneAt) <= time(notice)) continue;
          ticket.items.forEach((item, index) => {
            for (const gone of pool) {
              if (!gone.qty || !sameDish(gone, item) || (exact && gone.note !== item.note))
                continue;
              const before = ticket.cancelled?.[index] ?? 0;
              const used = Math.min(gone.qty, item.qty - before);
              if (!used) continue;
              gone.qty -= used;
              ticket.cancelled = { ...ticket.cancelled, [index]: before + used };
              touched.add(ticket);
            }
          });
        }
    }
    for (const ticket of touched) ticket.notices = [...(ticket.notices ?? []), notice.id];
  }
  return tickets;
}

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

/** Units of a line still to make. What is missing counts from what was not cancelled. */
export const leftOf = (ticket: Dishes, index: number, short: Short = {}) =>
  Math.max(
    0,
    (short[strikeKey(ticket.id, index)] ?? ticket.items[index].qty) -
      (ticket.cancelled?.[index] ?? 0),
  );

/** The tables to look tickets up by. Joined tables are found under each of theirs. */
export const ticketTables = (tickets: Pick<KitchenTicket, "table">[]) =>
  [...new Set(tickets.flatMap((ticket) => ticket.table.split("+")))].sort(
    // The ones with no table come last.
    (a, b) => Number(!a) - Number(!b) || a.localeCompare(b, "th", { numeric: true }),
  );
export const atTable = (ticket: Pick<KitchenTicket, "table">, table: string) =>
  ticket.table.split("+").includes(table);

/** Follows on from a verb, as in "เสร็จเมื่อกี้". */
export function agoText(time: string, now: number) {
  const minutes = minutesSince(time, now);
  if (minutes < 1) return "เมื่อกี้";
  return minutes < 60 ? ` ${minutes} นาทีที่แล้ว` : ` ${Math.floor(minutes / 60)} ชม.ที่แล้ว`;
}

/** Whether nothing on a ticket is left to make: every line is struck off or cancelled. */
export const allMade = (ticket: Dishes, struck: string[], short: Short = {}) =>
  ticket.items.every(
    (_, index) => !leftOf(ticket, index, short) || struck.includes(strikeKey(ticket.id, index)),
  );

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
    ...ticket.items.flatMap((item, index) => {
      // Cancelled units are kept in, as leftOf takes them off again.
      const qty = missing[index] + (ticket.cancelled?.[index] ?? 0);
      return qty < item.qty ? [[strikeKey(ticket.id, index), qty] as const] : [];
    }),
  ]);
}

/** Whether a ticket to cook has come in that was not on the list before. */
export const hasArrival = (known: Set<string>, tickets: KitchenTicket[]) =>
  tickets.some((ticket) => !ticket.doneAt && !known.has(ticket.id));

/** Whether something still being cooked was cancelled or moved since. */
export const hasChange = (known: Set<string>, tickets: BoardTicket[]) =>
  tickets.some((ticket) => !ticket.doneAt && ticket.notices?.some((id) => !known.has(id)));

/** What is left to make per dish: struck-off lines are already cooked. */
export function dishTotals(tickets: Dishes[], struck: string[], short: Short = {}) {
  const totals = new Map<string, number>();
  for (const ticket of tickets)
    ticket.items.forEach((item, index) => {
      const left = leftOf(ticket, index, short);
      if (!left || struck.includes(strikeKey(ticket.id, index))) return;
      const name = item.name.trim();
      totals.set(name, (totals.get(name) ?? 0) + left);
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
