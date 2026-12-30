import assert from 'node:assert/strict';
import test from 'node:test';
import { rankMenus } from '../src/lib/bestSellers.ts';

test('ranks menus by quantity and counts a split bill once', () => {
  const rice = { name: 'rice', price: 50, qty: 3 };
  const tea = { name: 'tea', price: 30, qty: 2 };
  assert.deepEqual(
    rankMenus([
      { countsItems: true, items: [tea] },
      { countsItems: false, items: [tea] },
      { countsItems: true, items: [rice] },
    ]),
    [
      { name: 'rice', qty: 3, amount: 150 },
      { name: 'tea', qty: 2, amount: 60 },
    ]
  );
});
