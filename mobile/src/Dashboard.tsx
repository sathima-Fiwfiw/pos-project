import { useState, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { money, type Order } from "./model";
import { daySales, dayStats, dueOf, voidBlocked, type Book } from "./bills";
import VoidDialog from "./VoidDialog";
import { Feedback, Reveal } from "./Motion";
import { colors, radii, shadows, spacing, touch } from "./theme/tokens";
import { Btn, T, box, orange, spread, useTheme } from "./ui";

type Props = {
  book: Book;
  orders: Order[];
  canVoid: boolean;
  onVoid: (id: string, reason: string) => Promise<string>;
  onMenu: () => void;
};

const CHART = 140;
const clock = (time: number) =>
  new Date(time).toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
  });

export default function Dashboard({
  book,
  orders,
  canVoid,
  onVoid,
  onMenu,
}: Props) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 1024;
  const day = daySales(orders, new Date());
  const { hours, methods, top } = dayStats(day.list);
  const open = Object.values(book.bills).filter((bill) => dueOf(bill) > 0);
  const owed = open.reduce((total, bill) => total + dueOf(bill), 0);
  const [voiding, setVoiding] = useState<Order | null>(null);

  const stats = [
    { label: "ยอดขายวันนี้", value: money(day.total), hero: true },
    { label: "รับเงินแล้ว", value: day.count + " ครั้ง" },
    {
      label: "เฉลี่ยครั้งละ",
      value: money(day.count ? Math.round(day.total / day.count) : 0),
    },
    { label: "ยังไม่จ่าย " + open.length + " บิล", value: money(owed) },
  ];

  return (
    // Also covers the void dialog inside: without this, the first tap on its
    // confirm button only closes the keyboard.
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: width < 480 ? spacing.md : spacing.xxl,
        alignItems: "center",
      }}
    >
      <View style={{ width: "100%", maxWidth: 1200, gap: spacing.lg }}>
        <View style={[spread, { flexWrap: "wrap" }]}>
          <View>
            <T b size={24}>
              ภาพรวมวันนี้
            </T>
            <T color={c.muted}>
              {new Date().toLocaleDateString("th-TH", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
              {day.voided ? " · ยกเลิก " + day.voided + " บิล (ไม่นับในยอด)" : ""}
            </T>
          </View>
          <Btn on={onMenu} active>
            เมนูอาหาร
          </Btn>
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
          {stats.map((stat, i) => (
            <Reveal
              key={i}
              order={i}
              style={{ flexGrow: 1, flexBasis: width < 700 ? "40%" : 0 }}
            >
              <View
                style={[
                  shadows.tactile,
                  {
                    ...box,
                    gap: spacing.xs,
                    backgroundColor: stat.hero ? orange : c.panel,
                    borderColor: stat.hero ? orange : c.line,
                  },
                ]}
              >
                <T color={stat.hero ? colors.textOnDark : c.muted}>
                  {stat.label}
                </T>
                <T b size={28} color={stat.hero ? colors.textOnDark : c.ink}>
                  {stat.value}
                </T>
              </View>
            </Reveal>
          ))}
        </View>

        <View
          style={{
            flexDirection: wide ? "row" : "column",
            alignItems: wide ? "flex-start" : "stretch",
            gap: spacing.lg,
          }}
        >
          <View style={{ flex: wide ? 3 : undefined, gap: spacing.lg }}>
            <Card title="ยอดขายรายชั่วโมง">
              <Hourly hours={hours} />
            </Card>
            <Card title="เมนูขายดี">
              {!top.length && <Empty />}
              {top.map((item) => (
                <Meter
                  key={item.name}
                  label={item.name}
                  value={item.qty + " ที่"}
                  part={item.qty / top[0].qty}
                />
              ))}
            </Card>
            <Card title="รับเงินทางไหนบ้าง">
              {!day.count && <Empty />}
              {Object.entries(methods)
                .sort((a, b) => b[1].total - a[1].total)
                .map(([method, m]) => (
                  <Meter
                    key={method}
                    label={method + " · " + m.count + " ครั้ง"}
                    value={money(m.total)}
                    part={day.total ? m.total / day.total : 0}
                  />
                ))}
            </Card>
          </View>

          <View style={{ flex: wide ? 2 : undefined }}>
            <Card title="ประวัติการขาย">
              {!day.list.length && <Empty />}
              {day.list
                .slice()
                .sort((a, b) => b.time - a.time)
                .map((o, i) => (
                  <View
                    key={o.id}
                    style={{
                      gap: spacing.xs,
                      paddingTop: i ? spacing.md : 0,
                      borderTopWidth: i ? 1 : 0,
                      borderColor: c.line,
                    }}
                  >
                    <View style={[spread, { gap: spacing.sm }]}>
                      <T b flex>
                        {clock(o.time)} ·{" "}
                        {/^\d/.test(o.table) ? "โต๊ะ " + o.table : o.table || "ไม่ระบุโต๊ะ"}
                      </T>
                      <T
                        b
                        size={18}
                        struck={!!o.voided}
                        color={o.voided ? c.muted : undefined}
                      >
                        {money(o.total)}
                      </T>
                    </View>
                    <T size={13} color={c.muted}>
                      {o.id} · {o.method}
                      {o.share ? " · " + o.share : ""}
                    </T>
                    <T size={14}>
                      {o.items.map((v) => v.name + " × " + v.qty).join("  ·  ")}
                    </T>
                    {o.voided ? (
                      <T color={colors.danger}>
                        ยกเลิกแล้ว {clock(o.voided.time)} โดย {o.voided.by} ·
                        เหตุผล: {o.voided.reason}
                      </T>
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
            </Card>
          </View>
        </View>
      </View>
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

function Card({ title, children }: { title: string; children: ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ ...box, backgroundColor: c.panel, borderColor: c.line }}>
      <T b size={18}>
        {title}
      </T>
      {children}
    </View>
  );
}

function Empty() {
  const c = useTheme();
  return <T color={c.muted}>วันนี้ยังไม่มีการขาย</T>;
}

// One labelled bar; `part` is its share of the full width, 0 to 1.
function Meter({
  label,
  value,
  part,
}: {
  label: string;
  value: string;
  part: number;
}) {
  const c = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={[spread, { gap: spacing.sm }]}>
        <T flex>{label}</T>
        <T b>{value}</T>
      </View>
      <View style={{ height: 8, borderRadius: radii.pill, backgroundColor: c.tint }}>
        <View
          style={{
            height: 8,
            width: `${Math.round(part * 100)}%`,
            borderRadius: radii.pill,
            backgroundColor: orange,
          }}
        />
      </View>
    </View>
  );
}

// Columns from the first to the last hour with a sale. Tap one to read it;
// until then the busiest hour is shown.
function Hourly({ hours }: { hours: Record<number, number> }) {
  const c = useTheme();
  const [picked, pick] = useState<number | null>(null);
  const sold = Object.keys(hours).map(Number);
  if (!sold.length) return <Empty />;
  const first = Math.min(...sold);
  const last = Math.max(...sold);
  const peak = sold.reduce((a, b) => (hours[b] > hours[a] ? b : a));
  const selected = picked !== null && picked >= first && picked <= last ? picked : peak;
  const at = (hour: number) => String(hour).padStart(2, "0") + ":00";
  return (
    <View style={{ gap: spacing.sm }}>
      <T color={c.muted}>
        {(selected === peak ? "ช่วงขายดีสุด " : "") + at(selected)} น. ·{" "}
        {money(hours[selected] ?? 0)}
      </T>
      <ScrollView
        horizontal
        contentContainerStyle={{ flexGrow: 1, alignItems: "flex-end", gap: 2 }}
      >
        {Array.from({ length: last - first + 1 }, (_, i) => first + i).map((h) => (
          <Feedback
            key={h}
            accessibilityRole="button"
            accessibilityLabel={at(h) + " น. " + money(hours[h] ?? 0)}
            accessibilityState={{ selected: h === selected }}
            onPress={() => pick(h)}
            style={() => ({
              flex: 1,
              minWidth: touch.minSize,
              alignItems: "center",
              gap: spacing.xs,
            })}
          >
            <View
              style={{
                height: CHART,
                justifyContent: "flex-end",
                alignSelf: "stretch",
                alignItems: "center",
                borderBottomWidth: 1,
                borderColor: c.line,
              }}
            >
              <View
                style={{
                  width: "70%",
                  maxWidth: 40,
                  height: hours[h] ? Math.max(4, (hours[h] / hours[peak]) * CHART) : 0,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                  backgroundColor: h === selected ? colors.primaryPressed : orange,
                }}
              />
            </View>
            <T size={13} b={h === selected} color={h === selected ? c.ink : c.muted}>
              {String(h).padStart(2, "0")}
            </T>
          </Feedback>
        ))}
      </ScrollView>
    </View>
  );
}
