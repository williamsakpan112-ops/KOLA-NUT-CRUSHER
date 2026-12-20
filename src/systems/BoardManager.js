/**
 * Crystal Frontier — BoardManager (GDD Parts 4 & 6)
 * Coordinates MatchDetector, SwapManager, GravityManager, MoveFinder,
 * ObstacleManager, ObjectiveManager, and SeededRandom into a deterministic,
 * UI-independent match-3 engine.
 *
 * Guarantees:
 *   - 8x8 default grid with unique monotonic entity IDs
 *   - Zero initial matches & >= 1 legal move on generation and shuffle
 *   - Invalid swaps automatically reversed with 0 moves consumed
 *   - Valid swaps consume exactly 1 move (never negative)
 *   - Immediate deduplicated obstacle damage & objective updates per step
 *   - Spirit rescue when spirits reach the bottom exit row
 *   - Optional timer support via tickTimer(deltaSeconds, isPaused)
 *   - Full special-crystal interaction via triggerSpecialBlast(...)
 *   - Defensive maxCascadeDepth prevents infinite resolution loops
 */

import { CRYSTAL_TYPES, GAME_CONFIG } from '../data/config.js';
import { GravityManager } from './GravityManager.js';
import { createsImmediateMatch, findMatches, hasAnyMatch } from './MatchDetector.js';
import { findValidMoves, hasValidMove } from './MoveFinder.js';
import { ObjectiveManager } from './ObjectiveManager.js';
import { OBSTACLE_TYPES, ObstacleManager } from './ObstacleManager.js';
import { SeededRandom } from './SeededRandom.js';
import { SwapManager } from './SwapManager.js';

export class BoardManager {
  constructor(options = {}) {
    this.rows = options.rows ?? GAME_CONFIG.board.rows;
    this.cols = options.cols ?? GAME_CONFIG.board.cols;
    this.crystalTypes = options.crystalTypes ?? CRYSTAL_TYPES.map((crystal) => crystal.id);
    this.maxCascadeDepth = options.maxCascadeDepth ?? GAME_CONFIG.maxCascadeDepth;
    this.maxMoves = options.moves ?? 20;
    this.movesRemaining = this.maxMoves;
    this.targetScore = options.targetScore ?? 1500;
    this.score = 0;
    this.turnNumber = 0;
    this._stepSeq = 0;

    this._rng = options.rng ?? new SeededRandom(options.seed);
    this.swapManager = options.swapManager ?? new SwapManager(findMatches);
    this.gravityManager = options.gravityManager ?? new GravityManager();

    this._obstacleDefs = Array.isArray(options.obstacles) ? options.obstacles : [];
    this._objectiveDefs = Array.isArray(options.objectives) ? options.objectives : [];
    this.timerSeconds = options.timerSeconds ?? null;

    this.obstacleManager =
      options.obstacleManager ??
      new ObstacleManager({
        rows: this.rows,
        cols: this.cols,
        obstacles: this._obstacleDefs,
        vineSpreadInterval: options.vineSpreadInterval ?? null,
      });

    this.objectiveManager =
      options.objectiveManager ??
      new ObjectiveManager({
        objectives: this._objectiveDefs,
        moves: this.maxMoves,
        timerSeconds: this.timerSeconds,
        targetScore: this.targetScore,
      });

    this._nextCrystalId = 1;
    this.grid = [];
    this.validMoves = [];
  }

  get rngSeed() {
    return this._rng.seed;
  }

  createCrystal(type, row, col) {
    return {
      id: this._nextCrystalId++,
      type,
      specialType: null,
      row,
      column: col,
      animationState: 'idle',
      locked: false,
    };
  }

  createStone(row, col, layers = 1) {
    return {
      id: this._nextCrystalId++,
      type: null,
      isObstacle: true,
      obstacleType: OBSTACLE_TYPES.STONE,
      layers,
      maxLayers: layers,
      blocked: true,
      locked: true,
      row,
      column: col,
    };
  }

