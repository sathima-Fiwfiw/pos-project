import { Feedback } from "./Motion";
import { colors, touch, radii, spacing, typeSize } from "./theme/tokens";
import { workspace, stableHeight } from "./theme/layout";
import { createContext, type ReactNode, useContext } from "react";
import {
  View,
  Text,
  type ViewStyle,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Minus, Trash2, Plus } from "lucide-react-native";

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
  divider: colors.borderLight,
  tint: colors.primarySoft,
  accent: colors.primaryText,
  good: colors.successText,
  goodBg: colors.successSoft,
  danger: colors.danger,
  dangerBg: colors.dangerSoft,
};
export const night = {
  bg: colors.night,
  panel: colors.textPrimary,
  ink: colors.surfaceSubtle,
  muted: colors.nightMuted,
  line: colors.nightLine,
  divider: colors.nightDivider,
  tint: colors.nightTint,
  accent: colors.primaryOnDark,
  good: colors.successDarkDot,
  goodBg: colors.successDarkBg,
  danger: colors.nightDanger,
  dangerBg: colors.nightDangerBg,
};
export const Theme = createContext<Record<keyof typeof light, string>>(light);
export const useTheme = () => useContext(Theme);

export function useWorkspace() {
  const { width, height: visible, fontScale } = useWindowDimensions();
  const height = stableHeight(
    visible,
    Platform.OS === "web" && typeof document !== "undefined"
      ? document.documentElement.clientHeight
      : 0,
  );
  const insets = useSafeAreaInsets();
  return workspace(
    width - insets.left - insets.right,
    height - insets.top - insets.bottom,
    fontScale,
  );
}

export const row: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: spacing.sm,
};
export const spread: ViewStyle = { ...row, justifyContent: "space-between" };
export const box: ViewStyle = {
  borderRadius: radii.panel,
  borderWidth: 1,
  padding: spacing.lg,
  gap: spacing.md,
};

export function T({
  children,
  b = false,
  size = typeSize.body,
  color,
  flex = false,
  shrink = false,
  center = false,
  numeric = false,
  struck = false,
}: {
  children: ReactNode;
  b?: boolean;
  size?: number;
  color?: string;
  flex?: boolean;
  shrink?: boolean;
  center?: boolean;
  numeric?: boolean;
  struck?: boolean;
}) {
  const theme = useTheme();
  return (
    <Text
      style={{
        fontFamily: b
          ? size >= typeSize.action
            ? bold
            : "IBMPlexSansThai_600SemiBold"
          : size <= typeSize.label
            ? "IBMPlexSansThai_500Medium"
            : regular,
        lineHeight: Math.ceil(size * 1.4),
        flexShrink: flex || shrink ? 1 : 0,
        maxWidth: "100%",
        color: color ?? theme.ink,
        fontSize: size,
        textAlign: center ? "center" : undefined,
        fontVariant: numeric ? ["tabular-nums"] : undefined,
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
  selected,
  disabled = false,
  style,
  label,
  plain = false,
  danger = false,
}: {
  children: ReactNode;
  on: () => void;
  active?: boolean;
  selected?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  label?: string;
  plain?: boolean;
  danger?: boolean;
}) {
  const c = useTheme();
  const fill = danger ? colors.danger : colors.primaryAction;
  return (
    <Feedback
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: active
            ? fill
            : selected
              ? c.tint
              : plain
                ? "transparent"
                : c.panel,
          borderColor:
            selected && !active
              ? orange
              : plain || active
                ? "transparent"
                : c.line,
        },
        style,
        {
          minWidth: touch.minSize,
          minHeight: Math.max(touch.minSize, Number(style?.minHeight) || 0),
          opacity: style?.opacity ?? (disabled ? 0.52 : 1),
        },
        pressed && {
          borderColor: colors.primaryBorder,
          backgroundColor: active
            ? danger
              ? colors.dangerIcon
              : colors.primaryPressed
            : c.tint,
        },
      ]}
    >
      {typeof children === "string" ? (
        <T
          b
          shrink
          center
          size={active ? typeSize.action : typeSize.body}
          color={
            active
              ? colors.surface
              : selected
                ? c.accent
                : danger
                  ? c.danger
                  : c.ink
          }
        >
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
  remove,
}: {
  value: number;
  set: (q: number) => void;
  max?: number;
  /** With this, "−" at 1 becomes a bin that removes the row. */
  remove?: () => void;
}) {
  const c = useTheme();
  return (
    <View
      style={[row, { gap: 0, backgroundColor: c.bg, borderRadius: radii.lg }]}
    >
      <Btn
        plain
        label={remove && value <= 1 ? "ลบรายการ" : "ลดจำนวน"}
        disabled={!remove && value <= 1}
        style={styles.step}
        on={() => (value <= 1 ? remove?.() : set(value - 1))}
      >
        {remove && value <= 1 ? (
          <Trash2 size={18} color={c.danger} />
        ) : (
          <Minus size={18} color={c.ink} />
        )}
      </Btn>
      <View style={{ minWidth: 28, alignItems: "center" }}>
        <T b numeric size={typeSize.action}>
          {value}
        </T>
      </View>
      <Btn
        plain
        label="เพิ่มจำนวน"
        disabled={max !== undefined && value >= max}
        style={styles.step}
        on={() => set(value + 1)}
      >
        <Plus size={19} color={c.ink} />
      </Btn>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    ...row,
    justifyContent: "center",
    minHeight: touch.minSize,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  step: { width: touch.minSize, paddingHorizontal: 0 },
});
