import { Triggers, type TriggerEffect } from "@ds5/protocol";

export const ZONE_COUNT = 10;

/**
 * A serializable description of an adaptive-trigger effect. The UI binds
 * sliders to these fields; {@link buildTriggerEffect} turns one into the
 * protocol-level {@link TriggerEffect}. Keeping this separate from the protocol
 * builders means presets are plain JSON and the UI never touches bit-packing.
 *
 * The `custom` type exposes all 10 individual zones (0–8 each), matching the
 * per-zone sliders in DualSenseM. This is the finest granularity the hardware
 * supports — there's no sub-integer level, but you can, for example, set zones
 * 0–5 to 0 and zones 6–9 to 1 for a very light resistance only at the end of
 * the pull.
 */
export type TriggerConfig =
  | { type: "off" }
  | { type: "feedback"; position: number; strength: number }
  | { type: "weapon"; start: number; end: number; strength: number }
  | { type: "vibration"; position: number; amplitude: number; frequency: number }
  | { type: "slope"; start: number; end: number; startStrength: number; endStrength: number }
  | { type: "bow"; start: number; end: number; strength: number; snapForce: number }
  | { type: "galloping"; start: number; end: number; firstFoot: number; secondFoot: number; frequency: number }
  | { type: "machine"; start: number; end: number; amplitudeA: number; amplitudeB: number; frequency: number; period: number }
  | { type: "custom"; zones: number[] };

export type TriggerType = TriggerConfig["type"];

export function buildTriggerEffect(c: TriggerConfig): TriggerEffect {
  switch (c.type) {
    case "off":
      return Triggers.off();
    case "feedback":
      return Triggers.feedback(c.position, c.strength);
    case "weapon":
      return Triggers.weapon(c.start, c.end, c.strength);
    case "vibration":
      return Triggers.vibration(c.position, c.amplitude, c.frequency);
    case "slope":
      return Triggers.slopeFeedback(c.start, c.end, c.startStrength, c.endStrength);
    case "bow":
      return Triggers.bow(c.start, c.end, c.strength, c.snapForce);
    case "galloping":
      return Triggers.galloping(c.start, c.end, c.firstFoot, c.secondFoot, c.frequency);
    case "machine":
      return Triggers.machine(c.start, c.end, c.amplitudeA, c.amplitudeB, c.frequency, c.period);
    case "custom":
      return Triggers.multiFeedback(c.zones);
  }
}

/** Sensible defaults when switching a trigger to a new effect type. */
export function defaultTriggerConfig(type: TriggerType): TriggerConfig {
  switch (type) {
    case "off":
      return { type: "off" };
    case "feedback":
      return { type: "feedback", position: 4, strength: 6 };
    case "weapon":
      return { type: "weapon", start: 3, end: 7, strength: 8 };
    case "vibration":
      return { type: "vibration", position: 2, amplitude: 6, frequency: 35 };
    case "slope":
      return { type: "slope", start: 1, end: 8, startStrength: 2, endStrength: 8 };
    case "bow":
      return { type: "bow", start: 2, end: 7, strength: 6, snapForce: 6 };
    case "galloping":
      return { type: "galloping", start: 1, end: 8, firstFoot: 2, secondFoot: 5, frequency: 6 };
    case "machine":
      return { type: "machine", start: 1, end: 9, amplitudeA: 2, amplitudeB: 7, frequency: 30, period: 3 };
    case "custom":
      return { type: "custom", zones: [0, 0, 0, 0, 0, 1, 2, 3, 4, 5] };
  }
}

export interface TriggerTypeMeta {
  type: TriggerType;
  label: string;
  description: string;
}

export const TRIGGER_TYPES: readonly TriggerTypeMeta[] = [
  { type: "off", label: "Off", description: "Normal trigger, no added resistance." },
  { type: "feedback", label: "Feedback", description: "A constant wall of resistance from a chosen point down." },
  { type: "weapon", label: "Weapon", description: "Resist, then snap — like a gun trigger." },
  { type: "vibration", label: "Vibration", description: "Buzz while the trigger is held past a point." },
  { type: "slope", label: "Slope", description: "Resistance that ramps from light to heavy." },
  { type: "bow", label: "Bow", description: "Draw with tension, then a snap-back release." },
  { type: "galloping", label: "Galloping", description: "A rhythmic two-beat oscillation." },
  { type: "machine", label: "Machine", description: "Engine-like oscillation between two intensities." },
  { type: "custom", label: "Custom", description: "Set each of the 10 zones individually — maximum control." },
];

/** Slider definitions per effect, so the editor renders the right controls. */
export interface TriggerParam {
  key: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  hint?: string;
}

// `custom` uses its own bespoke editor (ZoneEditor); returning empty here
// signals the panel to render the zone editor instead.
export const TRIGGER_PARAMS: Record<Exclude<TriggerType, "custom">, TriggerParam[]> & { custom: [] } = {
  off: [],
  custom: [],
  feedback: [
    { key: "position", label: "Start zone", min: 0, max: 9, hint: "Where resistance begins." },
    { key: "strength", label: "Strength", min: 0, max: 8 },
  ],
  weapon: [
    { key: "start", label: "Start zone", min: 0, max: 9 },
    { key: "end", label: "End zone", min: 0, max: 9 },
    { key: "strength", label: "Strength", min: 0, max: 8 },
  ],
  vibration: [
    { key: "position", label: "Start zone", min: 0, max: 9 },
    { key: "amplitude", label: "Amplitude", min: 0, max: 8 },
    { key: "frequency", label: "Frequency", min: 0, max: 60, hint: "Hz" },
  ],
  slope: [
    { key: "start", label: "Start zone", min: 0, max: 9 },
    { key: "end", label: "End zone", min: 0, max: 9 },
    { key: "startStrength", label: "Start strength", min: 0, max: 8 },
    { key: "endStrength", label: "End strength", min: 0, max: 8 },
  ],
  bow: [
    { key: "start", label: "Start zone", min: 0, max: 9 },
    { key: "end", label: "End zone", min: 0, max: 9 },
    { key: "strength", label: "Strength", min: 0, max: 8 },
    { key: "snapForce", label: "Snap force", min: 0, max: 8 },
  ],
  galloping: [
    { key: "start", label: "Start zone", min: 0, max: 9 },
    { key: "end", label: "End zone", min: 0, max: 9 },
    { key: "firstFoot", label: "First beat", min: 0, max: 7 },
    { key: "secondFoot", label: "Second beat", min: 0, max: 7 },
    { key: "frequency", label: "Frequency", min: 0, max: 20, hint: "Hz" },
  ],
  machine: [
    { key: "start", label: "Start zone", min: 0, max: 9 },
    { key: "end", label: "End zone", min: 0, max: 9 },
    { key: "amplitudeA", label: "Amplitude A", min: 0, max: 7 },
    { key: "amplitudeB", label: "Amplitude B", min: 0, max: 7 },
    { key: "frequency", label: "Frequency", min: 0, max: 60, hint: "Hz" },
    { key: "period", label: "Period", min: 0, max: 9 },
  ],
};
