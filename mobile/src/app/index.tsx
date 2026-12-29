import { Entrance } from "../Motion";
import { colors, radii, spacing } from "../theme/tokens";
import SideBar, { sideWidth } from "../SideBar";
import { demo, readSession, salesKey, allowed } from "../access";
import type { BranchSession } from "../types/pos";
import { useState, useEffect, useRef, useCallback } from "react";
import { View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Utensils, Armchair } from "lucide-react-native";
import { Order, subtotal, type Line } from "../model";
import {
  canChange,
  dueOf,
  mergeTables,
  moveTable,
  payShare,
  shareOf,
  switchTable,
  discountNow,
  takeLines,
  markOrdered,
  toggleSoldOut,
  unmergeTables,
  updateBill,
  type Book,
} from "../bills";
import { Btn, T, Theme, light, night } from "../ui";
import Menu from "../Menu";
import type { Choice } from "../SplitBill";
import Checkout from "../Checkout";
import Overview from "../Overview";
import { syncRegister } from "../register-sync";
import {
  API_BASE,
  fetchLiveCatalog,
  fetchLiveStores,
  getFallbackCatalog,
  setProductAvailability,
  type LiveCatalog,
  type LiveStore,
} from "../api";

function catalogSoldOut(
  catalog: LiveCatalog,
  pending: Record<string, boolean>,
) {
  const serverSoldOut = new Set(catalog.soldOutIds);
  return catalog.items
    .filter(({ remoteId, productId }) => {
      const available = remoteId ? pending[remoteId] : undefined;
      return available === undefined
        ? serverSoldOut.has(productId)
        : !available;
    })
    .map(({ productId }) => productId);
}

export default function POS() {
  const [session, setSession] = useState<BranchSession | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (demo) return;
    let live = true;
    readSession()
      .then((s) => {
        if (live) setSession(s);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  if (!allowed(session, "pos.order"))
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: light.bg,
          gap: 16,
        }}
      >
        <T>{failed || session ? "ไม่สามารถเข้าถึงหน้าขายได้" : "กำลังตรวจสอบสิทธิ์…"}</T>
        {(failed || session) && (
          <Btn
            on={() => {
              setFailed(false);
              setSession(null);
              retry((n) => n + 1);
            }}
          >
            ลองอีกครั้ง
          </Btn>
        )}
      </View>
    );
  return <Register key={salesKey(session)} session={session} />;
}
async function readStore(key: string) {
  const [snapshot, data, open, sold] = await AsyncStorage.multiGet([
    key + ".snapshot",
    key,
    key + ".open",
    key + ".soldout",
  ]);
  const current = snapshot[1]
    ? (JSON.parse(snapshot[1]) as { book: Book; sales: Order[] })
    : null;
  return {
    orders: current?.sales ?? (data[1] ? (JSON.parse(data[1]) as Order[]) : []),
    book:
      current?.book ??
      (open[1] ? (JSON.parse(open[1]) as Book) : { table: "", bills: {} }),
    soldOut: sold[1] ? (JSON.parse(sold[1]) as number[]) : [],
  };
}

function saveStore(key: string, book: Book, sales: Order[]) {
  return AsyncStorage.setItem(
    key + ".snapshot",
    JSON.stringify({ book, sales }),
  );
}

