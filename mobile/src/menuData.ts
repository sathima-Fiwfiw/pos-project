// Turns the back office's categories and products into the tablet's menu.
type ApiCategory = {
  id: string;
  name: string;
  displayOrder: number;
  showOnTablet: boolean;
};
type ApiProduct = {
  id: string;
  name: string;
  price: number;
  categoryId: string | null;
  isAvailable: boolean;
  imageUrl: string | null;
  iconBg: string;
  iconColor: string;
};
export type Product = {
  productId: string;
  name: string;
  price: number;
  // "" when the product has no category.
  category: string;
  available: boolean;
  image?: string;
  iconBg: string;
  iconColor: string;
};
export type MenuData = { categories: string[]; products: Product[] };

export function toMenu(
  categories: ApiCategory[],
  products: ApiProduct[],
  base: string,
): MenuData {
  const sorted = [...categories].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );
  const byId = new Map(sorted.map((c) => [c.id, c]));
  return {
    categories: sorted.filter((c) => c.showOnTablet).map((c) => c.name),
    products: products
      .filter((p) => byId.get(p.categoryId ?? "")?.showOnTablet !== false)
      .map((p) => ({
        productId: p.id,
        name: p.name,
        // The tablet charges whole baht.
        price: Math.round(p.price),
        category: byId.get(p.categoryId ?? "")?.name ?? "",
        available: p.isAvailable,
        image: p.imageUrl
          ? /^(https?:|data:)/.test(p.imageUrl)
            ? p.imageUrl
            : base + p.imageUrl
          : undefined,
        iconBg: p.iconBg,
        iconColor: p.iconColor,
      })),
  };
}
