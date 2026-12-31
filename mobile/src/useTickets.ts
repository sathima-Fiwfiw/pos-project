import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { fetchTickets, flushKitchen, type KitchenTicket } from "./kitchen";
import { keepFinished } from "./kitchen-board";

const FINISHED_KEY = "pos.kitchen.finished";

/**
 * Open tickets, checked every few seconds. The last list stays while offline.
 * Finished ones are kept on this tablet for a day.
 */
export function useTickets() {
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  // Null until the saved list is read, so an empty one never overwrites it.
  const [finished, setFinished] = useState<KitchenTicket[] | null>(null);
  const [offline, setOffline] = useState(false);
  const reload = useCallback(
    () =>
      flushKitchen()
        .then(fetchTickets)
        .then((next) => {
          setTickets(next);
          setFinished((saved) => {
            if (!saved) return saved;
            const kept = keepFinished(saved, next, Date.now());
            return JSON.stringify(kept) === JSON.stringify(saved) ? saved : kept;
          });
          setOffline(false);
        })
        .catch(() => setOffline(true)),
    [],
  );
  useEffect(() => {
    void AsyncStorage.getItem(FINISHED_KEY)
      .then((raw) => setFinished(raw ? (JSON.parse(raw) as KitchenTicket[]) : []))
      .catch(() => setFinished([]))
      .then(reload);
    const timer = setInterval(() => void reload(), 4000);
    return () => clearInterval(timer);
  }, [reload]);
  useEffect(() => {
    if (finished)
      AsyncStorage.setItem(FINISHED_KEY, JSON.stringify(finished)).catch(() => undefined);
  }, [finished]);
  return { tickets, finished: finished ?? [], offline, reload };
}
