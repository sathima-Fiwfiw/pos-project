import { Feedback, Entrance, Reveal } from "./Motion";
import { colors, shadows, touch } from "./theme/tokens";
import { useRef, useState, type ComponentRef } from "react";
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
} from "lucide-react-native";
import { Line, money, subtotal } from "./model";
import { catalog, categories, categoryOf, isMeal } from "./catalog";
import { Btn, T, Qty, spread, row, regular, orange, useTheme } from "./ui";
import Food from "./Food";
import Customize from "./Customize";
import SplitBill, { type Choice } from "./SplitBill";
import { waitingQty, dueOf, sameLine, type Bill } from "./bills";
type Props = {
  items: Line[];
  setItems: (lines: Line[], editedIndex?: number) => void;
  discount: number;
  setDiscount: (n: number) => void;
  table: string;
  setTable: (t: string) => void;
  choose: () => void;
  order: () => void;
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
  order,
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
  const { width, height } = useWindowDimensions();
  const portrait = width < 1024 || width < height;
  const padding = width < 600 ? 12 : 20;
  const cartWidth = Math.min(460, Math.max(320, Math.round(width * 0.31)));
  const gridGap = width < 600 ? 12 : 16;
  const c = useTheme();
  const [gridWidth, setGridWidth] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const cartOffset = useRef(0);
  const available =
    gridWidth || width - padding * 2 - (portrait ? 0 : cartWidth);
  const minTileWidth = width < 600 ? 144 : 190;
  const columns = Math.max(
    1,
    Math.min(3, Math.floor((available + gridGap) / (minTileWidth + gridGap))),
  );
  const tileWidth = Math.floor((available - (columns - 1) * gridGap) / columns);
  const [query, search] = useState("");
  const [category, select] = useState(0);
  const [marking, setMarking] = useState(false);
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | "sold" | "open"
  >("all");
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
  const availableCount = products.filter(
    (p) => !soldOut.includes(p.productId),
  ).length;
  const visibleProducts =
    marking && availabilityFilter !== "all"
      ? products.filter(
          (p) =>
            soldOut.includes(p.productId) === (availabilityFilter === "sold"),
        )
      : products;
  const tall = portrait && width >= 700;
  const count = items.length;
  const amount = subtotal(items);
  const paid = bill?.paid ?? 0;
  const due = dueOf(bill);
  const waiting = waitingQty(items);
  function change(index: number, line: Line) {
    if (index >= 0) {
      // A different recipe has to be ordered again; fewer units cancel the rest.
      const sent =
        line.detail === items[index].detail
          ? Math.min(line.sent ?? 0, line.qty)
          : 0;
      const next: Line = { ...line, sent };
      if (!sent) delete next.sent;
      return setItems(
        items.map((v, i) => (i === index ? next : v)),
        index,
      );
    }
    const match = items.findIndex((item) => sameLine(item, line));
    if (match < 0) setItems([...items, line]);
    else change(match, { ...line, qty: items[match].qty + line.qty });
  }
  const menu = (
    <View
      style={{
        paddingHorizontal: padding,
        paddingVertical: tall ? 10 : 16,
        gap: tall ? 14 : 16,
      }}
    >
      <View style={width < 480 ? { gap: 8 } : { ...spread, gap: 12 }}>
        <View style={width >= 480 ? { flex: 1 } : undefined}>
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
                  ● เชื่อมต่อฐานข้อมูล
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
        </View>
        <View
          style={{
            ...row,
            backgroundColor: c.panel,
            borderRadius: 12,
            borderColor: c.line,
            borderWidth: 1,
            paddingHorizontal: 12,
            width: width < 480 ? "100%" : "46%",
            maxWidth: 420,
          }}
        >
          <Search size={18} color={c.muted} />
          <TextInput
            accessibilityLabel="ค้นหาเมนู"
            style={{ flex: 1, fontFamily: regular, color: c.ink, height: 44 }}
            value={query}
            onChangeText={search}
            placeholder="ค้นหาเมนูอาหาร"
            placeholderTextColor={c.muted}
          />
        </View>
      </View>
      <View style={{ ...row, flexWrap: "wrap", gap: 8 }}>
        {activeCategories.map((v, i) => (
          <Btn
            key={v}
            style={{ borderRadius: 24, minHeight: tall ? 48 : 44 }}
            on={() => {
              select(i);
              search("");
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
          on={() => {
            setAvailabilityFilter("all");
            setMarking(!marking);
          }}
        >
          {marking ? "เสร็จสิ้น" : "ตั้งของหมด"}
        </Btn>
      </View>
      {marking && (
        <View style={{ ...row, flexWrap: "wrap" }}>
          {(
            [
              ["all", "ทุกสถานะ", products.length],
              ["open", "เปิดขาย", availableCount],
              ["sold", "ของหมด", products.length - availableCount],
            ] as const
          ).map(([value, label, total]) => (
            <Btn
              key={value}
              active={availabilityFilter === value}
              on={() => setAvailabilityFilter(value)}
            >
              {label + " " + total}
            </Btn>
          ))}
        </View>
      )}
      <View
        onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
        style={{ flexDirection: "row", gap: gridGap, flexWrap: "wrap" }}
      >
        {visibleProducts.map((p, i) => {
          const configurable = p.options.length > 0 || isMeal(p);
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
                width: tileWidth,
                ...(quantity ? shadows.cardActive : shadows.card),
                borderRadius: 14,
              }}
            >
              <Feedback
                card
                accessibilityRole={marking ? undefined : "button"}
                accessibilityLabel={p.name + (sold ? " ของหมด" : "")}
                disabled={marking || sold}
                onPress={() => edit({ line: p, index: -1 })}
                style={({ pressed }) => ({
                  backgroundColor: c.panel,
                  opacity: pressed ? 0.8 : 1,
                  overflow: "hidden",
                  borderRadius: 14,
                  borderColor: quantity ? orange : c.line,
                  borderWidth: quantity ? 2 : 1,
                  flexGrow: 1,
                })}
              >
                <View
                  style={{
                    height: Math.max(
                      96,
                      Math.min(280, Math.round(tileWidth * 0.75)),
                    ),
                    width: "100%",
                    backgroundColor: p.imageUrl
                      ? colors.surface
                      : colors.thumbBg,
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
                    justifyContent: "space-between",
                  }}
                >
                  <T size={11} color={c.muted}>
                    {p.categoryName ??
                      activeCategories[getCategoryIndex(p.productId)] ??
                      ""}
                  </T>
                  <View style={{ paddingRight: marking ? 0 : 48 }}>
                    <T b size={tall ? 18 : 14}>
                      {p.name}
                    </T>
                  </View>
                  <View
                    style={{
                      minHeight: 26,
                      justifyContent: "center",
                      paddingRight: marking ? 0 : 52,
                    }}
                  >
                    <T b size={tall ? 24 : 16}>
                      {money(p.price)}
                    </T>
                  </View>
                </View>
              </Feedback>
              {marking ? (
                <Btn
                  label={markLabel}
                  on={() => toggleSold(p.productId)}
                  style={{ marginTop: 6 }}
                >
                  {sold ? "กลับมาขาย" : "ตั้งเป็นของหมด"}
                </Btn>
              ) : (
                <Feedback
                  accessibilityRole="button"
                  accessibilityLabel={
                    (configurable ? "เลือกตัวเลือก " : "เพิ่ม ") + p.name
                  }
                  accessibilityState={{ disabled: sold }}
                  disabled={sold}
                  onPress={() => {
                    if (configurable) edit({ line: p, index: -1 });
                    else change(-1, p);
                  }}
                  style={({ pressed }) => ({
                    opacity: sold ? 0.43 : pressed ? 0.78 : 1,
                    position: "absolute",
                    right: 12,
                    bottom: tall ? 18 : 10,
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
                    const Icon = sold ? Ban : Plus;
                    return (
                      <Icon
                        color={pressed || quantity ? colors.textOnDark : orange}
                        size={24}
                      />
                    );
                  }}
                </Feedback>
              )}
            </Reveal>
          );
        })}
        {!visibleProducts.length && (
          <T>
            {products.length && availabilityFilter === "sold"
              ? "ไม่มีเมนูที่หมด"
              : "ไม่พบเมนู"}
          </T>
        )}
      </View>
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
              {waitingQty([line]) ? (
                <T b size={13} color={orange}>
                  รอสั่ง × {waitingQty([line])}
                </T>
              ) : (
                <T b size={13} color={colors.success}>
                  สั่งแล้ว
                </T>
              )}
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
        paddingHorizontal: padding,
        paddingVertical: portrait ? 13 : 16,
        minHeight: portrait ? 84 : undefined,
        gap: 10,
        flexDirection: portrait ? "row" : "column",
        flexWrap: portrait ? "wrap" : "nowrap",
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
        <View style={[spread, portrait && { width: "100%" }]}>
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
      <View
        style={{
          ...spread,
          flexGrow: 1,
          gap: 8,
          width: width < 600 ? "100%" : undefined,
        }}
      >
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
      {portrait && (
        <Btn
          style={{ minHeight: touch.minSize }}
          on={() => scroll.current?.scrollTo({ y: cartOffset.current })}
        >
          ดูบิล
        </Btn>
      )}
      {due > 1 && (
        <Btn style={{ minHeight: touch.minSize }} on={askSplit}>
          {paid ? "เก็บคนถัดไป" : "แยกบิล / หารเท่า"}
        </Btn>
      )}
      {/* Always in place, so nothing below it moves when the order goes in. */}
      <Btn
        disabled={!waiting}
        style={{ minHeight: 56, flexGrow: 1 }}
        active={!!waiting}
        on={order}
      >
        {waiting
          ? "สั่งอาหาร " + waiting + " รายการ"
          : items.length
            ? "✓ สั่งอาหารแล้ว"
            : "สั่งอาหาร"}
      </Btn>
      <Btn
        disabled={!items.length}
        style={{ minHeight: 56, flexGrow: 1 }}
        active={!waiting}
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
          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled">
            {menu}
            <View
              onLayout={(event) => {
                cartOffset.current = event.nativeEvent.layout.y;
              }}
            >
              {cart}
            </View>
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
              width: cartWidth,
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
                editing={editing.index >= 0}
                maxQty={
                  soldOut.includes(editing.line.productId)
                    ? editing.line.qty
                    : undefined
                }
                close={close}
                save={(v) => {
                  if (editing.index < 0 && soldOut.includes(v.productId)) {
                    close();
                    return;
                  }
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
