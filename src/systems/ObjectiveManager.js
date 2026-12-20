/**
 * Crystal Frontier — ObjectiveManager (GDD Part 6 & Part 4.8)
 * Pure ES6 module with zero Phaser or DOM dependencies.
 *
 * Tracks multiple simultaneous level objectives with strict deduplication:
 *   - collection: collect N crystals of a specific type (or 'any')
 *   - clear_corrupted: clear N corrupted tiles (or all initial corrupted tiles)
 *   - rescue_spirits: guide N trapped forest spirits to the exit row
 *   - score: reach a target score
 *   - clear_obstacle: optionally clear N obstacles of a given type
 * Supports move limits and optional timed challenges (timerSeconds).
 */

import { CRYSTAL_TYPE_MAP } from '../data/config.js';
import { THEME_OBSTACLES, THEME_TILES } from '../data/theme.js';

export const OBJECTIVE_TYPES = Object.freeze({
  COLLECTION: 'collection',
  CLEAR_CORRUPTED: 'clear_corrupted',
  RESCUE_SPIRITS: 'rescue_spirits',
  SCORE: 'score',
  CLEAR_OBSTACLE: 'clear_obstacle',
});

function buildObjectiveLabel(def) {
  switch (def.type) {
    case OBJECTIVE_TYPES.COLLECTION: {
      if (!def.crystalType || def.crystalType === 'any') return 'Feast Tiles';
      const themed = THEME_TILES[def.crystalType];
      if (themed) return themed.name;
      const meta = CRYSTAL_TYPE_MAP[def.crystalType];
      return meta ? meta.name.replace(' Crystal', '') : def.crystalType;
    }
    case OBJECTIVE_TYPES.CLEAR_CORRUPTED:
      return THEME_OBSTACLES.corrupted.name;
    case OBJECTIVE_TYPES.RESCUE_SPIRITS:
      return 'Mbe Tortoises';
    case OBJECTIVE_TYPES.SCORE:
      return 'Score';
    case OBJECTIVE_TYPES.CLEAR_OBSTACLE: {
      const themed = def.obstacleType ? THEME_OBSTACLES[def.obstacleType] : null;
      if (themed) return themed.name;
      return def.obstacleType
        ? def.obstacleType.charAt(0).toUpperCase() + def.obstacleType.slice(1)
        : 'Obstacles';
    }
    default:
      return 'Goal';
  }
}

export class ObjectiveManager {
  constructor(options = {}) {
    this.movesRemaining = Math.max(0, options.moves ?? 20);
    this.maxMoves = this.movesRemaining;
    this.timerSeconds =
      typeof options.timerSeconds === 'number' && options.timerSeconds > 0
        ? options.timerSeconds
        : null;
    this.timeRemaining = this.timerSeconds;
    this.targetScore = options.targetScore ?? 1500;
    this.score = 0;

    this._processedKeys = new Set();
    this.objectives = [];
    this.setObjectives(options.objectives ?? [], {
      initialCorrupted: options.initialCorrupted ?? 0,
      initialSpirits: options.initialSpirits ?? 0,
      targetScore: this.targetScore,
    });
  }

  /**
   * Normalizes a list of level objectives. If omitted/empty, falls back to a
   * single target-score objective so legacy levels & unit tests remain valid.
   */
  setObjectives(defs = [], context = {}) {
    this._processedKeys.clear();
    const list = Array.isArray(defs) && defs.length > 0
      ? defs
      : [{ type: OBJECTIVE_TYPES.SCORE, target: context.targetScore ?? this.targetScore }];

    this.objectives = list.map((def, idx) => {
      let target = def.target;
      if (def.type === OBJECTIVE_TYPES.CLEAR_CORRUPTED && (typeof target !== 'number' || target <= 0)) {
        target = Math.max(1, context.initialCorrupted ?? 1);
      } else if (def.type === OBJECTIVE_TYPES.RESCUE_SPIRITS && (typeof target !== 'number' || target <= 0)) {
        target = Math.max(1, context.initialSpirits ?? 1);
      } else if (def.type === OBJECTIVE_TYPES.SCORE && (typeof target !== 'number' || target <= 0)) {
        target = Math.max(1, context.targetScore ?? this.targetScore);
      }

      const normalized = {
        id: def.id ?? `obj_${idx}_${def.type}${def.crystalType ? `_${def.crystalType}` : ''}`,
        type: def.type,
        crystalType: def.crystalType ?? null,
        obstacleType: def.obstacleType ?? null,
        target: Math.max(1, target ?? 1),
        current: 0,
        completed: false,
        label: def.label ?? buildObjectiveLabel(def),
      };

      if (normalized.type === OBJECTIVE_TYPES.SCORE) {
        normalized.current = Math.min(normalized.target, this.score);
        normalized.completed = this.score >= normalized.target;
      }

      return normalized;
    });
  }

