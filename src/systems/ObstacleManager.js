/**
 * Crystal Frontier — ObstacleManager (GDD Part 6 & Part 4)
 * Pure ES6 module with zero Phaser or DOM dependencies.
 *
 * Manages five distinct obstacle types plus multi-layer stacking:
 *   - ice (overlay): freezes a crystal (blocks swap/gravity; cracked by match-on, adjacent, or special)
 *   - stone (blocker): solid rock occupying a grid slot (blocks match/swap/gravity; broken by adjacent or special)
 *   - locked (overlay): shackles a crystal (blocks swap/gravity; match-on or special breaks lock layers first)
 *   - corrupted (underlay): blight beneath a crystal (never blocks movement; cleared by match-on, adjacent, or special)
 *   - vines (overlay): magical briar (blocks swap/gravity; broken by match-on, adjacent, or special; optional spread)
 */

import { cellKey } from './MatchDetector.js';

export const OBSTACLE_TYPES = Object.freeze({
  ICE: 'ice',
  STONE: 'stone',
  LOCKED: 'locked',
  CORRUPTED: 'corrupted',
  VINES: 'vines',
});

export const OBSTACLE_RULES = Object.freeze({
  [OBSTACLE_TYPES.ICE]: Object.freeze({
    slot: 'overlay',
    defaultLayers: 1,
    maxLayers: 2,
    blocksSwap: true,
    blocksMatch: false,
    blocksGravity: true,
    damagedByMatchOnCell: true,
    damagedByAdjacent: true,
    damagedBySpecial: true,
    protectsCrystal: true,
  }),
  [OBSTACLE_TYPES.STONE]: Object.freeze({
    slot: 'blocker',
    defaultLayers: 1,
    maxLayers: 3,
    blocksSwap: true,
    blocksMatch: true,
    blocksGravity: true,
    damagedByMatchOnCell: false,
    damagedByAdjacent: true,
    damagedBySpecial: true,
    protectsCrystal: false,
  }),
  [OBSTACLE_TYPES.LOCKED]: Object.freeze({
    slot: 'overlay',
    defaultLayers: 1,
    maxLayers: 2,
    blocksSwap: true,
    blocksMatch: false,
    blocksGravity: true,
    damagedByMatchOnCell: true,
    damagedByAdjacent: false,
    damagedBySpecial: true,
    protectsCrystal: true,
  }),
  [OBSTACLE_TYPES.CORRUPTED]: Object.freeze({
    slot: 'underlay',
    defaultLayers: 1,
    maxLayers: 2,
    blocksSwap: false,
    blocksMatch: false,
    blocksGravity: false,
    damagedByMatchOnCell: true,
    damagedByAdjacent: true,
    damagedBySpecial: true,
    protectsCrystal: false,
  }),
  [OBSTACLE_TYPES.VINES]: Object.freeze({
    slot: 'overlay',
    defaultLayers: 1,
    maxLayers: 2,
    blocksSwap: true,
    blocksMatch: false,
    blocksGravity: true,
    damagedByMatchOnCell: true,
    damagedByAdjacent: true,
    damagedBySpecial: true,
    protectsCrystal: true,
    canSpread: true,
  }),
});

const CARDINAL_DIRS = Object.freeze([
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]);

export class ObstacleManager {
  constructor(options = {}) {
    this.rows = options.rows ?? 8;
    this.cols = options.cols ?? 8;
    this.underlays = new Map();
    this.overlays = new Map();
    this.stoneCoords = [];
    this.spiritCoords = [];
    this._initialLayout = Array.isArray(options.obstacles) ? options.obstacles : [];
    this.vineSpreadInterval = options.vineSpreadInterval ?? null;
  }

  /**
   * Resets internal obstacle maps from a level obstacle layout array.
   * Each entry: { type, row, col, layers? } or { type: 'spirit', row, col }.
   */
  reset(layout = this._initialLayout, rows = this.rows, cols = this.cols) {
    this.rows = rows;
    this.cols = cols;
    this._initialLayout = Array.isArray(layout) ? layout : [];
    this.underlays.clear();
    this.overlays.clear();
    this.stoneCoords = [];
    this.spiritCoords = [];

    for (const entry of this._initialLayout) {
      if (!this._inBounds(entry.row, entry.col)) continue;

      if (entry.type === 'spirit') {
        this.spiritCoords.push({ row: entry.row, col: entry.col });
        continue;
      }

      const rule = OBSTACLE_RULES[entry.type];
      if (!rule) continue;

      const layers = Math.max(1, Math.min(rule.maxLayers, entry.layers ?? rule.defaultLayers));
      if (rule.slot === 'blocker') {
        this.stoneCoords.push({
          row: entry.row,
          col: entry.col,
          type: entry.type,
          layers,
          maxLayers: layers,
        });
      } else {
        this.setCellObstacle(entry.row, entry.col, entry.type, layers);
      }
    }
  }