function Register({ session }: { session: BranchSession | null }) {
  const key = salesKey(session);
  const [dark, toggle] = useState(false);
  const c = dark ? night : light;
  const [time, tick] = useState(new Date());
  const [book, setBook] = useState<Book>({ table: "", bills: {} });
  const { table } = book;
  const items = book.bills[table]?.items ?? [];
  const discount = book.bills[table]?.discount ?? 0;
  const soldKey = key + ".soldout";
  const catalogKey = key + ".catalog." + API_BASE;
  const pendingKey = catalogKey + ".availability";
  const pendingAvailability = useRef<Record<string, boolean>>({});
  const loadingCatalog = useRef(false);
  const [availabilityPending, setAvailabilityPending] = useState(false);
  const [soldOut, setSoldOut] = useState<number[]>([]);
  // What stays on the table once the bill on the checkout screen is paid.
  const [after, setAfter] = useState<{
    rest: Line[];
    owed: number;
    left: number;
    // The discount the unpaid items still carry.
    discount: number;
  }>({ rest: [], owed: 0, left: 0, discount: 0 });
  const [orders, setOrders] = useState<Order[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const syncingRegister = useRef(false);
  const [registerPending, setRegisterPending] = useState(false);
  const [sale, setSale] = useState<Order | null>(null);
  const { page, store: storeParam } = useLocalSearchParams<{
    page?: string;
    store?: string;
  }>();
  const go = (nextPage: string) =>
    router.setParams(
      storeParam ? { page: nextPage, store: storeParam } : { page: nextPage },
    );
  const menu = () => go("menu");
  const storesKey = key + ".stores." + API_BASE;
  const [liveStores, setLiveStores] = useState<LiveStore[]>([]);
  const tabs = [
    { id: "menu", label: "เมนู", Icon: Utensils },
    { id: "tables", label: "โต๊ะ", Icon: Armchair },
  ];
  const current = tabs.find((tab) => tab.id === (page || "menu")) ?? tabs[0];
  const { width } = useWindowDimensions();
  const [refreshing, refresh] = useState(false);
  const [liveCatalog, setLiveCatalog] = useState<LiveCatalog>(() =>
    getFallbackCatalog(),
  );
  const [catalogStatus, setCatalogStatus] = useState<
    "loading" | "live" | "offline"
  >("loading");
  const loadCatalog = useCallback(async () => {
    if (loadingCatalog.current) return;
    loadingCatalog.current = true;
    try {
      for (const [id, available] of Object.entries(
        pendingAvailability.current,
      )) {
        try {
          await setProductAvailability(id, available);
          if (pendingAvailability.current[id] === available) {
            delete pendingAvailability.current[id];
            await AsyncStorage.setItem(
              pendingKey,
              JSON.stringify(pendingAvailability.current),
            );
          }
        } catch {
          // Keep the local choice until the server acknowledges it.
        }
      }
      const [next, storesData] = await Promise.all([
        fetchLiveCatalog(),
        fetchLiveStores().catch(() => null),
      ]);
      setLiveCatalog(next);
      setSoldOut(catalogSoldOut(next, pendingAvailability.current));
      setCatalogStatus("live");
      await AsyncStorage.setItem(catalogKey, JSON.stringify(next));
      if (storesData && storesData.length > 0) {
        setLiveStores(storesData);
        await AsyncStorage.setItem(storesKey, JSON.stringify(storesData));
      }
    } catch {
      setCatalogStatus("offline");
    } finally {
      setAvailabilityPending(
        Object.keys(pendingAvailability.current).length > 0,
      );
      loadingCatalog.current = false;
    }
  }, [catalogKey, pendingKey, setSoldOut, storesKey]);
  async function reload() {
    if (refreshing) return;
    refresh(true);
    try {
      if (!ready) await restoreRegister();
      await loadCatalog();
      tick(new Date());
      setError("");
    } catch {
      setError("โหลดประวัติการขายไม่สำเร็จ");
    } finally {
      refresh(false);
    }
  }
  const restoreRegister = useCallback(async () => {
    const [stored, entries] = await Promise.all([
      readStore(key),
      AsyncStorage.multiGet([catalogKey, pendingKey, storesKey]),
    ]);
    const cached = entries[0][1];
    const pending = entries[1][1];
    const cachedStores = entries[2][1];
    pendingAvailability.current = pending ? JSON.parse(pending) : {};
    setAvailabilityPending(Object.keys(pendingAvailability.current).length > 0);
    if (cached) {
      const catalog: LiveCatalog = JSON.parse(cached);
      setLiveCatalog(catalog);
      stored.soldOut = catalogSoldOut(catalog, pendingAvailability.current);
    }
    if (cachedStores) {
      try {
        const parsed: LiveStore[] = JSON.parse(cachedStores);
        if (Array.isArray(parsed)) setLiveStores(parsed);
      } catch {
        // Ignore corrupt cached stores
      }
    }
    setSoldOut(stored.soldOut);
    setOrders(stored.orders);
    setBook(stored.book);
    setReady(true);
  }, [
    catalogKey,
    key,
    pendingKey,
    setAvailabilityPending,
    setBook,
    setOrders,
    setReady,
    setSoldOut,
    storesKey,
  ]);
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 10000);
    const retry = setInterval(() => {
      if (Object.keys(pendingAvailability.current).length) void loadCatalog();
    }, 15000);
    restoreRegister()
      .then(() => {
        void loadCatalog();
      })
      .catch(() => setError("อ่านบิลในเครื่องไม่ได้ กรุณาเปิดแอปใหม่"));
    return () => {
      clearInterval(timer);
      clearInterval(retry);
    };
  }, [loadCatalog, restoreRegister]);
  useEffect(() => {
    if (!ready) return;
    saveStore(key, book, orders).catch(() => setError("บันทึกบิลที่ค้างไว้ไม่สำเร็จ"));
  }, [book, key, orders, ready]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    let saved = false;
    async function upload() {
      if (!active || saved) return;
      if (syncingRegister.current) return;
      syncingRegister.current = true;
      try {
        await syncRegister(key, book, orders);
        saved = true;
        if (active) setRegisterPending(false);
      } catch {
        // Keep the current local sale and retry while this register is open.
        // Only a failed send is worth telling the cashier about.
        if (active) setRegisterPending(true);
      } finally {
        syncingRegister.current = false;
      }
    }
    const initial = setTimeout(() => void upload(), 300);
    const retry = setInterval(() => void upload(), 5000);
    return () => {
      active = false;
      clearTimeout(initial);
      clearInterval(retry);
    };
  }, [book, key, orders, ready]);
  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(soldKey, JSON.stringify(soldOut)).catch(() =>
      setError("บันทึกรายการของหมดไม่สำเร็จ"),
    );
  }, [soldOut, soldKey, ready]);
  function order() {
    if (!ready) return;
    // The kitchen needs to know where it goes.
    if (!table) return go("tables");
    // Stay on this page: only the lines change from waiting to ordered.
    setBook(markOrdered);
  }
  function pay(choice?: Choice) {
    if (!allowed(session, "pos.checkout")) {
      setError("ไม่มีสิทธิ์ชำระเงิน");
      return;
    }
    const time = Date.now();
    const bill = book.bills[table];
    const paidBefore = bill?.paid;
    const sale = { id: "#" + time, time, table, method: "", paidBefore };
    if (choice && "people" in choice) {
      const total = shareOf(bill, choice.people);
      const done = bill?.split?.done ?? 0;
      setAfter({
        rest: [],
        owed: dueOf(bill) - total,
        left: choice.people,
        discount,
      });
      setSale({
        ...sale,
        items,
        total,
        discount,
        share: "หารเท่า คนที่ " + (done + 1) + "/" + (done + choice.people),
      });
    } else {
      const split = takeLines(
        items,
        choice?.picks ?? items.map((line) => line.qty),
      );
      const off = discountNow(discount, split.paid, split.rest);
      const kept = discount - off;
      setAfter({
        rest: split.rest,
        owed: subtotal(split.rest) - kept,
        left: 0,
        discount: kept,
      });
      setSale({
        ...sale,
        items: split.paid,
        total: Math.max(0, subtotal(split.paid) - off - (paidBefore ?? 0)),
        discount: off,
      });
    }
    go("pay");
  }
  async function confirm(method: string) {
    if (lock.current || !sale || !ready || sale.method) return;
    lock.current = true;
    setBusy(true);
    const order = { ...sale, method, time: Date.now() };
    const history = [order, ...orders];
    try {
      if (session) {
        const current = await readSession();
        if (
          current.user.id !== session.user.id ||
          salesKey(current) !== key ||
          !allowed(current, "pos.checkout") ||
          !allowed(current, "pos.order")
        ) {
          setError("สิทธิ์หรือสาขาเปลี่ยนไป กรุณาเปิดแอปใหม่");
          return;
        }
      }
      const remaining = after.left
        ? payShare(book, order.total, after.left, order.id)
        : updateBill(book, { items: after.rest, discount: after.discount });
      const next =
        after.left || after.rest.length
          ? remaining
          : { ...remaining, table: "" };
      await saveStore(key, next, history);
      setOrders(history);
      setSale(order);
      setBook(next);
      setError("");
    } catch {
      setError("บันทึกไม่สำเร็จ กรุณาตรวจสอบพื้นที่แล้วลองอีกครั้ง");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const activeStore =
    (storeParam
      ? liveStores.find(
          (s) =>
            s.id === storeParam ||
            s.code.toLowerCase() === storeParam.toLowerCase(),
        )
      : undefined) ??
    liveStores.find((s) => s.status === "active") ??
    liveStores[0];
  const liveTableNames = activeStore
    ? activeStore.tables.filter((t) => t.isActive).map((t) => t.name)
    : undefined;

  const checkout = sale && page === "pay";
  return (
    <Theme.Provider value={c}>
      <View style={{ flex: 1, flexDirection: "row", backgroundColor: c.bg }}>
        {!checkout && (
          <SideBar
            width={sideWidth(width)}
            tabs={tabs}
            current={current.id}
            onTab={go}
            time={time}
            refreshing={refreshing}
            onRefresh={reload}
            dark={dark}
            onTheme={() => toggle(!dark)}
            initials={session ? session.user.name.slice(0, 2) : "สม"}
            storeName={activeStore?.name}
          />
        )}
        <View style={{ flex: 1 }}>
          <Entrance key={checkout ? "pay" : page || "menu"}>
            {checkout ? (
              <Checkout
                order={sale}
                receipt={!!sale.method}
                remaining={after.owed}
                busy={busy}
                confirm={confirm}
                back={() => {
                  setSale(null);
                  setError("");
                  menu();
                }}
              />
            ) : page === "tables" ? (
              <Overview
                book={book}
                tableNames={liveTableNames}
                storeName={activeStore?.name}
                onMenu={menu}
                onTable={(t) => {
                  setBook((b) => switchTable(b, t));
                  menu();
                }}
                onUnmerge={(key) => setBook((b) => unmergeTables(b, key))}
                onMove={(from, to) => setBook((b) => moveTable(b, from, to))}
                onMerge={(tables) => {
                  setBook((b) => mergeTables(b, tables));
                  menu();
                }}
              />
            ) : (
              <Menu
                items={items}
                setItems={(next, editedIndex) =>
                  setBook((b) =>
                    canChange(b.bills[b.table]?.items ?? [], next, soldOut)
                      ? updateBill(b, { items: next }, editedIndex)
                      : b,
                  )
                }
                soldOut={soldOut}
                toggleSold={(id) => {
                  if (!ready) return;
                  const willBeSoldOut = !soldOut.includes(id);
                  setSoldOut((list) => toggleSoldOut(list, id));
                  const target = liveCatalog.items.find(
                    (item) => item.productId === id,
                  );
                  if (target?.remoteId) {
                    pendingAvailability.current[target.remoteId] =
                      !willBeSoldOut;
                    setAvailabilityPending(true);
                    void AsyncStorage.setItem(
                      pendingKey,
                      JSON.stringify(pendingAvailability.current),
                    )
                      .then(() => loadCatalog())
                      .catch(() => setError("บันทึกสถานะของหมดในเครื่องไม่สำเร็จ"));
                  }
                }}
                menuItems={liveCatalog.items}
                menuCategories={liveCatalog.categories}
                categoryOfId={liveCatalog.categoryOfId}
                sourceStatus={catalogStatus}
                discount={discount}
                bill={book.bills[table]}
                setDiscount={(n) =>
                  setBook((b) => updateBill(b, { discount: n }))
                }
                table={table}
                setTable={(t) => setBook((b) => switchTable(b, t))}
                choose={() => go("tables")}
                order={order}
                pay={(choice) => {
                  if (ready) pay(choice);
                }}
              />
            )}
          </Entrance>
          {/* Floats over the page: a notice must never push it around. */}
          {!!(error || registerPending || availabilityPending) && (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: spacing.sm,
                alignSelf: "center",
                backgroundColor: c.panel,
                borderColor: c.line,
                borderWidth: 1,
                borderRadius: radii.pill,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.xs,
              }}
            >
              {!!error && <T color={colors.danger}>{error}</T>}
              {registerPending && <T color={c.muted}>รอซิงก์บิลและยอดขาย</T>}
              {availabilityPending && <T color={c.muted}>รอซิงก์สถานะของหมด</T>}
            </View>
          )}
        </View>
      </View>
    </Theme.Provider>
  );
}
