// enemy-intent.js — telegraphed enemy intent: what each foe means to do
// on its next activation, predicted with the same priorities enemy-ai.js
// acts on (mend the wounded, blast a cluster, root a charger, charge the
// soft, else hunt the weakest hero it can reach). Shown as a tag over
// each enemy so positioning answers a visible threat, not a surprise.

import { reachableTiles, manhattan } from "./pathfinding.js";
import { effectiveMove } from "./combat-forecast.js";
import { terrainAt } from "./terrain-table.js";

function firstName(unit) {
  return unit.name.split(" ")[0].replace(/,$/, "");
}

function canStrikeFrom(G, unit, x, y, target) {
  const d = manhattan(x, y, target.x, target.y);
  const onHill = terrainAt(G.grid, x, y).key === "hill";
  const rangeMax = unit.rangeMax + (onHill && unit.rangeMax > 1 ? 1 : 0);
  return d >= unit.rangeMin && d <= rangeMax;
}

// Weakest hero this enemy could strike after moving, as the AI prefers.
function weakestReachableHero(G, unit, heroes) {
  const reach = reachableTiles(G.grid, G.units, unit, effectiveMove(unit));
  let best = null;
  for (const hero of heroes) {
    for (const tile of reach.values()) {
      if (canStrikeFrom(G, unit, tile.x, tile.y, hero)) {
        if (!best || hero.hp < best.hp) best = hero;
        break;
      }
    }
  }
  return best;
}

export function predictEnemyIntent(G, unit) {
  const heroes = G.units.filter((u) => u.alive && u.side === "hero");
  if (!heroes.length) return null;
  const ready = (key) => unit.abilities.includes(key) && (unit.cooldowns[key] || 0) === 0;

  if (ready("mend")) {
    const wounded = G.units
      .filter((u) => u.alive && u.side === "enemy" && u.hp < u.maxHp * 0.55
        && manhattan(unit.x, unit.y, u.x, u.y) <= 3)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) return { kind: "mend", glyph: "✚", target: wounded,
      label: "✚ " + firstName(wounded), text: "mend " + wounded.name };
  }
  if (ready("earthshake")) {
    const adjacent = heroes.filter((h) => manhattan(unit.x, unit.y, h.x, h.y) === 1);
    if (adjacent.length >= 2) return { kind: "blast", glyph: "◎", target: adjacent[0],
      label: "◎ SHAKE", text: "earthshake the heroes beside it" };
  }
  if (ready("nova")) {
    const cluster = heroes.find((h) => heroes.filter((o) => manhattan(h.x, h.y, o.x, o.y) <= 1).length >= 2
      && manhattan(unit.x, unit.y, h.x, h.y) <= 3);
    if (cluster) return { kind: "blast", glyph: "◎", target: cluster,
      label: "◎ " + firstName(cluster), text: "thorn nova on " + cluster.name + "'s knot" };
  }
  for (const key of ["bramble", "pin"]) {
    if (!ready(key)) continue;
    const range = key === "pin" ? [2, 4] : [1, 3];
    const prey = heroes
      .filter((h) => h.statuses.rooted === 0 && h.move >= 5
        && manhattan(unit.x, unit.y, h.x, h.y) >= range[0]
        && manhattan(unit.x, unit.y, h.x, h.y) <= range[1])
      .sort((a, b) => a.hp - b.hp)[0];
    if (prey) return { kind: "root", glyph: "⚓", target: prey,
      label: "⚓ " + firstName(prey), text: "root " + prey.name };
  }
  if (ready("charge")) {
    const prey = heroes
      .filter((h) => manhattan(unit.x, unit.y, h.x, h.y) >= 2 && manhattan(unit.x, unit.y, h.x, h.y) <= 4)
      .sort((a, b) => a.hp - b.hp)[0];
    if (prey) return { kind: "charge", glyph: "»", target: prey,
      label: "» " + firstName(prey), text: "charge " + prey.name };
  }
  const prey = weakestReachableHero(G, unit, heroes);
  if (prey) return { kind: "strike", glyph: "⚔", target: prey,
    label: "⚔ " + firstName(prey), text: "strike " + prey.name };
  const nearest = [...heroes].sort((a, b) =>
    manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y))[0];
  return { kind: "advance", glyph: "→", target: nearest,
    label: "→ " + firstName(nearest), text: "advance on " + nearest.name };
}

// Intents for every living enemy, cached until a unit moves, falls or
// changes HP, so the render loop never recomputes reachability per frame.
export function enemyIntents(G) {
  const key = G.round + "|" + G.qi + "|" + G.units
    .map((u) => u.id + ":" + u.x + "," + u.y + "," + u.hp + "," + (u.alive ? 1 : 0)).join(";");
  if (G._intentCache && G._intentCache.key === key) return G._intentCache.map;
  const map = new Map();
  if (G.screen === "battle") {
    for (const unit of G.units) {
      if (unit.alive && unit.side === "enemy") map.set(unit.id, predictEnemyIntent(G, unit));
    }
  }
  G._intentCache = { key, map };
  return map;
}

export function intentSummaryLine(G, limit = 3) {
  const parts = [];
  for (const [id, intent] of enemyIntents(G)) {
    if (!intent || intent.kind === "advance") continue;
    const unit = G.units.find((u) => u.id === id);
    if (unit) parts.push(unit.name + " → " + intent.text);
    if (parts.length >= limit) break;
  }
  return parts.length ? "Enemy intent: " + parts.join(" · ") + "." : "";
}
