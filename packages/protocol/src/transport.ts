import { ConnectionType } from "./constants";

/**
 * A transport abstracts *how* report bytes reach the controller. The browser
 * uses {@link WebHidTransport} (WebHID); an Electron build will provide a
 * node-hid transport implementing this same interface, so nothing above the
 * transport layer changes between web and desktop.
 */
export interface Transport {
  readonly connection: ConnectionType;
  /** Send an output report. `data` excludes the report id. */
  send(reportId: number, data: Uint8Array): Promise<void>;
  /** Subscribe to raw input reports. Returns an unsubscribe function. */
  onInput(listener: (reportId: number, data: DataView) => void): () => void;
  close(): Promise<void>;
}

// --- Minimal WebHID type surface (avoids depending on lib.dom WebHID typings) -

interface HIDInputReportEvent extends Event {
  readonly reportId: number;
  readonly data: DataView;
}

interface HIDCollectionInfo {
  readonly outputReports?: ReadonlyArray<{ readonly reportId: number }>;
}

export interface HIDDevice extends EventTarget {
  readonly opened: boolean;
  readonly vendorId: number;
  readonly productId: number;
  readonly collections: ReadonlyArray<HIDCollectionInfo>;
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: BufferSource): Promise<void>;
}

/**
 * Infer the connection type from the device's declared output reports:
 * Bluetooth exposes output report id 0x31, USB exposes 0x02.
 */
export function detectConnection(device: HIDDevice): ConnectionType {
  for (const collection of device.collections) {
    for (const report of collection.outputReports ?? []) {
      if (report.reportId === 0x31) return ConnectionType.Bluetooth;
      if (report.reportId === 0x02) return ConnectionType.USB;
    }
  }
  // Default to Bluetooth: it's the verified path and the common wireless case.
  return ConnectionType.Bluetooth;
}

/** WebHID-backed transport for use in the browser (and Electron renderer). */
export class WebHidTransport implements Transport {
  readonly connection: ConnectionType;
  private readonly device: HIDDevice;

  constructor(device: HIDDevice, connection?: ConnectionType) {
    this.device = device;
    this.connection = connection ?? detectConnection(device);
  }

  static async open(device: HIDDevice): Promise<WebHidTransport> {
    if (!device.opened) await device.open();
    return new WebHidTransport(device);
  }

  async send(reportId: number, data: Uint8Array): Promise<void> {
    await this.device.sendReport(reportId, data as unknown as BufferSource);
  }

  onInput(listener: (reportId: number, data: DataView) => void): () => void {
    const handler = (event: Event) => {
      const e = event as HIDInputReportEvent;
      listener(e.reportId, e.data);
    };
    this.device.addEventListener("inputreport", handler);
    return () => this.device.removeEventListener("inputreport", handler);
  }

  async close(): Promise<void> {
    if (this.device.opened) await this.device.close();
  }
}
