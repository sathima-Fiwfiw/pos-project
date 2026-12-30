export type Line = {
  productId: number;
  name: string;
  price: number;
  qty: number;
  // How many of these have been ordered; the rest still wait.
  sent?: number;
  detail: string;
  options: string[];
  note: string;
  remoteId?: string;
  basePrice?: number;
  imageUrl?: string | null;
  categoryName?: string;
  iconId?: number;
};
export type Order = {
  id: string;
  time: number;
  table: string;
  items: Line[];
  total: number;
  discount: number;
  method: string;
  // One person's share of an equally split bill.
  share?: string;
  paidBefore?: number;
  // The same on every sale taken from one bill, so its stock leaves once.
  billId?: string;
  // Set when the sale is cancelled. The record is kept.
  voided?: Void;
};
export type Void = { time: number; reason: string; by: string };
export const money = (value: number) => "฿" + value.toLocaleString("en-US");
export const subtotal = (items: Line[]) =>
  items.reduce((sum, item) => sum + item.qty * item.price, 0);
