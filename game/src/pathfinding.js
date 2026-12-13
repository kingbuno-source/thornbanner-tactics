// pathfinding.js — Dijkstra movement over terrain costs, line-of-sight,
// and the range-band tiles a unit threatens from where it stands.

import { terrainAt } from "./terrain-table.js";

export const keyOf = (x, y) => x + "," + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Every tile `unit` can stop on within its movement points, with the path.
// Allies may be passed through, enemies block, walls and water-slow apply.
export function reachableTiles(grid, units, unit, movePoints) {
  const cols = grid[0].length;
  const rows = grid.length;
  const best = new Map();
  const startKey = keyOf(unit.x, unit.y);
  best.set(startKey, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const curEntry = best.get(keyOf(cur.x, cur.y));
    if (!curEntry || cur.cost > curEntry.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const terr = terrainAt(grid, nx, ny);
      if (!terr.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terr.cost;
      if (cost > movePoints) continue;
      const k = keyOf(nx, ny);
      const old = best.get(k);
      if (!old || cost < old.cost) {
        best.set(k, { x: nx, y: ny, cost, path: [...curEntry.path, { x: nx, y: ny }] });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Cannot stop on an occupied tile (other than your own start).
  for (const [k, entry] of [...best.entries()]) {
    const occupant = unitAt(units, entry.x, entry.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// Tiles inside a Manhattan range band around (x, y), clipped to the map.
export function rangeBandTiles(cols, rows, x, y, rangeMin, rangeMax) {
  const out = [];
  for (let ty = y - rangeMax; ty <= y + rangeMax; ty++) {
    for (let tx = x - rangeMax; tx <= x + rangeMax; tx++) {
      if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) continue;
      const d = manhattan(x, y, tx, ty);
      if (d >= rangeMin && d <= rangeMax) out.push({ x: tx, y: ty });
    }
  }
  return out;
}

// Bresenham line between tile centres, endpoints excluded.
export function lineBetween(ax, ay, bx, by) {
  const pts = [];
  let x = ax;
  let y = ay;
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x === bx && y === by) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === bx && y === by) break;
    pts.push({ x, y });
  }
  return pts;
}

// What stands between a shooter and its target: walls block, woods cover.
export function shotObstruction(grid, ax, ay, bx, by) {
  let cover = 0;
  let coverName = "";
  for (const p of lineBetween(ax, ay, bx, by)) {
    const terr = terrainAt(grid, p.x, p.y);
    if (terr.key === "wall") return { blocked: true, cover: 0, coverName: "ruined wall" };
    if (terr.cover > cover) { cover = terr.cover; coverName = terr.name.toLowerCase(); }
  }
  return { blocked: false, cover, coverName };
}
