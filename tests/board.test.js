import test from 'node:test';
import assert from 'node:assert/strict';
import { CRYSTAL_TYPES } from '../src/data/config.js';
import { BoardManager } from '../src/systems/BoardManager.js';
import { findMatches, hasAnyMatch } from '../src/systems/MatchDetector.js';
import { findValidMoves, hasValidMove } from '../src/systems/MoveFinder.js';
import { SeededRandom } from '../src/systems/SeededRandom.js';

function makeGrid(rows) {
  let id = 1;
  return rows.map((line, r) =>
    line.map((type, c) => ({
      id: id++,
      type,
      specialType: null,
      row: r,
      column: c,
      locked: false,
    }))
  );
}

test('BoardManager generates an 8x8 board with all 6 crystal types, unique IDs, and synced coordinates', () => {
  const board = new BoardManager({ seed: 20261219 });
  board.generate();

  assert.equal(board.grid.length, 8);
  assert.equal(board.grid[0].length, 8);

  const ids = new Set();
  const seenTypes = new Set();
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const cell = board.getCell(r, c);
      assert.ok(cell, `Expected crystal at (${r},${c})`);
      assert.equal(cell.row, r);
      assert.equal(cell.column, c);
      assert.equal(ids.has(cell.id), false, 'Crystal IDs must be unique');
      ids.add(cell.id);
      seenTypes.add(cell.type);
    }
  }

  assert.equal(ids.size, 64);
  for (const def of CRYSTAL_TYPES) {
    assert.equal(seenTypes.has(def.id), true, `Expected crystal type ${def.id} on generated board`);
  }
});

test('100 random boards have zero initial matches and at least one valid move', () => {
  for (let seed = 1; seed <= 100; seed += 1) {
    const board = new BoardManager({ seed });
    board.generate();
    assert.equal(hasAnyMatch(board.grid), false, `Seed ${seed} had initial match`);
    assert.equal(hasValidMove(board.grid), true, `Seed ${seed} had no valid move`);
  }
});

test('SeededRandom reproduces identical boards for equal seeds and differs across seeds', () => {
  const b1 = new BoardManager({ seed: 42 });
  const b2 = new BoardManager({ seed: 42 });
  const b3 = new BoardManager({ seed: 43 });

  b1.generate();
  b2.generate();
  b3.generate();

  const sig = (board) => board.grid.flat().map((c) => c.type).join(',');
  assert.equal(sig(b1), sig(b2));
  assert.notEqual(sig(b1), sig(b3));
});

test('MatchDetector detects horizontal, vertical, and overlapping L/T matches without duplicates', () => {
  const grid = makeGrid([
    ['ruby', 'ruby', 'ruby', 'sapphire'],
    ['ruby', 'emerald', 'sunstone', 'sapphire'],
    ['ruby', 'azure', 'amethyst', 'sapphire'],
    ['emerald', 'sunstone', 'azure', 'amethyst'],
  ]);

  const result = findMatches(grid);
  assert.equal(result.runs.length, 3);
  // (0,0) is shared by H-run and V-run of ruby -> 3 + 3 - 1 + 3 = 8 unique cells
  assert.equal(result.matchedCells.length, 8);
  assert.equal(result.matchedKeys.size, 8);
});

test('BoardManager enforces cardinal adjacency and validates/reverses swaps correctly', () => {
  const board = new BoardManager({ seed: 108 });
  board.generate();

  assert.equal(board.isAdjacent({ row: 2, col: 3 }, { row: 2, col: 4 }), true);
  assert.equal(board.isAdjacent({ row: 2, col: 3 }, { row: 3, col: 3 }), true);
  assert.equal(board.isAdjacent({ row: 2, col: 3 }, { row: 3, col: 4 }), false);
  assert.equal(board.isAdjacent({ row: 2, col: 3 }, { row: 2, col: 3 }), false);

  // Pick a guaranteed valid move from MoveFinder
  const validMoves = findValidMoves(board.grid);
  assert.ok(validMoves.length > 0);
  const chosen = validMoves[0];
  const idA = board.getCell(chosen.a.row, chosen.a.col).id;
  const idB = board.getCell(chosen.b.row, chosen.b.col).id;

  const swapResult = board.attemptSwap(chosen.a, chosen.b);
  assert.equal(swapResult.valid, true);
  assert.ok(swapResult.matches.matchedCells.length >= 3);
  assert.equal(board.getCell(chosen.a.row, chosen.a.col).id, idB);
  assert.equal(board.getCell(chosen.b.row, chosen.b.col).id, idA);
  assert.equal(board.getCell(chosen.a.row, chosen.a.col).row, chosen.a.row);
  assert.equal(board.getCell(chosen.b.row, chosen.b.col).column, chosen.b.col);

  // Test invalid swap reversal on a deterministic fresh board
  const fresh = new BoardManager({ seed: 999 });
  fresh.generate();
  const validSet = new Set(
    fresh.findValidMoves().map((m) => `${m.a.row},${m.a.col}-${m.b.row},${m.b.col}`)
  );
  let invalidPair = null;
  for (let r = 0; r < 8 && !invalidPair; r += 1) {
    for (let c = 0; c < 7 && !invalidPair; c += 1) {
      const key = `${r},${c}-${r},${c + 1}`;
      if (!validSet.has(key)) {
        invalidPair = { a: { row: r, col: c }, b: { row: r, col: c + 1 } };
      }
    }
  }
  assert.ok(invalidPair);
  const before = fresh.snapshot().map((row) => row.map((c) => `${c.id}:${c.type}`));
  const invalidResult = fresh.attemptSwap(invalidPair.a, invalidPair.b);
  assert.equal(invalidResult.valid, false);
  const after = fresh.snapshot().map((row) => row.map((c) => `${c.id}:${c.type}`));
  assert.deepEqual(after, before);
});

test('BoardManager.shuffle preserves crystal IDs, avoids initial matches, and guarantees a valid move', () => {
  const board = new BoardManager({ rng: new SeededRandom(777) });
  board.generate();
  const originalIds = new Set(board.grid.flat().map((c) => c.id));

  board.shuffle();
  const afterIds = new Set(board.grid.flat().map((c) => c.id));

  assert.deepEqual(afterIds, originalIds);
  assert.equal(hasAnyMatch(board.grid), false);
  assert.equal(hasValidMove(board.grid), true);
});
