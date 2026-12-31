import type { Line, Order, Void } from "./model";

export type Bill = {
  items: Line[];
  discount: number;
  // Set on joined bills: what each table had, so the join can be undone.
  parts?: Record<string, Bill>;
  // Money already taken by splitting equally, and how far that split has got.
  paid?: number;
  split?: { people: number; done: number };
  // Ids of the share sales taken from this bill, so one can be voided.
  shares?: string[];
};
// One open bill per key: a table ("3"), joined tables ("1+2"),
// takeaway, or "" for a bill that has no table yet.
export type Book = { table: string; bills: Record<string, Bill> };

const unassigned = (key: string) => key === "" || key === "กลับบ้าน";
const sum = (items: Line[]) =>
  items.reduce((total, line) => total + line.qty * line.price, 0);

export const dueOf = (bill?: Bill) =>
  bill ? Math.max(0, sum(bill.items) - bill.discount - (bill.paid ?? 0)) : 0;

// Whole baht, so the first people carry any remainder.
export const shareOf = (bill: Bill | undefined, left: number) =>
  Math.ceil(dueOf(bill) / Math.max(1, left));

export const keyFor = (bills: Book["bills"], table: string) =>
  Object.keys(bills).find((key) => key.split("+").includes(table)) ?? table;

export const sameLine = (a: Line, b: Line) =>
  a.productId === b.productId &&
  a.price === b.price &&
  a.detail === b.detail &&
  a.note === b.note;

const withSent = (line: Line, qty: number, sent: number): Line => {
  const next: Line = { ...line, qty, sent: Math.min(qty, sent) };
  if (!next.sent) delete next.sent;
  return next;
};

// Units on the bill that have not been ordered yet.
const waiting = (line: Line) => Math.max(0, line.qty - (line.sent ?? 0));

export const waitingQty = (items: Line[]) =>
  items.reduce((total, line) => total + waiting(line), 0);

export const waitingLines = (items: Line[]) =>
  items.flatMap((line) => {
    const qty = waiting(line);
    return qty ? [withSent(line, qty, 0)] : [];
  });

/** Ordered lines with every unit counted as ordered. */
export const orderedLines = (items: Line[]) =>
  items.flatMap((line) => (line.sent ? [{ ...line, qty: line.sent }] : []));

/**
 * What the kitchen was asked for and is no longer wanted. The note is not
 * compared: it can be edited after ordering without changing the dish.
 */
export function cancelledLines(before: Line[], after: Line[]): Line[] {
  const dish = (line: Line) => [line.remoteId ?? line.productId, line.name, line.detail].join("|");
  const left = [...orderedLines(after)];
  // Lines with the same note are paired first, so the cancelled one keeps its own.
  const take = (line: Line, qty: number, same: (other: Line) => boolean) => {
    for (const [i, other] of left.entries()) {
      if (!qty || dish(other) !== dish(line) || !same(other)) continue;
      const used = Math.min(qty, other.qty);
      left[i] = { ...other, qty: other.qty - used };
      qty -= used;
    }
    return qty;
  };
  return orderedLines(before)
    .map((line) => ({ ...line, qty: take(line, line.qty, (other) => other.note === line.note) }))
    .map((line) => ({ ...line, qty: take(line, line.qty, () => true) }))
    .filter((line) => line.qty);
}

const UNPAID = "ยังไม่ชำระ";
export const unpaid = (order: Order) => order.method === UNPAID;

/**
 * Ordered dishes taken off a bill before it was paid, kept as a voided sale:
 * everything that counts sales or stock already leaves those out. The amount
 * is the menu price; the bill's discount stays with the bill.
 */
export const cancelledSale = (table: string, items: Line[], voided: Void): Order => ({
  id: "#" + voided.time,
  time: voided.time,
  table,
  items,
  total: sum(items),
  discount: 0,
  method: UNPAID,
  voided,
});

/** What the kitchen can stop making once a sale is voided. */
export function voidedLines(orders: Order[], book: Book, id: string): Line[] {
  const order = orders.find((o) => o.id === id);
  // Equal shares each list the whole bill, which stands while any other share does.
  if (
    !order ||
    openShare(book.bills, id) !== undefined ||
    orders.some((o) => o.id !== id && !o.voided && order.billId && o.billId === order.billId)
  )
    return [];
  return order.items;
}

