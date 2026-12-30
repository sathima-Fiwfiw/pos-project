import { useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import {
  Armchair,
  Check,
  ChevronDown,
  ChevronRight,
  Link2,
  NotebookPen,
  Pencil,
  ReceiptText,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from "lucide-react-native";
import { Dialog, DialogActions, DialogTitle } from "./dialog";
import { dueOf, waitingQty, type Bill } from "./bills";
import Food from "./Food";
import { type Line, money, subtotal } from "./model";
import { Reveal } from "./Motion";
import { colors, radii, spacing, touch, typeSize } from "./theme/tokens";
import {
  Btn,
  Qty,
  T,
  regular,
  row,
  spread,
  useTheme,
  useWorkspace,
} from "./ui";

type BillActions = {
  bill?: Bill;
  table: string;
  choose: () => void;
  join: () => void;
  order: () => void;
  split: () => void;
  joinPay?: () => void;
  joinCount?: number;
  pay: () => void;
};
type CartProps = BillActions & {
  close?: () => void;
  soldOut: number[];
  setTable: (table: string) => void;
  setDiscount: (amount: number) => void;
  clear: () => void;
  edit: (line: Line, index: number) => void;
  change: (index: number, line: Line) => void;
  remove: (index: number) => void;
};

const action = {
  minHeight: touch.primaryCtaHeight,
  paddingHorizontal: spacing.sm,
};
const icon = { width: touch.minSize, paddingHorizontal: 0 };
const tableName = (table: string) =>
  table === "กลับบ้าน" ? table : table ? "โต๊ะ " + table : "เลือกโต๊ะ";

export function CartBar({
  bill,
  table,
  order,
  split,
  joinPay,
  joinCount = 0,
  pay,
  choose,
  open,
}: BillActions & { open: () => void }) {
  const { menuWidth, fontScale } = useWorkspace();
  const c = useTheme();
  const waiting = waitingQty(bill?.items ?? []);
  const due = dueOf(bill);
  const roomy = menuWidth >= 560 * fontScale;
  const narrow = menuWidth < 360 * fontScale;
  return (
    <View
      style={[
        row,
        {
          paddingHorizontal: roomy ? spacing.lg : spacing.sm,
          paddingVertical: spacing.sm,
          backgroundColor: c.panel,
          borderTopWidth: 1,
          borderColor: c.divider,
        },
      ]}
    >
      {!bill && (
        <Btn
          style={{ ...action, flex: 1 }}
          on={table === "กลับบ้าน" ? open : choose}
        >
          <Armchair color={c.accent} size={19} />
          <T shrink b>
            {tableName(table)}
          </T>
          <ChevronDown color={c.muted} size={16} />
        </Btn>
      )}
      <Btn
        plain={!!bill}
        label="ดูบิล"
        style={{
          ...action,
          flex: roomy ? 1.5 : 1,
          paddingHorizontal: spacing.xs,
          gap: spacing.xs,
        }}
        on={open}
      >
        {roomy && <ReceiptText size={22} color={c.accent} />}
        <View style={{ flexShrink: 1, alignItems: "center" }}>
          <T b center size={typeSize.small} color={c.muted}>
            ดูบิล{bill && table ? " · " + tableName(table) : ""}
          </T>
          <T b center numeric size={typeSize.heading}>
            {money(due)}
          </T>
        </View>
        {!narrow && <ChevronRight size={16} color={c.muted} />}
      </Btn>
      {!!bill && (
        <>
          {(!narrow || !!waiting) && (
            <Btn
              active={!!waiting}
              style={{ ...action, flex: roomy ? 1.4 : 1 }}
              disabled={!waiting}
              on={order}
            >
              {waiting ? "สั่งอาหาร " + waiting : "✓ สั่งแล้ว"}
            </Btn>
          )}
          {roomy && due > 1 && (
            <Btn style={{ ...action, flex: 1 }} on={split}>
              {bill.paid ? "เก็บคนถัดไป" : "แยกบิล"}
            </Btn>
          )}
          {roomy && !!joinPay && !bill.paid && (
            <Btn
              style={{ ...action, flex: 1, gap: spacing.xs }}
              on={joinPay}
            >
              <Link2 size={16} color={c.accent} />
              <T b shrink size={typeSize.label} color={c.accent}>
                รวมโต๊ะ{joinCount > 0 ? ` (${joinCount})` : ""}
              </T>
            </Btn>
          )}
          {(!narrow || !waiting) && (
            <Btn style={{ ...action, flex: 1 }} active={!waiting} on={pay}>
              {bill.paid ? "จ่ายที่เหลือ" : "ชำระเงิน"}
            </Btn>
          )}
        </>
      )}
    </View>
  );
}

function DiscountDialog({
  discount,
  max,
  save,
  close,
}: {
  discount: number;
  max: number;
  save: (amount: number) => void;
  close: () => void;
}) {
  const c = useTheme();
  const [text, setText] = useState(discount ? String(discount) : "");
  const confirm = () => {
    save(Math.min(max, Number(text)));
    close();
  };
  return (
    <Dialog close={close} maxWidth={400}>
      <DialogTitle title="ส่วนลด (บาท)" close={close} />
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <TextInput
          accessibilityLabel="ส่วนลด"
          autoFocus
          keyboardType="number-pad"
          returnKeyType="done"
          onSubmitEditing={confirm}
          value={text}
          placeholder="0"
          placeholderTextColor={c.muted}
          onChangeText={(v) => setText(v.replace(/\D/g, "").slice(0, 7))}
          style={{
            minHeight: touch.primaryCtaHeight,
            textAlign: "center",
            fontFamily: regular,
            fontSize: typeSize.amount,
            color: c.ink,
            borderColor: c.line,
            borderWidth: 1,
            borderRadius: radii.md,
          }}
        />
        <T center color={Number(text) > max ? c.danger : c.muted}>
          {Number(text) > max
            ? "เกินยอดบิล จะลดได้ " + money(max)
            : "ยอดบิล " + money(max)}
        </T>
      </View>
      <DialogActions>
        <Btn style={action} on={close}>
          ยกเลิก
        </Btn>
        <Btn active style={{ ...action, flex: 1 }} on={confirm}>
          ใช้ส่วนลด
        </Btn>
      </DialogActions>
    </Dialog>
  );
}

export default function Cart(p: CartProps) {
  const c = useTheme();
  const { cartWidth, fontScale, height } = useWorkspace();
  const [measured, setMeasured] = useState(height);
  const [discounting, setDiscounting] = useState(false);
  const { items = [], discount = 0, paid = 0, split } = p.bill ?? {};
  const waiting = waitingQty(items);
  const amount = subtotal(items);
  const due = dueOf(p.bill);
  const count = items.reduce((sum, line) => sum + line.qty, 0);
  const short = measured < 520 * fontScale;
  const compact = cartWidth < 360 * fontScale;
  const padding = compact ? spacing.md : spacing.lg;
  const takeaway = p.table === "กลับบ้าน";
  const location = (
    <View style={row}>
      <Btn
        selected={!takeaway}
        style={{ flex: 1.3, paddingHorizontal: spacing.xs, gap: spacing.xs }}
        on={() => (takeaway ? p.setTable("") : p.choose())}
      >
        <Armchair size={18} color={takeaway ? c.muted : c.accent} />
        <T
          center
          b
          shrink
          size={typeSize.label}
          color={takeaway ? c.ink : c.accent}
        >
          {takeaway ? "ทานที่ร้าน" : tableName(p.table)}
        </T>
        {!takeaway && <ChevronDown color={c.accent} size={16} />}
      </Btn>
      {!!p.table && !takeaway && !paid && (
        <Btn label="รวมกับโต๊ะอื่น" style={icon} on={p.join}>
          <Link2 size={18} color={c.ink} />
        </Btn>
      )}
      <Btn
        selected={takeaway}
        style={{ flex: 1, paddingHorizontal: spacing.xs, gap: spacing.xs }}
        on={() => p.setTable("กลับบ้าน")}
      >
        <ShoppingBag size={17} color={takeaway ? c.accent : c.muted} />
        <T
          b
          center
          shrink
          size={typeSize.label}
          color={takeaway ? c.accent : c.ink}
        >
          กลับบ้าน
        </T>
      </Btn>
    </View>
  );
  const totals = (
    <View style={{ gap: spacing.xs }}>
      {!!discount && (
        <View style={spread}>
          <T color={c.muted}>ยอดรวม</T>
          <T numeric>{money(amount)}</T>
        </View>
      )}
      {!!paid && (
        <View style={spread}>
          <T shrink color={c.good}>
            จ่ายแล้ว {split ? split.done + "/" + split.people + " คน" : ""}
          </T>
          <T b numeric color={c.good}>
            −{money(paid)}
          </T>
        </View>
      )}
      {paid > amount - discount && (
        <T color={c.danger}>
          รับเงินเกินบิล {money(paid - (amount - discount))} ต้องคืนลูกค้า
        </T>
      )}
      <View style={spread}>
        <T b shrink size={typeSize.action}>
          {paid ? "ยอดค้างชำระ" : "ยอดชำระ"}
        </T>
        <T b numeric size={typeSize.amount}>
          {money(due)}
        </T>
      </View>
    </View>
  );
  const splitButton =
    due > 1 ? (
      <Btn style={{ ...action, flex: 1 }} on={p.split}>
        {paid ? "เก็บคนถัดไป" : "แยกบิล"}
      </Btn>
    ) : null;
  const joinButton =
    !!items.length && !paid && p.joinPay ? (
      <Btn style={{ ...action, flex: 1, gap: spacing.xs }} on={p.joinPay}>
        <Link2 size={16} color={c.accent} />
        <T b center shrink size={typeSize.label} color={c.accent}>
          จ่ายรวมโต๊ะ{(p.joinCount ?? 0) > 0 ? ` (${p.joinCount})` : ""}
        </T>
      </Btn>
    ) : null;

  return (
    <View
      onLayout={(e) => setMeasured(e.nativeEvent.layout.height)}
      style={{
        width: cartWidth,
        maxWidth: "100%",
        height: "100%",
        minHeight: 0,
        backgroundColor: c.panel,
        borderLeftWidth: 1,
        borderColor: c.divider,
      }}
    >
      <View
        style={{
          paddingHorizontal: padding,
          paddingTop: short ? 0 : spacing.sm,
          gap: spacing.sm,
          paddingBottom: short ? 0 : spacing.md,
          borderBottomWidth: 1,
          borderColor: c.divider,
        }}
      >
        <View style={[row, { minHeight: touch.minSize }]}>
          <ReceiptText color={c.accent} size={22} />
          <T b flex size={typeSize.heading}>
            รายการสั่งซื้อ{count ? " (" + count + ")" : ""}
          </T>
          {!!items.length && (
            <Btn
              plain
              label="ล้างรายการ"
              on={p.clear}
              style={{ paddingHorizontal: spacing.xs, gap: spacing.xs }}
            >
              <Trash2 color={c.danger} size={17} />
              {(!p.close || !compact) && (
                <T size={typeSize.small} color={c.danger}>
                  ล้าง
                </T>
              )}
            </Btn>
          )}
          {p.close && (
            <Btn plain label="ปิดบิล" style={icon} on={p.close}>
              <X size={22} color={c.ink} />
            </Btn>
          )}
        </View>
        {!short && location}
      </View>
      <ScrollView
        style={{ flex: 1, minHeight: 0 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: padding,
          paddingVertical: spacing.sm,
        }}
      >
        {short && location}
        {!items.length && (
          <View
            style={{
              flexGrow: 1,
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: spacing.xxl,
              gap: spacing.sm,
            }}
          >
            <View
              style={{
                backgroundColor: c.bg,
                borderRadius: radii.pill,
                padding: spacing.lg,
              }}
            >
              <ShoppingBag color={c.muted} size={32} strokeWidth={1.6} />
            </View>
            <T b size={typeSize.heading}>
              ยังไม่มีรายการ
            </T>
            <T center color={c.muted}>
              เลือกเมนูเพื่อเพิ่มเข้าบิล
            </T>
            {p.close && <Btn on={p.close}>กลับไปเลือกเมนู</Btn>}
          </View>
        )}
        {items.map((line, index) => {
          const occurrence = items
            .slice(0, index)
            .filter(
              (v) => v.productId === line.productId && v.detail === line.detail,
            ).length;
          return (
            <CartLine
              key={line.productId + ":" + line.detail + ":" + occurrence}
              line={line}
              sold={p.soldOut.includes(line.productId)}
              compact={compact}
              edit={() => p.edit(line, index)}
              change={(next) => p.change(index, next)}
              remove={() => p.remove(index)}
            />
          );
        })}
        {!!items.length &&
          (discount ? (
            <View style={[spread, { paddingVertical: spacing.sm }]}>
              <Btn
                label="แก้ส่วนลด"
                style={{ flex: 1, justifyContent: "space-between" }}
                on={() => setDiscounting(true)}
              >
                <T shrink>ส่วนลด</T>
                <T b numeric color={c.accent}>
                  −{money(discount)}
                </T>
              </Btn>
              <Btn
                plain
                label="ลบส่วนลด"
                style={icon}
                on={() => p.setDiscount(0)}
              >
                <X color={c.muted} size={18} />
              </Btn>
            </View>
          ) : (
            <Btn
              plain
              style={{ alignSelf: "flex-start", paddingHorizontal: spacing.xs }}
              on={() => setDiscounting(true)}
            >
              <Tag size={16} color={c.accent} />
              <T b color={c.accent} size={typeSize.label}>
                ใส่ส่วนลด
              </T>
            </Btn>
          ))}
        {short && totals}
        {short && (due > 1 || !!joinButton) && (
          <View style={[row, { paddingVertical: spacing.sm }]}>
            {splitButton}
            {joinButton}
          </View>
        )}
      </ScrollView>
      <View
        style={{
          borderTopWidth: 1,
          borderColor: c.divider,
          paddingHorizontal: padding,
          paddingVertical: short ? spacing.xs : spacing.md,
          gap: spacing.sm,
        }}
      >
        {!short && totals}
        <View
          style={{ flexDirection: short ? "row" : "column", gap: spacing.sm }}
        >
          <Btn
            active={!!waiting}
            disabled={!waiting}
            style={{
              ...action,
              ...(short && { flex: 1 }),
              ...(items.length && !waiting
                ? {
                    backgroundColor: c.goodBg,
                    borderColor: c.goodBg,
                    opacity: 1,
                  }
                : {}),
            }}
            on={p.order}
          >
            {waiting ? (
              "สั่งอาหาร " + waiting + (short ? "" : " รายการ")
            ) : items.length ? (
              <>
                <Check size={18} color={c.good} />
                <T center shrink b color={c.good}>
                  {short ? "สั่งแล้ว" : "สั่งอาหารแล้ว"}
                </T>
              </>
            ) : (
              "สั่งอาหาร"
            )}
          </Btn>
          {!short && (splitButton || joinButton) && (
            <View style={row}>
              {splitButton}
              {joinButton}
            </View>
          )}
          <View style={[row, short && { flex: 1 }]}>
            <Btn
              style={{ ...action, flex: 1 }}
              active={!!items.length && !waiting}
              disabled={!items.length}
              on={p.pay}
            >
              {(paid ? "จ่ายที่เหลือ" : "ชำระเงิน") +
                (short && items.length ? " " + money(due) : "")}
            </Btn>
          </View>
        </View>
      </View>
      {discounting && (
        <DiscountDialog
          discount={discount}
          max={amount}
          save={p.setDiscount}
          close={() => setDiscounting(false)}
        />
      )}
    </View>
  );
}

function CartLine({
  line,
  compact,
  sold,
  edit,
  change,
  remove,
}: {
  line: Line;
  compact: boolean;
  sold: boolean;
  edit: () => void;
  change: (line: Line) => void;
  remove: () => void;
}) {
  const c = useTheme();
  const [noting, setNoting] = useState(false);
  const waiting = waitingQty([line]);
  return (
    <Reveal move style={{ borderBottomWidth: 1, borderColor: c.divider }}>
      {/* Swipe only reveals the button, so a stray swipe cannot delete. */}
      <Swipeable
        testID="bill-row"
        friction={1.5}
        rightThreshold={40}
        dragOffsetFromRight={-20}
        overshootRight={false}
        renderRightActions={(_progress, _translation, swipe) => (
          <Btn
            label={"ลบ " + line.name}
            on={() => {
              // Rows with the same dish can reuse this view after a delete.
              swipe.reset();
              remove();
            }}
            style={{
              width: 88,
              flexDirection: "column",
              gap: spacing.xs,
              marginVertical: spacing.sm,
              marginLeft: spacing.sm,
              backgroundColor: c.danger,
              borderColor: c.danger,
            }}
          >
            <Trash2 size={20} color={colors.surface} />
            <T b color={colors.surface}>
              ลบ
            </T>
          </Btn>
        )}
      >
        <View
          style={{
            paddingVertical: spacing.md,
            gap: spacing.sm,
            backgroundColor: c.panel,
          }}
        >
          <View style={[row, { alignItems: "flex-start" }]}>
            <View
              style={{
                borderRadius: radii.md,
                overflow: "hidden",
                backgroundColor: line.imageUrl
                  ? colors.surface
                  : colors.thumbBg,
              }}
            >
              <Food
                id={line.productId}
                iconId={line.iconId}
                imageUrl={line.imageUrl}
                size={compact ? 44 : 52}
              />
            </View>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <View style={[spread, { alignItems: "flex-start" }]}>
                <T b flex size={typeSize.action}>
                  {line.name}
                </T>
                <T b numeric size={typeSize.action}>
                  {money(line.price * line.qty)}
                </T>
              </View>
              {!!line.detail && (
                <T size={typeSize.small} color={c.muted}>
                  {line.detail}
                </T>
              )}
              <View style={[row, { flexWrap: "wrap" }]}>
                {!!line.sent && (
                  <T b size={typeSize.small} color={c.good}>
                    สั่งแล้ว{waiting ? " × " + line.sent : ""}
                  </T>
                )}
                {!!waiting && (
                  <T b size={typeSize.small} color={c.accent}>
                    รอสั่ง × {waiting}
                  </T>
                )}
                {sold && (
                  <T b size={typeSize.small} color={c.danger}>
                    ของหมด · เพิ่มจำนวนไม่ได้
                  </T>
                )}
              </View>
            </View>
          </View>
          {(noting || !!line.note) && (
            <TextInput
              accessibilityLabel={"หมายเหตุครัว " + line.name}
              placeholder="หมายเหตุครัว"
              placeholderTextColor={c.muted}
              autoFocus={noting}
              onBlur={() => setNoting(false)}
              value={line.note}
              onChangeText={(note) => change({ ...line, note })}
              style={{
                minHeight: touch.minSize,
                borderRadius: radii.sm,
                paddingHorizontal: spacing.md,
                fontFamily: regular,
                fontSize: typeSize.body,
                color: c.ink,
                backgroundColor: c.bg,
              }}
            />
          )}
          <View style={[spread, { flexWrap: "wrap", gap: spacing.xs }]}>
            <View style={[row, { gap: spacing.xs }]}>
              <Btn
                plain
                label={"แก้ไข " + line.name}
                on={edit}
                style={{ gap: spacing.xs, paddingHorizontal: spacing.xs }}
              >
                <Pencil size={16} color={c.accent} />
                <T b color={c.accent} size={typeSize.label}>
                  แก้ไข
                </T>
              </Btn>
              {!noting && !line.note && (
                <Btn
                  plain
                  label={"เพิ่มหมายเหตุ " + line.name}
                  on={() => setNoting(true)}
                  style={{ gap: spacing.xs, paddingHorizontal: spacing.xs }}
                >
                  <NotebookPen size={16} color={c.muted} />
                  <T color={c.muted} size={typeSize.small}>
                    หมายเหตุ
                  </T>
                </Btn>
              )}
            </View>
            <Qty
              value={line.qty}
              max={sold ? line.qty : undefined}
              set={(qty) => change({ ...line, qty })}
              remove={remove}
            />
          </View>
        </View>
      </Swipeable>
    </Reveal>
  );
}
