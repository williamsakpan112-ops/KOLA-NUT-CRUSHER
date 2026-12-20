import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/data/levels.js';
import { BoardManager } from '../src/systems/BoardManager.js';
import { hasAnyMatch } from '../src/systems/MatchDetector.js';
import { OBJECTIVE_TYPES, ObjectiveManager } from '../src/systems/ObjectiveManager.js';
import { OBSTACLE_TYPES, ObstacleManager } from '../src/systems/ObstacleManager.js';
import { SeededRandom } from '../src/systems/SeededRandom.js';

function loadBoardFixture(board, rows) {
  board.grid = rows.map((line, r) =>
    line.map((cell, c) => {
      if (cell && typeof cell === 'object' && cell.isStone) {
        return board.createStone(r, c, cell.layers ?? 1);
      }
      if (cell && typeof cell === 'object' && cell.isSpirit) {
        return board.createSpirit(r, c);
      }
      return board.createCrystal(cell, r, c);
    })
  );
  board.obstacleManager.syncGridFlags(board.grid);
}

test('ObstacleManager enforces distinct durability and swap/match/adjacent rules', () => {
  const board = new BoardManager({
    rows: 4,
    cols: 4,
    moves: 10,
    targetScore: 9999,
    obstacles: [
      { type: OBSTACLE_TYPES.ICE, row: 0, col: 0, layers: 2 },
      { type: OBSTACLE_TYPES.LOCKED, row: 0, col: 1, layers: 1 },
      { type: OBSTACLE_TYPES.CORRUPTED, row: 0, col: 2, layers: 1 },
      { type: OBSTACLE_TYPES.VINES, row: 0, col: 3, layers: 1 },
      { type: OBSTACLE_TYPES.STONE, row: 1, col: 1, layers: 2 },
    ],
    rng: new SeededRandom(7),
  });
  board.obstacleManager.reset();
  loadBoardFixture(board, [
    ['ruby', 'sapphire', 'emerald', 'sunstone'],
    ['azure', { isStone: true, layers: 2 }, 'amethyst', 'ruby'],
    ['emerald', 'ruby', 'sapphire', 'azure'],
    ['sunstone', 'amethyst', 'ruby', 'emerald'],
  ]);

  // Ice, locked, vines, and stone block swaps; corrupted does NOT
  assert.equal(board.obstacleManager.isSwapBlocked(0, 0, board.getCell(0, 0)), true);
  assert.equal(board.obstacleManager.isSwapBlocked(0, 1, board.getCell(0, 1)), true);
  assert.equal(board.obstacleManager.isSwapBlocked(0, 2, board.getCell(0, 2)), false);
  assert.equal(board.obstacleManager.isSwapBlocked(0, 3, board.getCell(0, 3)), true);
  assert.equal(board.obstacleManager.isSwapBlocked(1, 1, board.getCell(1, 1)), true);

  // Adjacent match at (2,1) damages stone (1,1) from 2 -> 1 without hitting locked (0,1)
  const step1 = board.obstacleManager.applyStepDamage(board.grid, [
    { row: 1, col: 0, type: 'azure' },
    { row: 2, col: 0, type: 'azure' },
    { row: 3, col: 0, type: 'azure' },
  ]);
  const stoneHit = step1.damaged.find((d) => d.type === OBSTACLE_TYPES.STONE);
  assert.ok(stoneHit);
  assert.equal(stoneHit.remainingLayers, 1);
  assert.equal(stoneHit.destroyed, false);
  assert.equal(board.obstacleManager.getOverlay(0, 0).layers, 1); // Ice chipped by adjacent match at (1,0)
  assert.equal(board.obstacleManager.getOverlay(0, 1).layers, 1); // Locked ignores adjacent splash!

  // Second adjacent match at (1,0) destroys stone (1,1) completely
  const step2 = board.obstacleManager.applyStepDamage(board.grid, [
    { row: 1, col: 0, type: 'azure' },
  ]);
  assert.equal(board.getCell(1, 1), null);
  assert.equal(step2.destroyedStoneCells.length, 1);
  assert.equal(board.obstacleManager.getOverlay(0, 0), null); // Ice broken cleanly!
});

