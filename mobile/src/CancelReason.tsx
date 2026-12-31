import { useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import { Dialog, DialogTitle } from "./dialog";
import { type Line, money, subtotal } from "./model";
import { radii, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, T, regular, row, useTheme } from "./ui";

const REASONS = ["ลูกค้าเปลี่ยนใจ", "คีย์ผิด", "ของหมด", "รอนาน"];

export function ReasonInput({ value, set }: { value: string; set: (value: string) => void }) {
  const c = useTheme();
  return (
    <TextInput
      accessibilityLabel="เหตุผลที่ยกเลิก"
      placeholder="เหตุผลที่ยกเลิก"
      placeholderTextColor={c.muted}
      value={value}
      onChangeText={set}
      maxLength={100}
      autoFocus
      style={{
        flex: 1,
        minWidth: 0,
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
  );
}

/** Asks why ordered dishes are taken off an unpaid bill. Nothing changes until a reason is given. */
export function CancelReason({
  table,
  lines,
  paid = 0,
  confirm,
  close,
}: {
  table: string;
  lines: Line[];
  paid?: number;
  confirm: (reason: string) => void;
  close: () => void;
}) {
  const c = useTheme();
  const [typing, setTyping] = useState(false);
  const [other, setOther] = useState("");
  return (
    <Dialog close={close} maxWidth={480}>
      <DialogTitle title="ยกเลิกของที่สั่งครัวแล้ว" close={close} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      >
        <View style={[row, { justifyContent: "space-between" }]}>
          <T b flex>
            {table === "กลับบ้าน" ? table : "โต๊ะ " + table}
          </T>
          <T b numeric>
            {money(subtotal(lines))}
          </T>
        </View>
        <View>
          {lines.map((line, i) => (
            <T key={i} color={c.danger}>
              {line.name} ×{line.qty}
              {line.detail ? " · " + line.detail : ""}
            </T>
          ))}
        </View>
        {!!paid && <T color={c.danger}>บิลนี้รับเงินไว้แล้ว {money(paid)}</T>}
        <T b>แตะเหตุผลเพื่อยกเลิกทันที</T>
        <View style={[row, { flexWrap: "wrap", gap: spacing.sm }]}>
          {REASONS.map((reason) => (
            <Btn key={reason} on={() => confirm(reason)}>
              {reason}
            </Btn>
          ))}
          <Btn selected={typing} on={() => setTyping(true)}>
            อื่น ๆ
          </Btn>
        </View>
        {typing && (
          <View style={[row, { gap: spacing.sm }]}>
            <ReasonInput value={other} set={setOther} />
            <Btn active danger disabled={!other.trim()} on={() => confirm(other.trim())}>
              ยืนยัน
            </Btn>
          </View>
        )}
        <View style={{ alignItems: "flex-end" }}>
          <Btn on={close}>ไม่ยกเลิก</Btn>
        </View>
      </ScrollView>
    </Dialog>
  );
}
