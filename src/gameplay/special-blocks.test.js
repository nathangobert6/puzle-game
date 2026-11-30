import test from 'node:test';
import assert from 'node:assert/strict';
import { collapseAndRefill, GRID_SIZE } from './game-engine.js';
import {
  getSpecialAffectedCells,
  getSpecialReward,
  placeSpecialReward,
  SPECIAL_TYPES,
} from './special-blocks.js';

function createGrid(colorAt = () => 'violet') {
  return Array.from({ length: GRID_SIZE }, (_, row) =>
    Array.from({ length: GRID_SIZE }, (_, column) => ({
      id: `${row}-${column}`,
      color: colorAt(row, column),
    })),
  );
}

function assertCellsDestroyedAndRefilled(grid, affectedCells) {
  const removedIds = new Set(
    affectedCells.map(({ row, column }) => grid[row][column].id),
  );
  const { grid: refilled } = collapseAndRefill(grid, affectedCells, 1000, () => 0.1);
  const remainingIds = new Set(refilled.flat().map(({ id }) => id));

  assert.ok(refilled.every((row) => row.length === GRID_SIZE && row.every(Boolean)));
  assert.ok([...removedIds].every((id) => !remainingIds.has(id)));
}

test('a purchased booster targets a cell without changing its natural special', () => {
  const grid = createGrid();
  grid[4][3].special = SPECIAL_TYPES.COLOR_PULSE;
  assert.equal(getSpecialAffectedCells(grid, 4, 3, SPECIAL_TYPES.BOMB).length, 9);
  assert.equal(grid[4][3].special, SPECIAL_TYPES.COLOR_PULSE);
  assert.equal(getSpecialAffectedCells(grid, 4, 3).length, GRID_SIZE * GRID_SIZE);
});

test('grants one balanced special for a large group or sustained combo', () => {
  assert.equal(getSpecialReward(6, 1), null);
  assert.equal(getSpecialReward(7, 1), SPECIAL_TYPES.BOMB);
  assert.equal(getSpecialReward(8, 3), SPECIAL_TYPES.BOMB);
  assert.equal(getSpecialReward(9, 1), SPECIAL_TYPES.LINE_PULSE);
  assert.equal(getSpecialReward(5, 7), SPECIAL_TYPES.COLOR_PULSE);
  assert.equal(getSpecialReward(3, 15), null);
  assert.equal(getSpecialReward(7, 7, true), null);
  assert.equal(getSpecialReward(7, 1, false, 50000), null);
  assert.equal(getSpecialReward(9, 1, false, 50000), SPECIAL_TYPES.BOMB);
  assert.equal(getSpecialReward(8, 9, false, 50000), SPECIAL_TYPES.COLOR_PULSE);
});

test('places a rewarded special in a newly refilled cell nearest the cleared group', () => {
  const grid = createGrid();
  grid[0][2].id = 100;
  const falls = [{ id: 100, fromRow: -1, toRow: 0, column: 2 }];
  const block = placeSpecialReward(
    grid,
    falls,
    SPECIAL_TYPES.BOMB,
    [{ row: 6, column: 2 }],
  );

  assert.equal(block, grid[0][2]);
  assert.equal(block.special, SPECIAL_TYPES.BOMB);
});

test('BOMB affects a clipped 3-by-3 area around its position', () => {
  const grid = createGrid();
  grid[0][0].special = SPECIAL_TYPES.BOMB;

  const cells = getSpecialAffectedCells(grid, 0, 0);

  assert.equal(cells.length, 4);
  assert.ok(cells.every(({ row, column }) => row <= 1 && column <= 1));
  assertCellsDestroyedAndRefilled(grid, cells);

  grid[4][4].special = SPECIAL_TYPES.BOMB;
  assert.equal(getSpecialAffectedCells(grid, 4, 4).length, 9);
});

test('LINE PULSE affects exactly the full selected row', () => {
  const grid = createGrid();
  grid[4][3].special = SPECIAL_TYPES.LINE_PULSE;

  const cells = getSpecialAffectedCells(grid, 4, 3);

  assert.equal(cells.length, GRID_SIZE);
  assert.ok(cells.every(({ row }) => row === 4));
  assertCellsDestroyedAndRefilled(grid, cells);
});

test('COLOR PULSE affects every block of its color and leaves other colors alone', () => {
  const grid = createGrid((row, column) => ((row + column) % 2 ? 'cyan' : 'violet'));
  grid[0][0].special = SPECIAL_TYPES.COLOR_PULSE;

  const cells = getSpecialAffectedCells(grid, 0, 0);

  assert.equal(cells.length, 32);
  assert.ok(cells.every(({ row, column }) => grid[row][column].color === 'violet'));
  assertCellsDestroyedAndRefilled(grid, cells);
});
