import { View } from "react-native";
import { DoorClosed, DoorOpen } from "lucide-react-native";
import { Dialog, DialogTitle } from "./dialog";
import { colors, spacing, typeSize } from "./theme/tokens";
import { Btn, T, row, useTheme } from "./ui";

export function ShopClosed({ open, signOut }: { open: () => void; signOut: () => void }) {
  const c = useTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: spacing.xl,
        gap: spacing.lg,
        backgroundColor: c.bg,
      }}
    >
      <DoorClosed size={64} color={c.muted} />
      <T b size={typeSize.title} center>
        ร้านปิดอยู่
      </T>
      <T center color={c.muted}>
        เปิดร้านก่อนจึงจะรับออเดอร์และคิดเงินได้
      </T>
      <Btn active label="เปิดร้าน" on={open} style={{ gap: spacing.sm }}>
        <DoorOpen size={20} color={colors.surface} />
        <T b color={colors.surface}>
          เปิดร้าน
        </T>
      </Btn>
      <Btn plain on={signOut}>
        ออกจากระบบ
      </Btn>
    </View>
  );
}

// openBills holds the names of bills still waiting for payment.
export function CloseShopDialog({
  openBills,
  confirm,
  close,
}: {
  openBills: string[];
  confirm: () => void;
  close: () => void;
}) {
  const c = useTheme();
  const blocked = openBills.length > 0;
  return (
    <Dialog close={close} maxWidth={420}>
      <DialogTitle title="ปิดร้าน" close={close} />
      <View style={{ padding: spacing.lg, gap: spacing.lg }}>
        <T color={blocked ? c.danger : undefined}>
          {blocked
            ? "ยังมีบิลค้าง เก็บเงินหรือลบรายการก่อนปิดร้าน: " +
              openBills.join(", ")
            : "ต้องการปิดร้านใช่ไหม"}
        </T>
        <View style={[row, { justifyContent: "flex-end", gap: spacing.sm }]}>
          <Btn on={close}>{blocked ? "ตกลง" : "ยกเลิก"}</Btn>
          {!blocked && (
            <Btn active on={confirm}>
              ปิดร้าน
            </Btn>
          )}
        </View>
      </View>
    </Dialog>
  );
}
