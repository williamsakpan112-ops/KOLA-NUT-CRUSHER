/**
 * Crystal Frontier — SwapManager (GDD Part 4.4)
 * Pure ES6 module responsible for validating adjacency/locks, executing
 * temporary swaps, checking match validity, reversing invalid swaps
 * automatically, and enforcing single-move deduction only on valid swaps.
 */

import { findMatches } from './MatchDetector.js';

export class SwapManager {
  constructor(matchDetector = findMatches) {
    this._findMatches = matchDetector;
  }

  inBounds(grid, row, col) {
    return (
      row >= 0 &&
      row < grid.length &&
      grid.length > 0 &&
      col >= 0 &&
      col < grid[0].length
    );
  }

  isAdjacent(grid, a, b) {
    if (!a || !b) return false;
    if (!this.inBounds(grid, a.row, a.col) || !this.inBounds(grid, b.row, b.col)) {
      return false;
    }
    return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
  }

  swapCells(grid, a, b) {
    const crystalA = grid[a.row][a.col];
    const crystalB = grid[b.row][b.col];

    grid[a.row][a.col] = crystalB;
    grid[b.row][b.col] = crystalA;

    if (crystalA) {
      crystalA.row = b.row;
      crystalA.column = b.col;
    }
    if (crystalB) {
      crystalB.row = a.row;
      crystalB.column = a.col;
    }
  }

  /**
   * Validates and executes a swap on `grid`.
   * Reverses automatically if the swap produces no match.
   * Returns `movesConsumed: 1` strictly on accepted swaps and `0` otherwise.
   */
  attemptSwap(grid, a, b) {
    if (!this.isAdjacent(grid, a, b)) {
      return {
        valid: false,
        reason: 'not_adjacent',
        movesConsumed: 0,
        a,
        b,
        matches: null,
      };
    }

    const crystalA = grid[a.row][a.col];
    const crystalB = grid[b.row][b.col];
    if (!crystalA || !crystalB) {
      return {
        valid: false,
        reason: 'empty_cell',
        movesConsumed: 0,
        a,
        b,
        matches: null,
      };
    }
    if (crystalA.locked || crystalB.locked || crystalA.isObstacle || crystalB.isObstacle) {
      return {
        valid: false,
        reason: 'locked',
        movesConsumed: 0,
        a,
        b,
        matches: null,
      };
    }

    // Perform temporary swap
    this.swapCells(grid, a, b);
    const matches = this._findMatches(grid);

    if (!matches || matches.matchedCells.length === 0) {
      // Automatically reverse invalid swap without consuming a move
      this.swapCells(grid, a, b);
      return {
        valid: false,
        reason: 'no_match',
        movesConsumed: 0,
        a,
        b,
        matches: null,
      };
    }

    return {
      valid: true,
      reason: 'matched',
      movesConsumed: 1,
      a,
      b,
      matches,
    };
  }
}
