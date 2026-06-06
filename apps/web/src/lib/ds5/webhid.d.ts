/**
 * Minimal ambient declarations for the WebHID API surface we use. Keeps the app
 * typed without pulling experimental lib.dom definitions, and documents exactly
 * what we depend on.
 */
interface HIDDeviceFilter {
  vendorId?: number;
  productId?: number;
  usagePage?: number;
  usage?: number;
}

interface HIDDeviceRequestOptions {
  filters: HIDDeviceFilter[];
}

interface HIDConnectionEvent extends Event {
  readonly device: import("@ds5/protocol").HIDDevice;
}

interface HID extends EventTarget {
  requestDevice(options: HIDDeviceRequestOptions): Promise<import("@ds5/protocol").HIDDevice[]>;
  getDevices(): Promise<import("@ds5/protocol").HIDDevice[]>;
  addEventListener(
    type: "connect" | "disconnect",
    listener: (event: HIDConnectionEvent) => void,
  ): void;
  removeEventListener(
    type: "connect" | "disconnect",
    listener: (event: HIDConnectionEvent) => void,
  ): void;
}

interface Navigator {
  readonly hid?: HID;
}
