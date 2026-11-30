export const GRID_SIZE = 8;
export const MIN_GROUP_SIZE = 3;

export const BLOCK_COLORS = Object.freeze([
  { id: 'violet', label: 'violet' },
  { id: 'cyan', label: 'cyan' },
  { id: 'green', label: 'vert' },
  { id: 'pink', label: 'rose' },
  { id: 'amber', label: 'ambre' },
]);

export function getDifficultyProgress(score) {
  if (!Number.isFinite(score) || score < 0) {
    throw new RangeError('Le score de difficulté doit être positif ou nul.');
  }

  const bands = [
    { start: 0, end: 5000, startProgress: 0, endProgress: 0.2 },
    { start: 5000, end: 15000, startProgress: 0.2, endProgress: 0.4 },
    { start: 15000, end: 30000, startProgress: 0.4, endProgress: 0.65 },
    { start: 30000, end: 50000, startProgress: 0.65, endProgress: 0.85 },
  ];

  for (const band of bands) {
    if (score <= band.end) {
      const progress = (score - band.start) / (band.end - band.start);
      return Number(
        (band.startProgress + progress * (band.endProgress - band.startProgress)).toFixed(4),
      );
    }
  }

  return Math.min(1, 0.85 + (score - 50000) / 100000);
}

function colorFor(random) {
  const index = Math.min(BLOCK_COLORS.length - 1, Math.floor(random() * BLOCK_COLORS.length));
  return BLOCK_COLORS[index].id;
}

function getGroupStats(grid) {
  const visited = new Set();
  let validGroups = 0;
  let largestGroup = 0;

  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      const key = `${row}:${column}`;
      if (visited.has(key) || grid[row][column]?.special) continue;

      const group = findConnectedGroup(grid, row, column);
      group.forEach(({ row: groupRow, column: groupColumn }) => {
        visited.add(`${groupRow}:${groupColumn}`);
      });
      if (group.length >= MIN_GROUP_SIZE) validGroups += 1;
      largestGroup = Math.max(largestGroup, group.length);
    }
  }

  return { validGroups, largestGroup };
}

function createOpeningGrid() {
  const grid = Array.from({ length: GRID_SIZE }, (_, row) =>
    Array.from({ length: GRID_SIZE }, (_, column) => ({
      id: row * GRID_SIZE + column,
      color: BLOCK_COLORS[(row + column * 2) % BLOCK_COLORS.length].id,
    })),
  );

  for (const [row, column, color] of [
    [7, 0, 'violet'], [7, 1, 'violet'], [7, 2, 'violet'],
    [7, 4, 'cyan'], [7, 5, 'cyan'], [7, 6, 'cyan'],
    [3, 0, 'green'], [3, 1, 'green'], [3, 2, 'green'],
  ]) {
    grid[row][column].color = color;
  }

  return grid;
}

export function createGame(random = Math.random) {
  let grid;
  let bestGrid;
  let bestOpeningQuality = -Infinity;

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const candidate = Array.from({ length: GRID_SIZE }, (_, row) =>
      Array.from({ length: GRID_SIZE }, (_, column) => ({
        id: row * GRID_SIZE + column,
        color: colorFor(random),
      })),
    );
    const { validGroups, largestGroup } = getGroupStats(candidate);
    if (validGroups < 3) continue;

    const quality = -Math.abs(validGroups - 6) * 2 - Math.max(0, largestGroup - 5) * 3;
    if (quality > bestOpeningQuality) {
      bestGrid = candidate;
      bestOpeningQuality = quality;
    }
    if (largestGroup <= 5 && validGroups >= 4 && validGroups <= 9) {
      grid = candidate;
      break;
    }
  }

  grid ??= bestGrid && getGroupStats(bestGrid).largestGroup <= 6
    ? bestGrid
    : createOpeningGrid();

  return { grid, score: 0, gameOver: false, nextId: GRID_SIZE * GRID_SIZE };
}

