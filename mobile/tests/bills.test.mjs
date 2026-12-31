// Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cancelledLines,
  cancelledSale,
  voidedLines,
  keyFor,
  updateBill,
  switchTable,
  mergeTables,
  takeLines,
  unmergeTables,
  dueOf,
  shareOf,
  payShare,
  billIdFor,
  moveTable,
  voidSale,
  openShare,
  voidBlocked,
  daySales,
  canChange,
  toggleSoldOut,
  openBillKeys,
} from "../src/bills.ts";

const line = (productId, qty, note = "") => ({
  productId,
  name: "p" + productId,
  price: 50,
  qty,
  detail: "",
  options: [],
  note,
});
const book = (table, bills) => ({ table, bills });
const bill = (items, discount = 0) => ({ items, discount });

test("joining tables keeps separate prices for the same customized item", () => {
  const special = { ...line(0, 1), detail: "พิเศษ", price: 60 };
  const joined = mergeTables(book("1", {
    "1": bill([special]),
    "2": bill([{ ...special, price: 70 }]),
  }), ["1", "2"]);
  assert.equal(dueOf(joined.bills["1+2"]), 130);
  assert.equal(joined.bills["1+2"].items.length, 2);
});

test("each table keeps its own bill", () => {
  let b = switchTable(book("", {}), "1");
  b = updateBill(b, { items: [line(0, 1)] });
  b = switchTable(b, "2");
  assert.equal(b.bills["2"], undefined);
  assert.equal(switchTable(b, "1").bills["1"].items.length, 1);
});

test("a quick add of the same dish leaves only the new units waiting", async () => {
  const { addLines, waitingQty } = await import("../src/bills.ts");
  const previous = { ...line(1, 2), sent: 2 };
  const result = addLines([previous], [line(1, 1)]);
  assert.deepEqual(result, [{ ...previous, qty: 3 }]);
  assert.equal(waitingQty(result), 1);
  assert.equal(previous.qty, 2);
});

test("review shows only unsent portions with their options and notes, without changing the bill", async () => {
  const { waitingLines, waitingQty, markOrdered } = await import("../src/bills.ts");
  const special = { ...line(1, 3, "ไม่ใส่ผัก"), detail: "เส้นเล็ก", options: ["เส้นเล็ก"], price: 65 };
  const items = [{ ...line(0, 2), sent: 2 }, { ...special, sent: 2 }, line(1, 2)];
  const current = book("2", { 2: bill(items, 10) });
  const before = structuredClone(current);
  const review = waitingLines(items);
  assert.deepEqual(review, [{ ...special, qty: 1 }, line(1, 2)]);
  assert.equal(waitingQty(review), waitingQty(items));
  assert.deepEqual(current, before);
  assert.deepEqual(waitingLines(markOrdered(current).bills["2"].items), []);
});

test("a bill without a table follows to the chosen table and adds up", () => {
  const b = switchTable(
    book("", { "": bill([line(0, 1)]), 1: bill([line(0, 2)]) }),
    "1",
  );
  assert.deepEqual(b.bills, { 1: bill([line(0, 3)]) });
});

test("emptied bills are dropped and discount never exceeds the subtotal", () => {
  const start = book("1", { 1: bill([line(0, 2)], 80) });
  assert.equal(
    updateBill(start, { items: [line(0, 1)] }).bills["1"].discount,
    50,
  );
  assert.deepEqual(updateBill(start, { items: [] }).bills, {});
});

test("merging tables makes one bill that both tables open", () => {
  const b = mergeTables(
    book("", {
      2: bill([line(0, 1)], 5),
      1: bill([line(0, 1), line(1, 1)], 10),
    }),
    ["2", "1"],
  );
  assert.equal(b.table, "1+2");
  assert.deepEqual(Object.keys(b.bills), ["1+2"]);
  assert.deepEqual(b.bills["1+2"].items, [line(0, 2), line(1, 1)]);
  assert.equal(b.bills["1+2"].discount, 15);
  assert.equal(keyFor(b.bills, "2"), "1+2");
  assert.equal(switchTable(b, "1").table, "1+2");
});

