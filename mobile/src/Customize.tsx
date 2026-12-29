import { Dialog, DialogTitle, DialogActions } from "./dialog";
import { colors, radii, spacing, touch, typeSize } from "./theme/tokens";
import { useState } from "react";
import { ScrollView, View, TextInput } from "react-native";
import { Line, money } from "./model";
import {
  categoryOf,
  catalog,
  customize,
  extras,
  isMeal,
  prepareOptions,
} from "./catalog";
import Food from "./Food";
import { Btn, Qty, T, regular, useTheme, useWorkspace, row } from "./ui";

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
  const { width, height, fontScale } = useWorkspace();
  const hasOptions = line.options.length > 0;
  const meal = isMeal(line);
  const dialogWidth = hasOptions && !meal ? 932 : 504;
  const narrow = width < 500 * fontScale;
  const split =
    hasOptions && !meal && width >= 820 * fontScale && height >= 480;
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
    <Dialog close={close} maxWidth={dialogWidth}>
      <DialogTitle
        title={editing ? "แก้ไขรายการ" : "ปรับแต่งออเดอร์"}
        close={close}
      />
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
            width: split ? "35%" : "100%",
            padding,
            gap: spacing.sm,
            borderRightWidth: split ? 1 : 0,
            borderColor: c.line,
          }}
        >
          <View style={[!split && row, { gap: spacing.md }]}>
            <View
              style={{
                backgroundColor: line.imageUrl
                  ? colors.surface
                  : colors.thumbBg,
                height: split ? 180 : narrow ? 76 : 100,
                width: split ? "100%" : narrow ? 76 : 100,
                justifyContent: "center",
                borderRadius: radii.card,
                alignItems: "center",
                overflow: "hidden",
              }}
            >
              <Food
                id={line.productId}
                iconId={line.iconId}
                imageUrl={line.imageUrl}
                fill
                size={split ? 148 : narrow ? 64 : 84}
              />
            </View>
            <View style={!split && { flex: 1 }}>
              <T b size={narrow ? typeSize.heading : typeSize.title}>
                {line.name}
              </T>
              <T color={c.muted}>ราคาเริ่มต้น {money(base)}</T>
            </View>
          </View>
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
              fontSize: typeSize.body,
              minHeight: split ? 80 : touch.minSize,
              maxHeight: 120,
              backgroundColor: c.bg,
              textAlignVertical: "top",
            }}
          />
          {split && (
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
              paddingTop: split ? padding : 0,
              paddingBottom: padding,
              gap: spacing.md,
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
                          selected={selected}
                          on={() => toggle(i, key)}
                          style={{
                            minHeight: touch.optionChipHeight,
                            paddingHorizontal: spacing.md,
                          }}
                        >
                          <T
                            b={selected}
                            size={typeSize.label}
                            color={selected ? c.accent : c.ink}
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
      <DialogActions>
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
      </DialogActions>
    </Dialog>
  );
}