export function findConnectedGroup(grid, startRow, startColumn) {
  const start = grid[startRow]?.[startColumn];
  if (!start || start.special) return [];

  const pending = [[startRow, startColumn]];
  const visited = new Set([`${startRow}:${startColumn}`]);
  const group = [];

  while (pending.length > 0) {
    const [row, column] = pending.pop();
    group.push({ row, column });

    for (const [nextRow, nextColumn] of [
      [row - 1, column],
      [row + 1, column],
      [row, column - 1],
      [row, column + 1],
    ]) {
      const key = `${nextRow}:${nextColumn}`;
      if (
        nextRow >= 0 &&
        nextRow < GRID_SIZE &&
        nextColumn >= 0 &&
        nextColumn < GRID_SIZE &&
        !visited.has(key) &&
        !grid[nextRow][nextColumn]?.special &&
        grid[nextRow][nextColumn]?.color === start.color
      ) {
        visited.add(key);
        pending.push([nextRow, nextColumn]);
      }
    }
  }

  return group;
}

export function hasValidGroup(grid) {
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      if (findConnectedGroup(grid, row, column).length >= MIN_GROUP_SIZE) return true;
    }
  }

  return false;
}

export function findLargestGroup(grid) {
  const visited = new Set();
  let largestGroup = [];

  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      const key = `${row}:${column}`;
      if (visited.has(key)) continue;
      visited.add(key);

      if (grid[row][column]?.special) continue;
      const group = findConnectedGroup(grid, row, column);
      group.forEach(({ row: groupRow, column: groupColumn }) => {
        visited.add(`${groupRow}:${groupColumn}`);
      });
      if (group.length > largestGroup.length) largestGroup = group;
    }
  }

  return largestGroup;
}

function getRefillColor(grid, row, column, random, maxGroupSize) {
  const block = { id: -1, color: '' };
  grid[row][column] = block;
  const colors = BLOCK_COLORS.map(({ id }) => id);
  for (let index = colors.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [colors[index], colors[swap]] = [colors[swap], colors[index]];
  }

  let smallestGroupSize = Infinity;
  let bestColor = colors[0];
  for (const color of colors) {
    block.color = color;
    const groupSize = findConnectedGroup(grid, row, column).length;
    if (groupSize < smallestGroupSize) {
      smallestGroupSize = groupSize;
      bestColor = color;
    }
    if (groupSize <= maxGroupSize) return color;
  }

  return bestColor;
}

export function isGameOver(grid) {
  return !hasValidMove(grid);
}

export function hasValidMove(grid) {
  if (grid.some((row) => row.some((block) => block?.special))) return true;
  return hasValidGroup(grid);
}

export function collapseAndRefill(
  grid,
  removedGroup,
  nextId,
  random = Math.random,
  score = 0,
) {
  const difficulty = getDifficultyProgress(score);
  const maxGeneratedGroupSize = Math.floor(5.8 - difficulty * 1.8);
  const removed = new Set(removedGroup.map(({ row, column }) => `${row}:${column}`));
  const nextGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE));
  const falls = [];
  const columns = [];
  let id = nextId;

  for (let column = 0; column < GRID_SIZE; column += 1) {
    const survivors = [];

    for (let row = GRID_SIZE - 1; row >= 0; row -= 1) {
      if (!removed.has(`${row}:${column}`)) {
        survivors.push({ block: grid[row][column], fromRow: row });
      }
    }

    const emptyCount = GRID_SIZE - survivors.length;
    columns.push({ column, emptyCount, survivors });
    survivors.forEach(({ block, fromRow }, index) => {
      const toRow = GRID_SIZE - 1 - index;
      nextGrid[toRow][column] = block;
      if (fromRow !== toRow) falls.push({ id: block.id, fromRow, toRow, column });
    });
  }

  for (const { column, emptyCount } of columns) {
    for (let row = 0; row < emptyCount; row += 1) {
      const block = {
        id: id++,
        color: getRefillColor(nextGrid, row, column, random, maxGeneratedGroupSize),
      };
      nextGrid[row][column] = block;
      falls.push({ id: block.id, fromRow: -1, toRow: row, column });
    }
  }

  return { grid: nextGrid, falls, nextId: id };
}
