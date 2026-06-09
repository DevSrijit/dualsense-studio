import type { TriggerConfig } from "./trigger-config";

/**
 * A rough 0..1 "how much is this trigger doing" estimate, used purely for the
 * visualizer's fill bars. Not a physical measurement — just a friendly cue.
 */
export function triggerIntensity(c: TriggerConfig): number {
  if (c.type === "custom") return Math.max(...c.zones) / 8;
  switch (c.type) {
    case "off":
      return 0;
    case "feedback":
      return c.strength / 8;
    case "weapon":
      return c.strength / 8;
    case "vibration":
      return Math.min(1, (c.amplitude / 8) * (c.frequency > 0 ? 1 : 0));
    case "slope":
      return Math.max(c.startStrength, c.endStrength) / 8;
    case "bow":
      return Math.max(c.strength, c.snapForce) / 8;
    case "galloping":
      return Math.min(1, (Math.max(c.firstFoot, c.secondFoot) / 7) * (c.frequency > 0 ? 1 : 0));
    case "machine":
      return Math.min(1, (Math.max(c.amplitudeA, c.amplitudeB) / 7) * (c.frequency > 0 ? 1 : 0));
  }
}