// Orders everything waiting on the current bill.
export function markOrdered(book: Book): Book {
  const bill = book.bills[book.table];
  if (!bill) return book;
  const mark = (items: Line[]) =>
    items.map((line) => ({ ...line, sent: line.qty }));
  const next = { ...bill, items: mark(bill.items) };
  if (bill.parts)
    next.parts = Object.fromEntries(
      Object.entries(bill.parts).map(([table, part]) => [
        table,
        { ...part, items: mark(part.items) },
      ]),
    );
  return { ...book, bills: { ...book.bills, [book.table]: next } };
}

export function addLines(into: Line[], lines: Line[]) {
  const result = [...into];
  for (const line of lines) {
    const i = result.findIndex((v) => sameLine(v, line));
    if (i < 0) result.push(line);
    else
      result[i] = withSent(
        result[i],
        result[i].qty + line.qty,
        (result[i].sent ?? 0) + (line.sent ?? 0),
      );
  }
  return result;
}

export function updateBill(
  book: Book,
  change: Partial<Bill>,
  editedIndex?: number,
): Book {
  const current = book.bills[book.table];
  const next = {
    ...(current ?? { items: [], discount: 0 }),
    ...change,
  };
  if (current?.parts && change.items) {
    const parts = partitionItems(
      book.table,
      current,
      change.items,
      editedIndex,
    );
    for (const [table, part] of Object.entries(parts)) {
      part.discount = current.parts[table]?.discount ?? 0;
    }
    next.parts = parts;
    next.items = addLines([], change.items);
  }
  const bills = { ...book.bills };
  // Joined tables stay joined with nothing on the bill; see settleItems.
  if (next.items.length || (next.parts && !next.paid))
    bills[book.table] = {
      ...next,
      discount: Math.min(next.discount, sum(next.items)),
    };
  else delete bills[book.table];
  return { ...book, bills };
}

// What is left after paying for items. A bill paid in full closes, joined or not.
export function settleItems(book: Book, rest: Line[], discount: number): Book {
  if (rest.length) return updateBill(book, { items: rest, discount });
  const bills = { ...book.bills };
  delete bills[book.table];
  return { ...book, bills };
}

export function switchTable(book: Book, to: string): Book {
  const table = keyFor(book.bills, to);
  const from = book.bills[book.table];
  if (!from || table === book.table || !unassigned(book.table))
    return { ...book, table };
  const bills = { ...book.bills };
  const target = bills[table] ?? { items: [], discount: 0 };
  bills[table] = {
    ...from,
    ...target,
    items: addLines(target.items, from.items),
    discount: target.discount + from.discount,
  };
  const paid = (target.paid ?? 0) + (from.paid ?? 0);
  if (paid) bills[table].paid = paid;
  if (target.split && from.split)
    bills[table].split = {
      people: target.split.people + from.split.people,
      done: target.split.done + from.split.done,
    };
  const shares = [...(target.shares ?? []), ...(from.shares ?? [])];
  if (shares.length) bills[table].shares = shares;
  delete bills[book.table];
  return { table, bills };
}

// Moves a table's whole bill, joined or not, onto one free table.
export function moveTable(book: Book, from: string, to: string): Book {
  const key = keyFor(book.bills, from);
  const bill = book.bills[key];
  if (!bill?.items.length || unassigned(key) || book.bills[keyFor(book.bills, to)])
    return book;
  const bills = { ...book.bills, [to]: { ...bill } };
  // On one table there is no longer a join to undo.
  delete bills[to].parts;
  delete bills[key];
  return { table: book.table === key ? to : book.table, bills };
}

