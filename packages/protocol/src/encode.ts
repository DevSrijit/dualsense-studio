import { ConnectionType, REPORT } from "./constants";
import { dualsenseCrc32 } from "./crc";
import type { OutputState } from "./types";

const clamp8 = (n: number) => Math.max(0, Math.min(255, Math.round(n)));

/**
 * Feature flags written into the report. We always enable rumble, the right and
 * left trigger payloads, the mic LED, the lightbar, and the player LEDs.
 */
const FLAG0 = 0xff; // rumble (and rumble-related) + trigger writes enabled

// --- LED ownership flags, selected per-frame by state.lockLighting -----------

// LOCKED: we own the LEDs. Matches pydualsense's proven flag set: mic led
// (0x01), power-save control (0x02), lightbar (0x04), player indicator (0x10),
// overall LED/effect power (0x40). 0x40 + the player-indicator bit are what let
// the player LEDs and their brightness actually apply.
const FLAG1_LOCKED = 0x01 | 0x02 | 0x04 | 0x10 | 0x40; // = 0x57

// valid_flag2: PlayerLedBrightness enable (0x01) makes the led_brightness byte
// take effect, and lightbar-setup/uninterruptable (0x02) is what lets us take
// over the lightbar (hardware-verified). Without 0x01, brightness is ignored.
const FLAG2_LOCKED = 0x01 | 0x02; // = 0x03

// UNLOCKED: hand the LEDs back to the game/system. RELEASE_LEDS (BIT 3) is the
// hid-playstation signal that this report relinquishes LED control; with the
// lightbar/player/mic control bits cleared, our LED bytes are ignored and the
// game's reports drive the lightbar and player dots again.
const FLAG1_RELEASE = 0x08; // DS_OUTPUT_VALID_FLAG1_RELEASE_LEDS
const FLAG2_RELEASE = 0x00;

/**
 * Fill the "common" output fields starting at `base` (the byte offset of the
 * first feature flag). Both USB and Bluetooth share this layout; only the
 * framing around it differs.
 */
function writeCommon(out: Uint8Array, base: number, state: OutputState): void {
  const brightness = Math.max(0, Math.min(1, state.brightness));
  // Default to owning the LEDs (lockLighting is required, but treat a missing
  // value as locked so older callers keep the proven behaviour).
  const locked = state.lockLighting !== false;

  out[base + 0] = FLAG0;
  out[base + 1] = locked ? FLAG1_LOCKED : FLAG1_RELEASE;
  out[base + 2] = clamp8(state.rumbleRight); // right (high-frequency) motor
  out[base + 3] = clamp8(state.rumbleLeft); // left (low-frequency) motor
  // Mic LED only when we own the LEDs; released frames leave it to the game.
  out[base + 8] = locked ? state.micLed & 0xff : 0;

  // Right trigger (R2): mode at +10, params at +11..+20. Triggers are never
  // released — they're driven independently of the lightbar/LED lock.
  out[base + 10] = state.triggerRight.mode & 0xff;
  for (let i = 0; i < 10; i++) out[base + 11 + i] = (state.triggerRight.params[i] ?? 0) & 0xff;

  // Left trigger (L2): mode at +21, params at +22..+31.
  out[base + 21] = state.triggerLeft.mode & 0xff;
  for (let i = 0; i < 10; i++) out[base + 22 + i] = (state.triggerLeft.params[i] ?? 0) & 0xff;

  // Offsets below follow the Linux `hid-playstation` common-report layout, which
  // is consistent with our hardware-verified bytes (valid_flag2 at base+38 / BT
  // abs[40], RGB at base+44..46 / BT abs[46..48]).
  //
  // valid_flag2 — enables player-LED brightness (0x01) + lightbar takeover
  // (0x02) when locked; 0x00 when released. See the FLAG2_* constants.
  out[base + 38] = locked ? FLAG2_LOCKED : FLAG2_RELEASE;

  // lightbar_setup at base+41 (BT abs[43]). 0x00 keeps the light on; 0x02 would
  // be LIGHT_OUT and disable it. (The old code accidentally wrote the player
  // mask here, which is why player LEDs never lit — and could even kill the
  // lightbar for masks equal to 0x02.)
  out[base + 41] = 0x00;

  if (locked) {
    // led_brightness at base+42 (BT abs[44]) then the 5-bit player mask at
    // base+43 (BT abs[45]). Player-indicator control is enabled via FLAG1 0x10.
    out[base + 42] = state.playerLedBrightness & 0x07;
    out[base + 43] = state.playerLeds & 0x1f;

    // Lightbar RGB at base+44..46 (BT abs[46]/[47]/[48]), pre-multiplied by the
    // global brightness.
    out[base + 44] = clamp8(state.lightbar.r * brightness);
    out[base + 45] = clamp8(state.lightbar.g * brightness);
    out[base + 46] = clamp8(state.lightbar.b * brightness);
  }
  // When released, base+42..46 stay zero and are ignored (control bits cleared).
}

/**
 * Encode an {@link OutputState} into a wire report for the given transport.
 *
 * Bluetooth (verified on hardware): report id 0x31, 78 bytes, 2-byte header,
 * common block based at byte 2, CRC-32 over the first 74 bytes at [74..77].
 *
 * USB: report id 0x02, 48 bytes, common block based at byte 1, no CRC. This
 * mirrors the documented layout but has not yet been hardware-verified here.
 */
export function encodeOutputReport(
  state: OutputState,
  connection: ConnectionType,
): { reportId: number; data: Uint8Array } {
  if (connection === ConnectionType.Bluetooth) {
    const out = new Uint8Array(REPORT.bluetooth.length);
    out[0] = REPORT.bluetooth.reportId; // 0x31
    out[1] = 0x02; // BT sequence/header byte
    writeCommon(out, 2, state);
    const crc = dualsenseCrc32(out, REPORT.bluetooth.crcLength);
    out[74] = crc & 0xff;
    out[75] = (crc >> 8) & 0xff;
    out[76] = (crc >> 16) & 0xff;
    out[77] = (crc >>> 24) & 0xff;
    // WebHID/node-hid take the report id separately; strip the leading byte.
    return { reportId: REPORT.bluetooth.reportId, data: out.subarray(1) };
  }

  const out = new Uint8Array(REPORT.usb.length);
  // For USB the report id is delivered out-of-band; the payload starts at the
  // first feature flag.
  writeCommon(out, 0, state);
  return { reportId: REPORT.usb.reportId, data: out };
}
