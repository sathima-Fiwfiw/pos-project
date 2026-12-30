/**
 * Cost and profit of sales. A sale keeps `itemCosts`: what one of each item cost
 * to make when the server first received the sale, or null if it had no recipe.
 */

export interface CostedProduct {
  recipeItems?: { quantity: number; ingredient: { unitCost: number } | null }[];
}

export interface SaleLine {
  name: string;
  qty: number;
  revenue: number;
  // null: what this cost to make is not known.
  cost: number | null;
}

const round = (value: number) => Math.round(value * 10000) / 10000;

export function unitCostOf(product: CostedProduct | undefined): number | null {
  const parts = (product?.recipeItems ?? []).filter((ri) => ri.ingredient && ri.quantity > 0);
  if (!parts.length) return null;
  return round(parts.reduce((sum, ri) => sum + ri.quantity * ri.ingredient!.unitCost, 0));
}

/**
 * The money taken (after discount) spread over the items by price. A share of an
 * equally split bill lists the whole bill, so it carries only its part of the
 * food: what it paid out of what the bill comes to.
 */
export function saleLines(
  items: { name: string; price: number; qty: number }[],
  total: number,
  discount: number,
  itemCosts: unknown,
): SaleLine[] {
  const gross = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const due = gross - discount;
  const part = due > 0 ? Math.min(1, Math.max(0, total / due)) : 1;
  return items.map((item, i) => {
    const unit: unknown = Array.isArray(itemCosts) ? itemCosts[i] : null;
    return {
      name: item.name,
      qty: round(item.qty * part),
      revenue: gross > 0 ? round((total * item.price * item.qty) / gross) : 0,
      cost: typeof unit === 'number' ? round(unit * item.qty * part) : null,
    };
  });
}
