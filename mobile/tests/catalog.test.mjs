import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryFilters, customize, prepareOptions } from "../src/catalog.ts";

const meal = {
  productId: 100,
  categoryName: "อาหารจานเดียว",
  basePrice: 120,
  price: 120,
  qty: 2,
  options: [],
  detail: "",
  note: "ไม่ใส่ต้นหอม",
};

test("an existing backend meal can be edited with size and spice options", () => {
  const line = prepareOptions(meal);
  assert.deepEqual(line.options, ["", "", "ธรรมดา", "ไม่เผ็ด"]);
  assert.equal(line.price, 120);
  const special = customize(line, ["", "", "พิเศษ", "เผ็ดน้อย"]);
  assert.equal(special.price * special.qty, 260);
  assert.equal(special.detail, "พิเศษ · เผ็ดน้อย");
  assert.equal(special.note, meal.note);
  assert.equal(customize(special, line.options).price, 120);
});

test("preparing a configured order or a drink preserves its current options", () => {
  const configured = { ...meal, options: ["", "", "พิเศษ", "ไม่เผ็ด"] };
  const drink = { ...meal, categoryName: "เครื่องดื่ม" };
  assert.equal(prepareOptions(configured), configured);
  assert.equal(prepareOptions(drink), drink);
});

test("related categories share one filter and empty ones are hidden", () => {
  const names = [
    "ทั้งหมด",
    "ก๋วยเตี๋ยว",
    "เกาเหลา",
    "เครื่องดื่ม",
    "ชานมไข่มุก",
    "ของหวาน",
    "ของฝาก",
  ];
  assert.deepEqual(categoryFilters(names, [1, 2, 4, 3, 6]), [
    { label: "ทั้งหมด", members: [] },
    { label: "ก๋วยเตี๋ยว/เกาเหลา", members: [1, 2] },
    { label: "เครื่องดื่ม", members: [3, 4] },
    { label: "ของฝาก", members: [6] },
  ]);
});
