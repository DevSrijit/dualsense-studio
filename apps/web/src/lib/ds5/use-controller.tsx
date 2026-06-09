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
import {
  addProfile,
  deleteProfile,
  getDefaultProfile,
  getProfilesServerSnapshot,
  getProfilesSnapshot,
  renameProfile,
  setDefaultProfile,
  setProfiles,
  subscribeProfiles,
  updateProfileData,
  type SavedProfile,
} from "./profiles-store";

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
  /** Apply a whole profile at once. */
  applyProfile: (next: Profile) => void;
  /** Convenience updater for nested sections. */
  update: <K extends keyof Profile>(key: K, value: Profile[K]) => void;

  // --- Saved profile library (localStorage, max 20, one default) ------------
  /** All saved profiles. */
  savedProfiles: SavedProfile[];
  /** Id of the profile auto-applied on connect (null if none). */
  defaultProfileId: string | null;
  /** Id of the profile most recently loaded into the live editor (null if none). */
  activeProfileId: string | null;
  /** Load a saved profile into the live editor (and onto the device). */
  applySavedProfile: (id: string) => void;
  /** Snapshot the current live profile as a new saved profile. */
  saveProfileAs: (name: string) => void;
  /** Overwrite a saved profile with the current live settings. */
  overwriteProfile: (id: string) => void;
  renameSavedProfile: (id: string, name: string) => void;
  deleteSavedProfile: (id: string) => void;
  setDefaultProfileId: (id: string) => void;
}

const ControllerContext = React.createContext<ControllerContextValue | null>(null);

/**
 * Read the battery exactly once, before any output writes begin. An active
 * WebHID input listener running *alongside* output writes stalls the lightbar /
 * player-LED writes on some macOS Bluetooth stacks, so we take a single reading
 * at connect (no writer running yet) and immediately unsubscribe. After this,
 * the Studio tab keeps no live input listener — that's what keeps the LEDs
 * reliable. Always resolves (null after a short timeout).
 */
function readBatteryOnce(transport: Transport): Promise<BatteryState | null> {
  return new Promise((resolve) => {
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
    setTimeout(() => finish(null), 400);
  });
}

export function ControllerProvider({ children }: { children: React.ReactNode }) {
  const [rawStatus, setStatus] = React.useState<ConnectionStatus>("idle");
  const [connectionType, setConnectionType] = React.useState<ConnectionType | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [profile, setProfile] = React.useState<Profile>(createDefaultProfile);
  const [battery, setBattery] = React.useState<BatteryState | null>(null);
  const [inputWanted, setInputWanted] = React.useState(false);
  // Saved-profile library, read from the localStorage-backed external store. The
  // server snapshot is the deterministic seed, so SSR and first paint agree and
  // React reconciles to the real library after hydration.
  const profilesState = React.useSyncExternalStore(
    subscribeProfiles,
    getProfilesSnapshot,
    getProfilesServerSnapshot,
  );
  const [activeProfileId, setActiveProfileId] = React.useState<string | null>(null);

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
  const attach = React.useCallback(async (device: HIDDevice) => {
    const transport = await WebHidTransport.open(device);
    transportRef.current = transport;

    // 1. Battery: a single reading taken before we start writing, so the input
    //    listener never overlaps an output write (which would stall the LEDs).
    const initialBattery = await readBatteryOnce(transport);
    if (initialBattery) setBattery(initialBattery);

    // 2. Auto-apply the default profile so connecting restores the saved setup.
    const def = getDefaultProfile(getProfilesSnapshot());
    const startProfile = def?.profile ?? profileRef.current;
    if (def) {
      setProfile(structuredClone(def.profile));
      setActiveProfileId(def.id);
    }

    // 3. Seed the controller with that profile, then start the write loop.
    const controller = new DualSenseController(transport, { keepAliveMs: 80 });
    controllerRef.current = controller;
    controller.update(buildOutputState(startProfile, hueRef.current));
    controller.start();
    setConnectionType(transport.connection);
    setError(null);
    setStatus("connected");
  }, []);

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

  // --- Saved-profile library actions (mutate the external store) ------------
  const applySavedProfile = React.useCallback((id: string) => {
    const saved = getProfilesSnapshot().profiles.find((p) => p.id === id);
    if (!saved) return;
    setProfile(structuredClone(saved.profile));
    setActiveProfileId(id);
  }, []);

  const saveProfileAs = React.useCallback((name: string) => {
    const prev = getProfilesSnapshot();
    const next = addProfile(prev, name, profileRef.current);
    if (next === prev) return; // at MAX_PROFILES — addProfile is a no-op
    setProfiles(next);
    // The freshly added profile is the last one; make it active.
    const created = next.profiles[next.profiles.length - 1];
    if (created) setActiveProfileId(created.id);
  }, []);

  const overwriteProfile = React.useCallback((id: string) => {
    setProfiles(updateProfileData(getProfilesSnapshot(), id, profileRef.current));
    setActiveProfileId(id);
  }, []);

  const renameSavedProfile = React.useCallback(
    (id: string, name: string) => setProfiles(renameProfile(getProfilesSnapshot(), id, name)),
    [],
  );

  const deleteSavedProfile = React.useCallback((id: string) => {
    setProfiles(deleteProfile(getProfilesSnapshot(), id));
    setActiveProfileId((cur) => (cur === id ? null : cur));
  }, []);

  const setDefaultProfileId = React.useCallback(
    (id: string) => setProfiles(setDefaultProfile(getProfilesSnapshot(), id)),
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
    savedProfiles: profilesState.profiles,
    defaultProfileId: profilesState.defaultId,
    activeProfileId,
    applySavedProfile,
    saveProfileAs,
    overwriteProfile,
    renameSavedProfile,
    deleteSavedProfile,
    setDefaultProfileId,
  };

  return <ControllerContext.Provider value={value}>{children}</ControllerContext.Provider>;
}

export function useController(): ControllerContextValue {
  const ctx = React.useContext(ControllerContext);
  if (!ctx) throw new Error("useController must be used within a ControllerProvider");
  return ctx;
}
