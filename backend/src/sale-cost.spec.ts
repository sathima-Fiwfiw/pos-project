import { saleLines, unitCostOf } from './sale-cost.js';

const items = [
  { name: 'บะหมี่', price: 60, qty: 2 },
  { name: 'น้ำเปล่า', price: 30, qty: 1 },
];
const sum = (values: (number | null)[]) => values.reduce<number>((a, b) => a + (b ?? 0), 0);

describe('sale cost', () => {
  it('prices a recipe, and says null without one', () => {
    const ri = (quantity: number, unitCost: number) => ({ quantity, ingredient: { unitCost } });
    expect(unitCostOf({ recipeItems: [ri(100, 0.1), ri(2, 4)] })).toBe(18);
    expect(unitCostOf({ recipeItems: [] })).toBeNull();
    expect(unitCostOf(undefined)).toBeNull();
  });

  it('spreads the discounted total over the items', () => {
    const lines = saleLines(items, 120, 30, [20, null]);
    expect(lines.map((l) => l.revenue)).toEqual([96, 24]);
    expect(lines.map((l) => l.cost)).toEqual([40, null]);
  });

  it('counts the food of an equally split bill once across its shares', () => {
    const shares = [50, 50, 50].map((total) => saleLines(items, total, 0, [20, 5]));
    expect(sum(shares.flatMap((s) => s.map((l) => l.cost)))).toBeCloseTo(45, 2);
    expect(sum(shares.flatMap((s) => s.map((l) => l.revenue)))).toBeCloseTo(150, 2);
  });

  it('keeps the cost of food given away, and leaves old sales uncosted', () => {
    expect(saleLines(items, 0, 150, [20, 5]).map((l) => l.cost)).toEqual([40, 5]);
    expect(saleLines(items, 150, 0, undefined).map((l) => l.cost)).toEqual([null, null]);
  });
});
