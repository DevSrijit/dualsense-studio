/**
 * ============================================================================
 *  DualSense Showcase — every advanced feature we can drive over Bluetooth
 * ============================================================================
 *
 *  Run it:
 *      cd playground
 *      bun run showcase.ts                # runs the full curated show
 *      bun run showcase.ts rainbow forza  # run only specific scenes, in order
 *      bun run showcase.ts --list         # list all scene names
 *
 *  Stop it any time with Ctrl+C — it safely stops the motors and triggers and
 *  leaves the lightbar a soft green before exiting. No resistance left behind.
 *
 *  IMPORTANT: close DualSense M (or any other controller app) first — only one
 *  program can hold the HID device at a time, and the other app will fight us.
 *
 *  HONEST NOTE ON "HD HAPTICS":
 *  The DualSense's true voice-coil HD haptics (the Astro Bot magic) are streamed
 *  over the USB *audio* interface, NOT over Bluetooth HID. Over Bluetooth we get
 *  the rumble motors + adaptive-trigger actuators. They're good LRA actuators, so
 *  a well-choreographed sequence still feels great — but full PCM HD haptics will
 *  come later when we add USB support.
 *
 *  EVERYTHING you'd want to tweak is in the CONFIG block right below. Go wild.
 * ----------------------------------------------------------------------------
 */

import HID from "node-hid";

// ============================================================================
//  CONFIG  — edit me!
// ============================================================================
const CONFIG = {
  /** Scenes to run, in order, when you don't pass any on the command line. */
  scenes: [
    "bootup",
    "rainbow",
    "breathing",
    "playerLeds",
    "micLed",
    "rumbleTour",
    "triggerTour",
    "forza",
    "astroFinale",
  ],

  /** Global rumble scale 0..1 — turn down if it's too intense. */
  masterRumble: 1.0,

  /** Render/refresh rate. 60 is smooth; the motors need re-sending or they time out. */
  fps: 60,

  /** Your accent color (used by several scenes). */
  theme: { r: 0, g: 120, b: 255 },

  /** Multiply every scene's duration (1 = normal, 0.5 = twice as fast). */
  speed: 1.0,
};
// ============================================================================

