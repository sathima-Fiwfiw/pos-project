import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useEffect, useState } from "react";
import { toMenu, type MenuData, type Product } from "./menuData";

const base = (
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000"
).replace(/\/$/, "");
// The last menu read, so the shop can keep selling if the server is away.
const cacheKey = "pos.menu.v1";
const empty: MenuData = { categories: [], products: [] };

async function request(path: string, init?: RequestInit) {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 8000);
  try {
    const response = await fetch(base + path, {
      ...init,
      headers: { "Content-Type": "application/json" },
      signal: timeout.signal,
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchMenu() {
  const [categories, products] = await Promise.all([
    request("/categories"),
    request("/products"),
  ]);
  const menu = toMenu(categories, products, base);
  AsyncStorage.setItem(cacheKey, JSON.stringify(menu)).catch(() => {});
  return menu;
}

export const Products = createContext<Product[]>([]);

export function useMenu() {
  const [menu, setMenu] = useState(empty);
  const [notice, setNotice] = useState("กำลังโหลดเมนู…");

  const refresh = useCallback(
    () =>
      fetchMenu().then(
        (next) => {
          setMenu(next);
          setNotice("");
        },
        () => setNotice("เชื่อมต่อ backend ไม่ได้ เมนูและราคาอาจไม่ใช่ข้อมูลล่าสุด"),
      ),
    [],
  );

  useEffect(() => {
    AsyncStorage.getItem(cacheKey)
      .then((cached) => {
        if (cached)
          setMenu((now) => (now.products.length ? now : JSON.parse(cached)));
      })
      .catch(() => {})
      .then(refresh);
    const timer = setInterval(refresh, 30000);
    return () => clearInterval(timer);
  }, [refresh]);

  // Sold out is the back office's "open for sale" switch.
  async function setAvailable(productId: string, available: boolean) {
    try {
      await request("/products/" + productId, {
        method: "PATCH",
        body: JSON.stringify({ isAvailable: available }),
      });
      await refresh();
    } catch {
      setNotice("บันทึกสถานะของหมดไม่สำเร็จ ตรวจการเชื่อมต่อ backend");
    }
  }

  return { menu, notice, refresh, setAvailable };
}
