import { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  Armchair,
  ArrowRightLeft,
  CheckCircle2,
  Link2,
  ReceiptText,
  Unlink2,
} from "lucide-react-native";
import { money } from "./model";
import { Dialog, DialogTitle } from "./dialog";
import { dueOf, keyFor, type Book } from "./bills";
import { Feedback } from "./Motion";
import { tableGrid } from "./theme/layout";
import {
  colors,
  radii,
  shadows,
  spacing,
  touch,
  typeSize,
} from "./theme/tokens";
import { Btn, T, orange, row, spread, useTheme, useWorkspace } from "./ui";

type Props = {
  book: Book;
  tableNames?: string[];
  storeName?: string;
  initialJoin?: { selected: string[]; payAfter?: boolean } | null;
  onCancelInitialJoin?: () => void;
  onTable: (table: string) => void;
  onMerge: (tables: string[]) => void;
  onMergeAndPay?: (tables: string[]) => void;
  onUnmerge: (key: string) => void;
  // Set when joining starts from a table's bill.
  joinFrom?: string[];
  onMove: (from: string, to: string) => void;
};

const DEFAULT_TABLES = Array.from({ length: 12 }, (_, i) => String(i + 1));
type Mode =
  | { kind: "join"; selected: string[]; payAfter?: boolean }
  | { kind: "move"; from?: string };