// ---------------------------------------------------------------------------
//  CRC32 used by DualSense Bluetooth output reports.
//  (pydualsense "South-River" table; init 0xEADA2D49 == standard CRC32 already
//   seeded with the 0xA2 magic byte, computed over the first 74 bytes.)
// ---------------------------------------------------------------------------
const HASH: number[] = [0xd202ef8d,0xa505df1b,0x3c0c8ea1,0x4b0bbe37,0xd56f2b94,0xa2681b02,0x3b614ab8,0x4c667a2e,0xdcd967bf,0xabde5729,0x32d70693,0x45d03605,0xdbb4a3a6,0xacb39330,0x35bac28a,0x42bdf21c,0xcfb5ffe9,0xb8b2cf7f,0x21bb9ec5,0x56bcae53,0xc8d83bf0,0xbfdf0b66,0x26d65adc,0x51d16a4a,0xc16e77db,0xb669474d,0x2f6016f7,0x58672661,0xc603b3c2,0xb1048354,0x280dd2ee,0x5f0ae278,0xe96ccf45,0x9e6bffd3,0x0762ae69,0x70659eff,0xee010b5c,0x99063bca,0x000f6a70,0x77085ae6,0xe7b74777,0x90b077e1,0x09b9265b,0x7ebe16cd,0xe0da836e,0x97ddb3f8,0x0ed4e242,0x79d3d2d4,0xf4dbdf21,0x83dcefb7,0x1ad5be0d,0x6dd28e9b,0xf3b61b38,0x84b12bae,0x1db87a14,0x6abf4a82,0xfa005713,0x8d076785,0x140e363f,0x630906a9,0xfd6d930a,0x8a6aa39c,0x1363f226,0x6464c2b0,0xa4deae1d,0xd3d99e8b,0x4ad0cf31,0x3dd7ffa7,0xa3b36a04,0xd4b45a92,0x4dbd0b28,0x3aba3bbe,0xaa05262f,0xdd0216b9,0x440b4703,0x330c7795,0xad68e236,0xda6fd2a0,0x4366831a,0x3461b38c,0xb969be79,0xce6e8eef,0x5767df55,0x2060efc3,0xbe047a60,0xc9034af6,0x500a1b4c,0x270d2bda,0xb7b2364b,0xc0b506dd,0x59bc5767,0x2ebb67f1,0xb0dff252,0xc7d8c2c4,0x5ed1937e,0x29d6a3e8,0x9fb08ed5,0xe8b7be43,0x71beeff9,0x06b9df6f,0x98dd4acc,0xefda7a5a,0x76d32be0,0x01d41b76,0x916b06e7,0xe66c3671,0x7f6567cb,0x0862575d,0x9606c2fe,0xe101f268,0x7808a3d2,0x0f0f9344,0x82079eb1,0xf500ae27,0x6c09ff9d,0x1b0ecf0b,0x856a5aa8,0xf26d6a3e,0x6b643b84,0x1c630b12,0x8cdc1683,0xfbdb2615,0x62d277af,0x15d54739,0x8bb1d29a,0xfcb6e20c,0x65bfb3b6,0x12b88320,0x3fba6cad,0x48bd5c3b,0xd1b40d81,0xa6b33d17,0x38d7a8b4,0x4fd09822,0xd6d9c998,0xa1def90e,0x3161e49f,0x4666d409,0xdf6f85b3,0xa868b525,0x360c2086,0x410b1010,0xd80241aa,0xaf05713c,0x220d7cc9,0x550a4c5f,0xcc031de5,0xbb042d73,0x2560b8d0,0x52678846,0xcb6ed9fc,0xbc69e96a,0x2cd6f4fb,0x5bd1c46d,0xc2d895d7,0xb5dfa541,0x2bbb30e2,0x5cbc0074,0xc5b551ce,0xb2b26158,0x04d44c65,0x73d37cf3,0xeada2d49,0x9ddd1ddf,0x03b9887c,0x74beb8ea,0xedb7e950,0x9ab0d9c6,0x0a0fc457,0x7d08f4c1,0xe401a57b,0x930695ed,0x0d62004e,0x7a6530d8,0xe36c6162,0x946b51f4,0x19635c01,0x6e646c97,0xf76d3d2d,0x806a0dbb,0x1e0e9818,0x6909a88e,0xf000f934,0x8707c9a2,0x17b8d433,0x60bfe4a5,0xf9b6b51f,0x8eb18589,0x10d5102a,0x67d220bc,0xfedb7106,0x89dc4190,0x49662d3d,0x3e611dab,0xa7684c11,0xd06f7c87,0x4e0be924,0x390cd9b2,0xa0058808,0xd702b89e,0x47bda50f,0x30ba9599,0xa9b3c423,0xdeb4f4b5,0x40d06116,0x37d75180,0xaede003a,0xd9d930ac,0x54d13d59,0x23d60dcf,0xbadf5c75,0xcdd86ce3,0x53bcf940,0x24bbc9d6,0xbdb2986c,0xcab5a8fa,0x5a0ab56b,0x2d0d85fd,0xb404d447,0xc303e4d1,0x5d677172,0x2a6041e4,0xb369105e,0xc46e20c8,0x72080df5,0x050f3d63,0x9c066cd9,0xeb015c4f,0x7565c9ec,0x0262f97a,0x9b6ba8c0,0xec6c9856,0x7cd385c7,0x0bd4b551,0x92dde4eb,0xe5dad47d,0x7bbe41de,0x0cb97148,0x95b020f2,0xe2b71064,0x6fbf1d91,0x18b82d07,0x81b17cbd,0xf6b64c2b,0x68d2d988,0x1fd5e91e,0x86dcb8a4,0xf1db8832,0x616495a3,0x1663a535,0x8f6af48f,0xf86dc419,0x660951ba,0x110e612c,0x88073096,0xff000000];
const crc32 = (b: number[]): number => {
  let r = 0xeada2d49;
  for (let i = 0; i < 74; i++) r = (HASH[(r & 0xff) ^ (b[i] & 0xff)] ^ (r >>> 8)) >>> 0;
  return r >>> 0;
};

