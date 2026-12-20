import assert from 'node:assert/strict';
import test from 'node:test';
import { AudioManager } from '../src/audio/AudioManager.js';
import { BoardManager } from '../src/systems/BoardManager.js';
import { findValidMoves } from '../src/systems/MoveFinder.js';

function makeBoard(rows = 8, cols = 8, seed = 42, extra = {}) {
  const board = new BoardManager({
    rows,
    cols,
    crystalTypes: ['ruby', 'sapphire', 'emerald', 'amber', 'amethyst'],
    moves: extra.moves ?? 20,
    targetScore: extra.targetScore ?? 50000,
    objectives: extra.objectives ?? [{ type: 'score', target: extra.targetScore ?? 50000 }],
    obstacles: extra.obstacles ?? [],
    timerSeconds: extra.timerSeconds ?? null,
    seed,
  });
  board.generate();
  return board;
}

function paintCheckerboard(board) {
  const palette = ['ruby', 'sapphire', 'emerald', 'amber'];
  for (let r = 0; r < board.rows; r += 1) {
    for (let c = 0; c < board.cols; c += 1) {
      const color = palette[(r * 2 + c) % palette.length];
      board.grid[r][c] = board.createCrystal(color, r, c);
    }
  }
}

test('QA #1a: horizontal 4-match spawns beam_h special crystal at swapped coordinate', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  // Prepare horizontal 4-match on row 2 after swapping (1,2) <-> (2,2)
  board.grid[2][0] = board.createCrystal('ruby', 2, 0);
  board.grid[2][1] = board.createCrystal('ruby', 2, 1);
  board.grid[2][2] = board.createCrystal('emerald', 2, 2);
  board.grid[2][3] = board.createCrystal('ruby', 2, 3);
  board.grid[2][4] = board.createCrystal('sapphire', 2, 4);
  board.grid[1][2] = board.createCrystal('ruby', 1, 2);

  const res = board.resolveTurn({ row: 1, col: 2 }, { row: 2, col: 2 });
  assert.equal(res.valid, true);
  assert.ok(res.totalSpecialsCreated >= 1, 'Expected at least one special created');
  const created = res.steps[0].specialsCreated[0];
  assert.equal(created.specialType, 'beam_h');
  assert.equal(created.row, 2);
  assert.equal(created.col, 2);
  assert.equal(created.type, 'ruby');
});

test('QA #1b: vertical 4-match spawns beam_v special crystal', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  board.grid[0][3] = board.createCrystal('sapphire', 0, 3);
  board.grid[1][3] = board.createCrystal('sapphire', 1, 3);
  board.grid[2][3] = board.createCrystal('amber', 2, 3);
  board.grid[3][3] = board.createCrystal('sapphire', 3, 3);
  board.grid[2][2] = board.createCrystal('sapphire', 2, 2);

  const res = board.resolveTurn({ row: 2, col: 2 }, { row: 2, col: 3 });
  assert.equal(res.valid, true);
  const created = res.steps[0].specialsCreated.find((s) => s.specialType === 'beam_v');
  assert.ok(created, 'Expected beam_v to spawn');
});

test('QA #1c: L/T overlapping match spawns nova special crystal', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  // T-shape centered at (3,3) formed by swapping (2,3) <-> (3,3)
  board.grid[3][2] = board.createCrystal('emerald', 3, 2);
  board.grid[3][4] = board.createCrystal('emerald', 3, 4);
  board.grid[4][3] = board.createCrystal('emerald', 4, 3);
  board.grid[5][3] = board.createCrystal('emerald', 5, 3);
  board.grid[3][3] = board.createCrystal('amber', 3, 3);
  board.grid[2][3] = board.createCrystal('emerald', 2, 3);

  const res = board.resolveTurn({ row: 2, col: 3 }, { row: 3, col: 3 });
  assert.equal(res.valid, true);
  const created = res.steps[0].specialsCreated.find((s) => s.specialType === 'nova');
  assert.ok(created, 'Expected nova special crystal to spawn on L/T overlap');
});

