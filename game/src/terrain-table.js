// terrain-table.js — the 7 terrain types and exactly how each bends a battle.
// def: flat damage soaked. eva: extra dodge. cost: movement points to enter.
// cover: hit% penalty for a ranged shot whose line crosses this tile.

export const TERRAIN = {
  ".": { key: "plain", name: "Plain", cost: 1, def: 0, eva: 0, cover: 0, passable: true,
         fill: "#7a8f4e", fillAlt: "#71854a", glyph: "", blurb: "Open ground. No bonus." },
  "F": { key: "forest", name: "Thornwood", cost: 2, def: 2, eva: 15, cover: 18, passable: true,
         fill: "#3f6338", fillAlt: "#395c33", glyph: "F", blurb: "+2 DEF, +15 dodge, shots through it -18% hit. Move cost 2." },
  "H": { key: "hill", name: "Hill", cost: 2, def: 1, eva: 5, cover: 0, passable: true,
         fill: "#a98d55", fillAlt: "#a0844f", glyph: "H", blurb: "+1 DEF. Ranged units: +1 range, +10% hit. Move cost 2." },
  "~": { key: "river", name: "River", cost: 3, def: -1, eva: 0, cover: 0, passable: true,
         fill: "#2e6f8e", fillAlt: "#2a6784", glyph: "~", blurb: "Slow crossing (cost 3) and -1 DEF while wading." },
  "=": { key: "bridge", name: "Bridge", cost: 1, def: 0, eva: 0, cover: 0, passable: true,
         fill: "#8a6a42", fillAlt: "#81633d", glyph: "=", blurb: "Dry planks over the river. Move cost 1." },
  "T": { key: "fort", name: "Fort", cost: 1, def: 3, eva: 10, cover: 10, passable: true,
         fill: "#9b8f7a", fillAlt: "#91856f", glyph: "T", blurb: "+3 DEF, +10 dodge, heals 4 HP each activation." },
  "#": { key: "wall", name: "Ruined wall", cost: 99, def: 0, eva: 0, cover: 0, passable: false,
         fill: "#5b5348", fillAlt: "#544c42", glyph: "#", blurb: "Impassable. Blocks ranged line of sight." },
};

export const TERRAIN_COUNT = Object.keys(TERRAIN).length;

export function terrainAt(grid, x, y) {
  if (y < 0 || y >= grid.length || x < 0 || x >= grid[0].length) return TERRAIN["#"];
  return TERRAIN[grid[y][x]] || TERRAIN["."];
}

export function terrainCharAt(grid, x, y) {
  if (y < 0 || y >= grid.length || x < 0 || x >= grid[0].length) return "#";
  return grid[y][x];
}