// ---------------------------------------------------------------------------
//  Adaptive-trigger effect builders (ported verbatim from Nielk1's
//  TriggerEffectGenerator, MIT licensed). Each returns { mode, params[10] }.
//  Positions are 0..9 (top→bottom of the trigger pull); strengths 0..8.
// ---------------------------------------------------------------------------
type TriggerEffect = { mode: number; params: number[] };
const MODE = { Off: 0x05, Feedback: 0x21, Weapon: 0x25, Vibration: 0x26, Bow: 0x22, Galloping: 0x23, Machine: 0x27 };
const pad = (a: number[]) => { while (a.length < 10) a.push(0); return a.slice(0, 10); };

const Trig = {
  off: (): TriggerEffect => ({ mode: MODE.Off, params: pad([]) }),

  /** Constant wall of resistance from `position` to the bottom. */
  feedback: (position: number, strength: number): TriggerEffect => {
    if (strength <= 0) return Trig.off();
    const force = (strength - 1) & 0x07;
    let forceZones = 0, activeZones = 0;
    for (let i = position; i < 10; i++) { forceZones |= force << (3 * i); activeZones |= 1 << i; }
    return { mode: MODE.Feedback, params: pad([activeZones & 0xff, (activeZones >> 8) & 0xff, forceZones & 0xff, (forceZones >> 8) & 0xff, (forceZones >> 16) & 0xff, (forceZones >>> 24) & 0xff]) };
  },

  /** Gun-trigger: resist from `start` to `end`, then give way (snap). */
  weapon: (start: number, end: number, strength: number): TriggerEffect => {
    if (strength <= 0) return Trig.off();
    const z = (1 << start) | (1 << end);
    return { mode: MODE.Weapon, params: pad([z & 0xff, (z >> 8) & 0xff, strength - 1]) };
  },

  /** Buzz/vibrate beyond `position` at amplitude (0..8) + frequency (Hz). */
  vibration: (position: number, amplitude: number, frequency: number): TriggerEffect => {
    if (amplitude <= 0 || frequency <= 0) return Trig.off();
    const amp = (amplitude - 1) & 0x07;
    let ampZones = 0, activeZones = 0;
    for (let i = position; i < 10; i++) { ampZones |= amp << (3 * i); activeZones |= 1 << i; }
    return { mode: MODE.Vibration, params: pad([activeZones & 0xff, (activeZones >> 8) & 0xff, ampZones & 0xff, (ampZones >> 8) & 0xff, (ampZones >> 16) & 0xff, (ampZones >>> 24) & 0xff, 0, 0, frequency]) };
  },

  /** Per-zone resistance — one strength (0..8) for each of the 10 zones. */
  multiFeedback: (strength: number[]): TriggerEffect => {
    if (!strength.some((s) => s > 0)) return Trig.off();
    let forceZones = 0, activeZones = 0;
    for (let i = 0; i < 10; i++) if (strength[i] > 0) { forceZones |= ((strength[i] - 1) & 0x07) << (3 * i); activeZones |= 1 << i; }
    return { mode: MODE.Feedback, params: pad([activeZones & 0xff, (activeZones >> 8) & 0xff, forceZones & 0xff, (forceZones >> 8) & 0xff, (forceZones >> 16) & 0xff, (forceZones >>> 24) & 0xff]) };
  },

  /** Resistance that ramps linearly from startStrength to endStrength. */
  slopeFeedback: (start: number, end: number, startStrength: number, endStrength: number): TriggerEffect => {
    const s = new Array(10).fill(0);
    const slope = (endStrength - startStrength) / (end - start);
    for (let i = start; i < 10; i++) s[i] = i <= end ? Math.round(startStrength + slope * (i - start)) : endStrength;
    return Trig.multiFeedback(s);
  },

  /** Weapon, but with a snap-back force that resets the trigger. */
  bow: (start: number, end: number, strength: number, snapForce: number): TriggerEffect => {
    if (!(end > 0 && strength > 0 && snapForce > 0)) return Trig.off();
    const z = (1 << start) | (1 << end);
    const fp = (((strength - 1) & 0x07) << 0) | (((snapForce - 1) & 0x07) << 3);
    return { mode: MODE.Bow, params: pad([z & 0xff, (z >> 8) & 0xff, fp & 0xff, (fp >> 8) & 0xff]) };
  },

  /** Rhythmic two-beat "galloping" oscillation (best at low frequency). */
  galloping: (start: number, end: number, firstFoot: number, secondFoot: number, frequency: number): TriggerEffect => {
    if (frequency <= 0) return Trig.off();
    const z = (1 << start) | (1 << end);
    const tr = ((secondFoot & 0x07) << 0) | ((firstFoot & 0x07) << 3);
    return { mode: MODE.Galloping, params: pad([z & 0xff, (z >> 8) & 0xff, tr & 0xff, frequency]) };
  },

  /** Vibration that oscillates between two amplitudes (engine/machine feel). */
  machine: (start: number, end: number, ampA: number, ampB: number, frequency: number, period: number): TriggerEffect => {
    if (frequency <= 0) return Trig.off();
    const z = (1 << start) | (1 << end);
    const sp = ((ampA & 0x07) << 0) | ((ampB & 0x07) << 3);
    return { mode: MODE.Machine, params: pad([z & 0xff, (z >> 8) & 0xff, sp & 0xff, frequency, period]) };
  },
};

