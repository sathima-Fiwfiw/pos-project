import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { Minus, Plus } from "lucide-react-native";
import { money, subtotal } from "./model";
import { dueOf, shareOf, discountNow, takeLines, type Bill } from "./bills";
import { radii, spacing, touch } from "./theme/tokens";
import { Btn, T, orange, row, spread, useTheme } from "./ui";

export type Choice = { picks: number[] } | { people: number };

export default function SplitBill({
  bill,
  close,
  pay,
}: {
  bill: Bill;
  close: () => void;
  pay: (choice: Choice) => void;
}) {
  const { items } = bill;
  const due = dueOf(bill);
  const done = bill.split?.done ?? 0;
  // Once a share is taken, the rest of the bill can only be shared too.
  const [equal, setEqual] = useState(!!bill.paid);
  const [left, setLeft] = useState(() =>
    Math.max(1, (bill.split?.people ?? 2) - done),
  );
  const most = Math.max(1, Math.min(20, due));
  const share = shareOf(bill, Math.min(left, most));
  const c = useTheme();
  const { width, height } = useWindowDimensions();
  const compact = width < 480;
  const short = height < 480;
  const gutter = compact || short ? spacing.md : spacing.xxl;
  const padding = compact || short ? spacing.md : spacing.xl;
  const sectionGap = short ? spacing.sm : spacing.lg;
  const [picks, setPicks] = useState(() => items.map(() => 0));
  const { paid, rest } = takeLines(items, picks);
  const off = discountNow(bill.discount, paid, rest);
  const paying = subtotal(paid) - off;
  const owing = subtotal(rest) - (bill.discount - off);
  const set = (index: number, qty: number) =>
    setPicks(picks.map((v, i) => (i === index ? qty : v)));
  const step = { width: compact || short ? 44 : 52, minHeight: 48, paddingHorizontal: 0 };
  return (
    <View
      style={{
        width: Math.min(560, width - gutter * 2),
        maxHeight: height - gutter * 2,
        borderRadius: radii.panel,
        backgroundColor: c.panel,
        overflow: "hidden",
      }}
    >
      <ScrollView
        style={{ flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ padding, gap: sectionGap }}
      >
        <View>
          <T b size={20}>
            แยกบิล
          </T>
          <T color={c.muted}>
            {equal
              ? "เก็บทีละคน ยอดที่ยังไม่จ่ายค้างไว้ที่โต๊ะ"
              : "เลือกจำนวนที่จะจ่ายรอบนี้ ที่เหลือค้างไว้ที่โต๊ะ"}
          </T>
        </View>
        {!bill.paid && (
          <View style={row}>
            <Btn active={!equal} style={{ flex: 1 }} on={() => setEqual(false)}>
              ตามรายการ
            </Btn>
            <Btn active={equal} style={{ flex: 1 }} on={() => setEqual(true)}>
              หารเท่า
            </Btn>
          </View>
        )}
        {equal ? (
          <View style={{ alignItems: "center", gap: short ? spacing.sm : spacing.md }}>
            <T color={c.muted}>{done ? "คนที่ยังไม่จ่าย" : "จำนวนคน"}</T>
            <View style={[row, { gap: spacing.xl }]}>
              <Btn
                label="ลดจำนวนคน"
                disabled={left <= 1}
                style={step}
                on={() => setLeft(left - 1)}
              >
                <Minus size={20} color={c.ink} />
              </Btn>
              <T b size={36}>
                {Math.min(left, most)}
              </T>
              <Btn
                label="เพิ่มจำนวนคน"
                disabled={left >= most}
                style={step}
                on={() => setLeft(left + 1)}
              >
                <Plus size={20} color={c.ink} />
              </Btn>
            </View>
            {!!done && (
              <T color={c.muted}>
                จ่ายแล้ว {done} คน {money(bill.paid ?? 0)}
              </T>
            )}
            <View style={[spread, { alignSelf: "stretch", flexWrap: "wrap" }]}>
              <T color={c.muted}>ยอดค้าง {money(due)}</T>
              <T b size={24}>
                คนละ {money(share)}
              </T>
            </View>
          </View>
        ) : (
          <>
            <View>
              {items.map((line, i) => (
                <View
                  key={i}
                  style={[
                    spread,
                    {
                      paddingVertical: spacing.sm,
                      borderBottomWidth: 1,
                      borderColor: c.line,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <T b>{line.name}</T>
                    <T size={13} color={c.muted}>
                      {[money(line.price), line.detail, line.note]
                        .filter(Boolean)
                        .join(" · ")}
                    </T>
                  </View>
                  <Btn
                    label={"ลดจำนวนที่จ่าย " + line.name}
                    disabled={!picks[i]}
                    style={step}
                    on={() => set(i, picks[i] - 1)}
                  >
                    <Minus size={17} color={c.ink} />
                  </Btn>
                  <T b color={picks[i] ? orange : c.muted}>
                    {picks[i]}/{line.qty}
                  </T>
                  <Btn
                    label={"เพิ่มจำนวนที่จ่าย " + line.name}
                    disabled={picks[i] >= line.qty}
                    style={step}
                    on={() => set(i, picks[i] + 1)}
                  >
                    <Plus size={17} color={c.ink} />
                  </Btn>
                </View>
              ))}
            </View>
            <View style={spread}>
              <T color={c.muted}>
                คงค้าง {money(owing)}
                {off ? " · รอบนี้หักส่วนลด " + money(off) : ""}
              </T>
              <T b size={24}>
                {money(paying)}
              </T>
            </View>
          </>
        )}
      </ScrollView>
      <View
        style={{
          ...row,
          flexShrink: 0,
          paddingHorizontal: padding,
          paddingVertical: short ? spacing.sm : spacing.md,
          borderTopWidth: 1,
          borderColor: c.line,
        }}
      >
        <Btn style={{ minHeight: touch.primaryCtaHeight }} on={close}>
          ยกเลิก
        </Btn>
        <Btn
          active
          disabled={equal ? !due : !paid.length}
          style={{ flex: 1, minHeight: touch.primaryCtaHeight }}
          on={() => pay(equal ? { people: Math.min(left, most) } : { picks })}
        >
          {equal
            ? "เก็บคนที่ " + (done + 1) + " " + money(share)
            : "ชำระส่วนที่เลือก " + money(paying)}
        </Btn>
      </View>
    </View>
  );
}
