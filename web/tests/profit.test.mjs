import { test } from "node:test";
import assert from "node:assert/strict";
import { summarizeProfit } from "../src/lib/profit.ts";

const line = (name, revenue, cost) => ({ name, qty: 1, revenue, cost });

test("profit comes only from sales with a known cost, and skips voided bills", () => {
  const result = summarizeProfit([
    { lines: [line("บะหมี่", 60, 20), line("น้ำเปล่า", 10, null)] },
    { lines: [line("บะหมี่", 60, null)] },
    { voided: { reason: "x" }, lines: [line("บะหมี่", 500, 1)] },
  ]);
  assert.equal(result.costedRevenue, 60);
  assert.equal(result.cost, 20);
  assert.equal(result.profit, 40);
  assert.equal(result.uncostedRevenue, 70);
  assert.deepEqual(result.menus[0], { name: "บะหมี่", qty: 2, revenue: 120, costedRevenue: 60, cost: 20 });
});
