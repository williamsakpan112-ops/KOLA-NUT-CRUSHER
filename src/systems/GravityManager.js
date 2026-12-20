/**
 * Crystal Frontier — GravityManager (GDD Part 3.4 & 4.5)
 * Pure ES6 module handling:
 *   - Deduplicated removal of matched crystal cells (honoring protected overlays)
 *   - Segmented column-wise downward gravity (respecting stone/ice/locked/vines)
 *   - Forest spirit rescue detection when reaching the bottom exit row
 *   - Random replacement refill spawning above row 0
 * Never loses or duplicates a crystal, obstacle, or spirit across any clear sequence.
 */

import { cellKey } from './MatchDetector.js';

export class GravityManager {
  /**
   * Removes matched positions from `grid` exactly once per unique coordinate.
   * Skips cells listed in `options.protectedKeys` (where an overlay obstacle
   * absorbed the match damage), stone blockers, and forest spirits.
   */
  removeMatched(grid, matchedCells, options = {}) {
    const protectedKeys = options.protectedKeys ?? new Set();
    const seenKeys = new Set();
    const removed = [];
    const removedIds = [];

    for (const entry of matchedCells) {
      const key = cellKey(entry.row, entry.col);
      if (seenKeys.has(key) || protectedKeys.has(key)) continue;
      seenKeys.add(key);

      const crystal = grid[entry.row]?.[entry.col];
      if (!crystal || crystal.isObstacle || crystal.isSpirit) continue;

      removed.push({ ...crystal });
      removedIds.push(crystal.id);
      grid[entry.row][entry.col] = null;
    }

    return { removed, removedIds };
  }

  /**
   * Removes any forest spirits sitting on `exitRow` (default bottom row).
   * Returns rescued spirit descriptors for objective tracking & animation.
   */
  rescueSpiritsAtExit(grid, exitRow = grid.length - 1) {
    const rescued = [];
    if (exitRow < 0 || exitRow >= grid.length) return rescued;

    for (let col = 0; col < grid[exitRow].length; col += 1) {
      const cell = grid[exitRow][col];
      if (!cell || !cell.isSpirit) continue;

      rescued.push({ ...cell, exitRow, exitCol: col });
      grid[exitRow][col] = null;
    }

    return rescued;
  }

  /**
   * Compacts each column downward into empty (`null`) positions.
   * Fixed blockers (stone barriers and crystals trapped in ice/locks/vines)
   * act as stationary anchors so nothing teleports through them.
   * Preserves unique IDs and updates `row` and `column` fields.
   */
  applyGravity(grid, options = {}) {
    const obstacleManager = options.obstacleManager ?? null;
    const rows = grid.length;
    const cols = rows > 0 ? grid[0].length : 0;
    const falls = [];

    for (let col = 0; col < cols; col += 1) {
      let writeRow = rows - 1;

      for (let readRow = rows - 1; readRow >= 0; readRow -= 1) {
        const cell = grid[readRow][col];
        if (!cell) continue;

        const isFixed =
          Boolean(cell.isObstacle) ||
          Boolean(obstacleManager?.isGravityBlocked(readRow, col, cell));

        if (isFixed) {
          writeRow = readRow - 1;
          continue;
        }

        if (readRow !== writeRow) {
          grid[writeRow][col] = cell;
          grid[readRow][col] = null;
          cell.row = writeRow;
          cell.column = col;

          falls.push({
            id: cell.id,
            type: cell.type,
            isSpirit: Boolean(cell.isSpirit),
            fromRow: readRow,
            toRow: writeRow,
            col,
            distance: writeRow - readRow,
          });
        }

        writeRow -= 1;
      }
    }

    return falls;
  }

  /**
   * Spawns fresh crystals for every remaining empty (`null`) cell in each column.
   * Assigns negative `spawnRow` indices (-1, -2, ...) so Phaser smoothly drops
   * replacements in from just above the top edge of the board.
   */
  refillEmpty(grid, createCrystalFn) {
    const rows = grid.length;
    const cols = rows > 0 ? grid[0].length : 0;
    const refills = [];

    for (let col = 0; col < cols; col += 1) {
      const emptyRows = [];
      for (let row = rows - 1; row >= 0; row -= 1) {
        if (!grid[row][col]) {
          emptyRows.push(row);
        }
      }

      for (let i = 0; i < emptyRows.length; i += 1) {
        const targetRow = emptyRows[i];
        const spawnRow = -(i + 1);
        const crystal = createCrystalFn(targetRow, col);
        grid[targetRow][col] = crystal;

        refills.push({
          crystal: { ...crystal },
          id: crystal.id,
          type: crystal.type,
          spawnRow,
          toRow: targetRow,
          col,
          distance: targetRow - spawnRow,
        });
      }
    }

    return refills;
  }

  /**
   * Verifies no `null` holes, no duplicate IDs, and exact coordinate sync.
   */
  assertIntegrity(grid) {
    const seenIds = new Set();
    for (let r = 0; r < grid.length; r += 1) {
      for (let c = 0; c < grid[r].length; c += 1) {
        const cell = grid[r][c];
        if (!cell) {
          throw new Error(`Board integrity failure: empty slot at (${r},${c}) after refill.`);
        }
        if (seenIds.has(cell.id)) {
          throw new Error(`Board integrity failure: duplicate id ${cell.id} at (${r},${c}).`);
        }
        if (cell.row !== r || cell.column !== c) {
          throw new Error(
            `Board integrity failure: entity ${cell.id} coordinate mismatch (${cell.row},${cell.column}) != (${r},${c}).`
          );
        }
        seenIds.add(cell.id);
      }
    }
    return seenIds.size;
  }
}
