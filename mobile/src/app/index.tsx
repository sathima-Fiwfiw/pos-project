import { Entrance } from "../Motion";
import { colors, radii, spacing } from "../theme/tokens";
import TopBar from "../TopBar";
import { demo, readSession, salesKey, allowed } from "../access";
import type { BranchSession } from "../types/pos";
import { useState, useEffect, useRef, useCallback } from "react";
import { View, useWindowDimensions, ScrollView } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Soup, Sun, Moon, Bell, RefreshCw } from "lucide-react-native";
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
  toggleSoldOut,
  unmergeTables,
  updateBill,
  voidSale,
  voidBlocked,
  type Book,
} from "../bills";
import { Btn, T, Theme, light, night, navy, orange, row } from "../ui";
import Menu from "../Menu";
import type { Choice } from "../SplitBill";
import Checkout from "../Checkout";
import Dashboard from "../Dashboard";
import Overview from "../Overview";
import { syncRegister } from "../register-sync";
import {
  API_BASE,
  fetchLiveCatalog,
  getFallbackCatalog,
  setProductAvailability,
  type LiveCatalog,
} from "../api";

function catalogSoldOut(catalog: LiveCatalog, pending: Record<string, boolean>) {
  const serverSoldOut = new Set(catalog.soldOutIds);
  return catalog.items
    .filter(({ remoteId, productId }) => {
      const available = remoteId ? pending[remoteId] : undefined;
      return available === undefined ? serverSoldOut.has(productId) : !available;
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
    orders: current?.sales ?? (data[1] ? JSON.parse(data[1]) as Order[] : []),
    book: current?.book ?? (open[1] ? JSON.parse(open[1]) as Book : { table: "", bills: {} }),
    soldOut: sold[1] ? JSON.parse(sold[1]) as number[] : [],
  };
}

function saveStore(key: string, book: Book, sales: Order[]) {
  return AsyncStorage.setItem(key + ".snapshot", JSON.stringify({ book, sales }));
}

function Register({ session }: { session: BranchSession | null }) {
  const key = salesKey(session);
  const canReport = allowed(session, "pos.reports");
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
  const { page } = useLocalSearchParams<{ page?: string }>();
  const go = (page: string) => router.setParams({ page });
  const menu = () => go("menu");
  const { width } = useWindowDimensions();
  const compact = width < 1024;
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
      for (const [id, available] of Object.entries(pendingAvailability.current)) {
        try {
          await setProductAvailability(id, available);
          if (pendingAvailability.current[id] === available) {
            delete pendingAvailability.current[id];
            await AsyncStorage.setItem(pendingKey, JSON.stringify(pendingAvailability.current));
          }
        } catch {
          // Keep the local choice until the server acknowledges it.
        }
      }
      const next = await fetchLiveCatalog();
      setLiveCatalog(next);
      setSoldOut(catalogSoldOut(next, pendingAvailability.current));
      setCatalogStatus("live");
      await AsyncStorage.setItem(catalogKey, JSON.stringify(next));
    } catch {
      setCatalogStatus("offline");
    } finally {
      setAvailabilityPending(Object.keys(pendingAvailability.current).length > 0);
      loadingCatalog.current = false;
    }
  }, [catalogKey, pendingKey, setSoldOut]);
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
      AsyncStorage.multiGet([catalogKey, pendingKey]),
    ]);
    const cached = entries[0][1];
    const pending = entries[1][1];
    pendingAvailability.current = pending ? JSON.parse(pending) : {};
    setAvailabilityPending(Object.keys(pendingAvailability.current).length > 0);
    if (cached) {
      const catalog: LiveCatalog = JSON.parse(cached);
      setLiveCatalog(catalog);
      stored.soldOut = catalogSoldOut(catalog, pendingAvailability.current);
    }
    setSoldOut(stored.soldOut);
    setOrders(stored.orders);
    setBook(stored.book);
    setReady(true);
  }, [catalogKey, key, pendingKey, setAvailabilityPending, setBook, setSoldOut]);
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
    saveStore(key, book, orders).catch(() =>
      setError("บันทึกบิลที่ค้างไว้ไม่สำเร็จ"),
    );
  }, [book, key, orders, ready]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    let saved = false;
    async function upload() {
      if (!active || saved) return;
      setRegisterPending(true);
      if (syncingRegister.current) return;
      syncingRegister.current = true;
      try {
        await syncRegister(key, book, orders);
        saved = true;
        if (active) setRegisterPending(false);
      } catch {
        // Keep the current local sale and retry while this register is open.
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
      setAfter({ rest: [], owed: dueOf(bill) - total, left: choice.people, discount });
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
      setAfter({ rest: split.rest, owed: subtotal(split.rest) - kept, left: 0, discount: kept });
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
      const next = after.left || after.rest.length ? remaining : { ...remaining, table: "" };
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
  // Returns a message to show when the sale could not be voided.
  async function cancelSale(id: string, reason: string) {
    if (!allowed(session, "pos.void")) return "ไม่มีสิทธิ์ยกเลิกบิล";
    if (lock.current || !ready) return "ระบบกำลังบันทึก กรุณาลองอีกครั้ง";
    lock.current = true;
    try {
      if (session) {
        const current = await readSession();
        if (
          current.user.id !== session.user.id ||
          salesKey(current) !== key ||
          !allowed(current, "pos.void")
        )
          return "สิทธิ์หรือสาขาเปลี่ยนไป กรุณาเปิดแอปใหม่";
      }
      const next = voidSale(orders, book, id, {
        time: Date.now(),
        reason: reason.trim(),
        by: session ? session.user.name : "ลุงสมชาย",
      });
      if (
        voidBlocked(
          orders,
          book.bills,
          orders.find((o) => o.id === id)!,
        )
      )
        return "ยกเลิกไม่ได้: ให้ปิดบิลที่จ่ายค้างไว้ก่อน";
      if (next.orders === orders) return "";
      // Saved together: the record and what the open bill owes must agree.
      await saveStore(key, next.book, next.orders);
      setOrders(next.orders);
      setBook(next.book);
      return "";
    } catch {
      return "ยกเลิกบิลไม่สำเร็จ กรุณาลองอีกครั้ง";
    } finally {
      lock.current = false;
    }
  }
  const checkout = sale && page === "pay";
  return (
    <Theme.Provider value={c}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {!checkout && (
          <TopBar>
            <View
              style={{
                backgroundColor: orange,
                borderRadius: radii.lg,
                padding: spacing.sm,
              }}
            >
              <Soup color={colors.surface} />
            </View>
            {width >= 600 && (
              <T color={colors.surface} b size={compact ? 15 : 19}>
                ก๋วยเตี๋ยวป๊อกป๊อก
              </T>
            )}
            {width >= 1200 && (
              <View
                style={{
                  backgroundColor: colors.successDarkBg,
                  borderColor: colors.successDarkBorder,
                  borderWidth: 1,
                  borderRadius: radii.pill,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                }}
              >
                <T color={colors.successDarkDot} b>
                  ● เปิดร้าน
                </T>
              </View>
            )}
            <ScrollView
              style={{ flex: 1 }}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                ...row,
                flexGrow: 1,
                justifyContent: compact ? "flex-start" : "center",
              }}
            >
              {!checkout &&
                [
                  ["dashboard", "Dashboard"],
                  ["menu", "Menu"],
                  ["tables", compact ? "โต๊ะ" : "โต๊ะ (Tables)"],
                ]
                  .filter(([id]) => id !== "dashboard" || canReport)
                  .map(([id, label]) => (
                    <Btn
                      plain
                      key={id}
                      style={{
                        minHeight: 44,
                        paddingHorizontal: compact ? 8 : 12,
                        backgroundColor:
                          (page || "menu") === id
                            ? colors.primarySoft
                            : "transparent",
                      }}
                      on={() => go(id)}
                    >
                      <T
                        b
                        color={
                          (page || "menu") === id
                            ? colors.primaryPressed
                            : colors.surface
                        }
                      >
                        {label}
                      </T>
                    </Btn>
                  ))}
            </ScrollView>
            {width >= 1150 && (
              <View
                style={{
                  backgroundColor: colors.navbarPill,
                  borderRadius: radii.lg,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                }}
              >
                <T color={colors.surface}>
                  {time.toLocaleDateString("th-TH", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}{" "}
                  ·{" "}
                  {time.toLocaleTimeString("en-GB", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </T>
              </View>
            )}
            {!compact && (
              <Btn
                plain
                label="โหลดข้อมูลใหม่"
                disabled={refreshing}
                style={{ width: 44, minHeight: 44, paddingHorizontal: 0 }}
                on={reload}
              >
                <RefreshCw color={colors.surface} size={20} />
              </Btn>
            )}
            <Btn
              style={{ width: 44, minHeight: 44, paddingHorizontal: 0 }}
              plain
              label="สลับธีม"
              on={() => toggle(!dark)}
            >
              {dark ? (
                <Sun color={colors.surface} />
              ) : (
                <Moon color={colors.surface} />
              )}
            </Btn>
            {!compact && !checkout && canReport && (
              <Btn
                plain
                style={{ width: 44, minHeight: 44, paddingHorizontal: 0 }}
                label="ดูยอดขายล่าสุด"
                on={() => go("dashboard")}
              >
                <Bell color={colors.surface} />
                {orders.some((o) => !o.voided) && (
                  <View
                    style={{
                      position: "absolute",
                      right: 8,
                      top: 8,
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: colors.danger,
                    }}
                  />
                )}
              </Btn>
            )}
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: radii.pill,
                backgroundColor: colors.primarySoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <T b color={navy}>
                {session ? session.user.name.slice(0, 2) : "สม"}
              </T>
            </View>
            {width >= 800 && (
              <T b color={colors.surface}>
                {session
                  ? session.user.name + " (" + session.user.role.name + ")"
                  : compact
                    ? "ลุงสมชาย"
                    : "ลุงสมชาย (เจ้าของร้าน)"}
              </T>
            )}
          </TopBar>
        )}
        {!!error && <T color={colors.danger}>{error}</T>}
        {registerPending && <T color={c.muted}>รอซิงก์บิลและยอดขาย</T>}
        {availabilityPending && <T color={c.muted}>รอซิงก์สถานะของหมด</T>}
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
          ) : page === "dashboard" && canReport ? (
            <Dashboard
              orders={orders}
              book={book}
              canVoid={allowed(session, "pos.void")}
              onVoid={cancelSale}
              onMenu={menu}
            />
          ) : page === "tables" ? (
            <Overview
              book={book}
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
                  pendingAvailability.current[target.remoteId] = !willBeSoldOut;
                  setAvailabilityPending(true);
                  void AsyncStorage.setItem(
                    pendingKey,
                    JSON.stringify(pendingAvailability.current),
                  ).then(() => loadCatalog()).catch(() =>
                    setError("บันทึกสถานะของหมดในเครื่องไม่สำเร็จ"),
                  );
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
              pay={(choice) => {
                if (ready) pay(choice);
              }}
            />
          )}
        </Entrance>
      </View>
    </Theme.Provider>
  );
}