test("merging into an existing group keeps every table", () => {
  const b = mergeTables(
    book("", { "1+2": bill([line(0, 1)]), 10: bill([line(1, 1)]) }),
    ["10", "2"],
  );
  assert.deepEqual(Object.keys(b.bills), ["1+2+10"]);
});

test("splitting takes the picked quantities and leaves the rest", () => {
  const { paid, rest } = takeLines(
    [line(0, 3), line(1, 1), line(2, 1)],
    [1, 1, 0],
  );
  assert.deepEqual(paid, [line(0, 1), line(1, 1)]);
  assert.deepEqual(rest, [line(0, 2), line(2, 1)]);
});

const two = () =>
  book("", {
    1: bill([line(0, 2)], 10),
    2: bill([line(0, 1), line(1, 1)]),
  });

test("cancelling a merge gives each table its own items back", () => {
  const b = unmergeTables(mergeTables(two(), ["1", "2"]), "1+2");
  assert.deepEqual(b.bills, two().bills);
  assert.equal(b.table, "1");
});

test("a joined discount spills across tables without changing the amount owed", () => {
  const start = book("1", {
    1: bill([line(0, 2)]),
    2: bill([line(1, 2)]),
    3: bill([line(2, 2)]),
  });
  const joined = updateBill(mergeTables(start, ["1", "2"]), { discount: 150 });
  const separated = unmergeTables(joined, "1+2");
  assert.equal(separated.bills["1"].discount, 100);
  assert.equal(separated.bills["2"].discount, 50);
  assert.equal(dueOf(separated.bills["1"]) + dueOf(separated.bills["2"]), 50);
  assert.equal(dueOf(mergeTables(joined, ["1", "3"]).bills["1+2+3"]), 150);
});

test("editing a joined row keeps its units on their original tables", () => {
  const joined = mergeTables(two(), ["1", "2"]);
  const withNote = line(1, 1, "no onions");
  const noted = updateBill(joined, { items: [line(0, 3), withNote] }, 1);
  const special = { ...withNote, detail: "special", price: 60, qty: 2 };
  const edited = updateBill(noted, { items: [line(0, 3), special] }, 1);
  const separated = unmergeTables(edited, "1+2");
  assert.deepEqual(separated.bills["1"].items, [line(0, 2), { ...special, qty: 1 }]);
  assert.deepEqual(separated.bills["2"].items, [line(0, 1), { ...special, qty: 1 }]);
});

test("editing a shared row retains its ownership even when it matches another row", () => {
  const start = book("1", {
    1: bill([line(0, 1), line(0, 1, "no onions")]),
    2: bill([line(0, 1)]),
  });
  const joined = mergeTables(start, ["1", "2"]);
  const edited = updateBill(joined, {
    items: [line(0, 2, "no onions"), line(0, 1, "no onions")],
  }, 0);
  const separated = unmergeTables(edited, "1+2");
  assert.deepEqual(separated.bills["1"].items, [line(0, 2, "no onions")]);
  assert.deepEqual(separated.bills["2"].items, [line(0, 1, "no onions")]);
});

test("after cancelling, paid items stay gone and new ones go to the first table", () => {
  let b = mergeTables(two(), ["1", "2"]);
  b = updateBill(b, { items: [line(0, 1), line(1, 1), line(2, 1)] });
  b = unmergeTables(b, "1+2");
  assert.deepEqual(b.bills["1"].items, [line(0, 1), line(2, 1)]);
  assert.deepEqual(b.bills["2"].items, [line(1, 1)]);
});

test("cancelling a group merged twice separates every table", () => {
  let b = mergeTables(two(), ["1", "2"]);
  b = updateBill(b, { items: [...b.bills["1+2"].items, line(2, 1)] });
  b = switchTable(b, "3");
  b = updateBill(b, { items: [line(3, 1)] });
  b = unmergeTables(mergeTables(b, ["1", "3"]), "1+2+3");
  assert.deepEqual(Object.keys(b.bills), ["1", "2", "3"]);
  assert.deepEqual(b.bills["1"].items, [line(0, 2), line(2, 1)]);
  assert.deepEqual(b.bills["3"].items, [line(3, 1)]);
});

