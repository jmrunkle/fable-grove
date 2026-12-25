/* ==========================================================================
   Fable Grove — Multi-Reader Profile Store & Trail Recommendation
   Pure ES module (no top-level DOM side effects) for easy testing.
   ========================================================================== */

import {
  DEFAULT_PLAYBACK_SPEED,
  PLAYBACK_SPEEDS,
  STORAGE_KEYS,
} from "./config.js";

export const PROFILE_AVATARS = ["oak", "acorn", "lantern", "quill", "book", "pine"];

const DEFAULT_PROFILE_ID = "profile_default";
const DEFAULT_PROFILE_NAME = "Reader 1";
const MAX_PROFILE_NAME_LENGTH = 28;

function getStorage(explicitStorage) {
  if (explicitStorage !== undefined) return explicitStorage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function normalizeProgress(raw) {
  return {
    completed:
      raw && typeof raw.completed === "object" && raw.completed && !Array.isArray(raw.completed)
        ? { ...raw.completed }
        : {},
    matchUpBest: typeof raw?.matchUpBest === "number" && Number.isFinite(raw.matchUpBest)
      ? Math.max(0, Math.min(100, raw.matchUpBest))
      : 0,
  };
}

function normalizeSpeed(val) {
  const num = typeof val === "number" ? val : parseFloat(val);
  return PLAYBACK_SPEEDS.includes(num) ? num : DEFAULT_PLAYBACK_SPEED;
}

function sanitizeName(name) {
  const cleaned = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_PROFILE_NAME_LENGTH);
  return cleaned;
}

function sanitizeAvatar(avatar) {
  return PROFILE_AVATARS.includes(avatar) ? avatar : PROFILE_AVATARS[0];
}

function generateProfileId(store) {
  const existing = new Set((store?.profiles || []).map((p) => p.id));
  let id;
  do {
    const suffix = Math.random().toString(36).slice(2, 8);
    id = `profile_${Date.now().toString(36)}_${suffix}`;
  } while (existing.has(id));
  return id;
}

function normalizeProfile(raw, fallbackId = DEFAULT_PROFILE_ID) {
  const name = sanitizeName(raw?.name) || DEFAULT_PROFILE_NAME;
  return {
    id: typeof raw?.id === "string" && raw.id.trim() ? raw.id.trim() : fallbackId,
    name,
    avatar: sanitizeAvatar(raw?.avatar),
    createdAt: typeof raw?.createdAt === "string" && raw.createdAt ? raw.createdAt : new Date().toISOString(),
    progress: normalizeProgress(raw?.progress),
    playbackSpeed: normalizeSpeed(raw?.playbackSpeed),
  };
}

export function getActiveProfile(store) {
  if (!store || !Array.isArray(store.profiles) || store.profiles.length === 0) {
    return normalizeProfile({}, DEFAULT_PROFILE_ID);
  }
  return store.profiles.find((p) => p.id === store.activeProfileId) || store.profiles[0];
}

export function saveProfileStore(store, explicitStorage) {
  const storage = getStorage(explicitStorage);
  if (!storage || !store) return;

  const active = getActiveProfile(store);
  try {
    storage.setItem(STORAGE_KEYS.profiles, JSON.stringify(store));
    // Mirror active profile for backward compatibility with single-user storage keys
    storage.setItem(STORAGE_KEYS.progress, JSON.stringify(active.progress));
    storage.setItem(STORAGE_KEYS.speed, String(active.playbackSpeed));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

export function loadProfileStore(explicitStorage) {
  const storage = getStorage(explicitStorage);
  let parsed = null;

  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEYS.profiles);
      if (raw) parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }

  if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
    const profiles = parsed.profiles.map((p, idx) =>
      normalizeProfile(p, idx === 0 ? DEFAULT_PROFILE_ID : `profile_${idx + 1}`)
    );
    const activeExists = profiles.some((p) => p.id === parsed.activeProfileId);
    const store = {
      activeProfileId: activeExists ? parsed.activeProfileId : profiles[0].id,
      profiles,
    };
    return store;
  }

  // First-time migration from legacy single-user keys
  let legacyProgress = { completed: {}, matchUpBest: 0 };
  let legacySpeed = DEFAULT_PLAYBACK_SPEED;
  if (storage) {
    try {
      const rawProg = storage.getItem(STORAGE_KEYS.progress);
      if (rawProg) legacyProgress = normalizeProgress(JSON.parse(rawProg));
    } catch {
      legacyProgress = { completed: {}, matchUpBest: 0 };
    }
    try {
      const rawSpeed = storage.getItem(STORAGE_KEYS.speed);
      if (rawSpeed !== null) legacySpeed = normalizeSpeed(rawSpeed);
    } catch {
      legacySpeed = DEFAULT_PLAYBACK_SPEED;
    }
  }

  const defaultProfile = {
    id: DEFAULT_PROFILE_ID,
    name: DEFAULT_PROFILE_NAME,
    avatar: PROFILE_AVATARS[0],
    createdAt: new Date().toISOString(),
    progress: legacyProgress,
    playbackSpeed: legacySpeed,
  };

  const store = {
    activeProfileId: defaultProfile.id,
    profiles: [defaultProfile],
  };
  saveProfileStore(store, storage);
  return store;
}

