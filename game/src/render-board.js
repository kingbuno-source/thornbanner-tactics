// render-board.js — terrain painting (thornwood, hills, river, bridge,
// fort, ruined walls), movement/attack/threat overlays that never hide
// the board, path preview, cursor and the seize banner marker.

import { boardGeometry, tileCenter, COLORS } from "./layout.js";
import { terrainAt } from "./terrain-table.js";
import { keyOf } from "./pathfinding.js";

function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function paintTerrainTile(ctx, G, geo, tx, ty) {
  const terr = terrainAt(G.grid, tx, ty);
  const px = geo.x + tx * geo.cell;
  const py = geo.y + ty * geo.cell;
  const c = geo.cell;
  ctx.fillStyle = (tx + ty) % 2 === 0 ? terr.fill : terr.fillAlt;
  ctx.fillRect(px, py, c, c);
  const r1 = tileHash(tx, ty);
  const r2 = tileHash(ty + 40, tx + 9);

  if (terr.key === "plain") {
    ctx.strokeStyle = "rgba(46,64,28,0.55)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const gx = px + c * (0.22 + 0.28 * i) + r1 * 4;
      const gy = py + c * (0.72 - 0.12 * i);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 2, gy - c * 0.16);
      ctx.moveTo(gx + 3, gy);
      ctx.lineTo(gx + 5, gy - c * 0.13);
      ctx.stroke();
    }
  } else if (terr.key === "forest") {
    for (let i = 0; i < 3; i++) {
      const cx = px + c * (0.28 + 0.24 * i) + (i === 1 ? r1 * 5 - 2 : 0);
      const base = py + c * (0.82 - (i % 2) * 0.1);
      const h = c * (0.52 + 0.1 * ((r2 + i * 0.3) % 1));
      ctx.fillStyle = "#4a3520";
      ctx.fillRect(cx - 2, base - h * 0.25, 4, h * 0.25);
      ctx.fillStyle = i === 1 ? "#2c4f2a" : "#356032";
      ctx.beginPath();
      ctx.moveTo(cx, base - h);
      ctx.lineTo(cx - c * 0.2, base - h * 0.2);
      ctx.lineTo(cx + c * 0.2, base - h * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(232,182,76,0.8)";
      ctx.beginPath();
      ctx.arc(cx, base - h * 0.55, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terr.key === "hill") {
    ctx.strokeStyle = "rgba(90,68,34,0.75)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const inset = c * (0.14 + i * 0.13);
      ctx.beginPath();
      ctx.ellipse(px + c / 2, py + c * 0.58, c / 2 - inset, c * 0.3 - i * c * 0.07, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(70,52,26,0.9)";
    ctx.beginPath();
    ctx.moveTo(px + c * 0.5, py + c * 0.16);
    ctx.lineTo(px + c * 0.62, py + c * 0.34);
    ctx.lineTo(px + c * 0.38, py + c * 0.34);
    ctx.closePath();
    ctx.fill();
  } else if (terr.key === "river") {
    ctx.strokeStyle = "rgba(190,230,245,0.65)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + c * (0.26 + i * 0.24);
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + (c / 4) * s;
        const off = Math.sin((s + r1 * 3 + i) * 1.7) * 2.4;
        if (s === 0) ctx.moveTo(wx, wy + off); else ctx.lineTo(wx, wy + off);
      }
      ctx.stroke();
    }
  } else if (terr.key === "bridge") {
    ctx.fillStyle = "#2e6f8e";
    ctx.fillRect(px, py, c, c * 0.16);
    ctx.fillRect(px, py + c * 0.84, c, c * 0.16);
    ctx.fillStyle = "#9a7848";
    ctx.fillRect(px, py + c * 0.16, c, c * 0.68);
    ctx.strokeStyle = "rgba(60,40,18,0.8)";
    ctx.lineWidth = 1.6;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + (c / 4) * i, py + c * 0.16);
      ctx.lineTo(px + (c / 4) * i, py + c * 0.84);
      ctx.stroke();
    }
    ctx.fillStyle = "#6e5230";
    ctx.fillRect(px, py + c * 0.16, c, 3);
    ctx.fillRect(px, py + c * 0.84 - 3, c, 3);
  } else if (terr.key === "fort") {
    ctx.fillStyle = "#7d7260";
    ctx.fillRect(px + 3, py + 3, c - 6, c - 6);
    ctx.fillStyle = "#a89a80";
    const merlon = c / 5;
    for (let i = 0; i < 5; i += 2) {
      ctx.fillRect(px + 3 + i * merlon, py + 3, merlon, 6);
      ctx.fillRect(px + 3 + i * merlon, py + c - 9, merlon, 6);
      ctx.fillRect(px + 3, py + 3 + i * merlon, 6, merlon);
      ctx.fillRect(px + c - 9, py + 3 + i * merlon, 6, merlon);
    }
    ctx.fillStyle = "#5e5342";
    ctx.beginPath();
    ctx.arc(px + c / 2, py + c / 2, c * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e8b64c";
    ctx.font = "bold " + Math.round(c * 0.3) + "px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("✚", px + c / 2, py + c / 2 + 1);
  } else if (terr.key === "wall") {
    ctx.fillStyle = "#6a6053";
    ctx.fillRect(px + 2, py + c * 0.18, c - 4, c * 0.64);
    ctx.strokeStyle = "rgba(34,28,20,0.85)";
    ctx.lineWidth = 1.6;
    for (let row = 0; row < 3; row++) {
      const wy = py + c * (0.18 + row * 0.21);
      ctx.beginPath();
      ctx.moveTo(px + 2, wy);
      ctx.lineTo(px + c - 2, wy);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const wx = px + c * (0.25 + i * 0.28) + (row % 2) * 5;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx, wy + c * 0.21);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "rgba(58,92,52,0.85)";
    ctx.beginPath();
    ctx.arc(px + c * (0.25 + r1 * 0.5), py + c * 0.2, c * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function overlayTiles(ctx, geo, tiles, fill, stroke) {
  for (const t of tiles) {
    const px = geo.x + t.x * geo.cell;
    const py = geo.y + t.y * geo.cell;
    ctx.fillStyle = fill;
    ctx.fillRect(px + 1, py + 1, geo.cell - 2, geo.cell - 2);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 2, py + 2, geo.cell - 4, geo.cell - 4);
    }
  }
}

// Attack range as a red border with corner ticks only: the terrain and
// the units inside stay fully visible under it.
function attackRangeTiles(ctx, geo, tiles) {
  ctx.strokeStyle = "rgba(255,74,56,0.95)";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  for (const t of tiles) {
    const px = geo.x + t.x * geo.cell;
    const py = geo.y + t.y * geo.cell;
    const c = geo.cell;
    const arm = c * 0.3;
    ctx.fillStyle = COLORS.attackRed;
    ctx.fillRect(px + 1, py + 1, c - 2, c - 2);
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 3 + arm); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + 3 + arm, py + 3);
    ctx.moveTo(px + c - 3 - arm, py + 3); ctx.lineTo(px + c - 3, py + 3); ctx.lineTo(px + c - 3, py + 3 + arm);
    ctx.moveTo(px + c - 3, py + c - 3 - arm); ctx.lineTo(px + c - 3, py + c - 3); ctx.lineTo(px + c - 3 - arm, py + c - 3);
    ctx.moveTo(px + 3 + arm, py + c - 3); ctx.lineTo(px + 3, py + c - 3); ctx.lineTo(px + 3, py + c - 3 - arm);
    ctx.stroke();
  }
}

