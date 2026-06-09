import type { OutputState } from "@ds5/protocol";
import { hsvToRgb } from "./color";
import { buildTriggerEffect } from "./trigger-config";
import type { Profile } from "./profile";

/**
 * Build the protocol {@link OutputState} from a UI {@link Profile}. `hue` is the
 * live rainbow phase (ignored unless the lightbar is in rainbow mode). Shared by
 * the controller hook (what we send) and the diagnostics panel (what we show).
 */
export function buildOutputState(profile: Profile, hue = 0): OutputState {
  const lightbar =
    profile.lightbar.mode === "rainbow" ? hsvToRgb(hue % 360, 1, 1) : profile.lightbar.color;
  return {
    lightbar,
    brightness: profile.lightbar.brightness,
    rumbleLeft: profile.rumble.left,
    rumbleRight: profile.rumble.right,
    micLed: profile.micLed,
    playerLeds: profile.playerLeds.mask,
    playerLedBrightness: profile.playerLeds.brightness,
    triggerLeft: buildTriggerEffect(profile.triggerLeft),
    triggerRight: buildTriggerEffect(profile.triggerRight),
    // Default older/partial profiles to "locked" so lighting still applies.
    lockLighting: profile.lockLighting !== false,
  };
}
