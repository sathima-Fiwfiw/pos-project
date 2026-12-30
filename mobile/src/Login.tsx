import { useState } from "react";
import { TextInput, View } from "react-native";
import { LogIn } from "lucide-react-native";
import { API_BASE } from "./api";
import { Dialog, DialogTitle } from "./dialog";
import { signIn } from "./session";
import { colors, radii, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, T, regular, row, useTheme } from "./ui";

export function Login() {
  const c = useTheme();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = {
    minHeight: touch.minSize,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    backgroundColor: c.panel,
    color: c.ink,
    fontFamily: regular,
    fontSize: typeSize.action,
  };
  async function submit() {
    if (busy || !username.trim() || !password) return;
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
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: spacing.xl,
        backgroundColor: c.bg,
      }}
    >
      <View style={{ width: "100%", maxWidth: 360, gap: spacing.md }}>
        <T b center size={typeSize.title}>
          เข้าสู่ระบบ POS
        </T>
        <TextInput
          accessibilityLabel="ชื่อผู้ใช้"
          placeholder="ชื่อผู้ใช้"
          placeholderTextColor={c.muted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          value={username}
          onChangeText={setUsername}
          style={input}
        />
        <TextInput
          accessibilityLabel="รหัสผ่าน"
          placeholder="รหัสผ่าน"
          placeholderTextColor={c.muted}
          secureTextEntry
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => void submit()}
          style={input}
        />
        {!!error && <T color={c.danger}>{error}</T>}
        <Btn active label="เข้าสู่ระบบ" disabled={busy} on={() => void submit()} style={{ gap: spacing.sm }}>
          <LogIn size={20} color={colors.surface} />
          <T b color={colors.surface}>
            {busy ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
          </T>
        </Btn>
      </View>
    </View>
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