export function drawBoard(ctx, G) {
  const geo = boardGeometry(G.cols, G.rows);
  ctx.fillStyle = "#171208";
  ctx.fillRect(geo.x - 6, geo.y - 6, geo.w + 12, geo.h + 12);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(geo.x - 6, geo.y - 6, geo.w + 12, geo.h + 12);

  for (let ty = 0; ty < G.rows; ty++) {
    for (let tx = 0; tx < G.cols; tx++) paintTerrainTile(ctx, G, geo, tx, ty);
  }

  // Seize objective: a planted banner that pulses until taken.
  if (G.mode === "campaign" && G.mission.objective === "seize" && G.mission.seize) {
    const s = G.mission.seize;
    const c = tileCenter(geo, s.x, s.y);
    const pulse = G.frozen ? 0.5 : (Math.sin(G.time / 280) + 1) / 2;
    ctx.strokeStyle = "rgba(232,182,76," + (0.55 + pulse * 0.45) + ")";
    ctx.lineWidth = 3;
    ctx.strokeRect(geo.x + s.x * geo.cell + 3, geo.y + s.y * geo.cell + 3, geo.cell - 6, geo.cell - 6);
    ctx.strokeStyle = "#3a2a14";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.x - geo.cell * 0.18, c.y + geo.cell * 0.34);
    ctx.lineTo(c.x - geo.cell * 0.18, c.y - geo.cell * 0.38);
    ctx.stroke();
    ctx.fillStyle = "#e8b64c";
    ctx.beginPath();
    ctx.moveTo(c.x - geo.cell * 0.18, c.y - geo.cell * 0.38);
    ctx.lineTo(c.x + geo.cell * 0.3, c.y - geo.cell * 0.26);
    ctx.lineTo(c.x - geo.cell * 0.18, c.y - geo.cell * 0.13);
    ctx.closePath();
    ctx.fill();
  }

  if (G.screen === "battle") {
    if (G.showThreat) attackRangeTiles(ctx, geo, G.threatTiles);
    // Move range: a translucent blue wash with a bright edge, so the
    // terrain under it (forest cover, river, fort) still reads.
    const moveList = [...G.moveTiles.values()].filter((t) => t.cost > 0);
    overlayTiles(ctx, geo, moveList, COLORS.moveBlue, "rgba(120,195,255,0.55)");
    attackRangeTiles(ctx, geo, G.attackTiles);
    if (G.abilityPreview) {
      const fill = G.abilityPreview.kind === "heal" ? COLORS.healGreen : "rgba(255,170,40,0.26)";
      overlayTiles(ctx, geo, G.abilityPreview.tiles, fill, "rgba(255,220,150,0.95)");
    }
    // Path preview: dotted steps to the hovered destination, with the
    // movement cost shown once, at the destination only.
    const hoverEntry = G.hover ? G.moveTiles.get(keyOf(G.hover.x, G.hover.y)) : null;
    if (hoverEntry && hoverEntry.path.length > 1) {
      hoverEntry.path.forEach((p, i) => {
        if (i === 0) return;
        const c = tileCenter(geo, p.x, p.y);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "rgba(20,50,90,0.9)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(c.x, c.y, i === hoverEntry.path.length - 1 ? 6 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      const dest = hoverEntry.path[hoverEntry.path.length - 1];
      const dc = tileCenter(geo, dest.x, dest.y);
      ctx.font = "bold 11px system-ui, sans-serif";
      const label = "cost " + hoverEntry.cost;
      const labelW = ctx.measureText(label).width + 12;
      ctx.fillStyle = "rgba(14,44,84,0.92)";
      ctx.beginPath();
      ctx.roundRect(dc.x - labelW / 2, dc.y - geo.cell * 0.52, labelW, 17, 8);
      ctx.fill();
      ctx.fillStyle = "#dff1ff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, dc.x, dc.y - geo.cell * 0.52 + 9);
    }
    if (G.hover) {
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 2.4;
      ctx.strokeRect(geo.x + G.hover.x * geo.cell + 2, geo.y + G.hover.y * geo.cell + 2, geo.cell - 4, geo.cell - 4);
    }
    if (G.cursor) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2;
      const cx = geo.x + G.cursor.x * geo.cell;
      const cy = geo.y + G.cursor.y * geo.cell;
      const arm = 11;
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy + arm); ctx.lineTo(cx + 2, cy + 2); ctx.lineTo(cx + arm, cy + 2);
      ctx.moveTo(cx + geo.cell - arm, cy + 2); ctx.lineTo(cx + geo.cell - 2, cy + 2); ctx.lineTo(cx + geo.cell - 2, cy + arm);
      ctx.moveTo(cx + geo.cell - 2, cy + geo.cell - arm); ctx.lineTo(cx + geo.cell - 2, cy + geo.cell - 2); ctx.lineTo(cx + geo.cell - arm, cy + geo.cell - 2);
      ctx.moveTo(cx + arm, cy + geo.cell - 2); ctx.lineTo(cx + 2, cy + geo.cell - 2); ctx.lineTo(cx + 2, cy + geo.cell - arm);
      ctx.stroke();
    }
  }

  // Grid lines last so every tile stays readable under the overlays.
  ctx.strokeStyle = "rgba(20,14,6,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let tx = 0; tx <= G.cols; tx++) {
    ctx.moveTo(geo.x + tx * geo.cell, geo.y);
    ctx.lineTo(geo.x + tx * geo.cell, geo.y + geo.h);
  }
  for (let ty = 0; ty <= G.rows; ty++) {
    ctx.moveTo(geo.x, geo.y + ty * geo.cell);
    ctx.lineTo(geo.x + geo.w, geo.y + ty * geo.cell);
  }
  ctx.stroke();
  return geo;
}
