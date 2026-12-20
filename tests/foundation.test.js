import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRYSTAL_TYPES,
  DEFAULT_BOOSTERS,
  GAME_CONFIG,
  REWARD_CONFIG,
} from '../src/data/config.js';
import { WORLDS, getWorldById } from '../src/data/worlds.js';
import { LEVELS, getLevelByNumber } from '../src/data/levels.js';
import { GAME_STATES, GameStateMachine } from '../src/systems/GameStateMachine.js';
import { SaveManager, createDefaultPlayerData } from '../src/systems/SaveManager.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test('config defines an 8x8 board and 6 uniquely shaped accessible crystals', () => {
  assert.equal(GAME_CONFIG.board.rows, 8);
  assert.equal(GAME_CONFIG.board.cols, 8);
  assert.equal(CRYSTAL_TYPES.length, 6);

  const ids = new Set(CRYSTAL_TYPES.map((c) => c.id));
  const shapes = new Set(CRYSTAL_TYPES.map((c) => c.shape));
  const symbols = new Set(CRYSTAL_TYPES.map((c) => c.symbol));

  assert.equal(ids.size, 6);
  assert.equal(shapes.size, 6);
  assert.equal(symbols.size, 6);
  assert.equal(REWARD_CONFIG.levelCompletionCoins, 20);
  assert.deepEqual(Object.keys(DEFAULT_BOOSTERS), [
    'hammer',
    'crystalSwap',
    'energyPulse',
    'extraMove',
    'shuffle',
  ]);
});

test('worlds and level catalogs match GDD structure', () => {
  assert.equal(WORLDS.length, 5);
  assert.equal(getWorldById(1).name, 'Eastern Village');
  assert.equal(getWorldById(1).availableInV1, true);
  assert.equal(getWorldById(2).unlockRequirement.previousWorldId, 1);

  const level1 = getLevelByNumber(1);
  assert.equal(LEVELS.length, 20);
  assert.equal(level1.worldId, 1);
  assert.equal(level1.rows, 8);
  assert.equal(level1.cols, 8);
  assert.equal(level1.moves > 0, true);
  assert.equal(level1.starThresholds.length, 3);
});

test('GameStateMachine enforces all 13 states and IDLE-only player swaps', () => {
  const fsm = new GameStateMachine();
  assert.equal(Object.keys(GAME_STATES).length, 13);
  assert.equal(fsm.state, GAME_STATES.INITIALIZING);
  assert.equal(fsm.canAcceptPlayerSwap(), false);

  fsm.transition(GAME_STATES.IDLE);
  assert.equal(fsm.canAcceptPlayerSwap(), true);

  fsm.transition(GAME_STATES.SWAPPING);
  assert.equal(fsm.canAcceptPlayerSwap(), false);

  assert.throws(() => fsm.transition(GAME_STATES.VICTORY), /Invalid state transition/);

  fsm.pause();
  assert.equal(fsm.state, GAME_STATES.PAUSED);
  fsm.resume();
  assert.equal(fsm.state, GAME_STATES.SWAPPING);
});

test('SaveManager persists settings and recovers gracefully from corrupt storage', () => {
  const storage = createMemoryStorage();
  const manager = new SaveManager(storage);

  const defaults = createDefaultPlayerData();
  const { updatedAt: aTime, clientId: aId, ...actualCore } = manager.data;
  const { updatedAt: bTime, clientId: bId, ...expectedCore } = defaults;
  assert.ok(typeof aTime === 'string' && !Number.isNaN(Date.parse(aTime)));
  assert.ok(typeof bTime === 'string' && !Number.isNaN(Date.parse(bTime)));
  assert.ok(typeof aId === 'string' && aId.length > 4);
  assert.ok(typeof bId === 'string' && bId.length > 4);
  assert.deepEqual(actualCore, expectedCore);
  manager.updateSettings({ sound: false, reducedMotion: true });

  const reloaded = new SaveManager(storage);
  assert.equal(reloaded.getSettings().sound, false);
  assert.equal(reloaded.getSettings().music, true);
  assert.equal(reloaded.getSettings().reducedMotion, true);

  storage.setItem(GAME_CONFIG.saveKey, '{not valid json');
  const recovered = new SaveManager(storage);
  assert.equal(recovered.data.coins, 100);
  assert.deepEqual(recovered.data.unlockedLevels, [1]);
  assert.deepEqual(recovered.data.boosters, DEFAULT_BOOSTERS);
});
