import { test } from "node:test";
import assert from "node:assert/strict";
import { toMenu } from "../src/menuData.ts";

const cat = (name, displayOrder, showOnTablet = true) => ({
  id: "c" + name,
  name,
  displayOrder,
  showOnTablet,
});
const product = (id, categoryId, extra = {}) => ({
  id,
  name: id,
  price: 50,
  categoryId,
  isAvailable: true,
  imageUrl: null,
  iconBg: "bg",
  iconColor: "fg",
  ...extra,
});

test("categories follow the back office order and hidden ones take their products", () => {
  const menu = toMenu(
    [cat("b", 2), cat("a", 1), cat("x", 3, false)],
    [product("1", "cb"), product("2", "cx"), product("3", null)],
    "http://api",
  );
  assert.deepEqual(menu.categories, ["a", "b"]);
  assert.deepEqual(
    menu.products.map((p) => [p.productId, p.category]),
    [
      ["1", "b"],
      ["3", ""],
    ],
  );
});

test("price, availability and image come from the backend", () => {
  const [a, b] = toMenu(
    [],
    [
      product("1", null, {
        price: 12.5,
        isAvailable: false,
        imageUrl: "/uploads/a.png",
      }),
      product("2", null, { imageUrl: "https://cdn/b.png" }),
    ],
    "http://api",
  ).products;
  assert.equal(a.price, 13);
  assert.equal(a.available, false);
  assert.equal(a.image, "http://api/uploads/a.png");
  assert.equal(b.image, "https://cdn/b.png");
});
