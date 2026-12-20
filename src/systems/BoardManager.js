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

  createCrystal(type, row, col, specialType = null) {
    return {
      id: this._nextCrystalId++,
      type: specialType === 'prism' ? null : type,
      specialType,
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
          cell.specialType !== 'prism' &&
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
  _getMostCommonCrystalType() {
    const counts = this.getCrystalTypeCounts();
    let bestType = this.crystalTypes[0] ?? null;
    let bestCount = -1;
    for (const type of this.crystalTypes) {
      const c = counts[type] ?? 0;
      if (c > bestCount) {
        bestCount = c;
        bestType = type;
      }
    }
    return bestType;
  }

  _expandSpecialTargets(specialType, row, col, targetType = null) {
    const targets = [];
    if (specialType === 'beam_h') {
      for (let c = 0; c < this.cols; c += 1) targets.push({ row, col: c });
    } else if (specialType === 'beam_v') {
      for (let r = 0; r < this.rows; r += 1) targets.push({ row: r, col });
    } else if (specialType === 'nova') {
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (this.inBounds(row + dr, col + dc)) {
            targets.push({ row: row + dr, col: col + dc });
          }
        }
      }
    } else if (specialType === 'prism') {
      const resolvedType = targetType ?? this._getMostCommonCrystalType();
      if (resolvedType) {
        for (let r = 0; r < this.rows; r += 1) {
          for (let c = 0; c < this.cols; c += 1) {
            if (this.grid[r][c]?.type === resolvedType) {
              targets.push({ row: r, col: c });
            }
          }
        }
      }
    } else if (specialType === 'pulse') {
      const seen = new Set();
      for (let c = 0; c < this.cols; c += 1) {
        seen.add(`${row},${c}`);
        targets.push({ row, col: c });
      }
      for (let r = 0; r < this.rows; r += 1) {
        if (!seen.has(`${r},${col}`)) targets.push({ row: r, col });
      }
    } else if (specialType === 'hammer') {
      if (this.inBounds(row, col)) targets.push({ row, col });
    }
    return targets;
  }

  _mergeObstacleEvents(target, extra) {
    if (!extra) return;
    target.damaged.push(...extra.damaged);
    target.corruptedCleared += extra.corruptedCleared;
    target.obstaclesDestroyed += extra.obstaclesDestroyed;
    for (const [k, v] of Object.entries(extra.destroyedByType)) {
      target.destroyedByType[k] = (target.destroyedByType[k] ?? 0) + v;
    }
    for (const pk of extra.protectedKeys) {
      target.protectedKeys.add(pk);
    }
    target.destroyedStoneCells.push(...extra.destroyedStoneCells);
  }

  _planSpecialSpawns(matchSnapshot, protectedKeys, preferredCoords = []) {
    if (!matchSnapshot?.groups?.length) return [];
    const plans = [];
    const usedCoords = new Set();
    const prefKeys = preferredCoords
      .filter((p) => p && Number.isInteger(p.row) && Number.isInteger(p.col))
      .map((p) => `${p.row},${p.col}`);

    for (const group of matchSnapshot.groups) {
      let specialType = null;
      if (group.maxRunLength >= 5) {
        specialType = 'prism';
      } else if (group.isOverlap) {
        specialType = 'nova';
      } else if (group.maxRunLength === 4) {
        const fourRun = group.runs.find((r) => r.length === 4);
        specialType = fourRun?.orientation === 'vertical' ? 'beam_v' : 'beam_h';
      }
      if (!specialType) continue;

      const eligible = group.cells.filter((c) => {
        const k = `${c.row},${c.col}`;
        return !protectedKeys.has(k) && !usedCoords.has(k);
      });
      if (eligible.length === 0) continue;

      let chosen = eligible.find((c) => prefKeys.includes(`${c.row},${c.col}`));
      if (!chosen && group.isOverlap) {
        const counts = new Map();
        for (const run of group.runs) {
          for (const cell of run.cells) {
            const k = `${cell.row},${cell.col}`;
            counts.set(k, (counts.get(k) ?? 0) + 1);
          }
        }
        chosen = eligible.find((c) => (counts.get(`${c.row},${c.col}`) ?? 0) >= 2);
      }
      if (!chosen) {
        chosen = eligible[Math.floor(eligible.length / 2)];
      }

      const key = `${chosen.row},${chosen.col}`;
      usedCoords.add(key);
      plans.push({
        row: chosen.row,
        col: chosen.col,
        type: specialType === 'prism' ? null : group.type,
        specialType,
      });
    }
    return plans;
  }

  /**
   * Resolves a chain of clear -> chain specials -> spawn specials -> rescue spirits
   * -> gravity -> refill -> cascade steps and updates objectives immediately after each step.
   */
  _runResolutionLoop({
    initialMatches,
    initialSpecialEvents = null,
    baseClearable = null,
    initialSpecialsTriggered = [],
    preferredCoords = [],
    suppressInitialSpecialChain = false,
  }) {
    const steps = [];
    let currentMatches = initialMatches;
    let pendingSpecial = initialSpecialEvents;
    let pendingClearable = baseClearable;
    let pendingTriggered = initialSpecialsTriggered;
    let currentPreferred = preferredCoords;
    let cascadeLevel = 0;
    let totalCleared = 0;
    let totalPoints = 0;
    let hitCascadeCap = false;
    let totalVinesDamaged = 0;
    let totalSpiritsRescued = 0;
    let totalCorruptedCleared = 0;
    let totalSpecialsCreated = 0;
    let totalSpecialsTriggered = 0;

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
      const isSpecialStep = Boolean(pendingSpecial);
      const specialsTriggered = [];

      if (pendingSpecial) {
        obstacleEvents = pendingSpecial;
        clearTargets = [...(pendingClearable ?? [])];
        if (pendingTriggered.length > 0) {
          specialsTriggered.push(...pendingTriggered);
        }
        matchSnapshot = {
          runs: [],
          groups: [],
          matchedCells: [...clearTargets],
          matchedKeys: new Set(clearTargets.map((e) => `${e.row},${e.col}`)),
          hasOverlap: false,
        };
        pendingSpecial = null;
        pendingClearable = null;
        pendingTriggered = [];
      } else {
        obstacleEvents = this.obstacleManager.applyStepDamage(
          this.grid,
          currentMatches.matchedCells
        );
        clearTargets = [...currentMatches.matchedCells];
        matchSnapshot = currentMatches;
      }

      // Plan new special crystal spawns only for normal match groups
      const spawnPlans = isSpecialStep
        ? []
        : this._planSpecialSpawns(
            matchSnapshot,
            obstacleEvents.protectedKeys,
            currentPreferred
          );
      currentPreferred = [];

      // Chain-trigger any existing special crystals caught in this step
      const clearMap = new Map();
      for (const entry of clearTargets) {
        clearMap.set(`${entry.row},${entry.col}`, entry);
      }
      const skipChain = isSpecialStep && suppressInitialSpecialChain;
      suppressInitialSpecialChain = false;

      if (!skipChain) {
        const queue = [];
        const queuedIds = new Set();

        for (const entry of clearTargets) {
          const k = `${entry.row},${entry.col}`;
          if (obstacleEvents.protectedKeys.has(k)) continue;
          const cell = this.grid[entry.row]?.[entry.col];
          if (cell?.specialType && !queuedIds.has(cell.id)) {
            // Avoid re-triggering a special already emitted by a combo seed
            if (specialsTriggered.some((st) => st.id === cell.id)) continue;
            queuedIds.add(cell.id);
            queue.push({
              id: cell.id,
              row: entry.row,
              col: entry.col,
              specialType: cell.specialType,
              targetType: cell.specialType === 'prism' ? this._getMostCommonCrystalType() : null,
            });
          }
        }

        while (queue.length > 0) {
          const trig = queue.shift();
          const blastCells = this._expandSpecialTargets(
            trig.specialType,
            trig.row,
            trig.col,
            trig.targetType
          );
          specialsTriggered.push({
            id: trig.id,
            row: trig.row,
            col: trig.col,
            specialType: trig.specialType,
            targets: blastCells,
          });

          const chainEvents = this.obstacleManager.applySpecialHit(
            this.grid,
            blastCells,
            1,
            trig.specialType
          );
          this._mergeObstacleEvents(obstacleEvents, chainEvents);

          for (const extra of chainEvents.clearableCells) {
            const ek = `${extra.row},${extra.col}`;
            if (!clearMap.has(ek)) {
              clearMap.set(ek, extra);
              clearTargets.push(extra);
              const eCell = this.grid[extra.row]?.[extra.col];
              if (eCell?.specialType && !queuedIds.has(eCell.id)) {
                queuedIds.add(eCell.id);
                queue.push({
                  id: eCell.id,
                  row: extra.row,
                  col: extra.col,
                  specialType: eCell.specialType,
                  targetType:
                    eCell.specialType === 'prism' ? this._getMostCommonCrystalType() : null,
                });
              }
            }
          }
        }
      }

      matchSnapshot.matchedCells = [...clearTargets];
      matchSnapshot.matchedKeys = new Set(clearTargets.map((e) => `${e.row},${e.col}`));

      totalSpecialsTriggered += specialsTriggered.length;
      for (const d of obstacleEvents.damaged) {
        if (d.type === OBSTACLE_TYPES.VINES) totalVinesDamaged += 1;
      }
      totalCorruptedCleared += obstacleEvents.corruptedCleared;

      const { removed, removedIds } = this.gravityManager.removeMatched(
        this.grid,
        clearTargets,
        { protectedKeys: obstacleEvents.protectedKeys }
      );

      // Materialize newly forged specials into their vacated coordinates
      const specialsCreated = [];
      for (const plan of spawnPlans) {
        if (!this.inBounds(plan.row, plan.col) || this.grid[plan.row][plan.col]) continue;
        const created = this.createCrystal(plan.type, plan.row, plan.col, plan.specialType);
        this.grid[plan.row][plan.col] = created;
        specialsCreated.push({
          crystal: { ...created },
          id: created.id,
          row: plan.row,
          col: plan.col,
          type: created.type,
          specialType: created.specialType,
        });
      }
      totalSpecialsCreated += specialsCreated.length;

      // Rescue spirits & compact gravity iteratively; coalesce falls by entity id
      const stepRescued = [];
      const fallById = new Map();
      for (let pass = 0; pass < this.rows + 1; pass += 1) {
        const rescuedNow = this.gravityManager.rescueSpiritsAtExit(this.grid, this.rows - 1);
        if (rescuedNow.length > 0) {
          stepRescued.push(...rescuedNow);
        }
        const fallsNow = this.gravityManager.applyGravity(this.grid, {
          obstacleManager: this.obstacleManager,
        });
        for (const fall of fallsNow) {
          const prev = fallById.get(fall.id);
          if (prev) {
            prev.toRow = fall.toRow;
            prev.distance = prev.toRow - prev.fromRow;
          } else {
            fallById.set(fall.id, { ...fall });
          }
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
      const stepFalls = Array.from(fallById.values());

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
        obstacleEvents.damaged.length * 25 +
        stepRescued.length * 200 +
        specialsTriggered.length * 60;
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
        specialsCreated,
        specialsTriggered,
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
      totalSpecialsCreated,
      totalSpecialsTriggered,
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

    let loop;
    let comboType = null;
    if (swapOutcome.reason === 'special_combo') {
      comboType = swapOutcome.comboType;
      const center = swapOutcome.b;
      const targetMap = new Map();
      const addTarget = (r, c) => {
        if (!this.inBounds(r, c)) return;
        targetMap.set(`${r},${c}`, { row: r, col: c });
      };
      addTarget(swapOutcome.a.row, swapOutcome.a.col);
      addTarget(swapOutcome.b.row, swapOutcome.b.col);

      const triggeredSeed = [];
      const cellAtA = this.getCell(swapOutcome.a.row, swapOutcome.a.col);
      const cellAtB = this.getCell(swapOutcome.b.row, swapOutcome.b.col);

      if (comboType === 'prism_prism') {
        for (let r = 0; r < this.rows; r += 1) {
          for (let c = 0; c < this.cols; c += 1) addTarget(r, c);
        }
        triggeredSeed.push({
          id: cellAtB?.id ?? null,
          row: center.row,
          col: center.col,
          specialType: 'prism_prism',
          targets: Array.from(targetMap.values()),
        });
      } else if (comboType === 'prism_color') {
        const targetType =
          (swapOutcome.specialA === 'prism' ? swapOutcome.typeB : swapOutcome.typeA) ??
          this._getMostCommonCrystalType();
        const colorCells = this._expandSpecialTargets('prism', center.row, center.col, targetType);
        for (const p of colorCells) addTarget(p.row, p.col);
        triggeredSeed.push({
          id: cellAtA?.specialType === 'prism' ? cellAtA.id : cellAtB?.id ?? null,
          row: center.row,
          col: center.col,
          specialType: 'prism',
          targets: Array.from(targetMap.values()),
        });
      } else if (comboType.startsWith('prism_')) {
        const otherSpecial =
          swapOutcome.specialA === 'prism' ? swapOutcome.specialB : swapOutcome.specialA;
        const targetType =
          (swapOutcome.specialA === 'prism' ? swapOutcome.typeB : swapOutcome.typeA) ??
          this._getMostCommonCrystalType();
        const colorCells = this._expandSpecialTargets('prism', center.row, center.col, targetType);
        for (const p of colorCells) {
          addTarget(p.row, p.col);
          const extra = this._expandSpecialTargets(otherSpecial, p.row, p.col, targetType);
          for (const e of extra) addTarget(e.row, e.col);
        }
        triggeredSeed.push({
          id: cellAtB?.id ?? null,
          row: center.row,
          col: center.col,
          specialType: otherSpecial === 'nova' ? 'nova' : 'pulse',
          targets: Array.from(targetMap.values()),
        });
      } else if (comboType === 'beam_beam') {
        for (let c = 0; c < this.cols; c += 1) addTarget(center.row, c);
        for (let r = 0; r < this.rows; r += 1) addTarget(r, center.col);
        triggeredSeed.push({
          id: cellAtB?.id ?? null,
          row: center.row,
          col: center.col,
          specialType: 'pulse',
          targets: Array.from(targetMap.values()),
        });
      } else if (comboType === 'beam_nova') {
        for (let dr = -1; dr <= 1; dr += 1) {
          const rr = center.row + dr;
          if (rr >= 0 && rr < this.rows) {
            for (let c = 0; c < this.cols; c += 1) addTarget(rr, c);
          }
        }
        for (let dc = -1; dc <= 1; dc += 1) {
          const cc = center.col + dc;
          if (cc >= 0 && cc < this.cols) {
            for (let r = 0; r < this.rows; r += 1) addTarget(r, cc);
          }
        }
        triggeredSeed.push({
          id: cellAtB?.id ?? null,
          row: center.row,
          col: center.col,
          specialType: 'pulse',
          targets: Array.from(targetMap.values()),
        });
      } else if (comboType === 'nova_nova') {
        for (let dr = -2; dr <= 2; dr += 1) {
          for (let dc = -2; dc <= 2; dc += 1) addTarget(center.row + dr, center.col + dc);
        }
        triggeredSeed.push({
          id: cellAtB?.id ?? null,
          row: center.row,
          col: center.col,
          specialType: 'nova',
          targets: Array.from(targetMap.values()),
        });
      }

      if (cellAtA?.id && !triggeredSeed.some((t) => t.id === cellAtA.id)) {
        triggeredSeed.push({
          id: cellAtA.id,
          row: swapOutcome.a.row,
          col: swapOutcome.a.col,
          specialType: comboType,
          targets: [],
        });
      }

      const targets = Array.from(targetMap.values());
      const specialResult = this.obstacleManager.applySpecialHit(
        this.grid,
        targets,
        1,
        comboType
      );
      loop = this._runResolutionLoop({
        initialMatches: null,
        initialSpecialEvents: specialResult,
        baseClearable: specialResult.clearableCells,
        initialSpecialsTriggered: triggeredSeed,
        suppressInitialSpecialChain: comboType === 'prism_prism',
      });
    } else {
      loop = this._runResolutionLoop({
        initialMatches: swapOutcome.matches,
        preferredCoords: [swapOutcome.b, swapOutcome.a],
      });
    }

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
      reason: comboType ? 'special_combo' : 'matched',
      comboType,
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
    const currentStatus = this._publicStatus(this.objectiveManager.getStatus());
    if (currentStatus !== 'playing') {
      return {
        valid: false,
        reason: 'game_ended',
        type,
        targets: [],
        movesRemaining: this.movesRemaining,
        score: this.score,
        steps: [],
        cascadeCount: 0,
        totalCleared: 0,
        totalPoints: 0,
        hitCascadeCap: false,
        shuffled: false,
        totalVinesDamaged: 0,
        totalSpiritsRescued: 0,
        totalCorruptedCleared: 0,
        totalSpecialsCreated: 0,
        totalSpecialsTriggered: 0,
        objectives: this.objectiveManager.getSummary(),
        status: currentStatus,
      };
    }

    const targets = this._expandSpecialTargets(type, row, col, targetType);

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
    const postStatus = this._publicStatus(this.objectiveManager.getStatus());
    let shuffled = false;
    if (this.validMoves.length === 0 && postStatus === 'playing') {
      this.shuffle();
      shuffled = true;
    }

    return {
      valid: true,
      type,
      targets,
      movesRemaining: this.movesRemaining,
      score: this.score,
      ...loop,
      shuffled,
      objectives: this.objectiveManager.getSummary(),
      status: postStatus,
    };
  }

  /**
   * Crystal Swap booster: swaps two adjacent movable crystals regardless of
   * immediate match validity and resolves any matches/cascades without consuming a move.
   */
  forceSwapAndResolve(a, b) {
    const currentStatus = this._publicStatus(this.objectiveManager.getStatus());
    if (currentStatus !== 'playing') {
      return { valid: false, reason: 'game_ended' };
    }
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
        ? this._runResolutionLoop({
            initialMatches,
            preferredCoords: [b, a],
          })
        : {
            steps: [],
            cascadeCount: 0,
            totalCleared: 0,
            totalPoints: 0,
            hitCascadeCap: false,
            totalVinesDamaged: 0,
            totalSpiritsRescued: 0,
            totalCorruptedCleared: 0,
            totalSpecialsCreated: 0,
            totalSpecialsTriggered: 0,
          };

    this.validMoves = findValidMoves(this.grid);
    const postStatus = this._publicStatus(this.objectiveManager.getStatus());
    let shuffled = false;
    if (this.validMoves.length === 0 && postStatus === 'playing') {
      this.shuffle();
      shuffled = true;
    }

    return {
      valid: true,
      a,
      b,
      movesRemaining: this.movesRemaining,
      score: this.score,
      ...loop,
      shuffled,
      objectives: this.objectiveManager.getSummary(),
      status: postStatus,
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
        if (!cell || cell.isObstacle || cell.isSpirit || cell.locked || cell.specialType === 'prism' || !cell.type) continue;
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
