import { Feedback, Entrance, Reveal } from "./Motion";
import { colors, shadows, touch } from "./theme/tokens";
import { useState } from "react";
import {
  View,
  ScrollView,
  TextInput,
  useWindowDimensions,
  Modal,
} from "react-native";
import {
  Search,
  Plus,
  Trash2,
  Pencil,
  ShoppingBag,
  Ban,
  RotateCcw,
} from "lucide-react-native";
import { Line, money, subtotal } from "./model";
import { catalog, categories, categoryOf } from "./catalog";
import { Btn, T, Qty, spread, row, regular, orange, useTheme } from "./ui";
import Food from "./Food";
import Customize from "./Customize";
import SplitBill, { type Choice } from "./SplitBill";
import { dueOf, type Bill } from "./bills";
type Props = {
  items: Line[];
  setItems: (lines: Line[]) => void;
  discount: number;
  setDiscount: (n: number) => void;
  table: string;
  setTable: (t: string) => void;
  choose: () => void;
  pay: (choice?: Choice) => void;
  bill?: Bill;
  soldOut: number[];
  toggleSold: (productId: number) => void;
  menuItems?: Line[];
  menuCategories?: string[];
  categoryOfId?: Record<number, number>;
  sourceStatus?: "loading" | "live" | "offline";
};
export default function Menu({
  items,
  setItems,
  discount,
  setDiscount,
  table,
  setTable,
  choose,
  pay,
  bill,
  soldOut,
  toggleSold,
  menuItems,
  menuCategories,
  categoryOfId,
  sourceStatus,
}: Props) {
  const activeItems = menuItems ?? catalog;
  const activeCategories = menuCategories ?? categories;
  const getCategoryIndex = (productId: number) =>
    categoryOfId ? categoryOfId[productId] : categoryOf(productId);
  const { width } = useWindowDimensions();
  const portrait = width < 1024;
  const c = useTheme();
  const [gridWidth, setGridWidth] = useState(0);
  const columns = portrait ? 2 : 3;
  const tileWidth = gridWidth
    ? Math.floor((gridWidth - (columns - 1) * 16) / columns)
    : undefined;
  const [query, search] = useState("");
  const [category, select] = useState(1);
  const [all, expand] = useState(false);
  // While marking items sold out, tapping a card toggles it instead of adding.
  const [marking, setMarking] = useState(false);
  const [editing, setEditing] = useState<{
    line: Line;
    index: number;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const edit = (target: { line: Line; index: number }) => {
    setEditing(target);
    setOpen(true);
  };
  const [splitting, setSplitting] = useState(false);
  const askSplit = () => {
    setEditing(null);
    setSplitting(true);
    setOpen(true);
  };
  const askClear = () => {
    setSplitting(false);
    setEditing(null);
    setOpen(true);
  };
  const safeCategory = category < activeCategories.length ? category : 0;
  const products = activeItems.filter(
    (p) =>
      (!!query.trim() ||
        !safeCategory ||
        getCategoryIndex(p.productId) === safeCategory) &&
      p.name.includes(query.trim()),
  );
  const [searchOpen, showSearch] = useState(false);
  const tall = portrait && width >= 700;
  const count = items.length;
  const compact =
    portrait &&
    activeCategories[safeCategory] === "ก๋วยเตี๋ยว" &&
    products.length > 3 &&
    !query &&
    !all;
  const amount = subtotal(items);
  const paid = bill?.paid ?? 0;
  const due = dueOf(bill);
  function change(index: number, line: Line) {
    if (index >= 0)
      return setItems(items.map((v, i) => (i === index ? line : v)));
    const match = items.findIndex(
      (v) =>
        v.productId === line.productId &&
        v.detail === line.detail &&
        v.note === line.note,
    );
    if (match < 0) setItems([...items, line]);
    else change(match, { ...line, qty: items[match].qty + line.qty });
  }
  const menu = (
    <View
      style={{
        paddingHorizontal: 20,
        paddingVertical: tall ? 10 : 16,
        gap: tall ? 14 : 16,
      }}
    >
      <View style={spread}>
        <View style={{ flex: 1 }}>
          <View style={{ ...row, flexWrap: "wrap", gap: 8 }}>
            <T b size={23}>
              เมนูอาหาร
            </T>
            {sourceStatus === "live" && (
              <View
                style={{
                  backgroundColor: colors.successSoft,
                  borderColor: colors.successBorder,
                  borderWidth: 1,
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 2,
                }}
              >
                <T b size={11} color={colors.successText}>
                  ● ซิงก์ฐานข้อมูล pos_db
                </T>
              </View>
            )}
            {sourceStatus === "offline" && (
              <View
                style={{
                  backgroundColor: colors.dangerSoft,
                  borderColor: colors.dangerBorder,
                  borderWidth: 1,
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 2,
                }}
              >
                <T b size={11} color={colors.danger}>
                  โหมดออฟไลน์
                </T>
              </View>
            )}
          </View>
          {tall && !searchOpen && (
            <T size={13} color={c.muted}>
              แตะ + เพื่อเพิ่มเข้าบิล หรือกดยาวเพื่อปรับเส้น / ท็อปปิ้ง
            </T>
          )}
        </View>
        {tall && !searchOpen ? (
          <Btn
            style={{
              width: 44,
              minHeight: touch.minSize,
              paddingHorizontal: 0,
              borderRadius: 22,
            }}
            label="ค้นหาเมนู"
            on={() => showSearch(true)}
          >
            <Search size={20} color={c.ink} />
          </Btn>
        ) : (
          <View
            style={{
              ...row,
              backgroundColor: c.panel,
              borderRadius: 12,
              borderColor: c.line,
              borderWidth: 1,
              paddingHorizontal: 12,
              width: "51%",
            }}
          >
            <Search size={18} color={c.muted} />
            <TextInput
              autoFocus={tall}
              onBlur={() => {
                if (!query) showSearch(false);
              }}
              accessibilityLabel="ค้นหาเมนู"
              style={{ flex: 1, fontFamily: regular, color: c.ink, height: 44 }}
              value={query}
              onChangeText={search}
              placeholder="ค้นหาเมนูอาหาร"
              placeholderTextColor={c.muted}
            />
          </View>
        )}
      </View>
      <View style={{ ...row, flexWrap: "wrap", gap: 8 }}>
        {activeCategories.map((v, i) => (
          <Btn
            key={v}
            style={{ borderRadius: 24, minHeight: tall ? 48 : 44 }}
            on={() => {
              select(i);
              search("");
              expand(false);
            }}
            active={safeCategory === i}
          >
            <T b color={safeCategory === i ? colors.textOnDark : c.ink}>
              {v}
            </T>
            <View
              style={{
                paddingHorizontal: 7,
                borderRadius: 12,
                backgroundColor:
                  safeCategory === i ? colors.primaryPressed : c.bg,
              }}
            >
              <T
                b
                size={13}
                color={safeCategory === i ? colors.textOnDark : c.muted}
              >
                {
                  activeItems.filter(
                    (p) => !i || getCategoryIndex(p.productId) === i,
                  ).length
                }
              </T>
            </View>
          </Btn>
        ))}
        <Btn
          active={marking}
          style={{ borderRadius: 24, minHeight: tall ? 48 : 44 }}
          on={() => setMarking(!marking)}
        >
          {marking ? "เสร็จสิ้น" : "ตั้งของหมด"}
        </Btn>
      </View>
      {marking && (
        <T size={13} color={colors.danger}>
          แตะเมนูเพื่อตั้งเป็นของหมด แตะอีกครั้งเพื่อกลับมาขาย แล้วกด เสร็จสิ้น
        </T>
      )}
      <View
        onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
        style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}
      >
        {(compact ? products.slice(0, 3) : products).map((p, i) => {
          const wide = compact && i === 2;
          const quantity = items.reduce(
            (sum, line) =>
              line.productId === p.productId ? sum + line.qty : sum,
            0,
          );
          const sold = soldOut.includes(p.productId);
          const markLabel = sold
            ? p.name + " กลับมาขาย"
            : "ตั้ง " + p.name + " เป็นของหมด";
          return (
            <Reveal
              key={safeCategory + "-" + p.productId}
              order={i}
              style={{
                width: wide ? "100%" : tileWidth,
                ...(quantity ? shadows.cardActive : shadows.card),
                borderRadius: 14,
              }}
            >
              <Feedback
                card
                accessibilityRole="button"
                accessibilityLabel={
                  marking ? markLabel : p.name + (sold ? " ของหมด" : "")
                }
                accessibilityState={{ disabled: sold && !marking }}
                disabled={sold && !marking}
                onPress={() =>
                  marking
                    ? toggleSold(p.productId)
                    : edit({ line: p, index: -1 })
                }
                style={({ pressed }) => ({
                  backgroundColor: c.panel,
                  opacity: pressed ? 0.8 : 1,
                  overflow: "hidden",
                  borderRadius: 14,
                  borderColor: quantity ? orange : c.line,
                  borderWidth: quantity ? 2 : 1,
                  flexGrow: 1,
                  flexDirection: wide ? "row" : "column",
                })}
              >
                <View
                  style={{
                    height: tall ? (wide ? 212 : 164) : 116,
                    width: wide ? "40%" : "100%",
                    backgroundColor: colors.thumbBg,
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      opacity: sold ? 0.3 : 1,
                      width: p.imageUrl ? "100%" : undefined,
                      height: p.imageUrl ? "100%" : undefined,
                    }}
                  >
                    <Food
                      id={p.productId}
                      iconId={p.iconId}
                      imageUrl={p.imageUrl}
                      fill={!!p.imageUrl}
                      size={tall ? 112 : 80}
                    />
                  </View>
                  {sold && (
                    <View
                      style={{
                        position: "absolute",
                        bottom: 8,
                        borderRadius: 14,
                        backgroundColor: colors.danger,
                        paddingHorizontal: 14,
                        paddingVertical: 2,
                      }}
                    >
                      <T b size={14} color={colors.textOnDark}>
                        ของหมด
                      </T>
                    </View>
                  )}
                  {!!quantity && (
                    <View
                      style={{
                        position: "absolute",
                        left: 10,
                        top: 10,
                        borderRadius: 14,
                        backgroundColor: colors.badge,
                        paddingHorizontal: 10,
                        paddingVertical: 2,
                      }}
                    >
                      <T b size={11} color={colors.textOnDark}>
                        ในออเดอร์ ×{quantity}
                      </T>
                    </View>
                  )}
                </View>
                <View
                  style={{
                    flex: 1,
                    minHeight: tall ? 125 : 82,
                    paddingVertical: tall ? 18 : 7,
                    paddingHorizontal: tall ? 20 : 14,
                    paddingRight: wide ? 70 : 14,
                    justifyContent: "space-between",
                  }}
                >
                  <T size={11} color={c.muted}>
                    {p.categoryName ??
                      activeCategories[getCategoryIndex(p.productId)] ??
                      ""}
                  </T>
                  <View style={{ paddingRight: wide ? 0 : 48 }}>
                    <T b size={tall ? 18 : 14}>
                      {p.name}
                    </T>
                  </View>
                  <View
                    style={{
                      minHeight: 26,
                      justifyContent: "center",
                      paddingRight: wide ? 0 : 52,
                    }}
                  >
                    <T b size={tall ? 24 : 16}>
                      {money(p.price)}
                    </T>
                  </View>
                </View>
              </Feedback>
              <Feedback
                accessibilityRole="button"
                accessibilityLabel={marking ? markLabel : "เพิ่ม " + p.name}
                accessibilityState={{ disabled: sold && !marking }}
                disabled={sold && !marking}
                onPress={() =>
                  marking ? toggleSold(p.productId) : change(-1, p)
                }
                onLongPress={() => {
                  if (!marking) edit({ line: p, index: -1 });
                }}
                style={({ pressed }) => ({
                  opacity: sold && !marking ? 0.43 : pressed ? 0.78 : 1,
                  position: "absolute",
                  right: 12,
                  bottom: tall ? 18 : wide ? 34 : 10,
                  backgroundColor: pressed
                    ? colors.primaryPressed
                    : quantity
                      ? orange
                      : c.tint,
                  borderRadius: 10,
                  borderWidth: pressed ? 2 : 1,
                  borderColor:
                    pressed || !quantity ? colors.primaryBorder : orange,
                  width: touch.menuAdd,
                  height: touch.menuAdd,
                  alignItems: "center",
                  justifyContent: "center",
                })}
              >
                {({ pressed }) => {
                  const Icon = marking
                    ? sold
                      ? RotateCcw
                      : Ban
                    : sold
                      ? Ban
                      : Plus;
                  return (
                    <Icon
                      color={pressed || quantity ? colors.textOnDark : orange}
                      size={24}
                    />
                  );
                }}
              </Feedback>
            </Reveal>
          );
        })}
        {!products.length && <T>ไม่พบเมนู</T>}
      </View>
      {portrait &&
        activeCategories[safeCategory] === "ก๋วยเตี๋ยว" &&
        products.length > 3 &&
        !query && (
        <Btn plain on={() => expand(!all)}>
          {all
            ? "แสดง 3 เมนูยอดนิยม"
            : "แสดง 3 เมนูยอดนิยม · ดูทั้งหมด " + products.length + " เมนู"}
        </Btn>
      )}
      {!tall && (
        <T size={13} color={c.muted}>
          แตะ + เพื่อเพิ่มเข้าบิล หรือกดยาวเพื่อปรับเส้น / ท็อปปิ้ง
        </T>
      )}
    </View>
  );
  const billControls = (
    <>
      {table !== "กลับบ้าน" && (
        <Btn style={{ minHeight: touch.minSize }} on={choose}>
          {table ? "โต๊ะ " + table + " · เปลี่ยนโต๊ะ" : "เลือกโต๊ะ"}
        </Btn>
      )}
      <View style={spread}>
        <T>ส่วนลดบิล (Add Discount)</T>
        <TextInput
          accessibilityLabel="ส่วนลด"
          keyboardType="number-pad"
          value={discount ? String(discount) : ""}
          placeholder="0"
          placeholderTextColor={c.muted}
          onChangeText={(s) =>
            setDiscount(
              Math.min(amount, Number(s.replace(/\D/g, "").slice(0, 7))),
            )
          }
          style={{
            borderColor: c.line,
            borderWidth: 1,
            borderRadius: 10,
            width: 110,
            minHeight: touch.minSize,
            textAlign: "right",
            color: c.ink,
            padding: 10,
          }}
        />
      </View>
    </>
  );
  const cart = (
    <View
      style={{
        gap: 12,
        padding: 19,
        backgroundColor: c.panel,
        marginHorizontal: tall ? 20 : 0,
        borderRadius: tall ? 18 : 0,
      }}
    >
      <View style={spread}>
        <ShoppingBag color={orange} />
        <T b size={19} flex>
          {tall
            ? "รายการสั่งซื้อปัจจุบัน (" +
              count +
              " รายการ" +
              (table
                ? " · " + (table === "กลับบ้าน" ? table : "โต๊ะ " + table)
                : "") +
              ")"
            : "รายการสั่งซื้อ"}
        </T>
        <Btn
          style={{ minHeight: touch.minSize }}
          plain
          disabled={!items.length}
          on={askClear}
        >
          <T color={colors.danger}>ล้างรายการ</T>
        </Btn>
      </View>
      <View style={row}>
        <Btn
          style={{ flex: 1, minHeight: touch.minSize }}
          active={table !== "กลับบ้าน"}
          on={() => setTable(table === "กลับบ้าน" ? "" : table)}
        >
          ทานที่ร้าน
        </Btn>
        <Btn
          style={{ flex: 1, minHeight: touch.minSize }}
          active={table === "กลับบ้าน"}
          on={() => setTable("กลับบ้าน")}
        >
          กลับบ้าน
        </Btn>
      </View>
      {!items.length && (
        <View style={{ paddingVertical: 42, alignItems: "center" }}>
          <T color={c.muted}>เลือกเมนูเพื่อเพิ่มเข้าบิล</T>
        </View>
      )}
      {items.map((line, index) => (
        <Reveal
          move
          // Stable across note edits and removals, so only that row animates.
          key={
            line.productId +
            line.detail +
            items
              .slice(0, index)
              .filter(
                (v) =>
                  v.productId === line.productId && v.detail === line.detail,
              ).length
          }
          style={{
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 14,
            backgroundColor: c.panel,
            ...shadows.tactile,
            padding: 12,
            gap: 8,
          }}
        >
          <View style={spread}>
            <View style={{ backgroundColor: colors.thumbBg, borderRadius: 10 }}>
              <Food
                id={line.productId}
                iconId={line.iconId}
                imageUrl={line.imageUrl}
                size={tall ? 68 : 52}
              />
            </View>
            <View style={{ flex: 1 }}>
              <T b>{line.name}</T>
              {soldOut.includes(line.productId) && (
                <T b size={13} color={colors.danger}>
                  ของหมด · เพิ่มจำนวนไม่ได้
                </T>
              )}
              <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
                {line.detail
                  .split(" · ")
                  .filter(Boolean)
                  .map((tag, i) => (
                    <View
                      key={i}
                      style={{
                        paddingHorizontal: 6,
                        borderRadius: 6,
                        backgroundColor: c.bg,
                      }}
                    >
                      <T color={c.muted} size={13}>
                        {tag}
                      </T>
                    </View>
                  ))}
              </View>
            </View>
            <T b>{money(line.price * line.qty)}</T>
            <Btn
              plain
              label="ลบรายการ"
              style={{
                width: 44,
                minHeight: touch.minSize,
                paddingHorizontal: 0,
                backgroundColor: colors.dangerSoft,
              }}
              on={() => setItems(items.filter((_, i) => i !== index))}
            >
              <Trash2 color={colors.danger} size={18} />
            </Btn>
          </View>

          <TextInput
            accessibilityLabel={"หมายเหตุครัว " + line.name}
            placeholder="หมายเหตุครัว"
            placeholderTextColor={c.muted}
            value={line.note}
            onChangeText={(note) => change(index, { ...line, note })}
            style={{
              minHeight: touch.minSize,
              borderRadius: 8,
              paddingHorizontal: 12,
              fontFamily: regular,
              color: c.ink,
              backgroundColor: c.bg,
            }}
          />
          <View style={spread}>
            <Btn
              plain
              style={{
                paddingHorizontal: 12,
                minHeight: touch.minSize,
                backgroundColor: c.tint,
              }}
              on={() => edit({ line, index })}
            >
              <Pencil size={15} color={orange} />
              <T color={orange}>แก้ไข</T>
            </Btn>
            <Qty
              value={line.qty}
              max={soldOut.includes(line.productId) ? line.qty : undefined}
              set={(qty) => change(index, { ...line, qty })}
            />
          </View>
        </Reveal>
      ))}
      {portrait && billControls}
    </View>
  );
  const footer = (
    <View
      style={{
        backgroundColor: c.panel,
        borderTopWidth: 1,
        borderColor: c.line,
        paddingHorizontal: 19,
        paddingVertical: portrait ? 13 : 16,
        minHeight: portrait ? 84 : undefined,
        gap: 10,
        flexDirection: portrait ? "row" : "column",
      }}
    >
      {!portrait && (
        <>
          {billControls}
          <View style={spread}>
            <T color={c.muted}>ยอดรวมย่อย (Sub Total)</T>
            <T b>{money(amount)}</T>
          </View>
          <View style={spread}>
            <T color={c.muted}>ส่วนลด (Discount)</T>
            <T color={discount ? colors.danger : c.ink}>
              {discount ? "−" : ""}
              {money(discount)}
            </T>
          </View>
        </>
      )}
      {!!paid && (
        <View style={spread}>
          <T color={colors.success}>
            จ่ายแล้ว {bill?.split?.done}/{bill?.split?.people} คน
          </T>
          <T b color={colors.success}>
            {money(paid)}
          </T>
        </View>
      )}
      {paid > amount - discount && (
        <T color={colors.danger}>
          รับเงินเกินบิล {money(paid - (amount - discount))} ต้องคืนลูกค้า
        </T>
      )}
      <View style={{ ...spread, flexGrow: 1 }}>
        <T b>
          {paid
            ? "ยอดค้างชำระ"
            : tall
              ? "ยอดชำระทั้งหมด (" + count + " รายการ)"
              : portrait
                ? "ยอดสุทธิ"
                : "ยอดชำระทั้งหมด"}
        </T>
        <Reveal key={due}>
          <T b size={24}>
            {money(due)}
          </T>
        </Reveal>
      </View>
      {due > 1 && (
        <Btn style={{ minHeight: touch.minSize }} on={askSplit}>
          {paid ? "เก็บคนถัดไป" : "แยกบิล / หารเท่า"}
        </Btn>
      )}
      <Btn
        disabled={!items.length}
        style={{ minHeight: 56, flexGrow: 1 }}
        active
        on={() => pay()}
      >
        {(paid ? "จ่ายที่เหลือ " : "ชำระเงิน ") + money(due)}
      </Btn>
    </View>
  );
  return (
    <View style={{ flex: 1, flexDirection: portrait ? "column" : "row" }}>
      {portrait ? (
        <>
          <ScrollView keyboardShouldPersistTaps="handled">
            {menu}
            {cart}
          </ScrollView>
          {footer}
        </>
      ) : (
        <>
          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
            {menu}
          </ScrollView>
          <View
            style={{
              width: Math.min(432, Math.max(380, width * 0.336)),
              backgroundColor: c.panel,
              borderLeftWidth: 1,
              borderColor: c.line,
            }}
          >
            <ScrollView keyboardShouldPersistTaps="handled">{cart}</ScrollView>
            {footer}
          </View>
        </>
      )}
      <Modal
        transparent
        animationType="fade"
        visible={open}
        onRequestClose={close}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: colors.backdrop,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Entrance modal>
            {editing ? (
              <Customize
                item={editing.line}
                maxQty={
                  soldOut.includes(editing.line.productId)
                    ? editing.line.qty
                    : undefined
                }
                close={close}
                save={(v) => {
                  change(editing.index, v);
                  close();
                }}
              />
            ) : splitting && bill ? (
              <SplitBill
                bill={bill}
                close={close}
                pay={(choice) => {
                  close();
                  pay(choice);
                }}
              />
            ) : (
              <View
                style={{
                  padding: 24,
                  gap: 20,
                  borderRadius: 16,
                  backgroundColor: c.panel,
                }}
              >
                <T b>ล้างรายการทั้งหมดในบิลนี้?</T>
                {!!paid && (
                  <T color={colors.danger}>บิลนี้รับเงินไว้แล้ว {money(paid)}</T>
                )}
                <View style={row}>
                  <Btn on={close}>ยกเลิก</Btn>
                  <Btn
                    active
                    on={() => {
                      setItems([]);
                      close();
                    }}
                  >
                    ล้างบิล
                  </Btn>
                </View>
              </View>
            )}
          </Entrance>
        </View>
      </Modal>
    </View>
  );
}
