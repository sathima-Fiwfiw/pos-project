import { colors, radii, spacing, touch } from "./theme/tokens";
import TopBar from "./TopBar";
import { useState } from "react";
import { Reveal } from "./Motion";
import { View, ScrollView, Modal, useWindowDimensions } from "react-native";
import {
  ArrowLeft,
  Delete,
  CheckCircle2,
  Banknote,
  QrCode,
  CreditCard,
  ReceiptText,
} from "lucide-react-native";
import { Btn, T, spread, row, box, useTheme, orange } from "./ui";
import Food from "./Food";
import { Order, money, subtotal } from "./model";
export default function Checkout({
  order,
  back,
  confirm,
  busy,
  receipt,
  remaining,
}: {
  order: Order;
  back: () => void;
  confirm: (method: string) => void;
  busy: boolean;
  receipt: boolean;
  remaining: number;
}) {
  const [cash, setCash] = useState("");
  const [method, setMethod] = useState("เงินสด");
  const [asking, setAsking] = useState(false);
  const c = useTheme();
  const { width, height } = useWindowDimensions();
  const vertical = width < 1024 || width < height;
  const compactHeader = width < 480;
  const backLabel = !receipt
    ? "กลับหน้าเมนู"
    : remaining
      ? "กลับไปบิลที่ค้าง " + money(remaining)
      : "เสร็จสิ้น";
  const location =
    order.table === "กลับบ้าน"
      ? "กลับบ้าน"
      : order.table
        ? "โต๊ะ " + order.table
        : "ทานที่ร้าน";
  const amount = (n: number) =>
    "฿" +
    n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const cardOrTransfer = method === "บัตร" || method === "โอน";
  const change = Number(cash) - order.total;
  const cashMode = method === "เงินสด";
  const panel = {
    ...box,
    padding: vertical ? 12 : 18,
    gap: vertical ? 6 : 10,
    backgroundColor: c.panel,
    borderColor: c.line,
  };
  return (
    <>
      <TopBar>
        {!receipt && (
          <>
            <Btn
              plain
              label={backLabel}
              style={{ minWidth: 44, paddingHorizontal: spacing.sm }}
              disabled={busy}
              on={back}
            >
              <ArrowLeft color={colors.surface} />
              {!compactHeader && (
                <T b color={colors.surface}>
                  {backLabel}
                </T>
              )}
            </Btn>
            <View
              style={{
                height: spacing.xxl,
                width: 1,
                backgroundColor: colors.navbarPillBorder,
              }}
            />
          </>
        )}
        <View style={{ ...row, flex: 1 }}>
          {/* A long title wraps inside the bar instead of being cut off. */}
          <View style={{ flexShrink: 1 }}>
            <T b size={compactHeader ? 16 : 20} color={colors.surface}>
              {receipt ? "ใบเสร็จดิจิทัล" : "ชำระเงิน"} — {location}
              {order.share ? " · " + order.share : ""}
            </T>
          </View>
          <View
            style={{
              backgroundColor: colors.primarySoft,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
              borderRadius: radii.sm,
            }}
          >
            <T b color={colors.primaryPressed}>
              #{order.id.slice(-4)}
            </T>
          </View>
        </View>
        {width >= 600 && (
          <View
            style={{
              backgroundColor: colors.navbarPill,
              borderRadius: radii.pill,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
            }}
          >
            <T b size={14} color={colors.surface}>
              {order.table === "กลับบ้าน" ? "กลับบ้าน" : "ทานที่ร้าน"}
            </T>
          </View>
        )}
        {width >= 800 && (
          <View style={row}>
            <ReceiptText color={colors.successDarkDot} size={18} />
            <T color={colors.successDarkDot}>ใบเสร็จดิจิทัล</T>
          </View>
        )}
      </TopBar>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: vertical ? 12 : 18, flexGrow: 1 }}
      >
        <View
          style={{
            flexGrow: 1,
            flexDirection: vertical ? "column" : "row",
            gap: vertical ? 12 : 20,
            justifyContent: "center",
          }}
        >
          <Reveal
            key={receipt ? "receipt" : "summary"}
            style={{
              ...panel,
              width: vertical ? "100%" : receipt ? "65%" : undefined,
              flex: vertical || receipt ? undefined : 1,
              alignSelf: receipt ? "flex-start" : "stretch",
            }}
          >
            {receipt && (
              <View style={row}>
                <CheckCircle2 color={colors.success} />
                <T b size={22}>
                  บันทึกการขายแล้ว
                </T>
              </View>
            )}
            <T b size={19}>
              สรุปรายการอาหาร ({order.items.length} รายการ)
            </T>
            {receipt && <T color={c.muted}>{order.id}</T>}
            {order.items.map((line, i) => (
              <View
                key={i}
                style={{
                  ...row,
                  minHeight: vertical ? 62 : 90,
                  borderBottomWidth: 1,
                  borderColor: c.line,
                  paddingVertical: vertical ? 3 : 6,
                }}
              >
                <View
                  style={{
                    backgroundColor: colors.thumbBg,
                    borderRadius: 12,
                    padding: 4,
                  }}
                >
                  <Food
                    id={line.productId}
                    iconId={line.iconId}
                    imageUrl={line.imageUrl}
                    size={vertical ? 40 : 52}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <T b size={16}>
                    {line.qty} × {line.name}
                  </T>
                  <View style={{ ...row, flexWrap: "wrap", gap: 4 }}>
                    {line.detail
                      .split(" · ")
                      .filter(Boolean)
                      .map((d, j) => (
                        <View
                          key={j}
                          style={{
                            backgroundColor: c.bg,
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 6,
                          }}
                        >
                          <T size={12} color={c.muted}>
                            {d}
                          </T>
                        </View>
                      ))}
                  </View>
                  {!!line.note && <T size={13}>{line.note}</T>}
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <T b size={18}>
                    {money(line.price * line.qty)}
                  </T>
                  <T size={12} color={c.muted}>
                    {money(line.price)} / รายการ
                  </T>
                </View>
              </View>
            ))}
            {!vertical && !receipt && <View style={{ flex: 1 }} />}
            {!receipt && !vertical && (
              <View
                style={{
                  ...spread,
                  padding: 12,
                  borderRadius: 10,
                  backgroundColor: c.bg,
                }}
              >
                <T>สถานะบิล</T>
                <T b color={colors.success}>
                  พร้อมชำระเงิน
                </T>
              </View>
            )}
            <View style={spread}>
              <T>ยอดรวม</T>
              <T>{money(subtotal(order.items))}</T>
            </View>
            <View style={spread}>
              <T>ส่วนลด</T>
              <T>
                {order.discount ? "−" : ""}
                {money(order.discount)}
              </T>
            </View>
            {!!order.paidBefore && (
              <View style={spread}>
                <T>จ่ายไปแล้ว</T>
                <T>−{money(order.paidBefore)}</T>
              </View>
            )}
            <View style={spread}>
              <T b>{order.share ? "ส่วนของคนนี้" : "ยอดชำระทั้งหมด"}</T>
              <T b size={24} color={orange}>
                {money(order.total)}
              </T>
            </View>
            {receipt && (
              <T>
                {order.method} · {new Date(order.time).toLocaleString("th-TH")}
              </T>
            )}
            {receipt && cashMode && (
              <T>
                รับเงิน {money(Number(cash))} เงินทอน {money(change)}
              </T>
            )}
          </Reveal>
          {!receipt && (
            <Reveal
              order={2}
              style={{
                ...panel,
                width: vertical ? "100%" : Math.min(512, width * 0.46),
              }}
            >
              <View
                style={{
                  ...spread,
                  backgroundColor: colors.primarySoft,
                  borderWidth: 1,
                  borderColor: colors.primaryBorder,
                  minHeight: vertical ? 54 : 68,
                  borderRadius: 12,
                  paddingHorizontal: 16,
                }}
              >
                <T b size={20} color={colors.primaryPressed}>
                  ยอดชำระ
                </T>
                <T b size={30} color={orange}>
                  {amount(order.total)}
                </T>
              </View>
              <View style={{ ...row, flexWrap: "wrap" }}>
                {(
                  [
                    ["เงินสด", Banknote],
                    ["QR PromptPay", QrCode],
                    ["บัตร/โอน", CreditCard],
                  ] as const
                ).map(([m, Icon]) => {
                  const selected =
                    method === m || (m === "บัตร/โอน" && cardOrTransfer);
                  return (
                    <Btn
                      key={m}
                      label={m}
                      style={{
                        flexGrow: 1,
                        flexBasis: 116,
                        minHeight: 64,
                        paddingHorizontal: 4,
                        gap: 4,
                        borderWidth: 1.5,
                        borderColor: selected ? orange : c.line,
                        backgroundColor: selected ? c.tint : c.panel,
                      }}
                      on={() => setMethod(m === "บัตร/โอน" ? "บัตร" : m)}
                    >
                      <Icon size={18} color={selected ? orange : c.muted} />
                      <View style={{ alignItems: "center" }}>
                        <T b size={14}>
                          {m}
                        </T>
                        {selected && (
                          <T b size={11} color={orange}>
                            กำลังเลือก
                          </T>
                        )}
                      </View>
                    </Btn>
                  );
                })}
              </View>
              {cardOrTransfer && (
                <View style={row}>
                  {["บัตร", "โอน"].map((m) => (
                    <Btn
                      key={m}
                      active={method === m}
                      style={{ flex: 1, minHeight: 44 }}
                      on={() => setMethod(m)}
                    >
                      {m}
                    </Btn>
                  ))}
                </View>
              )}
              <Reveal
                key={cashMode ? "cash" : "external"}
                style={{
                  flexGrow: 1,
                  gap: panel.gap,
                }}
              >
                {cashMode ? (
                  <>
                    <View style={row}>
                      {[
                        ["รับเงินมา", Number(cash)],
                        ["เงินทอน", Math.max(change, 0)],
                      ].map(([title, value], i) => (
                        <View
                          key={title}
                          style={{
                            flex: 1,
                            minHeight: vertical ? 64 : 76,
                            justifyContent: "center",
                            paddingHorizontal: 12,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: i ? colors.successBorder : orange,
                            backgroundColor: i ? colors.successSoft : c.panel,
                          }}
                        >
                          <T size={14} color={i ? colors.successText : c.muted}>
                            {title}
                          </T>
                          <T b size={26} color={i ? colors.successText : c.ink}>
                            {amount(Number(value))}
                          </T>
                        </View>
                      ))}
                    </View>
                    <View style={{ ...row, flexWrap: "wrap" }}>
                      {["พอดี", "300", "500", "1000"].map((k) => {
                        const value = k === "พอดี" ? String(order.total) : k;
                        const selected =
                          cash === value &&
                          (k === "พอดี" || Number(value) !== order.total);
                        return (
                          <Btn
                            key={k}
                            label={k === "พอดี" ? k : money(Number(k))}
                            style={{
                              flexGrow: 1,
                              minHeight: 44,
                              paddingHorizontal: 6,
                              borderWidth: selected ? 2 : 1,
                              borderColor: selected ? orange : c.line,
                              backgroundColor: selected ? c.tint : c.panel,
                            }}
                            on={() => setCash(value)}
                          >
                            <T b size={14}>
                              {k === "พอดี" ? "พอดี " : ""}
                              {money(Number(value))}
                            </T>
                          </Btn>
                        );
                      })}
                    </View>
                    <View style={{ flexGrow: 1, gap: 12 }}>
                      {["1 2 3", "4 5 6", "7 8 9", "00 0 del"].map((r) => (
                        <View
                          key={r}
                          style={{
                            ...row,
                            gap: 12,
                            flexGrow: 1,
                            maxHeight: 88,
                            alignItems: "stretch",
                          }}
                        >
                          {r.split(" ").map((k) => (
                            <Btn
                              key={k}
                              label={k === "del" ? "ลบตัวเลข" : k}
                              style={{
                                flex: 1,
                                minHeight: 52,
                                backgroundColor:
                                  k === "del" ? colors.dangerSoft : c.panel,
                                borderColor:
                                  k === "del" ? colors.dangerBorder : c.line,
                              }}
                              on={() =>
                                setCash(
                                  k === "del"
                                    ? cash.slice(0, -1)
                                    : String(Number((cash + k).slice(0, 9))),
                                )
                              }
                            >
                              {k === "del" ? (
                                <Delete color={colors.dangerIcon} />
                              ) : (
                                <T b size={22}>
                                  {k}
                                </T>
                              )}
                            </Btn>
                          ))}
                        </View>
                      ))}
                    </View>
                  </>
                ) : (
                  <T>
                    รับชำระผ่านอุปกรณ์ภายนอกและตรวจสอบยอดก่อนยืนยัน
                    ระบบนี้บันทึกการขายในเครื่องเท่านั้น
                  </T>
                )}
              </Reveal>
              <Btn
                active
                disabled={busy || (cashMode && change < 0)}
                on={() => setAsking(true)}
                style={{ minHeight: 54 }}
              >
                {busy ? "กำลังบันทึก…" : "ยืนยันชำระเงิน  " + money(order.total)}
              </Btn>
              <View style={{ alignItems: "center" }}>
                <T size={12} color={c.muted}>
                  บันทึกใบเสร็จดิจิทัลอัตโนมัติ · ไม่ต้องใช้กระดาษพิมพ์
                </T>
              </View>
            </Reveal>
          )}
        </View>
      </ScrollView>
      {/* Outside the scroll view, so a long bill never hides it. */}
      {receipt && (
        <View
          style={{
            alignItems: "center",
            paddingHorizontal: vertical ? 12 : 18,
            paddingVertical: spacing.md,
          }}
        >
          <Btn
            active
            disabled={busy}
            on={back}
            style={{
              width: vertical ? "100%" : "65%",
              minHeight: touch.primaryCtaHeight,
            }}
          >
            <View style={row}>
              {remaining ? (
                <ArrowLeft size={20} color={colors.surface} />
              ) : (
                <CheckCircle2 size={20} color={colors.surface} />
              )}
              <T b size={18} color={colors.surface}>
                {backLabel}
              </T>
            </View>
          </Btn>
        </View>
      )}
      {/* One last look before the money is recorded. */}
      <Modal
        transparent
        animationType="fade"
        visible={asking && !receipt}
        onRequestClose={() => setAsking(false)}
      >
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: spacing.lg,
            backgroundColor: colors.backdrop,
          }}
        >
          <View style={[panel, { width: "100%", maxWidth: 420, gap: 14 }]}>
            <T b size={20}>
              ยืนยันการชำระเงิน
            </T>
            <T color={c.muted}>
              {location} · {method}
              {order.share ? " · " + order.share : ""}
            </T>
            <View style={spread}>
              <T>ยอดชำระ</T>
              <T b size={20}>
                {money(order.total)}
              </T>
            </View>
            {cashMode && (
              <>
                <View style={spread}>
                  <T>รับเงินมา</T>
                  <T b size={20}>
                    {money(Number(cash))}
                  </T>
                </View>
                <View
                  style={{
                    alignItems: "center",
                    padding: spacing.md,
                    borderRadius: radii.lg,
                    backgroundColor: colors.successSoft,
                    borderWidth: 1,
                    borderColor: colors.successBorder,
                  }}
                >
                  {change > 0 ? (
                    <>
                      <T b color={colors.successText}>
                        เงินทอน
                      </T>
                      <T b size={40} color={colors.successText}>
                        {money(change)}
                      </T>
                    </>
                  ) : (
                    <T b size={20} color={colors.successText}>
                      รับเงินพอดี ไม่มีเงินทอน
                    </T>
                  )}
                </View>
              </>
            )}
            <View style={row}>
              <Btn
                style={{ minHeight: touch.primaryCtaHeight }}
                on={() => setAsking(false)}
              >
                กลับไปแก้
              </Btn>
              <Btn
                active
                disabled={busy}
                style={{ flex: 1, minHeight: touch.primaryCtaHeight }}
                on={() => {
                  setAsking(false);
                  confirm(method);
                }}
              >
                ยืนยันรับเงิน
              </Btn>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