test("equal shares are whole baht and add up to the bill exactly", () => {
  let b = book("4", { 4: bill([line(0, 2)]) }); // 100
  const paid = [];
  for (let left = 3; left; left--) {
    const amount = shareOf(b.bills["4"], left);
    paid.push(amount);
    b = payShare(b, amount, 3);
  }
  assert.deepEqual(paid, [34, 33, 33]);
  assert.deepEqual(b, book("", {}));
});

test("what is owed counts the discount and earlier shares", () => {
  let b = book("4", { 4: bill([line(0, 3)], 30) }); // 120
  b = payShare(b, 40, 3);
  assert.equal(dueOf(b.bills["4"]), 80);
  assert.deepEqual(b.bills["4"].split, { people: 3, done: 1 });
  b = updateBill(b, { items: [line(0, 4)] });
  assert.equal(dueOf(b.bills["4"]), 130);
});

test("changing how many are left keeps the count of those who paid", () => {
  let b = book("4", { 4: bill([line(0, 2)]) });
  b = payShare(b, 34, 3);
  b = payShare(b, 22, 3); // three still to pay the remaining 66
  assert.deepEqual(b.bills["4"].split, { people: 4, done: 2 });
});

test("a partly paid table cannot be joined or separated", () => {
  const part = payShare(
    book("1", { 1: bill([line(0, 2)]), 2: bill([line(1, 1)]) }),
    50,
    2,
  );
  assert.equal(mergeTables(part, ["1", "2"]), part);
  const group = payShare(mergeTables(two(), ["1", "2"]), 10, 2);
  assert.equal(unmergeTables(group, "1+2"), group);
});

test("payments already made follow a bill onto its table", () => {
  let b = payShare(book("", { "": bill([line(0, 2)]) }), 50, 2);
  b = switchTable(b, "5");
  assert.equal(dueOf(b.bills["5"]), 50);
});

test("moving a bill takes its discount and paid shares to a free table", () => {
  const start = payShare(book("3", { 3: bill([line(0, 2)], 10) }), 30, 3, "#1");
  const b = moveTable(start, "3", "7");
  assert.deepEqual(Object.keys(b.bills), ["7"]);
  assert.deepEqual(b.bills["7"], start.bills["3"]);
  assert.equal(b.table, "7");
});

test("a bill cannot move onto an occupied table, or from an empty one", () => {
  const b = book("", { 1: bill([line(0, 1)]), "2+3": bill([line(1, 1)]) });
  assert.equal(moveTable(b, "1", "3"), b);
  assert.equal(moveTable(b, "1", "1"), b);
  assert.equal(moveTable(b, "2", "3"), b);
  assert.equal(moveTable(b, "5", "6"), b);
  const loose = book("", { "": bill([line(0, 1)]) });
  assert.equal(moveTable(loose, "", "6"), loose);
});

test("moving a joined group puts the whole bill on one table", () => {
  const b = moveTable(mergeTables(two(), ["1", "2"]), "2", "9");
  assert.deepEqual(Object.keys(b.bills), ["9"]);
  assert.deepEqual(b.bills["9"], bill([line(0, 3), line(1, 1)], 10));
  assert.equal(b.table, "9");
});

test("moving another table's bill leaves the selected table alone", () => {
  const b = moveTable(
    book("2", { 1: bill([line(0, 1)]), 2: bill([line(1, 1)]) }),
    "1",
    "4",
  );
  assert.equal(b.table, "2");
});

const sale = (id, total, extra = {}) => ({
  id,
  time: new Date(2026, 0, 5, 12).getTime(),
  table: "4",
  items: [line(0, 1)],
  total,
  discount: 0,
  method: "เงินสด",
  ...extra,
});
const why = { time: 1, reason: "คิดเงินผิด", by: "สมชาย" };

