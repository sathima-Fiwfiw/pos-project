import { ScrollView, View } from "react-native";
import { ReceiptText } from "lucide-react-native";
import Food from "./Food";
import { type Line, type Order, money, subtotal } from "./model";
import { colors, radii, spacing, typeSize } from "./theme/tokens";
import { T, row, spread, useTheme, box } from "./ui";

export function OrderLines({
  items,
  compact = false,
}: {
  items: Line[];
  compact?: boolean;
}) {
  const c = useTheme();
  return (
    <>
      {items.map((line, i) => (
        <View
          key={i}
          style={[
            row,
            {
              alignItems: compact ? "flex-start" : "center",
              paddingVertical: compact ? spacing.sm : spacing.md,
              gap: compact ? spacing.sm : spacing.md,
              borderBottomWidth: i + 1 === items.length ? 0 : 1,
              borderColor: c.divider,
            },
          ]}
        >
          {!compact && (
            <View
              style={{
                backgroundColor: line.imageUrl
                  ? colors.surface
                  : colors.thumbBg,
                borderRadius: radii.md,
                overflow: "hidden",
              }}
            >
              <Food
                id={line.productId}
                iconId={line.iconId}
                imageUrl={line.imageUrl}
                size={48}
              />
            </View>
          )}
          <View style={{ flex: 1, gap: spacing.xs }}>
            <T b size={compact ? typeSize.body : typeSize.action}>
              {line.qty} × {line.name}
            </T>
            {!!line.detail && (
              <T size={typeSize.small} color={c.muted}>
                {line.detail}
              </T>
            )}
            {!!line.note && (
              <T size={typeSize.small} color={c.muted}>
                {line.note}
              </T>
            )}
          </View>
          <View style={{ alignItems: "flex-end", maxWidth: "45%" }}>
            <T b numeric size={compact ? typeSize.body : typeSize.action}>
              {money(line.price * line.qty)}
            </T>
            {!compact && line.qty > 1 && (
              <T size={typeSize.small} color={c.muted}>
                {money(line.price)} / รายการ
              </T>
            )}
          </View>
        </View>
      ))}
    </>
  );
}

export function TotalRows({
  order,
  compact = false,
}: {
  order: Order;
  compact?: boolean;
}) {
  const c = useTheme();
  return (
    <View
      style={{
        gap: spacing.xs,
        borderTopWidth: 1,
        borderColor: c.divider,
        paddingTop: spacing.sm,
      }}
    >
      {(!compact ||
        !!order.discount ||
        !!order.paidBefore ||
        !!order.share) && (
        <View style={spread}>
          <T color={c.muted}>ยอดรวม</T>
          <T numeric>{money(subtotal(order.items))}</T>
        </View>
      )}
      {!!order.discount && (
        <View style={spread}>
          <T color={c.muted}>ส่วนลด</T>
          <T numeric color={c.danger}>
            −{money(order.discount)}
          </T>
        </View>
      )}
      {!!order.paidBefore && (
        <View style={spread}>
          <T color={c.muted}>จ่ายไปแล้ว</T>
          <T numeric color={c.good}>
            −{money(order.paidBefore)}
          </T>
        </View>
      )}
      <View style={[spread, { flexWrap: "wrap" }]}>
        <T b size={typeSize.action}>
          {order.share ? "ส่วนของคนนี้" : "ยอดชำระ"}
        </T>
        <T
          b
          numeric
          size={compact ? typeSize.title : typeSize.screen}
          color={c.accent}
        >
          {money(order.total)}
        </T>
      </View>
    </View>
  );
}

export default function OrderSummary({
  order,
  stacked,
}: {
  order: Order;
  stacked: boolean;
}) {
  const c = useTheme();
  return (
    <View
      style={{
        ...box,
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        backgroundColor: c.panel,
        borderColor: c.divider,
        gap: spacing.sm,
        padding: stacked ? spacing.md : spacing.lg,
      }}
    >
      <View style={row}>
        <ReceiptText size={22} color={c.accent} />
        <T b flex size={typeSize.heading}>
          สรุปรายการอาหาร ({order.items.length} รายการ)
        </T>
      </View>
      <View
        style={{
          flex: 1,
          minHeight: 0,
          flexDirection: stacked ? "row" : "column",
          gap: spacing.md,
        }}
      >
        <ScrollView style={{ flex: 1, minHeight: 0 }} persistentScrollbar>
          <OrderLines items={order.items} />
        </ScrollView>
        <View style={stacked && { width: "33%", alignSelf: "center" }}>
          <TotalRows order={order} />
        </View>
      </View>
    </View>
  );
}
