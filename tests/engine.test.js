import test from 'node:test';
import assert from 'node:assert/strict';
import { BoardManager } from '../src/systems/BoardManager.js';
import { GravityManager } from '../src/systems/GravityManager.js';
import { findMatches, hasAnyMatch } from '../src/systems/MatchDetector.js';
import { SeededRandom } from '../src/systems/SeededRandom.js';
import { SwapManager } from '../src/systems/SwapManager.js';

function makeGrid(rows, startId = 1) {
  let id = startId;
  return rows.map((line, r) =>
    line.map((type, c) =>
      type === null
        ? null
        : {
            id: id++,
            type,
            specialType: null,
            row: r,
            column: c,
            animationState: 'idle',
            locked: false,
          }
    )
  );
}

test('MatchDetector catches horizontal and vertical runs of 3, 4, and 5', () => {
  const grid = makeGrid([
    ['ruby', 'ruby', 'ruby', 'ruby', 'ruby'],
    ['sapphire', 'emerald', 'sunstone', 'amethyst', 'azure'],
    ['sapphire', 'emerald', 'emerald', 'emerald', 'emerald'],
    ['sapphire', 'amethyst', 'azure', 'ruby', 'sunstone'],
    ['sapphire', 'sunstone', 'ruby', 'azure', 'amethyst'],
  ]);

  const res = findMatches(grid);
  const h5 = res.runs.find((r) => r.orientation === 'horizontal' && r.type === 'ruby');
  const h4 = res.runs.find((r) => r.orientation === 'horizontal' && r.type === 'emerald');
  const v4 = res.runs.find((r) => r.orientation === 'vertical' && r.type === 'sapphire');

  assert.equal(h5.length, 5);
  assert.equal(h4.length, 4);
  assert.equal(v4.length, 4);
  assert.equal(res.matchedCells.length, 13);
});

test('MatchDetector merges L, T, and cross overlaps without double-counting', () => {
  const cross = makeGrid([
    ['emerald', 'ruby', 'sapphire'],
    ['ruby', 'ruby', 'ruby'],
    ['azure', 'ruby', 'sunstone'],
  ]);

  const res = findMatches(cross);
  assert.equal(res.hasOverlap, true);
  assert.equal(res.runs.length, 2);
  assert.equal(res.groups.length, 1);
  assert.equal(res.groups[0].isOverlap, true);
  // Center (1,1) counted ONCE -> 3 + 3 - 1 = 5
  assert.equal(res.matchedCells.length, 5);
  assert.equal(res.matchedKeys.size, 5);
});

test('SwapManager rejects invalid/locked/non-adjacent swaps and consumes 0 moves', () => {
  const swapper = new SwapManager();
  const grid = makeGrid([
    ['ruby', 'sapphire', 'emerald'],
    ['sunstone', 'amethyst', 'azure'],
    ['sapphire', 'emerald', 'ruby'],
  ]);

  const before = grid.flat().map((c) => `${c.id}:${c.type}`);

  // Non-adjacent
  const nonAdj = swapper.attemptSwap(grid, { row: 0, col: 0 }, { row: 0, col: 2 });
  assert.equal(nonAdj.valid, false);
  assert.equal(nonAdj.movesConsumed, 0);

  // Diagonal
  const diag = swapper.attemptSwap(grid, { row: 0, col: 0 }, { row: 1, col: 1 });
  assert.equal(diag.valid, false);
  assert.equal(diag.movesConsumed, 0);

  // Invalid adjacent (reversed automatically)
  const invalid = swapper.attemptSwap(grid, { row: 0, col: 0 }, { row: 0, col: 1 });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.reason, 'no_match');
  assert.equal(invalid.movesConsumed, 0);
  assert.deepEqual(grid.flat().map((c) => `${c.id}:${c.type}`), before);

  // Locked crystal
  grid[0][0].locked = true;
  const locked = swapper.attemptSwap(grid, { row: 0, col: 0 }, { row: 0, col: 1 });
  assert.equal(locked.valid, false);
  assert.equal(locked.reason, 'locked');
  assert.equal(locked.movesConsumed, 0);
});

