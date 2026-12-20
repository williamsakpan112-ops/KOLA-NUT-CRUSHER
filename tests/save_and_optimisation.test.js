import assert from 'node:assert/strict';
import test from 'node:test';

import { GAME_CONFIG } from '../src/data/config.js';
import {
  PERFORMANCE_MODES,
  detectLowPowerDevice,
  getEffectsBudget,
} from '../src/systems/PerformanceProfile.js';
import { ProgressionManager } from '../src/systems/ProgressionManager.js';
import {
  SaveManager,
  createExportEnvelope,
  migrateSaveData,
  parseImportEnvelope,
} from '../src/systems/SaveManager.js';
import {
  LocalStorageAdapter,
  MemoryStorageAdapter,
  STORAGE_ERROR_CODES,
  isValidCloudSyncProvider,
} from '../src/systems/SaveStorageAdapter.js';

function createQuotaThrowingStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: () => {
      const err = new Error('Storage full');
      err.name = 'QuotaExceededError';
      throw err;
    },
    removeItem: (k) => map.delete(k),
    get length() {
      return map.size;
    },
    key: (i) => Array.from(map.keys())[i] ?? null,
  };
}

test('SaveManager persists all required player fields under schema v2', () => {
  const storage = new MemoryStorageAdapter();
  const manager = new SaveManager(storage);
  const pm = new ProgressionManager(manager);

  // Complete all 4 levels of Emerald Valley to unlock World 2
  pm.recordLevelCompletion(1, 5000);
  pm.recordLevelCompletion(2, 5000);
  pm.recordLevelCompletion(3, 5000);
  pm.recordLevelCompletion(4, 5000);
  manager.data.achievements.push('first_victory');
  manager.updateSettings({ sound: false, musicVolume: 0.4, performanceMode: PERFORMANCE_MODES.LOW });

  const reloaded = new SaveManager(storage);
  assert.equal(reloaded.data.version, GAME_CONFIG.saveVersion);
  assert.equal(reloaded.data.currentLevel, 4);
  assert.ok(reloaded.data.unlockedWorlds.includes(1));
  assert.ok(reloaded.data.unlockedWorlds.includes(2));
  assert.deepEqual(reloaded.data.completedLevels, [1, 2, 3, 4]);
  assert.equal(reloaded.data.stars, 12);
  assert.ok(reloaded.data.coins > 100);
  assert.ok(reloaded.data.fragments > 12);
  assert.deepEqual(reloaded.data.achievements, ['first_victory']);
  assert.equal(reloaded.data.settings.sound, false);
  assert.equal(reloaded.data.settings.musicVolume, 0.4);
  assert.equal(reloaded.data.settings.performanceMode, PERFORMANCE_MODES.LOW);
  assert.ok(typeof reloaded.data.updatedAt === 'string' && !Number.isNaN(Date.parse(reloaded.data.updatedAt)));
  assert.ok(typeof reloaded.data.clientId === 'string' && reloaded.data.clientId.length > 4);
});

test('migrateSaveData upgrades v1 save cleanly to v2 without losing progress', () => {
  const v1Save = {
    version: 1,
    coins: 420,
    fragments: 37,
    currentWorld: 2,
    currentLevel: 5,
    unlockedLevels: [1, 2, 3, 4, 5],
    completedLevels: [1, 2, 3, 4],
    bestScores: { 1: 3100, 2: 2900, 3: 3200, 4: 4100, bad: 999, 5: -50 },
    levelStars: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 99, 6: -2 },
    stars: 2, // intentionally stale to verify recompute
    achievements: ['first_victory'],
    settings: { sound: true, music: false, soundVolume: 0.7, musicVolume: 0.5, reducedMotion: true },
  };

  const storage = new MemoryStorageAdapter({
    [GAME_CONFIG.saveKey]: JSON.stringify(v1Save),
  });
  const manager = new SaveManager(storage);

  assert.equal(manager.migratedFromVersion, 1);
  assert.equal(manager.data.version, 2);
  assert.equal(manager.data.coins, 420);
  assert.equal(manager.data.fragments, 37);
  assert.equal(manager.data.currentWorld, 2);
  assert.equal(manager.data.currentLevel, 5);
  assert.deepEqual(manager.data.unlockedWorlds, [1, 2]);
  assert.equal(manager.data.bestScores[1], 3100);
  assert.equal(manager.data.bestScores.bad, undefined);
  assert.equal(manager.data.bestScores[5], undefined);
  assert.equal(manager.data.levelStars[5], 3);
  assert.equal(manager.data.levelStars[6], undefined);
  assert.equal(manager.data.stars, 15);
  assert.equal(manager.data.settings.music, false);
  assert.equal(manager.data.settings.reducedMotion, true);
  assert.equal(manager.data.settings.performanceMode, PERFORMANCE_MODES.BALANCED);
});

test('migrateSaveData handles legacy unversioned (v0) save payloads', () => {
  const { data, migratedFrom } = migrateSaveData({
    coins: 250,
    completedLevels: [1],
  });
  assert.equal(migratedFrom, 0);
  assert.equal(data.version, GAME_CONFIG.saveVersion);
  assert.equal(data.coins, 250);
  assert.deepEqual(data.unlockedWorlds, [1]);
});

