import { useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import { daySales, unpaid, voidBlocked, type Book } from "./bills";
import { Dialog, DialogTitle } from "./dialog";
import { money, type Order } from "./model";
import { radii, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, T, regular, row, useTheme } from "./ui";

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
  const [voiding, setVoiding] = useState("");
  const [reason, setReason] = useState("");
  const today = daySales(orders, new Date());

  function pick(id: string) {
    setVoiding(id);
    setReason("");
  }

  return (
    <Dialog close={close} maxWidth={560}>
      <DialogTitle title="บิลวันนี้" close={close} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ flexShrink: 1 }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      >
        <T b>
          {today.count} บิล รวม {money(today.total)}
          {today.voided ? " · ยกเลิก " + today.voided : ""}
        </T>
        {!!today.cancelled && (
          <T color={c.danger}>
            ยกเลิกก่อนจ่าย {today.cancelled} ครั้ง รวม {money(today.cancelledTotal)}
          </T>
        )}
        {!today.list.length && <T color={c.muted}>วันนี้ยังไม่มีบิล</T>}
        {today.list.map((order) => (
          <View
            key={order.id}
            style={{
              gap: spacing.sm,
              borderWidth: 1,
              borderColor: c.line,
              borderRadius: radii.lg,
              padding: spacing.md,
            }}
          >
            <View style={[row, { justifyContent: "space-between" }]}>
              <T b flex>
                {new Date(order.time).toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {" · "}
                {order.table === "กลับบ้าน" || !order.table
                  ? order.table || "ไม่ระบุโต๊ะ"
                  : "โต๊ะ " + order.table}
              </T>
              <T b numeric color={order.voided ? c.muted : c.ink}>
                {money(order.total)}
              </T>
            </View>
            <T size={typeSize.label} color={c.muted}>
              {order.method}
              {order.share ? " · " + order.share : ""}
              {" · "}
              {order.items.map((line) => line.name + " ×" + line.qty).join(", ")}
            </T>
            {order.voided ? (
              <T color={c.danger}>
                {unpaid(order) ? "ยกเลิกก่อนจ่าย" : "ยกเลิกแล้ว"}: {order.voided.reason} ({order.voided.by})
              </T>
            ) : !canVoid ? null : voidBlocked(orders, book.bills, order) ? (
              <T size={typeSize.label} color={c.muted}>
                ยกเลิกส่วนนี้ไม่ได้ เพราะบิลยังเก็บเงินไม่ครบ
              </T>
            ) : voiding === order.id ? (
              <>
                <TextInput
                  accessibilityLabel="เหตุผลที่ยกเลิก"
                  placeholder="เหตุผลที่ยกเลิก"
                  placeholderTextColor={c.muted}
                  value={reason}
                  onChangeText={setReason}
                  maxLength={100}
                  autoFocus
                  style={{
                    minHeight: touch.minSize,
                    borderWidth: 1,
                    borderColor: c.line,
                    borderRadius: radii.lg,
                    paddingHorizontal: spacing.md,
                    backgroundColor: c.panel,
                    color: c.ink,
                    fontFamily: regular,
                    fontSize: typeSize.action,
                  }}
                />
                <View style={[row, { justifyContent: "flex-end", gap: spacing.sm }]}>
                  <Btn on={() => pick("")}>ไม่ยกเลิก</Btn>
                  <Btn
                    active
                    disabled={!reason.trim()}
                    on={() => {
                      onVoid(order.id, reason.trim());
                      pick("");
                    }}
                  >
                    ยืนยันยกเลิกบิล
                  </Btn>
                </View>
              </>
            ) : (
              <View style={{ alignItems: "flex-end" }}>
                <Btn on={() => pick(order.id)}>ยกเลิกบิล</Btn>
              </View>
            )}
          </View>
        ))}
      </ScrollView>
    </Dialog>
  );
}