function partitionItems(
  key: string,
  bill: Bill,
  items = bill.items,
  editedIndex?: number,
) {
  const first = key.split("+")[0];
  const available = Object.entries(bill.parts ?? {}).map(([table, part]) => ({
    table,
    items: part.items.map((line) => ({ ...line })),
  }));
  const result: Record<string, Bill> = {};
  // Ordered units are handed out once, not copied to every table.
  const ordered = new Map<Line, number>();
  const give = (table: string, line: Line, qty: number) => {
    const left = ordered.get(line) ?? line.sent ?? 0;
    ordered.set(line, left - Math.min(left, qty));
    result[table] ??= { items: [], discount: 0 };
    result[table].items = addLines(result[table].items, [
      withSent(line, qty, left),
    ]);
  };
  for (const [index, line] of items.entries()) {
    // Use the pre-edit row to find ownership. Extra units belong to the first table.
    const original = (index === editedIndex ? bill.items[index] : line) ?? line;
    let owned = Math.min(line.qty, original.qty);
    let left = line.qty;
    for (const part of available) {
      for (const previous of part.items) {
        if (!owned || !sameLine(previous, original)) continue;
        const qty = Math.min(owned, previous.qty);
        if (qty) give(part.table, line, qty);
        previous.qty -= qty;
        owned -= qty;
        left -= qty;
      }
    }
    if (left) give(first, line, left);
  }
  return result;
}

// Restore each table's items and original discounts before sharing any remainder.
function separate(key: string, bill: Bill) {
  const result = partitionItems(key, bill);
  let discount = bill.discount;
  for (const [table, part] of Object.entries(result)) {
    const off = Math.min(
      discount,
      bill.parts?.[table]?.discount ?? 0,
      sum(part.items),
    );
    part.discount = off;
    discount -= off;
  }
  for (const part of Object.values(result)) {
    if (!discount) break;
    const off = Math.min(discount, sum(part.items) - part.discount);
    part.discount += off;
    discount -= off;
  }
  return result;
}

export function mergeTables(book: Book, tables: string[]): Book {
  const keys = [...new Set(tables.map((t) => keyFor(book.bills, t)))];
  const table = keys
    .flatMap((key) => key.split("+"))
    .sort((a, b) => Number(a) - Number(b))
    .join("+");
  // Empty tables may be joined, for a group that has just sat down. Money
  // already taken belongs to one bill; it cannot be re-divided.
  if (keys.length < 2 || keys.some((key) => book.bills[key]?.paid))
    return book;
  const bills = { ...book.bills };
  const parts: Record<string, Bill> = {};
  for (const key of keys) {
    const bill = bills[key] ?? { items: [], discount: 0 };
    Object.assign(
      parts,
      key.includes("+") ? separate(key, bill) : { [key]: bill },
    );
    delete bills[key];
  }
  let items: Line[] = [];
  let discount = 0;
  // Table numbers are integer keys, so these come out in ascending order.
  for (const part of Object.values(parts)) {
    items = addLines(items, part.items);
    discount += part.discount;
  }
  bills[table] = { items, discount, parts };
  return { table, bills };
}

export function unmergeTables(book: Book, key: string): Book {
  const bill = book.bills[key];
  if (!bill || bill.paid) return book;
  const bills = { ...book.bills, ...separate(key, bill) };
  delete bills[key];
  return {
    bills,
    table: book.table === key ? key.split("+")[0] : book.table,
  };
}

// Records one person's share; `left` counts the people still to pay,
// including this one. The bill closes once nothing is owed.
export function payShare(
  book: Book,
  amount: number,
  left: number,
  orderId?: string,
): Book {
  const bill = book.bills[book.table];
  if (!bill) return book;
  const done = bill.split?.done ?? 0;
  const next = {
    ...bill,
    paid: (bill.paid ?? 0) + amount,
    split: { people: done + left, done: done + 1 },
  };
  if (orderId) next.shares = [...(bill.shares ?? []), orderId];
  const bills = { ...book.bills, [book.table]: next };
  if (dueOf(next)) return { ...book, bills };
  delete bills[book.table];
  return { table: "", bills };
}

// Paying part of a bill takes the same part of its discount, in whole baht.
// The last payment takes whatever is left, so nothing is lost to rounding.
export function discountNow(discount: number, paid: Line[], rest: Line[]) {
  if (!rest.length) return discount;
  const now = sum(paid);
  const later = sum(rest);
  const part = Math.round((discount * now) / (now + later || 1));
  // Neither side can be discounted below zero.
  return Math.min(now, Math.max(part, discount - later));
}

