import { type ComponentProps, type ComponentRef, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import {
  ChefHat,
  Eye,
  EyeOff,
  LayoutGrid,
  type LucideIcon,
  ReceiptText,
  Wallet,
} from "lucide-react-native";
import { API_BASE } from "./api";
import { Dialog, DialogTitle } from "./dialog";
import { signIn } from "./session";
import { stableHeight } from "./theme/layout";
import { colors, radii, shadows, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, T, regular, row, useTheme, useWorkspace } from "./ui";

// Follows the back office sign-in page: web/src/components/AuthGate.
const features: [LucideIcon, string][] = [
  [ReceiptText, "เปิดบิล รวมโต๊ะ แยกจ่าย"],
  [ChefHat, "ส่งออเดอร์เข้าครัวทันที"],
  [Wallet, "รับเงินสดและ QR"],
];

// Gradients are drawn in the browser; elsewhere the plain background colour shows.
const gradient = (backgroundImage: string) => ({ backgroundImage }) as ViewStyle;

// How much of the page the on-screen keyboard is covering in a browser.
function useKeyboardInset() {
  const { height } = useWindowDimensions();
  if (Platform.OS !== "web" || typeof document === "undefined") return 0;
  return stableHeight(height, document.documentElement.clientHeight) - height;
}

function Field({
  label,
  children,
  input,
  ...rest
}: ComponentProps<typeof TextInput> & {
  label: string;
  input?: ComponentProps<typeof TextInput>["ref"];
}) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: spacing.sm }}>
      <T b size={typeSize.label}>
        {label}
      </T>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <TextInput
          ref={input}
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...rest}
          style={[
            styles.input,
            { borderColor: focused ? colors.primaryAction : c.line, color: c.ink },
          ]}
        />
        {children}
      </View>
    </View>
  );
}

