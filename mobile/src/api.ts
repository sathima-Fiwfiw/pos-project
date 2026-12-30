import { catalog as staticCatalog, categories as staticCategories, categoryOf as staticCategoryOf } from "./catalog";
import type { Line } from "./model";
import { authFetch } from "./session";

export const API_BASE = (
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000"
).replace(/\/+$/, "");

type ApiCategory = {
  id: string;
  name: string;
  displayOrder: number;
  productCount: number;
  badgeColor: string;
  showOnTablet: boolean;
  isActive: boolean;
};

type ApiProduct = {
  id: string;
  name: string;
  sku: string;
  category: string;
  categoryId: string | null;
  price: number;
  isAvailable: boolean;
  stockMode: string;
  recipeCost: number;
  iconBg: string;
  iconColor: string;
  imageUrl: string | null;
};

export type LiveCatalog = {
  categories: string[];
  // Web colour of each entry in categories, same order.
  categoryColors?: string[];
  items: Line[];
  categoryOfId: Record<number, number>;
  soldOutIds: number[];
  fromApi: boolean;
};

export function resolveImageUrl(imageUrl?: string | null): string | null {
  if (!imageUrl) return null;
  if (
    imageUrl.startsWith("http://") ||
    imageUrl.startsWith("https://") ||
    imageUrl.startsWith("data:")
  ) {
    return imageUrl;
  }
  if (imageUrl.startsWith("/")) {
    return `${API_BASE}${imageUrl}`;
  }
  return `${API_BASE}/${imageUrl}`;
}

export function getFallbackCatalog(): LiveCatalog {
  const categoryOfId: Record<number, number> = {};
  for (const item of staticCatalog) {
    categoryOfId[item.productId] = staticCategoryOf(item.productId);
  }
  return {
    categories: staticCategories,
    items: staticCatalog,
    categoryOfId,
    soldOutIds: [],
    fromApi: false,
  };
}

function hashProductId(remoteId: string, used: Set<number>): number {
  let hash = 0;
  for (let i = 0; i < remoteId.length; i++) {
    hash = (hash * 31 + remoteId.charCodeAt(i)) >>> 0;
  }
  let id = 100 + (hash % 900000);
  while (used.has(id)) id++;
  return id;
}

function inferOptions(name: string, category: string): { options: string[]; detail: string } {
  if (category === "ก๋วยเตี๋ยว") {
    const noodle =
      ["เส้นใหญ่", "บะหมี่", "หมี่ขาว", "วุ้นเส้น", "เส้นเล็ก"].find((n) =>
        name.includes(n),
      ) ?? "เส้นเล็ก";
    const soup =
      ["ต้มยำ", "น้ำตก", "เย็นตาโฟ", "แห้ง", "น้ำใส"].find((s) =>
        name.includes(s),
      ) ?? "น้ำใส";
    return {
      options: [noodle, soup, "ธรรมดา", "ไม่เผ็ด"],
      detail: `${noodle} · ${soup}`,
    };
  }
  if (category === "เกาเหลา") {
    const soup =
      ["ต้มยำ", "น้ำตก", "เย็นตาโฟ", "น้ำใส"].find((s) => name.includes(s)) ??
      "น้ำใส";
    return {
      options: ["", soup, "ธรรมดา", "ไม่เผ็ด"],
      detail: soup,
    };
  }
  return { options: [], detail: "" };
}

function inferIconId(category: string): number {
  if (category === "เครื่องดื่ม" || category === "ชานมไข่มุก") return 9;
  if (category === "ของทานเล่น") return 8;
  if (category === "เกาเหลา") return 7;
  if (category === "ก๋วยเตี๋ยว") return 0;
  return 6;
}

export async function fetchLiveCatalog(): Promise<LiveCatalog> {
  const [catRes, prodRes] = await Promise.all([
    authFetch(`${API_BASE}/categories`, {
      headers: { Accept: "application/json", "Cache-Control": "no-cache" },
    }),
    authFetch(`${API_BASE}/products`, {
      headers: { Accept: "application/json", "Cache-Control": "no-cache" },
    }),
  ]);

  if (!catRes.ok || !prodRes.ok) {
    throw new Error(`API error (${catRes.status}/${prodRes.status})`);
  }

  const rawCategories: ApiCategory[] = await catRes.json();
  const rawProducts: ApiProduct[] = await prodRes.json();

  const visibleCategories = rawCategories
    .filter((c) => c.showOnTablet !== false)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const categoryNames =
    visibleCategories.length > 0
      ? visibleCategories.map((c) => c.name)
      : [...new Set(rawProducts.map((p) => p.category).filter(Boolean))];

  const categories = ["ทั้งหมด", ...categoryNames];
  const categoryColors = categories.map(
    (name) => visibleCategories.find((c) => c.name === name)?.badgeColor ?? "",
  );
  const catIndexByName = new Map<string, number>();
  categoryNames.forEach((name, idx) => catIndexByName.set(name, idx + 1));

  const staticByName = new Map(staticCatalog.map((item) => [item.name, item]));
  const usedIds = new Set<number>();
  const items: Line[] = [];
  const categoryOfId: Record<number, number> = {};
  const soldOutIds: number[] = [];

  for (const p of rawProducts) {
    const catIdx = catIndexByName.get(p.category);
    if (!catIdx) continue;

    const matched = staticByName.get(p.name);
    const productId =
      matched && !usedIds.has(matched.productId)
        ? matched.productId
        : hashProductId(p.id, usedIds);
    usedIds.add(productId);

    const { options, detail } = matched
      ? { options: [...matched.options], detail: matched.detail }
      : inferOptions(p.name, p.category);

    const price = Number(p.price);
    const line: Line = {
      productId,
      remoteId: p.id,
      name: p.name,
      price,
      basePrice: price,
      qty: 1,
      note: "",
      options,
      detail,
      imageUrl: resolveImageUrl(p.imageUrl),
      categoryName: p.category,
      iconId: matched ? matched.productId : inferIconId(p.category),
    };

    items.push(line);
    categoryOfId[productId] = catIdx;
    if (!p.isAvailable) {
      soldOutIds.push(productId);
    }
  }

  return {
    categories,
    categoryColors,
    items,
    categoryOfId,
    soldOutIds,
    fromApi: true,
  };
}

export type LiveTable = {
  id: string;
  name: string;
  zone: string;
  seats: number;
  displayOrder: number;
  isActive: boolean;
  branchId: string;
};

export type LiveStore = {
  id: string;
  code: string;
  name: string;
  status: "active" | "setup";
  phone: string;
  address: string;
  vatRate: number;
  serviceChargeRate: number;
  promptPayId: string;
  receiptHeader: string;
  receiptFooter: string;
  tables: LiveTable[];
};

export async function fetchLiveStores(): Promise<LiveStore[]> {
  const res = await authFetch(`${API_BASE}/stores`, {
    headers: { Accept: "application/json", "Cache-Control": "no-cache" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch stores (${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data) ? (data as LiveStore[]) : [];
}

export async function setStoreOpen(
  storeId: string,
  isOpen: boolean,
): Promise<void> {
  const res = await authFetch(`${API_BASE}/stores/${encodeURIComponent(storeId)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ isOpen }),
  });
  if (!res.ok) {
    throw new Error(`Failed to update store (${res.status})`);
  }
}

export async function setProductAvailability(
  remoteId: string,
  isAvailable: boolean,
): Promise<void> {
  const res = await authFetch(`${API_BASE}/products/${encodeURIComponent(remoteId)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ isAvailable }),
  });
  if (!res.ok) {
    throw new Error(`Failed to update availability (${res.status})`);
  }
}