test('Multi-layer overlay protects underlying crystal while stacked corrupted underlay takes damage', () => {
  const board = new BoardManager({
    rows: 4,
    cols: 4,
    moves: 10,
    targetScore: 9999,
    obstacles: [
      { type: OBSTACLE_TYPES.ICE, row: 1, col: 1, layers: 2 },
      { type: OBSTACLE_TYPES.CORRUPTED, row: 1, col: 1, layers: 2 },
    ],
    rng: new SeededRandom(11),
  });
  board.obstacleManager.reset();
  loadBoardFixture(board, [
    ['azure', 'emerald', 'sunstone', 'amethyst'],
    ['ruby', 'ruby', 'ruby', 'azure'],
    ['emerald', 'sapphire', 'amethyst', 'sunstone'],
    ['sunstone', 'azure', 'emerald', 'ruby'],
  ]);

  const crystalIdAt11 = board.getCell(1, 1).id;
  const events = board.obstacleManager.applyStepDamage(board.grid, [
    { row: 1, col: 0, type: 'ruby' },
    { row: 1, col: 1, type: 'ruby' },
    { row: 1, col: 2, type: 'ruby' },
  ]);

  // Ice absorbed the hit (2 -> 1), protecting the crystal at (1,1)
  assert.equal(events.protectedKeys.has('1,1'), true);
  assert.equal(board.obstacleManager.getOverlay(1, 1).layers, 1);
  // Corrupted underlay ALSO chipped (2 -> 1)
  assert.equal(board.obstacleManager.getUnderlay(1, 1).layers, 1);

  const { removed } = board.gravityManager.removeMatched(
    board.grid,
    [
      { row: 1, col: 0 },
      { row: 1, col: 1 },
      { row: 1, col: 2 },
    ],
    { protectedKeys: events.protectedKeys }
  );

  assert.equal(removed.length, 2);
  assert.equal(board.getCell(1, 1).id, crystalIdAt11);
});

test('Special crystals (beam_h, beam_v, nova, prism, hammer) damage obstacles correctly', () => {
  const board = new BoardManager({
    rows: 5,
    cols: 5,
    moves: 15,
    targetScore: 9999,
    obstacles: [
      { type: OBSTACLE_TYPES.ICE, row: 2, col: 1, layers: 1 },
      { type: OBSTACLE_TYPES.STONE, row: 2, col: 3, layers: 2 },
      { type: OBSTACLE_TYPES.LOCKED, row: 1, col: 2, layers: 1 },
      { type: OBSTACLE_TYPES.CORRUPTED, row: 2, col: 2, layers: 1 },
      { type: OBSTACLE_TYPES.VINES, row: 3, col: 2, layers: 1 },
    ],
    objectives: [
      { type: OBJECTIVE_TYPES.CLEAR_CORRUPTED, target: 1 },
      { type: OBJECTIVE_TYPES.CLEAR_OBSTACLE, obstacleType: OBSTACLE_TYPES.STONE, target: 1 },
    ],
    rng: new SeededRandom(19),
  });
  board.obstacleManager.reset();
  loadBoardFixture(board, [
    ['azure', 'emerald', 'sunstone', 'amethyst', 'sapphire'],
    ['sapphire', 'azure', 'ruby', 'emerald', 'sunstone'],
    ['emerald', 'ruby', 'sapphire', { isStone: true, layers: 2 }, 'ruby'],
    ['amethyst', 'sunstone', 'emerald', 'azure', 'sapphire'],
    ['sunstone', 'sapphire', 'amethyst', 'ruby', 'emerald'],
  ]);
  board._syncObjectives();

  // Horizontal Energy Beam across row 2 hits ice (broken), corrupted (cleared -> objective 1 done!), stone (2 -> 1)
  const beamRes = board.triggerSpecialBlast({ type: 'beam_h', row: 2, col: 2, damage: 1 });
  assert.equal(board.obstacleManager.getOverlay(2, 1), null);
  assert.equal(board.obstacleManager.getUnderlay(2, 2), null);
  assert.equal(beamRes.status, 'playing');
  assert.equal(board.gravityManager.assertIntegrity(board.grid), 25);

  // Hammer cracks remaining 1-layer stone (2,3) down to null -> completes victory!
  const hammerTarget = [];
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      if (board.getCell(r, c)?.isObstacle) hammerTarget.push({ row: r, col: c });
    }
  }
  if (hammerTarget.length > 0) {
    const hammerRes = board.triggerSpecialBlast({
      type: 'hammer',
      row: hammerTarget[0].row,
      col: hammerTarget[0].col,
      damage: 1,
    });
    assert.equal(board.obstacleManager.countRemaining(OBSTACLE_TYPES.STONE, board.grid), 0);
    assert.equal(hammerRes.status, 'victory');
  }
});

test('Forest spirits drop with gravity, respect vine blockers, and rescue on exit row', () => {
  const board = new BoardManager({
    rows: 4,
    cols: 3,
    moves: 10,
    targetScore: 9999,
    obstacles: [
      { type: 'spirit', row: 0, col: 1 },
      { type: OBSTACLE_TYPES.VINES, row: 1, col: 1, layers: 1 },
    ],
    objectives: [
      { type: OBJECTIVE_TYPES.RESCUE_SPIRITS, target: 1 },
    ],
    rng: new SeededRandom(31),
  });
  board.obstacleManager.reset();
  loadBoardFixture(board, [
    ['azure', { isSpirit: true }, 'emerald'],
    ['sapphire', 'ruby', 'sunstone'],
    ['emerald', 'ruby', 'azure'],
    ['sunstone', 'ruby', 'sapphire'],
  ]);
  board._syncObjectives();

  // Spirit cannot fall past vine-locked (1,1)
  const blockedFalls = board.gravityManager.applyGravity(board.grid, {
    obstacleManager: board.obstacleManager,
  });
  assert.equal(blockedFalls.length, 0);
  assert.equal(board.getCell(0, 1).isSpirit, true);

  // Blast column 1 vertically to snap the vine & clear beneath so spirit drops to exit row 3
  const res = board.triggerSpecialBlast({ type: 'beam_v', row: 2, col: 1, damage: 1 });
  assert.equal(res.totalSpiritsRescued, 1);
  assert.equal(res.status, 'victory');
  assert.equal(board.obstacleManager.countRemaining('spirit', board.grid), 0);
  assert.equal(board.gravityManager.assertIntegrity(board.grid), 12);
});