export default function Tables({
  book,
  tableNames,
  storeName,
  initialJoin,
  onCancelInitialJoin,
  onTable,
  onMerge,
  onMergeAndPay,
  onUnmerge,
  joinFrom,
  onMove,
}: Props) {
  const c = useTheme();
  const { width, height, rail, phone, fontScale } = useWorkspace();
  const available = Math.min(width - rail, 1120);
  const { tile, gap, padding, columns } = tableGrid(available, fontScale);
  const small = tile < 180 * fontScale;
  const [mode, setMode] = useState<Mode | null>(() =>
    initialJoin
      ? {
          kind: "join",
          selected: initialJoin.selected,
          payAfter: initialJoin.payAfter,
        }
      : joinFrom
        ? { kind: "join", selected: joinFrom }
        : null,
  );
  const joining = mode?.kind === "join" ? mode.selected : null;
  const payAfterJoin = mode?.kind === "join" ? Boolean(mode.payAfter) : false;
  const moving = mode?.kind === "move" ? mode : null;
  // Tables come from the web settings. A table with an open bill stays listed
  // even after the web removes it, so the bill is never stranded.
  const numbers = [
    ...new Set([
      ...(tableNames ?? DEFAULT_TABLES),
      ...Object.keys(book.bills)
        .filter((k) => k && k !== "กลับบ้าน")
        .flatMap((k) => k.split("+")),
    ]),
  ];
  const occupied = numbers.filter(
    (n) => !!book.bills[keyFor(book.bills, n)],
  ).length;
  const keys = [...new Set((joining ?? []).map((n) => keyFor(book.bills, n)))];
  const joinTotal = keys.reduce(
    (total, key) => total + dueOf(book.bills[key]),
    0,
  );
  const draft = book.bills[""];
  const joinable = [
    ...new Set(numbers.map((n) => keyFor(book.bills, n))),
  ].filter((key) => !book.bills[key]?.paid);
  // Joined bills that can still be separated.
  const groups = joinable.filter((key) => key.includes("+"));
  const [splitting, setSplitting] = useState(false);
  const instruction = joining
    ? payAfterJoin
      ? "แตะเลือกโต๊ะที่มีบิลค้างที่ต้องการจ่ายรวมกัน (อย่างน้อย 2 บิล)"
      : "เลือกอย่างน้อย 2 โต๊ะที่ต้องการรวม"
    : moving?.from
      ? "ย้ายบิลโต๊ะ " +
        moving.from +
        " · " +
        money(dueOf(book.bills[moving.from])) +
        " ไปยังโต๊ะว่าง"
      : moving
        ? "เลือกโต๊ะที่มีบิลค้างเพื่อย้าย"
        : draft
          ? "เลือกโต๊ะให้บิล " + money(dueOf(draft))
          : "";

  function pick(n: string, key: string, selected: boolean) {
    if (moving) {
      if (selected) return setMode({ kind: "move" });
      if (!moving.from) return setMode({ kind: "move", from: key });
      onMove(moving.from, n);
      return setMode(null);
    }
    if (!joining) return onTable(n);
    // All seats of a previously joined bill are selected together.
    const group = key.split("+");
    setMode({
      kind: "join",
      payAfter: payAfterJoin,
      selected: selected
        ? joining.filter((t) => !group.includes(t))
        : [...joining, ...group],
    });
  }

  return (
    <View style={{ flex: 1, minHeight: 0, alignItems: "center" }}>
      <ScrollView
        style={{ width: "100%", maxWidth: available, flex: 1 }}
        contentContainerStyle={{ padding, gap: spacing.lg }}
      >
        <View style={[spread, { flexWrap: "wrap", gap: spacing.md }]}>
          <View style={{ gap: spacing.xs, flexShrink: 1 }}>
            {!!storeName && (
              <T b size={typeSize.label} color={c.accent}>
                {storeName}
              </T>
            )}
            <T b size={typeSize.screen}>
              {joining
                ? payAfterJoin
                  ? "จ่ายรวมโต๊ะ"
                  : "รวมโต๊ะ"
                : moving
                  ? "ย้ายโต๊ะ"
                  : "เลือกโต๊ะ"}
            </T>
            <View style={[row, { flexWrap: "wrap", gap: spacing.lg }]}>
              <View style={row}>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: radii.pill,
                    backgroundColor: c.good,
                  }}
                />
                <T color={c.muted} size={typeSize.label}>
                  ว่าง {numbers.length - occupied} โต๊ะ
                </T>
              </View>
              <View style={row}>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: radii.pill,
                    backgroundColor: orange,
                  }}
                />
                <T color={c.muted} size={typeSize.label}>
                  มีบิล {occupied} โต๊ะ
                </T>
              </View>
            </View>
          </View>
          {!mode && (
            <View style={[row, phone && { width: "100%" }]}>
              <Btn
                label="รวมโต๊ะ"
                style={phone ? { flex: 1 } : undefined}
                disabled={joinable.length < 2}
                on={() => setMode({ kind: "join", selected: [] })}
              >
                <Link2 size={18} color={c.ink} />
                <T b shrink center>
                  รวมโต๊ะ
                </T>
              </Btn>
              <Btn
                label="ย้ายโต๊ะ"
                style={phone ? { flex: 1 } : undefined}
                disabled={!occupied}
                on={() => setMode({ kind: "move" })}
              >
                <ArrowRightLeft size={18} color={c.ink} />
                <T b shrink center>
                  ย้ายโต๊ะ
                </T>
              </Btn>
              <Btn
                label="แยกโต๊ะ"
                style={phone ? { flex: 1 } : undefined}
                disabled={!groups.length}
                on={() => setSplitting(true)}
              >
                <Unlink2 size={18} color={c.ink} />
                <T b shrink center>
                  แยกโต๊ะ
                </T>
              </Btn>
            </View>
          )}
        </View>
        {!!instruction && (
          <View
            style={[
              row,
              {
                padding: spacing.md,
                borderRadius: radii.lg,
                backgroundColor: c.tint,
              },
            ]}
          >
            <ReceiptText color={c.accent} size={20} />
            <T b flex color={c.accent}>
              {instruction}
            </T>
          </View>
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
          {numbers.map((n) => {
            const key = keyFor(book.bills, n);
            const bill = book.bills[key];
            const others = key.split("+").filter((t) => t !== n);
            const selected = joining
              ? joining.includes(n)
              : moving
                ? moving.from === key
                : book.table === key;
            const blocked = joining
              ? !!bill?.paid
              : !!moving &&
                !selected &&
                (moving.from ? !!bill : !bill?.items.length);
            const detail = bill?.paid
              ? "จ่ายบางส่วนแล้ว"
              : others.length
                ? "รวมกับ " + others.join(", ")
                : selected
                  ? "เลือกอยู่"
                  : bill
                    ? "มีบิลค้าง"
                    : moving?.from
                      ? "ย้ายมาที่นี่"
                      : "ว่าง";
            const status = bill ? c.accent : c.good;
            return (
              <Feedback
                key={n}
                card
                accessibilityRole="button"
                accessibilityLabel={"โต๊ะ " + n}
                accessibilityHint={
                  (bill ? money(dueOf(bill)) + " " : "") + detail
                }
                accessibilityState={{ selected, disabled: blocked }}
                disabled={blocked}
                onPress={() => pick(n, key, selected)}
                style={({ pressed }) => ({
                  ...shadows.card,
                  width: tile,
                  minHeight: phone
                    ? 86
                    : Math.min(
                        178,
                        Math.max(
                          112,
                          Math.floor(
                            (height - (mode ? 270 : 192)) /
                              Math.ceil(numbers.length / columns),
                          ),
                        ),
                      ),
                  padding: small ? spacing.md : spacing.lg,
                  justifyContent: "space-between",
                  gap: spacing.sm,
                  borderRadius: radii.panel,
                  opacity: blocked ? 0.45 : 1,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected
                    ? orange
                    : bill
                      ? colors.primaryBorder
                      : c.divider,
                  backgroundColor: pressed || selected ? c.tint : c.panel,
                })}
              >
                <View style={[row, { gap: spacing.sm }]}>
                  {!small && (
                    <Armchair size={22} color={selected ? c.accent : c.muted} />
                  )}
                  <T b flex size={small ? typeSize.heading : typeSize.screen}>
                    โต๊ะ {n}
                  </T>
                  {selected && <CheckCircle2 size={20} color={c.accent} />}
                </View>
                <View style={{ alignItems: "flex-start", gap: spacing.xs }}>
                  {!!bill && (
                    <T
                      b
                      numeric
                      size={small ? typeSize.heading : typeSize.title}
                    >
                      {money(dueOf(bill))}
                    </T>
                  )}
                  <View
                    style={[
                      row,
                      {
                        paddingHorizontal: spacing.sm,
                        paddingVertical: spacing.xs,
                        maxWidth: "100%",
                        backgroundColor: bill ? c.tint : c.goodBg,
                        borderRadius: radii.sm,
                        gap: spacing.xs,
                      },
                    ]}
                  >
                    {others.length ? (
                      <Link2 size={14} color={status} />
                    ) : (
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: radii.pill,
                          backgroundColor: status,
                        }}
                      />
                    )}
                    <T b shrink size={typeSize.small} color={status}>
                      {detail}
                    </T>
                  </View>
                </View>
              </Feedback>
            );
          })}
        </View>
      </ScrollView>
      {!!mode && (
        <View
          style={[
            row,
            {
              width: "100%",
              justifyContent: "center",
              paddingHorizontal: padding,
              paddingVertical: spacing.sm,
              backgroundColor: c.panel,
              borderTopWidth: 1,
              borderColor: c.divider,
            },
          ]}
        >
          <Btn
            style={{ minHeight: touch.primaryCtaHeight }}
            on={() => {
              if (payAfterJoin && onCancelInitialJoin) {
                onCancelInitialJoin();
                return;
              }
              setMode(null);
            }}
          >
            ยกเลิก
          </Btn>
          {joining && (
            <Btn
              active
              disabled={keys.length < 2 || (payAfterJoin && !joinTotal)}
              style={{
                flex: 1,
                maxWidth: 340,
                minHeight: touch.primaryCtaHeight,
              }}
              on={() =>
                payAfterJoin && onMergeAndPay
                  ? onMergeAndPay(joining)
                  : onMerge(joining)
              }
            >
              {payAfterJoin
                ? "จ่ายรวมโต๊ะ " + money(joinTotal)
                : joinTotal
                  ? "รวมบิล " + money(joinTotal)
                  : "รวมโต๊ะ"}
            </Btn>
          )}
        </View>
      )}
      {splitting && (
        <Dialog close={() => setSplitting(false)} maxWidth={440}>
          <DialogTitle title="แยกโต๊ะ" close={() => setSplitting(false)} />
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
          >
            {groups.map((key) => (
              <View key={key} style={[row, { gap: spacing.md }]}>
                <T b flex>
                  โต๊ะ {key}
                </T>
                <T b numeric>
                  {money(dueOf(book.bills[key]))}
                </T>
                <Btn
                  label={"แยกโต๊ะ " + key}
                  on={() => {
                    setSplitting(false);
                    onUnmerge(key);
                  }}
                >
                  แยก
                </Btn>
              </View>
            ))}
          </ScrollView>
        </Dialog>
      )}
    </View>
  );
}
