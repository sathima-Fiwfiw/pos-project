import { useCallback, useEffect, useState } from "react";

let shared: AudioContext | undefined;
// Rings asked for while the browser blocks sound are heard once, not all together.
let waiting = false;
function audio() {
  if (!shared) {
    // Safari: be heard even with the iPad on silent.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
    shared = new AudioContext();
  }
  return shared;
}

let loaded: Promise<AudioBuffer> | undefined;
const recording = () =>
  (loaded ??= fetch(require("../assets/new-order.wav") as string)
    .then((response) => response.arrayBuffer())
    .then((data) => audio().decodeAudioData(data))
    .catch((failure) => {
      // Tried again at the next order.
      loaded = undefined;
      throw failure;
    }));

/**
 * The new-order sound. A browser stays silent until the page is touched, and
 * may go silent again after the screen was locked; `ready` says which it is.
 */
export function useChime() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const context = audio();
    const changed = () => setReady(context.state === "running");
    const wake = () => {
      if (context.state !== "running") context.resume().then(changed, () => undefined);
    };
    context.addEventListener("statechange", changed);
    // Only click: an earlier event would unlock before the sound button sees the tap,
    // and that tap would then turn the sound off.
    document.addEventListener("click", wake, true);
    wake();
    // Fetched now, so a slow network does not delay the first ring.
    recording().catch(() => undefined);
    return () => {
      context.removeEventListener("statechange", changed);
      document.removeEventListener("click", wake, true);
    };
  }, []);
  const play = useCallback(() => {
    if (waiting) return;
    waiting = true;
    const context = audio();
    // Resumed first, so the tap that turns the sound on is also heard.
    context
      .resume()
      .then(recording)
      .then((sound) => {
        const source = context.createBufferSource();
        source.buffer = sound;
        source.connect(context.destination);
        source.start();
      })
      .catch(() => undefined)
      .finally(() => {
        waiting = false;
      });
  }, []);
  return { ready, play };
}