  _inBounds(row, col) {
    return row >= 0 && row < this.rows && col >= 0 && col < this.cols;
  }

  setCellObstacle(row, col, type, layers) {
    const rule = OBSTACLE_RULES[type];
    if (!rule || rule.slot === 'blocker' || !this._inBounds(row, col)) return null;

    const clamped = Math.max(1, Math.min(rule.maxLayers, layers ?? rule.defaultLayers));
    const record = {
      type,
      layers: clamped,
      maxLayers: clamped,
      slot: rule.slot,
    };
    const key = cellKey(row, col);
    if (rule.slot === 'underlay') {
      this.underlays.set(key, record);
    } else if (rule.slot === 'overlay') {
      this.overlays.set(key, record);
    }
    return record;
  }

  getUnderlay(row, col) {
    return this.underlays.get(cellKey(row, col)) ?? null;
  }

  getOverlay(row, col) {
    return this.overlays.get(cellKey(row, col)) ?? null;
  }

  getCellState(row, col) {
    const underlay = this.getUnderlay(row, col);
    const overlay = this.getOverlay(row, col);
    return {
      underlay: underlay ? { ...underlay } : null,
      overlay: overlay ? { ...overlay } : null,
      hasAny: Boolean(underlay || overlay),
    };
  }

  isSwapBlocked(row, col, cell = null) {
    if (cell?.isObstacle || cell?.locked) return true;
    const overlay = this.getOverlay(row, col);
    if (!overlay) return false;
    return Boolean(OBSTACLE_RULES[overlay.type]?.blocksSwap);
  }

  isGravityBlocked(row, col, cell = null) {
    if (cell?.isObstacle) return true;
    const overlay = this.getOverlay(row, col);
    if (!overlay) return false;
    return Boolean(OBSTACLE_RULES[overlay.type]?.blocksGravity);
  }

  isCellProtectedFromClear(row, col) {
    const overlay = this.getOverlay(row, col);
    if (!overlay) return false;
    return Boolean(OBSTACLE_RULES[overlay.type]?.protectsCrystal);
  }

  /**
   * Synchronizes `crystal.locked` on the grid with active overlay obstacles so
   * SwapManager and MoveFinder honor locks, ice, and vines without coupling.
   */
  syncGridFlags(grid) {
    for (let r = 0; r < grid.length; r += 1) {
      for (let c = 0; c < grid[r].length; c += 1) {
        const cell = grid[r][c];
        if (!cell) continue;
        if (cell.isObstacle) {
          cell.locked = true;
          cell.blocked = true;
          continue;
        }
        const overlay = this.getOverlay(r, c);
        cell.locked = Boolean(overlay && OBSTACLE_RULES[overlay.type]?.blocksSwap);
      }
    }
  }

  /**
   * Applies 1 layer of damage (or `damage` for specials) to a single slot record.
   */
  _damageSlotRecord(map, key, row, col, slot, damage, source, events) {
    const rec = map.get(key);
    if (!rec) return null;

    rec.layers = Math.max(0, rec.layers - damage);
    const destroyed = rec.layers === 0;
    if (destroyed) {
      map.delete(key);
    }

    const detail = {
      row,
      col,
      slot,
      type: rec.type,
      remainingLayers: rec.layers,
      destroyed,
      source,
    };
    events.damaged.push(detail);

    if (destroyed) {
      events.obstaclesDestroyed += 1;
      events.destroyedByType[rec.type] = (events.destroyedByType[rec.type] ?? 0) + 1;
      if (rec.type === OBSTACLE_TYPES.CORRUPTED) {
        events.corruptedCleared += 1;
      }
    }
    return detail;
  }

  /**
   * Applies damage to a stone blocker cell directly inside `grid`.
   */
  _damageStoneCell(grid, row, col, damage, source, events) {
    const cell = grid[row]?.[col];
    if (!cell || !cell.isObstacle) return null;

    cell.layers = Math.max(0, (cell.layers ?? 1) - damage);
    const destroyed = cell.layers === 0;

    const detail = {
      row,
      col,
      slot: 'blocker',
      type: cell.obstacleType ?? OBSTACLE_TYPES.STONE,
      remainingLayers: cell.layers,
      destroyed,
      source,
    };
    events.damaged.push(detail);

    if (destroyed) {
      grid[row][col] = null;
      events.destroyedStoneCells.push({ row, col, id: cell.id });
      events.obstaclesDestroyed += 1;
      events.destroyedByType[detail.type] = (events.destroyedByType[detail.type] ?? 0) + 1;
    }
    return detail;
  }