export function Login() {
  const c = useTheme();
  const { width } = useWorkspace();
  const wide = width > 760;
  const keyboard = useKeyboardInset();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const Toggle = shown ? EyeOff : Eye;

  async function submit() {
    if (busy) return;
    if (!username.trim() || !password) return setError("กรอกชื่อผู้ใช้และรหัสผ่านก่อน");
    setBusy(true);
    setError("");
    try {
      await signIn(API_BASE, username.trim(), password);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "เข้าสู่ระบบไม่สำเร็จ");
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[
        { flex: 1, backgroundColor: colors.canvas },
        gradient(`radial-gradient(circle at top, ${colors.loginGlow}, ${colors.canvas} 60%)`),
      ]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.page, { paddingBottom: spacing.lg + keyboard }]}
      >
        <View style={[styles.card, wide ? styles.cardWide : { maxWidth: 420 }]}>
          <View style={[styles.showcase, wide ? styles.half : styles.showcaseNarrow]}>
            <View style={[styles.circle, styles.circleTop]} />
            <View style={[styles.circle, styles.circleBottom]} />
            <View style={[row, { gap: spacing.md }]}>
              <View style={styles.logo}>
                <LayoutGrid size={24} color={colors.primaryAction} />
              </View>
              <T b size={typeSize.heading} color={colors.textOnDark}>
                POS หน้าร้าน
              </T>
            </View>
            <T b size={wide ? typeSize.amount : typeSize.heading} color={colors.textOnDark}>
              {"รับออเดอร์ เก็บเงิน" + (wide ? "\n" : " ") + "จบในจอเดียว"}
            </T>
            {wide && (
              <View style={{ gap: spacing.md }}>
                {features.map(([Icon, text]) => (
                  <View key={text} style={styles.feature}>
                    <Icon size={20} color={colors.textOnDark} />
                    <T shrink color={colors.textOnDark}>
                      {text}
                    </T>
                  </View>
                ))}
              </View>
            )}
          </View>
          <View style={[styles.form, wide ? styles.half : { padding: 28 }]}>
            <View style={{ marginBottom: spacing.sm }}>
              <T b size={typeSize.amount} color={colors.textStrong}>
                ยินดีต้อนรับ
              </T>
              <T size={typeSize.label} color={c.muted}>
                เข้าสู่ระบบด้วยบัญชีสาขาหรือครัว
              </T>
            </View>
            <Field
              label="ชื่อผู้ใช้"
              placeholder="กรอกชื่อผู้ใช้"
              autoComplete="username"
              value={username}
              onChangeText={setUsername}
              onSubmitEditing={() => (password ? void submit() : passwordInput.current?.focus())}
            />
            <Field
              label="รหัสผ่าน"
              input={passwordInput}
              placeholder="กรอกรหัสผ่าน"
              secureTextEntry={!shown}
              autoComplete="current-password"
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={() => void submit()}
            >
              <Btn
                // Must not contain "รหัสผ่าน": that label finds the field itself.
                label={shown ? "ซ่อนรหัส" : "ดูรหัส"}
                on={() => setShown(!shown)}
                style={styles.eye}
              >
                <Toggle size={20} color={c.muted} />
              </Btn>
            </Field>
            {!!error && (
              <View role="alert" style={styles.error}>
                <T size={typeSize.label} color={c.danger}>
                  {error}
                </T>
              </View>
            )}
            <Btn
              active
              label="เข้าสู่ระบบ"
              disabled={busy}
              on={() => void submit()}
              style={{ minHeight: touch.primaryCtaHeight }}
            >
              {busy && <ActivityIndicator size="small" color={colors.surface} />}
              <T b color={colors.surface}>
                {busy ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
              </T>
            </Btn>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function SignOutDialog({ confirm, close }: { confirm: () => void; close: () => void }) {
  return (
    <Dialog close={close} maxWidth={420}>
      <DialogTitle title="ออกจากระบบ" close={close} />
      <View style={{ padding: spacing.lg, gap: spacing.lg }}>
        <T>ต้องใส่ชื่อผู้ใช้และรหัสผ่านอีกครั้งจึงจะใช้งานต่อได้ บิลที่ค้างยังอยู่ในเครื่อง</T>
        <View style={[row, { justifyContent: "flex-end", gap: spacing.sm }]}>
          <Btn on={close}>ยกเลิก</Btn>
          <Btn active on={confirm}>
            ออกจากระบบ
          </Btn>
        </View>
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  card: {
    width: "100%",
    borderRadius: radii.login,
    overflow: "hidden",
    backgroundColor: colors.surface,
    ...shadows.modal,
  },
  cardWide: { maxWidth: 880, minHeight: 520, flexDirection: "row" },
  half: { flex: 1, padding: 40 },
  showcase: {
    justifyContent: "space-between",
    gap: 32,
    overflow: "hidden",
    backgroundColor: colors.loginTo,
    ...gradient(`linear-gradient(150deg, ${colors.loginFrom}, ${colors.loginTo})`),
  },
  showcaseNarrow: { gap: spacing.md, paddingVertical: spacing.xxl, paddingHorizontal: 28 },
  // Two soft circles for depth.
  circle: {
    position: "absolute",
    borderRadius: radii.pill,
    backgroundColor: colors.loginCircle,
  },
  circleTop: { width: 320, height: 320, top: -120, right: -110 },
  circleBottom: { width: 220, height: 220, bottom: -100, left: -70 },
  logo: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  feature: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: 14,
    borderRadius: radii.lg,
    backgroundColor: colors.loginRow,
  },
  form: { justifyContent: "center", gap: 18 },
  input: {
    flex: 1,
    minWidth: 0,
    height: touch.minSize,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    fontFamily: regular,
    // Below 16 Safari zooms the page when the field is tapped.
    fontSize: typeSize.action,
    backgroundColor: colors.surface,
  },
  eye: { width: touch.minSize, paddingHorizontal: 0 },
  error: {
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radii.md,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerSoft,
  },
});
