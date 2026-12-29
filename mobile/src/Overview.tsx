import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  Link2,
  Unlink2,
  Utensils,
} from "lucide-react-native";
import { money, subtotal, type Order } from "./model";
import { daySales, dueOf, keyFor, voidBlocked, type Book } from "./bills";
import VoidDialog from "./VoidDialog";
import { Feedback, Reveal } from "./Motion";
import { colors, radii, shadows, spacing } from "./theme/tokens";
import { Btn, T, box, orange, row, spread, useTheme } from "./ui";

type Props = {
  page: "dashboard" | "tables";
  book: Book;
  onTable: (table: string) => void;
  onMerge: (tables: string[]) => void;
  onUnmerge: (key: string) => void;
  onMove: (from: string, to: string) => void;
  canVoid: boolean;
  onVoid: (id: string, reason: string) => Promise<string>;
  orders: Order[];
  onMenu: () => void;
  dark: boolean;
};

export default function Overview({
  page,
  book,
  onTable,
  onMerge,
  onUnmerge,
  onMove,
  canVoid,
  onVoid,
  orders,
  onMenu,
}: Props) {
  const c = useTheme();
  const day = daySales(orders, new Date());
  const [voiding, setVoiding] = useState<Order | null>(null);
  const card = { ...box, backgroundColor: c.panel, borderColor: c.line };
  if (page === "tables")
    return (
      <Tables
        book={book}
        onTable={onTable}
        onMerge={onMerge}
        onUnmerge={onUnmerge}
        onMove={onMove}
        onMenu={onMenu}
      />
    );
  return (
    // Also covers the void dialog inside: without this, the first tap on its
    // confirm button only closes the keyboard.
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 24, gap: 18 }}
    >
      <View style={spread}>
        <T b size={24}>
          ยอดขายวันนี้
        </T>
        <Btn on={onMenu} active>
          เมนูอาหาร
        </Btn>
      </View>
      <View style={card}>
        <T b size={32} color={orange}>
          ฿{day.total.toLocaleString("th-TH")}
        </T>
        <T>
          {day.count} ออเดอร์
          {day.voided ? " · ยกเลิก " + day.voided + " บิล (ไม่นับในยอด)" : ""}
        </T>
      </View>
      <T b size={19}>
        ประวัติการขายวันนี้
      </T>
      {!day.list.length && <T color={c.muted}>ยังไม่มีรายการชำระเงินวันนี้</T>}
      {day.list
        .slice()
        .sort((a, b) => b.time - a.time)
        .map((o) => (
          <View key={o.id} style={card}>
            <View style={[spread, { gap: spacing.sm }]}>
              <T b flex>
                {o.id} · {new Date(o.time).toLocaleTimeString("th-TH")}
              </T>
              <T
                b
                size={18}
                struck={!!o.voided}
                color={o.voided ? c.muted : undefined}
              >
                ฿{o.total.toLocaleString("th-TH")}
              </T>
            </View>
            <T color={c.muted}>
              {o.table} · {o.method}
              {o.share ? " · " + o.share : ""}
            </T>
            <T>{o.items.map((i) => i.name + " × " + i.qty).join("  ·  ")}</T>
            {o.voided ? (
              <View>
                <T b color={colors.danger}>
                  ยกเลิกแล้ว ·{" "}
                  {new Date(o.voided.time).toLocaleTimeString("th-TH")} · โดย{" "}
                  {o.voided.by}
                </T>
                <T color={colors.danger}>เหตุผล: {o.voided.reason}</T>
              </View>
            ) : (
              canVoid && (
                <Btn
                  label={"ยกเลิกบิล " + o.id}
                  style={{ alignSelf: "flex-end" }}
                  on={() => setVoiding(o)}
                >
                  <T b size={14} color={colors.danger}>
                    ยกเลิกบิล
                  </T>
                </Btn>
              )
            )}
          </View>
        ))}
      {voiding && (
        <VoidDialog
          order={voiding}
          bills={book.bills}
          blocked={voidBlocked(orders, book.bills, voiding)}
          close={() => setVoiding(null)}
          confirm={(reason) => onVoid(voiding.id, reason)}
        />
      )}
    </ScrollView>
  );
}

