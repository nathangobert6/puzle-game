import { GRID_SIZE, isGameOver } from './game-engine.js';

function shuffle(items, random) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function gridFromBlocks(blocks) {
  return Array.from({ length: GRID_SIZE }, (_, row) =>
    blocks.slice(row * GRID_SIZE, (row + 1) * GRID_SIZE),
  );
}

export function createContinuedBoard(grid, random = Math.random) {
  if (
    !Array.isArray(grid) ||
    grid.length !== GRID_SIZE ||
    grid.some((row) => !Array.isArray(row) || row.length !== GRID_SIZE)
  ) {
    throw new TypeError('La grille à reprendre doit être complète.');
  }

  const blocks = grid.flat();
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = gridFromBlocks(shuffle(blocks, random));
    if (!isGameOver(candidate)) return candidate;
  }

  const blocksByColor = new Map();
  blocks.forEach((block) => {
    if (!block.special) {
      const colorBlocks = blocksByColor.get(block.color) ?? [];
      colorBlocks.push(block);
      blocksByColor.set(block.color, colorBlocks);
    }
  });
  const matchingBlocks = [...blocksByColor.values()]
    .sort((left, right) => right.length - left.length)[0];
  if (!matchingBlocks || matchingBlocks.length < 3) {
    throw new Error('La grille ne contient pas assez de blocs pour reprendre la partie.');
  }

  const openingGroup = matchingBlocks.slice(0, 3);
  const remaining = shuffle(
    blocks.filter((block) => !openingGroup.includes(block)),
    random,
  );
  const continued = Array.from({ length: GRID_SIZE }, () =>
    Array(GRID_SIZE).fill(null),
  );
  continued[0].splice(0, openingGroup.length, ...openingGroup);

  let nextBlock = 0;
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      if (continued[row][column] === null) {
        continued[row][column] = remaining[nextBlock++];
      }
    }
  }

  return continued;
}
