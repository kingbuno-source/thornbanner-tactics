// enemy-ai.js — how the Tyrant's forces fight: mend the wounded, root the
// dangerous, charge the soft, and otherwise advance on the weakest hero
// they can reach, preferring ground that keeps them alive.

import { reachableTiles, unitAt, manhattan, keyOf } from "./pathfinding.js";
import { forecastAttack, effectiveMove, effectiveRangeMax } from "./combat-forecast.js";
import { terrainAt } from "./terrain-table.js";

function heroesOf(G) {
  return G.units.filter((u) => u.alive && u.side === "hero");
}

function canStrikeFrom(G, unit, x, y, target) {
  const d = manhattan(x, y, target.x, target.y);
  const onHill = terrainAt(G.grid, x, y).key === "hill";
  const rangeMax = unit.rangeMax + (onHill && unit.rangeMax > 1 ? 1 : 0);
  return d >= unit.rangeMin && d <= rangeMax;
}

// Score a destination tile: striking a weak hero is best, good ground and
// staying out of a hero's reach break ties.
function scoreDestination(G, unit, tile, heroes) {
  let score = -tile.cost * 0.4;
  const terr = terrainAt(G.grid, tile.x, tile.y);
  score += terr.def * 2.2 + terr.eva * 0.08;
  let nearest = 99;
  for (const hero of heroes) {
    const d = manhattan(tile.x, tile.y, hero.x, hero.y);
    nearest = Math.min(nearest, d);
    if (canStrikeFrom(G, unit, tile.x, tile.y, hero)) {
      score += 40 + (hero.maxHp - hero.hp) * 0.9 + (hero.hp <= 12 ? 26 : 0) - hero.def * 1.5;
    }
  }
  score -= nearest * 1.6;
  return score;
}

function weakestStrikeable(G, unit, heroes) {
  const inRange = heroes.filter((h) => {
    const d = manhattan(unit.x, unit.y, h.x, h.y);
    return d >= unit.rangeMin && d <= effectiveRangeMax(G.grid, unit)
      && !(forecastAttack(G.grid, unit, h) || {}).blocked;
  });
  inRange.sort((a, b) => a.hp - b.hp);
  return inRange[0] || null;
}

export function runEnemyActivation(G, unit, actions) {
  if (G.screen !== "battle" || !unit.alive) { actions.endActivation(G); return; }
  const heroes = heroesOf(G);
  if (!heroes.length) { actions.endActivation(G); return; }

  const finish = () => {
    if (actions.checkBattleEnd(G)) return;
    actions.later(G, 380, () => actions.endActivation(G));
  };
  const actThenFinish = () => {
    if (actions.checkBattleEnd(G)) return;
    // Ability casting inside castAbility may already queue an auto-end for
    // heroes only; enemies end here explicitly.
    finish();
  };

  // 1) Acolytes mend a badly wounded ally in reach.
  if (unit.abilities.includes("mend") && (unit.cooldowns.mend || 0) === 0) {
    const wounded = G.units
      .filter((u) => u.alive && u.side === "enemy" && u.hp < u.maxHp * 0.55
        && manhattan(unit.x, unit.y, u.x, u.y) <= 3)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      actions.castAbility(G, "mend", wounded.x, wounded.y);
      actThenFinish();
      return;
    }
  }

  // 2) Area abilities when two or more heroes stand in the blast.
  for (const key of ["earthshake", "nova"]) {
    if (!unit.abilities.includes(key) || (unit.cooldowns[key] || 0) > 0) continue;
    if (key === "earthshake") {
      const adjacent = heroes.filter((h) => manhattan(unit.x, unit.y, h.x, h.y) === 1);
      if (adjacent.length >= 2) {
        actions.castAbility(G, key, unit.x, unit.y);
        actThenFinish();
        return;
      }
    } else {
      const cluster = heroes.find((h) => heroes.filter((o) => manhattan(h.x, h.y, o.x, o.y) <= 1).length >= 2
        && manhattan(unit.x, unit.y, h.x, h.y) <= 3);
      if (cluster) {
        actions.castAbility(G, key, cluster.x, cluster.y);
        actThenFinish();
        return;
      }
    }
  }

  // 3) Root a fast hero who is about to reach the back line.
  for (const key of ["bramble", "pin"]) {
    if (!unit.abilities.includes(key) || (unit.cooldowns[key] || 0) > 0) continue;
    const range = key === "pin" ? [2, 4] : [1, 3];
    const prey = heroes
      .filter((h) => h.statuses.rooted === 0 && h.move >= 5
        && manhattan(unit.x, unit.y, h.x, h.y) >= range[0]
        && manhattan(unit.x, unit.y, h.x, h.y) <= range[1])
      .sort((a, b) => a.hp - b.hp)[0];
    if (prey && G.rng() < 0.75) {
      actions.castAbility(G, key, prey.x, prey.y);
      actThenFinish();
      return;
    }
  }

  // 4) Wolf riders charge a soft hero from across the field.
  if (unit.abilities.includes("charge") && (unit.cooldowns.charge || 0) === 0) {
    const prey = heroes
      .filter((h) => manhattan(unit.x, unit.y, h.x, h.y) >= 2 && manhattan(unit.x, unit.y, h.x, h.y) <= 4)
      .sort((a, b) => a.hp - b.hp)[0];
    if (prey) {
      actions.castAbility(G, "charge", prey.x, prey.y);
      actThenFinish();
      return;
    }
  }

  // 5) Otherwise move to the best tile, then strike the weakest hero in reach.
  const reach = reachableTiles(G.grid, G.units, unit, effectiveMove(unit));
  let bestTile = reach.get(keyOf(unit.x, unit.y));
  let bestScore = -Infinity;
  for (const tile of reach.values()) {
    const s = scoreDestination(G, unit, tile, heroes);
    if (s > bestScore) { bestScore = s; bestTile = tile; }
  }
  const strikeAfterMove = () => {
    if (G.screen !== "battle") return;
    const target = weakestStrikeable(G, unit, heroesOf(G));
    if (target) {
      unit.acted = true;
      actions.resolveStrike(G, unit, target, {});
    } else {
      actions.logLine(G, unit.name + " advances, hunting for an opening.", "move");
    }
    finish();
  };
  if (bestTile && (bestTile.x !== unit.x || bestTile.y !== unit.y)) {
    actions.logLine(G, unit.name + " moves to (" + (bestTile.x + 1) + "," + (bestTile.y + 1) + ") — "
      + terrainAt(G.grid, bestTile.x, bestTile.y).name + ".", "move");
    actions.moveUnitAlongPath(G, unit, bestTile.path, () => actions.later(G, 240, strikeAfterMove));
  } else {
    unit.moved = true;
    actions.later(G, 240, strikeAfterMove);
  }
}
