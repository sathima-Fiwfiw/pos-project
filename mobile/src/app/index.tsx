import { Entrance } from "../Motion";
import { colors, radii, spacing } from "../theme/tokens";
import TopBar from "../TopBar";
import { demo, readSession, salesKey, allowed } from "../access";
import type { BranchSession } from "../types/pos";
import { useState, useEffect, useRef } from "react";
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
import Overview from "../Overview";
import {
  fetchLiveCatalog,
  getFallbackCatalog,
  setProductAvailability,
  type LiveCatalog,
} from "../api";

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
  return <Register session={session} />;
}
const readStore = (key: string) =>
  Promise.all(
    [key, key + ".open", key + ".soldout"].map((k) => AsyncStorage.getItem(k)),
  );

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
  const openKey = key + ".open";
  const soldKey = key + ".soldout";
  const [soldOut, setSoldOut] = useState<number[]>([]);
  // What stays on the table once the bill on the checkout screen is paid.
  const [after, setAfter] = useState<{
    rest: Line[];
    owed: number;
    left: number;
  }>({ rest: [], owed: 0, left: 0 });
  const [orders, setOrders] = useState<Order[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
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
  async function loadCatalog() {
    try {
      const next = await fetchLiveCatalog();
      setLiveCatalog(next);
      setSoldOut(next.soldOutIds);
      setCatalogStatus("live");
    } catch {
      setCatalogStatus("offline");
    }
  }
  // `ready` lets the save effects write, so it is only set after open bills
  // and the sold-out list have been read, never from the history alone.
  function restore([data, open, sold]: (string | null)[]) {
    if (sold) setSoldOut(JSON.parse(sold));
    if (data) setOrders(JSON.parse(data));
    if (open) setBook(JSON.parse(open));
    setReady(true);
  }
  async function reload() {
    if (refreshing) return;
    refresh(true);
    try {
      if (ready) {
        const data = await AsyncStorage.getItem(key);
        setOrders(data ? JSON.parse(data) : []);
      } else restore(await readStore(key));
      await loadCatalog();
      tick(new Date());
      setError("");
    } catch {
      setError("โหลดประวัติการขายไม่สำเร็จ");
    } finally {
      refresh(false);
    }
  }
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 10000);
    readStore(key)
      .then((res) => {
        restore(res);
        void loadCatalog();
      })
      .catch(() => setError("อ่านบิลในเครื่องไม่ได้ กรุณาเปิดแอปใหม่"));
    return () => clearInterval(timer);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(openKey, JSON.stringify(book)).catch(() =>
      setError("บันทึกบิลที่ค้างไว้ไม่สำเร็จ"),
    );
  }, [book, openKey, ready]);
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
      setAfter({ rest: [], owed: dueOf(bill) - total, left: choice.people });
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
      // The bill discount is applied to whichever payment closes the bill.
      const off = split.rest.length ? 0 : discount;
      setAfter({ rest: split.rest, owed: subtotal(split.rest), left: 0 });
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
      await AsyncStorage.setItem(key, JSON.stringify(history));
      setOrders(history);
      setSale(order);
      setBook((b) => {
        if (after.left) return payShare(b, order.total, after.left, order.id);
        const next = updateBill(b, { items: after.rest });
        return after.rest.length ? next : { ...next, table: "" };
      });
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
      await AsyncStorage.multiSet([
        [key, JSON.stringify(next.orders)],
        [openKey, JSON.stringify(next.book)],
      ]);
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
          ) : (page === "dashboard" && canReport) || page === "tables" ? (
            <Overview
              page={page}
              orders={orders}
              book={book}
              dark={dark}
              onMenu={menu}
              onTable={(t) => {
                setBook((b) => switchTable(b, t));
                menu();
              }}
              onUnmerge={(key) => setBook((b) => unmergeTables(b, key))}
              onMove={(from, to) => setBook((b) => moveTable(b, from, to))}
              canVoid={allowed(session, "pos.void")}
              onVoid={cancelSale}
              onMerge={(tables) => {
                setBook((b) => mergeTables(b, tables));
                menu();
              }}
            />
          ) : (
            <Menu
              items={items}
              setItems={(next) =>
                setBook((b) =>
                  canChange(b.bills[b.table]?.items ?? [], next, soldOut)
                    ? updateBill(b, { items: next })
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
                if (target?.remoteId && catalogStatus === "live") {
                  void setProductAvailability(
                    target.remoteId,
                    !willBeSoldOut,
                  ).catch(() =>
                    setError("อัปเดตสถานะของหมดลงฐานข้อมูลไม่สำเร็จ"),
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
