"use client";

import {
  ConnectionType,
  DualSenseController,
  DUALSENSE_PRODUCT_IDS,
  parseInputReport,
  SONY_VENDOR_ID,
  WebHidTransport,
  type BatteryState,
  type DualSenseInput,
  type HIDDevice,
  type Transport,
} from "@ds5/protocol";
import * as React from "react";
import { buildOutputState } from "./build-output";
import { createDefaultProfile, type Profile } from "./profile";

export type ConnectionStatus =
  | "unsupported"
  | "idle"
  | "connecting"
  | "connected"
  | "error";

interface ControllerContextValue {
  status: ConnectionStatus;
  connectionType: ConnectionType | null;
  error: string | null;
  profile: Profile;
  /** Battery state, updated from the input stream (null until known). */
  battery: BatteryState | null;
  /**
   * Read the latest full input snapshot (sticks, buttons, motion, touch). This
   * is a ref-getter so the input monitor can poll at 60fps without forcing the
   * whole app to re-render on every input report.
   */
  getInput: () => DualSenseInput | null;
  /**
   * Enable/disable reading the input stream. Reading input contends with our
   * output writes on some setups, so it's OFF by default and only turned on
   * while the Input monitor is open.
   */
  setInputMonitoring: (enabled: boolean) => void;
  /** True while the rainbow animation is actively driving the lightbar. */
  rainbowActive: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  setProfile: React.Dispatch<React.SetStateAction<Profile>>;
  /** Apply a whole profile at once (used by presets). */
  applyProfile: (next: Profile) => void;
  /** Convenience updater for nested sections. */
  update: <K extends keyof Profile>(key: K, value: Profile[K]) => void;
}

const ControllerContext = React.createContext<ControllerContextValue | null>(null);

