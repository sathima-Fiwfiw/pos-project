import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dishTotals,
  keepStruck,
  packTickets,
  strikeKey,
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

test("tickets pack tightly and an older one is never below a newer one", () => {
  const { spots, height } = packTickets([300, 100, 200, 150, 50], 3, 10);
  assert.deepEqual(spots, [
    { column: 0, top: 0 },
    { column: 1, top: 0 },
    { column: 2, top: 0 },
    { column: 1, top: 110 },
    { column: 2, top: 210 },
  ]);
  assert.equal(height, 300);
  assert.equal(packTickets([], 3, 10).height, 0);
});

test("a ticket arriving at the end moves none of the others", () => {
  const before = packTickets([300, 100, 200, 150], 3, 10).spots;
  const after = packTickets([300, 100, 200, 150, 400], 3, 10).spots;
  assert.deepEqual(after.slice(0, 4), before);
});
