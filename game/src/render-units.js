// render-units.js — big readable units: every class and enemy kind gets
// its own silhouette and weapon (hood, shield, banner, crown, beast...)
// in its own colours on a blue/red team base, with an HP bar, telegraphed
// enemy-intent tags, status pips and floating combat text.

import { tileCenter, COLORS } from "./layout.js";
import { activeStatuses, STATUS_INFO } from "./combat-forecast.js";
import { enemyIntents } from "./enemy-intent.js";

// Fractional tile position while a move animation is playing.
export function unitDrawPos(G, unit) {
  if (G.anim && G.anim.unitId === unit.id) {
    const path = G.anim.path;
    const elapsed = (G.time - G.anim.started) / G.anim.perTile;
    const idx = Math.min(path.length - 1, Math.floor(elapsed));
    const frac = Math.min(1, elapsed - idx);
    const a = path[idx];
    const b = path[Math.min(path.length - 1, idx + 1)];
    return { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac, moving: true };
  }
  return { x: unit.x, y: unit.y, moving: false };
}

function drawSilhouette(ctx, unit, cx, cy, r) {
  const body = unit.color;
  const trim = unit.trim || unit.color;
  ctx.lineJoin = "round";
  // Cloak / body in the class/kind colour, dark-outlined so it pops
  // off both terrain and overlays at contact-sheet size.
  ctx.fillStyle = body;
  ctx.strokeStyle = "rgba(12,7,2,0.95)";
  ctx.lineWidth = Math.max(2.2, r * 0.11);
  ctx.beginPath();
  if (unit.shape === "beast") {
    ctx.ellipse(cx, cy + r * 0.28, r * 0.92, r * 0.52, 0, 0, Math.PI * 2);
  } else if (unit.shape === "shield") {
    ctx.moveTo(cx - r * 0.78, cy - r * 0.55);
    ctx.lineTo(cx + r * 0.78, cy - r * 0.55);
    ctx.lineTo(cx + r * 0.62, cy + r * 0.55);
    ctx.lineTo(cx, cy + r * 0.92);
    ctx.lineTo(cx - r * 0.62, cy + r * 0.55);
    ctx.closePath();
  } else if (unit.shape === "hood") {
    ctx.moveTo(cx, cy - r * 1.05);
    ctx.lineTo(cx + r * 0.72, cy + r * 0.85);
    ctx.lineTo(cx - r * 0.72, cy + r * 0.85);
    ctx.closePath();
  } else {
    ctx.moveTo(cx - r * 0.42, cy - r * 0.35);
    ctx.lineTo(cx + r * 0.42, cy - r * 0.35);
    ctx.lineTo(cx + r * 0.78, cy + r * 0.88);
    ctx.lineTo(cx - r * 0.78, cy + r * 0.88);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Head
  if (unit.shape === "beast") {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.72, cy - r * 0.05, r * 0.42, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.95, cy + r * 0.12);
    ctx.lineTo(cx + r * 1.05, cy + r * 0.34);
    ctx.lineTo(cx + r * 0.82, cy + r * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.85, cy + r * 0.1);
    ctx.quadraticCurveTo(cx - r * 1.25, cy - r * 0.3, cx - r * 1.05, cy - r * 0.62);
    ctx.stroke();
  } else {
    ctx.fillStyle = unit.side === "hero" ? "#e8c39a" : "#c9a582";
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.58, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(16,10,4,0.9)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Weapon / emblem per silhouette
  ctx.strokeStyle = "#f3e9d2";
  ctx.fillStyle = trim;
  ctx.lineWidth = Math.max(2.4, r * 0.13);
  ctx.lineCap = "round";
  if (unit.shape === "sword") {
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.3, cy + r * 0.55);
    ctx.lineTo(cx + r * 1.02, cy - r * 0.72);
    ctx.stroke();
    ctx.strokeStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.18, cy + r * 0.28);
    ctx.lineTo(cx + r * 0.52, cy + r * 0.62);
    ctx.stroke();
  } else if (unit.shape === "bow") {
    ctx.strokeStyle = "#8a5a2a";
    ctx.beginPath();
    ctx.arc(cx + r * 0.45, cy - r * 0.05, r * 0.78, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = "rgba(243,233,210,0.9)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.45 + Math.cos(-Math.PI * 0.42) * r * 0.78, cy - r * 0.05 + Math.sin(-Math.PI * 0.42) * r * 0.78);
    ctx.lineTo(cx + r * 0.45 + Math.cos(Math.PI * 0.42) * r * 0.78, cy - r * 0.05 + Math.sin(Math.PI * 0.42) * r * 0.78);
    ctx.stroke();
  } else if (unit.shape === "hat") {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.5);
    ctx.lineTo(cx + r * 0.52, cy - r * 0.72);
    ctx.lineTo(cx - r * 0.52, cy - r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(16,10,4,0.9)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.fillRect(cx - r * 0.72, cy - r * 0.8, r * 1.44, r * 0.16);
    ctx.strokeStyle = "#c9a0ff";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.55, cy + r * 0.8);
    ctx.lineTo(cx + r * 0.85, cy - r * 0.7);
    ctx.stroke();
    ctx.fillStyle = "#e6ccff";
    ctx.beginPath();
    ctx.arc(cx + r * 0.87, cy - r * 0.78, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
  } else if (unit.shape === "shield") {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.45, cy - r * 0.3);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.3);
    ctx.lineTo(cx + r * 0.36, cy + r * 0.42);
    ctx.lineTo(cx, cy + r * 0.72);
    ctx.lineTo(cx - r * 0.36, cy + r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#f3e9d2";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#f3e9d2";
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.05, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (unit.shape === "spear") {
    ctx.strokeStyle = "#a8763e";
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.62, cy + r * 0.9);
    ctx.lineTo(cx + r * 0.62, cy - r * 1.15);
    ctx.stroke();
    ctx.fillStyle = "#e8ecf2";
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.62, cy - r * 1.45);
    ctx.lineTo(cx + r * 0.8, cy - r * 1.05);
    ctx.lineTo(cx + r * 0.44, cy - r * 1.05);
    ctx.closePath();
    ctx.fill();
  } else if (unit.shape === "hood") {
    ctx.fillStyle = "rgba(10,16,14,0.92)";
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.42, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4ce0c3";
    ctx.beginPath();
    ctx.arc(cx - r * 0.13, cy - r * 0.46, 2.2, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.13, cy - r * 0.46, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e8ecf2";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.42, cy + r * 0.4);
    ctx.lineTo(cx + r * 0.95, cy + r * 0.05);
    ctx.stroke();
  } else if (unit.shape === "hammer") {
    ctx.strokeStyle = "#8a5a2a";
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.35, cy + r * 0.75);
    ctx.lineTo(cx + r * 0.85, cy - r * 0.55);
    ctx.stroke();
    ctx.fillStyle = "#9aa4ae";
    ctx.save();
    ctx.translate(cx + r * 0.9, cy - r * 0.68);
    ctx.rotate(-0.6);
    ctx.fillRect(-r * 0.42, -r * 0.24, r * 0.84, r * 0.48);
    ctx.strokeStyle = "rgba(16,10,4,0.9)";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-r * 0.42, -r * 0.24, r * 0.84, r * 0.48);
    ctx.restore();
  } else if (unit.shape === "banner") {
    ctx.strokeStyle = "#5e4020";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.55, cy + r * 0.9);
    ctx.lineTo(cx + r * 0.55, cy - r * 1.35);
    ctx.stroke();
    ctx.fillStyle = "#e8b64c";
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.55, cy - r * 1.35);
    ctx.lineTo(cx + r * 1.35, cy - r * 1.12);
    ctx.lineTo(cx + r * 0.55, cy - r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(90,60,10,0.9)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (unit.shape === "crown") {
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    const by = cy - r * 0.92;
    ctx.moveTo(cx - r * 0.5, by);
    ctx.lineTo(cx - r * 0.5, by - r * 0.42);
    ctx.lineTo(cx - r * 0.22, by - r * 0.14);
    ctx.lineTo(cx, by - r * 0.55);
    ctx.lineTo(cx + r * 0.22, by - r * 0.14);
    ctx.lineTo(cx + r * 0.5, by - r * 0.42);
    ctx.lineTo(cx + r * 0.5, by);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(90,60,10,0.95)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.strokeStyle = "#d63f6a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.6, cy + r * 0.85);
    ctx.quadraticCurveTo(cx + r * 1.15, cy, cx + r * 0.8, cy - r * 0.85);
    ctx.stroke();
  }
}