// ---------------------------------------------------------------------------
//  The output report encoder (Bluetooth, 78 bytes) — verified on real hardware.
// ---------------------------------------------------------------------------
type OutState = {
  rumbleL: number; rumbleR: number;            // 0..255
  r: number; g: number; b: number;             // lightbar 0..255
  micLed: number;                              // 0 off, 1 on, 2 pulse
  playerLeds: number;                          // 5-bit mask (0..31)
  tL: TriggerEffect; tR: TriggerEffect;
};
function encode(s: OutState): number[] {
  const o = new Array(78).fill(0);
  o[0] = 0x31; o[1] = 0x02;                    // BT header
  o[2] = 0xff;                                 // flag0: rumble + trigger writes
  o[3] = 0x01 | 0x04 | 0x10;                   // flag1: mic led + lightbar + player leds
  o[4] = Math.round(s.rumbleR) & 0xff;         // right motor
  o[5] = Math.round(s.rumbleL) & 0xff;         // left motor
  o[10] = s.micLed & 0xff;                     // mic led
  o[12] = s.tR.mode; for (let i = 0; i < 10; i++) o[13 + i] = s.tR.params[i] & 0xff; // right trigger
  o[23] = s.tL.mode; for (let i = 0; i < 10; i++) o[24 + i] = s.tL.params[i] & 0xff; // left trigger
  o[40] = 0x02; o[41] = 0x02;                  // valid_flag2 + lightbar_setup = take over lightbar
  o[43] = s.playerLeds & 0x1f;                 // player leds
  o[46] = s.r & 0xff; o[47] = s.g & 0xff; o[48] = s.b & 0xff; // lightbar RGB
  const c = crc32(o);
  o[74] = c & 0xff; o[75] = (c >> 8) & 0xff; o[76] = (c >> 16) & 0xff; o[77] = (c >>> 24) & 0xff;
  return o;
}

