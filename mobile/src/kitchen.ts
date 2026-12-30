import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE } from "./api";
import { waitingLines } from "./bills";
import type { Line } from "./model";
import { authFetch } from "./session";

export type KitchenItem = { name: string; qty: number; detail: string; note: string };
export type KitchenTicket = {
  id: string;
  table: string;
  items: KitchenItem[];
  createdAt: string;
  doneAt: string | null;
};

export const tableLabel = (table: string) =>
  table === "กลับบ้าน" ? table : table ? "โต๊ะ " + table : "หน้าร้าน";

const URL = API_BASE + "/kitchen-tickets";
const OUTBOX = "pos.kitchen.outbox";
// One change to the outbox at a time, so a send cannot drop a newer ticket.
let queue: Promise<unknown> = Promise.resolve();
const next = <R>(work: () => Promise<R>) => {
  const result = queue.then(work);
  queue = result.catch(() => undefined);
  return result;
};

async function read(): Promise<object[]> {
  const raw = await AsyncStorage.getItem(OUTBOX);
  return raw ? (JSON.parse(raw) as object[]) : [];
}

/** Sends what is waiting. Tickets stay on the tablet until the server has them. */
export function flushKitchen() {
  return next(async () => {
    let tickets = await read();
    while (tickets.length) {
      const response = await authFetch(URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tickets[0]),
      });
      // 400 will never succeed, so it must not block the tickets behind it.
      if (!response.ok && response.status !== 400) throw new Error("Could not reach the kitchen");
      tickets = tickets.slice(1);
      await AsyncStorage.setItem(OUTBOX, JSON.stringify(tickets));
    }
  });
}

/** Queues the lines not yet ordered, then tries to send them. */
export async function sendToKitchen(table: string, lines: Line[]) {
  const items = waitingLines(lines).map((line) => ({
    remoteId: line.remoteId,
    name: line.name,
    qty: line.qty,
    detail: line.detail,
    note: line.note,
  }));
  if (!items.length) return;
  const id = Date.now() + "-" + Math.random().toString(36).slice(2, 10);
  await next(async () =>
    AsyncStorage.setItem(OUTBOX, JSON.stringify([...(await read()), { id, table, items }])),
  );
  // Offline is fine: the retry sends it later.
  await flushKitchen().catch(() => undefined);
}

export async function fetchTickets(): Promise<KitchenTicket[]> {
  const response = await authFetch(URL, { headers: { "Cache-Control": "no-cache" } });
  if (!response.ok) throw new Error("Could not load kitchen tickets");
  return response.json();
}

export async function updateTicket(id: string, change: { done: boolean } | { served: true }) {
  const response = await authFetch(URL + "/" + encodeURIComponent(id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change),
  });
  if (!response.ok) throw new Error("Could not update the ticket");
}