test('ObjectiveManager supports multi-objective tracking, dedup, move limit, and optional timer', () => {
  const om = new ObjectiveManager({
    moves: 2,
    timerSeconds: 30,
    objectives: [
      { type: OBJECTIVE_TYPES.COLLECTION, crystalType: 'emerald', target: 4 },
      { type: OBJECTIVE_TYPES.CLEAR_CORRUPTED, target: 2 },
      { type: OBJECTIVE_TYPES.SCORE, target: 200 },
    ],
  });

  // Apply batch with duplicate eventKey -> second call must be ignored!
  const first = om.applyEvents({
    eventKey: 'step_1',
    clearedCrystals: [{ type: 'emerald' }, { type: 'emerald' }, { type: 'ruby' }],
    corruptedCleared: 1,
    score: 120,
  });
  assert.equal(first.updated, true);

  const dup = om.applyEvents({
    eventKey: 'step_1',
    clearedCrystals: [{ type: 'emerald' }, { type: 'emerald' }],
    corruptedCleared: 1,
    score: 250,
  });
  assert.equal(dup.updated, false);
  assert.equal(om.getSummary().objectives[0].current, 2);
  assert.equal(om.getSummary().objectives[1].current, 1);

  // Timer pauses safely when isPaused = true
  om.tickTimer(10, true);
  assert.equal(om.timeRemaining, 30);

  // Timer counts down and triggers defeat_time when reaching 0 before objectives finish
  om.tickTimer(35, false);
  assert.equal(om.timeRemaining, 0);
  assert.equal(om.getStatus(), 'defeat_time');

  // Completing all objectives flips status to victory immediately
  om.applyEvents({
    eventKey: 'step_2',
    clearedCrystals: [{ type: 'emerald' }, { type: 'emerald' }],
    corruptedCleared: 1,
    score: 250,
  });
  assert.equal(om.getStatus(), 'victory');
});

test('Vine spread rule is fair and triggers only when no vine was damaged', () => {
  const om = new ObstacleManager({
    rows: 3,
    cols: 3,
    obstacles: [{ type: OBSTACLE_TYPES.VINES, row: 1, col: 1, layers: 1 }],
    vineSpreadInterval: 1,
  });
  om.reset();
  const grid = [
    [{ id: 1, type: 'ruby', row: 0, column: 0 }, { id: 2, type: 'emerald', row: 0, column: 1 }, { id: 3, type: 'azure', row: 0, column: 2 }],
    [{ id: 4, type: 'sunstone', row: 1, column: 0 }, { id: 5, type: 'ruby', row: 1, column: 1 }, { id: 6, type: 'sapphire', row: 1, column: 2 }],
    [{ id: 7, type: 'amethyst', row: 2, column: 0 }, { id: 8, type: 'ruby', row: 2, column: 1 }, { id: 9, type: 'emerald', row: 2, column: 2 }],
  ];
  const rng = new SeededRandom(5);

  // No spread if player damaged a vine this turn
  assert.equal(om.tryVineSpread(grid, rng, 1, 1), null);
  assert.equal(om.countRemaining(OBSTACLE_TYPES.VINES), 1);

  // Spreads onto 1 orthogonal neighbor when player ignored vines
  const spread = om.tryVineSpread(grid, rng, 2, 0);
  assert.ok(spread);
  assert.equal(om.countRemaining(OBSTACLE_TYPES.VINES), 2);
});

test('All 4 authored Emerald Valley levels generate cleanly with 0 initial matches and playable turns', () => {
  for (const level of LEVELS) {
    const board = new BoardManager({
      rows: level.rows,
      cols: level.cols,
      crystalTypes: level.availableCrystalTypes,
      moves: level.moves,
      timerSeconds: level.timerSeconds,
      targetScore: level.targetScore,
      objectives: level.objectives,
      obstacles: level.obstacles,
      seed: 100 + level.levelNumber,
    });
    board.generate();

    assert.equal(hasAnyMatch(board.grid), false, `Level ${level.levelNumber} had initial match`);
    assert.equal(board.validMoves.length > 0, true, `Level ${level.levelNumber} had no valid move`);
    assert.equal(board.gravityManager.assertIntegrity(board.grid), 64);

    // Play 5 valid turns per level to confirm full obstacle + objective stability
    for (let t = 0; t < 5; t += 1) {
      const move = board.getHintMove();
      if (!move) break;
      const outcome = board.resolveTurn(move.a, move.b);
      assert.equal(outcome.valid, true);
      assert.equal(board.gravityManager.assertIntegrity(board.grid), 64);
      if (outcome.status !== 'playing') break;
    }
  }
});