test('Corrupted JSON save recovers safely and preserves raw backup copy', () => {
  const badPayload = '{broken json!!!';
  const storage = new MemoryStorageAdapter({
    [GAME_CONFIG.saveKey]: badPayload,
  });

  const manager = new SaveManager(storage);
  assert.equal(manager.recoveredFromCorruption, true);
  assert.equal(manager.lastError, STORAGE_ERROR_CODES.CORRUPT_SAVE);
  assert.equal(manager.data.version, GAME_CONFIG.saveVersion);
  assert.equal(manager.data.currentLevel, 1);
  assert.equal(storage.getItem(GAME_CONFIG.saveCorruptBackupKey), badPayload);

  // New valid save should be written over the corrupted primary slot
  const reloaded = new SaveManager(storage);
  assert.equal(reloaded.recoveredFromCorruption, false);
  assert.equal(reloaded.data.currentLevel, 1);
});

test('QuotaExceededError is handled gracefully without throwing', () => {
  const adapter = new LocalStorageAdapter(createQuotaThrowingStorage());
  const manager = new SaveManager(adapter);
  manager.data.coins = 999;

  const ok = manager.save();
  assert.equal(ok, false);
  assert.equal(manager.lastError, STORAGE_ERROR_CODES.QUOTA_EXCEEDED);
  assert.equal(manager.data.coins, 999);
});

test('Export and import backup envelope round-trips safely and rejects tampering', () => {
  const storage = new MemoryStorageAdapter();
  const manager = new SaveManager(storage);
  manager.data.coins = 777;
  manager.data.currentLevel = 7;
  manager.data.completedLevels = [1, 2, 3, 4, 5, 6];
  manager.data.levelStars = { 1: 3, 2: 2, 3: 3, 4: 3, 5: 2, 6: 3 };
  manager.save();

  const exported = manager.exportBackup();
  const parsedOk = parseImportEnvelope(exported);
  assert.equal(parsedOk.ok, true);
  assert.equal(parsedOk.data.coins, 777);
  assert.equal(parsedOk.data.stars, 16);

  // Tamper with exported JSON payload without updating checksum
  const tampered = JSON.parse(exported);
  tampered.data.coins = 999999;
  const parsedBad = parseImportEnvelope(JSON.stringify(tampered));
  assert.equal(parsedBad.ok, false);
  assert.match(parsedBad.error, /checksum/i);

  // Import valid backup into a fresh SaveManager
  const fresh = new SaveManager(new MemoryStorageAdapter());
  const imported = fresh.importBackup(exported);
  assert.equal(imported.ok, true);
  assert.equal(fresh.data.coins, 777);
  assert.equal(fresh.data.currentLevel, 7);
  assert.ok(fresh.data.unlockedWorlds.includes(2));

  // Verify standalone helper also works cleanly
  const rawEnvelope = createExportEnvelope(fresh.data);
  assert.equal(parseImportEnvelope(rawEnvelope).ok, true);
  assert.equal(parseImportEnvelope('not json').ok, false);
  assert.equal(parseImportEnvelope('').ok, false);
});

test('Cloud sync architecture contract and snapshot readiness', () => {
  assert.equal(isValidCloudSyncProvider(null), false);
  assert.equal(isValidCloudSyncProvider({ pull: async () => ({}) }), false);
  assert.equal(
    isValidCloudSyncProvider({
      pull: async () => ({ payload: null, updatedAt: null }),
      push: async () => ({ ok: true }),
    }),
    true
  );

  const manager = new SaveManager(new MemoryStorageAdapter());
  const snap = manager.getCloudSyncSnapshot();
  assert.equal(snap.meta.version, GAME_CONFIG.saveVersion);
  assert.ok(snap.meta.updatedAt);
  assert.ok(snap.meta.clientId);
  assert.equal(snap.payload.coins, manager.data.coins);
});

test('Performance profile scales effect budgets for low-power Android and reduced motion', () => {
  assert.equal(
    detectLowPowerDevice({ deviceMemory: 2, hardwareConcurrency: 4, userAgent: 'Mozilla/5.0 Android 12' }),
    true
  );
  assert.equal(
    detectLowPowerDevice({ deviceMemory: 8, hardwareConcurrency: 8, userAgent: 'Mozilla/5.0 Desktop' }),
    false
  );

  const balanced = getEffectsBudget({ performanceMode: 'balanced', reducedMotion: false });
  const low = getEffectsBudget({ performanceMode: 'low', reducedMotion: false });
  const reduced = getEffectsBudget({ performanceMode: 'balanced', reducedMotion: true });

  assert.ok(low.particlePoolSize < balanced.particlePoolSize);
  assert.ok(low.maxBurstParticles < balanced.maxBurstParticles);
  assert.ok(low.ambientMapBaseCount < balanced.ambientMapBaseCount);
  assert.equal(low.cameraShakeEnabled, false);
  assert.equal(reduced.particlePoolSize, 0);
  assert.equal(reduced.shockwavesEnabled, false);
  assert.equal(reduced.crossBeamsEnabled, false);
  assert.equal(reduced.ambientMotionEnabled, false);
});
