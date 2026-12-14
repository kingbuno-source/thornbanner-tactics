// battle-state.js — the whole battle: unit factory, initiative activations,
// movement, strikes with counterattacks, ability casting, status ticks,
// objectives (rout / seize / boss) and the action log.

import { HERO_CLASSES, HERO_CLASS_KEYS } from "./class-table.js";
import { ENEMY_KINDS, ENEMY_KIND_KEYS } from "./enemy-table.js";
import { ABILITIES, shapeTiles } from "./ability-table.js";
import { MISSIONS, DIFFICULTIES } from "./mission-table.js";
import { terrainAt } from "./terrain-table.js";
import { reachableTiles, rangeBandTiles, unitAt, manhattan, keyOf } from "./pathfinding.js";
import { forecastAttack, missReason, effectiveMove, effectiveRangeMax } from "./combat-forecast.js";
import { buildInitiative, unitById } from "./turn-order.js";
import { runEnemyActivation } from "./enemy-ai.js";
import { intentSummaryLine } from "./enemy-intent.js";
import { playSound } from "./sound-effects.js";

let nextUnitId = 1;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame() {
  return {
    screen: "menu", mode: "campaign", difficulty: "normal",
    missionIdx: 0, mission: MISSIONS[0], grid: MISSIONS[0].map,
    cols: MISSIONS[0].map[0].length, rows: MISSIONS[0].map.length,
    units: [], queue: [], qi: 0, round: 1, activeId: null, inspectId: null,
    hover: null, cursor: { x: 1, y: 4 }, mouse: { x: 0, y: 0 },
    moveTiles: new Map(), attackTiles: [], threatTiles: [], showThreat: false,
    pendingAttackId: null, pendingAbility: null, forecast: null, abilityPreview: null,
    log: [], floaters: [], banner: null, busy: false, anim: null,
    stats: { kills: 0, heroesDown: 0, damageDealt: 0 },
    unlocked: 1, stars: 0, muted: false, buttons: [], time: 0,
    frozen: false, fast: false, rng: mulberry32(Date.now() % 2147483647),
    hint: "", skirmishSeed: 1,
  };
}

export function later(G, ms, fn) {
  if (G.frozen) return;
  setTimeout(fn, G.fast ? Math.min(ms, 30) : ms);
}

export function logLine(G, text, kind = "info") {
  G.log.push({ text, kind });
  if (G.log.length > 60) G.log.splice(0, G.log.length - 60);
}

function makeUnit(side, kind, x, y, difficulty, nameSuffix) {
  const base = side === "hero" ? HERO_CLASSES[kind] : ENEMY_KINDS[kind];
  const diff = DIFFICULTIES[difficulty];
  const hp = side === "enemy" ? Math.round(base.hp * diff.enemyHp) : base.hp;
  return {
    id: nextUnitId++, side, kind, x, y,
    name: side === "hero" ? base.hero : base.name + (nameSuffix || ""),
    className: base.name, letter: base.letter, shape: base.shape,
    color: base.color, trim: base.trim, role: base.role, boss: !!base.boss,
    hp, maxHp: hp,
    atk: base.atk + (side === "enemy" ? diff.enemyAtk : 0),
    def: base.def, acc: base.acc, eva: base.eva, move: base.move, spd: base.spd,
    rangeMin: base.range[0], rangeMax: base.range[1],
    abilities: [...base.abilities], cooldowns: {},
    statuses: { rooted: 0, stunned: 0, shielded: 0, rallied: 0, sundered: 0, veiled: 0 },
    moved: false, acted: false, alive: true, flash: 0,
  };
}

