/**
 * Cosmetic explosions - visual only, never reads or changes game state.
 */
import { GRID_SIZE } from './game-engine.js';

export const COSMETIC_EXPLOSION_PROFILES = Object.freeze({
  purple_burst: Object.freeze({
    palette: ['#f5d0fe', '#c084fc', '#a855f7', '#7e22ce'],
    glow: 'rgb(168 85 247 / 80%)',
    ring: '#c084fc',
    spread: 1,
    particles: 4,
    rings: 1,
    core: false,
  }),
  cyan_burst: Object.freeze({
    palette: ['#ecfeff', '#67e8f9', '#22d3ee', '#0891b2'],
    glow: 'rgb(34 211 238 / 80%)',
    ring: '#67e8f9',
    spread: 1.25,
    particles: 4,
    rings: 2,
    core: false,
  }),
  neon_explosion: Object.freeze({
    palette: ['#fef08a', '#f472b6', '#22d3ee', '#4ade80', '#e879f9'],
    glow: 'rgb(244 114 182 / 80%)',
    ring: '#f0abfc',
    spread: 1.5,
    particles: 6,
    rings: 2,
    core: true,
  }),
});

export const MAX_COSMETIC_NODES = 96;
const DENSE_CELL_COUNT = 12;
const CLEANUP_DELAY_MS = 1300;
const COLOR_CASCADE_LIMIT = 16;

export function isCosmeticExplosion(effectId) {
  return Object.hasOwn(COSMETIC_EXPLOSION_PROFILES, effectId);
}

/**
 * Creates the explosion DOM under `layer` and removes it after its animation.
 * `kind` is one of: 'normal', 'group', 'bomb', 'line', 'color'.
 */
