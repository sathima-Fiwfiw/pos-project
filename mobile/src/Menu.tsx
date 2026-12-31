import { useEffect, useState } from "react";
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { colors, shadows, spacing, touch, typeSize } from "./theme/tokens";
import { type Line, money, subtotal } from "./model";
import { catalog, categories, categoryOf } from "./catalog";
import { Btn, T, spread, useTheme, useWorkspace } from "./ui";
import { Dialog, DialogActions, DialogTitle } from "./dialog";
import { OrderLines } from "./order-summary";
import Cart, { CartBar } from "./cart";
import ProductGrid from "./product-grid";
import Customize from "./Customize";
import SplitBill, { type Choice } from "./SplitBill";
import { addLines, type Bill, orderedLines, waitingLines, waitingQty } from "./bills";

type Props = {
  items: Line[];
  setItems: (lines: Line[], editedIndex?: number) => void;
  setDiscount: (n: number) => void;
  table: string;
  setTable: (t: string) => void;
  choose: () => void;
  join: () => void;
  reviewing: boolean;
  reviewOrder: (open: boolean) => void;
  confirmOrder: () => void;
  pay: (choice?: Choice) => void;
  joinCount?: number;
  onStartJoinPay?: () => void;
  bill?: Bill;
  soldOut: number[];
  toggleSold: (productId: number) => void;
  menuItems?: Line[];
  menuCategories?: string[];
  categoryOfId?: Record<number, number>;
  categoryColors?: string[];
  sourceStatus?: "loading" | "live" | "offline";
};

type Panel =
  | { kind: "edit"; line: Line; index: number }
  | { kind: "split" }
  | { kind: "clear" };

export default function Menu(p: Props) {
  const { items, bill, setItems, soldOut, table, choose, pay } = p;
  const { docked, cartWidth } = useWorkspace();
  const c = useTheme();
  const [cartOpen, showCart] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const overlay = !docked && cartOpen;
  const close = () => setPanel(null);
  const edit = (line: Line, index = -1) => {
    Keyboard.dismiss();
    setPanel({ kind: "edit", line, index });
  };
  const actions = {
    bill,
    table,
    choose,
    join: p.join,
    order: () => {
      Keyboard.dismiss();
      p.reviewOrder(true);
    },
    split: () => setPanel({ kind: "split" }),
    joinPay: p.onStartJoinPay
      ? () => {
          showCart(false);
          p.onStartJoinPay?.();
        }
      : undefined,
    joinCount: p.joinCount ?? 0,
    pay: () => pay(),
  };

  useEffect(() => {
    if (!overlay) return;
    const handle = BackHandler.addEventListener("hardwareBackPress", () => {
      showCart(false);
      return true;
    });
    return () => handle.remove();
  }, [overlay]);

  function change(index: number, line: Line) {
    if (index < 0) return setItems(addLines(items, [line]));
    // A different recipe has to be ordered again. Removing units cancels unsent ones first.
    const sent =
      line.detail === items[index].detail
        ? Math.min(line.sent ?? 0, line.qty)
        : 0;
    const next: Line = { ...line, sent };
    if (!sent) delete next.sent;
    setItems(
      items.map((v, i) => (i === index ? next : v)),
      index,
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, minHeight: 0 }}>
      <View style={{ flex: 1, minHeight: 0, flexDirection: "row" }}>
        <View
          style={{ flex: 1, minWidth: 0, minHeight: 0 }}
          importantForAccessibility={overlay ? "no-hide-descendants" : "auto"}
          accessibilityElementsHidden={overlay}
          pointerEvents={overlay ? "none" : "auto"}
        >
          <ProductGrid
            catalog={p.menuItems ?? catalog}
            categories={p.menuCategories ?? categories}
            categoryColors={p.categoryColors}
            categoryOf={(id) =>
              p.categoryOfId ? p.categoryOfId[id] : categoryOf(id)
            }
            items={items}
            soldOut={soldOut}
            loading={p.sourceStatus === "loading"}
            toggleSold={p.toggleSold}
            edit={edit}
            add={(line) => change(-1, line)}
          />
          {!docked && (
            <CartBar
              {...actions}
              open={() => {
                Keyboard.dismiss();
                showCart(true);
              }}
            />
          )}
        </View>
        {(docked || overlay) && (
          <View
            accessibilityViewIsModal={overlay}
            style={
              overlay
                ? [
                    StyleSheet.absoluteFill,
                    {
                      alignItems: "flex-end",
                      backgroundColor: colors.backdrop,
                    },
                  ]
                : { width: cartWidth }
            }
          >
            {overlay && (
              <Pressable
                accessible={false}
                onPress={() => showCart(false)}
                style={StyleSheet.absoluteFill}
              />
            )}
            <View
              style={[
                { width: cartWidth, maxWidth: "100%", height: "100%" },
                overlay && shadows.modal,
              ]}
            >
              <Cart
                {...actions}
                key={table}
                close={overlay ? () => showCart(false) : undefined}
                soldOut={soldOut}
                setTable={p.setTable}
                setDiscount={p.setDiscount}
                clear={() =>
                  // Ordered dishes need a reason, and that dialog confirms too.
                  orderedLines(items).length ? setItems([]) : setPanel({ kind: "clear" })
                }
                edit={edit}
                change={change}
                remove={(index) =>
                  setItems(items.filter((_, i) => i !== index))
                }
              />
            </View>
          </View>
        )}
      </View>
      {p.reviewing && bill && (
        <ConfirmOrder
          table={table}
          bill={bill}
          close={() => p.reviewOrder(false)}
          edit={() => {
            p.reviewOrder(false);
            if (!docked) showCart(true);
          }}
          confirm={p.confirmOrder}
        />
      )}
      {panel?.kind === "edit" && (
        <Customize
          item={panel.line}
          editing={panel.index >= 0}
          maxQty={
            soldOut.includes(panel.line.productId) ? panel.line.qty : undefined
          }
          close={close}
          save={(v) => {
            if (panel.index >= 0 || !soldOut.includes(v.productId))
              change(panel.index, v);
            close();
          }}
        />
      )}
      {panel?.kind === "split" && bill && (
        <SplitBill
          bill={bill}
          close={close}
          pay={(choice) => {
            close();
            pay(choice);
          }}
        />
      )}
      {panel?.kind === "clear" && (
        <Dialog close={close} maxWidth={400}>
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ padding: spacing.xl, gap: spacing.sm }}
          >
            <T b size={typeSize.title}>
              ล้างรายการทั้งหมดในบิลนี้?
            </T>
            <T color={c.muted}>
              {table && table !== "กลับบ้าน"
                ? "โต๊ะ " + table
                : table || "ทานที่ร้าน"}{" "}
              · {items.length} รายการ
            </T>
            {!!bill?.paid && (
              <T color={c.danger}>บิลนี้รับเงินไว้แล้ว {money(bill.paid)}</T>
            )}
          </ScrollView>
          <DialogActions>
            <Btn
              style={{ flex: 1, minHeight: touch.primaryCtaHeight }}
              on={close}
            >
              ยกเลิก
            </Btn>
            <Btn
              active
              danger
              style={{ flex: 1, minHeight: touch.primaryCtaHeight }}
              on={() => {
                setItems([]);
                close();
              }}
            >
              ล้างบิล
            </Btn>
          </DialogActions>
        </Dialog>
      )}
    </KeyboardAvoidingView>
  );
}