export function startMission(G, missionIdx, mode = "campaign") {
  const mission = MISSIONS[missionIdx];
  G.mode = mode;
  G.missionIdx = missionIdx;
  G.mission = mission;
  G.grid = mission.map;
  G.cols = mission.map[0].length;
  G.rows = mission.map.length;
  G.units = [];
  G.log = [];
  G.floaters = [];
  G.round = 1;
  G.stats = { kills: 0, heroesDown: 0, damageDealt: 0 };
  G.pendingAttackId = null;
  G.pendingAbility = null;
  G.busy = false;
  G.anim = null;

  let heroSpots = mission.heroes;
  let enemySpots = mission.enemies;
  if (mode === "skirmish") {
    const rng = mulberry32(G.skirmishSeed * 7919 + missionIdx * 131);
    const classes = [...HERO_CLASS_KEYS].sort(() => rng() - 0.5).slice(0, 6);
    heroSpots = mission.heroes.slice(0, 6).map((spot, i) => [classes[i], spot[1], spot[2]]);
    const kinds = ENEMY_KIND_KEYS.filter((k) => k !== "thorn_tyrant");
    enemySpots = mission.enemies.map((spot) => [kinds[Math.floor(rng() * kinds.length)], spot[1], spot[2]]);
  }
  for (const [kind, x, y] of heroSpots) G.units.push(makeUnit("hero", kind, x, y, G.difficulty));
  const seen = {};
  for (const [kind, x, y] of enemySpots) {
    seen[kind] = (seen[kind] || 0) + 1;
    const suffix = seen[kind] > 1 ? " " + ["", "", "II", "III", "IV"][seen[kind]] : "";
    G.units.push(makeUnit("enemy", kind, x, y, G.difficulty, suffix));
  }
  G.screen = "battle";
  G.queue = buildInitiative(G.units);
  G.qi = 0;
  logLine(G, mission.name + " — " + objectiveText(G), "banner");
  logLine(G, mission.brief, "info");
  nextActivation(G);
}

export function objectiveText(G) {
  if (G.mode === "skirmish") return "Objective: rout every enemy.";
  if (G.mission.objective === "seize") return "Objective: seize the ⚑ banner tile.";
  if (G.mission.objective === "boss") return "Objective: defeat Ghorza, Thorn Tyrant.";
  return "Objective: rout every enemy.";
}

export const activeUnit = (G) => unitById(G.units, G.activeId);
export const inspectUnit = (G) => unitById(G.units, G.inspectId) || activeUnit(G);
export const livingHeroes = (G) => G.units.filter((u) => u.alive && u.side === "hero");
export const livingEnemies = (G) => G.units.filter((u) => u.alive && u.side === "enemy");

export function refreshOverlays(G) {
  const unit = activeUnit(G);
  G.moveTiles = new Map();
  G.attackTiles = [];
  G.threatTiles = [];
  if (G.showThreat) {
    const seen = new Set();
    for (const foe of livingEnemies(G)) {
      for (const t of rangeBandTiles(G.cols, G.rows, foe.x, foe.y, foe.rangeMin, effectiveRangeMax(G.grid, foe))) {
        const k = keyOf(t.x, t.y);
        if (!seen.has(k)) { seen.add(k); G.threatTiles.push(t); }
      }
    }
  }
  if (!unit || !unit.alive || unit.side !== "hero" || G.screen !== "battle") return;
  if (!unit.moved) G.moveTiles = reachableTiles(G.grid, G.units, unit, effectiveMove(unit));
  if (!unit.acted) {
    G.attackTiles = rangeBandTiles(G.cols, G.rows, unit.x, unit.y, unit.rangeMin, effectiveRangeMax(G.grid, unit));
  }
}

function showBanner(G, text, sub) {
  G.banner = { text, sub: sub || "", until: G.time + 1600 };
}