test('QA #1d: 5-in-a-row spawns prism core with null color type', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  board.grid[4][0] = board.createCrystal('amethyst', 4, 0);
  board.grid[4][1] = board.createCrystal('amethyst', 4, 1);
  board.grid[4][2] = board.createCrystal('ruby', 4, 2);
  board.grid[4][3] = board.createCrystal('amethyst', 4, 3);
  board.grid[4][4] = board.createCrystal('amethyst', 4, 4);
  board.grid[3][2] = board.createCrystal('amethyst', 3, 2);

  const res = board.resolveTurn({ row: 3, col: 2 }, { row: 4, col: 2 });
  assert.equal(res.valid, true);
  const prism = res.steps[0].specialsCreated.find((s) => s.specialType === 'prism');
  assert.ok(prism, 'Expected prism special crystal to spawn on 5-match');
  assert.equal(prism.type, null);
});

test('QA #1e: matching a cell containing a special crystal chain-triggers its blast', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  // Put a beam_h inside a ruby 3-match triggered by swapping (2,2) <-> (3,2)
  board.grid[3][0] = board.createCrystal('ruby', 3, 0, 'beam_h');
  board.grid[3][1] = board.createCrystal('ruby', 3, 1);
  board.grid[3][2] = board.createCrystal('amber', 3, 2);
  board.grid[2][2] = board.createCrystal('ruby', 2, 2);

  const res = board.resolveTurn({ row: 2, col: 2 }, { row: 3, col: 2 });
  assert.equal(res.valid, true);
  assert.ok(res.totalSpecialsTriggered >= 1, 'Expected beam_h to auto chain-trigger');
  assert.ok(res.totalCleared >= 8, `Expected entire row cleared (>=8), got ${res.totalCleared}`);
});

test('QA #2a: special combo beam + beam clears full row and column', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  board.grid[3][3] = board.createCrystal('ruby', 3, 3, 'beam_h');
  board.grid[3][4] = board.createCrystal('emerald', 3, 4, 'beam_v');

  const moves = findValidMoves(board.grid);
  assert.ok(moves.some((m) => m.isSpecialCombo), 'MoveFinder must expose adjacent special combo');

  const res = board.resolveTurn({ row: 3, col: 3 }, { row: 3, col: 4 });
  assert.equal(res.valid, true);
  assert.equal(res.reason, 'special_combo');
  assert.equal(res.comboType, 'beam_beam');
  // 8 row + 8 col - 1 intersection = 15 unique cells
  assert.ok(res.steps[0].removedIds.length >= 15);
});

test('QA #2b: special combo beam + nova clears 3 rows and 3 columns', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  board.grid[4][4] = board.createCrystal('ruby', 4, 4, 'beam_h');
  board.grid[4][5] = board.createCrystal('sapphire', 4, 5, 'nova');

  const res = board.resolveTurn({ row: 4, col: 4 }, { row: 4, col: 5 });
  assert.equal(res.valid, true);
  assert.equal(res.comboType, 'beam_nova');
  // 3*8 + 3*8 - 9 = 39 unique cells
  assert.ok(res.steps[0].removedIds.length >= 39);
});

test('QA #2c: special combo nova + nova clears 5x5 area', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  board.grid[3][3] = board.createCrystal('ruby', 3, 3, 'nova');
  board.grid[3][4] = board.createCrystal('amber', 3, 4, 'nova');

  const res = board.resolveTurn({ row: 3, col: 3 }, { row: 3, col: 4 });
  assert.equal(res.valid, true);
  assert.equal(res.comboType, 'nova_nova');
  assert.ok(res.steps[0].removedIds.length >= 25);
});

test('QA #2d: special combo prism + color clears all matching color crystals', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  board.grid[2][2] = board.createCrystal(null, 2, 2, 'prism');
  board.grid[2][3] = board.createCrystal('emerald', 2, 3);
  const emeraldCount = board.getCrystalTypeCounts().emerald;

  const res = board.resolveTurn({ row: 2, col: 2 }, { row: 2, col: 3 });
  assert.equal(res.valid, true);
  assert.equal(res.comboType, 'prism_color');
  assert.ok(res.steps[0].removedIds.length >= emeraldCount + 1);
});

test('QA #2e: special combo prism + special blasts color and surrounding shapes', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  board.grid[3][3] = board.createCrystal(null, 3, 3, 'prism');
  board.grid[3][4] = board.createCrystal('ruby', 3, 4, 'nova');

  const res = board.resolveTurn({ row: 3, col: 3 }, { row: 3, col: 4 });
  assert.equal(res.valid, true);
  assert.equal(res.comboType, 'prism_nova');
  assert.ok(res.steps[0].removedIds.length >= 25);
});

