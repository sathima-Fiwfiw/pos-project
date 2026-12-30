import type { Line } from "./model";
export const categories = [
  "ทั้งหมด",
  "ก๋วยเตี๋ยว",
  "เกาเหลา",
  "ของทานเล่น",
  "เครื่องดื่ม",
];
export const catalog: Line[] = [
  ["บะหมี่หมูแดงแห้ง", 50, "บะหมี่", "แห้ง"],
  ["เส้นเล็กน้ำใสลูกชิ้นปลาเยาวราชพิเศษ", 50, "เส้นเล็ก", "น้ำใส"],
  ["เส้นใหญ่ต้มยำ", 55, "เส้นใหญ่", "ต้มยำ"],
  ["หมี่ขาวเย็นตาโฟ", 60, "หมี่ขาว", "เย็นตาโฟ"],
  ["วุ้นเส้นน้ำตก", 55, "วุ้นเส้น", "น้ำตก"],
  ["บะหมี่เกี๊ยวหมูสับ", 60, "บะหมี่", "น้ำใส"],
  ["ก๋วยเตี๋ยวแห้งพิเศษ", 70, "เส้นเล็ก", "แห้ง"],
  ["เกาเหลารวมมิตร", 65, "", "น้ำใส"],
  ["เกี๊ยวทอดกรอบ", 40, "", ""],
  ["น้ำเปล่า", 10, "", ""],
  ["เส้นเล็กหมูตุ๋น", 60, "เส้นเล็ก", "น้ำตก"],
  ["เกาเหลาหมูแดง", 60, "", "น้ำใส"],
  ["เกาเหลาต้มยำ", 65, "", "ต้มยำ"],
  ["เกาเหลาเย็นตาโฟ", 65, "", "เย็นตาโฟ"],
  ["ลูกชิ้นลวก", 40, "", ""],
  ["เกี๊ยวหมูลวก", 45, "", ""],
  ["หมูแดงจานเล็ก", 50, "", ""],
  ["ชาเย็น", 30, "", ""],
].map(([name, price, noodle, soup], productId) => ({
  name: String(name),
  price: Number(price),
  basePrice: Number(price),
  productId,
  qty: 1,
  note: "",
  options: soup ? [String(noodle), String(soup), "ธรรมดา", "ไม่เผ็ด"] : [],
  detail: [noodle, soup].filter(Boolean).join(" · "),
}));
// Keep existing product IDs stable for receipts already saved on the device.
const categoryIds = [1, 1, 1, 1, 1, 1, 1, 2, 3, 4, 1, 2, 2, 2, 3, 3, 3, 4];
export const categoryOf = (id: number) => categoryIds[id];
// One filter per category set up on the web, in the web's order.
// names[0] is "ทั้งหมด"; members are indexes into names. Empty ones are dropped.
export function categoryFilters(names: string[], itemCategories: number[]) {
  return [
    { label: names[0], members: [] as number[] },
    ...names
      .map((label, index) => ({ label, members: [index] }))
      .filter((_, index) => index && itemCategories.includes(index)),
  ];
}
export const isMeal = (line: Line) => line.categoryName === "อาหารจานเดียว";

export function prepareOptions(line: Line): Line {
  if (!isMeal(line) || line.options.length) return line;
  return { ...line, options: ["", "", "ธรรมดา", "ไม่เผ็ด"] };
}

export const extras: Record<string, number> = {
  พิเศษ: 10,
  กากหมูเจียว: 10,
  หมูแดง: 15,
  เกี๊ยวหมู: 15,
  ไข่ต้มยางมะตูม: 10,
};
export function customize(line: Line, options: string[]): Line {
  const base = line.basePrice ?? catalog[line.productId]?.price ?? line.price;
  return {
    ...line,
    basePrice: base,
    options,
    price:
      base +
      options.reduce((sum, key) => sum + (extras[key] ?? 0), 0),
    detail: options.filter(Boolean).join(" · "),
  };
}