test('GravityManager removes duplicates once, compacts columns with preserved IDs, and refills completely', () => {
  const gravity = new GravityManager();
  const grid = makeGrid([
    ['ruby', 'sapphire', 'emerald'],
    ['sunstone', 'ruby', 'azure'],
    ['amethyst', 'ruby', 'ruby'],
    ['azure', 'emerald', 'sunstone'],
  ]);

  const topCrystalId = grid[0][1].id;
  // Intentionally pass duplicate match coordinate (1,1) twice
  const { removed, removedIds } = gravity.removeMatched(grid, [
    { row: 1, col: 1 },
    { row: 1, col: 1 },
    { row: 2, col: 1 },
  ]);

  assert.equal(removed.length, 2);
  assert.equal(removedIds.length, 2);
  assert.equal(grid[1][1], null);
  assert.equal(grid[2][1], null);

  const falls = gravity.applyGravity(grid);
  assert.equal(falls.length, 1);
  assert.equal(grid[2][1].id, topCrystalId);
  assert.equal(grid[2][1].row, 2);
  assert.equal(grid[0][1], null);
  assert.equal(grid[1][1], null);

  let nextId = 500;
  const refills = gravity.refillEmpty(grid, (r, c) => ({
    id: nextId++,
    type: 'azure',
    specialType: null,
    row: r,
    column: c,
    locked: false,
  }));

  assert.equal(refills.length, 2);
  assert.equal(gravity.assertIntegrity(grid), 12);
});

function loadBoardFixture(board, rows) {
  board.grid = rows.map((line, r) =>
    line.map((type, c) => board.createCrystal(type, r, c))
  );
}

test('BoardManager.resolveTurn triggers deterministic multi-step cascades and consumes strictly 1 move', () => {
  const board = new BoardManager({
    rows: 4,
    cols: 4,
    moves: 5,
    targetScore: 99999,
    rng: new SeededRandom(12),
  });
  // Swap (1,1) ruby <-> (1,2) emerald to form a vertical 3-ruby match in column 2.
  // Clearing (1,2),(2,2),(3,2) drops (0,2) sapphire to (3,2), aligning [sapphire, sapphire, sapphire]
  // across row 3 for an automatic horizontal cascade on step 2.
  loadBoardFixture(board, [
    ['emerald', 'sunstone', 'sapphire', 'azure'],
    ['amethyst', 'ruby', 'emerald', 'amethyst'],
    ['sunstone', 'azure', 'ruby', 'emerald'],
    ['amethyst', 'sapphire', 'ruby', 'sapphire'],
  ]);
  assert.equal(hasAnyMatch(board.grid), false);

  const outcome = board.resolveTurn({ row: 1, col: 1 }, { row: 1, col: 2 });
  assert.equal(outcome.valid, true);
  assert.equal(outcome.movesConsumed, 1);
  assert.equal(outcome.movesRemaining, 4);
  assert.equal(outcome.cascadeCount >= 2, true, `Expected >=2 cascades, got ${outcome.cascadeCount}`);
  assert.equal(outcome.steps[0].matches.matchedCells.length, 3);
  assert.equal(outcome.steps[1].matches.matchedCells.length, 3);
  assert.equal(hasAnyMatch(board.grid), false);
  assert.equal(board.gravityManager.assertIntegrity(board.grid), 16);
});

test('BoardManager enforces maxCascadeDepth to prevent infinite resolution loops', () => {
  const board = new BoardManager({
    rows: 4,
    cols: 4,
    moves: 3,
    targetScore: 99999,
    maxCascadeDepth: 2,
    rng: {
      seed: 1,
      pick: () => 'ruby',
      shuffle: (arr) => arr,
      next: () => 0,
      nextInt: () => 0,
    },
  });
  loadBoardFixture(board, [
    ['sapphire', 'emerald', 'sunstone', 'azure'],
    ['emerald', 'sunstone', 'azure', 'amethyst'],
    ['ruby', 'ruby', 'sapphire', 'emerald'],
    ['amethyst', 'azure', 'ruby', 'sunstone'],
  ]);

  // Refills always return ruby, which would cascade infinitely without the cap
  const outcome = board.resolveTurn({ row: 2, col: 2 }, { row: 3, col: 2 });
  assert.equal(outcome.valid, true);
  assert.equal(outcome.hitCascadeCap, true);
  assert.equal(outcome.steps.length, 2);
});

test('100 sequential random turns maintain board integrity, no lingering matches, and valid moves', () => {
  const board = new BoardManager({
    seed: 2026,
    moves: 120,
    targetScore: 9999999,
  });
  board.generate();

  let movesPlayed = 0;
  for (let i = 0; i < 100; i += 1) {
    const move = board.getHintMove();
    assert.ok(move, `Turn ${i}: board must have a valid move`);
    const outcome = board.resolveTurn(move.a, move.b);
    assert.equal(outcome.valid, true);
    assert.equal(outcome.movesConsumed, 1);
    assert.equal(outcome.movesRemaining >= 0, true);
    assert.equal(hasAnyMatch(board.grid), false, `Turn ${i}: lingering match remained`);
    assert.equal(board.gravityManager.assertIntegrity(board.grid), 64);
    movesPlayed += 1;
  }

  assert.equal(movesPlayed, 100);
  assert.equal(board.movesRemaining, 20);
  assert.equal(board.score > 0, true);
});
