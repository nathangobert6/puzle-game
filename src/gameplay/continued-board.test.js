import test from 'node:test';
import assert from 'node:assert/strict';
import { createContinuedBoard } from './continued-board.js';
import { GRID_SIZE, isGameOver } from './game-engine.js';

test('continues a dead board by rearranging its existing blocks into a playable grid', () => {
  const grid = Array.from({ length: GRID_SIZE }, (_, row) =>
    Array.from({ length: GRID_SIZE }, (_, column) => ({
      id: row * GRID_SIZE + column,
      color: (row + column) % 2 === 0 ? 'violet' : 'cyan',
    })),
  );
  assert.equal(isGameOver(grid), true);

  const continued = createContinuedBoard(grid, () => 0);

  assert.equal(isGameOver(continued), false);
  assert.deepEqual(
    continued.flat().map(({ id, color }) => `${id}:${color}`).sort(),
    grid.flat().map(({ id, color }) => `${id}:${color}`).sort(),
  );
});
