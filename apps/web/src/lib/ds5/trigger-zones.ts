import { ZONE_COUNT, type TriggerConfig } from "./trigger-config";

/**
 * Per-zone display profile (10 values, 0..1) for the trigger editor's strip.
 * This mirrors the *intent* of each effect for visualization; it is not the
 * exact packed force curve the firmware applies.
 */
export function triggerZones(c: TriggerConfig): number[] {
  if (c.type === "custom") {
    return c.zones.slice(0, ZONE_COUNT).map((v) => Math.max(0, Math.min(1, v / 8)));
  }
  const z = new Array<number>(ZONE_COUNT).fill(0);
  const set = (from: number, to: number, fn: (i: number) => number) => {
    const lo = Math.max(0, Math.min(9, Math.min(from, to)));
    const hi = Math.max(0, Math.min(9, Math.max(from, to)));
    for (let i = lo; i <= hi; i++) z[i] = Math.max(0, Math.min(1, fn(i)));
  };
  switch (c.type) {
    case "off":
      break;
    case "feedback":
      set(c.position, 9, () => c.strength / 8);
      break;
    case "vibration":
      set(c.position, 9, () => (c.frequency > 0 ? c.amplitude / 8 : 0));
      break;
    case "weapon":
      set(c.start, c.end, () => c.strength / 8);
      break;
    case "bow":
      set(c.start, c.end, () => Math.max(c.strength, c.snapForce) / 8);
      break;
    case "galloping":
      set(c.start, c.end, () => (c.frequency > 0 ? Math.max(c.firstFoot, c.secondFoot) / 7 : 0));
      break;
    case "machine":
      set(c.start, c.end, () => (c.frequency > 0 ? Math.max(c.amplitudeA, c.amplitudeB) / 7 : 0));
      break;
    case "slope": {
      const span = Math.max(1, c.end - c.start);
      set(c.start, c.end, (i) => (c.startStrength + ((c.endStrength - c.startStrength) / span) * (i - c.start)) / 8);
      break;
    }
  }
  return z;
}
