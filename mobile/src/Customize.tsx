import { colors, radii, shadows, spacing, touch } from "./theme/tokens";
import { useState } from "react";
import { ScrollView, View, TextInput, useWindowDimensions } from "react-native";
import { X } from "lucide-react-native";
import { Line, money } from "./model";
import { categoryOf, catalog, customize, extras, isMeal, prepareOptions } from "./catalog";
import Food from "./Food";
import { Btn, Qty, T, regular, spread, useTheme, orange } from "./ui";

const groups = [
  ["เลือกเส้น", "เส้นเล็ก", "เส้นใหญ่", "บะหมี่", "หมี่ขาว", "วุ้นเส้น", "เกาเหลา"],
  ["น้ำซุป", "น้ำใส", "ต้มยำ", "น้ำตก", "เย็นตาโฟ", "แห้ง"],
  ["ขนาด", "ธรรมดา", "พิเศษ"],
  ["ระดับความเผ็ด", "ไม่เผ็ด", "เผ็ดน้อย", "เผ็ดกลาง", "เผ็ดมาก"],
  ["ท็อปปิ้งเพิ่ม", "หมูแดง", "เกี๊ยวหมู", "ไข่ต้มยางมะตูม", "กากหมูเจียว"],
  ["ผัก / ไม่ใส่", "ปกติ", "ไม่ถั่วงอก", "ไม่ผักโรย"],
];
export default function Customize({
  item,
  close,
  save,
  maxQty,
  editing,
}: {
  item: Line;
  close: () => void;
  save: (line: Line) => void;
  maxQty?: number;
  editing: boolean;
}) {
  const [line, set] = useState(() => prepareOptions(item));
  const c = useTheme();
  const { width, height } = useWindowDimensions();
  const hasOptions = line.options.length > 0;
  const meal = isMeal(line);
  const gutter = width < 480 ? spacing.sm : spacing.lg;
  const dialogWidth = Math.min(width - gutter * 2, hasOptions ? 920 : 480);
  const narrow = dialogWidth < 480;
  const split = dialogWidth >= 800 && width > height;
  const padding = narrow ? spacing.md : spacing.lg;
  const base = line.basePrice ?? catalog[line.productId]?.price ?? line.price;
  const isKaolao = line.categoryName
    ? line.categoryName === "เกาเหลา"
    : categoryOf(line.productId) === 2;
  const regularVeg = !line.options.some((option) =>
    groups[5].slice(2).includes(option),
  );
  function toggle(i: number, key: string) {
    const opts = [...line.options];
    if (key === "ปกติ") {
      set(
        customize(
          line,
          opts.filter((option) => !groups[5].slice(2).includes(option)),
        ),
      );
      return;
    }
    if (i < 4) opts[i] = key;
    else if (opts.includes(key)) opts.splice(opts.indexOf(key), 1);
    else opts.push(key);
    set(customize(line, opts));
  }
  return (
    <View
      style={{
        ...shadows.modal,
        backgroundColor: c.panel,
        width: dialogWidth,
        maxHeight: height - gutter * 2,
        borderRadius: radii.panel,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          ...spread,
          minHeight: touch.minSize + spacing.sm,
          flexShrink: 0,
          paddingHorizontal: padding,
          borderBottomWidth: 1,
          borderColor: c.line,
        }}
      >
        <T b flex size={narrow ? 15 : 17}>
          ปรับแต่งออเดอร์
        </T>
        <Btn
          style={{ width: 44, minHeight: 44, paddingHorizontal: 0 }}
          label="ปิด"
          on={close}
        >
          <X color={c.ink} />
        </Btn>
      </View>
      <ScrollView
        style={{ flexGrow: 0, flexShrink: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexDirection: split ? "row" : "column",
          flexGrow: 1,
        }}
      >
        <View
          style={{
            width: split ? Math.floor(dialogWidth * 0.35) : "100%",
            padding,
            gap: 10,
            borderRightWidth: split ? 1 : 0,
            borderColor: c.line,
          }}
        >
          <View
            style={{
              backgroundColor: colors.thumbBg,
              height: split ? 200 : narrow || height < 600 ? 112 : 144,
              justifyContent: "center",
              borderRadius: 16,
              alignItems: "center",
              overflow: "hidden",
            }}
          >
            <Food
              id={line.productId}
              iconId={line.iconId}
              imageUrl={line.imageUrl}
              fill={!!line.imageUrl}
              size={split ? 168 : 124}
            />
          </View>
          <T b size={20}>
            {line.name}
          </T>
          <T b size={16}>
            ราคาเริ่มต้น {money(base)}
          </T>
          <T b>หมายเหตุสำหรับครัว</T>
          <TextInput
            accessibilityLabel="หมายเหตุครัว"
            multiline
            maxLength={200}
            placeholder="เช่น ไม่ใส่ต้นหอม"
            placeholderTextColor={c.muted}
            value={line.note}
            onChangeText={(note) => set({ ...line, note })}
            style={{
              fontFamily: regular,
              color: c.ink,
              borderWidth: 1,
              borderColor: c.line,
              borderRadius: 12,
              padding: 12,
              height: 74,
              backgroundColor: c.bg,
              textAlignVertical: "top",
            }}
          />
          {hasOptions && (
            <View
              style={{
                backgroundColor: c.bg,
                padding: 12,
                borderRadius: 12,
                minHeight: 60,
              }}
            >
              <T b size={13}>
                ตัวเลือกปัจจุบัน
              </T>
              <T size={13}>
                {line.options.filter(Boolean).join(" · ")}
                {line.price !== base && " · " + money(line.price) + "/รายการ"}
              </T>
            </View>
          )}
        </View>
        {hasOptions && (
          <View
            style={{
              flexGrow: 1,
              flexBasis: split ? 0 : "auto",
              paddingHorizontal: padding,
              paddingVertical: 14,
              gap: 8,
            }}
          >
            {groups.map(([title, ...choices], i) =>
              (meal && i !== 2 && i !== 3) || (i === 0 && isKaolao) ? null : (
                <View key={title} style={{ gap: 4 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <T b size={14}>
                      {title}
                    </T>
                    {i < 2 && (
                      <View
                        style={{
                          paddingHorizontal: 6,
                          borderRadius: 5,
                          backgroundColor: colors.dangerSoft,
                        }}
                      >
                        <T size={12} color={colors.danger}>
                          จำเป็น
                        </T>
                      </View>
                    )}
                    {i === 4 && (
                      <T size={12} color={c.muted}>
                        เลือกได้หลายอย่าง
                      </T>
                    )}
                  </View>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                  >
                    {choices.map((key) => {
                      const selected =
                        key === "ปกติ" ? regularVeg : line.options.includes(key);
                      const paid = !!extras[key];
                      const suffix = paid
                        ? " (+" + money(extras[key]) + ")"
                        : key === "ธรรมดา"
                          ? " (" + money(base) + ")"
                          : "";
                      return (
                        <Btn
                          key={key}
                          active={selected && !paid}
                          on={() => toggle(i, key)}
                          style={{
                            borderRadius: 10,
                            minHeight: 44,
                            paddingHorizontal: 12,
                            ...(selected && paid
                              ? { backgroundColor: c.tint, borderColor: orange }
                              : {}),
                          }}
                        >
                          <T
                            b={selected}
                            size={13}
                            color={
                              selected
                                ? paid
                                  ? orange
                                  : colors.surface
                                : c.ink
                            }
                          >
                            {key + suffix}
                          </T>
                        </Btn>
                      );
                    })}
                  </View>
                </View>
              ),
            )}
          </View>
        )}
      </ScrollView>
      <View
        style={{
          ...spread,
          paddingHorizontal: padding,
          paddingVertical: spacing.md,
          gap: spacing.sm,
          flexShrink: 0,
          borderTopWidth: 1,
          borderColor: c.line,
        }}
      >
        <Qty
          value={line.qty}
          max={maxQty}
          set={(qty) => set({ ...line, qty })}
        />
        <Btn
          active
          style={{
            minHeight: touch.primaryCtaHeight,
            flex: 1,
            maxWidth: 320,
            paddingHorizontal: spacing.sm,
          }}
          on={() => save(line)}
        >
          {(editing ? "บันทึก  " : "เพิ่มเข้าบิล  ") + money(line.price * line.qty)}
        </Btn>
      </View>
    </View>
  );
}