// picks[i] is how many of items[i] are being paid now.
export function takeLines(items: Line[], picks: number[]) {
  const paid: Line[] = [];
  const rest: Line[] = [];
  items.forEach((line, i) => {
    const qty = Math.max(0, Math.min(line.qty, picks[i] ?? 0));
    const sent = line.sent ?? 0;
    // What is paid for first is what has been ordered.
    if (qty) paid.push(withSent(line, qty, sent));
    if (qty < line.qty)
      rest.push(withSent(line, line.qty - qty, Math.max(0, sent - qty)));
  });
  return { paid, rest };
}

// The id a new sale shares with the earlier shares of its bill. Undefined for a
// bill part-paid before sales carried one, so the server keeps the old rule.
export function billIdFor(
  bill: Bill | undefined,
  orders: Order[],
  saleId: string,
) {
  const first = bill?.shares?.[0];
  if (first) return orders.find((o) => o.id === first)?.billId;
  return bill?.paid ? undefined : saleId;
}

// The open bill a share sale was taken from, if it has not closed since.
export const openShare = (bills: Book["bills"], orderId: string) =>
  Object.keys(bills).find((key) => bills[key].shares?.includes(orderId));

// A share taken before shares were linked to their bill: some open bill still
// holds its money, but which one is unknown, so voiding would leave it paid.
export function voidBlocked(
  orders: Order[],
  bills: Book["bills"],
  order: Order,
) {
  if (!order.share || openShare(bills, order.id) !== undefined) return false;
  return Object.values(bills).some((bill) => {
    const linked = orders
      .filter((o) => bill.shares?.includes(o.id))
      .reduce((total, o) => total + o.total, 0);
    return (bill.paid ?? 0) > linked;
  });
}

function releaseShare(book: Book, order: Order): Book {
  const key = openShare(book.bills, order.id);
  if (key === undefined) return book;
  const bill = { ...book.bills[key] };
  bill.paid = (bill.paid ?? 0) - order.total;
  bill.shares = bill.shares!.filter((id) => id !== order.id);
  if (bill.split) bill.split = { ...bill.split, done: bill.split.done - 1 };
  if (bill.paid <= 0) delete bill.paid;
  if (!bill.shares.length) delete bill.shares;
  if (!bill.split?.done) delete bill.split;
  return { ...book, bills: { ...book.bills, [key]: bill } };
}

// Marks a sale voided; the record stays. A share of a bill that is still open
// is owed again. Returns what it was given if there is nothing to do.
export function voidSale(
  orders: Order[],
  book: Book,
  id: string,
  voided: Void,
) {
  const order = orders.find((o) => o.id === id);
  if (
    !order ||
    order.voided ||
    !voided.reason.trim() ||
    voidBlocked(orders, book.bills, order)
  )
    return { orders, book };
  return {
    orders: orders.map((o) => (o === order ? { ...o, voided } : o)),
    book: releaseShare(book, order),
  };
}

// One day's history. Voided sales are listed but not counted.
export function daySales(orders: Order[], now: Date) {
  const day = now.toDateString();
  const list = orders.filter((o) => new Date(o.time).toDateString() === day);
  const counted = list.filter((o) => !o.voided);
  const cancelled = list.filter(unpaid);
  const methods = new Map<string, number>();
  for (const o of counted) methods.set(o.method, (methods.get(o.method) ?? 0) + o.total);
  return {
    list,
    count: counted.length,
    voided: list.length - counted.length - cancelled.length,
    cancelled: cancelled.length,
    cancelledTotal: cancelled.reduce((total, o) => total + o.total, 0),
    total: counted.reduce((total, o) => total + o.total, 0),
    // What each way of paying brought in, largest first.
    methods: [...methods].sort((a, b) => b[1] - a[1]),
  };
}

const qtyOf = (items: Line[], productId: number) =>
  items.reduce(
    (total, line) => total + (line.productId === productId ? line.qty : 0),
    0,
  );

// A sold-out product may stay on a bill or shrink, never grow.
export const canChange = (before: Line[], after: Line[], soldOut: number[]) =>
  soldOut.every((id) => qtyOf(after, id) <= qtyOf(before, id));

export const toggleSoldOut = (soldOut: number[], id: number) =>
  soldOut.includes(id) ? soldOut.filter((v) => v !== id) : [...soldOut, id];

// Bills that still have something to collect; the shop cannot close while any exist.
export const openBillKeys = (book: Book) =>
  Object.keys(book.bills).filter((key) => book.bills[key].items.length > 0);
