/**
 * Crystal Frontier — Versioned SaveManager (GDD Part 13)
 * Handles LocalStorage persistence safely with corruption recovery,
 * unified booster keys, and player audio/accessibility settings.
 */

import { clampVolume, AUDIO_DEFAULTS } from '../audio/audioProfiles.js';
import { DEFAULT_BOOSTERS, GAME_CONFIG } from '../data/config.js';

export function createDefaultPlayerData() {
  return {
    version: GAME_CONFIG.saveVersion,
    username: 'Player',
    coins: 100,
    fragments: 12,
    fragmentProgress: 0,
    currentWorld: 1,
    currentLevel: 1,
    unlockedLevels: [1],
    completedLevels: [],
    bestScores: {},
    levelStars: {},
    stars: 0,
    boosters: { ...DEFAULT_BOOSTERS },
    settings: {
      sound: true,
      music: true,
      soundVolume: AUDIO_DEULTS.soundVolume,
      musicVolume: AUDIO_DEULTS.musicVolume,
      reducedMotion: false,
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

function getSafeStorage(explicitStorage) {
  if (explicitStorage) {
    return explicitStorage;
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function uniqueStringArray(value, fallback = []) {
  if (!Array.isArray(value)) return [...fallback];
  return Array.from(new Set(value.filter((item) => typeof item === 'string' && item.trim().length > 0)));
}

function uniqueIntArray(value, fallback = []) {
  if (!Array.isArray(value)) return [...fallback];
  return Array.from(new Set(value.filter((item) => Number.isInteger(item) && item >= 1))).sort((a, b) => a - b);
}

function sanitizePlayerData(raw) {
  const defaults = createDefaultPlayerData();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const unlocked = uniqueIntArray(raw.unlockedLevels, defaults.unlockedLevels);
  const completed = uniqueIntArray(raw.completedLevels, defaults.completedLevels);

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
    soundVolume: clampVolume(raw.settings?.soundVolume, AUDIO_DEULTS.soundVolume),
    musicVolume: clampVolume(raw.settings?.musicVolume, AUDIO_DEULTS.musicVolume),
    reducedMotion:
      typeof raw.settings?.reducedMotion === 'boolean'
        ? raw.settings.reducedMotion
        : defaults.settings.reducedMotion,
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

  return {
    version: GAME_CONFIG.saveVersion,
    username: typeof raw.username === 'string' && raw.username.trim() ? raw.username.trim().slice(0, 24) : defaults.username,
    coins: Number.isFinite(raw.coins) && raw.coins >= 0 ? Math.floor(raw.coins) : defaults.coins,
    fragments: Number.isFinite(raw.fragments) && raw.fragments >= 0 ? Math.floor(raw.fragments) : defaults.fragments,
    fragmentProgress:
      Number.isFinite(raw.fragmentProgress) && raw.fragmentProgress >= 0 ? Math.floor(raw.fragmentProgress) : 0,
    currentWorld: Number.isInteger(raw.currentWorld) && raw.currentWorld >= 1 ? raw.currentWorld : defaults.currentWorld,
    currentLevel: Number.isInteger(raw.currentLevel) && raw.currentLevel >= 1 ? raw.currentLevel : defaults.currentLevel,
    unlockedLevels: unlocked.length > 0 ? unlocked : [1],
    completedLevels: completed,
    bestScores: raw.bestScores && typeof raw.bestScores === 'object' ? { ...raw.bestScores } : {},
    levelStars: raw.levelStars && typeof raw.levelStars === 'object' ? { ...raw.levelStars } : {},
    stars: Number.isInteger(raw.stars) && raw.stars >= 0 ? raw.stars : defaults.stars,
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

export class SaveManager {
  constructor(storage = null, saveKey = GAME_CONFIG.saveKey) {
    this._storage = getSafeStorage(storage);
    this._saveKey = saveKey;
    this._data = this.load();
  }

  get data() {
    return this._data;
  }

  load() {
    if (!this._storage) {
      this._data = createDefaultPlayerData();
      return this._data;
    }

    try {
      const serialized = this._storage.getItem(this._saveKey);
      if (!serialized) {
        this._data = createDefaultPlayerData();
        return this._data;
      }
      const parsed = JSON.parse(serialized);
      this._data = sanitizePlayerData(parsed);
      return this._data;
    } catch {
      this._data = createDefaultPlayerData();
      return this._data;
    }
  }

  save() {
    if (!this._storage) {
      return false;
    }
    try {
      this._storage.setItem(this._saveKey, JSON.stringify(this._data));
      return true;
    } catch {
      return false;
    }
  }

  getSettings() {
    return { ...this._data.settings };
  }

  updateSettings(partialSettings) {
    this._data.settings = {
      ...this._data.settings,
      ...partialSettings,
    };
    this.save();
    return this.getSettings();
  }

  reset() {
    this._data = createDefaultPlayerData();
    this.save();
    return this._data;
  }
}