test("voiding keeps the record and marks when, why and who", () => {
  const orders = [sale("#1", 100), sale("#2", 50)];
  const start = book("", {});
  const result = voidSale(orders, start, "#1", why);
  assert.equal(result.orders.length, 2);
  assert.deepEqual(result.orders[0], { ...orders[0], voided: why });
  assert.equal(result.orders[1], orders[1]);
  assert.equal(result.book, start);
});

test("voiding needs a reason", () => {
  const orders = [sale("#1", 100)];
  const result = voidSale(orders, book("", {}), "#1", { ...why, reason: "  " });
  assert.equal(result.orders, orders);
});

test("voiding a share of an open bill makes the bill owe it again", () => {
  const before = book("4", { 4: bill([line(0, 2)]) });
  const paid = payShare(before, 34, 3, "#1");
  assert.equal(openShare(paid.bills, "#1"), "4");
  const result = voidSale([sale("#1", 34)], paid, "#1", why);
  assert.deepEqual(result.book, before);
});

test("voiding one of two shares drops the paid count by one", () => {
  let b = book("4", { 4: bill([line(0, 2)]) });
  b = payShare(b, 34, 3, "#1");
  b = payShare(b, 33, 2, "#2");
  b = voidSale([sale("#2", 33), sale("#1", 34)], b, "#1", why).book;
  assert.equal(dueOf(b.bills["4"]), 67);
  assert.deepEqual(b.bills["4"].split, { people: 3, done: 1 });
  assert.equal(openShare(b.bills, "#1"), undefined);
  assert.equal(openShare(b.bills, "#2"), "4");
});

test("voiding twice changes nothing", () => {
  let b = book("4", { 4: bill([line(0, 2)]) });
  b = payShare(b, 34, 3, "#1");
  b = payShare(b, 33, 2, "#2");
  const once = voidSale([sale("#2", 33), sale("#1", 34)], b, "#1", why);
  const again = voidSale(once.orders, once.book, "#1", { ...why, time: 2 });
  assert.equal(again.orders, once.orders);
  assert.equal(again.book, once.book);
});

test("a share follows its bill when it moves", () => {
  let b = payShare(book("4", { 4: bill([line(0, 2)]) }), 50, 2, "#1");
  b = moveTable(b, "4", "8");
  b = voidSale([sale("#1", 50)], b, "#1", why).book;
  assert.equal(dueOf(b.bills["8"]), 100);
});

test("shares from two bills combined onto one table can each be voided", () => {
  let b = payShare(book("5", { 5: bill([line(0, 2)]) }), 50, 2, "#1");
  b = switchTable(b, "");
  b = switchTable(b, "กลับบ้าน");
  b = updateBill(b, { items: [line(1, 2)] });
  b = payShare(b, 50, 2, "#2");
  b = switchTable(b, "5");
  assert.equal(dueOf(b.bills["5"]), 100);
  assert.deepEqual(b.bills["5"].split, { people: 4, done: 2 });
  b = voidSale([sale("#1", 50)], b, "#1", why).book;
  b = voidSale([sale("#2", 50)], b, "#2", why).book;
  assert.deepEqual(b.bills["5"], bill([line(0, 2), line(1, 2)]));
});

test("voiding after the bill closed does not reopen it", () => {
  let b = book("4", { 4: bill([line(0, 1)]) });
  b = payShare(b, 25, 2, "#1");
  b = payShare(b, 25, 1, "#2");
  const result = voidSale([sale("#1", 25)], b, "#1", why);
  assert.equal(result.book, b);
  assert.ok(result.orders[0].voided);
});

test("a day's totals and count leave out voided sales but still list them", () => {
  const yesterday = sale("#0", 999, { time: new Date(2026, 0, 4).getTime() });
  const day = daySales(
    [sale("#1", 100), sale("#2", 50, { voided: why }), yesterday],
    new Date(2026, 0, 5, 20),
  );
  assert.equal(day.total, 100);
  assert.equal(day.count, 1);
  assert.equal(day.voided, 1);
  assert.deepEqual(
    day.list.map((o) => o.id),
    ["#1", "#2"],
  );
});

