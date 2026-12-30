import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE } from "./api";
import type { Book } from "./bills";
import type { Order } from "./model";
import { authFetch } from "./session";

export async function syncRegister(key: string, book: Book, sales: Order[]) {
  const storageKey = key + ".register";
  const url = API_BASE + "/pos-registers";
  let id = await AsyncStorage.getItem(storageKey);
  if (!id) {
    const response = await authFetch(url, { method: "POST" });
    if (!response.ok) throw new Error("Could not register POS");
    const created: { id: string } = await response.json();
    id = created.id;
    await AsyncStorage.setItem(storageKey, id);
  }
  const response = await authFetch(url, {
    method: "PUT",
    headers: {
      "X-Register-Id": id,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ book, sales }),
  });
  if (response.status === 404) await AsyncStorage.removeItem(storageKey);
  if (!response.ok) throw new Error("Could not sync POS register");
}
