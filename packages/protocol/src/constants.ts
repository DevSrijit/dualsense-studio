/** DualSense USB vendor/product identifiers. */
export const SONY_VENDOR_ID = 0x054c;
export const DUALSENSE_PRODUCT_ID = 0x0ce6;
export const DUALSENSE_EDGE_PRODUCT_ID = 0x0df2;

export const DUALSENSE_PRODUCT_IDS = [
  DUALSENSE_PRODUCT_ID,
  DUALSENSE_EDGE_PRODUCT_ID,
] as const;

/**
 * Output report framing differs by transport.
 *
 *  - USB: report id 0x02, 48-byte payload, no CRC.
 *  - Bluetooth: report id 0x31, 74-byte payload + 4-byte CRC (78 total),
 *    with a 2-byte header (0x31, 0x02) and the feature flags shifted by 1.
 */
export const ConnectionType = {
  USB: "usb",
  Bluetooth: "bluetooth",
} as const;
export type ConnectionType = (typeof ConnectionType)[keyof typeof ConnectionType];

export const REPORT = {
  usb: { reportId: 0x02, length: 48 },
  bluetooth: { reportId: 0x31, length: 78, crcLength: 74 },
} as const;

/** Mic LED states. */
export const MicLed = {
  Off: 0,
  On: 1,
  Pulse: 2,
} as const;
export type MicLed = (typeof MicLed)[keyof typeof MicLed];

/** Player-indicator LED brightness (the 5 dots under the touchpad). */
export const PlayerLedBrightness = {
  High: 0,
  Medium: 1,
  Low: 2,
} as const;
export type PlayerLedBrightness = (typeof PlayerLedBrightness)[keyof typeof PlayerLedBrightness];

/**
 * Player-LED bit masks. The hardware lights 5 dots; these are the canonical
 * "player N" centered patterns Sony uses, plus handy primitives.
 */
export const PlayerLedMask = {
  None: 0b00000,
  All: 0b11111,
  Player1: 0b00100,
  Player2: 0b01010,
  Player3: 0b10101,
  Player4: 0b11011,
} as const;