export function nextActivation(G) {
  if (G.screen !== "battle") return;
  for (let guard = 0; guard < 200; guard++) {
    if (G.qi >= G.queue.length) {
      G.round++;
      G.queue = buildInitiative(G.units);
      G.qi = 0;
      logLine(G, "— Round " + G.round + " —", "banner");
      const intentLine = intentSummaryLine(G);
      if (intentLine) logLine(G, intentLine, "bad");
      showBanner(G, "ROUND " + G.round, objectiveText(G));
    }
    const unit = unitById(G.units, G.queue[G.qi]);
    if (!unit || !unit.alive) { G.qi++; continue; }
    G.activeId = unit.id;
    G.inspectId = unit.id;
    G.cursor = { x: unit.x, y: unit.y };
    G.pendingAttackId = null;
    G.pendingAbility = null;
    G.forecast = null;
    G.abilityPreview = null;
    unit.moved = false;
    unit.acted = false;
    const terr = terrainAt(G.grid, unit.x, unit.y);
    if (terr.key === "fort" && unit.hp < unit.maxHp) {
      unit.hp = Math.min(unit.maxHp, unit.hp + 4);
      addFloater(G, unit, "+4 fort", "#7dd87d");
      logLine(G, unit.name + " rests in the fort (+4 HP).", "heal");
    }
    if (unit.statuses.stunned > 0) {
      unit.statuses.stunned = 0;
      logLine(G, unit.name + " is STUNNED and loses the activation.", "bad");
      addFloater(G, unit, "STUNNED", "#ffd24c");
      G.qi++;
      continue;
    }
    if (unit.statuses.rooted > 0) logLine(G, unit.name + " is ROOTED — no movement this activation.", "bad");
    refreshOverlays(G);
    if (unit.side === "enemy") {
      G.busy = true;
      later(G, 520, () => runEnemyActivation(G, unit, battleActions));
    } else {
      G.busy = false;
      G.hint = unit.name + " to act: blue = move, red = weapon range. Click a foe for the forecast.";
    }
    return;
  }
}

export function endActivation(G) {
  const unit = activeUnit(G);
  if (unit) {
    for (const k of Object.keys(unit.statuses)) {
      if (k !== "stunned" && unit.statuses[k] > 0) unit.statuses[k]--;
    }
    for (const k of Object.keys(unit.cooldowns)) {
      if (unit.cooldowns[k] > 0) unit.cooldowns[k]--;
    }
  }
  G.qi++;
  G.busy = false;
  if (!checkBattleEnd(G)) nextActivation(G);
}

function maybeAutoEnd(G) {
  const unit = activeUnit(G);
  if (unit && unit.side === "hero" && unit.moved && unit.acted && G.screen === "battle") {
    later(G, 620, () => { if (activeUnit(G) === unit && G.screen === "battle") endActivation(G); });
  }
}

export function addFloater(G, unit, text, color) {
  const sameTile = G.floaters.filter((f) => f.x === unit.x && f.y === unit.y).length;
  G.floaters.push({ x: unit.x, y: unit.y, text, color, born: G.time, life: 1300,
    dy: sameTile * 17, dx: (sameTile % 2 ? 14 : -6) });
}

export function moveUnitAlongPath(G, unit, path, done) {
  if (!path || path.length < 2) { unit.moved = true; done && done(); return; }
  G.busy = true;
  G.anim = { unitId: unit.id, path, started: G.time, perTile: G.fast ? 12 : 95, done };
  playSound(G, "move");
}

export function finishMoveAnimation(G) {
  const anim = G.anim;
  if (!anim) return;
  const unit = unitById(G.units, anim.unitId);
  const dest = anim.path[anim.path.length - 1];
  if (unit) { unit.x = dest.x; unit.y = dest.y; unit.moved = true; }
  G.anim = null;
  G.busy = false;
  refreshOverlays(G);
  if (unit && unit.side === "hero" && G.mode === "campaign" && G.mission.objective === "seize"
      && dest.x === G.mission.seize.x && dest.y === G.mission.seize.y) {
    logLine(G, unit.name + " plants the Thornbanner on the objective!", "banner");
    winBattle(G);
    return;
  }
  if (anim.done) anim.done();
  maybeAutoEnd(G);
}

