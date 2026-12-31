import { Entrance } from "../Motion";
import PaymentNotice, { type PaymentResult } from "../payment-notice";
import { radii, spacing, touch } from "../theme/tokens";
import SideBar from "../SideBar";
import { CloseShopDialog, ShopClosed } from "../ShopClosed";
import { CancelReason } from "../CancelReason";
import { SalesHistory } from "../SalesHistory";
import { salesKey, allowed, toBranchSession } from "../access";
import { Login, SignOutDialog } from "../Login";
import { KitchenScreen } from "../KitchenScreen";
import { flushKitchen, sendToKitchen, tellCancelled, tellMoved } from "../kitchen";
import { loadSession, onSessionChange, signOut, type StoredSession } from "../session";
import type { BranchSession } from "../types/pos";
import { useState, useEffect, useRef, useCallback } from "react";
import { ActivityIndicator, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Utensils, Armchair, X, CheckCircle2 } from "lucide-react-native";
import { Order, subtotal, type Line } from "../model";
import {
  cancelledLines,
  cancelledSale,
  orderedLines,
  voidedLines,
  keyFor,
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
  settleItems,
  updateBill,
  openBillKeys,
  billIdFor,
  voidSale,
  type Book,
} from "../bills";
import { Btn, T, Theme, light, night, row, useWorkspace } from "../ui";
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
  setStoreOpen,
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
  // undefined while the saved sign-in is being read.
  const [stored, setStored] = useState<StoredSession | null | undefined>(undefined);
  useEffect(() => {
    const stop = onSessionChange(setStored);
    loadSession()
      .then(setStored)
      .catch(() => setStored(null));
    return stop;
  }, []);
  if (stored === undefined) return null;
  if (!stored) return <Login />;
  if (stored.user.role === "KITCHEN") return <KitchenScreen />;
  return <Register key={stored.user.id} session={toBranchSession(stored.user)} />;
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

