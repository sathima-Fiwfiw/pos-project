import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CANCEL,
  MOVE,
  agoText,
  allMade,
  applyNotices,
  atTable,
  dishTotals,
  hasArrival,
  hasChange,
  keepFinished,
  keepStruck,
  leftOf,
  moveText,
  placeTickets,
  shortWith,
  strikeKey,
  strikeOthers,
  ticketTables,
  waitLevel,
} from "../src/kitchen-board.ts";

const dish = (name, qty) => ({ name, qty, detail: "", note: "" });

test("totals add up the same dish across tickets, biggest batch first", () => {
  const tickets = [
    { id: "a", items: [dish("เย็นตาโฟ", 1), dish("บะหมี่เกี๊ยว", 2)] },
    { id: "b", items: [dish("ลูกชิ้นลวก", 1), dish("บะหมี่เกี๊ยว ", 3)] },
  ];
  assert.deepEqual(dishTotals(tickets, []), [
    { name: "บะหมี่เกี๊ยว", qty: 5 },
    // Equal amounts keep the order they were asked for.
    { name: "เย็นตาโฟ", qty: 1 },
    { name: "ลูกชิ้นลวก", qty: 1 },
  ]);
});

test("a dish struck off is no longer left to make, only on its own line", () => {
  const tickets = [
    { id: "a", items: [dish("เย็นตาโฟ", 1), dish("เย็นตาโฟ", 2)] },
    { id: "b", items: [dish("เย็นตาโฟ", 4), dish("เกี๊ยวทอด", 1)] },
  ];
  const struck = [strikeKey("a", 1), strikeKey("b", 1)];
  assert.deepEqual(dishTotals(tickets, struck), [{ name: "เย็นตาโฟ", qty: 5 }]);
});

test("a ticket is all made once every line is struck off or cancelled", () => {
  const ticket = { id: "a", items: [dish("x", 2), dish("y", 1)] };
  assert.equal(allMade(ticket, []), false);
  assert.equal(allMade(ticket, ["a:0"]), false);
  assert.equal(allMade(ticket, ["a:0", "a:1"]), true);
  assert.equal(allMade(ticket, ["a:0", "b:1"]), false);
  assert.equal(allMade({ ...ticket, cancelled: { 1: 1 } }, ["a:0"]), true);
  assert.equal(allMade({ ...ticket, cancelled: { 0: 1 } }, ["a:1"]), false);
});

test("tickets are looked up by table, joined ones under each of their tables", () => {
  const tickets = ["10", "", "กลับบ้าน", "9+10", "4", "4"].map((table) => ({ table }));
  assert.deepEqual(ticketTables(tickets), ["4", "9", "10", "กลับบ้าน", ""]);
  assert.equal(tickets.filter((ticket) => atTable(ticket, "10")).length, 2);
  assert.equal(tickets.filter((ticket) => atTable(ticket, "1")).length, 0);
});

test("how long ago a ticket was finished", () => {
  const now = Date.parse("2026-01-05T12:00:00Z");
  assert.equal(agoText("2026-01-05T12:00:05Z", now), "เมื่อกี้");
  assert.equal(agoText("2026-01-05T11:01:00Z", now), " 59 นาทีที่แล้ว");
  assert.equal(agoText("2026-01-05T09:30:00Z", now), " 2 ชม.ที่แล้ว");
});

test("strikes are dropped only once their ticket has left the server list", () => {
  const struck = [strikeKey("t-1", 0), strikeKey("t-10", 2)];
  assert.deepEqual(keepStruck(struck, [{ id: "t-10" }]), [strikeKey("t-10", 2)]);
});

test("waiting time changes state at 1, 5 and 10 minutes", () => {
  assert.deepEqual(
    [0, 1, 4, 5, 9, 10, 90].map(waitLevel),
    ["new", "calm", "calm", "slow", "slow", "late", "late"],
  );
});

