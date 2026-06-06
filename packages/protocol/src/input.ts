import { ConnectionType } from "./constants";

/** Touchpad resolution (DualSense reports 12-bit X / Y in this range). */
export const TOUCHPAD = { width: 1920, height: 1080 } as const;

export interface Vec2 {
  /** -1..1, 0 = centered. */
  x: number;
  /** -1..1, 0 = centered (positive = down). */
  y: number;
}

export interface StickState extends Vec2 {
  pressed: boolean;
}

export interface TriggerState {
  /** Analog pull, 0..1. */
  value: number;
  /** Digital "fully pressed" bit. */
  pressed: boolean;
}

export interface TouchPoint {
  active: boolean;
  id: number;
  /** 0..1 across the touchpad. */
  x: number;
  /** 0..1 down the touchpad. */
  y: number;
}

/** Raw signed 16-bit motion-sensor axes. */
export interface Motion {
  x: number;
  y: number;
  z: number;
}

export interface BatteryState {
  /** 0..100. */
  percent: number;
  charging: boolean;
  full: boolean;
}

export interface ButtonState {
  cross: boolean;
  circle: boolean;
  square: boolean;
  triangle: boolean;
  l1: boolean;
  r1: boolean;
  l2: boolean;
  r2: boolean;
  l3: boolean;
  r3: boolean;
  create: boolean;
  options: boolean;
  ps: boolean;
  touchpad: boolean;
  mute: boolean;
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

/** A full snapshot of controller input. */
export interface DualSenseInput {
  leftStick: StickState;
  rightStick: StickState;
  leftTrigger: TriggerState;
  rightTrigger: TriggerState;
  buttons: ButtonState;
  gyro: Motion;
  accel: Motion;
  touches: TouchPoint[];
  battery: BatteryState | null;
}

/** Decode the 4-bit D-pad hat (0=N, clockwise to 7=NW, 8=neutral). */
function decodeDpad(hat: number) {
  return {
    up: hat === 7 || hat === 0 || hat === 1,
    right: hat === 1 || hat === 2 || hat === 3,
    down: hat === 3 || hat === 4 || hat === 5,
    left: hat === 5 || hat === 6 || hat === 7,
  };
}

function parseTouch(data: DataView, p: number): TouchPoint {
  const contact = data.getUint8(p);
  const b1 = data.getUint8(p + 1);
  const b2 = data.getUint8(p + 2);
  const b3 = data.getUint8(p + 3);
  return {
    active: (contact & 0x80) === 0,
    id: contact & 0x7f,
    x: (b1 | ((b2 & 0x0f) << 8)) / TOUCHPAD.width,
    y: (((b2 & 0xf0) >> 4) | (b3 << 4)) / TOUCHPAD.height,
  };
}

const axis = (v: number) => (v - 128) / 128;

/**
 * Parse a full DualSense input report.
 *
 * Layout (matches Linux `hid-playstation`): the report struct begins right
 * after the report id for USB (report 0x01), and after one extra sequence byte
 * for Bluetooth (report 0x31). The WebHID `data` view already excludes the
 * report id, so the struct base is 0 (USB) or 1 (BT). Fields are read
 * defensively so a short report degrades gracefully instead of throwing.
 *
 * Reading input is non-exclusive at the OS level, so this coexists with a game
 * reading the same controller — DualSense Studio still only *writes* output.
 */
export function parseInputReport(connection: ConnectionType, data: DataView): DualSenseInput | null {
  const o = connection === ConnectionType.Bluetooth ? 1 : 0;
  if (data.byteLength < o + 10) return null;
  const u = (i: number) => data.getUint8(o + i);

  const b0 = u(7);
  const b1 = u(8);
  const b2 = u(9);

  const buttons: ButtonState = {
    square: !!(b0 & 0x10),
    cross: !!(b0 & 0x20),
    circle: !!(b0 & 0x40),
    triangle: !!(b0 & 0x80),
    l1: !!(b1 & 0x01),
    r1: !!(b1 & 0x02),
    l2: !!(b1 & 0x04),
    r2: !!(b1 & 0x08),
    create: !!(b1 & 0x10),
    options: !!(b1 & 0x20),
    l3: !!(b1 & 0x40),
    r3: !!(b1 & 0x80),
    ps: !!(b2 & 0x01),
    touchpad: !!(b2 & 0x02),
    mute: !!(b2 & 0x04),
    ...decodeDpad(b0 & 0x0f),
  };

  const zero: Motion = { x: 0, y: 0, z: 0 };
  let gyro = zero;
  let accel = zero;
  if (data.byteLength >= o + 27) {
    gyro = {
      x: data.getInt16(o + 15, true),
      y: data.getInt16(o + 17, true),
      z: data.getInt16(o + 19, true),
    };
    accel = {
      x: data.getInt16(o + 21, true),
      y: data.getInt16(o + 23, true),
      z: data.getInt16(o + 25, true),
    };
  }

  const touches: TouchPoint[] = [];
  if (data.byteLength >= o + 40) {
    touches.push(parseTouch(data, o + 32), parseTouch(data, o + 36));
  }

  let battery: BatteryState | null = null;
  if (data.byteLength >= o + 53) {
    const status = u(52);
    const raw = status & 0x0f;
    const chargingStatus = (status >> 4) & 0x0f;
    battery = {
      percent: raw < 10 ? Math.min(100, raw * 10 + 5) : 100,
      charging: chargingStatus === 0x01,
      full: chargingStatus === 0x02,
    };
  }

  return {
    leftStick: { x: axis(u(0)), y: axis(u(1)), pressed: buttons.l3 },
    rightStick: { x: axis(u(2)), y: axis(u(3)), pressed: buttons.r3 },
    leftTrigger: { value: u(4) / 255, pressed: buttons.l2 },
    rightTrigger: { value: u(5) / 255, pressed: buttons.r2 },
    buttons,
    gyro,
    accel,
    touches,
    battery,
  };
}

/** Live analog trigger pull, 0..1 (kept for the lightweight preview path). */
export interface TriggerInput {
  l2: number;
  r2: number;
}

export function parseTriggerInput(connection: ConnectionType, data: DataView): TriggerInput | null {
  const input = parseInputReport(connection, data);
  if (!input) return null;
  return { l2: input.leftTrigger.value, r2: input.rightTrigger.value };
}
