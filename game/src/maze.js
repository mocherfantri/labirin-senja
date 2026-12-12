// Maze generation and pathfinding.
//
// The labyrinth is carved on a grid of cells with a recursive backtracker,
// then a few walls are knocked through ("braiding") so the maze has loops
// to escape a guard through instead of only dead ends. Cells are expanded
// to a tile grid (wall tiles between floor tiles) that movement, drawing
// and BFS all share.
import { shuffle } from './random.js';

const DIRECTIONS = [
  { dx: 1, dy: 0, wall: 'east', opposite: 'west' },
  { dx: -1, dy: 0, wall: 'west', opposite: 'east' },
  { dx: 0, dy: 1, wall: 'south', opposite: 'north' },
  { dx: 0, dy: -1, wall: 'north', opposite: 'south' },
];

export function generateMaze(cols, rows, random) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({
        x, y, visited: false,
        walls: { north: true, south: true, east: true, west: true },
      });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];

  // Recursive backtracker, written with an explicit stack.
  const stack = [at(0, 0)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRECTIONS
      .map((d) => ({ d, next: at(current.x + d.dx, current.y + d.dy) }))
      .filter((o) => o.next && !o.next.visited);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { d, next } = options[Math.floor(random() * options.length)];
    current.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braid: open some dead-end walls so chases have escape loops.
  for (const cell of shuffle(cells, random)) {
    const closed = DIRECTIONS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    const wallCount = DIRECTIONS.filter((d) => cell.walls[d.wall]).length;
    if (wallCount >= 3 && closed.length > 0 && random() < 0.55) {
      const d = closed[Math.floor(random() * closed.length)];
      cell.walls[d.wall] = false;
      at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
    }
  }

  return { cols, rows, cells, tiles: expandToTiles(cols, rows, at) };
}

// Tile grid: 2*cols+1 by 2*rows+1. Odd coordinates are cell floors,
// even coordinates are walls unless the passage between cells is open.
function expandToTiles(cols, rows, at) {
  const width = cols * 2 + 1;
  const height = rows * 2 + 1;
  const solid = new Array(width * height).fill(true);
  const open = (tx, ty) => { solid[ty * width + tx] = false; };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = at(x, y);
      open(x * 2 + 1, y * 2 + 1);
      if (!cell.walls.east) open(x * 2 + 2, y * 2 + 1);
      if (!cell.walls.south) open(x * 2 + 1, y * 2 + 2);
    }
  }
  return { width, height, solid };
}

export function isSolid(tiles, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= tiles.width || ty >= tiles.height) return true;
  return tiles.solid[ty * tiles.width + tx];
}

// Breadth-first distances over floor tiles from one tile; -1 = unreachable.
export function distanceField(tiles, startX, startY) {
  const dist = new Int32Array(tiles.width * tiles.height).fill(-1);
  const queue = [startY * tiles.width + startX];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    const x = here % tiles.width;
    const y = Math.floor(here / tiles.width);
    for (const d of DIRECTIONS) {
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (isSolid(tiles, nx, ny)) continue;
      const index = ny * tiles.width + nx;
      if (dist[index] !== -1) continue;
      dist[index] = dist[here] + 1;
      queue.push(index);
    }
  }
  return dist;
}

// Shortest tile path from start to goal (inclusive), or null.
export function findPath(tiles, startX, startY, goalX, goalY) {
  const dist = distanceField(tiles, goalX, goalY);
  if (dist[startY * tiles.width + startX] < 0) return null;
  const path = [{ x: startX, y: startY }];
  let x = startX;
  let y = startY;
  while (x !== goalX || y !== goalY) {
    const here = dist[y * tiles.width + x];
    const step = DIRECTIONS.find((d) =>
      !isSolid(tiles, x + d.dx, y + d.dy) &&
      dist[(y + d.dy) * tiles.width + (x + d.dx)] === here - 1);
    if (!step) return null;
    x += step.dx;
    y += step.dy;
    path.push({ x, y });
  }
  return path;
}

// The floor tile farthest (by walking distance) from a start tile —
// where the exit gate and the golden keys like to hide.
export function farthestTiles(tiles, startX, startY, count, random) {
  const dist = distanceField(tiles, startX, startY);
  const floors = [];
  for (let y = 1; y < tiles.height; y += 2) {
    for (let x = 1; x < tiles.width; x += 2) {
      const d = dist[y * tiles.width + x];
      if (d > 0) floors.push({ x, y, d });
    }
  }
  floors.sort((a, b) => b.d - a.d);
  const chosen = [];
  for (const tile of floors) {
    if (chosen.length >= count) break;
    // Keep chosen spots spread apart so keys are a real hunt.
    if (chosen.every((c) => Math.abs(c.x - tile.x) + Math.abs(c.y - tile.y) >= 6)) {
      chosen.push(tile);
    }
  }
  while (chosen.length < count && floors.length > chosen.length) {
    const tile = floors[Math.floor(random() * Math.min(floors.length, 12))];
    if (!chosen.includes(tile)) chosen.push(tile);
  }
  return chosen;
}
