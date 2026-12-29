import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { Entrance } from "./Motion";
import {
  colors,
  radii,
  shadows,
  spacing,
  touch,
  typeSize,
} from "./theme/tokens";
import { Btn, T, row, useTheme, useWorkspace } from "./ui";

// Keep the footer inside the usable area. Only the dialog body should scroll.
export function Dialog({
  children,
  close,
  maxWidth,
  visible = true,
}: {
  children: ReactNode;
  close: () => void;
  maxWidth: number;
  visible?: boolean;
}) {
  const c = useTheme();
  const { width, height } = useWorkspace();
  const gutter = width < 480 || height < 500 ? spacing.sm : spacing.xl;
  return (
    <Modal
      transparent
      visible={visible}
      onRequestClose={close}
      supportedOrientations={["portrait", "portrait-upside-down", "landscape"]}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.backdrop }}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
              padding: gutter,
            }}
          >
            <Entrance modal>
              <View
                style={{
                  ...shadows.modal,
                  width: "100%",
                  maxHeight: "100%",
                  maxWidth,
                  flexShrink: 1,
                  backgroundColor: c.panel,
                  borderRadius: radii.panel,
                  overflow: "hidden",
                }}
              >
                {children}
              </View>
            </Entrance>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export function DialogTitle({
  title,
  close,
}: {
  title: string;
  close: () => void;
}) {
  const c = useTheme();
  return (
    <View
      style={[
        row,
        {
          minHeight: touch.primaryCtaHeight,
          paddingLeft: spacing.lg,
          paddingRight: spacing.sm,
          borderBottomWidth: 1,
          borderColor: c.divider,
        },
      ]}
    >
      <T b flex size={typeSize.heading}>
        {title}
      </T>
      <Btn
        plain
        style={{ width: touch.minSize, paddingHorizontal: 0 }}
        label="ปิด"
        on={close}
      >
        <X color={c.ink} size={22} />
      </Btn>
    </View>
  );
}

export function DialogActions({ children }: { children: ReactNode }) {
  const c = useTheme();
  const { height, phone } = useWorkspace();
  return (
    <View
      style={[
        row,
        {
          flexShrink: 0,
          justifyContent: "space-between",
          paddingHorizontal: phone ? spacing.md : spacing.lg,
          paddingVertical: height < 480 ? spacing.sm : spacing.md,
          borderTopWidth: 1,
          borderColor: c.divider,
        },
      ]}
    >
      {children}
    </View>
  );
}