export function switchProfile(store, profileId, explicitStorage) {
  const target = store.profiles.find((p) => p.id === profileId);
  if (!target) return getActiveProfile(store);
  store.activeProfileId = target.id;
  saveProfileStore(store, explicitStorage);
  return target;
}

export function createProfile(store, { name, avatar } = {}, explicitStorage) {
  const cleanName = sanitizeName(name);
  if (!cleanName) {
    throw new Error("Please enter a reader name.");
  }
  const profile = {
    id: generateProfileId(store),
    name: cleanName,
    avatar: sanitizeAvatar(avatar),
    createdAt: new Date().toISOString(),
    progress: { completed: {}, matchUpBest: 0 },
    playbackSpeed: DEFAULT_PLAYBACK_SPEED,
  };
  store.profiles.push(profile);
  store.activeProfileId = profile.id;
  saveProfileStore(store, explicitStorage);
  return profile;
}

export function updateProfile(store, profileId, { name, avatar } = {}, explicitStorage) {
  const target = store.profiles.find((p) => p.id === profileId);
  if (!target) return null;
  if (name !== undefined) {
    const cleanName = sanitizeName(name);
    if (!cleanName) {
      throw new Error("Reader name cannot be empty.");
    }
    target.name = cleanName;
  }
  if (avatar !== undefined) {
    target.avatar = sanitizeAvatar(avatar);
  }
  saveProfileStore(store, explicitStorage);
  return target;
}

export function deleteProfile(store, profileId, explicitStorage) {
  if (store.profiles.length <= 1) {
    throw new Error("At least one reader profile is required.");
  }
  const idx = store.profiles.findIndex((p) => p.id === profileId);
  if (idx === -1) return false;
  store.profiles.splice(idx, 1);
  if (store.activeProfileId === profileId) {
    store.activeProfileId = store.profiles[0].id;
  }
  saveProfileStore(store, explicitStorage);
  return true;
}

export function markProfileFableCompleted(store, fableId, score, total, explicitStorage) {
  const active = getActiveProfile(store);
  const prev = active.progress.completed[fableId];
  const bestScore = prev ? Math.max(prev.score || 0, score) : score;
  active.progress.completed[fableId] = {
    completedAt: new Date().toISOString(),
    score: bestScore,
    total,
  };
  saveProfileStore(store, explicitStorage);
  return active.progress.completed[fableId];
}

export function updateProfileMatchUpBest(store, score, total, explicitStorage) {
  const active = getActiveProfile(store);
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  if (pct > active.progress.matchUpBest) {
    active.progress.matchUpBest = pct;
    saveProfileStore(store, explicitStorage);
  }
  return active.progress.matchUpBest;
}

export function setProfilePlaybackSpeed(store, speed, explicitStorage) {
  if (!PLAYBACK_SPEEDS.includes(speed)) return false;
  const active = getActiveProfile(store);
  active.playbackSpeed = speed;
  saveProfileStore(store, explicitStorage);
  return true;
}

export function resetActiveProfileProgress(store, explicitStorage) {
  const active = getActiveProfile(store);
  active.progress = { completed: {}, matchUpBest: 0 };
  saveProfileStore(store, explicitStorage);
  return active.progress;
}

/**
 * Return the next uncompleted fable in ascending lesson order (`number`),
 * or `null` if every fable in the list is already completed.
 */
export function getNextRecommendedFable(fables, completedMap = {}) {
  if (!Array.isArray(fables) || fables.length === 0) return null;
  const sorted = [...fables].sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
  for (const fable of sorted) {
    if (fable && fable.id && !completedMap?.[fable.id]) {
      return fable;
    }
  }
  return null;
}
