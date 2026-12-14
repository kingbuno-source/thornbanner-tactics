// combat-forecast.js — effective stats and the damage preview both sides
// see before a blow lands: hit%, damage, crit, counterattack, flank bonus
// and every terrain/status modifier that produced those numbers.

import { terrainAt } from "./terrain-table.js";
import { manhattan, shotObstruction } from "./pathfinding.js";

export function effectiveAtk(unit) {
  return unit.atk + (unit.statuses.rallied > 0 ? 3 : 0);
}

export function effectiveDef(grid, unit) {
  const terr = terrainAt(grid, unit.x, unit.y);
  return unit.def + terr.def + (unit.statuses.shielded > 0 ? 3 : 0) - (unit.statuses.sundered > 0 ? 3 : 0);
}

export function effectiveEva(grid, unit) {
  const terr = terrainAt(grid, unit.x, unit.y);
  return unit.eva + terr.eva + (unit.statuses.veiled > 0 ? 35 : 0);
}

export function effectiveMove(unit) {
  return unit.statuses.rooted > 0 ? 0 : unit.move;
}

// Hills extend a ranged unit's reach by one tile.
export function effectiveRangeMax(grid, unit) {
  const onHill = terrainAt(grid, unit.x, unit.y).key === "hill";
  return unit.rangeMax + (onHill && unit.rangeMax > 1 ? 1 : 0);
}

export function inWeaponRange(grid, attacker, defender) {
  const d = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  return d >= attacker.rangeMin && d <= effectiveRangeMax(grid, attacker);
}

function clampHit(v) {
  return Math.max(30, Math.min(98, Math.round(v)));
}

export const FLANK_HIT_BONUS = 15;
export const FLANK_DMG_BONUS = 2;

// Flanking: an ally of the attacker stands beside the defender on a
// different side from the attacker, pinning the defender between two
// threats. Pin with one unit, strike with another: +15% hit, +2 damage.
export function flankAllyFor(units, attacker, defender) {
  if (!units) return null;
  const atkSideX = Math.sign(attacker.x - defender.x);
  const atkSideY = Math.sign(attacker.y - defender.y);
  for (const ally of units) {
    if (!ally.alive || ally.side !== attacker.side || ally.id === attacker.id) continue;
    if (manhattan(ally.x, ally.y, defender.x, defender.y) !== 1) continue;
    const allySideX = Math.sign(ally.x - defender.x);
    const allySideY = Math.sign(ally.y - defender.y);
    if (allySideX === atkSideX && allySideY === atkSideY) continue;
    return ally;
  }
  return null;
}

// Full preview of attacker striking defender (dmgOffset/hitBase let
// abilities reuse the same maths). Returns null when the shot is illegal.
export function forecastAttack(grid, attacker, defender, opts = {}) {
  const dmgOffset = opts.dmgOffset ?? 0;
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const ranged = dist > 1;
  const obstruction = ranged
    ? shotObstruction(grid, attacker.x, attacker.y, defender.x, defender.y)
    : { blocked: false, cover: 0, coverName: "" };
  if (obstruction.blocked) return { blocked: true, dist };

  const atkTerr = terrainAt(grid, attacker.x, attacker.y);
  const defTerr = terrainAt(grid, defender.x, defender.y);
  const hillBonus = ranged && atkTerr.key === "hill" ? 10 : 0;
  const flankAlly = opts.noFlank ? null : flankAllyFor(opts.units, attacker, defender);
  const base = opts.hitBase ?? 88;
  const hit = clampHit(base + attacker.acc - effectiveEva(grid, defender) - obstruction.cover + hillBonus
    + (flankAlly ? FLANK_HIT_BONUS : 0));
  const dmg = Math.max(1, effectiveAtk(attacker) + dmgOffset - effectiveDef(grid, defender)
    + (flankAlly ? FLANK_DMG_BONUS : 0));
  const critChance = attacker.side === "hero" && attacker.kind === "nightknife" ? 22 : 12;
  const critDmg = Math.max(dmg + 1, Math.round(dmg * 1.6));

  // The defender answers if the attacker stands inside its own weapon band.
  let counter = null;
  if (opts.noCounter !== true && inWeaponRange(grid, defender, attacker)) {
    const back = dist > 1 ? shotObstruction(grid, defender.x, defender.y, attacker.x, attacker.y) : { blocked: false, cover: 0 };
    if (!back.blocked) {
      const counterFlank = flankAllyFor(opts.units, defender, attacker);
      const counterHit = clampHit(88 + defender.acc - effectiveEva(grid, attacker) - back.cover
        + (counterFlank ? FLANK_HIT_BONUS : 0));
      const guardBonus = defender.statuses.shielded > 0 ? 2 : 0;
      const counterDmg = Math.max(1, effectiveAtk(defender) - 2 + guardBonus - effectiveDef(grid, attacker)
        + (counterFlank ? FLANK_DMG_BONUS : 0));
      counter = { hit: counterHit, dmg: counterDmg, flank: !!counterFlank };
    }
  }

  const notes = [];
  if (defTerr.def !== 0) notes.push(defTerr.name + " " + (defTerr.def > 0 ? "+" : "") + defTerr.def + " DEF");
  if (defTerr.eva > 0) notes.push(defTerr.name + " +" + defTerr.eva + " dodge");
  if (obstruction.cover > 0) notes.push("shot through " + obstruction.coverName + " -" + obstruction.cover + "%");
  if (hillBonus) notes.push("high ground +10%");
  if (defender.statuses.veiled > 0) notes.push("smoke veil +35 dodge");
  if (defender.statuses.shielded > 0) notes.push("shielded +3 DEF");
  if (attacker.statuses.rallied > 0) notes.push("rallied +3 ATK");
  if (flankAlly) notes.unshift("FLANK +15% HIT +2 DMG");

  return { blocked: false, dist, ranged, hit, dmg, critChance, critDmg, counter, notes,
           flank: flankAlly ? { allyName: flankAlly.name } : null,
           defenderHpAfter: Math.max(0, defender.hp - dmg), lethal: dmg >= defender.hp };
}

// Why a missed blow missed, in words the log can teach with.
export function missReason(grid, attacker, defender, forecast) {
  if (defender.statuses.veiled > 0) return "lost in the smoke veil (+35 dodge)";
  const defTerr = terrainAt(grid, defender.x, defender.y);
  if (defTerr.key === "forest") return "thornwood cover swallowed the shot (+15 dodge)";
  if (defTerr.key === "fort") return "fort battlements turned it aside (+10 dodge)";
  if (forecast && forecast.notes.some((n) => n.includes("shot through"))) return "the shot clipped cover on its way in";
  return defender.name + " dodged (EVA " + effectiveEva(grid, defender) + ")";
}

export const STATUS_INFO = {
  rooted: { label: "ROOT", color: "#7dd87d", blurb: "Cannot move." },
  stunned: { label: "STUN", color: "#ffd24c", blurb: "Skips its next activation." },
  shielded: { label: "SHLD", color: "#5aa7e8", blurb: "+3 DEF, counters harder." },
  rallied: { label: "RALLY", color: "#f2e38a", blurb: "+3 ATK." },
  sundered: { label: "SNDR", color: "#ff9a66", blurb: "-3 DEF." },
  veiled: { label: "VEIL", color: "#4ce0c3", blurb: "+35 dodge." },
};

export function activeStatuses(unit) {
  return Object.keys(STATUS_INFO).filter((k) => unit.statuses[k] > 0);
}