test('QA #2f: special combo prism + prism clears entire 8x8 board', () => {
  const board = makeBoard();
  paintCheckerboard(board);
  board.grid[4][3] = board.createCrystal(null, 4, 3, 'prism');
  board.grid[4][4] = board.createCrystal(null, 4, 4, 'prism');

  const res = board.resolveTurn({ row: 4, col: 3 }, { row: 4, col: 4 });
  assert.equal(res.valid, true);
  assert.equal(res.comboType, 'prism_prism');
  assert.equal(res.steps[0].removedIds.length, 64);
});

test('QA #3: triggerSpecialBlast refuses to run after game ended', () => {
  const board = makeBoard(8, 8, 99, { moves: 1, targetScore: 50000 });
  board.objectiveManager.setMovesRemaining(0);
  const res = board.triggerSpecialBlast({ type: 'hammer', row: 0, col: 0 });
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'game_ended');
});

test('QA #4: multi-pass spirit rescue emits deduplicated stepFalls per crystal ID', () => {
  const board = makeBoard(6, 4, 77, {
    obstacles: [
      { type: 'spirit', row: 5, col: 1 },
      { type: 'spirit', row: 4, col: 1 },
    ],
    objectives: [{ type: 'rescue_spirits', target: 2 }],
  });

  // Trigger a hammer at (5,0) just to enter resolution loop with both spirits stacked on exit col 1
  const res = board.triggerSpecialBlast({ type: 'hammer', row: 5, col: 0 });
  assert.equal(res.valid, true);
  assert.equal(res.totalSpiritsRescued, 2);

  for (const step of res.steps) {
    const ids = step.falls.map((f) => f.id);
    assert.equal(new Set(ids).size, ids.length, 'Duplicate fall ID found inside single step');
  }
});

test('QA #5: forceSwapAndResolve refuses locked obstacle cells cleanly', () => {
  const board = makeBoard(8, 8, 12, {
    obstacles: [{ type: 'stone', row: 2, col: 2, layers: 1 }],
  });
  const res = board.forceSwapAndResolve({ row: 2, col: 2 }, { row: 2, col: 3 });
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'locked');
});

test('QA #6: timed defeat triggers defeat_time and blocks subsequent swaps', () => {
  const board = makeBoard(8, 8, 15, { timerSeconds: 10, targetScore: 99999 });
  const tick = board.tickTimer(11, false);
  assert.equal(tick.status, 'defeat_time');
  const move = board.findValidMoves()[0];
  const turn = board.resolveTurn(move.a, move.b);
  assert.equal(turn.valid, false);
  assert.equal(turn.reason, 'time_up');
  assert.equal(turn.status, 'defeat_time');
});

test('QA #7: _forceSingleValidSwap never overwrites a prism core color type', () => {
  const board = makeBoard(8, 8, 21);
  // Place a prism core at (0,0) and invoke _forceSingleValidSwap directly
  board.grid[0][0] = board.createCrystal(null, 0, 0, 'prism');
  board._forceSingleValidSwap();
  assert.equal(board.grid[0][0].specialType, 'prism');
  assert.equal(board.grid[0][0].type, null);
});

test('QA #8: AudioManager.playTone disconnects oscillator and gain nodes onended', () => {
  let oscDisconnected = false;
  let gainDisconnected = false;
  const mockOsc = {
    type: 'sine',
    frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    connect() {},
    disconnect() { oscDisconnected = true; },
    start() {},
    stop() {},
    onended: null,
  };
  const mockGain = {
    gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    connect() {},
    disconnect() { gainDisconnected = true; },
  };
  const fakeSave = {
    getSettings: () => ({ sound: true, music: true, soundVolume: 0.8, musicVolume: 0.6 }),
  };
  const audio = new AudioManager(fakeSave);
  audio._unlocked = true;
  audio._ctx = {
    state: 'running',
    currentTime: 0,
    createOscillator: () => mockOsc,
    createGain: () => mockGain,
  };
  audio._sfxGain = mockGain;
  audio.playTone(440, 0.1, 0.05, 'sine');
  assert.equal(typeof mockOsc.onended, 'function');
  mockOsc.onended();
  assert.equal(oscDisconnected, true);
  assert.equal(gainDisconnected, true);
});

