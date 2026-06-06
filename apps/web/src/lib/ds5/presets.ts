import { MicLed, PlayerLedBrightness, PlayerLedMask } from "@ds5/protocol";
import type { Profile } from "./profile";

export interface Preset {
  id: string;
  name: string;
  game?: string;
  description: string;
  /** Accent color used for the preset card's glow. */
  accent: { r: number; g: number; b: number };
  build: () => Profile;
}

/**
 * Curated presets. Forza Horizon 6 gets first-class treatment: a throttle/brake
 * pairing on the triggers plus an on-brand lightbar. These are intentionally
 * playable starting points, not the last word — every field stays editable.
 */
export const PRESETS: readonly Preset[] = [
  {
    id: "fh6-race",
    name: "Forza — Race",
    game: "Forza Horizon 6",
    description:
      "R2 throttle climbs like engine RPM; L2 brake is a firm slope with ABS bite near the floor. Lightbar runs Horizon purple.",
    accent: { r: 168, g: 85, b: 247 },
    build: () => ({
      lightbar: { mode: "solid", color: { r: 150, g: 60, b: 255 }, brightness: 1, speed: 0.4 },
      micLed: MicLed.Off,
      playerLeds: { mask: PlayerLedMask.Player1, brightness: PlayerLedBrightness.High },
      rumble: { left: 0, right: 0 },
      triggerRight: { type: "vibration", position: 0, amplitude: 5, frequency: 35 },
      triggerLeft: { type: "slope", start: 1, end: 8, startStrength: 2, endStrength: 7 },
    }),
  },
  {
    id: "fh6-offroad",
    name: "Forza — Off-road",
    game: "Forza Horizon 6",
    description:
      "Heavier brake wall and a chunkier throttle buzz for rally and cross-country. Amber lightbar.",
    accent: { r: 255, g: 170, b: 40 },
    build: () => ({
      lightbar: { mode: "solid", color: { r: 255, g: 150, b: 20 }, brightness: 1, speed: 0.4 },
      micLed: MicLed.Off,
      playerLeds: { mask: PlayerLedMask.Player1, brightness: PlayerLedBrightness.High },
      rumble: { left: 40, right: 20 },
      triggerRight: { type: "vibration", position: 0, amplitude: 7, frequency: 22 },
      triggerLeft: { type: "feedback", position: 2, strength: 8 },
    }),
  },
  {
    id: "shooter",
    name: "Shooter — Trigger Snap",
    description: "Classic gun-trigger: resist then snap on R2, steady aim wall on L2.",
    accent: { r: 239, g: 68, b: 68 },
    build: () => ({
      lightbar: { mode: "solid", color: { r: 255, g: 30, b: 30 }, brightness: 1, speed: 0.4 },
      micLed: MicLed.Off,
      playerLeds: { mask: PlayerLedMask.Player1, brightness: PlayerLedBrightness.High },
      rumble: { left: 0, right: 0 },
      triggerRight: { type: "weapon", start: 3, end: 7, strength: 8 },
      triggerLeft: { type: "feedback", position: 5, strength: 5 },
    }),
  },
  {
    id: "rainbow",
    name: "Rainbow Idle",
    description: "A calm, full-spectrum lightbar sweep with triggers relaxed.",
    accent: { r: 80, g: 200, b: 255 },
    build: () => ({
      lightbar: { mode: "rainbow", color: { r: 0, g: 120, b: 255 }, brightness: 1, speed: 0.35 },
      micLed: MicLed.Off,
      playerLeds: { mask: PlayerLedMask.All, brightness: PlayerLedBrightness.Medium },
      rumble: { left: 0, right: 0 },
      triggerRight: { type: "off" },
      triggerLeft: { type: "off" },
    }),
  },
];
