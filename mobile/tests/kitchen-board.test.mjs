import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dishTotals,
  hasArrival,
  keepFinished,
  keepStruck,
  placeTickets,
  shortWith,
  strikeKey,
  strikeOthers,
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
