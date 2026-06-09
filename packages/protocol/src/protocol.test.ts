import { test, expect } from "bun:test";
import { dualsenseCrc32 } from "./crc";
import { encodeOutputReport } from "./encode";
import { createDefaultOutputState } from "./defaults";
import { ConnectionType } from "./constants";
import { feedback, off, weapon } from "./triggers";

test("CRC is deterministic and uses the verified seed", () => {
  // Golden value over a zero-filled 74-byte buffer with the verified
  // South-River table + 0xEADA2D49 seed. Locks the table against accidental
  // regeneration (the standard reflected table produces a different value and
  // the controller rejects it).
  const zeros = new Uint8Array(74);
  expect(dualsenseCrc32(zeros, 74)).toBe(0x0eaa90a9);
});

test("Bluetooth report has correct framing and verified offsets", () => {
  const state = createDefaultOutputState();
  state.lightbar = { r: 10, g: 200, b: 80 };
  state.rumbleLeft = 111;
  state.rumbleRight = 222;
  state.triggerRight = feedback(4, 6);
  state.triggerLeft = off();
  state.playerLeds = 0b10101;

  const { reportId, data } = encodeOutputReport(state, ConnectionType.Bluetooth);
  // node-hid / WebHID take the report id separately, so `data` is 77 bytes
  // (the 78-byte buffer minus the leading 0x31).
  expect(reportId).toBe(0x31);
  expect(data.length).toBe(77);

  // Reconstruct the full 78-byte buffer to check absolute offsets from the memo.
  const full = new Uint8Array(78);
  full[0] = 0x31;
  full.set(data, 1);

  expect(full[0]).toBe(0x31); // report id
  expect(full[1]).toBe(0x02); // BT header
  expect(full[2]).toBe(0xff); // flag0
  expect(full[4]).toBe(222); // right motor
  expect(full[5]).toBe(111); // left motor
  expect(full[12]).toBe(0x21); // R2 mode = Feedback
  expect(full[23]).toBe(0x05); // L2 mode = Off
  expect(full[40]).toBe(0x03); // valid_flag2: player-LED brightness + lightbar
  expect(full[3]).toBe(0x57); // valid_flag1
  expect(full[41]).toBe(0x00); // lightbar_setup: keep light on
  expect(full[45]).toBe(0b10101); // player_leds mask (Linux hid-playstation offset)
  expect(full[46]).toBe(10); // R
  expect(full[47]).toBe(200); // G
  expect(full[48]).toBe(80); // B

  // CRC over the first 74 bytes, little-endian at [74..77].
  const crc = dualsenseCrc32(full, 74);
  expect(full[74]).toBe(crc & 0xff);
  expect(full[75]).toBe((crc >> 8) & 0xff);
  expect(full[76]).toBe((crc >> 16) & 0xff);
  expect(full[77]).toBe((crc >>> 24) & 0xff);
});

test("unlocked (released) lighting clears the LED-control flags and bytes", () => {
  const state = createDefaultOutputState();
  state.lightbar = { r: 10, g: 200, b: 80 };
  state.playerLeds = 0b10101;
  state.micLed = 1;
  state.lockLighting = false; // hand the LEDs back to the game
  state.rumbleLeft = 111;
  state.triggerRight = feedback(4, 6);

  const { data } = encodeOutputReport(state, ConnectionType.Bluetooth);
  const full = new Uint8Array(78);
  full[0] = 0x31;
  full.set(data, 1);

  // RELEASE_LEDS only; lightbar/player/mic control bits cleared.
  expect(full[3]).toBe(0x08); // valid_flag1 = RELEASE_LEDS
  expect(full[40]).toBe(0x00); // valid_flag2 cleared
  expect(full[8]).toBe(0x00); // mic LED not asserted
  expect(full[45]).toBe(0x00); // player mask not asserted
  expect(full[46]).toBe(0x00); // R not asserted
  expect(full[47]).toBe(0x00); // G
  expect(full[48]).toBe(0x00); // B

  // Triggers and rumble are independent of the lock and still applied.
  expect(full[2]).toBe(0xff); // flag0 unchanged
  expect(full[5]).toBe(111); // left motor
  expect(full[12]).toBe(0x21); // R2 mode = Feedback
});

test("brightness scales the lightbar channels", () => {
  const state = createDefaultOutputState();
  state.lightbar = { r: 200, g: 100, b: 50 };
  state.brightness = 0.5;
  const { data } = encodeOutputReport(state, ConnectionType.Bluetooth);
  const full = new Uint8Array(78);
  full.set(data, 1);
  expect(full[46]).toBe(100);
  expect(full[47]).toBe(50);
  expect(full[48]).toBe(25);
});

test("weapon trigger sets the correct mode byte", () => {
  const state = createDefaultOutputState();
  state.triggerRight = weapon(3, 7, 8);
  const { data } = encodeOutputReport(state, ConnectionType.Bluetooth);
  const full = new Uint8Array(78);
  full.set(data, 1);
  expect(full[12]).toBe(0x25);
});
