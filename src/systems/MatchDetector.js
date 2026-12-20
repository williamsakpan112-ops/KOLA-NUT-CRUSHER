/**
 * Crystal Frontier — MatchDetector (GDD Part 4.3)
 * Pure ES6 module with zero Phaser or DOM dependencies.
 * Detects horizontal & vertical runs of 3+ identical matchable crystals,
 * merges overlapping runs into deduplicated matchedCells / matchedKeys,
 * and groups connected same-type intersections (L/T/cross shapes).
 */

export function cellKey(row, col) {
  return `${row},${col}`;
}

export function isMatchableCell(cell) {
  return Boolean(cell && cell.type && !cell.isObstacle && !cell.blocked);
}

/**
 * Groups overlapping runs of the same crystal type into connected match components.
 */
function buildMatchGroups(runs) {
  const visited = new Array(runs.length).fill(false);
  const groups = [];

  for (let i = 0; i < runs.length; i += 1) {
    if (visited[i]) continue;
    visited[i] = true;

    const queue = [i];
    const groupRuns = [];
    const cellMap = new Map();

    while (queue.length > 0) {
      const idx = queue.shift();
      const run = runs[idx];
      groupRuns.push(run);

      for (const cell of run.cells) {
        cellMap.set(cellKey(cell.row, cell.col), cell);
      }

      for (let j = 0; j < runs.length; j += 1) {
        if (visited[j] || runs[j].type !== run.type) continue;
        const overlaps = runs[j].cells.some((c) => cellMap.has(cellKey(c.row, c.col)));
        if (overlaps) {
          visited[j] = true;
          queue.push(j);
        }
      }
    }

    const hasHorizontal = groupRuns.some((r) => r.orientation === 'horizontal');
    const hasVertical = groupRuns.some((r) => r.orientation === 'vertical');
    const maxRunLength = Math.max(...groupRuns.map((r) => r.length));

    groups.push({
      type: groupRuns[0].type,
      runs: groupRuns,
      cells: Array.from(cellMap.values()),
      isOverlap: hasHorizontal && hasVertical,
      maxRunLength,
    });
  }

  return groups;
}

/**
 * Finds all horizontal and vertical matches of length >= minLength on a 2D grid.
 * Overlapping positions are strictly deduplicated in matchedCells and matchedKeys.
 *
 * @param {Array<Array<object|null>>} grid
 * @param {number} [minLength=3]
 * @returns {{
 *   runs: Array<object>,
 *   groups: Array<object>,
 *   matchedCells: Array<{row:number,col:number,type:string}>,
 *   matchedKeys: Set<string>,
 *   hasOverlap: boolean
 * }}
 */
export function findMatches(grid, minLength = 3) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const runs = [];
  const matchedMap = new Map();

  // Horizontal scan
  for (let row = 0; row < rows; row += 1) {
    let col = 0;
    while (col < cols) {
      const current = grid[row][col];
      if (!isMatchableCell(current)) {
        col += 1;
        continue;
      }

      let end = col + 1;
      while (
        end < cols &&
        isMatchableCell(grid[row][end]) &&
        grid[row][end].type === current.type
      ) {
        end += 1;
      }

      const length = end - col;
      if (length >= minLength) {
        const cells = [];
        for (let c = col; c < end; c += 1) {
          const entry = { row, col: c, type: current.type };
          cells.push(entry);
          matchedMap.set(cellKey(row, c), entry);
        }
        runs.push({
          orientation: 'horizontal',
          type: current.type,
          length,
          cells,
        });
      }

      col = end;
    }
  }

  // Vertical scan
  for (let col = 0; col < cols; col += 1) {
    let row = 0;
    while (row < rows) {
      const current = grid[row][col];
      if (!isMatchableCell(current)) {
        row += 1;
        continue;
      }

      let end = row + 1;
      while (
        end < rows &&
        isMatchableCell(grid[end][col]) &&
        grid[end][col].type === current.type
      ) {
        end += 1;
      }

      const length = end - row;
      if (length >= minLength) {
        const cells = [];
        for (let r = row; r < end; r += 1) {
          const entry = { row: r, col, type: current.type };
          cells.push(entry);
          matchedMap.set(cellKey(r, col), entry);
        }
        runs.push({
          orientation: 'vertical',
          type: current.type,
          length,
          cells,
        });
      }

      row = end;
    }
  }

  const groups = buildMatchGroups(runs);
  return {
    runs,
    groups,
    matchedCells: Array.from(matchedMap.values()),
    matchedKeys: new Set(matchedMap.keys()),
    hasOverlap: groups.some((g) => g.isOverlap),
  };
}

export function hasAnyMatch(grid, minLength = 3) {
  return findMatches(grid, minLength).runs.length > 0;
}

/**
 * Checks whether placing `type` at (row, col) would immediately complete a
 * horizontal or vertical 3-in-a-row with already-placed neighbors.
 */
export function createsImmediateMatch(grid, row, col, type) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;

  let hCount = 1;
  for (let c = col - 1; c >= 0 && grid[row][c]?.type === type; c -= 1) hCount += 1;
  for (let c = col + 1; c < cols && grid[row][c]?.type === type; c += 1) hCount += 1;
  if (hCount >= 3) return true;

  let vCount = 1;
  for (let r = row - 1; r >= 0 && grid[r][col]?.type === type; r -= 1) vCount += 1;
  for (let r = row + 1; r < rows && grid[r][col]?.type === type; r += 1) vCount += 1;
  return vCount >= 3;
}
