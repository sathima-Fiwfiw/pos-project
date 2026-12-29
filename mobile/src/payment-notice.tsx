import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { CheckCircle2 } from "lucide-react-native";
import { Feedback } from "./Motion";
import { money } from "./model";
import { colors, radii, shadows, spacing, typeSize } from "./theme/tokens";
import { T, useTheme, useWorkspace } from "./ui";

export type PaymentResult = {
  total: number;
  change: number;
  owed: number;
  method: string;
  table: string;
};

export default function PaymentNotice({
  result,
  close,
}: {
  result: PaymentResult;
  close: () => void;
}) {
  const c = useTheme();
  const { width, height } = useWorkspace();
  const short = height < 480;
  const { table, method, total, change, owed } = result;
  return (
    <View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }]}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: spacing.lg,
        }}
      >
        <Pressable
          accessible={false}
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <Feedback
          accessibilityRole="button"
          accessibilityLabel="ปิดแจ้งการรับชำระ"
          onPress={close}
          style={({ pressed }) => ({
            ...shadows.modal,
            width: "100%",
            maxWidth: 428,
            alignItems: "center",
            gap: spacing.sm,
            padding: short || width < 380 ? spacing.md : spacing.xxl,
            borderRadius: radii.panel,
            backgroundColor: c.panel,
            opacity: pressed ? 0.94 : 1,
          })}
        >
          <CheckCircle2 size={short ? 32 : 52} color={c.good} />
          <T center b size={typeSize.screen}>
            รับชำระแล้ว {money(total)}
          </T>
          <T center color={c.muted}>
            {table && table !== "กลับบ้าน" ? "โต๊ะ " + table : table || "ทานที่ร้าน"}{" "}
            · {method}
          </T>
          {method === "เงินสด" && (
            <View
              style={{
                alignSelf: "stretch",
                alignItems: "center",
                backgroundColor: c.goodBg,
                borderRadius: radii.lg,
                padding: spacing.md,
              }}
            >
              {change > 0 ? (
                <>
                  <T b size={typeSize.heading} color={c.good}>
                    เงินทอน
                  </T>
                  <T
                    b
                    center
                    numeric
                    size={
                      change >= 1000000
                        ? typeSize.large
                        : width < 390 || short
                          ? typeSize.hero
                          : typeSize.change
                    }
                    color={c.good}
                  >
                    {money(change)}
                  </T>
                </>
              ) : (
                <T center b size={typeSize.title} color={c.good}>
                  รับเงินพอดี ไม่มีเงินทอน
                </T>
              )}
            </View>
          )}
          {owed > 0 && (
            <T b center size={typeSize.heading} color={c.accent}>
              ยอดค้างชำระ {money(owed)}
            </T>
          )}
          <T size={typeSize.label} color={c.muted}>
            แตะเพื่อปิด
          </T>
        </Feedback>
      </ScrollView>
    </View>
  );
}
