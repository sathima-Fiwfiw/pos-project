import { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  ArrowLeft,
  Banknote,
  ChevronRight,
  CreditCard,
  Delete,
  QrCode,
  ReceiptText,
  ScanLine,
  X,
} from "lucide-react-native";
import { type Order, money } from "./model";
import { colors, radii, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, T, spread, row, box, useTheme, useWorkspace } from "./ui";
import { Dialog, DialogActions, DialogTitle } from "./dialog";
import OrderSummary, { OrderLines, TotalRows } from "./order-summary";
import TopBar from "./TopBar";

const methods = [
  ["เงินสด", Banknote],
  ["QR PromptPay", QrCode],
  ["บัตร/โอน", CreditCard],
] as const;
const keys = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["00", "0", "del"],
];

export default function Checkout({
  order,
  back,
  confirm,
  busy,
}: {
  order: Order;
  back: () => void;
  confirm: (method: string, change: number) => void;
  busy: boolean;
}) {
  const [cash, setCash] = useState("");
  const [method, setMethod] = useState("เงินสด");
  const [dialog, setDialog] = useState<"summary" | "confirm" | null>(null);
  const c = useTheme();
  const { width, height, phone, fontScale } = useWorkspace();
  const shortWide = height < 540 && width >= 640;
  const sideBySide = width >= 840 * fontScale && height >= 540 * fontScale;
  const stacked =
    !sideBySide && width >= 600 * fontScale && height >= 920 * fontScale;
  const compact = !sideBySide && !stacked;
  const dense = height < (stacked ? 1060 : 760);
  const padding = compact ? spacing.sm : dense ? spacing.md : spacing.lg;
  const gap = dense || compact ? spacing.sm : spacing.md;
  const small = phone || shortWide;
  const location =
    order.table === "กลับบ้าน"
      ? "กลับบ้าน"
      : order.table
        ? "โต๊ะ " + order.table
        : "ทานที่ร้าน";
  const cardOrTransfer = method === "บัตร" || method === "โอน";
  const cashMode = method === "เงินสด";
  const change = Number(cash) - order.total;
  const close = () => setDialog(null);
  const paymentWidth = sideBySide
    ? Math.min(540, Math.round(width * 0.48))
    : undefined;
  const tender = (
    <View style={{ gap, ...(shortWide && cashMode && { flex: 1 }) }}>
      <View style={[spread, { flexWrap: "wrap", gap: spacing.xs }]}>
        {compact ? (
          <Btn
            plain
            on={() => setDialog("summary")}
            label="ดูสรุปรายการอาหาร"
            style={{ paddingHorizontal: spacing.xs, gap: spacing.xs }}
          >
            <ReceiptText size={18} color={c.accent} />
            <T b size={typeSize.label}>
              ดูบิล ({order.items.length})
            </T>
            <ChevronRight color={c.muted} size={16} />
          </Btn>
        ) : (
          <T b size={typeSize.heading}>
            {order.share ? "ส่วนของคนนี้" : "ยอดชำระ"}
          </T>
        )}
        <T
          b
          numeric
          size={small ? typeSize.amount : typeSize.large}
          color={c.accent}
        >
          {money(order.total)}
        </T>
      </View>
      <View style={[row, { gap: small ? spacing.xs : spacing.sm }]}>
        {methods.map(([name, Icon]) => {
          const selected =
            method === name || (name === "บัตร/โอน" && cardOrTransfer);
          const ink = selected ? c.accent : c.muted;
          return (
            <Btn
              key={name}
              label={name}
              selected={selected}
              style={{
                flex: 1,
                gap: spacing.xs,
                minHeight: dense ? touch.minSize : touch.primaryCtaHeight,
                paddingHorizontal: spacing.xs,
                flexDirection: small && !dense ? "column" : "row",
              }}
              on={() => setMethod(name === "บัตร/โอน" ? "บัตร" : name)}
            >
              {(!small ||
                !dense ||
                (width >= 370 * fontScale && !shortWide)) && (
                <Icon color={ink} size={18} />
              )}
              <T center shrink b size={typeSize.label} color={ink}>
                {name === "QR PromptPay" &&
                (small || (paymentWidth && paymentWidth < 480 * fontScale))
                  ? "QR"
                  : name}
              </T>
            </Btn>
          );
        })}
      </View>
      {cardOrTransfer && (
        <View style={row}>
          {["บัตร", "โอน"].map((m) => (
            <Btn
              key={m}
              selected={method === m}
              style={{ flex: 1 }}
              on={() => setMethod(m)}
            >
              {m}
            </Btn>
          ))}
        </View>
      )}
      {cashMode && (
        <CashFields
          cash={cash}
          setCash={setCash}
          total={order.total}
          compact={small}
          dense={dense}
        />
      )}
    </View>
  );
  return (
    <>
      <TopBar>
        <Btn
          plain
          label="กลับหน้าเมนู"
          style={{ paddingHorizontal: spacing.xs }}
          disabled={busy}
          on={back}
        >
          <ArrowLeft color={colors.surface} size={22} />
          {!small && (
            <T b color={colors.surface}>
              กลับหน้าเมนู
            </T>
          )}
        </Btn>
        {!small && (
          <View
            style={{
              width: 1,
              height: spacing.xxl,
              backgroundColor: colors.navbarPillBorder,
            }}
          />
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T
            b
            size={small ? typeSize.action : typeSize.title}
            color={colors.surface}
          >
            ชำระเงิน · {location}
          </T>
          {!!order.share && (
            <T size={typeSize.small} color={colors.textOnDarkMuted}>
              {order.share}
            </T>
          )}
        </View>
        <T b numeric color={colors.textOnDarkMuted} size={typeSize.label}>
          #{order.id.slice(-4)}
        </T>
      </TopBar>
      <View
        style={{
          flex: 1,
          minHeight: 0,
          width: "100%",
          alignSelf: "center",
          maxWidth: sideBySide ? 1320 : 900,
          padding,
          gap: padding,
          flexDirection: sideBySide ? "row" : "column",
        }}
      >
        {!compact && <OrderSummary order={order} stacked={stacked} />}
        <View
          style={{
            ...box,
            minHeight: 0,
            borderColor: c.divider,
            backgroundColor: c.panel,
            padding: 0,
            gap: 0,
            width: paymentWidth,
            flex: compact ? 1 : undefined,
            height: stacked
              ? Math.min(760, Math.round(height * 0.61))
              : undefined,
          }}
        >
          <ScrollView
            style={{ flex: 1, minHeight: 0 }}
            contentContainerStyle={{
              flexGrow: 1,
              gap,
              padding,
              paddingBottom: gap,
              flexDirection: shortWide && cashMode ? "row" : "column",
            }}
          >
            {tender}
            {cashMode ? (
              <View
                style={{ flexGrow: 1, gap, flexBasis: shortWide ? 0 : "auto" }}
              >
                {keys.map((nums) => (
                  <View
                    key={nums[0]}
                    style={[
                      row,
                      {
                        gap,
                        flexGrow: 1,
                        alignItems: "stretch",
                        maxHeight: 96,
                      },
                    ]}
                  >
                    {nums.map((k) => (
                      <Btn
                        key={k}
                        label={k === "del" ? "ลบตัวเลข" : k}
                        style={{
                          flex: 1,
                          minHeight: dense
                            ? touch.minSize
                            : touch.keypadKeyHeight,
                          backgroundColor: k === "del" ? c.dangerBg : c.bg,
                          borderColor: k === "del" ? c.dangerBg : c.divider,
                        }}
                        on={() =>
                          setCash((prev) =>
                            k === "del"
                              ? prev.slice(0, -1)
                              : String(Number((prev + k).slice(0, 9))),
                          )
                        }
                      >
                        {k === "del" ? (
                          <Delete color={c.danger} size={24} />
                        ) : (
                          <T b numeric size={typeSize.screen}>
                            {k}
                          </T>
                        )}
                      </Btn>
                    ))}
                  </View>
                ))}
              </View>
            ) : (
              <View
                style={{
                  flexGrow: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  padding: spacing.lg,
                  gap: spacing.sm,
                }}
              >
                <ScanLine color={c.accent} size={36} />
                <T b center size={typeSize.heading}>
                  ตรวจสอบยอด {money(order.total)} ก่อนยืนยัน
                </T>
                <T center color={c.muted}>
                  {method === "บัตร"
                    ? "ตรวจผลการชำระจากเครื่องรับบัตร"
                    : "ตรวจยอดเงินเข้าจากแอปธนาคาร"}
                  {"\n"}ระบบยังไม่ตรวจสอบยอดอัตโนมัติ
                </T>
              </View>
            )}
          </ScrollView>
          <View
            style={{
              paddingHorizontal: padding,
              paddingBottom: padding,
              paddingTop: spacing.xs,
            }}
          >
            <Btn
              active
              disabled={busy || (cashMode && change < 0)}
              on={() => setDialog("confirm")}
              style={{ minHeight: touch.primaryCtaHeight }}
            >
              {busy ? "กำลังบันทึก…" : "ยืนยันชำระเงิน  " + money(order.total)}
            </Btn>
          </View>
        </View>
      </View>
      {dialog === "summary" && (
        <Dialog close={close} maxWidth={540}>
          <DialogTitle title="สรุปรายการอาหาร" close={close} />
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
          >
            <OrderLines items={order.items} compact={phone} />
            <TotalRows order={order} />
          </ScrollView>
        </Dialog>
      )}
      {dialog === "confirm" && (
        <ConfirmPayment
          order={order}
          location={location}
          method={method}
          cash={Number(cash)}
          busy={busy}
          close={close}
          accept={() => {
            close();
            confirm(method, cashMode ? change : 0);
          }}
        />
      )}
    </>
  );
}

function CashFields({
  cash,
  setCash,
  total,
  compact,
  dense,
}: {
  cash: string;
  setCash: (next: string) => void;
  total: number;
  compact: boolean;
  dense: boolean;
}) {
  const c = useTheme();
  const value = Number(cash);
  const change = value - total;
  const short = change < 0;
  const ink = short ? c.danger : c.good;
  const size =
    value >= 1000000 || total >= 1000000
      ? typeSize.heading
      : compact
        ? typeSize.title
        : typeSize.screen;
  const field = {
    flex: 1,
    borderRadius: radii.lg,
    paddingHorizontal: compact ? spacing.sm : spacing.md,
    minHeight: dense ? 60 : 76,
    paddingVertical: spacing.xs,
    borderWidth: 1,
  };
  return (
    <>
      <View style={[row, { alignItems: "stretch" }]}>
        <View
          style={[field, row, { borderColor: c.line, gap: 0, paddingRight: 0 }]}
        >
          <View style={{ flex: 1 }}>
            <T color={c.muted} size={typeSize.label}>
              รับเงินมา
            </T>
            <T b numeric size={size}>
              {money(value)}
            </T>
          </View>
          {!!cash && (
            <Btn
              plain
              label="ล้างยอดเงินสด"
              style={{ width: touch.minSize, paddingHorizontal: 0 }}
              on={() => setCash("")}
            >
              <X color={c.muted} size={18} />
            </Btn>
          )}
        </View>
        <View
          style={[
            field,
            {
              justifyContent: "center",
              backgroundColor: short ? c.dangerBg : c.goodBg,
              borderColor: short ? c.dangerBg : c.goodBg,
            },
          ]}
        >
          <T color={ink} size={typeSize.label}>
            {short ? "ยังขาด" : change === 0 ? "รับเงินพอดี" : "เงินทอน"}
          </T>
          <T b numeric size={size} color={ink}>
            {money(Math.abs(change))}
          </T>
        </View>
      </View>
      <View style={[row, { gap: compact ? spacing.xs : spacing.sm }]}>
        {["พอดี", "300", "500", "1000"].map((k) => {
          const exact = k === "พอดี";
          const amount = exact ? String(total) : k;
          return (
            <Btn
              key={k}
              label={exact ? k : money(Number(k))}
              selected={cash === amount && (exact || Number(amount) !== total)}
              style={{ flex: 1, paddingHorizontal: spacing.xs }}
              on={() => setCash(amount)}
            >
              {exact ? "พอดี" : money(Number(k))}
            </Btn>
          );
        })}
      </View>
    </>
  );
}

function ConfirmPayment({
  order,
  location,
  method,
  cash,
  busy,
  close,
  accept,
}: {
  order: Order;
  location: string;
  method: string;
  cash: number;
  busy: boolean;
  close: () => void;
  accept: () => void;
}) {
  const c = useTheme();
  const { width, height, fontScale, phone } = useWorkspace();
  const short = height < 620 * fontScale;
  const horizontal = width >= 650 * fontScale && height < 500;
  const scrollTotals = !horizontal && height < 492 * fontScale;
  const padding = phone ? spacing.md : spacing.lg;
  const change = cash - order.total;
  const totals = (
    <View style={{ gap: spacing.sm }}>
      <TotalRows order={order} compact />
      {method === "เงินสด" && (
        <>
          <View style={spread}>
            <T>รับเงินมา</T>
            <T b numeric size={typeSize.title}>
              {money(cash)}
            </T>
          </View>
          <View
            style={[
              {
                alignItems: "center",
                padding: spacing.md,
                borderRadius: radii.lg,
                backgroundColor: c.goodBg,
              },
              short && {
                ...spread,
                flexWrap: "wrap",
                paddingVertical: spacing.xs,
              },
            ]}
          >
            {change > 0 ? (
              <>
                <T b color={c.good}>
                  เงินทอน
                </T>
                <T
                  b
                  center
                  numeric
                  size={
                    short || change >= 1000000 ? typeSize.amount : typeSize.hero
                  }
                  color={c.good}
                >
                  {money(change)}
                </T>
              </>
            ) : (
              <T b center size={typeSize.heading} color={c.good}>
                รับเงินพอดี ไม่มีเงินทอน
              </T>
            )}
          </View>
        </>
      )}
    </View>
  );
  return (
    <Dialog close={close} maxWidth={horizontal ? 800 : 484}>
      <DialogTitle title="ยืนยันการชำระเงิน" close={close} />
      <View style={{ flexShrink: 1, minHeight: 0, gap: spacing.sm, padding }}>
        <T b color={c.muted}>
          {location} · {method}
          {order.share ? " · " + order.share : ""}
        </T>
        <View
          style={{
            flexShrink: 1,
            minHeight: 0,
            flexDirection: horizontal ? "row" : "column",
            gap: spacing.sm,
          }}
        >
          <ScrollView
            style={{
              flexGrow: 0,
              flexShrink: 1,
              maxHeight: short ? undefined : 292,
              width: horizontal ? "50%" : undefined,
            }}
            persistentScrollbar
          >
            <OrderLines items={order.items} compact />
            {scrollTotals && totals}
          </ScrollView>
          {horizontal ? (
            <ScrollView style={{ width: "48%" }}>{totals}</ScrollView>
          ) : (
            !scrollTotals && totals
          )}
        </View>
      </View>
      <DialogActions>
        <Btn on={close} style={{ minHeight: touch.primaryCtaHeight }}>
          กลับไปแก้
        </Btn>
        <Btn
          active
          disabled={busy}
          style={{ flex: 1, minHeight: touch.primaryCtaHeight }}
          on={accept}
        >
          ยืนยันรับเงิน
        </Btn>
      </DialogActions>
    </Dialog>
  );
}