export function playCosmeticExplosion(layer, { effectId, cells, boardRect, layerRect, kind = 'normal' }) {
  const profile = COSMETIC_EXPLOSION_PROFILES[effectId];
  if (!profile || cells.length === 0) return 0;

  const doc = layer.ownerDocument;
  const cellSize = boardRect.width / GRID_SIZE;
  const boardX = boardRect.left - layerRect.left;
  const boardY = boardRect.top - layerRect.top;
  const pixelX = (column) => boardX + (column + 0.5) * cellSize;
  const pixelY = (row) => boardY + (row + 0.5) * cellSize;
  const dense = cells.length > DENSE_CELL_COUNT;
  const nodes = [];

  const place = (className, left, top, size = 0, delay = 0) => {
    if (nodes.length >= MAX_COSMETIC_NODES) return null;
    const node = doc.createElement('span');
    node.className = className;
    node.style.left = `${left}px`;
    node.style.top = `${top}px`;
    if (size) {
      node.style.width = `${size}px`;
      node.style.height = `${size}px`;
    }
    node.style.setProperty('--cosmetic-ring', profile.ring);
    node.style.setProperty('--cosmetic-glow', profile.glow);
    node.style.setProperty('--cosmetic-delay', `${delay}ms`);
    nodes.push(node);
    return node;
  };

  const sized = (className, left, top, width, height, delay = 0) => {
    const node = place(className, left, top, 0, delay);
    if (node) {
      node.style.width = `${width}px`;
      node.style.height = `${height}px`;
    }
    return node;
  };

  const burst = (x, y, scale, particleCount, ringCount, delay = 0) => {
    if (!dense) {
      place('cosmetic-glow', x, y, cellSize * scale * 2.2, delay);
      if (profile.core) place('cosmetic-glow cosmetic-glow--core', x, y, cellSize * scale * 1.1, delay);
      for (let ring = 0; ring < ringCount; ring += 1) {
        place('cosmetic-ring', x, y, cellSize * scale * 2.4, delay + ring * 110);
      }
    }
    const count = dense ? Math.min(particleCount, 2) : particleCount;
    const size = Math.round(4 + scale * 2);
    for (let index = 0; index < count; index += 1) {
      const particle = place('game-particle game-particle--cosmetic', x, y, 0, delay);
      if (!particle) return;
      const angle = (Math.PI * 2 * index) / count;
      const distance = cellSize * scale * profile.spread * (index % 2 === 0 ? 0.9 : 0.6);
      particle.style.width = `${size}px`;
      particle.style.height = `${size}px`;
      particle.style.background = profile.palette[index % profile.palette.length];
      particle.style.setProperty('--particle-x', `${(Math.cos(angle) * distance).toFixed(1)}px`);
      particle.style.setProperty('--particle-y', `${(Math.sin(angle) * distance).toFixed(1)}px`);
    }
  };

  const perCell = (scale, particleCount, ringCount) => {
    cells.forEach((cell) => burst(pixelX(cell.column), pixelY(cell.row), scale, particleCount, ringCount));
  };

  const centerX = pixelX(cells.reduce((sum, cell) => sum + cell.column, 0) / cells.length);
  const centerY = pixelY(cells.reduce((sum, cell) => sum + cell.row, 0) / cells.length);

  const flash = (x, y, size, delay = 0) => place('cosmetic-flash', x, y, size, delay);

  const sparks = (x, y, count, reach, scale, delay, angles = null) => {
    for (let index = 0; index < count; index += 1) {
      const particle = place('game-particle game-particle--cosmetic cosmetic-spark', x, y, 0, delay);
      if (!particle) return;
      const angle = angles ? angles[index % angles.length] : (Math.PI * 2 * index) / count;
      const distance = reach * (index % 3 === 0 ? 1.15 : 0.7);
      const size = Math.round(3 + scale * 2);
      particle.style.width = `${size}px`;
      particle.style.height = `${size}px`;
      particle.style.background = profile.palette[index % profile.palette.length];
      particle.style.setProperty('--particle-x', `${(Math.cos(angle) * distance).toFixed(1)}px`);
      particle.style.setProperty('--particle-y', `${(Math.sin(angle) * distance).toFixed(1)}px`);
    }
  };

  const bomb = () => {
    flash(centerX, centerY, cellSize * 9);
    place('cosmetic-ring cosmetic-ring--shock', centerX, centerY, cellSize * 6);
    place('cosmetic-ring cosmetic-ring--wave', centerX, centerY, cellSize * 9, 70);
    burst(centerX, centerY, 1.8, 12, profile.rings + 1);
    sparks(centerX, centerY, 14, cellSize * 3.4, 1.2, 40);
    cells.forEach((cell) => {
      const x = pixelX(cell.column);
      const y = pixelY(cell.row);
      burst(x, y, 1, 2, 0, 120);
      place('cosmetic-dissolve', x, y, cellSize * 0.9, 120);
    });
  };

  const line = () => {
    const horizontal = new Set(cells.map((cell) => cell.row)).size === 1;
    const sorted = [...cells].sort((a, b) => (horizontal ? a.column - b.column : a.row - b.row));
    const lineY = pixelY(sorted[0].row);
    const lineX = pixelX(sorted[0].column);
    const thickness = cellSize * 0.8;
    const trailThickness = cellSize * 1.8;
    place('cosmetic-glow', centerX, centerY, boardRect.width * 0.8);
    if (profile.core) place('cosmetic-glow cosmetic-glow--core', centerX, centerY, cellSize * 1.5);
    if (horizontal) {
      sized('cosmetic-trail cosmetic-trail--row', boardX, lineY - trailThickness / 2, boardRect.width, trailThickness);
      sized('cosmetic-beam cosmetic-beam--row', boardX, lineY - thickness / 2, boardRect.width, thickness);
    } else {
      sized('cosmetic-trail cosmetic-trail--column', lineX - trailThickness / 2, boardY, trailThickness, boardRect.height);
      sized('cosmetic-beam cosmetic-beam--column', lineX - thickness / 2, boardY, thickness, boardRect.height);
    }
    const axis = horizontal ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2];
    sorted.forEach((cell, rank) => {
      const x = pixelX(cell.column);
      const y = pixelY(cell.row);
      const delay = rank * 35;
      flash(x, y, cellSize * 1.2, delay);
      sparks(x, y, 4, cellSize * 0.9, 1, delay, axis);
      place('cosmetic-dissolve', x, y, cellSize * 0.9, delay + 60);
    });
  };

  const color = () => {
    const avgColumn = cells.reduce((sum, cell) => sum + cell.column, 0) / cells.length;
    const avgRow = cells.reduce((sum, cell) => sum + cell.row, 0) / cells.length;
    flash(centerX, centerY, boardRect.width * 0.9);
    place('cosmetic-glow', centerX, centerY, boardRect.width * 0.9, 0);
    place('cosmetic-ring cosmetic-ring--wave', centerX, centerY, boardRect.width * 1.4, 60);
    const ordered = [...cells].sort(
      (a, b) => Math.hypot(a.column - avgColumn, a.row - avgRow) - Math.hypot(b.column - avgColumn, b.row - avgRow),
    );
    ordered.forEach((cell, rank) => {
      const x = pixelX(cell.column);
      const y = pixelY(cell.row);
      const delay = 80 + rank * 45;
      place('cosmetic-dissolve', x, y, cellSize * 0.9, delay);
      if (rank < COLOR_CASCADE_LIMIT) burst(x, y, 1.1, 4, 1, delay);
    });
  };

  if (kind === 'bomb') {
    bomb();
  } else if (kind === 'line') {
    line();
  } else if (kind === 'color') {
    color();
  } else {
    if (kind === 'group') place('cosmetic-ring cosmetic-ring--shock', centerX, centerY, cellSize * 4);
    perCell(kind === 'group' ? 1.35 : 1, profile.particles, profile.rings);
  }

  const fragment = doc.createDocumentFragment();
  nodes.forEach((node) => {
    node.addEventListener('animationend', () => node.remove(), { once: true });
    fragment.append(node);
  });
  layer.append(fragment);
  setTimeout(() => nodes.forEach((node) => node.remove()), CLEANUP_DELAY_MS);
  return nodes.length;
}