// ---------------------------------------------------------------------------
//  Tiny engine: holds current state, flushes it to the controller at CONFIG.fps.
//  Scenes just mutate `ds.state`; the loop keeps the controller fed so motors
//  never time out and animations stay smooth.
// ---------------------------------------------------------------------------
class DualSense {
  state: OutState = { rumbleL: 0, rumbleR: 0, r: 0, g: 0, b: 0, micLed: 0, playerLeds: 0, tL: Trig.off(), tR: Trig.off() };
  private dev: HID.HID;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const info = HID.devices().find((d) => d.vendorId === 0x054c && d.productId === 0x0ce6);
    if (!info?.path) { console.error("\n❌ DualSense not found. Is it paired/connected? Is DualSense M closed?\n"); process.exit(1); }
    this.dev = new HID.HID(info.path);
  }
  start() { this.flush(); this.timer = setInterval(() => this.flush(), Math.round(1000 / CONFIG.fps)); }
  flush() { try { this.dev.write(encode(this.state)); } catch { /* device blip; keep going */ } }
  stop() { if (this.timer) clearInterval(this.timer); this.dev.close(); }

  // convenience setters ------------------------------------------------------
  light(r: number, g: number, b: number) { this.state.r = r; this.state.g = g; this.state.b = b; }
  rumble(l: number, r: number) { this.state.rumbleL = l * CONFIG.masterRumble; this.state.rumbleR = r * CONFIG.masterRumble; }
  triggerL(e: TriggerEffect) { this.state.tL = e; }
  triggerR(e: TriggerEffect) { this.state.tR = e; }
}

// ---------------------------------------------------------------------------
//  Helpers
// ---------------------------------------------------------------------------
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms * CONFIG.speed));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, lo = 0, hi = 255) => Math.max(lo, Math.min(hi, x));

/** Drive `fn(t)` with t going 0→1 across `ms`, one call per render frame. */
async function animate(ms: number, fn: (t: number) => void) {
  const frame = 1000 / CONFIG.fps;
  const frames = Math.max(1, Math.round((ms * CONFIG.speed) / (frame * CONFIG.speed)));
  for (let i = 0; i <= frames; i++) { fn(i / frames); await wait(frame); }
}

/** HSV (h 0..360, s/v 0..1) → [r,g,b] 0..255. Used for rainbows. */
function hsv(h: number, s: number, v: number): [number, number, number] {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0]; else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x]; else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

const say = (msg: string) => console.log(`\x1b[36m▸\x1b[0m ${msg}`);