test("tickets fill rows left to right and each row starts level", () => {
  const { spots, height } = placeTickets([300, 100, 200, 150, 50], 3, 10);
  assert.deepEqual(spots, [
    { column: 0, top: 0 },
    { column: 1, top: 0 },
    { column: 2, top: 0 },
    { column: 0, top: 310 },
    { column: 1, top: 310 },
  ]);
  assert.equal(height, 460);
  assert.equal(placeTickets([], 3, 10).height, 0);
});

test("a ticket arriving at the end moves none of the others", () => {
  const before = placeTickets([300, 100, 200, 150], 3, 10).spots;
  const after = placeTickets([300, 100, 200, 150, 400], 3, 10).spots;
  assert.deepEqual(after.slice(0, 4), before);
});

test("only a ticket never seen before, and not yet cooked, rings", () => {
  const known = new Set(["a", "b"]);
  // "b" was finished and has been taken back.
  assert.equal(hasArrival(known, [ticket("a", 1, null), ticket("b", 1, null)]), false);
  assert.equal(hasArrival(known, [ticket("c", 1, 2)]), false);
  assert.equal(hasArrival(known, [ticket("a", 1, null), ticket("c", 2, null)]), true);
});

test("only the missing amount of a line is made again", () => {
  const back = { id: "a", items: [dish("เกี๊ยวหมูลวก", 39), dish("ชาเย็น", 2)] };
  const before = { [strikeKey("a", 1)]: 1, [strikeKey("b", 0)]: 1, [strikeKey("gone", 0)]: 1 };
  const known = [{ id: "a" }, { id: "b" }];
  const short = shortWith(before, back, { 0: 1 }, known);
  assert.deepEqual(short, { [strikeKey("b", 0)]: 1, [strikeKey("a", 0)]: 1 });
  const struck = strikeOthers([], back, [0]);
  assert.deepEqual(dishTotals([back], struck, short), [{ name: "เกี๊ยวหมูลวก", qty: 1 }]);
  // All of it missing is just the whole line again.
  assert.deepEqual(shortWith({}, back, { 0: 39 }, known), {});
});

const HOUR = 3600000;
const at = (hours) => new Date(hours * HOUR).toISOString();
const ticket = (id, created, done) => ({
  id,
  table: "1",
  items: [dish("เย็นตาโฟ", 1)],
  createdAt: at(created),
  doneAt: done === null ? null : at(done),
});

test("finished tickets outlive the server list, latest first, for a day", () => {
  const saved = [ticket("a", 10, 11), ticket("old", 1, 2)];
  const kept = keepFinished(saved, [ticket("b", 20, 21), ticket("open", 22, null)], 26 * HOUR);
  assert.deepEqual(kept.map((t) => t.id), ["b", "a"]);
});

test("a finished ticket leaves the history once it is back on the board", () => {
  assert.deepEqual(keepFinished([ticket("a", 1, 2)], [ticket("a", 1, null)], 3 * HOUR), []);
});

test("taking a ticket back leaves only the missing dishes to make", () => {
  const back = { id: "a", items: [dish("เย็นตาโฟ", 1), dish("เกี๊ยวทอด", 2), dish("ชาเย็น", 1)] };
  const struck = strikeOthers([strikeKey("a", 1), strikeKey("b", 0)], back, [1]);
  assert.deepEqual(struck, [strikeKey("b", 0), strikeKey("a", 0), strikeKey("a", 2)]);
  assert.deepEqual(dishTotals([back], struck), [{ name: "เกี๊ยวทอด", qty: 2 }]);
});

const order = (id, table, created, items, done = null) => ({
  id,
  table,
  items,
  createdAt: at(created),
  doneAt: done === null ? null : at(done),
});
const cancel = (table, created, items) => order(CANCEL + created, table, created, items);
const move = (from, to, created, items) =>
  order(MOVE + created, moveText(from, to), created, items);
const find = (tickets, id) => tickets.find((t) => t.id === id);

