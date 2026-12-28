import { Feedback } from "./Motion";
import { colors, touch, radii } from "./theme/tokens";
import { createContext, ReactNode, useContext } from "react";
import { View, Text, ViewStyle, StyleSheet } from "react-native";
import { Minus, Plus } from "lucide-react-native";

export const orange = colors.primary;
export const navy = colors.navbar;
export const regular = "IBMPlexSansThai_400Regular";
export const bold = "IBMPlexSansThai_700Bold";
export const light = {
  bg: colors.canvas,
  panel: colors.surface,
  ink: colors.textPrimary,
  muted: colors.textMuted,
  line: colors.border,
  tint: colors.primarySoft,
};
export const night = {
  bg: colors.night,
  panel: colors.textPrimary,
  ink: colors.surfaceSubtle,
  muted: colors.border,
  line: colors.nightLine,
  tint: colors.nightTint,
};
export const Theme = createContext<Record<keyof typeof light, string>>(light);
export const useTheme = () => useContext(Theme);
export const row: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: 10,
};
export const spread: ViewStyle = { ...row, justifyContent: "space-between" };
export const box: ViewStyle = {
  borderRadius: 16,
  borderWidth: 1,
  padding: 16,
  gap: 12,
};
export function T({
  children,
  b = false,
  size = 15,
  color,
  flex = false,
  struck = false,
}: {
  children: ReactNode;
  b?: boolean;
  size?: number;
  color?: string;
  flex?: boolean;
  struck?: boolean;
}) {
  const theme = useTheme();
  return (
    <Text
      style={{
        fontFamily: b
          ? size >= 16
            ? bold
            : "IBMPlexSansThai_600SemiBold"
          : size <= 14
            ? "IBMPlexSansThai_500Medium"
            : regular,
        lineHeight: Math.ceil(size * 1.4),
        flexShrink: flex ? 1 : 0,
        color: color ?? theme.ink,
        fontSize: size,
        textDecorationLine: struck ? "line-through" : "none",
        flex: flex ? 1 : undefined,
      }}
    >
      {children}
    </Text>
  );
}
export function Btn({
  children,
  on,
  active = false,
  disabled = false,
  style,
  label,
  plain = false,
}: {
  children: ReactNode;
  on: () => void;
  active?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  label?: string;
  plain?: boolean;
}) {
  const c = useTheme();
  return (
    <Feedback
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: active ? orange : plain ? "transparent" : c.panel,
          borderColor: plain || active ? "transparent" : c.line,
        },
        style,
        {
          minWidth: touch.minSize,
          minHeight: Math.max(touch.minSize, Number(style?.minHeight) || 0),
          opacity: disabled ? 0.43 : 1,
        },
        pressed && {
          borderColor: colors.primaryBorder,
          backgroundColor: active ? colors.primaryPressed : c.tint,
        },
      ]}
    >
      {typeof children === "string" ? (
        <T b size={14} color={active ? colors.surface : c.ink}>
          {children}
        </T>
      ) : (
        children
      )}
    </Feedback>
  );
}
export function Qty({
  value,
  set,
  max,
}: {
  value: number;
  set: (q: number) => void;
  max?: number;
}) {
  const c = useTheme();
  return (
    <View style={row}>
      <Btn
        label="ลดจำนวน"
        disabled={value <= 1}
        style={styles.step}
        on={() => set(value - 1)}
      >
        <Minus size={17} color={c.ink} />
      </Btn>
      <T b>{value}</T>
      <Btn
        label="เพิ่มจำนวน"
        disabled={max !== undefined && value >= max}
        style={styles.step}
        on={() => set(value + 1)}
      >
        <Plus size={17} color={c.ink} />
      </Btn>
    </View>
  );
}
const styles = StyleSheet.create({
  button: {
    ...row,
    justifyContent: "center",
    minHeight: touch.minSize,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  step: { width: 44, minHeight: 48, paddingHorizontal: 0 },
});