test("a day's takings are split by how they were paid, without voided sales", () => {
  const day = daySales(
    [
      sale("#1", 100),
      sale("#2", 300, { method: "QR PromptPay" }),
      sale("#3", 50),
      sale("#4", 999, { voided: why }),
    ],
    new Date(2026, 0, 5, 20),
  );
  assert.deepEqual(day.methods, [
    ["QR PromptPay", 300],
    ["เงินสด", 150],
  ]);
});

test("ordered dishes cancelled before payment are listed apart and never counted", () => {
  const time = new Date(2026, 0, 5, 12).getTime();
  const gone = cancelledSale("4", [line(0, 2), line(1, 1)], { ...why, time });
  assert.equal(gone.total, 150);
  assert.equal(gone.table, "4");
  assert.equal(gone.billId, undefined);
  const day = daySales(
    [gone, sale("#1", 100), sale("#2", 50, { voided: why })],
    new Date(2026, 0, 5, 20),
  );
  assert.equal(day.list.length, 3);
  assert.deepEqual(
    [day.count, day.total, day.voided, day.cancelled, day.cancelledTotal],
    [1, 100, 1, 1, 150],
  );
});

test("a sold-out item cannot be added or increased", () => {
  const items = [line(0, 2)];
  assert.equal(canChange([], [line(0, 1)], [0]), false);
  assert.equal(canChange(items, [line(0, 3)], [0]), false);
  assert.equal(canChange(items, [line(0, 2), line(0, 1, "x")], [0]), false);
});

test("a sold-out line already on the bill can be kept, noted or reduced", () => {
  const items = [line(0, 2)];
  assert.equal(canChange(items, [line(0, 2, "no veg")], [0]), true);
  assert.equal(canChange(items, [line(0, 1)], [0]), true);
  assert.equal(canChange(items, [line(0, 2), line(1, 1)], [0]), true);
});

test("sold out can be switched on and back off", () => {
  assert.deepEqual(toggleSoldOut([], 3), [3]);
  assert.deepEqual(toggleSoldOut([1, 3], 3), [1]);
});

test("a share paid before shares were linked cannot be voided into a wrong balance", () => {
  const legacy = sale("#1", 50, { share: "1/2" });
  const b = book("4", {
    4: { ...bill([line(0, 1)]), paid: 50, split: { people: 2, done: 1 } },
  });
  assert.equal(voidBlocked([legacy], b.bills, legacy), true);
  const result = voidSale([legacy], b, "#1", why);
  assert.equal(result.book, b);
  assert.equal(result.orders[0].voided, undefined);
});

test("a linked share, or one whose bill has closed, can still be voided", () => {
  const share = sale("#1", 50, { share: "1/2" });
  const linked = payShare(book("4", { 4: bill([line(0, 1)]) }), 50, 2, "#1");
  assert.equal(voidBlocked([share], linked.bills, share), false);
  assert.equal(voidBlocked([share], {}, share), false);
});

test("joining takes at least two bills", () => {
  const start = two();
  assert.equal(mergeTables(start, ["1"]), start);
  assert.equal(mergeTables(start, ["7"]), start);
  const group = mergeTables(start, ["1", "2"]);
  assert.equal(mergeTables(group, ["1", "2"]), group); // one bill already
});

