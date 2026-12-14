// input-controls.js — mouse and keyboard: hover forecasts, click to move,
// click a foe twice (or STRIKE) to commit, ability targeting with area
// preview, and every HUD button.

import { boardGeometry, pixelToTile } from "./layout.js";
import { unitAt, manhattan } from "./pathfinding.js";
import { terrainAt } from "./terrain-table.js";
import { ABILITIES, shapeTiles } from "./ability-table.js";
import { forecastAttack, effectiveRangeMax } from "./combat-forecast.js";
import {
  activeUnit, tryMoveActive, confirmAttack, castAbility, waitAction,
  endActivation, startMission, refreshOverlays, logLine,
} from "./battle-state.js";
import { unlockAudio, playSound } from "./sound-effects.js";

function abilityRangeMax(G, unit, ability) {
  const hill = terrainAt(G.grid, unit.x, unit.y).key === "hill" && ability.range[1] > 1 ? 1 : 0;
  return ability.range[1] + hill;
}

export function updateHover(G) {
  const active = activeUnit(G);
  if (G.screen !== "battle" || !active || active.side !== "hero") {
    if (!G.pendingAttackId) { G.forecast = null; G.forecastTarget = null; }
    return;
  }
  if (G.pendingAbility && G.hover) {
    const ability = ABILITIES[G.pendingAbility];
    const tiles = shapeTiles(ability.shape, G.hover.x, G.hover.y)
      .filter((t) => t.x >= 0 && t.y >= 0 && t.x < G.cols && t.y < G.rows);
    const foes = G.units.filter((u) => u.alive && u.side === "enemy" && tiles.some((t) => t.x === u.x && t.y === u.y));
    const allies = G.units.filter((u) => u.alive && u.side === "hero" && tiles.some((t) => t.x === u.x && t.y === u.y));
    let text;
    if (ability.target === "ally") {
      text = allies.length ? "Mend " + allies[0].name + " for " + ability.heal + " HP. Click to cast." : "No ally there — click an ally within range " + ability.range[1] + ".";
    } else if (ability.target === "enemy") {
      const target = unitAt(G.units, G.hover.x, G.hover.y);
      text = target && target.side === "enemy"
        ? ability.name + " on " + target.name + " (" + target.hp + " HP). Click to cast."
        : "Click an enemy within range " + ability.range[0] + "-" + abilityRangeMax(G, active, ability) + ".";
    } else {
      text = foes.length
        ? "Catches " + foes.map((f) => f.name).join(", ") + ". Click to cast."
        : "No enemy in the area — reposition the blast.";
    }
    G.abilityPreview = { tiles, kind: ability.target === "ally" ? "heal" : "blast", text };
    return;
  }
  if (G.pendingAttackId) return; // forecast stays pinned until resolved
  const hovered = G.hover ? unitAt(G.units, G.hover.x, G.hover.y) : null;
  if (hovered && hovered.side === "enemy" && !active.acted
      && manhattan(active.x, active.y, hovered.x, hovered.y) >= active.rangeMin
      && manhattan(active.x, active.y, hovered.x, hovered.y) <= effectiveRangeMax(G.grid, active)) {
    G.forecast = forecastAttack(G.grid, active, hovered, { units: G.units });
    G.forecastTarget = hovered;
  } else {
    G.forecast = null;
    G.forecastTarget = null;
  }
}

function beginAbility(G, key) {
  const active = activeUnit(G);
  if (!active || active.side !== "hero" || active.acted || G.busy) return;
  const ability = ABILITIES[key];
  if (!ability || (active.cooldowns[key] || 0) > 0) return;
  if (ability.target === "self") {
    castAbility(G, key, active.x, active.y);
    return;
  }
  G.pendingAbility = G.pendingAbility === key ? null : key;
  G.pendingAttackId = null;
  G.forecast = null;
  G.forecastTarget = null;
  G.hint = ability.name + ": " + ability.blurb;
  playSound(G, "select");
  updateHover(G);
}

function handleButton(G, button) {
  playSound(G, "select");
  switch (button.id) {
    case "mission":
      startMission(G, button.data, "campaign");
      break;
    case "skirmish":
      G.skirmishSeed = (G.skirmishSeed * 31 + 7) % 100000;
      startMission(G, Math.floor(G.rng() * 6), "skirmish");
      break;
    case "difficulty": {
      const order = ["story", "normal", "hard"];
      G.difficulty = order[(order.indexOf(G.difficulty) + 1) % order.length];
      if (G.onPersist) G.onPersist();
      break;
    }
    case "menu":
      G.screen = "menu";
      break;
    case "next-mission":
      startMission(G, Math.min(5, G.missionIdx + 1), "campaign");
      break;
    case "replay":
      startMission(G, G.missionIdx, G.mode);
      break;
    case "threat":
      G.showThreat = !G.showThreat;
      refreshOverlays(G);
      G.hint = G.showThreat ? "Red wash = tiles enemies can strike from where they stand." : "";
      break;
    case "sound":
      G.muted = !G.muted;
      if (G.onPersist) G.onPersist();
      break;
    case "ability":
      beginAbility(G, button.data);
      break;
    case "wait":
      waitAction(G);
      break;
    case "end-turn":
      logLine(G, activeUnit(G).name + " ends the activation.", "info");
      endActivation(G);
      break;
    case "confirm-attack": {
      const target = G.units.find((u) => u.id === G.pendingAttackId);
      if (target) confirmAttack(G, target);
      break;
    }
    default:
      break;
  }
}

