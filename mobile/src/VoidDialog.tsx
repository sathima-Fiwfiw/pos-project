import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { money, type Order } from "./model";
import { openShare, type Book } from "./bills";
import { Entrance } from "./Motion";
import { colors, radii, spacing, touch } from "./theme/tokens";
import { Btn, T, regular, row, useTheme } from "./ui";

export default function VoidDialog({
  order,
  bills,
  blocked,
  close,
  confirm,
}: {
  order: Order;
  bills: Book["bills"];
  blocked: boolean;
  close: () => void;
  confirm: (reason: string) => Promise<string>;
}) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = openShare(bills, order.id);
  const where = open === "กลับบ้าน" ? open : open ? "โต๊ะ " + open : "ที่ยังไม่มีโต๊ะ";
  const dismiss = () => {
    if (!busy) close();
  };
  async function submit() {
    setBusy(true);
    const message = await confirm(reason);
    setBusy(false);
    if (message) setError(message);
    else close();
  }
  return (
    <Modal transparent animationType="fade" onRequestClose={dismiss}>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, backgroundColor: colors.backdrop }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: spacing.xxl,
          }}
        >
          <Entrance modal>
            <View
              style={{
                width: Math.min(520, width - spacing.xxl * 2),
                padding: spacing.xxl,
                gap: spacing.md,
                borderRadius: radii.panel,
                backgroundColor: c.panel,
              }}
            >
              <T b size={20}>
                ยกเลิกบิล {order.id} · {money(order.total)}
              </T>
              <T>
                รายการอาหารจะไม่กลับไปที่โต๊ะ บิลยังอยู่ในประวัติแต่ไม่นับในยอดขาย และกู้คืนไม่ได้
              </T>
              {blocked ? (
                <T b color={colors.danger}>
                  ยกเลิกไม่ได้: ส่วนหารนี้ไม่ได้ผูกกับบิลที่ยังเปิดอยู่ ให้ปิดบิลที่จ่ายค้างไว้ก่อน
                  แล้วลองอีกครั้ง
                </T>
              ) : open !== undefined ? (
                <T b color={colors.danger}>
                  บิล{where} ยังเปิดอยู่: {money(order.total)} จะกลับเป็นยอดค้างชำระ
                  และจำนวนคนที่จ่ายแล้วลดลง 1
                </T>
              ) : (
                !!order.share && (
                  <T b color={colors.danger}>
                    ไม่พบบิลที่ยังเปิดอยู่ของส่วนหารนี้ ยอดนี้จะไม่กลับเป็นยอดค้างชำระ
                  </T>
                )
              )}
              <T b>เหตุผลที่ยกเลิก (จำเป็น)</T>
              <TextInput
                accessibilityLabel="เหตุผลที่ยกเลิก"
                multiline
                maxLength={200}
                placeholder="เช่น คิดเงินผิด"
                placeholderTextColor={c.muted}
                value={reason}
                onChangeText={setReason}
                style={{
                  fontFamily: regular,
                  color: c.ink,
                  borderWidth: 1,
                  borderColor: c.line,
                  borderRadius: radii.lg,
                  padding: spacing.md,
                  minHeight: touch.minSize * 2,
                  backgroundColor: c.bg,
                  textAlignVertical: "top",
                }}
              />
              {!!error && <T color={colors.danger}>{error}</T>}
              <View style={row}>
                <Btn
                  disabled={busy}
                  style={{ minHeight: touch.primaryCtaHeight }}
                  on={close}
                >
                  ไม่ยกเลิก
                </Btn>
                <Btn
                  active
                  disabled={blocked || busy || !reason.trim()}
                  style={{ flex: 1, minHeight: touch.primaryCtaHeight }}
                  on={submit}
                >
                  {busy ? "กำลังบันทึก…" : "ยืนยันยกเลิกบิล"}
                </Btn>
              </View>
            </View>
          </Entrance>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