// ---------------------------------------------------------------------------
//  SCENES — each is a self-contained moment. Add your own!
// ---------------------------------------------------------------------------
const SCENES: Record<string, (ds: DualSense) => Promise<void>> = {

  async bootup(ds) {
    say("Boot-up — lightbar fades in with a gentle power-on swell");
    ds.state.micLed = 2; // pulsing mic led
    await animate(1300, (t) => {
      ds.light(CONFIG.theme.r * t, CONFIG.theme.g * t, CONFIG.theme.b * t);
      ds.rumble(0, Math.sin(t * Math.PI) * 90);
    });
    ds.rumble(0, 0); ds.state.micLed = 0;
    await wait(300);
  },

  async rainbow(ds) {
    say("Rainbow — full-spectrum lightbar sweep");
    await animate(6000, (t) => { const [r, g, b] = hsv((t * 360 * 2) % 360, 1, 1); ds.light(r, g, b); });
  },

  async breathing(ds) {
    say("Breathing — your theme color, gently pulsing brightness");
    await animate(5000, (t) => {
      const v = 0.15 + 0.85 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 * 3));
      ds.light(CONFIG.theme.r * v, CONFIG.theme.g * v, CONFIG.theme.b * v);
    });
  },

  async playerLeds(ds) {
    say("Player LEDs — the 5 dots under the touchpad (sweep, bounce, blink)");
    ds.light(20, 20, 30);
    const patterns = [0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b01000, 0b00100, 0b00010]; // knight-rider
    for (let n = 0; n < 16; n++) { ds.state.playerLeds = patterns[n % patterns.length]; await wait(110); }
    for (let n = 0; n < 4; n++) { ds.state.playerLeds = 0b11111; await wait(150); ds.state.playerLeds = 0; await wait(150); }
    ds.state.playerLeds = 0b00100; // settle on "player 1"
    await wait(400);
  },

  async micLed(ds) {
    say("Mic LED — off → solid → pulsing");
    ds.light(CONFIG.theme.r, CONFIG.theme.g, CONFIG.theme.b);
    ds.state.micLed = 0; await wait(800);
    ds.state.micLed = 1; await wait(1200);     // solid
    ds.state.micLed = 2; await wait(2000);     // pulse
    ds.state.micLed = 0; await wait(400);
  },

  async rumbleTour(ds) {
    say("Rumble tour — feel each motor, swells, a heartbeat, rain texture, an engine rev");
    ds.light(255, 60, 0);

    say("  · left motor only (low-frequency, chunky)");
    await animate(1400, (t) => ds.rumble(Math.sin(t * Math.PI) * 200, 0));
    say("  · right motor only (high-frequency, fine)");
    await animate(1400, (t) => ds.rumble(0, Math.sin(t * Math.PI) * 200));

    say("  · both — slow swell up and down");
    await animate(2200, (t) => { const v = Math.sin(t * Math.PI) * 255; ds.rumble(v, v); });

    say("  · heartbeat");
    for (let n = 0; n < 5; n++) { ds.rumble(220, 160); await wait(90); ds.rumble(0, 0); await wait(120); ds.rumble(160, 110); await wait(80); ds.rumble(0, 0); await wait(550); }

    say("  · rain / static texture");
    await animate(2500, () => { const v = Math.random() < 0.5 ? Math.random() * 70 : 0; ds.rumble(v, v * 1.4); });
    ds.rumble(0, 0);

    say("  · engine rev");
    for (let rev = 0; rev < 3; rev++) { await animate(700, (t) => ds.rumble(t * 90, t * 230)); await animate(500, (t) => ds.rumble(90 * (1 - t), 230 * (1 - t))); }
    ds.rumble(0, 0);
    await wait(300);
  },

  async triggerTour(ds) {
    say("Adaptive-trigger tour — squeeze R2 after each prompt to feel it (~3s each)");
    ds.light(CONFIG.theme.r, CONFIG.theme.g, CONFIG.theme.b);
    const demos: [string, TriggerEffect][] = [
      ["Feedback — firm wall from the middle down", Trig.feedback(4, 6)],
      ["Weapon — resist then SNAP (gun trigger)", Trig.weapon(3, 7, 8)],
      ["Vibration — buzzes while held", Trig.vibration(2, 7, 35)],
      ["Bow — draw + snap-back", Trig.bow(2, 7, 6, 6)],
      ["Galloping — rhythmic two-beat", Trig.galloping(1, 8, 2, 5, 6)],
      ["Machine — oscillating engine pulse", Trig.machine(1, 9, 2, 7, 30, 3)],
      ["Slope — resistance ramps from light to heavy", Trig.slopeFeedback(1, 9, 1, 8)],
      ["Multi-zone — soft-hard-soft custom profile", Trig.multiFeedback([0, 0, 3, 5, 7, 8, 6, 3, 0, 0])],
    ];
    for (const [label, eff] of demos) { say(`  · R2: ${label}`); ds.triggerR(eff); await wait(3200); }
    ds.triggerR(Trig.off());
    await wait(300);
  },

  async forza(ds) {
    say("Forza Horizon feel — R2 throttle (rises like RPM), L2 brake resistance, lightbar = speed");
    // L2 = a firm brake with a bit of ABS-style buzz region near the bottom.
    ds.triggerL(Trig.slopeFeedback(1, 8, 2, 7));
    for (let lap = 0; lap < 2; lap++) {
      // accelerate: throttle vibration frequency climbs, right motor swells, color green→red
      await animate(3200, (t) => {
        const rpm = 18 + Math.round(t * 40);          // 18→58 Hz "engine"
        ds.triggerR(Trig.vibration(0, 5, rpm));
        ds.rumble(lerp(20, 90, t), lerp(40, 200, t));
        ds.light(lerp(0, 255, t), lerp(220, 40, t), 0); // green → red
      });
      // ease off / coast
      await animate(1400, (t) => {
        ds.triggerR(Trig.vibration(0, 4, 58 - Math.round(t * 35)));
        ds.rumble(90 * (1 - t), 200 * (1 - t));
        ds.light(lerp(255, 0, t), lerp(40, 220, t), 0);
      });
    }
    ds.triggerR(Trig.off()); ds.triggerL(Trig.off()); ds.rumble(0, 0);
    await wait(300);
  },

  async astroFinale(ds) {
    say("✨ Astro finale — lightbar, rumble and triggers choreographed together");

    say("  · 3… 2… 1… liftoff");
    ds.triggerL(Trig.feedback(0, 8)); ds.triggerR(Trig.feedback(0, 8)); // both triggers tense up
    await animate(1600, (t) => {
      const [r, g, b] = hsv(lerp(200, 60, t), 1, 1); // blue → warm
      ds.light(r, g, b);
      ds.rumble(t * 255, t * 255);
    });
    // burst
    ds.triggerL(Trig.off()); ds.triggerR(Trig.off());
    ds.light(255, 255, 255); ds.rumble(255, 255); await wait(180);

    say("  · drifting through stars");
    ds.rumble(0, 0);
    await animate(3500, (t) => {
      const [r, g, b] = hsv((t * 720) % 360, 0.8, 0.9);
      ds.light(r, g, b);
      if (Math.random() < 0.15) ds.rumble(0, Math.random() * 60); else ds.rumble(0, 0); // twinkle
    });

    say("  · touchdown thud");
    ds.light(0, 40, 120);
    ds.triggerL(Trig.weapon(2, 6, 8)); ds.triggerR(Trig.weapon(2, 6, 8));
    ds.rumble(255, 255); await wait(260);
    await animate(900, (t) => ds.rumble(255 * (1 - t), 255 * (1 - t)));
    ds.triggerL(Trig.off()); ds.triggerR(Trig.off());

    // settle to theme
    await animate(800, (t) => ds.light(CONFIG.theme.r * t, CONFIG.theme.g * t, CONFIG.theme.b * t));
    await wait(300);
  },
};

// ---------------------------------------------------------------------------
//  Runner
// ---------------------------------------------------------------------------
async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--list")) { console.log("Scenes:", Object.keys(SCENES).join(", ")); return; }

  const requested = args.filter((a) => !a.startsWith("-"));
  const toRun = (requested.length ? requested : CONFIG.scenes).filter((s) => {
    if (SCENES[s]) return true; console.warn(`(skipping unknown scene "${s}")`); return false;
  });

  const ds = new DualSense();
  ds.start();

  // Graceful exit: stop motors, restore the "play" default (L2 max resistance).
  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return; shuttingDown = true;
    say("Exiting — lightbar soft green, no resistance.");
    ds.rumble(0, 0); ds.triggerR(Trig.off()); ds.triggerL(Trig.off());
    ds.light(0, 255, 80); ds.flush();
    setTimeout(() => { ds.stop(); process.exit(0); }, 150);
  };
  process.on("SIGINT", shutdown);

  console.log(`\n🎮 DualSense showcase — running: ${toRun.join(" → ")}\n   (Ctrl+C any time to stop)\n`);
  for (const name of toRun) { await SCENES[name](ds); }

  shutdown();
}

main();