export function tryMoveActive(G, tx, ty) {
  const unit = activeUnit(G);
  if (!unit || unit.side !== "hero" || unit.moved || G.busy) return false;
  const entry = G.moveTiles.get(keyOf(tx, ty));
  if (!entry || entry.cost === 0) return false;
  G.pendingAttackId = null;
  logLine(G, unit.name + " moves to (" + (tx + 1) + "," + (ty + 1) + ") — " + terrainAt(G.grid, tx, ty).name + ", cost " + entry.cost + ".", "move");
  moveUnitAlongPath(G, unit, entry.path, () => {
    G.hint = unit.acted ? "" : unit.name + " moved. Now attack, use an ability, or Wait [Space].";
  });
  return true;
}

function applyDamage(G, source, target, amount, label) {
  target.hp = Math.max(0, target.hp - amount);
  target.flash = G.time;
  addFloater(G, target, "-" + amount + (label ? " " + label : ""), target.side === "hero" ? "#ff7a66" : "#ffd24c");
  if (source && source.side === "hero") G.stats.damageDealt += amount;
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    addFloater(G, target, "DOWN", "#ffffff");
    logLine(G, target.name + " is defeated!", target.side === "hero" ? "bad" : "good");
    if (target.side === "hero") G.stats.heroesDown++;
    else G.stats.kills++;
    playSound(G, "down");
  }
}

// One strike (basic attack or ability hit) plus the defender's counter.
export function resolveStrike(G, attacker, defender, opts = {}) {
  const fc = forecastAttack(G.grid, attacker, defender, { ...opts, units: G.units });
  if (!fc || fc.blocked) {
    logLine(G, attacker.name + "'s shot is blocked by a ruined wall.", "bad");
    return fc;
  }
  const label = opts.label || "attacks";
  const roll = Math.floor(G.rng() * 100) + 1;
  if (roll <= fc.hit) {
    const crit = G.rng() * 100 < fc.critChance;
    const dmg = crit ? fc.critDmg : fc.dmg;
    logLine(G, attacker.name + " " + label + " " + defender.name + ": HIT " + dmg
      + (crit ? " CRIT" : "") + (fc.flank ? " FLANK +15% HIT +2 DMG (" + fc.flank.allyName + " pinning)" : "")
      + " (rolled " + roll + " vs " + fc.hit + "%). " + defender.name
      + " " + Math.max(0, defender.hp - dmg) + "/" + defender.maxHp + " HP.", attacker.side === "hero" ? "good" : "bad");
    if (fc.flank) addFloater(G, defender, "FLANK!", "#ffd24c");
    applyDamage(G, attacker, defender, dmg, crit ? "CRIT" : "");
    playSound(G, crit ? "crit" : "hit");
    if (opts.status && defender.alive) {
      defender.statuses[opts.status] = Math.max(defender.statuses[opts.status], opts.statusTurns || 1);
      logLine(G, defender.name + " is " + opts.status.toUpperCase() + " for " + (opts.statusTurns || 1) + " turns.", "info");
      addFloater(G, defender, opts.status.toUpperCase(), "#7dd87d");
    }
  } else {
    logLine(G, attacker.name + " " + label + " " + defender.name + ": MISS (rolled " + roll
      + " vs " + fc.hit + "%) — " + missReason(G.grid, attacker, defender, fc) + ".", "miss");
    addFloater(G, defender, "MISS", "#c9b995");
    playSound(G, "miss");
  }
  if (defender.alive && fc.counter && opts.noCounter !== true) {
    const cRoll = Math.floor(G.rng() * 100) + 1;
    if (cRoll <= fc.counter.hit) {
      logLine(G, defender.name + " counterattacks " + attacker.name + " for " + fc.counter.dmg
        + " (rolled " + cRoll + " vs " + fc.counter.hit + "%).", defender.side === "hero" ? "good" : "bad");
      applyDamage(G, defender, attacker, fc.counter.dmg, "counter");
    } else {
      logLine(G, defender.name + "'s counterattack misses " + attacker.name + " — "
        + missReason(G.grid, defender, attacker, null) + ".", "miss");
      addFloater(G, attacker, "MISS", "#c9b995");
    }
  }
  return fc;
}

