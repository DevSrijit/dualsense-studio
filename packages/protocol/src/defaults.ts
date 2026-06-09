import { MicLed, PlayerLedBrightness, PlayerLedMask } from "./constants";
import { off } from "./triggers";
import type { OutputState } from "./types";

/** A safe, neutral starting state: dim lightbar, no rumble, no trigger forces. */
export function createDefaultOutputState(): OutputState {
  return {
    lightbar: { r: 0, g: 120, b: 255 },
    brightness: 1,
    rumbleLeft: 0,
    rumbleRight: 0,
    micLed: MicLed.Off,
    playerLeds: PlayerLedMask.Player1,
    playerLedBrightness: PlayerLedBrightness.High,
    triggerLeft: off(),
    triggerRight: off(),
    lockLighting: true,
  };
}