  _emptyEventPayload() {
    return {
      damaged: [],
      corruptedCleared: 0,
      obstaclesDestroyed: 0,
      destroyedByType: {},
      protectedKeys: new Set(),
      destroyedStoneCells: [],
    };
  }

  /**
   * Processes obstacle interactions for a single normal match resolution step.
   * Deduplicates hits so a single match never double-damages the same obstacle slot.
   * Overlay obstacles (`ice`, `locked`, `vines`) protect their underlying crystal
   * during the step that damages/breaks the overlay.
   */
  applyStepDamage(grid, matchedCells) {
    const events = this._emptyEventPayload();
    const hitSlotKeys = new Set();

    const tryDamageOverlay = (r, c, source) => {
      const k = cellKey(r, c);
      const token = `overlay:${k}`;
      if (hitSlotKeys.has(token)) return;
      const overlay = this.overlays.get(k);
      if (!overlay) return;
      const rule = OBSTACLE_RULES[overlay.type];
      if (!rule) return;
      if (source === 'match' && !rule.damagedByMatchOnCell) return;
      if (source === 'adjacent' && !rule.damagedByAdjacent) return;

      hitSlotKeys.add(token);
      if (rule.protectsCrystal) {
        events.protectedKeys.add(k);
      }
      this._damageSlotRecord(this.overlays, k, r, c, 'overlay', 1, source, events);
    };

    const tryDamageUnderlay = (r, c, source) => {
      const k = cellKey(r, c);
      const token = `underlay:${k}`;
      if (hitSlotKeys.has(token)) return;
      const underlay = this.underlays.get(k);
      if (!underlay) return;
      const rule = OBSTACLE_RULES[underlay.type];
      if (!rule) return;
      if (source === 'match' && !rule.damagedByMatchOnCell) return;
      if (source === 'adjacent' && !rule.damagedByAdjacent) return;

      hitSlotKeys.add(token);
      this._damageSlotRecord(this.underlays, k, r, c, 'underlay', 1, source, events);
    };

    const tryDamageStone = (r, c, source) => {
      const token = `blocker:${cellKey(r, c)}`;
      if (hitSlotKeys.has(token)) return;
      const cell = grid[r]?.[c];
      if (!cell?.isObstacle) return;
      const rule = OBSTACLE_RULES[cell.obstacleType ?? OBSTACLE_TYPES.STONE];
      if (source === 'adjacent' && rule && !rule.damagedByAdjacent) return;

      hitSlotKeys.add(token);
      this._damageStoneCell(grid, r, c, 1, source, events);
    };

    // Pass 1: Direct hits on matched crystal coordinates
    for (const entry of matchedCells) {
      const { row, col } = entry;
      tryDamageOverlay(row, col, 'match');
      tryDamageUnderlay(row, col, 'match');
    }

    // Pass 2: Orthogonal adjacent splashes from matched crystal coordinates
    const matchedKeySet = new Set(matchedCells.map((e) => cellKey(e.row, e.col)));
    for (const entry of matchedCells) {
      for (const [dr, dc] of CARDINAL_DIRS) {
        const nr = entry.row + dr;
        const nc = entry.col + dc;
        if (!this._inBounds(nr, nc)) continue;
        if (matchedKeySet.has(cellKey(nr, nc))) continue;

        tryDamageStone(nr, nc, 'adjacent');
        tryDamageOverlay(nr, nc, 'adjacent');
        tryDamageUnderlay(nr, nc, 'adjacent');
      }
    }

    this.syncGridFlags(grid);
    return events;
  }