export function ControllerProvider({ children }: { children: React.ReactNode }) {
  const [rawStatus, setStatus] = React.useState<ConnectionStatus>("idle");
  const [connectionType, setConnectionType] = React.useState<ConnectionType | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [profile, setProfile] = React.useState<Profile>(createDefaultProfile);
  const [battery, setBattery] = React.useState<BatteryState | null>(null);
  const [inputWanted, setInputWanted] = React.useState(false);

  // WebHID support is read via useSyncExternalStore so it's SSR-safe (false on
  // the server, real value after hydration) without a setState-in-effect.
  const emptySubscribe = React.useCallback(() => () => {}, []);
  const supported = React.useSyncExternalStore(
    emptySubscribe,
    () => typeof navigator !== "undefined" && !!navigator.hid,
    () => false,
  );
  const status: ConnectionStatus = supported ? rawStatus : "unsupported";

  const controllerRef = React.useRef<DualSenseController | null>(null);
  const transportRef = React.useRef<Transport | null>(null);
  const hueRef = React.useRef(0);
  const profileRef = React.useRef(profile);
  const inputRef = React.useRef<DualSenseInput | null>(null);

  const getInput = React.useCallback(() => inputRef.current, []);
  const setInputMonitoring = React.useCallback((enabled: boolean) => setInputWanted(enabled), []);

  // Briefly read the battery without keeping a sustained input listener (which
  // contends with output writes). We pause the write loop, grab a single input
  // report, parse the battery, then resume — typically a sub-frame interruption.
  const probeBattery = React.useCallback(async () => {
    const transport = transportRef.current;
    const controller = controllerRef.current;
    if (!transport || !controller) return;
    controller.pause();
    try {
      const battery = await new Promise<BatteryState | null>((resolve) => {
        let settled = false;
        const finish = (value: BatteryState | null) => {
          if (settled) return;
          settled = true;
          unsub();
          resolve(value);
        };
        const unsub = transport.onInput((_reportId, data) => {
          const input = parseInputReport(transport.connection, data);
          if (input?.battery) finish(input.battery);
        });
        setTimeout(() => finish(null), 500);
      });
      if (battery) setBattery(battery);
    } finally {
      controller.resume();
    }
  }, []);

  // Keep the latest profile in a ref for the rAF / keep-alive paths, synced
  // after each commit (not during render).
  React.useEffect(() => {
    profileRef.current = profile;
  });

  const pushState = React.useCallback(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    controller.update(buildOutputState(profileRef.current, hueRef.current));
  }, []);

  // Whenever the profile changes (and we're connected), push it to the device.
  React.useEffect(() => {
    if (status === "connected") {
      controllerRef.current?.update(buildOutputState(profile, hueRef.current));
    }
  }, [profile, status]);

  // Rainbow animation loop — drives the lightbar directly at ~60fps.
  const rainbowActive = status === "connected" && profile.lightbar.mode === "rainbow";
  React.useEffect(() => {
    if (!rainbowActive) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      // speed 0..1 → 20..220 degrees/sec
      const degPerSec = 20 + profileRef.current.lightbar.speed * 200;
      hueRef.current = (hueRef.current + degPerSec * dt) % 360;
      pushState();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rainbowActive, pushState]);

  // Open a chosen/known device and start driving it. Shared by the manual
  // connect (with the browser chooser) and the silent auto-reconnect.
  const attach = React.useCallback(
    async (device: HIDDevice) => {
      const transport = await WebHidTransport.open(device);
      const controller = new DualSenseController(transport, { keepAliveMs: 80 });
      controllerRef.current = controller;
      transportRef.current = transport;
      controller.start();
      setConnectionType(transport.connection);
      setError(null);
      setStatus("connected");
      pushState();
    },
    [pushState],
  );

  const connect = React.useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.hid) {
      setStatus("unsupported");
      return;
    }
    setError(null);
    setStatus("connecting");
    try {
      const devices = await navigator.hid.requestDevice({
        filters: DUALSENSE_PRODUCT_IDS.map((productId) => ({
          vendorId: SONY_VENDOR_ID,
          productId,
        })),
      });
      const device = devices[0];
      if (!device) {
        // User dismissed the chooser without picking a device.
        setStatus((s) => (s === "connecting" ? "idle" : s));
        return;
      }
      await attach(device);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to connect to the controller.");
      setStatus("error");
    }
  }, [attach]);

  // Silently reconnect to a DualSense the user has already authorized — no
  // chooser. Runs on load and whenever a known controller powers on.
  const autoConnect = React.useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.hid) return;
    if (controllerRef.current) return;
    try {
      const devices = await navigator.hid.getDevices();
      const device = devices.find(
        (d) =>
          d.vendorId === SONY_VENDOR_ID &&
          (DUALSENSE_PRODUCT_IDS as readonly number[]).includes(d.productId),
      );
      if (device) await attach(device);
    } catch {
      // Device may be authorized but not currently reachable; ignore.
    }
  }, [attach]);

  // Read the input stream ONLY while wanted (the Input monitor is open). The
  // active input listener contends with our output writes on some setups, so
  // keeping it off during normal use is what keeps the lightbar/LEDs reliable.
  // The snapshot lands in a ref (polled via rAF by consumers); only the rarely
  // changing battery is pushed to React state.
  React.useEffect(() => {
    const transport = transportRef.current;
    if (status !== "connected" || !inputWanted || !transport) return;
    const unsub = transport.onInput((_reportId, data) => {
      const input = parseInputReport(transport.connection, data);
      if (!input) return;
      inputRef.current = input;
      if (input.battery) {
        setBattery((prev) =>
          prev &&
          prev.percent === input.battery!.percent &&
          prev.charging === input.battery!.charging &&
          prev.full === input.battery!.full
            ? prev
            : input.battery,
        );
      }
    });
    return () => {
      unsub();
      inputRef.current = null;
    };
  }, [status, inputWanted]);

  // While connected on the Studio tab (input listener off), refresh the battery
  // with a brief probe — once on connect, then occasionally. When the Input
  // monitor is open, the continuous listener above already keeps battery fresh.
  React.useEffect(() => {
    if (status !== "connected" || inputWanted) return;
    const initial = setTimeout(() => void probeBattery(), 250);
    const interval = setInterval(() => void probeBattery(), 60_000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [status, inputWanted, probeBattery]);

  const disconnect = React.useCallback(async () => {
    const controller = controllerRef.current;
    controllerRef.current = null;
    transportRef.current = null;
    inputRef.current = null;
    setBattery(null);
    setConnectionType(null);
    setStatus("idle");
    // Intentionally NO reset: the lightbar, player/mic LEDs and trigger effects
    // are latched by the controller firmware, so the user's last settings stay
    // on the device after we release it. Only rumble (which auto-times-out) is
    // stopped — releasing the device naturally ends the keep-alive.
    if (controller) await controller.close();
  }, []);

  // Auto-reconnect to an already-authorized controller on load, and react to
  // physical unplug / Bluetooth drop or a known controller powering on.
  React.useEffect(() => {
    const hid = typeof navigator !== "undefined" ? navigator.hid : undefined;
    if (!hid) return;
    // Defer the initial attempt out of the effect body (it ends in setState).
    const initial = setTimeout(() => void autoConnect(), 0);
    const onConnect = () => void autoConnect();
    const onDisconnect = () => {
      if (controllerRef.current) {
        controllerRef.current = null;
        transportRef.current = null;
        inputRef.current = null;
        setBattery(null);
        setConnectionType(null);
        setStatus("idle");
      }
    };
    hid.addEventListener("connect", onConnect);
    hid.addEventListener("disconnect", onDisconnect);
    return () => {
      clearTimeout(initial);
      hid.removeEventListener("connect", onConnect);
      hid.removeEventListener("disconnect", onDisconnect);
    };
  }, [autoConnect]);

  // When the tab is hidden/closed, stop rumble cleanly but leave the LEDs and
  // trigger effects latched on the controller so they persist after we're gone.
  React.useEffect(() => {
    const onHide = () => controllerRef.current?.update({ rumbleLeft: 0, rumbleRight: 0 });
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  // Tear down on unmount.
  React.useEffect(() => {
    return () => {
      void controllerRef.current?.close();
      controllerRef.current = null;
    };
  }, []);

  const applyProfile = React.useCallback((next: Profile) => setProfile(next), []);
  const update = React.useCallback(
    <K extends keyof Profile>(key: K, value: Profile[K]) =>
      setProfile((p) => ({ ...p, [key]: value })),
    [],
  );

  const value: ControllerContextValue = {
    status,
    connectionType,
    error,
    profile,
    battery,
    getInput,
    setInputMonitoring,
    rainbowActive,
    connect,
    disconnect,
    setProfile,
    applyProfile,
    update,
  };

  return <ControllerContext.Provider value={value}>{children}</ControllerContext.Provider>;
}

export function useController(): ControllerContextValue {
  const ctx = React.useContext(ControllerContext);
  if (!ctx) throw new Error("useController must be used within a ControllerProvider");
  return ctx;
}
