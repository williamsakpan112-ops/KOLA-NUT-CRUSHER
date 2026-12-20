/**
 * Crystal Frontier — Versioned SaveManager (v1.0 LocalStorage, Cloud-Ready)
 * Persists player progress behind a pluggable storage adapter so LocalStorage
 * powers v1.0 while keeping the architecture ready for future cloud sync.
 *
 * Features:
 *   - Explicit schema versioning & step-by-step migration registry (v0/v1 -> v2)
 *   - Saves current world/level, unlocked worlds & levels, completed levels,
 *     earned stars, best scores, coins, fragments, rewards, achievements & settings
 *   - Safe handling of missing, blocked, quota-exceeded, or corrupted saves
 *   - Backs up unreadable raw payloads before recovering to clean defaults
 *   - Manual JSON export/import backup envelope for device-to-device portability
 */

import { clampVolume, AUDIO_DEFAULTS } from '../audio/audioProfiles.js';
import { DEFAULT_BOOSTERS, GAME_CONFIG } from '../data/config.js';
import { getLevelsForWorld } from '../data/levels.js';
import { WORLDS } from '../data/worlds.js';
import {
  PERFORMANCE_MODES,
  detectLowPowerDevice,
  normalizePerformanceMode,
} from './PerformanceProfile.js';
import {
  STORAGE_ERROR_CODES,
  ensureStorageAdapter,
} from './SaveStorageAdapter.js';

const EXPORT_MAGIC = 'crystal-frontier-save';