test("an itemised split shares the discount by price and keeps the total", async () => {
  const { discountNow, takeLines, updateBill, dueOf } = await import("../src/bills.ts");
  const line = (productId, price) => ({ productId, name: "p" + productId, price, qty: 1, detail: "", options: [], note: "" });
  for (const [picks, expected] of [[[1, 0], [55, 5]], [[0, 1], [5, 55]]]) {
    let book = { table: "1", bills: { 1: { items: [line(1, 100), line(2, 10)], discount: 50 } } };
    const { paid, rest } = takeLines(book.bills["1"].items, picks);
    const first = paid[0].price - discountNow(50, paid, rest);
    book = updateBill(book, { items: rest, discount: 50 - (paid[0].price - first) });
    assert.deepEqual([first, dueOf(book.bills["1"])], expected);
  }
  // Rounding: three equal dishes, ฿10 off, paid one at a time.
  let book = { table: "1", bills: { 1: { items: [line(1, 20), line(2, 20), line(3, 20)], discount: 10 } } };
  let total = 0;
  while (book.bills["1"]) {
    const { paid, rest } = takeLines(book.bills["1"].items, [1]);
    const { discount } = book.bills["1"];
    const off = discountNow(discount, paid, rest);
    total += paid[0].price - off;
    book = updateBill(book, { items: rest, discount: discount - off });
  }
  assert.equal(total, 50);
});

test("ordering marks what the kitchen has, and later additions wait again", async () => {
  const { markOrdered, waitingQty, takeLines, updateBill, mergeTables, unmergeTables } = await import("../src/bills.ts");
  const line = (qty) => ({ productId: 1, name: "p", price: 50, qty, detail: "", options: [], note: "" });
  let book = markOrdered({ table: "1", bills: { 1: { items: [line(2)], discount: 0 } } });
  assert.equal(waitingQty(book.bills["1"].items), 0);
  book = updateBill(book, { items: [{ ...book.bills["1"].items[0], qty: 3 }] });
  assert.equal(waitingQty(book.bills["1"].items), 1);
  // Paying for two takes the two already ordered; the third still waits.
  assert.equal(waitingQty(takeLines(book.bills["1"].items, [2]).rest), 1);
  // Joining and splitting the tables again keeps each table's status.
  book.bills["2"] = { items: [line(1)], discount: 0 };
  const apart = unmergeTables(mergeTables(book, ["1", "2"]), "1+2");
  assert.equal(waitingQty([...apart.bills["1"].items, ...apart.bills["2"].items]), 2);
});

test("combining open tables at checkout merges items, discounts, and clears all combined tables on payment", async () => {
  const { updateBill, switchTable, mergeTables, settleItems, dueOf } = await import("../src/bills.ts");
  const line = (productId, price, qty) => ({ productId, name: "p" + productId, price, qty, detail: "", options: [], note: "" });
  let book = { table: "1", bills: {} };
  book = updateBill(book, { items: [line(1, 50, 2)], discount: 10 });
  book = switchTable(book, "2");
  book = updateBill(book, { items: [line(2, 60, 1)], discount: 5 });

  const merged = mergeTables(book, ["1", "2"]);
  const mergedBill = merged.bills[merged.table];
  assert.equal(merged.table, "1+2");
  assert.equal(mergedBill.discount, 15);
  assert.equal(dueOf(mergedBill), 145);

  const afterPay = settleItems(merged, [], 0);
  assert.deepEqual(Object.keys(afterPay.bills), []);
});

test("empty tables can be joined before anyone orders", () => {
  const joined = mergeTables(book("1", {}), ["2", "1"]);
  assert.equal(joined.table, "1+2");
  assert.equal(keyFor(joined.bills, "2"), "1+2");
  assert.equal(dueOf(joined.bills["1+2"]), 0);
  const ordered = updateBill(joined, { items: [line(0, 2)] });
  assert.equal(dueOf(ordered.bills["1+2"]), 100);
  assert.deepEqual(unmergeTables(ordered, "1+2").bills, { 1: bill([line(0, 2)]) });
  assert.deepEqual(unmergeTables(joined, "1+2"), book("1", {}));
});

test("an empty table can join a table that already has a bill", () => {
  const joined = mergeTables(book("1", { 1: bill([line(0, 1)], 5) }), ["1", "2"]);
  assert.equal(dueOf(joined.bills["1+2"]), 45);
  assert.deepEqual(unmergeTables(joined, "1+2").bills, { 1: bill([line(0, 1)], 5) });
});