export function confirmAttack(G, target) {
  const unit = activeUnit(G);
  if (!unit || unit.acted || !target || !target.alive) return false;
  unit.acted = true;
  G.pendingAttackId = null;
  G.forecast = null;
  resolveStrike(G, unit, target, {});
  refreshOverlays(G);
  if (!checkBattleEnd(G)) maybeAutoEnd(G);
  return true;
}

function abilityTargetsAt(G, unit, ability, tx, ty) {
  const tiles = shapeTiles(ability.shape, tx, ty);
  const inTiles = (u) => tiles.some((t) => t.x === u.x && t.y === u.y);
  if (ability.target === "self") {
    if (ability.shape === "ring" || ability.shape === "aura2") {
      const around = shapeTiles(ability.shape, unit.x, unit.y);
      return G.units.filter((u) => u.alive && around.some((t) => t.x === u.x && t.y === u.y));
    }
    return [unit];
  }
  return G.units.filter((u) => u.alive && inTiles(u));
}

export function castAbility(G, abilityKey, tx, ty) {
  const unit = activeUnit(G);
  const ability = ABILITIES[abilityKey];
  if (!unit || !ability || unit.acted || (unit.cooldowns[abilityKey] || 0) > 0) return false;
  const dist = manhattan(unit.x, unit.y, tx, ty);
  if (ability.target !== "self" && (dist < ability.range[0] || dist > ability.range[1] + (terrainAt(G.grid, unit.x, unit.y).key === "hill" && ability.range[1] > 1 ? 1 : 0))) {
    G.hint = ability.name + " reaches range " + ability.range[0] + "-" + ability.range[1] + " only.";
    return false;
  }
  unit.acted = true;
  unit.cooldowns[abilityKey] = ability.cooldown;
  G.pendingAbility = null;
  G.abilityPreview = null;
  logLine(G, unit.name + " uses " + ability.name + "!", unit.side === "hero" ? "good" : "bad");
  playSound(G, "ability");

  const foes = G.units.filter((u) => u.alive && u.side !== unit.side);
  const allies = G.units.filter((u) => u.alive && u.side === unit.side);

  if (abilityKey === "mend") {
    const target = unitAt(G.units, tx, ty);
    if (target && target.side === unit.side) {
      const healed = Math.min(ability.heal, target.maxHp - target.hp);
      target.hp += healed;
      addFloater(G, target, "+" + healed + " HP", "#7dd87d");
      logLine(G, target.name + " recovers " + healed + " HP (" + target.hp + "/" + target.maxHp + ").", "heal");
    }
  } else if (abilityKey === "guard") {
    unit.statuses.shielded = Math.max(unit.statuses.shielded, 2);
    unit.hp = Math.min(unit.maxHp, unit.hp + 3);
    addFloater(G, unit, "SHIELDED +3", "#5aa7e8");
  } else if (abilityKey === "shieldwall" || abilityKey === "veil" || abilityKey === "rally") {
    const status = abilityKey === "shieldwall" ? "shielded" : abilityKey === "veil" ? "veiled" : "rallied";
    const tiles = shapeTiles(ability.shape, unit.x, unit.y);
    const affected = allies.filter((u) => u.id === unit.id || tiles.some((t) => t.x === u.x && t.y === u.y));
    for (const ally of affected) {
      ally.statuses[status] = Math.max(ally.statuses[status], 2);
      addFloater(G, ally, status.toUpperCase(), "#f2e38a");
    }
    logLine(G, affected.map((a) => a.name).join(", ") + " gain " + status + " (2 turns).", "heal");
  } else if (abilityKey === "charge") {
    const target = unitAt(G.units, tx, ty);
    if (target && target.side !== unit.side) {
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
        .filter((s) => s.x >= 0 && s.y >= 0 && s.x < G.cols && s.y < G.rows
          && terrainAt(G.grid, s.x, s.y).passable && !unitAt(G.units, s.x, s.y))
        .sort((a, b) => manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y));
      if (spots.length) {
        logLine(G, unit.name + " charges across the field to " + target.name + "!", "move");
        unit.x = spots[0].x;
        unit.y = spots[0].y;
        unit.moved = true;
      }
      resolveStrike(G, unit, target, { dmgOffset: ability.dmg, hitBase: ability.hit, label: "charges into" });
    }
  } else if (abilityKey === "backstab") {
    const target = unitAt(G.units, tx, ty);
    if (target && target.side !== unit.side) {
      const flanked = allies.some((a) => a.id !== unit.id && manhattan(a.x, a.y, target.x, target.y) <= a.rangeMax);
      resolveStrike(G, unit, target, { dmgOffset: flanked ? 7 : 2, hitBase: ability.hit, label: flanked ? "backstabs (flanked!)" : "backstabs" });
    }
  } else if (abilityKey === "impale") {
    const target = unitAt(G.units, tx, ty);
    if (target && target.side !== unit.side) {
      resolveStrike(G, unit, target, { dmgOffset: ability.dmg, hitBase: ability.hit, label: "impales" });
      const behind = unitAt(G.units, target.x + (target.x - unit.x), target.y + (target.y - unit.y));
      if (behind && behind.side !== unit.side && behind.alive) {
        resolveStrike(G, unit, behind, { dmgOffset: ability.dmg - 2, hitBase: ability.hit, label: "skewers through to", noCounter: true });
      }
    }
  } else {
    // Area and single-target damaging abilities share one path.
    const centre = ability.target === "self" ? { x: unit.x, y: unit.y } : { x: tx, y: ty };
    const tiles = shapeTiles(ability.shape, centre.x, centre.y);
    const hitList = foes.filter((u) => tiles.some((t) => t.x === u.x && t.y === u.y));
    if (!hitList.length) logLine(G, ability.name + " finds no enemy in its area.", "miss");
    for (const target of hitList) {
      if (target.alive) {
        resolveStrike(G, unit, target, {
          dmgOffset: ability.dmg, hitBase: ability.hit, label: "hits with " + ability.name,
          status: ability.status, statusTurns: ability.statusTurns, noCounter: ability.shape !== "single",
        });
      }
    }
  }
  refreshOverlays(G);
  if (!checkBattleEnd(G)) maybeAutoEnd(G);
  return true;
}