test("a cancelled dish comes off the latest ticket of that table still being made", () => {
  const wonton = dish("เกี๊ยวทอด", 2);
  const board = applyNotices([
    order("a", "1", 1, [wonton, dish("ชาเย็น", 1)]),
    order("b", "1", 2, [wonton]),
    order("c", "2", 3, [wonton]),
    cancel("1", 4, [dish("เกี๊ยวทอด", 3)]),
    order("later", "1", 5, [wonton]),
  ]);
  assert.equal(board.length, 4);
  assert.deepEqual(find(board, "b").cancelled, { 0: 2 });
  assert.deepEqual(find(board, "a").cancelled, { 0: 1 });
  assert.equal(find(board, "c").cancelled, undefined);
  assert.equal(find(board, "later").cancelled, undefined);
  assert.equal(leftOf(find(board, "a"), 0), 1);
  assert.deepEqual(dishTotals([find(board, "a"), find(board, "b")], []), [
    { name: "เกี๊ยวทอด", qty: 1 },
    { name: "ชาเย็น", qty: 1 },
  ]);
});

test("food finished before it was cancelled stays as made", () => {
  const items = [dish("เกี๊ยวทอด", 1)];
  const board = applyNotices([order("a", "1", 1, items, 2), cancel("1", 3, items)]);
  assert.equal(board[0].cancelled, undefined);
  assert.equal(hasChange(new Set(["a"]), board), false);
  // Finished after: the kitchen can still see what was cancelled.
  const after = applyNotices([order("a", "1", 1, items, 4), cancel("1", 3, items)]);
  assert.deepEqual(after[0].cancelled, { 0: 1 });
});

test("the line with the same note is the one cancelled", () => {
  const plain = dish("เย็นตาโฟ", 1);
  const spicy = { ...plain, note: "เผ็ด" };
  const board = applyNotices([order("a", "1", 1, [plain, spicy]), cancel("1", 2, [spicy])]);
  assert.deepEqual(board[0].cancelled, { 1: 1 });
});

test("a moved table takes its own tickets along, and later changes find them", () => {
  const mine = [dish("เย็นตาโฟ", 1)];
  const board = applyNotices([
    order("before", "3", 1, [dish("ข้าวผัด", 1)], 2),
    order("a", "3", 3, mine),
    move("3", "7", 4, mine),
    order("next", "3", 5, mine),
    cancel("7", 6, mine),
  ]);
  assert.deepEqual([find(board, "a").table, find(board, "a").movedFrom], ["7", "3"]);
  assert.deepEqual(find(board, "a").cancelled, { 0: 1 });
  // An earlier party's food, and whoever sat down since, stay at table 3.
  assert.equal(find(board, "before").table, "3");
  assert.equal(find(board, "next").table, "3");
  assert.equal(find(board, "next").cancelled, undefined);
});

test("joined tables match what each ordered before", () => {
  const items = [dish("เย็นตาโฟ", 1)];
  const board = applyNotices([order("a", "2", 1, items), cancel("1+2", 2, items)]);
  assert.deepEqual(board[0].cancelled, { 0: 1 });
  const moved = applyNotices([order("a", "2", 1, items), move("1+2", "9", 2, items)]);
  assert.equal(moved[0].table, "9");
});

test("a change rings once, and only for a ticket still being made", () => {
  const items = [dish("เย็นตาโฟ", 2)];
  const board = applyNotices([order("a", "1", 1, items), cancel("1", 2, [dish("เย็นตาโฟ", 1)])]);
  assert.equal(hasChange(new Set(["a"]), board), true);
  assert.equal(hasChange(new Set(["a", ...board[0].notices]), board), false);
  assert.equal(hasArrival(new Set(["a"]), board), false);
});

test("missing dishes are counted from what was not cancelled", () => {
  const back = { id: "a", items: [dish("เกี๊ยวทอด", 5)], cancelled: { 0: 2 } };
  assert.equal(leftOf(back, 0, shortWith({}, back, { 0: 1 }, [back])), 1);
  assert.equal(leftOf(back, 0, shortWith({}, back, { 0: 3 }, [back])), 3);
});
