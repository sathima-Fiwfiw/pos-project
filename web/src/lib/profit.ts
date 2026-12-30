export interface SaleLine {
  name: string;
  qty: number;
  revenue: number;
  // null: the menu had no recipe, or the bill is older than cost records.
  cost: number | null;
}

export interface MenuProfit {
  name: string;
  qty: number;
  revenue: number;
  costedRevenue: number;
  cost: number;
}

export interface ProfitSummary {
  // Sales whose cost is known. Profit is worked out from these only.
  costedRevenue: number;
  cost: number;
  profit: number;
  uncostedRevenue: number;
  menus: MenuProfit[];
}

/** Totals for bills that are not voided. */
export function summarizeProfit(
  sales: { voided?: unknown; lines?: SaleLine[] }[],
): ProfitSummary {
  const menus = new Map<string, MenuProfit>();
  let costedRevenue = 0;
  let cost = 0;
  let uncostedRevenue = 0;

  for (const sale of sales) {
    if (sale.voided) continue;
    for (const line of sale.lines ?? []) {
      const menu = menus.get(line.name) ?? {
        name: line.name,
        qty: 0,
        revenue: 0,
        costedRevenue: 0,
        cost: 0,
      };
      menu.qty += line.qty;
      menu.revenue += line.revenue;
      if (line.cost === null) {
        uncostedRevenue += line.revenue;
      } else {
        menu.costedRevenue += line.revenue;
        menu.cost += line.cost;
        costedRevenue += line.revenue;
        cost += line.cost;
      }
      menus.set(line.name, menu);
    }
  }

  return {
    costedRevenue,
    cost,
    profit: costedRevenue - cost,
    uncostedRevenue,
    menus: [...menus.values()].sort((a, b) => b.revenue - a.revenue),
  };
}