export function drawMiniToken(ctx, unit, cx, cy, r) {
  ctx.fillStyle = unit.side === "hero" ? COLORS.heroDark : COLORS.enemyDark;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.side === "hero" ? COLORS.hero : COLORS.enemy;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawSilhouette(ctx, unit, cx, cy + r * 0.08, r * 0.62);
}

export function drawUnits(ctx, G, geo) {
  const actedIds = new Set(G.queue.slice(0, G.qi));
  const intents = enemyIntents(G);
  const sorted = [...G.units].sort((a, b) => a.y - b.y);

  // Fallen markers
  for (const unit of sorted) {
    if (unit.alive) continue;
    const c = tileCenter(geo, unit.x, unit.y);
    ctx.fillStyle = "rgba(30,22,14,0.55)";
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + geo.cell * 0.22, geo.cell * 0.3, geo.cell * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(220,200,170,0.75)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(c.x - 7, c.y - 7);
    ctx.lineTo(c.x + 7, c.y + 7);
    ctx.moveTo(c.x + 7, c.y - 7);
    ctx.lineTo(c.x - 7, c.y + 7);
    ctx.stroke();
  }

  for (const unit of sorted) {
    if (!unit.alive) continue;
    const pos = unitDrawPos(G, unit);
    const cx = geo.x + (pos.x + 0.5) * geo.cell;
    const cy = geo.y + (pos.y + 0.5) * geo.cell;
    const r = geo.cell * (unit.boss ? 0.5 : 0.43);
    const isActive = unit.id === G.activeId && G.screen === "battle";
    const exhausted = actedIds.has(unit.id) && !isActive && G.screen === "battle";

    // Team base disc + ring: blue heroes, red enemies, readable shrunk.
    ctx.fillStyle = unit.side === "hero" ? "rgba(20,70,110,0.55)" : "rgba(110,28,18,0.55)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.98, r * 1.08, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = unit.side === "hero" ? "#57c4ff" : "#ff6a55";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.98, r * 1.08, r * 0.38, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (isActive) {
      const pulse = G.frozen ? 0.6 : (Math.sin(G.time / 240) + 1) / 2;
      ctx.strokeStyle = "rgba(232,182,76," + (0.6 + pulse * 0.4) + ")";
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.98, r * (1.18 + pulse * 0.1), r * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - r * 1.95);
      ctx.lineTo(cx + 8, cy - r * 1.95);
      ctx.lineTo(cx, cy - r * 1.62);
      ctx.closePath();
      ctx.fill();
    }
    if (unit.id === G.inspectId && !isActive) {
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.98, r * 1.14, r * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (unit.id === G.pendingAttackId) {
      ctx.strokeStyle = "#ff5040";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.1, r * 1.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.55, cy - r * 0.1); ctx.lineTo(cx - r * 1.05, cy - r * 0.1);
      ctx.moveTo(cx + r * 1.05, cy - r * 0.1); ctx.lineTo(cx + r * 1.55, cy - r * 0.1);
      ctx.stroke();
    }

    ctx.save();
    if (exhausted) ctx.globalAlpha = 0.62;
    if (unit.flash && G.time - unit.flash < 220 && !G.frozen) {
      ctx.shadowColor = "#ff5040";
      ctx.shadowBlur = 16;
    }
    drawSilhouette(ctx, unit, cx, cy, r);
    ctx.restore();

    // Telegraphed intent tag over each enemy: glyph + intended target,
    // so the player can move the threatened hero or pin the attacker.
    const intent = unit.side === "enemy" ? intents.get(unit.id) : null;
    if (intent) {
      ctx.font = "bold 10.5px system-ui, sans-serif";
      const tagW = ctx.measureText(intent.label).width + 11;
      const tagX = cx - tagW / 2;
      const tagY = cy - r * 1.58 - 8;
      ctx.fillStyle = intent.kind === "advance" ? "rgba(40,26,16,0.82)" : "rgba(94,18,10,0.92)";
      ctx.beginPath();
      ctx.roundRect(tagX, tagY, tagW, 16, 8);
      ctx.fill();
      ctx.strokeStyle = intent.kind === "advance" ? "rgba(220,180,140,0.6)" : "#ff8a70";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(intent.label, cx, tagY + 9);
    }

    // HP bar with numbers, tucked under the team base
    const barW = geo.cell * 0.92;
    const barX = cx - barW / 2;
    const barY = cy + r * 1.22;
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = "rgba(10,8,4,0.85)";
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 13);
    ctx.fillStyle = frac > 0.5 ? "#58c95e" : frac > 0.25 ? "#e8b64c" : "#e84c3f";
    ctx.fillRect(barX, barY, barW * frac, 11);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText(unit.hp + "/" + unit.maxHp, cx, barY + 6);

    // Status pips down the left edge, clear of the intent tag
    const statuses = activeStatuses(unit);
    statuses.forEach((key, i) => {
      const sx = cx - r * 1.12;
      const sy = cy - r * 0.55 + i * 16;
      ctx.fillStyle = "rgba(14,10,5,0.88)";
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = STATUS_INFO[key].color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = STATUS_INFO[key].color;
      ctx.font = "bold 8px system-ui, sans-serif";
      ctx.fillText(STATUS_INFO[key].label.slice(0, 2), sx, sy + 0.5);
    });
  }

  // Floating combat text, small and staggered so simultaneous hits
  // on one tile stack instead of overlapping.
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  G.floaters.forEach((f, i) => {
    const age = G.frozen ? 260 : G.time - f.born;
    if (age > f.life) return;
    const c = tileCenter(geo, f.x, f.y);
    const rise = (age / f.life) * 26 + (f.dy || 0);
    ctx.globalAlpha = age > f.life * 0.7 ? 1 - (age - f.life * 0.7) / (f.life * 0.3) : 1;
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.strokeStyle = "rgba(10,6,2,0.92)";
    ctx.lineWidth = 3.5;
    const fx = c.x + (f.dx || 0);
    const fy = c.y - geo.cell * 0.78 - rise;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
    ctx.globalAlpha = 1;
  });
}
