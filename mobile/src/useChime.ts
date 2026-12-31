import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import { useCallback, useEffect } from "react";

/** The new-order sound. Browsers use useChime.web.ts instead. */
export function useChime() {
  const player = useAudioPlayer(require("../assets/new-order.wav"));
  useEffect(() => {
    // The kitchen must hear it even with the tablet on silent.
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  }, []);
  const play = useCallback(() => {
    player
      .seekTo(0)
      .then(() => player.play())
      .catch(() => undefined);
  }, [player]);
  return { ready: true, play };
}
