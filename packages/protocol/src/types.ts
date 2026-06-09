import type { MicLed, PlayerLedBrightness } from "./constants";
import type { TriggerEffect } from "./triggers";

/** An sRGB color, channels 0..255. */
export interface RGB {
  r: number;
  g: number;
  b: number;
}

/**
 * The complete, declarative output state of the controller. The encoder turns
 * this into a wire report; the controller diff-sends it on a steady cadence so
 * the rumble motors never time out.
 */
export interface OutputState {
  /** Lightbar color (the touchpad bar). */
  lightbar: RGB;
  /** Global lightbar brightness 0..1 applied on top of `lightbar`. */
  brightness: number;
  /** Low-frequency (left) rumble motor, 0..255. */
  rumbleLeft: number;
  /** High-frequency (right) rumble motor, 0..255. */
  rumbleRight: number;
  /** Mic mute LED. */
  micLed: MicLed;
  /** Player-indicator dots as a 5-bit mask (bit 0 = leftmost). */
  playerLeds: number;
  /** Player-indicator LED brightness. */
  playerLedBrightness: PlayerLedBrightness;
  /** Left adaptive trigger (L2) effect. */
  triggerLeft: TriggerEffect;
  /** Right adaptive trigger (R2) effect. */
  triggerRight: TriggerEffect;
  /**
   * When true (default), this app *owns* the lightbar, player LEDs and mic LED:
   * the report asserts the LED-control flags every frame, so a running game
   * (e.g. Forza) can't repaint them. When false, the report releases the LEDs
   * back to the game/system (no LED bytes are claimed). Triggers and rumble are
   * unaffected either way.
   */
  lockLighting: boolean;
}

/** Parsed snapshot of controller input (subset; expanded as the UI needs it). */
export interface InputState {
  /** Battery 0..1, or null if unknown. */
  battery: number | null;
  charging: boolean;
  l2: number;
  r2: number;
  touchpadPressed: boolean;
}