test("a partly paid table still cannot be joined to an empty one", () => {
  const paid = book("1", { 1: { ...bill([line(0, 2)]), paid: 50 } });
  assert.equal(mergeTables(paid, ["1", "2"]), paid);
});

test("removing every item keeps the tables joined", () => {
  const joined = mergeTables(book("1", { 1: bill([line(0, 1)], 5) }), ["1", "2"]);
  const cleared = updateBill(joined, { items: [] });
  assert.equal(keyFor(cleared.bills, "2"), "1+2");
  assert.equal(dueOf(cleared.bills["1+2"]), 0);
  assert.deepEqual(unmergeTables(cleared, "1+2"), book("1", {}));
});

test("paying a joined bill in full frees both tables", async () => {
  const { settleItems } = await import("../src/bills.ts");
  const joined = mergeTables(book("1", { 1: bill([line(0, 1)]) }), ["1", "2"]);
  assert.deepEqual(settleItems(joined, [], 0).bills, {});
});

test("an empty joined bill is not moved, so it can always be separated", () => {
  const joined = mergeTables(book("1", {}), ["1", "2"]);
  assert.equal(moveTable(joined, "1", "3"), joined);
});

test("only bills with items block closing the shop", () => {
  const book = {
    table: "1",
    bills: {
      1: { items: [{ name: "x", price: 10, qty: 1 }], discount: 0 },
      "2+3": { items: [], discount: 0, parts: { 2: [], 3: [] } },
    },
  };
  assert.deepEqual(openBillKeys(book), ["1"]);
  assert.deepEqual(openBillKeys({ table: "", bills: {} }), []);
});

test("shares of one bill keep one bill id, even after the first is voided", () => {
  const orders = [];
  let b = book("4", { 4: bill([line(0, 3)]) });
  const share = (id) => {
    orders.unshift({
      id,
      share: "x",
      total: 10,
      billId: billIdFor(b.bills["4"], orders, id),
    });
    b = payShare(b, 10, 3, id);
  };
  share("#1");
  share("#2");
  b = voidSale(orders, b, "#1", { time: 1, reason: "r", by: "b" }).book;
  share("#3");
  assert.deepEqual(orders.map((o) => o.billId), ["#1", "#1", "#1"]);
});

test("the kitchen hears only of ordered dishes that are no longer wanted", () => {
  const sent = (l, n) => ({ ...l, sent: n });
  const before = [sent(line(0, 3), 2), sent(line(1, 1, "เผ็ด"), 1), line(2, 4)];
  const gone = (after) => cancelledLines(before, after).map((l) => [l.name, l.qty, l.note]);
  assert.deepEqual(gone(before), []);
  // Units never ordered are nobody's business.
  assert.deepEqual(gone([sent(line(0, 2), 2), before[1]]), []);
  assert.deepEqual(gone([sent(line(0, 1), 1), before[1], before[2]]), [["p0", 1, ""]]);
  assert.deepEqual(gone([]), [["p0", 2, ""], ["p1", 1, "เผ็ด"]]);
  // Typing a note is not a cancellation; another recipe is.
  assert.deepEqual(gone([before[0], sent(line(1, 1, "ไม่เผ็ด"), 1), before[2]]), []);
  assert.deepEqual(gone([before[0], { ...line(1, 1), detail: "พิเศษ" }]), [["p1", 1, "เผ็ด"]]);
});

test("voiding one equal share keeps the food; voiding the last one cancels it", () => {
  const share = (id, voided) => ({ id, billId: "b", items: [line(0, 2)], share: "x", voided });
  const empty = book("", {});
  assert.deepEqual(voidedLines([share("1"), share("2")], empty, "1"), []);
  assert.equal(voidedLines([share("1"), share("2", { reason: "x" })], empty, "1").length, 1);
  const open = book("", { 4: { ...bill([line(0, 2)]), shares: ["1"] } });
  assert.deepEqual(voidedLines([share("1")], open, "1"), []);
});
