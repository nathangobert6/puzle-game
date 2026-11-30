import { getDifficultyProgress, GRID_SIZE } from './game-engine.js';

export const SPECIAL_TYPES = Object.freeze({
  BOMB: 'bomb',
  LINE_PULSE: 'line-pulse',
  COLOR_PULSE: 'color-pulse',
});

export const SPECIAL_REWARD_CONFIG = Object.freeze({
  bombGroupSize: 7,
  linePulseGroupSize: 9,
  colorPulseMultiplier: 7,
});

export const SPECIAL_LABELS = Object.freeze({
  [SPECIAL_TYPES.BOMB]: 'BOMB',
  [SPECIAL_TYPES.LINE_PULSE]: 'LINE PULSE',
  [SPECIAL_TYPES.COLOR_PULSE]: 'COLOR PULSE',
});

export const SPECIAL_DESCRIPTIONS = Object.freeze({
  [SPECIAL_TYPES.BOMB]: 'détruit une zone de 3 par 3',
  [SPECIAL_TYPES.LINE_PULSE]: 'détruit toute la ligne',
  [SPECIAL_TYPES.COLOR_PULSE]: 'détruit les blocs de sa couleur',
});

export function getSpecialReward(
  groupSize,
  multiplier,
  hasExistingSpecial = false,
  score = 0,
) {
  if (hasExistingSpecial) return null;
  const difficulty = getDifficultyProgress(score);
  const linePulseThreshold =
    SPECIAL_REWARD_CONFIG.linePulseGroupSize + difficulty * 2;
  const bombThreshold = SPECIAL_REWARD_CONFIG.bombGroupSize + difficulty * 2;
  const colorPulseThreshold =
    SPECIAL_REWARD_CONFIG.colorPulseMultiplier + difficulty * 2;
  const colorPulseGroupThreshold =
    SPECIAL_REWARD_CONFIG.bombGroupSize - 2 + difficulty * 3;

  if (groupSize >= linePulseThreshold) {
    return SPECIAL_TYPES.LINE_PULSE;
  }
  if (groupSize >= bombThreshold) return SPECIAL_TYPES.BOMB;
  if (groupSize >= colorPulseGroupThreshold && multiplier >= colorPulseThreshold) {
    return SPECIAL_TYPES.COLOR_PULSE;
  }

  return null;
}

export function placeSpecialReward(grid, falls, specialType, clearedGroup) {
  if (!specialType) return null;
  const candidates = falls.filter(({ fromRow }) => fromRow === -1);
  if (candidates.length === 0) return null;

  const centerRow = clearedGroup.reduce((sum, cell) => sum + cell.row, 0) / clearedGroup.length;
  const centerColumn =
    clearedGroup.reduce((sum, cell) => sum + cell.column, 0) / clearedGroup.length;
  const { id, toRow, column } = candidates.reduce((nearest, candidate) => {
    const distance =
      Math.abs(candidate.toRow - centerRow) + Math.abs(candidate.column - centerColumn);
    const nearestDistance =
      Math.abs(nearest.toRow - centerRow) + Math.abs(nearest.column - centerColumn);
    return distance < nearestDistance ? candidate : nearest;
  });
  const block = grid[toRow][column];
  if (block.id !== id) throw new Error('Impossible de placer le bloc spécial dans la grille.');

  block.special = specialType;
  return block;
}

export function getSpecialAffectedCells(grid, row, column, specialType = grid[row]?.[column]?.special) {
  const block = grid[row]?.[column];
  if (!block || !specialType) return [];

  const cells = [];
  for (let targetRow = 0; targetRow < GRID_SIZE; targetRow += 1) {
    for (let targetColumn = 0; targetColumn < GRID_SIZE; targetColumn += 1) {
      const target = grid[targetRow][targetColumn];
      let affected = false;

      if (specialType === SPECIAL_TYPES.BOMB) {
        affected =
          Math.abs(targetRow - row) <= 1 && Math.abs(targetColumn - column) <= 1;
      } else if (specialType === SPECIAL_TYPES.LINE_PULSE) {
        affected = targetRow === row;
      } else if (specialType === SPECIAL_TYPES.COLOR_PULSE) {
        affected = target.color === block.color;
      } else {
        throw new Error(`Type de bloc spécial inconnu : ${specialType}`);
      }

      if (affected) cells.push({ row: targetRow, column: targetColumn });
    }
  }

  return cells;
}
