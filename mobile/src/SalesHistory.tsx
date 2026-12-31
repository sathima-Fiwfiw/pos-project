import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Ban, Banknote, ChevronDown, ChevronUp, CreditCard, QrCode } from "lucide-react-native";
import { daySales, unpaid, voidBlocked, type Book } from "./bills";
import { ReasonInput } from "./CancelReason";
import { Dialog, DialogTitle } from "./dialog";
import { tableLabel } from "./kitchen";
import { money, type Order } from "./model";
import { radii, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, T, row, spread, useTheme, useWorkspace } from "./ui";

const REASONS = ["คีย์ผิด", "คิดเงินผิด", "ลูกค้าเปลี่ยนใจ"];
const FILTERS = [
  { id: "all", name: "ทั้งหมด", fits: () => true },
  { id: "paid", name: "ชำระแล้ว", fits: (order: Order) => !order.voided },
  { id: "voided", name: "ยกเลิก", fits: (order: Order) => !!order.voided },
];
const units = (order: Order) => order.items.reduce((total, line) => total + line.qty, 0);

function Amount({ name, value, muted }: { name: string; value: string; muted?: boolean }) {
  const c = useTheme();
  return (
    <View style={spread}>
      <T flex size={typeSize.action} color={muted ? c.muted : c.ink} b={!muted}>
        {name}
      </T>
      <T numeric size={typeSize.action} color={muted ? c.muted : c.ink} b={!muted}>
        {value}
      </T>
    </View>
  );
}

/** Asks for the reason, then once more, since the money was already taken. */
function VoidBill({
  order,
  confirm,
  close,
}: {
  order: Order;
  confirm: (reason: string) => void;
  close: () => void;
}) {
  const c = useTheme();
  const [reason, setReason] = useState("");
  const [typing, setTyping] = useState(false);
  return (
    <View
      style={{
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: c.dangerBg,
      }}
    >
      <T b size={typeSize.action}>
        ยกเลิกบิลนี้เพราะอะไร
      </T>
      <View style={[row, { flexWrap: "wrap" }]}>
        {REASONS.map((name) => (
          <Btn
            key={name}
            selected={!typing && reason === name}
            on={() => {
              setTyping(false);
              setReason(name);
            }}
          >
            {name}
          </Btn>
        ))}
        <Btn
          selected={typing}
          on={() => {
            if (!typing) setReason("");
            setTyping(true);
          }}
        >
          อื่น ๆ
        </Btn>
      </View>
      {typing && (
        <View style={row}>
          <ReasonInput value={reason} set={setReason} />
        </View>
      )}
      <View style={row}>
        <Btn on={close} style={{ minHeight: touch.primaryCtaHeight }}>
          ไม่ยกเลิก
        </Btn>
        <Btn
          active
          danger
          disabled={!reason.trim()}
          on={() => confirm(reason.trim())}
          style={{ flex: 1, minHeight: touch.primaryCtaHeight }}
        >
          {"ยืนยันยกเลิกบิล " + money(order.total)}
        </Btn>
      </View>
    </View>
  );
}

