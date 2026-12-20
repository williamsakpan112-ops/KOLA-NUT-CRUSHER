import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, AchievementManager } from '../src/systems/AchievementManager.js';
import { BoardManager } from '../src/systems/BoardManager.js';
import { DailyChallengeManager } from '../src/systems/DailyChallengeManager.js';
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

test('AchievementManager unlocks milestones, persists progress, and pays claimable rewards once', () => {
  const storage = createMemoryStorage();
  const save = new SaveManager(storage);
  const am = new AchievementManager(save);

  assert.equal(ACHIEVEMENTS.length, 10);
  assert.equal(am.getClaimableCount(), 0);

  save.data.completedLevels.push(1);
  const newly = am.recordGameplayStats({ cleared: 160, maxCascade: 4, victory: true });
  const ids = newly.map((a) => a.id);
  assert.ok(ids.includes('first_spark'));
  assert.ok(ids.includes('crystal_collector'));
  assert.ok(ids.includes('cascade_master'));

  const beforeCoins = save.data.coins;
  const claim = am.claimReward('first_spark');
  assert.equal(claim.ok, true);
  assert.equal(save.data.coins, beforeCoins + 30);

  // Double-claim prevented
  const duplicate = am.claimReward('first_spark');
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.reason, 'already_claimed');

  // Reload persistence check
  const reloaded = new AchievementManager(new SaveManager(storage));
  assert.ok(reloaded.getAll().find((a) => a.id === 'first_spark').claimed);
});

test('DailyChallengeManager generates deterministic seeded puzzles and tracks streaks', () => {
  const storage = createMemoryStorage();
  const save = new SaveManager(storage);
  const dcm = new DailyChallengeManager(save);

  const day1 = new Date('2026-12-19T12:00:00Z');
  const day2 = new Date('2026-12-20T12:00:00Z');

  const c1a = dcm.getChallenge(day1);
  const c1b = dcm.getChallenge(day1);
  assert.equal(c1a.seed, c1b.seed);
  assert.equal(c1a.title, c1b.title);
  assert.equal(c1a.completedToday, false);

  const board = new BoardManager({
    rows: c1a.rows,
    cols: c1a.cols,
    crystalTypes: c1a.availableCrystalTypes,
    moves: c1a.moves,
    targetScore: c1a.targetScore,
    objectives: c1a.objectives,
    obstacles: c1a.obstacles,
    seed: c1a.seed,
  });
  board.generate();
  assert.equal(board.hasInitialMatches(), false);
  assert.ok(board.validMoves.length >= 1);

  const res1 = dcm.recordCompletion(day1);
  assert.equal(res1.alreadyDone, false);
  assert.equal(res1.streak, 1);
  assert.equal(res1.coinsEarned, 75);

  // Same day replay grants reduced bonus without bumping streak
  const res1Again = dcm.recordCompletion(day1);
  assert.equal(res1Again.alreadyDone, true);
  assert.equal(res1Again.streak, 1);

  // Next consecutive day increments streak
  const res2 = dcm.recordCompletion(day2);
  assert.equal(res2.streak, 2);
  assert.equal(res2.bestStreak, 2);
});

test('BoardManager booster helpers support Energy Pulse cross-blast, Force Swap, and +5 Moves', () => {
  const board = new BoardManager({ rows: 8, cols: 8, moves: 10, targetScore: 99999, seed: 42 });
  board.generate();

  // Energy Pulse clears row + column
  const pulse = board.triggerSpecialBlast({ type: 'pulse', row: 3, col: 4, consumeMove: false });
  assert.equal(pulse.valid, true);
  assert.equal(pulse.targets.length, 15); // 8 + 8 - 1 center
  assert.equal(board.movesRemaining, 10);
  assert.ok(pulse.totalCleared >= 10);

  // Extra moves
  const updated = board.addExtraMoves(5);
  assert.equal(updated.movesRemaining, 15);

  // Force swap works even without immediate match & does not consume regular moves
  const swapped = board.forceSwapAndResolve({ row: 0, col: 0 }, { row: 0, col: 1 });
  assert.equal(swapped.valid, true);
  assert.equal(board.movesRemaining, 15);
});
