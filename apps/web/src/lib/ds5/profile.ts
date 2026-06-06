import { MicLed, PlayerLedBrightness, PlayerLedMask, type RGB } from "@ds5/protocol";
import type { TriggerConfig } from "./trigger-config";

/** Lightbar can be a fixed color or an animated rainbow sweep. */
export type LightbarMode = "solid" | "rainbow";

export interface LightbarSettings {
  mode: LightbarMode;
  color: RGB;
  /** 0..1 */
  brightness: number;
  /** Rainbow sweep speed, 0..1 (maps to degrees/sec). */
  speed: number;
}

export interface RumbleSettings {
  /** 0..255 low-frequency (left) motor. */
  left: number;
  /** 0..255 high-frequency (right) motor. */
  right: number;
}

export interface PlayerLedSettings {
  mask: number;
  brightness: PlayerLedBrightness;
}

/**
 * The complete, serializable UI state — everything a user can tune. Presets and
 * (later) saved profiles are just instances of this.
 */
export interface Profile {
  lightbar: LightbarSettings;
  micLed: MicLed;
  playerLeds: PlayerLedSettings;
  rumble: RumbleSettings;
  triggerLeft: TriggerConfig;
  triggerRight: TriggerConfig;
}

export function createDefaultProfile(): Profile {
  return {
    lightbar: { mode: "solid", color: { r: 0, g: 120, b: 255 }, brightness: 1, speed: 0.4 },
    micLed: MicLed.Off,
    playerLeds: { mask: PlayerLedMask.Player1, brightness: PlayerLedBrightness.High },
    rumble: { left: 0, right: 0 },
    triggerLeft: { type: "off" },
    triggerRight: { type: "off" },
  };
}
