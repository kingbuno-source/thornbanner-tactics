// layout.js — fixed 1280x720 stage geometry shared by renderers and input.
// Board on the left, command panel on the right, turn-order strip on top.

export const STAGE_W = 1280;
export const STAGE_H = 720;
export const TOP_BAR_H = 52;
export const TURN_STRIP = { x: 14, y: 58, w: 1252, h: 44 };
export const BOARD_AREA = { x: 14, y: 110, w: 884, h: 566 };
export const PANEL = { x: 910, y: 110, w: 356, h: 566 };
export const FOOTER = { x: 14, y: 682, w: 1252, h: 32 };

export function boardGeometry(cols, rows) {
  const cell = Math.floor(Math.min(BOARD_AREA.w / cols, BOARD_AREA.h / rows));
  const w = cell * cols;
  const h = cell * rows;
  return {
    cell,
    x: BOARD_AREA.x + Math.floor((BOARD_AREA.w - w) / 2),
    y: BOARD_AREA.y + Math.floor((BOARD_AREA.h - h) / 2),
    w,
    h,
  };
}

export function tileCenter(geo, tx, ty) {
  return { x: geo.x + tx * geo.cell + geo.cell / 2, y: geo.y + ty * geo.cell + geo.cell / 2 };
}

export function pixelToTile(geo, px, py, cols, rows) {
  const tx = Math.floor((px - geo.x) / geo.cell);
  const ty = Math.floor((py - geo.y) / geo.cell);
  if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) return null;
  return { x: tx, y: ty };
}

export const COLORS = {
  ink: "#f3e9d2",
  dim: "#c9b995",
  faint: "#8f8065",
  panel: "#241b12",
  panelEdge: "#57432a",
  gold: "#e8b64c",
  hero: "#3fa7d6",
  heroDark: "#1d5f80",
  enemy: "#d6503f",
  enemyDark: "#7e2a20",
  moveBlue: "rgba(64,156,255,0.42)",
  attackRed: "rgba(255,74,56,0.38)",
  healGreen: "rgba(96,220,140,0.40)",
  good: "#7dd87d",
  bad: "#ff7a66",
};
