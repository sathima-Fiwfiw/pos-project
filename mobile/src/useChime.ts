import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import { useCallback, useEffect } from "react";

/** The kitchen's sounds: a new order, or a change to one. Browsers use useChime.web.ts instead. */
export function useChime() {
  const order = useAudioPlayer(require("../assets/new-order.wav"));
  const change = useAudioPlayer(require("../assets/order-changed.wav"));
  useEffect(() => {
    // The kitchen must hear it even with the tablet on silent.
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  }, []);
  const play = useCallback(
    (sound: "order" | "change") => {
      const player = sound === "order" ? order : change;
      player
        .seekTo(0)
        .then(() => player.play())
        .catch(() => undefined);
    },
    [order, change],
  );
  return { ready: true, play };
}