export function clickTile(G, tile) {
  if (!tile || G.screen !== "battle") return;
  G.cursor = { x: tile.x, y: tile.y };
  const active = activeUnit(G);
  const clicked = unitAt(G.units, tile.x, tile.y);

  if (G.pendingAbility) {
    const ability = ABILITIES[G.pendingAbility];
    const ok = castAbility(G, G.pendingAbility, tile.x, tile.y);
    if (!ok) G.hint = ability.name + " cannot reach there (range " + ability.range[0] + "-" + abilityRangeMax(G, active, ability) + "). Esc cancels.";
    updateHover(G);
    return;
  }

  if (clicked) {
    G.inspectId = clicked.id;
    if (clicked.side === "enemy" && active && active.side === "hero" && !G.busy) {
      if (active.acted) {
        G.hint = active.name + " has already acted — move or Wait [Space].";
        return;
      }
      const dist = manhattan(active.x, active.y, clicked.x, clicked.y);
      if (dist < active.rangeMin) {
        G.hint = "Too close: " + active.className + " weapon range is " + active.rangeMin + "-" + effectiveRangeMax(G.grid, active) + ". Step back first.";
        return;
      }
      if (dist > effectiveRangeMax(G.grid, active)) {
        G.hint = clicked.name + " is " + dist + " tiles away; " + active.name + " reaches " + effectiveRangeMax(G.grid, active) + ". Move closer (blue tiles).";
        return;
      }
      const fc = forecastAttack(G.grid, active, clicked, { units: G.units });
      if (fc && fc.blocked) {
        G.forecast = fc;
        G.forecastTarget = clicked;
        G.hint = "A ruined wall blocks that shot. Reposition for a clear line.";
        return;
      }
      if (G.pendingAttackId === clicked.id) {
        confirmAttack(G, clicked);
      } else {
        G.pendingAttackId = clicked.id;
        G.forecast = fc;
        G.forecastTarget = clicked;
        G.hint = "Forecast pinned — click " + clicked.name + " again, press Enter, or STRIKE to commit. Esc cancels.";
        playSound(G, "select");
      }
      return;
    }
    if (clicked.side === "hero" && active && clicked.id !== active.id) {
      G.hint = clicked.name + " (" + clicked.className + ") — acts later in the turn order. " + active.name + " is active now.";
    }
    return;
  }

  G.pendingAttackId = null;
  if (active && active.side === "hero" && !G.busy && tryMoveActive(G, tile.x, tile.y)) {
    updateHover(G);
    return;
  }
  const terr = terrainAt(G.grid, tile.x, tile.y);
  G.hint = terr.name + " (" + (tile.x + 1) + "," + (tile.y + 1) + "): " + terr.blurb;
}

export function attachInput(canvas, G) {
  const toStage = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  canvas.addEventListener("mousemove", (event) => {
    const p = toStage(event);
    G.mouse = p;
    const geo = boardGeometry(G.cols, G.rows);
    G.hover = pixelToTile(geo, p.x, p.y, G.cols, G.rows);
    updateHover(G);
  });

  canvas.addEventListener("click", (event) => {
    unlockAudio();
    const p = toStage(event);
    G.mouse = p;
    for (let i = G.buttons.length - 1; i >= 0; i--) {
      const b = G.buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        handleButton(G, b);
        updateHover(G);
        return;
      }
    }
    const geo = boardGeometry(G.cols, G.rows);
    clickTile(G, pixelToTile(geo, p.x, p.y, G.cols, G.rows));
    updateHover(G);
  });

  window.addEventListener("keydown", (event) => {
    unlockAudio();
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(key)) event.preventDefault();
    if (key === "m") { G.muted = !G.muted; if (G.onPersist) G.onPersist(); return; }
    if (G.screen !== "battle") {
      if (key === "enter" && G.screen === "menu") startMission(G, 0, "campaign");
      return;
    }
    const active = activeUnit(G);
    if (key === "escape") {
      G.pendingAbility = null;
      G.pendingAttackId = null;
      G.forecast = null;
      G.forecastTarget = null;
      G.abilityPreview = null;
      G.hint = "Cancelled.";
    } else if (key === "arrowup" || key === "w") G.cursor.y = Math.max(0, G.cursor.y - 1);
    else if (key === "arrowdown" || key === "s") G.cursor.y = Math.min(G.rows - 1, G.cursor.y + 1);
    else if (key === "arrowleft" || key === "a") G.cursor.x = Math.max(0, G.cursor.x - 1);
    else if (key === "arrowright" || key === "d") G.cursor.x = Math.min(G.cols - 1, G.cursor.x + 1);
    else if (key === "enter") clickTile(G, { ...G.cursor });
    else if (key === "tab") {
      const heroes = G.units.filter((u) => u.alive && u.side === "hero");
      const idx = heroes.findIndex((u) => u.id === G.inspectId);
      const next = heroes[(idx + 1) % heroes.length];
      if (next) { G.inspectId = next.id; G.cursor = { x: next.x, y: next.y }; }
    } else if (key === "e" && active && active.side === "hero" && !G.busy) {
      logLine(G, active.name + " ends the activation.", "info");
      endActivation(G);
    } else if (key === " " && active && active.side === "hero" && !G.busy) waitAction(G);
    else if (key === "t") { G.showThreat = !G.showThreat; refreshOverlays(G); }
    else if ((key === "1" || key === "2") && active && active.side === "hero") {
      const abilityKey = active.abilities[Number(key) - 1];
      if (abilityKey) beginAbility(G, abilityKey);
    }
    G.hover = { ...G.cursor };
    updateHover(G);
  });
}
