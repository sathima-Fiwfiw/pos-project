import type { Line } from "./model";

// Options and toppings. The backend has none yet, so no product offers them.
export const extras: Record<string, number> = {
  พิเศษ: 10,
  กากหมูเจียว: 10,
  หมูแดง: 15,
  เกี๊ยวหมู: 15,
  ไข่ต้มยางมะตูม: 10,
};
const priceOf = (options: string[]) =>
  options.reduce((sum, key) => sum + (extras[key] ?? 0), 0);
export const basePrice = (line: Line) => line.price - priceOf(line.options);
export function customize(line: Line, options: string[]): Line {
  return {
    ...line,
    options,
    price: basePrice(line) + priceOf(options),
    detail: options.filter(Boolean).join(" · "),
  };
}
