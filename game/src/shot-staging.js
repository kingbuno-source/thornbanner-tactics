// shot-staging.js — deterministic mid-battle states for the four dossier
// screenshots (?shot=1..4). Each stages a real battle through the same
// startMission path a player uses, then arranges units, wounds, statuses,
// log lines and the pending forecast exactly as a live turn would look.

import { startMission, refreshOverlays, logLine, mulberry32 } from "./battle-state.js";
import { forecastAttack } from "./combat-forecast.js";
import { shapeTiles } from "./ability-table.js";

function findUnit(G, side, kind, nth = 0) {
  return G.units.filter((u) => u.side === side && u.kind === kind)[nth];
}

function place(G, side, kind, x, y, hp, nth = 0) {
  const unit = findUnit(G, side, kind, nth);
  if (!unit) return null;
  unit.x = x;
  unit.y = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function setActive(G, unit) {
  const rest = G.units.filter((u) => u.alive && u.id !== unit.id)
    .sort((a, b) => b.spd - a.spd).map((u) => u.id);
  G.queue = [unit.id, ...rest];
  G.qi = 0;
  G.activeId = unit.id;
  G.inspectId = unit.id;
  G.cursor = { x: unit.x, y: unit.y };
  unit.moved = false;
  unit.acted = false;
  G.busy = false;
  refreshOverlays(G);
}

function pinForecast(G, attacker, defender) {
  G.pendingAttackId = defender.id;
  G.forecast = forecastAttack(G.grid, attacker, defender, { units: G.units });
  G.forecastTarget = defender;
  G.hover = { x: defender.x, y: defender.y };
  G.cursor = { x: defender.x, y: defender.y };
  G.hint = "Forecast pinned — click " + defender.name + " again, press Enter, or STRIKE to commit. Esc cancels.";
}

function presetLog(G, lines) {
  G.log = [];
  for (const [text, kind] of lines) logLine(G, text, kind);
}

function stageFortAssault(G) {
  startMission(G, 2, "campaign");
  G.round = 4;
  const thorn = place(G, "hero", "thornmage", 7, 5, 19);
  place(G, "hero", "bladewarden", 9, 6, 26);
  place(G, "hero", "shieldbearer", 7, 6, 34);
  place(G, "hero", "longbow", 5, 2, 26);
  place(G, "hero", "warhammer", 8, 4, 31);
  place(G, "hero", "bannerbearer", 4, 5, 24);
  const brute = place(G, "enemy", "stone_brute", 9, 5, 23, 0);
  place(G, "enemy", "rust_raider", 9, 4, 17, 0);
  place(G, "enemy", "thorn_hound", 8, 6, 12);
  place(G, "enemy", "pike_revenant", 10, 5, 22);
  place(G, "enemy", "mire_archer", 12, 2, 21);
  place(G, "enemy", "hex_acolyte", 10, 7, 16);
  place(G, "enemy", "rust_raider", 9, 8, 28, 1);
  place(G, "enemy", "stone_brute", 11, 5, 44, 1);
  thorn.statuses.rallied = 2;
  findUnit(G, "hero", "shieldbearer").statuses.shielded = 2;
  brute.statuses.shielded = 1;
  findUnit(G, "enemy", "pike_revenant").statuses.rooted = 2;
  presetLog(G, [
    ["— Round 4 —", "banner"],
    ["Alba Marrow uses Banner Rally!", "good"],
    ["Mara Vane, Ilya Sorrel, Orin Flint gain rallied (2 turns).", "heal"],
    ["Mire Archer shoots Sef Arlowe: MISS (rolled 81 vs 64%) — thornwood cover swallowed the shot (+15 dodge).", "miss"],
    ["Bram Hallow uses Shield Wall!", "good"],
    ["Ilya Sorrel casts Bramble Root on Pike Revenant: HIT 6. Pike Revenant is ROOTED for 2 turns.", "good"],
    ["Mara Vane pins Stone Brute — Ilya's next shot FLANKS (+15% HIT +2 DMG).", "good"],
    ["Enemy intent tags: foes hunt Ilya (19 HP); Hex Acolyte means to mend the brute.", "bad"],
  ]);
  G.floaters = [
    { x: 10, y: 5, text: "ROOTED", color: "#7dd87d", born: G.time, life: 1300, dy: 18, dx: 10 },
  ];
  G.stats = { kills: 0, heroesDown: 0, damageDealt: 63 };
  setActive(G, thorn);
  pinForecast(G, thorn, brute);
  G.hover = { x: 5, y: 4 }; // dotted path + cost pill, forecast stays pinned
}

function stageRiverVolley(G) {
  startMission(G, 1, "campaign");
  G.round = 3;
  const bow = place(G, "hero", "longbow", 5, 5, 22);
  place(G, "hero", "shieldbearer", 6, 5, 38);
  place(G, "hero", "bladewarden", 7, 5, 29);
  place(G, "hero", "spearlancer", 5, 7, 32);
  place(G, "hero", "thornmage", 4, 6, 25);
  place(G, "hero", "bannerbearer", 4, 5, 27);
  place(G, "enemy", "rust_raider", 9, 4, 20, 0);
  place(G, "enemy", "stone_brute", 10, 5, 37);
  place(G, "enemy", "thorn_hound", 9, 6, 14);
  place(G, "enemy", "rust_raider", 8, 5, 24, 1);
  place(G, "enemy", "mire_archer", 9, 2, 21);
  place(G, "enemy", "hex_acolyte", 11, 7, 22);
  place(G, "enemy", "wolf_rider", 11, 6, 26);
  findUnit(G, "hero", "shieldbearer").statuses.shielded = 2;
  findUnit(G, "hero", "bladewarden").statuses.rallied = 1;
  findUnit(G, "enemy", "thorn_hound").statuses.rooted = 1;
  presetLog(G, [
    ["— Round 3 —", "banner"],
    ["Bram Hallow moves onto the bridge — Shield Wall up, +3 DEF.", "move"],
    ["Mire Archer shoots Bram Hallow: HIT 3 (rolled 44 vs 58%). Shielded soaked the rest.", "bad"],
    ["Sef Arlowe pins Thorn Hound: HIT 5. Thorn Hound is ROOTED — it cannot reach the bridge.", "good"],
    ["Stone Brute lumbers to the far bank, guarding the fort road.", "move"],
    ["Enemy intent tags mark each foe's target — Sef's volley answers first.", "bad"],
  ]);
  G.floaters = [
    { x: 6, y: 5, text: "-3", color: "#ff7a66", born: G.time, life: 1300, dy: 0, dx: -12 },
  ];
  G.stats = { kills: 0, heroesDown: 0, damageDealt: 41 };
  setActive(G, bow);
  G.pendingAbility = "volley";
  G.hover = { x: 9, y: 5 };
  G.cursor = { x: 9, y: 5 };
  G.abilityPreview = {
    tiles: shapeTiles("block", 9, 5),
    kind: "blast",
    text: "Arrow Volley catches Rust Raider, Stone Brute, Thorn Hound, Rust Raider II. Click to cast.",
  };
  G.hint = "Arrow Volley: rain arrows on a 3x3 area at range 2-4 for ATK-3.";
}

function stageBossFight(G) {
  startMission(G, 5, "campaign");
  G.round = 7;
  const blade = place(G, "hero", "bladewarden", 8, 4, 18);
  place(G, "hero", "shieldbearer", 7, 5, 25);
  place(G, "hero", "spearlancer", 9, 5, 21);
  place(G, "hero", "longbow", 5, 5, 15);
  place(G, "hero", "thornmage", 11, 5, 13);
  place(G, "hero", "bannerbearer", 7, 7, 20);
  const boss = place(G, "enemy", "thorn_tyrant", 9, 2, 51);
  place(G, "enemy", "siege_golem", 8, 3, 38);
  place(G, "enemy", "stone_brute", 10, 3, 27);
  place(G, "enemy", "hex_acolyte", 8, 0, 12);
  place(G, "enemy", "mire_archer", 5, 2, 21, 0);
  place(G, "enemy", "mire_archer", 12, 2, 9, 1);
  const revenant = place(G, "enemy", "pike_revenant", 9, 4, 14);
  place(G, "enemy", "rust_raider", 10, 4, 19);
  place(G, "enemy", "wolf_rider", 12, 6, 17);
  place(G, "enemy", "thorn_hound", 4, 6, 8);
  blade.statuses.shielded = 1;
  findUnit(G, "hero", "spearlancer").statuses.rallied = 2;
  findUnit(G, "enemy", "siege_golem").statuses.rooted = 1;
  boss.statuses.rallied = 1;
  presetLog(G, [
    ["— Round 7 —", "banner"],
    ["Ghorza, Thorn Tyrant uses Thorn Nova: HIT 9 on Tova Renn, HIT 8 on Ilya Sorrel.", "bad"],
    ["Sef Arlowe shoots Ghorza: MISS (rolled 77 vs 69%) — fort battlements turned it aside (+10 dodge).", "miss"],
    ["Alba Marrow mends Mara Vane for 13 HP (18/34).", "heal"],
    ["Pike Revenant counterattacks Mara Vane for 5 (rolled 29 vs 66%).", "bad"],
    ["Ilya Sorrel roots Siege Golem — the fort-breaker cannot move.", "good"],
  ]);
  G.floaters = [
    { x: 9, y: 2, text: "MISS", color: "#c9b995", born: G.time, life: 1300, dy: 0, dx: -10 },
    { x: 8, y: 3, text: "ROOTED", color: "#7dd87d", born: G.time, life: 1300, dy: 0, dx: 8 },
  ];
  G.stats = { kills: 0, heroesDown: 0, damageDealt: 148 };
  setActive(G, blade);
  pinForecast(G, blade, revenant);
}

export function stageShot(G, shotNumber) {
  G.frozen = true;
  G.muted = false;
  G.time = 10000;
  G.rng = mulberry32(20261213);
  G.unlocked = 6;
  if (shotNumber === 1) stageFortAssault(G);
  else if (shotNumber === 2) stageRiverVolley(G);
  else if (shotNumber === 3) stageBossFight(G);
  else if (shotNumber === 4) {
    stageFortAssault(G);
    G.screen = "victory";
    G.round = 6;
    G.stars = 3;
    G.pendingAttackId = null;
    G.forecast = null;
    G.forecastTarget = null;
    G.stats = { kills: 8, heroesDown: 0, damageDealt: 212 };
    for (const unit of G.units) {
      if (unit.side === "enemy") { unit.alive = false; unit.hp = 0; }
    }
    G.queue = G.units.filter((u) => u.side === "hero").map((u) => u.id);
    G.qi = 0;
    G.floaters = [];
    logLine(G, "Mara Vane plants the Thornbanner on the objective!", "banner");
    logLine(G, "Victory in 6 rounds — 3 stars.", "banner");
  }
  G.banner = null;
  G.busy = false;
}
