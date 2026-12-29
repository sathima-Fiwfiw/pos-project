import type { ReactNode } from "react";
import { View } from "react-native";
import { bar, colors, spacing } from "./theme/tokens";
import { Theme, night, row, useWorkspace } from "./ui";

// The one top bar for every page. It must stay a single line: react-native-web
// and Yoga default alignContent to flex-start, so with flexWrap the line sticks
// to the top of the bar instead of centring.
export default function TopBar({ children }: { children: ReactNode }) {
  const { phone, height } = useWorkspace();
  const compact = phone || height < 700;
  return (
    // Night theme so a pressed button on the navy bar keeps its white text readable.
    <Theme.Provider value={night}>
      <View
        style={{
          ...row,
          gap: compact ? spacing.sm : spacing.md,
          minHeight: compact ? 52 : bar.height,
          paddingHorizontal: compact ? spacing.sm : spacing.lg,
          backgroundColor: colors.navbar,
        }}
      >
        {children}
      </View>
    </Theme.Provider>
  );
}