function ConfirmOrder({
  table,
  bill,
  close,
  edit,
  confirm,
}: {
  table: string;
  bill: Bill;
  close: () => void;
  edit: () => void;
  confirm: () => void;
}) {
  const c = useTheme();
  const { phone, height } = useWorkspace();
  const items = waitingLines(bill.items);
  const short = height < 480;
  const padding = phone ? spacing.md : spacing.lg;
  return (
    <Dialog close={close} maxWidth={520}>
      <DialogTitle title="ตรวจรายการก่อนสั่ง" close={close} />
      <View
        style={[
          spread,
          {
            backgroundColor: c.tint,
            paddingHorizontal: padding,
            paddingVertical: short ? spacing.xs : spacing.sm,
          },
        ]}
      >
        <T b flex size={typeSize.heading} color={c.accent}>
          {table === "กลับบ้าน" ? table : "โต๊ะ " + table}
        </T>
        <T b color={c.accent}>
          รอสั่ง {waitingQty(items)} รายการ
        </T>
      </View>
      <ScrollView
        style={{ flexGrow: 0, flexShrink: 1, minHeight: 0 }}
        contentContainerStyle={{ paddingHorizontal: padding }}
        persistentScrollbar
      >
        <OrderLines items={items} compact={phone || short} />
      </ScrollView>
      <View
        style={[
          spread,
          {
            paddingHorizontal: padding,
            paddingVertical: short ? spacing.xs : spacing.sm,
            borderTopWidth: 1,
            borderColor: c.divider,
          },
        ]}
      >
        <T b shrink>
          {bill.discount ? "ยอดรอบนี้ก่อนส่วนลด" : "รวมรอบนี้"}
        </T>
        <T b numeric size={typeSize.title}>
          {money(subtotal(items))}
        </T>
      </View>
      <DialogActions>
        <Btn
          on={edit}
          style={{
            minHeight: touch.primaryCtaHeight,
            paddingHorizontal: spacing.md,
          }}
        >
          กลับไปแก้
        </Btn>
        <Btn
          active
          disabled={!items.length}
          on={confirm}
          style={{
            flex: 1,
            minHeight: touch.primaryCtaHeight,
            paddingHorizontal: spacing.sm,
          }}
        >
          ยืนยันสั่งอาหาร
        </Btn>
      </DialogActions>
    </Dialog>
  );
}
