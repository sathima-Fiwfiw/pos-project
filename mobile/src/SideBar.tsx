import { ScrollView, Text, View } from "react-native";
import {
  Moon,
  RefreshCw,
  Soup,
  Sun,
  type LucideIcon,
} from "lucide-react-native";
import { Feedback } from "./Motion";
import { colors, radii, spacing, touch } from "./theme/tokens";
import { Btn, T, Theme, night, navy, orange } from "./ui";

export type Tab = { id: string; label: string; Icon: LucideIcon };

// Narrower on phones, where every point of width counts.
export const sideWidth = (screen: number) => (screen < 600 ? 72 : 96);

type Props = {
  width: number;
  tabs: Tab[];
  current: string;
  onTab: (id: string) => void;
  time: Date;
  refreshing: boolean;
  onRefresh: () => void;
  dark: boolean;
  onTheme: () => void;
  initials: string;
  storeName?: string;
};

const icon = { width: touch.minSize, minHeight: 44, paddingHorizontal: 0 };

export default function SideBar(p: Props) {
  return (
    <View style={{ width: p.width, backgroundColor: colors.navbar }}>
      {/* Night theme so a pressed button keeps its white icon readable. */}
      <Theme.Provider value={night}>
        <ScrollView
          style={{ width: p.width }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: "center",
            gap: spacing.sm,
            paddingVertical: spacing.md,
          }}
        >
          <View
            style={{
              backgroundColor: orange,
              borderRadius: radii.lg,
              padding: spacing.sm,
            }}
          >
            <Soup color={colors.surface} />
          </View>
          <T b size={12} color={colors.successDarkDot}>
            ● เปิดร้าน
          </T>
          {!!p.storeName && (
            <Text
              numberOfLines={2}
              style={{
                fontSize: 11,
                lineHeight: 15,
                color: colors.textOnDarkMuted,
                textAlign: "center",
                paddingHorizontal: 6,
              }}
            >
              {p.storeName}
            </Text>
          )}
          {p.tabs.map(({ id, label, Icon }) => {
            const on = p.current === id;
            return (
              <Feedback
                key={id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => p.onTab(id)}
                style={({ pressed }) => ({
                  width: p.width - spacing.lg,
                  minHeight: 64,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: spacing.xs,
                  borderRadius: radii.panel,
                  backgroundColor: on
                    ? orange
                    : pressed
                      ? colors.navbarPill
                      : "transparent",
                })}
              >
                <Icon
                  color={on ? colors.surface : colors.textOnDarkMuted}
                  size={24}
                />
                <T
                  b
                  size={13}
                  color={on ? colors.surface : colors.textOnDarkMuted}
                >
                  {label}
                </T>
              </Feedback>
            );
          })}
          <View style={{ flexGrow: 1 }} />
          <T size={13} color={colors.textOnDarkMuted}>
            {p.time.toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </T>
          <Btn
            plain
            label="โหลดข้อมูลใหม่"
            disabled={p.refreshing}
            style={icon}
            on={p.onRefresh}
          >
            <RefreshCw color={colors.surface} size={20} />
          </Btn>
          <Btn plain label="สลับธีม" style={icon} on={p.onTheme}>
            {p.dark ? (
              <Sun color={colors.surface} />
            ) : (
              <Moon color={colors.surface} />
            )}
          </Btn>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: radii.pill,
              backgroundColor: colors.primarySoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T b color={navy}>
              {p.initials}
            </T>
          </View>
        </ScrollView>
      </Theme.Provider>
    </View>
  );
}
