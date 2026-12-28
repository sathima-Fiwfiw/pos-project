import type { ReactNode } from "react";
import { View } from "react-native";
import { bar, colors, spacing } from "./theme/tokens";
import { Theme, night, row } from "./ui";

// The one top bar for every page. It must stay a single line: react-native-web
// and Yoga default alignContent to flex-start, so with flexWrap the line sticks
// to the top of the bar instead of centring.
export default function TopBar({ children }: { children: ReactNode }) {
  return (
    // Night theme so a pressed button on the navy bar keeps its white text readable.
    <Theme.Provider value={night}>
      <View
        style={{
          ...row,
          gap: spacing.md,
          minHeight: bar.height,
          paddingHorizontal: spacing.lg,
          backgroundColor: colors.navbar,
        }}
      >
        {children}
      </View>
    </Theme.Provider>
  );
}
