import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, getLevelsForWorld } from '../src/data/levels.js';
import { WORLDS, getWorldById, getWorldForLevel } from '../src/data/worlds.js';
import { BoardManager } from '../src/systems/BoardManager.js';
import { ProgressionManager } from '../src/systems/ProgressionManager.js';
import { SaveManager } from '../src/systems/SaveManager.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

test('all 5 worlds have unique artwork, music profiles, characters, marker shapes, and node layouts', () => {
  assert.equal(WORLDS.length, 5);

  const names = new Set(WORLDS.map((w) => w.name));
  const bgKeys = new Set(WORLDS.map((w) => w.backgroundKey));
  const particles = new Set(WORLDS.map((w) => w.ambientParticle));
  const shapes = new Set(WORLDS.map((w) => w.markerShape));
  const musicLabels = new Set(WORLDS.map((w) => w.musicProfile.label));
  const characters = new Set(WORLDS.map((w) => w.character.name));

  assert.equal(names.size, 5);
  assert.equal(bgKeys.size, 5);
  assert.equal(particles.size, 5);
  assert.equal(shapes.size, 5);
  assert.equal(musicLabels.size, 5);
  assert.equal(characters.size, 5);

  for (const w of WORLDS) {
    assert.ok(w.intro.length > 30);
    assert.ok(w.worldObstacles.length >= 2);
    assert.equal(w.nodePositions.length, 4);
    assert.equal(w.restorationStages.length, 4);
    assert.ok(w.character.greeting.length > 15);
    assert.ok(w.character.restoredLine.length > 15);
    assert.ok(w.musicProfile.scale.length >= 5);
    assert.equal(getLevelsForWorld(w.id).length, 4);
  }
});

test('all 20 levels map cleanly to their worlds and generate valid boards with zero pre-matches', () => {
  assert.equal(LEVELS.length, 20);
  for (const lvl of LEVELS) {
    const world = getWorldForLevel(lvl.levelNumber);
    assert.equal(world.id, lvl.worldId);

    const board = new BoardManager({
      rows: lvl.rows,
      cols: lvl.cols,
      crystalTypes: lvl.availableCrystalTypes,
      moves: lvl.moves,
      timerSeconds: lvl.timerSeconds ?? null,
      targetScore: lvl.targetScore,
      objectives: lvl.objectives,
      obstacles: lvl.obstacles,
    });
    board.generate();
    assert.equal(board.hasInitialMatches(), false, `Stage ${lvl.levelNumber} had initial matches`);
    assert.ok(board.validMoves.length >= 1, `Stage ${lvl.levelNumber} had zero valid moves`);
  }
});

test('ProgressionManager gates world unlocks, calculates stars/coins, and tracks restoration milestones', () => {
  const storage = createMemoryStorage();
  const save = new SaveManager(storage);
  const pm = new ProgressionManager(save);

  // Initially only World 1 is unlocked and at 0% restoration
  assert.equal(pm.isWorldUnlocked(1), true);
  assert.equal(pm.isWorldUnlocked(2), false);
  assert.equal(pm.isWorldUnlocked(3), false);
  assert.equal(pm.isWorldUnlocked(4), false);
  assert.equal(pm.isWorldUnlocked(5), false);
  assert.equal(pm.isLevelUnlocked(1), true);
  assert.equal(pm.isLevelUnlocked(5), false);
  assert.equal(pm.getWorldProgress(1).restorationPercent, 0);
  assert.equal(pm.getWorldProgress(1).restorationLabel, 'Misted Glade');

  // Clear Stage 1 with 3 stars
  const r1 = pm.recordLevelCompletion(1, 5000);
  assert.equal(r1.isFirstClear, true);
  assert.equal(r1.starsEarned, 3);
  assert.equal(r1.coinsEarned, 65); // 20 first-clear + 25 3-star + 20 3-star mastery bonus
  assert.equal(r1.restorationAfter, 25);
  assert.equal(r1.restorationLabel, 'Rivers Awakened');
  assert.equal(r1.newlyUnlockedWorlds.length, 0);
  assert.equal(pm.isWorldUnlocked(2), false);

  // Clear Stage 2 with 2 stars (threshold 2800) -> unlocks World 2 (Crystal Mountains)
  const r2 = pm.recordLevelCompletion(2, 3000);
  assert.equal(r2.starsEarned, 2);
  assert.equal(r2.restorationAfter, 50);
  assert.deepEqual(
    r2.newlyUnlockedWorlds.map((w) => w.id),
    [2]
  );
  assert.equal(pm.isWorldUnlocked(2), true);
  assert.equal(pm.isLevelUnlocked(5), true);

  // Complete rest of World 1 -> 100% Valley Restored
  pm.recordLevelCompletion(3, 2000);
  const r4 = pm.recordLevelCompletion(4, 3000);
  assert.equal(r4.restorationAfter, 100);
  assert.equal(r4.restorationLabel, 'Valley Restored');
  assert.equal(pm.getWorldProgress(1).isFullyRestored, true);

  // Replaying Stage 2 with higher score upgrades stars without duplicating clears
  const prevStars = save.data.stars;
  const replay = pm.recordLevelCompletion(2, 6000);
  assert.equal(replay.isFirstClear, false);
  assert.equal(replay.starsEarned, 3);
  assert.equal(replay.newStars, 1);
  assert.equal(save.data.stars, prevStars + 1);

  // Verify persistence survives reload
  const reloadedSave = new SaveManager(storage);
  const reloadedPm = new ProgressionManager(reloadedSave);
  assert.equal(reloadedPm.isWorldUnlocked(2), true);
  assert.equal(reloadedPm.getWorldProgress(1).restorationPercent, 100);
  assert.equal(reloadedSave.data.levelStars[2], 3);
  assert.equal(getWorldById(2).name, 'Crystal Mountains');
});

test('world unlock cascade progresses cleanly through World 5 (Skybound Empire)', () => {
  const save = new SaveManager(createMemoryStorage());
  const pm = new ProgressionManager(save);

  pm.recordLevelCompletion(1, 3000);
  pm.recordLevelCompletion(2, 3000);
  assert.equal(pm.isWorldUnlocked(2), true);

  pm.recordLevelCompletion(5, 3500);
  const u3 = pm.recordLevelCompletion(6, 3500);
  assert.deepEqual(u3.newlyUnlockedWorlds.map((w) => w.id), [3]);

  pm.recordLevelCompletion(9, 4000);
  const u4 = pm.recordLevelCompletion(10, 4000);
  assert.deepEqual(u4.newlyUnlockedWorlds.map((w) => w.id), [4]);

  pm.recordLevelCompletion(13, 4500);
  const u5 = pm.recordLevelCompletion(14, 4500);
  assert.deepEqual(u5.newlyUnlockedWorlds.map((w) => w.id), [5]);
  assert.equal(pm.isWorldUnlocked(5), true);
});