  /**
   * Hits an explicit list of cells from a special crystal (Energy Beam, Vertical Surge,
   * Nova Bomb, Prism Core) or a booster (Hammer).
   * Returns obstacle events AND the list of non-protected cells whose crystal can clear.
   */
  applySpecialHit(grid, targetCells, damage = 1, source = 'special') {
    const events = this._emptyEventPayload();
    const seen = new Set();
    const clearableCells = [];

    for (const target of targetCells) {
      const { row, col } = target;
      if (!this._inBounds(row, col)) continue;
      const k = cellKey(row, col);
      if (seen.has(k)) continue;
      seen.add(k);

      const cell = grid[row]?.[col];
      if (cell?.isObstacle) {
        this._damageStoneCell(grid, row, col, damage, source, events);
        continue;
      }

      const overlay = this.overlays.get(k);
      if (overlay) {
        const rule = OBSTACLE_RULES[overlay.type];
        if (rule?.damagedBySpecial) {
          this._damageSlotRecord(this.overlays, k, row, col, 'overlay', damage, source, events);
        }
        // Only if the overlay was broken with excess or absent does a crystal clear
        if (this.overlays.has(k)) {
          events.protectedKeys.add(k);
        } else if (cell && !cell.isSpirit) {
          clearableCells.push({ row, col, type: cell.type });
        }
      } else if (cell && !cell.isSpirit) {
        clearableCells.push({ row, col, type: cell.type });
      }

      const underlay = this.underlays.get(k);
      if (underlay && OBSTACLE_RULES[underlay.type]?.damagedBySpecial) {
        this._damageSlotRecord(this.underlays, k, row, col, 'underlay', damage, source, events);
      }
    }

    this.syncGridFlags(grid);
    return { ...events, clearableCells };
  }

  /**
   * Optional fair vine-spread rule: if enabled on a level, grows 1 new vine onto
   * an adjacent un-entangled normal crystal every `vineSpreadInterval` turns where
   * no vine was damaged.
   */
  tryVineSpread(grid, rng, turnNumber, vinesDamagedThisTurn) {
    if (!this.vineSpreadInterval || vinesDamagedThisTurn > 0) return null;
    if (turnNumber <= 0 || turnNumber % this.vineSpreadInterval !== 0) return null;

    const candidates = [];
    for (const [k, rec] of this.overlays.entries()) {
      if (rec.type !== OBSTACLE_TYPES.VINES) continue;
      const [r, c] = k.split(',').map(Number);
      for (const [dr, dc] of CARDINAL_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (!this._inBounds(nr, nc)) continue;
        const nk = cellKey(nr, nc);
        const neighbor = grid[nr]?.[nc];
        if (!neighbor || neighbor.isObstacle || neighbor.isSpirit) continue;
        if (this.overlays.has(nk)) continue;
        candidates.push({ row: nr, col: nc });
      }
    }

    if (candidates.length === 0) return null;
    const chosen = rng ? rng.pick(candidates) : candidates[0];
    this.setCellObstacle(chosen.row, chosen.col, OBSTACLE_TYPES.VINES, 1);
    this.syncGridFlags(grid);
    return { row: chosen.row, col: chosen.col, type: OBSTACLE_TYPES.VINES, layers: 1 };
  }

  /**
   * Counts remaining cells/tiles of the given obstacle type (or spirits).
   */
  countRemaining(type, grid = null) {
    if (type === 'spirit') {
      if (!grid) return this.spiritCoords.length;
      let count = 0;
      for (let r = 0; r < grid.length; r += 1) {
        for (let c = 0; c < grid[r].length; c += 1) {
          if (grid[r][c]?.isSpirit) count += 1;
        }
      }
      return count;
    }

    const rule = OBSTACLE_RULES[type];
    if (!rule) return 0;

    if (rule.slot === 'underlay') {
      let count = 0;
      for (const rec of this.underlays.values()) {
        if (rec.type === type) count += 1;
      }
      return count;
    }

    if (rule.slot === 'overlay') {
      let count = 0;
      for (const rec of this.overlays.values()) {
        if (rec.type === type) count += 1;
      }
      return count;
    }

    if (rule.slot === 'blocker' && grid) {
      let count = 0;
      for (let r = 0; r < grid.length; r += 1) {
        for (let c = 0; c < grid[r].length; c += 1) {
          const cell = grid[r][c];
          if (cell?.isObstacle && (cell.obstacleType ?? OBSTACLE_TYPES.STONE) === type) {
            count += 1;
          }
        }
      }
      return count;
    }

    return 0;
  }

  /**
   * Returns a flat snapshot of all active underlays and overlays for rendering/testing.
   */
  getSnapshot() {
    const underlays = [];
    for (const [k, rec] of this.underlays.entries()) {
      const [row, col] = k.split(',').map(Number);
      underlays.push({ row, col, ...rec });
    }
    const overlays = [];
    for (const [k, rec] of this.overlays.entries()) {
      const [row, col] = k.split(',').map(Number);
      overlays.push({ row, col, ...rec });
    }
    return { underlays, overlays };
  }
}