function Bill({
  order,
  open,
  toggle,
  canVoid,
  blocked,
  onVoid,
}: {
  order: Order;
  open: boolean;
  toggle: () => void;
  canVoid: boolean;
  blocked: boolean;
  onVoid: (reason: string) => void;
}) {
  const c = useTheme();
  const [voiding, setVoiding] = useState(false);
  const Icon = order.voided
    ? Ban
    : order.method === "เงินสด"
      ? Banknote
      : order.method.startsWith("QR")
        ? QrCode
        : CreditCard;
  const Chevron = open ? ChevronUp : ChevronDown;
  const time = new Date(order.time).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const label = tableLabel(order.table);
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: open ? c.accent : c.line,
        borderRadius: radii.card,
        backgroundColor: c.panel,
        overflow: "hidden",
      }}
    >
      <Btn
        plain
        label={[
          time,
          label,
          money(order.total),
          order.voided && "ยกเลิกแล้ว",
          open ? "ซ่อนรายการ" : "ดูรายการ",
        ]
          .filter(Boolean)
          .join(" ")}
        on={() => {
          setVoiding(false);
          toggle();
        }}
        style={{
          minHeight: 64,
          justifyContent: "flex-start",
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          gap: spacing.md,
        }}
      >
        <Icon size={24} color={order.voided ? c.danger : c.muted} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={[row, { flexWrap: "wrap", rowGap: 0 }]}>
            <T b size={typeSize.heading}>
              {label}
            </T>
            <T numeric size={typeSize.action} color={c.muted}>
              {time}
            </T>
          </View>
          {order.voided ? (
            <T b color={c.danger}>
              {unpaid(order) ? "ยกเลิกก่อนจ่าย" : "ยกเลิกแล้ว"} · {order.voided.reason}
            </T>
          ) : (
            <T numeric color={c.muted}>
              {order.method} · {order.share ?? units(order) + " ชิ้น"}
            </T>
          )}
        </View>
        <T
          b
          numeric
          struck={!!order.voided}
          size={typeSize.title}
          color={order.voided ? c.muted : c.ink}
        >
          {money(order.total)}
        </T>
        <Chevron size={22} color={c.muted} />
      </Btn>
      {open && (
        <View
          style={{
            gap: spacing.md,
            padding: spacing.md,
            borderTopWidth: 1,
            borderColor: c.divider,
          }}
        >
          <View style={{ gap: spacing.sm }}>
            {order.items.map((line, index) => (
              <View key={index} style={[row, { alignItems: "flex-start", gap: spacing.md }]}>
                <T b numeric size={typeSize.action}>
                  {line.qty}
                </T>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T size={typeSize.action}>{line.name}</T>
                  {!!(line.detail || line.note) && (
                    <T size={typeSize.label} color={c.muted}>
                      {[line.detail, line.note].filter(Boolean).join(" · ")}
                    </T>
                  )}
                </View>
                <T numeric size={typeSize.action}>
                  {money(line.price * line.qty)}
                </T>
              </View>
            ))}
          </View>
          <View
            style={{
              gap: spacing.xs,
              borderTopWidth: 1,
              borderColor: c.divider,
              paddingTop: spacing.md,
            }}
          >
            {!!order.discount && <Amount muted name="ส่วนลด" value={"−" + money(order.discount)} />}
            {!!order.paidBefore && (
              <Amount muted name="จ่ายไปก่อนหน้า" value={"−" + money(order.paidBefore)} />
            )}
            <Amount name={order.share ?? "รวม"} value={money(order.total)} />
          </View>
          {order.voided ? (
            <T color={c.muted}>
              ยกเลิกโดย {order.voided.by}{" "}
              {new Date(order.voided.time).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </T>
          ) : !canVoid ? null : blocked ? (
            <T color={c.muted}>ยกเลิกส่วนนี้ไม่ได้ เพราะบิลยังเก็บเงินไม่ครบ</T>
          ) : voiding ? (
            <VoidBill order={order} confirm={onVoid} close={() => setVoiding(false)} />
          ) : (
            <View style={{ alignItems: "flex-end" }}>
              <Btn danger label={"ยกเลิกบิล " + label} on={() => setVoiding(true)}>
                ยกเลิกบิล
              </Btn>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

/** Today's sales, newest first, with a way to cancel one. */
export function SalesHistory({
  orders,
  book,
  canVoid,
  onVoid,
  close,
}: {
  orders: Order[];
  book: Book;
  canVoid: boolean;
  onVoid: (id: string, reason: string) => void;
  close: () => void;
}) {
  const c = useTheme();
  const { height } = useWorkspace();
  const [opened, setOpened] = useState("");
  const [filter, setFilter] = useState(FILTERS[0]);
  const today = daySales(orders, new Date());
  const shown = today.list.filter(filter.fits);

  return (
    <Dialog close={close} maxWidth={640}>
      <DialogTitle title="บิลวันนี้" close={close} />
      {/* Stays in view while the bills scroll. */}
      <View
        style={{
          gap: spacing.md,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          backgroundColor: c.bg,
          borderBottomWidth: 1,
          borderColor: c.divider,
        }}
      >
        <View style={[spread, { flexWrap: "wrap", alignItems: "flex-end" }]}>
          <View>
            <T color={c.muted}>ยอดขาย {today.count} บิล</T>
            <T b numeric size={typeSize.amount}>
              {money(today.total)}
            </T>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            {today.methods.map(([name, total]) => (
              <T key={name} numeric color={c.muted}>
                {name} {money(total)}
              </T>
            ))}
          </View>
        </View>
        {!!today.cancelled && (
          <T b numeric color={c.danger}>
            ยกเลิกก่อนจ่าย {today.cancelled} ครั้ง รวม {money(today.cancelledTotal)}
          </T>
        )}
        {today.list.length > today.count && (
          <View style={[row, { flexWrap: "wrap" }]}>
            {FILTERS.map((option) => (
              <Btn
                key={option.id}
                selected={option === filter}
                on={() => {
                  setFilter(option);
                  setOpened("");
                }}
              >
                {option.name + " " + today.list.filter(option.fits).length}
              </Btn>
            ))}
          </View>
        )}
      </View>
      {/* One height whatever is shown, so nothing jumps when a bill opens. */}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ height: height * 0.65, flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, flexGrow: 1 }}
      >
        {!shown.length && (
          <View style={{ flexGrow: 1, minHeight: 120, justifyContent: "center" }}>
            <T center size={typeSize.action} color={c.muted}>
              {today.list.length ? "ไม่มีบิลในกลุ่มนี้" : "วันนี้ยังไม่มีบิล"}
            </T>
          </View>
        )}
        {shown.map((order) => (
          <Bill
            key={order.id}
            order={order}
            open={opened === order.id}
            toggle={() => setOpened(opened === order.id ? "" : order.id)}
            canVoid={canVoid}
            blocked={voidBlocked(orders, book.bills, order)}
            onVoid={(reason) => onVoid(order.id, reason)}
          />
        ))}
      </ScrollView>
    </Dialog>
  );
}