function Tables({
  book,
  onTable,
  onMerge,
  onUnmerge,
  onMove,
  onMenu,
}: Pick<
  Props,
  "book" | "onTable" | "onMerge" | "onUnmerge" | "onMove" | "onMenu"
>) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const compact = width < 480;
  const padding = compact ? spacing.md : spacing.xxl;
  const columns = compact ? 2 : width < 700 ? 3 : 4;
  const gridWidth = Math.min(width - padding * 2, 880);
  const cardWidth = Math.floor(
    (gridWidth - spacing.lg * (columns - 1)) / columns,
  );
  // null while picking one table; a list while joining several.
  const [joining, setJoining] = useState<string[] | null>(null);
  // null unless moving a bill; `from` is set once its table is picked.
  const [moving, setMoving] = useState<{ from?: string } | null>(null);
  const movable = Object.keys(book.bills).some(
    (key) => key && key !== "กลับบ้าน",
  );
  const keys = [...new Set((joining ?? []).map((n) => keyFor(book.bills, n)))];
  const joinTotal = keys.reduce(
    (total, key) => total + dueOf(book.bills[key]),
    0,
  );
  const draft = book.bills[""]?.items ?? [];
  const joinable = Object.entries(book.bills).filter(
    ([key, bill]) => key && key !== "กลับบ้าน" && !bill.paid,
  );
  const button = { minHeight: 52, paddingHorizontal: 24 };
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        flexGrow: 1,
        alignItems: "center",
        justifyContent: "center",
        padding,
      }}
    >
      <View style={{ width: gridWidth, gap: spacing.xxl }}>
        <View style={{ alignItems: "center", gap: spacing.xs }}>
          <T b size={28}>
            {joining ? "รวมโต๊ะ" : moving ? "ย้ายโต๊ะ" : "เลือกโต๊ะ"}
          </T>
          <T color={c.muted}>
            {joining
              ? "แตะโต๊ะที่มีบิลค้างที่จะคิดเงินด้วยกัน อย่างน้อย 2 บิล"
              : moving
                ? moving.from
                  ? "ย้ายบิลโต๊ะ " +
                    moving.from +
                    " " +
                    money(dueOf(book.bills[moving.from])) +
                    " · แตะโต๊ะว่างปลายทาง"
                  : "แตะโต๊ะที่มีบิลค้างที่ต้องการย้าย"
                : draft.length
                  ? "บิลที่ยังไม่มีโต๊ะ " + money(subtotal(draft)) + " · แตะโต๊ะเพื่อใส่"
                  : "แตะโต๊ะเพื่อรับออเดอร์หรือเปิดบิลที่ค้าง"}
          </T>
        </View>
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.lg }}
        >
          {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((n, i) => {
            const key = keyFor(book.bills, n);
            const bill = book.bills[key];
            const others = key.split("+").filter((t) => t !== n);
            const on = joining
              ? joining.includes(n)
              : moving
                ? moving.from === key
                : book.table === key;
            // Joining: unpaid bills only. Moving: a bill, then a free table.
            const blocked = joining
              ? !bill || !!bill.paid
              : !!moving && !on && (moving.from ? !!bill : !bill);
            const ink = on ? colors.textOnDark : c.ink;
            const soft = on ? colors.textOnDark : c.muted;
            return (
              <Reveal key={n} order={i}>
                <Feedback
                  card
                  accessibilityRole="button"
                  accessibilityLabel={"โต๊ะ " + n}
                  accessibilityState={{ selected: on, disabled: blocked }}
                  disabled={blocked}
                  onPress={() => {
                    if (moving) {
                      if (on) return setMoving({});
                      if (!moving.from) return setMoving({ from: key });
                      onMove(moving.from, n);
                      return setMoving(null);
                    }
                    if (!joining) return onTable(n);
                    // A group that is already joined is picked as one.
                    const group = key.split("+");
                    setJoining(
                      on
                        ? joining.filter((t) => !group.includes(t))
                        : [...joining, ...group],
                    );
                  }}
                  style={({ pressed }) => [
                    shadows.card,
                    {
                      width: cardWidth,
                      minHeight: 132,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: spacing.xs,
                      borderRadius: radii.panel,
                      opacity: blocked ? 0.43 : 1,
                      borderWidth: bill ? 2 : 1,
                      borderColor: on || bill ? orange : c.line,
                      backgroundColor: on ? orange : bill ? c.tint : c.panel,
                    },
                    pressed && {
                      borderColor: colors.primaryBorder,
                      backgroundColor: on ? colors.primaryPressed : c.tint,
                    },
                  ]}
                >
                  <T color={soft}>โต๊ะ</T>
                  <T b size={36} color={ink}>
                    {n}
                  </T>
                  <T b={!!bill} color={bill ? ink : soft}>
                    {bill ? money(dueOf(bill)) : "ว่าง"}
                  </T>
                  <View style={[row, { gap: spacing.xs }]}>
                    {others.length ? (
                      <Link2 size={14} color={soft} />
                    ) : on ? (
                      <Check size={14} color={soft} />
                    ) : (
                      <Utensils size={14} color={soft} />
                    )}
                    <T size={13} color={soft}>
                      {bill?.paid
                        ? "จ่ายบางส่วนแล้ว"
                        : others.length
                          ? "รวมกับ " + others.join(", ")
                          : joining && !bill
                            ? "ไม่มีบิลให้รวม"
                          : moving?.from && !bill
                            ? "ย้ายมาที่นี่"
                            : on
                              ? "เลือกอยู่"
                              : bill
                                ? "มีบิลค้าง"
                                : "แตะเพื่อเลือก"}
                    </T>
                  </View>
                </Feedback>
              </Reveal>
            );
          })}
        </View>
        <View style={[row, { justifyContent: "center", flexWrap: "wrap" }]}>
          {joining ? (
            <>
              <Btn style={button} on={() => setJoining(null)}>
                ยกเลิก
              </Btn>
              <Btn
                active
                disabled={keys.length < 2}
                style={button}
                on={() => onMerge(joining)}
              >
                {"รวมบิล " + money(joinTotal)}
              </Btn>
            </>
          ) : moving ? (
            <Btn style={button} on={() => setMoving(null)}>
              ยกเลิก
            </Btn>
          ) : (
            <>
              <Btn style={button} on={onMenu}>
                <View style={row}>
                  <ArrowLeft size={18} color={c.ink} />
                  <T b>กลับไปเมนูอาหาร</T>
                </View>
              </Btn>
              <Btn
                style={button}
                disabled={joinable.length < 2}
                on={() => setJoining([])}
              >
                <View style={row}>
                  <Link2 size={18} color={c.ink} />
                  <T b>รวมโต๊ะ</T>
                </View>
              </Btn>
              <Btn style={button} disabled={!movable} on={() => setMoving({})}>
                <View style={row}>
                  <ArrowRightLeft size={18} color={c.ink} />
                  <T b>ย้ายโต๊ะ</T>
                </View>
              </Btn>
              {Object.keys(book.bills)
                .filter((key) => key.includes("+") && !book.bills[key].paid)
                .map((key) => (
                  <Btn key={key} style={button} on={() => onUnmerge(key)}>
                    <View style={row}>
                      <Unlink2 size={18} color={colors.danger} />
                      <T b color={colors.danger}>
                        {"ยกเลิกรวมโต๊ะ " + key}
                      </T>
                    </View>
                  </Btn>
                ))}
            </>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