function generateClientId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return `cf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function defaultPerformanceMode() {
  return detectLowPowerDevice() ? PERFORMANCE_MODES.LOW : PERFORMANCE_MODES.BALANCED;
}

export function createDefaultPlayerData() {
  return {
    version: GAME_CONFIG.saveVersion,
    updatedAt: nowIso(),
    clientId: generateClientId(),
    username: 'Player',
    coins: 100,
    fragments: 12,
    fragmentProgress: 0,
    currentWorld: 1,
    currentLevel: 1,
    unlockedWorlds: [1],
    unlockedLevels: [1],
    completedLevels: [],
    bestScores: {},
    levelStars: {},
    stars: 0,
    boosters: { ...DEFAULT_BOOSTERS },
    settings: {
      sound: true,
      music: true,
      soundVolume: AUDIO_DEFAULTS.soundVolume,
      musicVolume: AUDIO_DEFAULTS.musicVolume,
      reducedMotion: false,
      performanceMode: defaultPerformanceMode(),
    },
    achievements: [],
    claimedAchievements: [],
    stats: {
      totalCleared: 0,
      maxCascade: 0,
      spiritsRescued: 0,
      dailyCompleted: 0,
      victories: 0,
    },
    daily: {
      lastCompletedDate: null,
      streak: 0,
      bestStreak: 0,
      totalCompleted: 0,
    },
    weeklyEvent: {
      weekKey: null,
      progress: 0,
      claimedTiers: [],
    },
    cosmetics: {
      owned: ['emerald_mantle'],
      equipped: 'emerald_mantle',
    },
    decor: {
      owned: [],
      displayed: [],
    },
    claimedRewards: {
      levelFirstClear: [],
      levelThreeStar: [],
      worldMilestones: [],
    },
  };
}

function uniqueStringArray(value, fallback = []) {
  if (!Array.isArray(value)) return [...fallback];
  return Array.from(new Set(value.filter((item) => typeof item === 'string' && item.trim().length > 0)));
}

function uniqueIntArray(value, fallback = [], max = Infinity) {
  if (!Array.isArray(value)) return [...fallback];
  return Array.from(
    new Set(value.filter((item) => Number.isInteger(item) && item >= 1 && item <= max))
  ).sort((a, b) => a - b);
}

function sanitizeScoreMap(raw) {
  const result = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  for (const [key, value] of Object.entries(raw)) {
    const levelNum = Number(key);
    if (Number.isInteger(levelNum) && levelNum >= 1 && Number.isFinite(value) && value >= 0) {
      result[levelNum] = Math.floor(value);
    }
  }
  return result;
}

function sanitizeStarsMap(raw) {
  const result = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  for (const [key, value] of Object.entries(raw)) {
    const levelNum = Number(key);
    if (Number.isInteger(levelNum) && levelNum >= 1 && Number.isFinite(value) && value >= 0) {
      result[levelNum] = Math.max(0, Math.min(3, Math.floor(value)));
    }
  }
  return result;
}

function computeUnlockedWorldsFromProgress(completedLevels, levelStars, explicitWorlds = []) {
  const unlocked = new Set([1]);
  const completedSet = new Set(Array.isArray(completedLevels) ? completedLevels : []);

  for (const wId of explicitWorlds) {
    if (Number.isInteger(wId) && wId >= 1 && wId <= WORLDS.length) {
      unlocked.add(wId);
    }
  }

  for (const world of WORLDS) {
    const req = world.unlockRequirement;
    if (!req || !req.previousWorldId) {
      unlocked.add(world.id);
      continue;
    }
    const prevLevels = getLevelsForWorld(req.previousWorldId);
    let count = 0;
    let stars = 0;
    for (const lvl of prevLevels) {
      if (completedSet.has(lvl.levelNumber)) count += 1;
      stars += levelStars[lvl.levelNumber] ?? 0;
    }
    if (count >= (req.minCompletedLevels ?? 0) && stars >= (req.minStars ?? 0)) {
      unlocked.add(world.id);
    }
  }

  return Array.from(unlocked).sort((a, b) => a - b);
}

/**
 * Ordered migration registry. Every function receives a mutable shallow clone
 * of the save object at version `fromVersion` and advances it to `fromVersion + 1`.
 */
const SAVE_MIGRATIONS = Object.freeze({
  // Legacy unversioned saves -> v1
  0: (draft) => ({
    ...draft,
    version: 1,
    settings: {
      sound: draft.settings?.sound ?? true,
      music: draft.settings?.music ?? true,
      soundVolume: draft.settings?.soundVolume ?? AUDIO_DEFAULTS.soundVolume,
      musicVolume: draft.settings?.musicVolume ?? AUDIO_DEFAULTS.musicVolume,
      reducedMotion: draft.settings?.reducedMotion ?? false,
    },
  }),
  // v1 -> v2: explicit unlockedWorlds, updatedAt, clientId, performanceMode, strict reward maps
  1: (draft) => {
    const levelStars = sanitizeStarsMap(draft.levelStars);
    const completed = uniqueIntArray(draft.completedLevels, []);
    const unlockedWorlds = computeUnlockedWorldsFromProgress(
      completed,
      levelStars,
      Array.isArray(draft.unlockedWorlds) ? draft.unlockedWorlds : []
    );
    return {
      ...draft,
      version: 2,
      updatedAt: typeof draft.updatedAt === 'string' ? draft.updatedAt : nowIso(),
      clientId: typeof draft.clientId === 'string' && draft.clientId ? draft.clientId : generateClientId(),
      unlockedWorlds,
      settings: {
        ...(draft.settings && typeof draft.settings === 'object' ? draft.settings : {}),
        performanceMode: normalizePerformanceMode(
          draft.settings?.performanceMode,
          defaultPerformanceMode()
        ),
      },
    };
  },
});

/**
 * Migrates any raw save object up to GAME_CONFIG.saveVersion.
 * Returns `{ data, migratedFrom }`.
 */
export function migrateSaveData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { data: null, migratedFrom: null };
  }

  const startVersion =
    Number.isInteger(raw.version) && raw.version >= 0 ? raw.version : 0;
  let current = { ...raw };
  let ver = startVersion;
  let migratedFrom = null;

  while (ver < GAME_CONFIG.saveVersion) {
    const migrate = SAVE_MIGRATIONS[ver];
    if (typeof migrate !== 'function') break;
    current = migrate(current);
    migratedFrom = startVersion;
    ver += 1;
  }

  return { data: current, migratedFrom };
}

export function sanitizePlayerData(raw) {
  const defaults = createDefaultPlayerData();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }

  const unlocked = uniqueIntArray(raw.unlockedLevels, defaults.unlockedLevels);
  const completed = uniqueIntArray(raw.completedLevels, defaults.completedLevels);
  const bestScores = sanitizeScoreMap(raw.bestScores);
  const levelStars = sanitizeStarsMap(raw.levelStars);

  const computedStars = Object.values(levelStars).reduce((sum, val) => sum + val, 0);
  const stars =
    Object.keys(levelStars).length > 0
      ? computedStars
      : Number.isInteger(raw.stars) && raw.stars >= 0
      ? raw.stars
      : defaults.stars;

  const unlockedWorlds = computeUnlockedWorldsFromProgress(
    completed,
    levelStars,
    uniqueIntArray(raw.unlockedWorlds, defaults.unlockedWorlds, WORLDS.length)
  );

  const boosters = { ...DEFAULT_BOOSTERS };
  if (raw.boosters && typeof raw.boosters === 'object') {
    for (const key of Object.keys(DEFAULT_BOOSTERS)) {
      const value = raw.boosters[key];
      if (Number.isInteger(value) && value >= 0) {
        boosters[key] = value;
      }
    }
  }

  const settings = {
    sound: typeof raw.settings?.sound === 'boolean' ? raw.settings.sound : defaults.settings.sound,
    music: typeof raw.settings?.music === 'boolean' ? raw.settings.music : defaults.settings.music,
    soundVolume: clampVolume(raw.settings?.soundVolume, AUDIO_DEFAULTS.soundVolume),
    musicVolume: clampVolume(raw.settings?.musicVolume, AUDIO_DEFAULTS.musicVolume),
    reducedMotion:
      typeof raw.settings?.reducedMotion === 'boolean'
        ? raw.settings.reducedMotion
        : defaults.settings.reducedMotion,
    performanceMode: normalizePerformanceMode(
      raw.settings?.performanceMode,
      defaults.settings.performanceMode
    ),
  };

  const stats = {
    totalCleared: Number.isFinite(raw.stats?.totalCleared) && raw.stats.totalCleared >= 0 ? Math.floor(raw.stats.totalCleared) : 0,
    maxCascade: Number.isFinite(raw.stats?.maxCascade) && raw.stats.maxCascade >= 0 ? Math.floor(raw.stats.maxCascade) : 0,
    spiritsRescued: Number.isFinite(raw.stats?.spiritsRescued) && raw.stats.spiritsRescued >= 0 ? Math.floor(raw.stats.spiritsRescued) : 0,
    dailyCompleted: Number.isFinite(raw.stats?.dailyCompleted) && raw.stats.dailyCompleted >= 0 ? Math.floor(raw.stats.dailyCompleted) : 0,
    victories: Number.isFinite(raw.stats?.victories) && raw.stats.victories >= 0 ? Math.floor(raw.stats.victories) : 0,
  };

  const daily = {
    lastCompletedDate: typeof raw.daily?.lastCompletedDate === 'string' ? raw.daily.lastCompletedDate : null,
    streak: Number.isInteger(raw.daily?.streak) && raw.daily.streak >= 0 ? raw.daily.streak : 0,
    bestStreak: Number.isInteger(raw.daily?.bestStreak) && raw.daily.bestStreak >= 0 ? raw.daily.bestStreak : 0,
    totalCompleted:
      Number.isInteger(raw.daily?.totalCompleted) && raw.daily.totalCompleted >= 0
        ? raw.daily.totalCompleted
        : stats.dailyCompleted,
  };

  const weeklyEvent = {
    weekKey: typeof raw.weeklyEvent?.weekKey === 'string' ? raw.weeklyEvent.weekKey : null,
    progress: Number.isFinite(raw.weeklyEvent?.progress) && raw.weeklyEvent.progress >= 0 ? Math.floor(raw.weeklyEvent.progress) : 0,
    claimedTiers: uniqueIntArray(raw.weeklyEvent?.claimedTiers, []),
  };

  const ownedCosmetics = uniqueStringArray(raw.cosmetics?.owned, defaults.cosmetics.owned);
  if (!ownedCosmetics.includes('emerald_mantle')) {
    ownedCosmetics.unshift('emerald_mantle');
  }
  const equippedCosmetic =
    typeof raw.cosmetics?.equipped === 'string' && ownedCosmetics.includes(raw.cosmetics.equipped)
      ? raw.cosmetics.equipped
      : 'emerald_mantle';

  const ownedDecor = uniqueStringArray(raw.decor?.owned, []);
  const displayedDecor = uniqueStringArray(raw.decor?.displayed, []).filter((id) => ownedDecor.includes(id));

  const claimedRewards = {
    levelFirstClear: uniqueIntArray(raw.claimedRewards?.levelFirstClear, completed),
    levelThreeStar: uniqueIntArray(raw.claimedRewards?.levelThreeStar, []),
    worldMilestones: uniqueStringArray(raw.claimedRewards?.worldMilestones, []),
  };

  const parsedUpdatedAt =
    typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))
      ? raw.updatedAt
      : defaults.updatedAt;

  return {
    version: GAME_CONFIG.saveVersion,
    updatedAt: parsedUpdatedAt,
    clientId: typeof raw.clientId === 'string' && raw.clientId.trim() ? raw.clientId.trim().slice(0, 64) : defaults.clientId,
    username: typeof raw.username === 'string' && raw.username.trim() ? raw.username.trim().slice(0, 24) : defaults.username,
    coins: Number.isFinite(raw.coins) && raw.coins >= 0 ? Math.floor(raw.coins) : defaults.coins,
    fragments: Number.isFinite(raw.fragments) && raw.fragments >= 0 ? Math.floor(raw.fragments) : defaults.fragments,
    fragmentProgress:
      Number.isFinite(raw.fragmentProgress) && raw.fragmentProgress >= 0 ? Math.floor(raw.fragmentProgress) : 0,
    currentWorld:
      Number.isInteger(raw.currentWorld) && raw.currentWorld >= 1 && raw.currentWorld <= WORLDS.length
        ? raw.currentWorld
        : defaults.currentWorld,
    currentLevel: Number.isInteger(raw.currentLevel) && raw.currentLevel >= 1 ? raw.currentLevel : defaults.currentLevel,
    unlockedWorlds,
    unlockedLevels: unlocked.length > 0 ? unlocked : [1],
    completedLevels: completed,
    bestScores,
    levelStars,
    stars,
    boosters,
    settings,
    achievements: uniqueStringArray(raw.achievements, []),
    claimedAchievements: uniqueStringArray(raw.claimedAchievements, []),
    stats,
    daily,
    weeklyEvent,
    cosmetics: {
      owned: ownedCosmetics,
      equipped: equippedCosmetic,
    },
    decor: {
      owned: ownedDecor,
      displayed: displayedDecor,
    },
    claimedRewards,
  };
}

/**
 * Lightweight integrity checksum (FNV-1a 32-bit) for exported backup envelopes.
 * Helps detect truncated or corrupted paste backups — not cryptographic security.
 */
function computeChecksum(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function createExportEnvelope(playerData) {
  const clean = sanitizePlayerData(playerData);
  const payloadJson = JSON.stringify(clean);
  return JSON.stringify(
    {
      format: EXPORT_MAGIC,
      schemaVersion: GAME_CONFIG.saveVersion,
      exportedAt: nowIso(),
      checksum: computeChecksum(payloadJson),
      data: clean,
    },
    null,
    2
  );
}

export function parseImportEnvelope(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Backup data is empty.', data: null };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Backup is not valid JSON.', data: null };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup structure is invalid.', data: null };
  }

  let candidate = parsed;
  if (parsed.format === EXPORT_MAGIC) {
    if (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
      return { ok: false, error: 'Backup payload is missing.', data: null };
    }
    if (typeof parsed.checksum === 'string') {
      const expected = computeChecksum(JSON.stringify(parsed.data));
      if (parsed.checksum !== expected) {
        return { ok: false, error: 'Backup checksum did not match (file may be incomplete).', data: null };
      }
    }
    candidate = parsed.data;
  }

  const { data: migrated } = migrateSaveData(candidate);
  if (!migrated) {
    return { ok: false, error: 'Backup could not be migrated.', data: null };
  }
  return { ok: true, error: null, data: sanitizePlayerData(migrated) };
}

export class SaveManager {
  constructor(storageOrAdapter = null, saveKey = GAME_CONFIG.saveKey) {
    this._adapter = ensureStorageAdapter(storageOrAdapter);
    this._saveKey = saveKey;
    this._backupKey = GAME_CONFIG.saveCorruptBackupKey || `${saveKey}_corrupt_backup`;
    this._lastError = null;
    this._recoveredFromCorruption = false;
    this._migratedFromVersion = null;
    this._data = this.load();
  }

  get data() {
    return this._data;
  }

  get storageKind() {
    return this._adapter.kind;
  }

  get lastError() {
    return this._lastError;
  }

  get recoveredFromCorruption() {
    return this._recoveredFromCorruption;
  }

  get migratedFromVersion() {
    return this._migratedFromVersion;
  }

  getStorageInfo() {
    return {
      backend: this._adapter.kind,
      version: this._data.version,
      updatedAt: this._data.updatedAt,
      usageBytes: this._adapter.getUsageBytes([this._saveKey, this._backupKey]),
      recoveredFromCorruption: this._recoveredFromCorruption,
      lastError: this._lastError,
      hasCorruptBackup: Boolean(this._adapter.getItem(this._backupKey)),
    };
  }

  clearNotices() {
    this._recoveredFromCorruption = false;
    this._lastError = null;
  }

  load() {
    this._lastError = null;
    this._recoveredFromCorruption = false;
    this._migratedFromVersion = null;

    if (!this._adapter.isAvailable()) {
      this._lastError = STORAGE_ERROR_CODES.UNAVAILABLE;
      this._data = createDefaultPlayerData();
      return this._data;
    }

    const serialized = this._adapter.getItem(this._saveKey);
    if (!serialized) {
      this._data = createDefaultPlayerData();
      return this._data;
    }

    try {
      const parsed = JSON.parse(serialized);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Top-level save data is not an object.');
      }

      const { data: migrated, migratedFrom } = migrateSaveData(parsed);
      this._migratedFromVersion = migratedFrom;
      this._data = sanitizePlayerData(migrated);

      if (migratedFrom !== null) {
        this.save();
      }
      return this._data;
    } catch {
      // Preserve the unreadable raw string so nothing is silently obliterated.
      this._adapter.setItem(this._backupKey, serialized);
      this._recoveredFromCorruption = true;
      this._lastError = STORAGE_ERROR_CODES.CORRUPT_SAVE;
      this._data = createDefaultPlayerData();
      this.save();
      return this._data;
    }
  }

  save() {
    if (!this._adapter.isAvailable()) {
      this._lastError = STORAGE_ERROR_CODES.UNAVAILABLE;
      return false;
    }
    this._data.version = GAME_CONFIG.saveVersion;
    this._data.updatedAt = nowIso();

    let serialized;
    try {
      serialized = JSON.stringify(this._data);
    } catch {
      this._lastError = STORAGE_ERROR_CODES.WRITE_FAILED;
      return false;
    }

    const result = this._adapter.setItem(this._saveKey, serialized);
    if (!result.ok) {
      this._lastError = result.errorCode ?? STORAGE_ERROR_CODES.WRITE_FAILED;
      return false;
    }

    if (this._lastError !== STORAGE_ERROR_CODES.CORRUPT_SAVE) {
      this._lastError = null;
    }
    return true;
  }

  exportBackup() {
    return createExportEnvelope(this._data);
  }

  importBackup(rawText) {
    const parsed = parseImportEnvelope(rawText);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    this._data = parsed.data;
    this._recoveredFromCorruption = false;
    const saved = this.save();
    return {
      ok: true,
      persisted: saved,
      summary: {
        currentWorld: this._data.currentWorld,
        currentLevel: this._data.currentLevel,
        completedCount: this._data.completedLevels.length,
        stars: this._data.stars,
        coins: this._data.coins,
      },
    };
  }

  /**
   * Returns a normalized snapshot suitable for a future async cloud sync provider.
   */
  getCloudSyncSnapshot() {
    return {
      meta: {
        version: this._data.version,
        updatedAt: this._data.updatedAt,
        clientId: this._data.clientId,
      },
      payload: sanitizePlayerData(this._data),
    };
  }

  getSettings() {
    return { ...this._data.settings };
  }

  updateSettings(partialSettings) {
    const next = {
      ...this._data.settings,
      ...partialSettings,
    };
    if ('performanceMode' in next) {
      next.performanceMode = normalizePerformanceMode(next.performanceMode);
    }
    if ('soundVolume' in next) {
      next.soundVolume = clampVolume(next.soundVolume, AUDIO_DEFAULTS.soundVolume);
    }
    if ('musicVolume' in next) {
      next.musicVolume = clampVolume(next.musicVolume, AUDIO_DEFAULTS.musicVolume);
    }
    this._data.settings = next;
    this.save();
    return this.getSettings();
  }

  reset() {
    this._recoveredFromCorruption = false;
    this._lastError = null;
    this._data = createDefaultPlayerData();
    this.save();
    return this._data;
  }
}