export function waitAction(G) {
  const unit = activeUnit(G);
  if (!unit || unit.side !== "hero") return;
  logLine(G, unit.name + " waits, watching the field.", "info");
  unit.moved = true;
  unit.acted = true;
  endActivation(G);
}

function winBattle(G) {
  G.screen = "victory";
  G.hint = "Objective complete. The Thornbanner stands.";
  G.pendingAttackId = null;
  G.pendingAbility = null;
  G.forecast = null;
  G.forecastTarget = null;
  const par = G.mission.par;
  G.stars = 1 + (G.round <= par ? 1 : 0) + (G.stats.heroesDown === 0 ? 1 : 0);
  if (G.mode === "campaign") G.unlocked = Math.max(G.unlocked, Math.min(6, G.missionIdx + 2));
  showBanner(G, "VICTORY", objectiveText(G));
  logLine(G, "Victory in " + G.round + " rounds — " + G.stars + " stars.", "banner");
  playSound(G, "win");
}

export function checkBattleEnd(G) {
  if (G.screen !== "battle") return true;
  if (!livingHeroes(G).length) {
    G.screen = "defeat";
    showBanner(G, "DEFEAT", "The Thornbanner falls.");
    logLine(G, "Every hero is down. The banner falls.", "bad");
    playSound(G, "lose");
    return true;
  }
  if (G.mode === "campaign" && G.mission.objective === "boss") {
    const boss = G.units.find((u) => u.boss);
    if (boss && !boss.alive) { winBattle(G); return true; }
  } else if (!livingEnemies(G).length) {
    winBattle(G);
    return true;
  }
  return false;
}

// Shared action surface handed to the enemy AI (avoids an import cycle).
export const battleActions = {
  logLine, moveUnitAlongPath, resolveStrike, castAbility, endActivation,
  checkBattleEnd, later, addFloater, refreshOverlays,
};
