import { ActivityIndicator, ScrollView, View } from "react-native";
import {
  DoorClosed,
  LogOut,
  Moon,
  Receipt,
  RefreshCw,
  Soup,
  Sun,
  type LucideIcon,
} from "lucide-react-native";
import { Feedback } from "./Motion";
import { colors, radii, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, T, Theme, night, navy, orange, row, useWorkspace } from "./ui";

export type Tab = { id: string; label: string; Icon: LucideIcon };

type Props = {
  tabs: Tab[];
  current: string;
  onTab: (id: string) => void;
  time: Date;
  refreshing: boolean;
  onRefresh: () => void;
  dark: boolean;
  onTheme: () => void;
  initials: string;
  status: "loading" | "live" | "offline";
  pending: boolean;
  storeName?: string;
  onCloseShop: () => void;
  onSignOut: () => void;
  onHistory: () => void;
};

const icon = { width: touch.minSize, paddingHorizontal: 0 };

export default function SideBar(p: Props) {
  const { phone, rail, width, height, fontScale } = useWorkspace();
  const small = width < 360 || fontScale > 1.2;
  const short = height < 500;
  const status =
    p.status === "offline"
      ? "ออฟไลน์"
      : p.pending
        ? "รอซิงก์"
        : p.status === "loading"
          ? "กำลังโหลด"
          : "ออนไลน์";
  const dot =
    p.status === "offline"
      ? colors.nightDanger
      : p.pending || p.status === "loading"
        ? colors.primaryBorder
        : colors.successDarkDot;
  const brand = (
    <View
      style={{
        backgroundColor: colors.navbarPill,
        borderRadius: radii.card,
        padding: spacing.sm,
      }}
    >
      <Soup color={orange} size={phone ? 22 : 28} />
    </View>
  );
  const connection = (
    <View
      accessibilityLabel={status}
      style={[
        row,
        { gap: spacing.xs, justifyContent: "center", maxWidth: "100%" },
      ]}
    >
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: radii.pill,
          backgroundColor: dot,
        }}
      />
      <T shrink center size={typeSize.caption} color={colors.textOnDarkMuted}>
        {status}
      </T>
    </View>
  );
  const tabs = p.tabs.map(({ id, label, Icon }) => {
    const on = p.current === id;
    const ink = on ? colors.surface : colors.textOnDarkMuted;
    return (
      <Feedback
        key={id}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: on }}
        onPress={() => p.onTab(id)}
        style={({ pressed }) => ({
          flexDirection: phone ? "row" : "column",
          minHeight: phone ? touch.minSize : short ? 56 : 68,
          width: phone ? undefined : rail - spacing.lg,
          flex: phone ? 1 : undefined,
          alignItems: "center",
          justifyContent: "center",
          gap: spacing.xs,
          borderRadius: radii.lg,
          backgroundColor: on
            ? colors.primaryAction
            : pressed
              ? colors.navbarPill
              : "transparent",
        })}
      >
        {(!phone || !small) && <Icon color={ink} size={phone ? 19 : 24} />}
        <T b center size={typeSize.label} color={ink}>
          {label}
        </T>
      </Feedback>
    );
  });
  const tools = (
    <>
      <Btn
        plain
        label="โหลดข้อมูลใหม่"
        disabled={p.refreshing}
        style={icon}
        on={p.onRefresh}
      >
        {p.refreshing ? (
          <ActivityIndicator color={colors.surface} />
        ) : (
          <RefreshCw color={colors.surface} size={20} />
        )}
      </Btn>
      <Btn plain label="บิลวันนี้" style={icon} on={p.onHistory}>
        <Receipt color={colors.surface} size={20} />
      </Btn>
      <Btn plain label="ออกจากระบบ" style={icon} on={p.onSignOut}>
        <LogOut color={colors.surface} size={20} />
      </Btn>
      <Btn plain label="สลับธีม" style={icon} on={p.onTheme}>
        {p.dark ? (
          <Sun color={colors.surface} size={21} />
        ) : (
          <Moon color={colors.surface} size={21} />
        )}
      </Btn>
    </>
  );
  return (
    <Theme.Provider value={night}>
      {phone ? (
        <View
          style={[
            row,
            {
              backgroundColor: navy,
              gap: spacing.xs,
              paddingHorizontal: spacing.sm,
              paddingVertical: spacing.xs,
            },
          ]}
        >
          {p.status !== "live" || p.pending ? connection : !small && brand}
          {tabs}
          <Btn plain label="ปิดร้าน" style={icon} on={p.onCloseShop}>
            <DoorClosed color={colors.surface} size={20} />
          </Btn>
          {tools}
        </View>
      ) : (
        <View style={{ width: rail, backgroundColor: navy }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              alignItems: "center",
              gap: short ? spacing.xs : spacing.sm,
              paddingVertical: short ? spacing.sm : spacing.lg,
            }}
          >
            {!short && brand}
            {connection}
            {!!p.storeName && !short && (
              <View style={{ paddingHorizontal: spacing.xs }}>
                <T
                  center
                  size={typeSize.caption}
                  color={colors.textOnDarkMuted}
                >
                  {p.storeName}
                </T>
              </View>
            )}
            <View
              style={{
                width: rail - spacing.xxl,
                height: 1,
                backgroundColor: colors.navbarPillBorder,
                marginVertical: spacing.xs,
              }}
            />
            {tabs}
            <View style={{ flexGrow: 1 }} />
            <Btn
              plain
              label="ปิดร้าน"
              style={{
                flexDirection: "column",
                width: rail - spacing.lg,
                paddingHorizontal: 0,
                gap: spacing.xs,
              }}
              on={p.onCloseShop}
            >
              <DoorClosed color={colors.surface} size={20} />
              <T b center size={typeSize.caption} color={colors.surface}>
                ปิดร้าน
              </T>
            </Btn>
            {!short && (
              <T b numeric size={typeSize.label} color={colors.textOnDarkMuted}>
                {p.time.toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </T>
            )}
            {tools}
            {!short && (
              <View
                style={{
                  minWidth: 36,
                  minHeight: 36,
                  maxWidth: rail - spacing.sm,
                  borderRadius: radii.pill,
                  backgroundColor: colors.primarySoft,
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: spacing.sm,
                }}
              >
                <T b center color={navy}>
                  {p.initials}
                </T>
              </View>
            )}
          </ScrollView>
        </View>
      )}
    </Theme.Provider>
  );
}
