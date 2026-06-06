import { encodeOutputReport } from "./encode";
import { createDefaultOutputState } from "./defaults";
import type { Transport } from "./transport";
import type { OutputState } from "./types";

export interface ControllerOptions {
  /**
   * Keep-alive cadence in milliseconds. The rumble motors auto-time-out after
   * ~100ms of silence, so we re-send the current state on this interval. Set
   * to 0 to disable the heartbeat (send only on change).
   */
  keepAliveMs?: number;
  /** Scheduler hooks (overridable for tests). */
  scheduler?: {
    setInterval: (cb: () => void, ms: number) => unknown;
    clearInterval: (handle: unknown) => void;
  };
}

/**
 * High-level controller: owns the desired {@link OutputState}, sends it through
 * a {@link Transport}, and runs a keep-alive heartbeat so rumble/triggers stay
 * alive. The UI mutates state via {@link update} / {@link set}; the controller
 * coalesces and flushes.
 */
export class DualSenseController {
  private transport: Transport;
  private readonly keepAliveMs: number;
  private readonly scheduler: NonNullable<ControllerOptions["scheduler"]>;
  private heartbeat: unknown = null;
  private _state: OutputState;
  private sending = false;
  private dirty = false;
  private closed = false;
  private paused = false;

  constructor(transport: Transport, options: ControllerOptions = {}) {
    this.transport = transport;
    this.keepAliveMs = options.keepAliveMs ?? 80;
    this.scheduler = options.scheduler ?? {
      setInterval: (cb, ms) => setInterval(cb, ms),
      clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>),
    };
    this._state = createDefaultOutputState();
  }

  get state(): Readonly<OutputState> {
    return this._state;
  }

  get connection() {
    return this.transport.connection;
  }

  /** Start the keep-alive heartbeat and push the initial state. */
  start(): void {
    if (this.closed) throw new Error("controller is closed");
    void this.flush();
    if (this.keepAliveMs > 0 && this.heartbeat === null) {
      this.heartbeat = this.scheduler.setInterval(() => void this.flush(), this.keepAliveMs);
    }
  }

  /** Replace the entire output state. */
  set(state: OutputState): void {
    this._state = state;
    this.markDirty();
  }

  /** Shallow-merge a partial output state. */
  update(patch: Partial<OutputState>): void {
    this._state = { ...this._state, ...patch };
    this.markDirty();
  }

  private markDirty(): void {
    this.dirty = true;
    void this.flush();
  }

  /**
   * Temporarily stop writing (and the keep-alive heartbeat) without closing the
   * device — used while briefly probing input so reads don't contend with
   * writes. State changes are buffered and flushed on {@link resume}.
   */
  pause(): void {
    if (this.paused) return;
    this.paused = true;
    if (this.heartbeat !== null) {
      this.scheduler.clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
  }

  /** Resume writing: push the latest state and restart the heartbeat. */
  resume(): void {
    if (!this.paused || this.closed) return;
    this.paused = false;
    void this.flush();
    if (this.keepAliveMs > 0 && this.heartbeat === null) {
      this.heartbeat = this.scheduler.setInterval(() => void this.flush(), this.keepAliveMs);
    }
  }

  /** Send the current state now. Coalesces concurrent calls. */
  async flush(): Promise<void> {
    if (this.closed || this.sending || this.paused) return;
    this.sending = true;
    this.dirty = false;
    try {
      const { reportId, data } = encodeOutputReport(this._state, this.transport.connection);
      // Race the send against a timeout. Under heavy concurrent input-report
      // traffic a sendReport can occasionally hang; without this, `sending`
      // would stay true forever and the write loop (lightbar/LEDs/triggers)
      // would silently freeze. On timeout we drop this frame and let the
      // heartbeat retry.
      await Promise.race([this.transport.send(reportId, data), this.timeout(500)]);
    } catch {
      // Transient device blips happen (especially over BT); the heartbeat will
      // retry on the next tick. Swallow so we don't crash the render loop.
    } finally {
      this.sending = false;
      if (this.dirty) void this.flush();
    }
  }

  private timeout(ms: number): Promise<never> {
    return new Promise((_, reject) => setTimeout(() => reject(new Error("send timeout")), ms));
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    if (this.heartbeat !== null) {
      this.scheduler.clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
    await this.transport.close();
  }
}