function Register({ session }: { session: BranchSession }) {
  const key = salesKey;
  const [signingOut, setSigningOut] = useState(false);
  const [history, setHistory] = useState(false);
  const [dark, toggle] = useState(false);
  const c = dark ? night : light;
  const [time, tick] = useState(new Date());
  const [book, setBook] = useState<Book>({ table: "", bills: {} });
  const { table } = book;
  const items = book.bills[table]?.items ?? [];
  const discount = book.bills[table]?.discount ?? 0;
  const soldKey = key + ".soldout";
  const closedKey = key + ".closed";
  const [closed, setClosed] = useState(false);
  const [closing, setClosing] = useState(false);
  // Set once this tablet has ever opened or closed, so a restart sends it again.
  const [reportShop, setReportShop] = useState(false);
  const shopQueue = useRef(Promise.resolve());
  const catalogKey = key + ".catalog." + API_BASE;
  const pendingKey = catalogKey + ".availability";
  const pendingAvailability = useRef<Record<string, boolean>>({});
  const catalogQueue = useRef(Promise.resolve());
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
  // A change that drops ordered dishes, held until someone says why.
  const [cancelling, setCancelling] = useState<{
    next: Line[];
    editedIndex?: number;
    lines: Line[];
  } | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const syncingRegister = useRef(false);
  const [registerPending, setRegisterPending] = useState(false);
  const [sale, setSale] = useState<Order | null>(null);
  // Shown over the menu after a payment, long enough to count out the change.
  const [paidNotice, setPaidNotice] = useState<PaymentResult | null>(null);
  useEffect(() => {
    if (!paidNotice) return;
    const timer = setTimeout(() => setPaidNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [paidNotice]);
  // What the kitchen was just told, confirmed briefly on screen.
  const [sentText, setSentText] = useState("");
  useEffect(() => {
    if (!sentText) return;
    const timer = setTimeout(() => setSentText(""), 3000);
    return () => clearTimeout(timer);
  }, [sentText]);
  const { page, store: storeParam } = useLocalSearchParams<{
    page?: string;
    store?: string;
  }>();
  const [ordering, setOrdering] = useState(false);
  const [joinPayInit, setJoinPayInit] = useState<{
    selected: string[];
    payAfter: boolean;
  } | null>(null);
  const [joinFrom, setJoinFrom] = useState<string[]>();
  const go = (nextPage: string, forOrder = false) => {
    setOrdering(forOrder);
    setJoinFrom(undefined);
    if (nextPage !== "tables") setJoinPayInit(null);
    router.setParams(
      storeParam ? { page: nextPage, store: storeParam } : { page: nextPage },
    );
  };
  const menu = () => go("menu");
  const storesKey = key + ".stores." + API_BASE;
  const [liveStores, setLiveStores] = useState<LiveStore[]>([]);
  const tabs = [
    { id: "menu", label: "เมนู", Icon: Utensils },
    { id: "tables", label: "โต๊ะ", Icon: Armchair },
  ];
  const current = tabs.find((tab) => tab.id === (page || "menu")) ?? tabs[0];
  const { phone } = useWorkspace();
  const [refreshing, refresh] = useState(false);
  const [liveCatalog, setLiveCatalog] = useState<LiveCatalog>(() =>
    getFallbackCatalog(),
  );
  const [catalogStatus, setCatalogStatus] = useState<
    "loading" | "live" | "offline"
  >("loading");
  // The saved catalog is what a restart shows, so a sold-out change goes into it too.
  const keepAvailability = useCallback(
    async (remoteId: string, available: boolean) => {
      const raw = await AsyncStorage.getItem(catalogKey);
      if (!raw) return;
      const saved: LiveCatalog = JSON.parse(raw);
      const item = saved.items.find((line) => line.remoteId === remoteId);
      if (!item) return;
      saved.soldOutIds = saved.soldOutIds.filter((id) => id !== item.productId);
      if (!available) saved.soldOutIds.push(item.productId);
      await AsyncStorage.setItem(catalogKey, JSON.stringify(saved));
      setLiveCatalog(saved);
    },
    [catalogKey],
  );
  // pull replaces tables, menu and prices; without it only local sold-out changes are sent.
  const syncCatalog = useCallback(async (pull: boolean) => {
    try {
      for (const [id, available] of Object.entries(
        pendingAvailability.current,
      )) {
        try {
          await setProductAvailability(id, available);
          await keepAvailability(id, available);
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
      if (!pull) return;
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
    }
  }, [catalogKey, keepAvailability, pendingKey, setSoldOut, storesKey]);
  // One at a time, so opening the shop is never dropped behind a retry.
  const loadCatalog = useCallback(
    (pull = true) => {
      catalogQueue.current = catalogQueue.current.then(() => syncCatalog(pull));
      return catalogQueue.current;
    },
    [syncCatalog],
  );
  async function reload() {
    if (refreshing) return;
    refresh(true);
    try {
      if (!ready) await restoreRegister();
      // Shop data waits for the next opening; fetch here only if there is none,
      // or the fetch made at opening failed.
      const saved = await AsyncStorage.multiGet([catalogKey, storesKey]);
      await loadCatalog(
        catalogStatus === "offline" || saved.some(([, value]) => !value),
      );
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
      AsyncStorage.multiGet([catalogKey, pendingKey, storesKey, closedKey]),
    ]);
    setClosed(entries[3][1] === "1");
    setReportShop(entries[3][1] !== null);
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
    if (cached) setCatalogStatus("live");
    return !!cached && !!cachedStores;
  }, [
    catalogKey,
    closedKey,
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
      if (Object.keys(pendingAvailability.current).length)
        void loadCatalog(false);
    }, 15000);
    // Shop data changes only when the shop is opened; a restart keeps it.
    restoreRegister()
      .then((saved) => {
        void loadCatalog(!saved);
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
  function setShopClosed(next: boolean) {
    setClosing(false);
    setClosed(next);
    setReportShop(true);
    if (next) menu();
    // Opening picks up tables, menu and prices changed in the back office meanwhile.
    else void loadCatalog();
    AsyncStorage.setItem(closedKey, next ? "1" : "0").catch(() =>
      setError("บันทึกสถานะร้านไม่สำเร็จ"),
    );
  }
  function reviewOrder(open: boolean) {
    if (open && !table) return go("tables", true);
    setOrdering(open);
  }
  function confirmOrder() {
    if (!ready || !ordering || !table) return;
    setOrdering(false);
    sendToKitchen(table, items).catch(() => setError("ส่งรายการเข้าครัวไม่สำเร็จ"));
    setBook(markOrdered);
    // Stays on the menu; the notice says the order went through.
    if (table !== "กลับบ้าน") setSentText("ส่งออเดอร์โต๊ะ " + table + " แล้ว");
  }
  function cancelInKitchen(from: string, lines: Line[]) {
    if (!lines.length) return;
    tellCancelled(from, lines).catch(() => setError("แจ้งครัวว่ายกเลิกไม่สำเร็จ กรุณาบอกครัวเอง"));
    setSentText("แจ้งครัวว่ายกเลิกแล้ว");
  }
  function moveInKitchen(from: string, next: Book, to: string) {
    const lines = orderedLines(book.bills[from]?.items ?? []);
    // The bill is still where it was, so nothing moved.
    if (!lines.length || next.bills[from]) return;
    tellMoved(from, to, lines).catch(() => setError("แจ้งครัวว่าย้ายโต๊ะไม่สำเร็จ กรุณาบอกครัวเอง"));
    setSentText("แจ้งครัวว่าย้ายโต๊ะแล้ว");
  }
  function chooseTable(t: string) {
    // A takeaway bill goes along to the table.
    const next = switchTable(book, t);
    moveInKitchen(book.table, next, next.table);
    setBook(next);
  }
  function changeItems(next: Line[], editedIndex?: number, reason?: string) {
    if (!canChange(items, next, soldOut)) return;
    const lines = cancelledLines(items, next);
    if (lines.length && !reason) return setCancelling({ next, editedIndex, lines });
    setCancelling(null);
    if (lines.length && reason) {
      const voided = { time: Date.now(), reason, by: session.user.name };
      setOrders((list) => [cancelledSale(table, lines, voided), ...list]);
      cancelInKitchen(table, lines);
    }
    setBook((b) => updateBill(b, { items: next }, editedIndex));
  }
  // Saving and uploading follow from the state, and the server returns the stock.
  function voidBill(id: string, reason: string) {
    if (!allowed(session, "pos.void")) return;
    const by = session.user.name;
    const next = voidSale(orders, book, id, { time: Date.now(), reason, by });
    if (next.orders === orders) return;
    cancelInKitchen(orders.find((o) => o.id === id)?.table ?? "", voidedLines(orders, book, id));
    setOrders(next.orders);
    setBook(next.book);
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
  async function confirm(method: string, change: number) {
    if (lock.current || !sale || !ready) return;
    lock.current = true;
    setBusy(true);
    const order = {
      ...sale,
      method,
      time: Date.now(),
      billId: billIdFor(book.bills[book.table], orders, sale.id),
    };
    const history = [order, ...orders];
    try {
      const remaining = after.left
        ? payShare(book, order.total, after.left, order.id)
        : settleItems(book, after.rest, after.discount);
      // An equal share leaves the whole bill open, so it is marked ordered
      // here or the next share would send it to the kitchen again.
      const next = after.left
        ? markOrdered(remaining)
        : after.rest.length
          ? remaining
          : { ...remaining, table: "" };
      await saveStore(key, next, history);
      // Paid without pressing "order" first, as takeaway often is.
      sendToKitchen(order.table, order.items).catch(() => setError("ส่งรายการเข้าครัวไม่สำเร็จ"));
      setOrders(history);
      setSale(null);
      setBook(next);
      setError("");
      setPaidNotice({
        total: order.total,
        method,
        table: order.table,
        change,
        owed: after.owed,
      });
      menu();
    } catch {
      setError("บันทึกไม่สำเร็จ กรุณาตรวจสอบพื้นที่แล้วลองอีกครั้ง");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  // Tickets made while offline go out once the server is back.
  useEffect(() => {
    const timer = setInterval(() => void flushKitchen().catch(() => undefined), 5000);
    return () => clearInterval(timer);
  }, []);
  // A branch account works its own store; only an admin may pick another with ?store=.
  const activeStore =
    liveStores.find((s) => s.id === session.branchId) ??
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
  const shopId = activeStore?.id;
  // shortcut: with several tablets on one store the last to report wins,
  // count the open tablets on the server if a store runs more than one.
  useEffect(() => {
    if (!ready || !reportShop || !shopId) return;
    let active = true;
    let sent = false;
    // Queued, so a slow "close" cannot land after a newer "open".
    function send() {
      shopQueue.current = shopQueue.current.then(async () => {
        if (!active || sent) return;
        try {
          await setStoreOpen(shopId!, !closed);
          sent = true;
        } catch {
          // Offline: try again until the server has it.
        }
      });
    }
    send();
    const retry = setInterval(send, 5000);
    return () => {
      active = false;
      clearInterval(retry);
    };
  }, [closed, ready, reportShop, shopId]);

  function startJoinPayFromMenu() {
    const currentBill = book.bills[table];
    const preselected =
      currentBill &&
      currentBill.items.length > 0 &&
      table &&
      table !== "กลับบ้าน" &&
      !currentBill.paid
        ? table.split("+")
        : [];
    setJoinPayInit({ selected: preselected, payAfter: true });
    go("tables");
  }

  function mergeTablesAndPay(selectedTables: string[]) {
    if (!ready || selectedTables.length === 0) return;
    if (!allowed(session, "pos.checkout")) {
      setError("ไม่มีสิทธิ์ชำระเงิน");
      return;
    }
    const mergedBook = mergeTables(book, selectedTables);
    const mergedBill = mergedBook.bills[mergedBook.table];
    setJoinPayInit(null);
    // Empty tables can be joined, and a refused join returns the same book.
    if (mergedBook === book || !mergedBill?.items.length) {
      menu();
      return;
    }
    const now = Date.now();
    setBook(mergedBook);
    setAfter({ rest: [], owed: 0, left: 0, discount: 0 });
    setSale({
      id: "#" + now,
      time: now,
      table: mergedBook.table,
      method: "",
      items: mergedBill.items,
      discount: mergedBill.discount,
      total: dueOf(mergedBill),
      paidBefore: mergedBill.paid,
    });
    go("pay");
  }

  const checkout = sale && page === "pay";
  const otherOpenTablesCount = Object.entries(book.bills).filter(
    ([k, bill]) =>
      k &&
      k !== "กลับบ้าน" &&
      k !== table &&
      !bill.paid &&
      bill.items.length > 0,
  ).length;
  return (
    <Theme.Provider value={c}>
      <View
        style={{
          flex: 1,
          flexDirection: phone ? "column" : "row",
          backgroundColor: c.bg,
        }}
      >
        {!checkout && !closed && (
          <SideBar
            status={catalogStatus}
            pending={registerPending || availabilityPending}
            tabs={tabs}
            current={current.id}
            onTab={(id) => {
              setJoinPayInit(null);
              go(id);
            }}
            time={time}
            refreshing={refreshing}
            onRefresh={reload}
            dark={dark}
            onTheme={() => toggle(!dark)}
            initials={session.user.name.slice(0, 2)}
            onSignOut={() => setSigningOut(true)}
            onHistory={() => {
              if (ready) setHistory(true);
            }}
            storeName={activeStore?.name}
            onCloseShop={() => {
              if (ready) setClosing(true);
            }}
          />
        )}
        <View style={{ flex: 1, minWidth: 0, minHeight: 0 }}>
          <Entrance key={checkout ? "pay" : page || "menu"}>
            {!ready ? (
              <View
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  padding: spacing.xl,
                  gap: spacing.lg,
                }}
              >
                {error ? (
                  <>
                    <T center color={c.danger}>
                      {error}
                    </T>
                    <Btn active on={reload} disabled={refreshing}>
                      ลองอีกครั้ง
                    </Btn>
                  </>
                ) : (
                  <>
                    <ActivityIndicator color={c.accent} />
                    <T color={c.muted}>กำลังเปิดบิล…</T>
                  </>
                )}
              </View>
            ) : closed ? (
              <ShopClosed
                open={() => setShopClosed(false)}
                signOut={() => setSigningOut(true)}
              />
            ) : checkout ? (
              <Checkout
                order={sale}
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
                key={joinPayInit ? "join-pay" : "tables"}
                book={book}
                joinFrom={joinFrom}
                tableNames={liveTableNames}
                storeName={activeStore?.name}
                initialJoin={joinPayInit}
                onCancelInitialJoin={() => {
                  setJoinPayInit(null);
                  menu();
                }}
                onTable={(t) => {
                  setJoinPayInit(null);
                  chooseTable(t);
                  // Resume a pending review only when ordering led to the table picker.
                  go("menu", ordering);
                }}
                onUnmerge={(key) => setBook((b) => unmergeTables(b, key))}
                onMove={(from, to) => {
                  const next = moveTable(book, from, to);
                  moveInKitchen(keyFor(book.bills, from), next, to);
                  setBook(next);
                }}
                onMerge={(tables) => {
                  setJoinPayInit(null);
                  setBook((b) => mergeTables(b, tables));
                  menu();
                }}
                onMergeAndPay={mergeTablesAndPay}
              />
            ) : (
              <Menu
                items={items}
                setItems={changeItems}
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
                      .then(() => loadCatalog(false))
                      .catch(() => setError("บันทึกสถานะของหมดในเครื่องไม่สำเร็จ"));
                  }
                }}
                menuItems={liveCatalog.items}
                menuCategories={liveCatalog.categories}
                categoryColors={liveCatalog.categoryColors}
                categoryOfId={liveCatalog.categoryOfId}
                sourceStatus={catalogStatus}
                bill={book.bills[table]}
                setDiscount={(n) =>
                  setBook((b) => updateBill(b, { discount: n }))
                }
                table={table}
                setTable={chooseTable}
                choose={() => go("tables")}
                join={() => {
                  go("tables");
                  setJoinFrom(table.split("+"));
                }}
                reviewing={ordering && !!table}
                reviewOrder={reviewOrder}
                confirmOrder={confirmOrder}
                joinCount={otherOpenTablesCount}
                onStartJoinPay={startJoinPayFromMenu}
                pay={(choice) => {
                  if (ready) pay(choice);
                }}
              />
            )}
          </Entrance>
          {ready && !!error && (
            <View
              accessibilityRole="alert"
              style={[
                row,
                {
                  position: "absolute",
                  top: spacing.sm,
                  alignSelf: "center",
                  maxWidth: "96%",
                  backgroundColor: c.dangerBg,
                  borderColor: c.danger,
                  borderWidth: 1,
                  borderRadius: radii.lg,
                  paddingLeft: spacing.md,
                },
              ]}
            >
              <T shrink color={c.danger}>
                {error}
              </T>
              <Btn
                plain
                label="ปิดข้อความแจ้งเตือน"
                style={{ width: touch.minSize, paddingHorizontal: 0 }}
                on={() => setError("")}
              >
                <X size={18} color={c.danger} />
              </Btn>
            </View>
          )}
        </View>
        {closing && (
          <CloseShopDialog
            openBills={openBillKeys(book).map((k) =>
              k === "กลับบ้าน" ? k : k ? "โต๊ะ " + k : "ยังไม่เลือกโต๊ะ",
            )}
            confirm={() => setShopClosed(true)}
            close={() => setClosing(false)}
          />
        )}
        {cancelling && (
          <CancelReason
            table={table}
            lines={cancelling.lines}
            paid={book.bills[table]?.paid}
            confirm={(reason) => changeItems(cancelling.next, cancelling.editedIndex, reason)}
            close={() => setCancelling(null)}
          />
        )}
        {history && (
          <SalesHistory
            orders={orders}
            book={book}
            canVoid={allowed(session, "pos.void")}
            onVoid={voidBill}
            close={() => setHistory(false)}
          />
        )}
        {signingOut && (
          <SignOutDialog
            confirm={() => void signOut(API_BASE)}
            close={() => setSigningOut(false)}
          />
        )}
        {!!sentText && (
          <View
            accessibilityRole="alert"
            style={{
              position: "absolute",
              top: spacing.lg,
              left: 0,
              right: 0,
              alignItems: "center",
              // Taps go through to the screen underneath.
              pointerEvents: "none",
            }}
          >
            <View
              style={[
                row,
                {
                  backgroundColor: c.goodBg,
                  borderColor: c.good,
                  borderWidth: 1,
                  borderRadius: radii.pill,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.sm,
                },
              ]}
            >
              <CheckCircle2 size={20} color={c.good} />
              <T b color={c.good}>
                {sentText}
              </T>
            </View>
          </View>
        )}
        {paidNotice && (
          <PaymentNotice
            result={paidNotice}
            close={() => setPaidNotice(null)}
          />
        )}
      </View>
    </Theme.Provider>
  );
}
