import { useCallback, useEffect, useState } from "react";
import { fetchTickets, flushKitchen, type KitchenTicket } from "./kitchen";

/** Open tickets, checked every few seconds. The last list stays while offline. */
export function useTickets() {
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [offline, setOffline] = useState(false);
  const reload = useCallback(
    () =>
      flushKitchen()
        .then(fetchTickets)
        .then((next) => {
          setTickets(next);
          setOffline(false);
        })
        .catch(() => setOffline(true)),
    [],
  );
  useEffect(() => {
    void reload();
    const timer = setInterval(() => void reload(), 4000);
    return () => clearInterval(timer);
  }, [reload]);
  return { tickets, offline, reload };
}