  createSpirit(row, col) {
    return {
      id: this._nextCrystalId++,
      type: null,
      isSpirit: true,
      blocked: true,
      locked: false,
      row,
      column: col,
    };
  }

  inBounds(row, col) {
    return this.swapManager.inBounds(this.grid, row, col);
  }

  getCell(row, col) {
    if (!this.inBounds(row, col)) return null;
    return this.grid[row][col];
  }

  isAdjacent(a, b) {
    return this.swapManager.isAdjacent(this.grid, a, b);
  }

  resetStats(moves = this.maxMoves, targetScore = this.targetScore, options = {}) {
    this.maxMoves = moves;
    this.movesRemaining = moves;
    this.targetScore = targetScore;
    this.score = 0;
    this.turnNumber = 0;
    this._stepSeq = 0;

    if (options.obstacles !== undefined) {
      this._obstacleDefs = Array.isArray(options.obstacles) ? options.obstacles : [];
    }
    if (options.objectives !== undefined) {
      this._objectiveDefs = Array.isArray(options.objectives) ? options.objectives : [];
    }
    if (options.timerSeconds !== undefined) {
      this.timerSeconds = options.timerSeconds;
    }

    this.obstacleManager.vineSpreadInterval = options.vineSpreadInterval ?? null;
    this.obstacleManager.reset(this._obstacleDefs, this.rows, this.cols);
    this._syncObjectives();
  }

  _syncObjectives() {
    this.objectiveManager.reset({
      moves: this.movesRemaining,
      timerSeconds: this.timerSeconds,
      targetScore: this.targetScore,
      objectives: this._objectiveDefs,
      initialCorrupted: this.obstacleManager.countRemaining(OBSTACLE_TYPES.CORRUPTED),
      initialSpirits: this.obstacleManager.spiritCoords.length,
    });
  }

  /**
   * Generates a fresh randomized board with configured obstacles/spirits,
   * zero initial matches, and >= 1 valid move.
   */
  generate(maxAttempts = 40) {
    this.obstacleManager.reset(this._obstacleDefs, this.rows, this.cols);

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      this._fillWithoutInitialMatches();
      this.obstacleManager.syncGridFlags(this.grid);
      this.validMoves = findValidMoves(this.grid);
      if (this.validMoves.length > 0 && !hasAnyMatch(this.grid)) {
        this._syncObjectives();
        return this.grid;
      }
    }

