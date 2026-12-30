import { colors } from "../theme/tokens";
import { Slot } from "expo-router";
import {
  useFonts,
  IBMPlexSansThai_400Regular,
  IBMPlexSansThai_500Medium,
  IBMPlexSansThai_600SemiBold,
  IBMPlexSansThai_700Bold,
} from "@expo-google-fonts/ibm-plex-sans-thai";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Platform } from "react-native";

// In a browser, holding a finger down selects the text under it and offers to
// copy. A till is not a document: only what is typed into stays selectable.
// Set on <body> so that dialogs, which render outside the app root, get it too.
if (Platform.OS === "web" && typeof document !== "undefined") {
  const style = document.createElement("style");
  style.textContent =
    "body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}" +
    "input,textarea{-webkit-user-select:text;user-select:text}" +
    // Swipe-to-delete rows ask for "pan-y" but gesture-handler leaves "none"
    // on the web, so a finger on a bill line could not scroll the bill.
    '[data-testid="bill-row"] *{touch-action:pan-y!important}';
  document.head.appendChild(style);

  // react-native-web squeezes Safari's large touch identifiers into 20 slots, so
  // two fingers (or a resting palm) can share one and it reports this when one
  // lifts. Nothing here reads that record, and only development builds say it,
  // as a full-screen overlay in front of the till.
  if (__DEV__) {
    const report = console.error;
    console.error = (...args: unknown[]) => {
      if (args[0] !== "Cannot find single active touch.") report(...args);
    };
  }
}
export default function Root() {
  const [loaded, error] = useFonts({
    IBMPlexSansThai_400Regular,
    IBMPlexSansThai_500Medium,
    IBMPlexSansThai_600SemiBold,
    IBMPlexSansThai_700Bold,
  });
  if (!loaded && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.navbar }}>
        <StatusBar style="light" />
        <Slot />
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}
