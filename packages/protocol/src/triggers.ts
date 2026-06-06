/**
 * Adaptive-trigger effect builders.
 *
 * Ported from Nielk1's TriggerEffectGenerator (MIT). Each builder returns a
 * {@link TriggerEffect}: a mode byte plus a 10-byte parameter array that gets
 * copied into the output report. Trigger travel is divided into 10 zones
 * (0 = top of the pull, 9 = fully pressed); strengths/amplitudes are 0..8.
 */

export interface TriggerEffect {
  /** Effect mode byte written at the trigger's mode offset. */
  readonly mode: number;
  /** Exactly 10 parameter bytes. */
  readonly params: readonly number[];
}

/** Raw trigger mode bytes. */
export const TriggerMode = {
  Off: 0x05,
  Feedback: 0x21,
  Weapon: 0x25,
  Vibration: 0x26,
  Bow: 0x22,
  Galloping: 0x23,
  Machine: 0x27,
} as const;
export type TriggerMode = (typeof TriggerMode)[keyof typeof TriggerMode];

const ZONES = 10;

function pad(values: number[]): number[] {
  const out = values.slice(0, ZONES);
  while (out.length < ZONES) out.push(0);
  return out;
}

const clampZone = (z: number) => Math.max(0, Math.min(ZONES - 1, Math.round(z)));

export const off = (): TriggerEffect => ({ mode: TriggerMode.Off, params: pad([]) });

/** Constant wall of resistance from `position` to the bottom of the pull. */
export function feedback(position: number, strength: number): TriggerEffect {
  if (strength <= 0) return off();
  position = clampZone(position);
  const force = (strength - 1) & 0x07;
  let forceZones = 0;
  let activeZones = 0;
  for (let i = position; i < ZONES; i++) {
    forceZones |= force << (3 * i);
    activeZones |= 1 << i;
  }
  return {
    mode: TriggerMode.Feedback,
    params: pad([
      activeZones & 0xff,
      (activeZones >> 8) & 0xff,
      forceZones & 0xff,
      (forceZones >> 8) & 0xff,
      (forceZones >> 16) & 0xff,
      (forceZones >>> 24) & 0xff,
    ]),
  };
}

/** Gun-trigger: resist between `start` and `end`, then give way (snap). */
export function weapon(start: number, end: number, strength: number): TriggerEffect {
  if (strength <= 0) return off();
  start = clampZone(start);
  end = clampZone(end);
  const z = (1 << start) | (1 << end);
  return {
    mode: TriggerMode.Weapon,
    params: pad([z & 0xff, (z >> 8) & 0xff, (strength - 1) & 0x07]),
  };
}

/** Buzz/vibrate beyond `position` at the given amplitude (0..8) and frequency (Hz). */
export function vibration(position: number, amplitude: number, frequency: number): TriggerEffect {
  if (amplitude <= 0 || frequency <= 0) return off();
  position = clampZone(position);
  const amp = (amplitude - 1) & 0x07;
  let ampZones = 0;
  let activeZones = 0;
  for (let i = position; i < ZONES; i++) {
    ampZones |= amp << (3 * i);
    activeZones |= 1 << i;
  }
  return {
    mode: TriggerMode.Vibration,
    params: pad([
      activeZones & 0xff,
      (activeZones >> 8) & 0xff,
      ampZones & 0xff,
      (ampZones >> 8) & 0xff,
      (ampZones >> 16) & 0xff,
      (ampZones >>> 24) & 0xff,
      0,
      0,
      frequency & 0xff,
    ]),
  };
}

/** Per-zone resistance: one strength (0..8) for each of the 10 zones. */
export function multiFeedback(strengths: readonly number[]): TriggerEffect {
  if (!strengths.some((s) => s > 0)) return off();
  let forceZones = 0;
  let activeZones = 0;
  for (let i = 0; i < ZONES; i++) {
    const s = strengths[i] ?? 0;
    if (s > 0) {
      forceZones |= ((s - 1) & 0x07) << (3 * i);
      activeZones |= 1 << i;
    }
  }
  return {
    mode: TriggerMode.Feedback,
    params: pad([
      activeZones & 0xff,
      (activeZones >> 8) & 0xff,
      forceZones & 0xff,
      (forceZones >> 8) & 0xff,
      (forceZones >> 16) & 0xff,
      (forceZones >>> 24) & 0xff,
    ]),
  };
}

/** Resistance that ramps linearly from `startStrength` to `endStrength`. */
export function slopeFeedback(
  start: number,
  end: number,
  startStrength: number,
  endStrength: number,
): TriggerEffect {
  start = clampZone(start);
  end = clampZone(end);
  const strengths = new Array<number>(ZONES).fill(0);
  const span = Math.max(1, end - start);
  const slope = (endStrength - startStrength) / span;
  for (let i = start; i < ZONES; i++) {
    strengths[i] = i <= end ? Math.round(startStrength + slope * (i - start)) : endStrength;
  }
  return multiFeedback(strengths);
}

/** Weapon-like draw with a snap-back force that resets the trigger (bow/crossbow). */
export function bow(start: number, end: number, strength: number, snapForce: number): TriggerEffect {
  if (!(end > 0 && strength > 0 && snapForce > 0)) return off();
  start = clampZone(start);
  end = clampZone(end);
  const z = (1 << start) | (1 << end);
  const fp = (((strength - 1) & 0x07) << 0) | (((snapForce - 1) & 0x07) << 3);
  return {
    mode: TriggerMode.Bow,
    params: pad([z & 0xff, (z >> 8) & 0xff, fp & 0xff, (fp >> 8) & 0xff]),
  };
}

/** Rhythmic two-beat "galloping" oscillation (best at low frequency). */
export function galloping(
  start: number,
  end: number,
  firstFoot: number,
  secondFoot: number,
  frequency: number,
): TriggerEffect {
  if (frequency <= 0) return off();
  start = clampZone(start);
  end = clampZone(end);
  const z = (1 << start) | (1 << end);
  const tr = ((secondFoot & 0x07) << 0) | ((firstFoot & 0x07) << 3);
  return {
    mode: TriggerMode.Galloping,
    params: pad([z & 0xff, (z >> 8) & 0xff, tr & 0xff, frequency & 0xff]),
  };
}

/** Vibration oscillating between two amplitudes (engine/machine feel). */
export function machine(
  start: number,
  end: number,
  ampA: number,
  ampB: number,
  frequency: number,
  period: number,
): TriggerEffect {
  if (frequency <= 0) return off();
  start = clampZone(start);
  end = clampZone(end);
  const z = (1 << start) | (1 << end);
  const sp = ((ampA & 0x07) << 0) | ((ampB & 0x07) << 3);
  return {
    mode: TriggerMode.Machine,
    params: pad([z & 0xff, (z >> 8) & 0xff, sp & 0xff, frequency & 0xff, period & 0xff]),
  };
}

/** Namespaced export for ergonomic call sites: `Triggers.feedback(...)`. */
export const Triggers = {
  off,
  feedback,
  weapon,
  vibration,
  multiFeedback,
  slopeFeedback,
  bow,
  galloping,
  machine,
} as const;