    this._fillWithoutInitialMatches();
    this._forceSingleValidSwap();
    this.obstacleManager.syncGridFlags(this.grid);
    this.validMoves = findValidMoves(this.grid);
    this._syncObjectives();
    return this.grid;
  }

  _fillWithoutInitialMatches() {
    this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));

    // Place solid stone blockers first
    for (const stone of this.obstacleManager.stoneCoords) {
      if (!this.inBounds(stone.row, stone.col)) continue;
      this.grid[stone.row][stone.col] = this.createStone(stone.row, stone.col, stone.layers);
    }

    // Place trapped forest spirits
    for (const sp of this.obstacleManager.spiritCoords) {
      if (!this.inBounds(sp.row, sp.col) || this.grid[sp.row][sp.col]) continue;
      this.grid[sp.row][sp.col] = this.createSpirit(sp.row, sp.col);
    }

    // Fill remaining slots with crystals avoiding initial 3-in-a-row matches
    for (let row = 0; row < this.rows; row += 1) {
      for (let col = 0; col < this.cols; col += 1) {
        if (this.grid[row][col]) continue;
        const candidates = [...this.crystalTypes];
        this._rng.shuffle(candidates);

        let chosen = candidates[0];
        for (const candidate of candidates) {
          if (!createsImmediateMatch(this.grid, row, col, candidate)) {
            chosen = candidate;
            break;
          }
        }
        this.grid[row][col] = this.createCrystal(chosen, row, col);
      }
    }
  }

  _forceSingleValidSwap() {
    const typeX = this.crystalTypes[0];
    const typeY = this.crystalTypes[1] ?? typeX;
    const safeType = this.crystalTypes[2] ?? typeY;

    const isFree = (r, c) => {
      const cell = this.getCell(r, c);
      return Boolean(
        cell &&
          !cell.isObstacle &&
          !cell.isSpirit &&
          !this.obstacleManager.isSwapBlocked(r, c, cell)
      );
    };

    for (let r = 0; r < this.rows - 1; r += 1) {
      for (let c = 0; c < this.cols - 2; c += 1) {
        if (isFree(r, c) && isFree(r, c + 1) && isFree(r, c + 2) && isFree(r + 1, c + 2)) {
          this.grid[r][c].type = typeX;
          this.grid[r][c + 1].type = typeX;
          this.grid[r][c + 2].type = typeY;
          this.grid[r + 1][c + 2].type = typeX;

          if (hasAnyMatch(this.grid)) {
            for (const [nr, nc] of [
              [r, c + 3],
              [r - 1, c],
              [r - 1, c + 1],
              [r + 1, c],
              [r + 1, c + 1],
            ]) {
              if (this.inBounds(nr, nc) && this.grid[nr][nc]?.type === typeX) {
                this.grid[nr][nc].type = safeType;
              }
            }
          }
          return;
        }
      }
    }
  }

  swapCells(a, b) {
    this.swapManager.swapCells(this.grid, a, b);
  }

  attemptSwap(a, b) {
    this.obstacleManager.syncGridFlags(this.grid);
    const result = this.swapManager.attemptSwap(this.grid, a, b);
    if (result.valid) {
      this.validMoves = findValidMoves(this.grid);
    }
    return result;
  }

  calculateStepPoints(matchCount, cascadeLevel) {
    if (matchCount <= 0) return 0;
    const basePerCrystal = matchCount >= 5 ? 80 : matchCount === 4 ? 65 : 50;
    const cascadeMultiplier = 1 + (cascadeLevel - 1) * 0.5;
    return Math.round(matchCount * basePerCrystal * cascadeMultiplier);
  }

  /**
   * Advances optional level countdown timer cleanly.
   */
  tickTimer(deltaSeconds, isPaused = false) {
    const res = this.objectiveManager.tickTimer(deltaSeconds, isPaused);
    return {
      ...res,
      status: this._publicStatus(res.status),
    };
  }

  _publicStatus(rawStatus) {
    if (rawStatus === 'victory') return 'victory';
    if (rawStatus === 'defeat_time') return 'defeat_time';
    if (rawStatus === 'defeat_moves') return 'defeat';
    return 'playing';
  }

  /**
   * Resolves a chain of clear -> rescue spirits -> gravity -> refill -> cascade
   * steps and updates objectives immediately after each step.
   */
  _runResolutionLoop({ initialMatches, initialSpecialEvents = null, baseClearable = null }) {
    const steps = [];
    let currentMatches = initialMatches;
    let pendingSpecial = initialSpecialEvents;
    let pendingClearable = baseClearable;
    let cascadeLevel = 0;
    let totalCleared = 0;
    let totalPoints = 0;
    let hitCascadeCap = false;
    let totalVinesDamaged = 0;
    let totalSpiritsRescued = 0;
    let totalCorruptedCleared = 0;

    while (
      pendingSpecial ||
      (currentMatches && currentMatches.matchedCells.length > 0)
    ) {
      cascadeLevel += 1;
      if (cascadeLevel > this.maxCascadeDepth) {
        hitCascadeCap = true;
        break;
      }

      let obstacleEvents;
      let clearTargets;
      let matchSnapshot;

      if (pendingSpecial) {
        obstacleEvents = pendingSpecial;
        clearTargets = pendingClearable ?? [];
        matchSnapshot = {
          runs: [],
          groups: [],
          matchedCells: clearTargets,
          matchedKeys: new Set(clearTargets.map((e) => `${e.row},${e.col}`)),
          hasOverlap: false,
        };
        pendingSpecial = null;
        pendingClearable = null;
      } else {
        obstacleEvents = this.obstacleManager.applyStepDamage(
          this.grid,
          currentMatches.matchedCells
        );
        clearTargets = currentMatches.matchedCells;
        matchSnapshot = currentMatches;
      }

      for (const d of obstacleEvents.damaged) {
        if (d.type === OBSTACLE_TYPES.VINES) totalVinesDamaged += 1;
      }
      totalCorruptedCleared += obstacleEvents.corruptedCleared;

      const { removed, removedIds } = this.gravityManager.removeMatched(
        this.grid,
        clearTargets,
        { protectedKeys: obstacleEvents.protectedKeys }
      );

      // Rescue spirits & compact gravity iteratively in case a spirit drops onto exit
      const stepRescued = [];
      const stepFalls = [];
      for (let pass = 0; pass < this.rows + 1; pass += 1) {
        const rescuedNow = this.gravityManager.rescueSpiritsAtExit(this.grid, this.rows - 1);
        if (rescuedNow.length > 0) {
          stepRescued.push(...rescuedNow);
        }
        const fallsNow = this.gravityManager.applyGravity(this.grid, {
          obstacleManager: this.obstacleManager,
        });
        if (fallsNow.length > 0) {
          stepFalls.push(...fallsNow);
        }
        if (rescuedNow.length === 0 && fallsNow.length === 0) break;
        // Re-check exit row if gravity moved anything down
        const postCheck = this.gravityManager.rescueSpiritsAtExit(this.grid, this.rows - 1);
        if (postCheck.length > 0) {
          stepRescued.push(...postCheck);
        } else {
          break;
        }
      }

      totalSpiritsRescued += stepRescued.length;

      const refills = this.gravityManager.refillEmpty(this.grid, (r, c) =>
        this.createCrystal(this._rng.pick(this.crystalTypes), r, c)
      );

      this.obstacleManager.syncGridFlags(this.grid);
      this.gravityManager.assertIntegrity(this.grid);

      const impactCount = Math.max(
        removed.length,
        removed.length + obstacleEvents.obstaclesDestroyed + stepRescued.length
      );
      const basePts = this.calculateStepPoints(removed.length, cascadeLevel);
      const bonusPts =
        obstacleEvents.damaged.length * 25 + stepRescued.length * 200;
      const pointsEarned = (impactCount > 0 ? basePts : 0) + bonusPts;

      this.score += pointsEarned;
      totalPoints += pointsEarned;
      totalCleared += removed.length;

      this._stepSeq += 1;
      const objResult = this.objectiveManager.applyEvents({
        eventKey: `turn_${this.turnNumber}_step_${this._stepSeq}`,
        clearedCrystals: removed,
        corruptedCleared: obstacleEvents.corruptedCleared,
        spiritsRescued: stepRescued.length,
        destroyedByType: obstacleEvents.destroyedByType,
        score: this.score,
      });

      steps.push({
        cascadeLevel,
        matches: matchSnapshot,
        removed,
        removedIds,
        obstacleEvents,
        rescuedSpirits: stepRescued,
        falls: stepFalls,
        refills,
        pointsEarned,
        scoreAfterStep: this.score,
        objectivesAfterStep: this.objectiveManager.getSummary(),
        completedObjectivesNow: objResult.completedNow,
      });

      currentMatches = findMatches(this.grid);
    }

    return {
      steps,
      cascadeCount: steps.length,
      totalCleared,
      totalPoints,
      hitCascadeCap,
      totalVinesDamaged,
      totalSpiritsRescued,
      totalCorruptedCleared,
    };
  }

  /**
   * Executes a complete player turn deterministically.
   */
  resolveTurn(a, b) {
    const currentStatus = this._publicStatus(this.objectiveManager.getStatus());
    if (currentStatus !== 'playing' || this.movesRemaining <= 0) {
      return {
        valid: false,
        reason: currentStatus === 'defeat_time' ? 'time_up' : 'no_moves_left',
        movesConsumed: 0,
        movesRemaining: this.movesRemaining,
        score: this.score,
        steps: [],
        cascadeCount: 0,
        totalCleared: 0,
        totalPoints: 0,
        hitCascadeCap: false,
        shuffled: false,
        vineSpread: null,
        objectives: this.objectiveManager.getSummary(),
        status: currentStatus === 'playing' ? 'defeat' : currentStatus,
      };
    }

    this.obstacleManager.syncGridFlags(this.grid);
    const swapOutcome = this.swapManager.attemptSwap(this.grid, a, b);
    if (!swapOutcome.valid) {
      return {
        valid: false,
        reason: swapOutcome.reason,
        movesConsumed: 0,
        movesRemaining: this.movesRemaining,
        score: this.score,
        a,
        b,
        steps: [],
        cascadeCount: 0,
        totalCleared: 0,
        totalPoints: 0,
        hitCascadeCap: false,
        shuffled: false,
        vineSpread: null,
        objectives: this.objectiveManager.getSummary(),
        status: 'playing',
      };
    }

    // Valid swap -> consume strictly 1 move, clamped at 0
    this.turnNumber += 1;
    this.movesRemaining = Math.max(0, this.movesRemaining - 1);
    this.objectiveManager.setMovesRemaining(this.movesRemaining);

    const loop = this._runResolutionLoop({ initialMatches: swapOutcome.matches });

    // Optional vine spread rule (only if level configures vineSpreadInterval)
    const vineSpread = this.obstacleManager.tryVineSpread(
      this.grid,
      this._rng,
      this.turnNumber,
      loop.totalVinesDamaged
    );

    this.validMoves = findValidMoves(this.grid);
    const postStatus = this._publicStatus(this.objectiveManager.getStatus());

    let shuffled = false;
    if (this.validMoves.length === 0 && postStatus === 'playing') {
      this.shuffle();
      shuffled = true;
    }

    return {
      valid: true,
      reason: 'matched',
      movesConsumed: 1,
      movesRemaining: this.movesRemaining,
      score: this.score,
      a,
      b,
      ...loop,
      shuffled,
      vineSpread,
      objectives: this.objectiveManager.getSummary(),
      status: postStatus,
    };
  }

  /**
   * Triggers a special crystal effect (Energy Beam, Vertical Surge, Nova Bomb,
   * Prism Core, or Hammer booster) against obstacles & crystals cleanly.
   */
  triggerSpecialBlast({ type, row, col, targetType = null, damage = 1, consumeMove = false }) {
    const targets = [];

    if (type === 'beam_h') {
      for (let c = 0; c < this.cols; c += 1) targets.push({ row, col: c });
    } else if (type === 'beam_v') {
      for (let r = 0; r < this.rows; r += 1) targets.push({ row: r, col });
    } else if (type === 'nova') {
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (this.inBounds(row + dr, col + dc)) {
            targets.push({ row: row + dr, col: col + dc });
          }
        }
      }
    } else if (type === 'prism' && targetType) {
      for (let r = 0; r < this.rows; r += 1) {
        for (let c = 0; c < this.cols; c += 1) {
          if (this.grid[r][c]?.type === targetType) {
            targets.push({ row: r, col: c });
          }
        }
      }
    } else if (type === 'hammer') {
      if (this.inBounds(row, col)) targets.push({ row, col });
    } else if (type === 'pulse') {
      const seen = new Set();
      for (let c = 0; c < this.cols; c += 1) {
        seen.add(`${row},${c}`);
        targets.push({ row, col: c });
      }
      for (let r = 0; r < this.rows; r += 1) {
        if (!seen.has(`${r},${col}`)) targets.push({ row: r, col });
      }
    }

    if (consumeMove && this.movesRemaining > 0) {
      this.movesRemaining = Math.max(0, this.movesRemaining - 1);
      this.objectiveManager.setMovesRemaining(this.movesRemaining);
    }

    this.turnNumber += 1;
    const specialResult = this.obstacleManager.applySpecialHit(
      this.grid,
      targets,
      damage,
      type
    );

    const loop = this._runResolutionLoop({
      initialMatches: null,
      initialSpecialEvents: specialResult,
      baseClearable: specialResult.clearableCells,
    });

    this.validMoves = findValidMoves(this.grid);
    return {
      valid: true,
      type,
      targets,
      movesRemaining: this.movesRemaining,
      score: this.score,
      ...loop,
      objectives: this.objectiveManager.getSummary(),
      status: this._publicStatus(this.objectiveManager.getStatus()),
    };
  }

  /**
   * Crystal Swap booster: swaps two adjacent movable crystals regardless of
   * immediate match validity and resolves any matches/cascades without consuming a move.
   */
  forceSwapAndResolve(a, b) {
    if (!this.isAdjacent(a, b)) return { valid: false, reason: 'not_adjacent' };
    this.obstacleManager.syncGridFlags(this.grid);
    const cellA = this.getCell(a.row, a.col);
    const cellB = this.getCell(b.row, b.col);
    if (!cellA || !cellB || cellA.isObstacle || cellB.isObstacle || cellA.locked || cellB.locked) {
      return { valid: false, reason: 'locked' };
    }

    this.swapCells(a, b);
    const initialMatches = findMatches(this.grid);
    const loop =
      initialMatches.matchedCells.length > 0
        ? this._runResolutionLoop({ initialMatches })
        : {
            steps: [],
            cascadeCount: 0,
            totalCleared: 0,
            totalPoints: 0,
            hitCascadeCap: false,
            totalVinesDamaged: 0,
            totalSpiritsRescued: 0,
            totalCorruptedCleared: 0,
          };

    this.validMoves = findValidMoves(this.grid);
    return {
      valid: true,
      a,
      b,
      movesRemaining: this.movesRemaining,
      score: this.score,
      ...loop,
      objectives: this.objectiveManager.getSummary(),
      status: this._publicStatus(this.objectiveManager.getStatus()),
    };
  }

  /**
   * Extra Move booster: adds moves (and bonus seconds on timed levels).
   */
  addExtraMoves(amount = 5, bonusSeconds = 15) {
    this.movesRemaining += amount;
    this.objectiveManager.setMovesRemaining(this.movesRemaining);
    if (this.timerSeconds !== null && this.objectiveManager.timeRemaining !== null) {
      this.objectiveManager.timeRemaining += bonusSeconds;
    }
    return {
      movesRemaining: this.movesRemaining,
      timeRemaining: this.objectiveManager.timeRemaining,
    };
  }

  /**
   * Shuffles unlocked normal crystal types while preserving stones, spirits,
   * locked crystals, and unique IDs.
   */
  shuffle(maxAttempts = 40) {
    const slots = [];
    const types = [];
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const cell = this.grid[r][c];
        if (!cell || cell.isObstacle || cell.isSpirit || cell.locked) continue;
        slots.push(cell);
        types.push(cell.type);
      }
    }

    if (slots.length < 3) {
      this.validMoves = findValidMoves(this.grid);
      return this.grid;
    }

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      this._rng.shuffle(types);
      for (let i = 0; i < slots.length; i += 1) {
        slots[i].type = types[i];
      }

      if (!hasAnyMatch(this.grid) && hasValidMove(this.grid)) {
        this.validMoves = findValidMoves(this.grid);
        return this.grid;
      }
    }

    this._forceSingleValidSwap();
    this.validMoves = findValidMoves(this.grid);
    return this.grid;
  }

  hasInitialMatches() {
    return hasAnyMatch(this.grid);
  }

  findMatches() {
    return findMatches(this.grid);
  }

  findValidMoves() {
    this.obstacleManager.syncGridFlags(this.grid);
    this.validMoves = findValidMoves(this.grid);
    return this.validMoves;
  }

  getHintMove() {
    const moves = this.findValidMoves();
    return moves.length > 0 ? moves[0] : null;
  }

  getCrystalTypeCounts() {
    const counts = {};
    for (const type of this.crystalTypes) counts[type] = 0;
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const cell = this.grid[r][c];
        if (cell && cell.type) counts[cell.type] = (counts[cell.type] ?? 0) + 1;
      }
    }
    return counts;
  }

  snapshot() {
    return this.grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  }
}