  reset({ moves, timerSeconds, targetScore, objectives, initialCorrupted, initialSpirits } = {}) {
    if (typeof moves === 'number') {
      this.maxMoves = Math.max(0, moves);
      this.movesRemaining = this.maxMoves;
    } else {
      this.movesRemaining = this.maxMoves;
    }

    if (timerSeconds !== undefined) {
      this.timerSeconds =
        typeof timerSeconds === 'number' && timerSeconds > 0 ? timerSeconds : null;
    }
    this.timeRemaining = this.timerSeconds;

    if (typeof targetScore === 'number') {
      this.targetScore = targetScore;
    }
    this.score = 0;

    this.setObjectives(
      objectives ?? this.objectives,
      { initialCorrupted, initialSpirits, targetScore: this.targetScore }
    );
  }

  setMovesRemaining(moves) {
    this.movesRemaining = Math.max(0, moves);
  }

  /**
   * Advances optional challenge timer cleanly. Never decrements below 0 and
   * pauses automatically when `isPaused` is true or level is already complete.
   */
  tickTimer(deltaSeconds, isPaused = false) {
    if (this.timerSeconds === null || isPaused || this.isAllComplete()) {
      return {
        timeRemaining: this.timeRemaining,
        status: this.getStatus(),
      };
    }
    if (deltaSeconds > 0) {
      this.timeRemaining = Math.max(0, this.timeRemaining - deltaSeconds);
    }
    return {
      timeRemaining: this.timeRemaining,
      status: this.getStatus(),
    };
  }

  /**
   * Immediately updates objective progress from validated gameplay events.
   * Deduplicates by `eventKey` to guarantee zero duplicate objective updates.
   */
  applyEvents({
    eventKey = null,
    clearedCrystals = [],
    corruptedCleared = 0,
    spiritsRescued = 0,
    destroyedByType = {},
    score = null,
  } = {}) {
    if (eventKey) {
      if (this._processedKeys.has(eventKey)) {
        return { updated: false, completedNow: [] };
      }
      this._processedKeys.add(eventKey);
    }

    if (typeof score === 'number') {
      this.score = Math.max(0, score);
    }

    const completedNow = [];
    let updated = false;

    for (const obj of this.objectives) {
      const prevCurrent = obj.current;
      const wasComplete = obj.completed;

      switch (obj.type) {
        case OBJECTIVE_TYPES.COLLECTION: {
          let inc = 0;
          for (const crystal of clearedCrystals) {
            if (!crystal || crystal.isObstacle || crystal.isSpirit) continue;
            if (!obj.crystalType || obj.crystalType === 'any' || crystal.type === obj.crystalType) {
              inc += 1;
            }
          }
          if (inc > 0) {
            obj.current = Math.min(obj.target, obj.current + inc);
          }
          break;
        }
        case OBJECTIVE_TYPES.CLEAR_CORRUPTED: {
          if (corruptedCleared > 0) {
            obj.current = Math.min(obj.target, obj.current + corruptedCleared);
          }
          break;
        }
        case OBJECTIVE_TYPES.RESCUE_SPIRITS: {
          if (spiritsRescued > 0) {
            obj.current = Math.min(obj.target, obj.current + spiritsRescued);
          }
          break;
        }
        case OBJECTIVE_TYPES.CLEAR_OBSTACLE: {
          const count = obj.obstacleType ? destroyedByType[obj.obstacleType] ?? 0 : 0;
          if (count > 0) {
            obj.current = Math.min(obj.target, obj.current + count);
          }
          break;
        }
        case OBJECTIVE_TYPES.SCORE: {
          obj.current = Math.min(obj.target, this.score);
          break;
        }
        default:
          break;
      }

      if (obj.current !== prevCurrent) {
        updated = true;
      }
      if (obj.current >= obj.target) {
        obj.completed = true;
        if (!wasComplete) {
          completedNow.push(obj.id);
        }
      }
    }

    return { updated, completedNow };
  }

  isAllComplete() {
    return this.objectives.length > 0 && this.objectives.every((obj) => obj.completed);
  }

  getStatus() {
    if (this.isAllComplete()) return 'victory';
    if (this.timerSeconds !== null && this.timeRemaining <= 0) return 'defeat_time';
    if (this.movesRemaining <= 0) return 'defeat_moves';
    return 'playing';
  }

  getSummary() {
    const completedCount = this.objectives.filter((obj) => obj.completed).length;
    return {
      objectives: this.objectives.map((obj) => ({ ...obj })),
      completedCount,
      totalCount: this.objectives.length,
      allComplete: this.isAllComplete(),
      movesRemaining: this.movesRemaining,
      timerSeconds: this.timerSeconds,
      timeRemaining: this.timeRemaining,
      score: this.score,
      targetScore: this.targetScore,
      status: this.getStatus(),
    };
  }
}
