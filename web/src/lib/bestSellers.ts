export interface CountedSale {
  // False on the other shares of a split bill, so its food is counted once.
  countsItems: boolean;
  items: { name: string; price: number; qty: number }[];
}

// Every menu sold, best first.
export function rankMenus(sales: CountedSale[]) {
  const totals = new Map<string, { name: string; qty: number; amount: number }>();
  for (const sale of sales) {
    if (!sale.countsItems) continue;
    for (const item of sale.items) {
      const total = totals.get(item.name) ?? { name: item.name, qty: 0, amount: 0 };
      total.qty += item.qty;
      total.amount += item.qty * item.price;
      totals.set(item.name, total);
    }
  }
  return [...totals.values()].sort((a, b) => b.qty - a.qty || b.amount - a.amount);
}
