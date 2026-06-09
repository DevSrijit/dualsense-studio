import { createDefaultProfile, type Profile } from "./profile";

/**
 * Local, on-device profile library. Profiles are stored in `localStorage` (no
 * data ever leaves the machine) and one is marked the *default* — it's applied
 * automatically the moment a controller connects. This is the closest we can
 * get to "saved on the controller": the DualSense exposes no HID-writable
 * settings storage, so we persist here and re-assert on every connect.
 */

export const MAX_PROFILES = 20;
const STORAGE_KEY = "ds5.profiles.v1";
/** Stable id for the seeded built-in profile (keeps SSR markup deterministic). */
const SEED_ID = "builtin-default";

export interface SavedProfile {
  id: string;
  name: string;
  profile: Profile;
  /** Epoch ms; 0 for the deterministic seed so SSR/CSR markup matches. */
  createdAt: number;
  updatedAt: number;
}

export interface ProfilesState {
  profiles: SavedProfile[];
  /** Id of the profile applied automatically on connect (null = none). */
  defaultId: string | null;
}

function now(): number {
  return typeof Date !== "undefined" ? Date.now() : 0;
}

function newId(): string {
  const c = typeof crypto !== "undefined" ? crypto : undefined;
  if (c?.randomUUID) return c.randomUUID();
  return `p-${now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}

/** Merge a stored (possibly older/partial) profile with current defaults. */
function normalizeProfile(input: unknown): Profile {
  const base = createDefaultProfile();
  if (!input || typeof input !== "object") return base;
  const p = input as Partial<Profile>;
  return {
    lightbar: { ...base.lightbar, ...(p.lightbar ?? {}) },
    micLed: p.micLed ?? base.micLed,
    playerLeds: { ...base.playerLeds, ...(p.playerLeds ?? {}) },
    rumble: { ...base.rumble, ...(p.rumble ?? {}) },
    triggerLeft: p.triggerLeft ?? base.triggerLeft,
    triggerRight: p.triggerRight ?? base.triggerRight,
    lockLighting: p.lockLighting !== false,
  };
}

/** The first-run library: a single editable "Default" profile, set as default. */
export function seedState(): ProfilesState {
  return {
    profiles: [
      { id: SEED_ID, name: "Default", profile: createDefaultProfile(), createdAt: 0, updatedAt: 0 },
    ],
    defaultId: SEED_ID,
  };
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && !!window.localStorage;
}

/** Read + validate the library. Returns the seed (without persisting) on SSR. */
export function loadProfiles(): ProfilesState {
  if (!isBrowser()) return seedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = seedState();
      persistProfiles(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<ProfilesState>;
    const profiles = Array.isArray(parsed.profiles)
      ? parsed.profiles
          .slice(0, MAX_PROFILES)
          .filter((p): p is SavedProfile => !!p && typeof p === "object" && typeof p.id === "string")
          .map((p) => ({
            id: p.id,
            name: typeof p.name === "string" && p.name.trim() ? p.name : "Untitled",
            profile: normalizeProfile(p.profile),
            createdAt: typeof p.createdAt === "number" ? p.createdAt : 0,
            updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : 0,
          }))
      : [];
    if (profiles.length === 0) {
      const seeded = seedState();
      persistProfiles(seeded);
      return seeded;
    }
    const defaultId =
      typeof parsed.defaultId === "string" && profiles.some((p) => p.id === parsed.defaultId)
        ? parsed.defaultId
        : profiles[0].id;
    return { profiles, defaultId };
  } catch {
    return seedState();
  }
}

export function persistProfiles(state: ProfilesState): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full / disabled — keep the in-memory state and carry on.
  }
}

// --- Pure transforms (the React layer persists the returned state) -----------

/** Add a new profile (a copy of `profile`). No-op past {@link MAX_PROFILES}. */
export function addProfile(state: ProfilesState, name: string, profile: Profile): ProfilesState {
  if (state.profiles.length >= MAX_PROFILES) return state;
  const ts = now();
  const entry: SavedProfile = {
    id: newId(),
    name: name.trim() || "Untitled",
    profile: structuredClone(profile),
    createdAt: ts,
    updatedAt: ts,
  };
  return {
    profiles: [...state.profiles, entry],
    // First profile in an empty library becomes the default automatically.
    defaultId: state.defaultId ?? entry.id,
  };
}

/** Overwrite a profile's stored settings with `profile`. */
export function updateProfileData(state: ProfilesState, id: string, profile: Profile): ProfilesState {
  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === id ? { ...p, profile: structuredClone(profile), updatedAt: now() } : p,
    ),
  };
}

export function renameProfile(state: ProfilesState, id: string, name: string): ProfilesState {
  const trimmed = name.trim();
  if (!trimmed) return state;
  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === id ? { ...p, name: trimmed, updatedAt: now() } : p,
    ),
  };
}

export function deleteProfile(state: ProfilesState, id: string): ProfilesState {
  const profiles = state.profiles.filter((p) => p.id !== id);
  let defaultId = state.defaultId === id ? null : state.defaultId;
  if (defaultId === null && profiles.length > 0) defaultId = profiles[0].id;
  return { profiles, defaultId };
}

export function setDefaultProfile(state: ProfilesState, id: string): ProfilesState {
  if (!state.profiles.some((p) => p.id === id)) return state;
  return { ...state, defaultId: id };
}

export function getDefaultProfile(state: ProfilesState): SavedProfile | null {
  return state.profiles.find((p) => p.id === state.defaultId) ?? state.profiles[0] ?? null;
}

// --- External store (for useSyncExternalStore — SSR-safe, no setState-in-effect)

let cached: ProfilesState | null = null;
const listeners = new Set<() => void>();
// One stable instance for SSR so the server snapshot reference never changes.
const SERVER_SNAPSHOT: ProfilesState = seedState();

/** Current library, loaded lazily from localStorage and cached by reference. */
export function getProfilesSnapshot(): ProfilesState {
  if (cached === null) cached = loadProfiles();
  return cached;
}

/** Stable seed used during SSR / before hydration. */
export function getProfilesServerSnapshot(): ProfilesState {
  return SERVER_SNAPSHOT;
}

export function subscribeProfiles(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

/** Replace the library, persist it, and notify subscribers. */
export function setProfiles(next: ProfilesState): void {
  cached = next;
  persistProfiles(next);
  listeners.forEach((l) => l());
}
