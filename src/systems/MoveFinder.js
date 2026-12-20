/**
 * Crystal Frontier — MoveFinder (GDD Part 4.7)
 * Pure ES6 module that inspects every adjacent horizontal and vertical pair
 * to identify all valid swaps, power hint highlights, and detect dead boards.
 */

import { findMatches, isMatchableCell } from './MatchDetector.js';

function isSwappableCell(cell) {
  if (!cell || cell.isObstacle || cell.isSpirit || cell.blocked || cell.locked) return false;
  return Boolean(cell.type || cell.specialType === 'prism');
}

function isSpecialCombo(a, b) {
  if (!a || !b) return false;
  if (a.specialType === 'prism' || b.specialType === 'prism') return true;
  return Boolean(a.specialType && b.specialType);
}

function canSwapCells(cellA, cellB) {
  if (!isSwappableCell(cellA) || !isSwappableCell(cellB)) return false;
  return isSpecialCombo(cellA, cellB) || (isMatchableCell(cellA) && isMatchableCell(cellB));
}

function testAdjacentSwap(grid, rowA, colA, rowB, colB) {
  const a = grid[rowA][colA];
  const b = grid[rowB][colB];
  if (!canSwapCells(a, b)) return null;

  if (isSpecialCombo(a, b)) {
    const comboScore =
      a.specialType === 'prism' && b.specialType === 'prism'
        ? 64
        : a.specialType === 'prism' || b.specialType === 'prism'
        ? 16
        : 12;
    return {
      a: { row: rowA, col: colA },
      b: { row: rowB, col: colB },
      matchCount: comboScore,
      isSpecialCombo: true,
      crystalTypes: [a.type, b.type].filter(Boolean),
    };
  }

  if (a.type === b.type) return null;

  // Temporary in-place swap
  grid[rowA][colA] = b;
  grid[rowB][colB] = a;

  const result = findMatches(grid);

  // Always restore immediately
  grid[rowA][colA] = a;
  grid[rowB][colB] = b;

  if (result.matchedCells.length === 0) {
    return null;
  }

  return {
    a: { row: rowA, col: colA },
    b: { row: rowB, col: colB },
    matchCount: result.matchedCells.length,
    crystalTypes: Array.from(new Set(result.matchedCells.map((cell) => cell.type))),
  };
}

/**
 * Returns every adjacent swap on the board that produces a valid match.
 * Sorted highest match count first so hints reward strong plays.
 */
export function findValidMoves(grid) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const moves = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (col + 1 < cols) {
        const rightMove = testAdjacentSwap(grid, row, col, row, col + 1);
        if (rightMove) moves.push(rightMove);
      }
      if (row + 1 < rows) {
        const downMove = testAdjacentSwap(grid, row, col, row + 1, col);
        if (downMove) moves.push(downMove);
      }
    }
  }

  moves.sort((x, y) => y.matchCount - x.matchCount);
  return moves;
}

export function hasValidMove(grid) {
  return findValidMoves(grid).length > 0;
}
