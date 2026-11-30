import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOCK_COLORS,
  GRID_SIZE,
  collapseAndRefill,
  createGame,
  findLargestGroup,
  findConnectedGroup,
  hasValidMove,
  hasValidGroup,
  isGameOver,
  getDifficultyProgress,
} from './game-engine.js';

function createGrid(colorAt) {
  return Array.from({ length: GRID_SIZE }, (_, row) =>
    Array.from({ length: GRID_SIZE }, (_, column) => ({
      id: `${row}-${column}`,
      color: colorAt(row, column),
    })),
  );
}

test('creates a full 8-by-8 opening with several playable groups and five block colors', () => {
  const game = createGame(Math.random);

  assert.equal(game.grid.length, GRID_SIZE);
  assert.ok(game.grid.every((row) => row.length === GRID_SIZE));
  assert.equal(BLOCK_COLORS.length, 5);
  assert.equal(hasValidGroup(game.grid), true);
  assert.equal(isGameOver(game.grid), false);
  assert.ok(findLargestGroup(game.grid).length <= 6);
  assert.equal(game.nextId, GRID_SIZE * GRID_SIZE);

  const componentSizes = new Set();
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      const group = findConnectedGroup(game.grid, row, column);
      if (group.length >= 3) componentSizes.add(group.map(({ row: r, column: c }) => `${r}:${c}`).sort().join(','));
    }
  }
  assert.ok(componentSizes.size >= 3);
});

test('uses a bounded, deterministic opening when random generation is pathological', () => {
  const game = createGame(() => 0.1);
  assert.equal(hasValidGroup(game.grid), true);
  assert.ok(findLargestGroup(game.grid).length <= 6);
  assert.equal(game.nextId, GRID_SIZE * GRID_SIZE);
});

test('difficulty progress increases continuously with score', () => {
  const checkpoints = [0, 5000, 15000, 30000, 50000, 100000];
  const progress = checkpoints.map(getDifficultyProgress);
  assert.deepEqual(progress, [0, 0.2, 0.4, 0.65, 0.85, 1]);
  assert.ok(progress.every((value, index) => index === 0 || value > progress[index - 1]));
  assert.throws(() => getDifficultyProgress(-1), /score de difficulté/);
});

test('connects blocks horizontally and vertically but not diagonally', () => {
  const grid = createGrid((row, column) => ((row + column) % 2 === 0 ? 'violet' : 'cyan'));
  grid[1][1].color = 'violet';

  assert.deepEqual(findConnectedGroup(grid, 0, 0), [{ row: 0, column: 0 }]);
  assert.deepEqual(findConnectedGroup(grid, -1, 0), []);

  grid[0][2].color = 'cyan';
  grid[0][1].color = 'violet';
  const group = findConnectedGroup(grid, 0, 0);
  assert.equal(group.length, 3);
  assert.equal(hasValidGroup(grid), true);
});

test('detects game over when no group of three remains', () => {
  const grid = createGrid((row, column) => ((row + column) % 2 === 0 ? 'violet' : 'cyan'));

  assert.equal(hasValidGroup(grid), false);
  assert.equal(isGameOver(grid), true);
});

test('a special block remains playable but does not join a normal color group', () => {
  const grid = createGrid((row, column) => ((row + column) % 2 === 0 ? 'violet' : 'cyan'));
  grid[0][0].special = 'bomb';

  assert.deepEqual(findConnectedGroup(grid, 0, 0), []);
  assert.equal(hasValidGroup(grid), false);
  assert.equal(hasValidMove(grid), true);
  assert.equal(isGameOver(grid), false);
});

test('collapses each column, preserves survivor order and refills every empty cell', () => {
  const grid = createGrid((row, column) => `color-${row}-${column}`);
  const removed = [{ row: 2, column: 3 }, { row: 3, column: 3 }];
  const { grid: collapsed, falls, nextId } = collapseAndRefill(grid, removed, 64, () => 0.2);

  assert.equal(collapsed.length, GRID_SIZE);
  assert.ok(collapsed.every((row) => row.length === GRID_SIZE && row.every(Boolean)));
  assert.equal(collapsed[7][3].id, '7-3');
  assert.equal(collapsed[6][3].id, '6-3');
  assert.equal(collapsed[5][3].id, '5-3');
  assert.equal(collapsed[4][3].id, '4-3');
  assert.equal(collapsed[3][3].id, '1-3');
  assert.equal(collapsed[2][3].id, '0-3');
  assert.equal(collapsed[0][3].id, 64);
  assert.equal(collapsed[1][3].id, 65);
  assert.equal(nextId, 66);
  assert.equal(falls.length, 4);
});

test('caps generated groups using the completed fallen board, including surviving neighbors', () => {
  const grid = createGrid((row, column) =>
    (row + column) % 2 === 0 ? 'violet' : 'cyan',
  );
  for (const column of [0, 1, 2]) {
    grid[7][column].color = 'violet';
  }
  const removed = [0, 1, 2].map((column) => ({ row: 7, column }));
  const { grid: filled } = collapseAndRefill(grid, removed, 64, () => 0.2, 50000);
  const spawnedIds = new Set(
    filled.flat().filter(({ id }) => id >= 64).map(({ id }) => id),
  );
  const checked = new Set();

  assert.equal(filled.every((row) => row.every(Boolean)), true);
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      const group = findConnectedGroup(filled, row, column);
      const key = group.map(({ row: groupRow, column: groupColumn }) =>
        `${groupRow}:${groupColumn}`,
      ).sort().join(',');
      if (checked.has(key)) continue;
      checked.add(key);
      if (group.some(({ row: groupRow, column: groupColumn }) =>
        spawnedIds.has(filled[groupRow][groupColumn].id),
      )) {
        assert.ok(group.length <= 4, `Generated group exceeded expert cap: ${group.length}`);
      }
    }
  }
});
