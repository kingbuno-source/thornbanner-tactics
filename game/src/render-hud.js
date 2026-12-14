// render-hud.js — top bar, initiative turn-order strip, command panel
// (unit card, damage forecast, ability buttons, action log), footer
// legend, and the menu / victory / defeat overlays. Every clickable
// rectangle is registered in G.buttons for input-controls.js.

import { STAGE_W, TOP_BAR_H, TURN_STRIP, PANEL, FOOTER, BOARD_AREA, COLORS } from "./layout.js";
import { drawMiniToken } from "./render-units.js";
import { upcomingActivations } from "./turn-order.js";
import { activeUnit, inspectUnit, livingHeroes, livingEnemies, objectiveText } from "./battle-state.js";
import { ABILITIES } from "./ability-table.js";
import { MISSIONS, DIFFICULTIES } from "./mission-table.js";
import { terrainAt } from "./terrain-table.js";
import { effectiveAtk, effectiveDef, effectiveEva, effectiveMove, activeStatuses, STATUS_INFO } from "./combat-forecast.js";
import { enemyIntents } from "./enemy-intent.js";

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y, w, h);
  if (title) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(title, x + 10, y + 13);
    ctx.strokeStyle = "rgba(232,182,76,0.35)";
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 24);
    ctx.lineTo(x + w - 8, y + 24);
    ctx.stroke();
  }
}

export function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = String(text).split(" ");
  let line = "";
  let lines = 0;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      lines++;
      if (lines >= maxLines) return lines;
      line = word;
    } else line = trial;
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lineH);
    lines++;
  }
  return lines;
}

function addButton(G, ctx, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.fillStyle = !enabled ? "#33291b" : hover ? "#5a4326" : opts.accent ? "#6e4d16" : "#42331f";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = opts.accent && enabled ? COLORS.gold : COLORS.panelEdge;
  ctx.lineWidth = opts.accent ? 2 : 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = enabled ? COLORS.ink : COLORS.faint;
  ctx.font = "bold " + (opts.fontSize || 13) + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines = String(label).split("\n");
  lines.forEach((line, i) => {
    ctx.fillText(line, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * 16);
  });
  if (enabled) G.buttons.push({ id, x, y, w, h, data: opts.data });
}

function drawTopBar(ctx, G) {
  ctx.fillStyle = "#1d150d";
  ctx.fillRect(0, 0, STAGE_W, TOP_BAR_H);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(0, TOP_BAR_H);
  ctx.lineTo(STAGE_W, TOP_BAR_H);
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 25px Georgia, serif";
  ctx.fillText("⚑ THORNBANNER TACTICS", 14, 27);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 15px system-ui, sans-serif";
  const missionLabel = G.mode === "skirmish" ? "Skirmish · " + G.mission.name.slice(4) : G.mission.name;
  ctx.fillText(missionLabel, 408, 20);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText(objectiveText(G), 408, 39);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.fillText("ROUND " + G.round, 800, 20);
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillStyle = COLORS.hero;
  ctx.fillText("Heroes " + livingHeroes(G).length, 800, 39);
  ctx.fillStyle = COLORS.enemy;
  ctx.fillText("Enemies " + livingEnemies(G).length, 878, 39);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(DIFFICULTIES[G.difficulty].name, 962, 39);
  addButton(G, ctx, "threat", 1032, 10, 74, 32, G.showThreat ? "Threat ON" : "Threat [T]", { fontSize: 12 });
  addButton(G, ctx, "sound", 1112, 10, 66, 32, G.muted ? "Muted" : "Sound", { fontSize: 12 });
  addButton(G, ctx, "menu", 1184, 10, 82, 32, "Menu", { fontSize: 12 });
}

function drawTurnStrip(ctx, G) {
  panelBox(ctx, TURN_STRIP.x, TURN_STRIP.y, TURN_STRIP.w, TURN_STRIP.h, null);
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("TURN ORDER →", TURN_STRIP.x + 10, TURN_STRIP.y + TURN_STRIP.h / 2);
  const upcoming = upcomingActivations(G.units, G.queue, G.qi, 15);
  upcoming.forEach((unit, i) => {
    const cx = TURN_STRIP.x + 128 + i * 72;
    const cy = TURN_STRIP.y + TURN_STRIP.h / 2;
    if (i === 0) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 17, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawMiniToken(ctx, unit, cx, cy - 6, 13);
    // HP as an arc around the token: no HP label to collide with names.
    const frac = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
    ctx.strokeStyle = frac > 0.5 ? "#58c95e" : frac > 0.25 ? "#e8b64c" : "#e84c3f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 15.5, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = i === 0 ? COLORS.gold : COLORS.dim;
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText(unit.name.split(" ")[0].replace(/,$/, ""), cx, cy + 16);
  });
}

function drawUnitCard(ctx, G, x, y, w) {
  const unit = inspectUnit(G);
  panelBox(ctx, x, y, w, 148, unit ? (unit.side === "hero" ? "HERO" : "ENEMY") + " — " + unit.className.toUpperCase() : "UNIT");
  if (!unit) return;
  drawMiniToken(ctx, unit, x + 42, y + 66, 30);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText(unit.name, x + 84, y + 42);
  const terr = terrainAt(G.grid, unit.x, unit.y);
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillStyle = COLORS.dim;
  const terrMods = [];
  if (terr.def !== 0) terrMods.push((terr.def > 0 ? "+" : "") + terr.def + " DEF");
  if (terr.eva > 0) terrMods.push("+" + terr.eva + " dodge");
  if (terr.cost > 1 && terr.passable) terrMods.push("cost " + terr.cost);
  ctx.fillText("on " + terr.name + " (" + (unit.x + 1) + "," + (unit.y + 1) + ")"
    + (terrMods.length ? " · " + terrMods.join(", ") : " · no bonus"), x + 84, y + 60);
  // HP bar
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = "#120d07";
  ctx.fillRect(x + 84, y + 70, w - 100, 16);
  ctx.fillStyle = frac > 0.5 ? "#58c95e" : frac > 0.25 ? "#e8b64c" : "#e84c3f";
  ctx.fillRect(x + 85, y + 71, (w - 102) * frac, 14);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HP " + unit.hp + " / " + unit.maxHp, x + 84 + (w - 100) / 2, y + 78);
  // Stat grid
  const stats = [
    ["ATK", effectiveAtk(unit)], ["DEF", effectiveDef(G.grid, unit)],
    ["ACC", "+" + unit.acc], ["EVA", effectiveEva(G.grid, unit)],
    ["MOV", effectiveMove(unit)], ["RNG", unit.rangeMin + "-" + unit.rangeMax],
    ["SPD", unit.spd], ["ACT", unit.acted ? "spent" : "ready"],
  ];
  ctx.textAlign = "left";
  stats.forEach(([label, value], i) => {
    const sx = x + 14 + (i % 4) * ((w - 20) / 4);
    const sy = y + 104 + Math.floor(i / 4) * 20;
    ctx.fillStyle = COLORS.faint;
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText(label, sx, sy);
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.fillText(String(value), sx + 36, sy);
  });
  const statuses = activeStatuses(unit);
  ctx.font = "bold 11px system-ui, sans-serif";
  if (statuses.length) {
    let sx = x + 14;
    for (const key of statuses) {
      const label = STATUS_INFO[key].label + " " + unit.statuses[key];
      ctx.fillStyle = STATUS_INFO[key].color;
      ctx.fillText("● " + label, sx, y + 138);
      sx += ctx.measureText("● " + label).width + 16;
    }
  } else if (unit.side === "enemy" && enemyIntents(G).get(unit.id)) {
    ctx.fillStyle = "#ff9a8a";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.fillText("Intent: " + enemyIntents(G).get(unit.id).text + " next.", x + 14, y + 138);
  } else {
    ctx.fillStyle = COLORS.faint;
    ctx.fillText(unit.role, x + 14, y + 138);
  }
}

function drawForecastBox(ctx, G, x, y, w) {
  const active = activeUnit(G);
  if (G.abilityPreview && G.pendingAbility) {
    const ability = ABILITIES[G.pendingAbility];
    panelBox(ctx, x, y, w, 122, "ABILITY — " + ability.name.toUpperCase());
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.ink;
    ctx.font = "13px system-ui, sans-serif";
    wrapText(ctx, ability.blurb, x + 12, y + 42, w - 24, 17, 2);
    ctx.fillStyle = COLORS.gold;
    ctx.font = "bold 13px system-ui, sans-serif";
    wrapText(ctx, G.abilityPreview.text || "Click a highlighted tile to cast. Esc cancels.", x + 12, y + 82, w - 24, 17, 2);
    return;
  }
  if (G.forecast && G.forecastTarget) {
    const fc = G.forecast;
    const target = G.forecastTarget;
    panelBox(ctx, x, y, w, 122, "DAMAGE FORECAST — " + (active ? active.name.split(" ")[0] : "") + " vs " + target.name.toUpperCase());
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    if (fc.blocked) {
      ctx.fillStyle = COLORS.bad;
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.fillText("✕ Blocked by a ruined wall — no shot.", x + 12, y + 52);
      return;
    }
    ctx.font = "bold 21px system-ui, sans-serif";
    ctx.fillStyle = fc.hit >= 75 ? COLORS.good : fc.hit >= 55 ? COLORS.gold : COLORS.bad;
    ctx.fillText(fc.hit + "% HIT", x + 12, y + 46);
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(fc.dmg + " DMG", x + 128, y + 46);
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.fillStyle = COLORS.dim;
    ctx.fillText("crit " + fc.critChance + "% → " + fc.critDmg, x + 232, y + 46);
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillStyle = fc.lethal ? COLORS.bad : COLORS.ink;
    ctx.fillText(target.name + " HP " + target.hp + " → " + fc.defenderHpAfter + (fc.lethal ? "  ☠ LETHAL" : ""), x + 12, y + 70);
    ctx.fillStyle = fc.counter ? "#ffb199" : COLORS.faint;
    ctx.fillText(fc.counter
      ? "Counterattack: " + fc.counter.hit + "% for " + fc.counter.dmg + " DMG" + (fc.counter.flank ? " (flank!)" : "")
      : "No counterattack (out of its range)", x + 12, y + 88);
    if (fc.flank) {
      ctx.fillStyle = COLORS.gold;
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.fillText("⚔ FLANK +15% HIT +2 DMG", x + 12, y + 107);
    } else {
      ctx.fillStyle = COLORS.dim;
      ctx.font = "12px system-ui, sans-serif";
      wrapText(ctx, fc.notes.length ? fc.notes.join(" · ") : "Clean shot, no terrain modifiers. Pin it with an ally to flank.", x + 12, y + 107, w - 24, 15, 1);
    }
    if (G.pendingAttackId === target.id) {
      addButton(G, ctx, "confirm-attack", x + w - 128, y + 82, 116, 30, "⚔ STRIKE!", { accent: true, fontSize: 14 });
    }
    return;
  }
  panelBox(ctx, x, y, w, 122, "FIELD REPORT");
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.ink;
  ctx.font = "13px system-ui, sans-serif";
  wrapText(ctx, G.hint || objectiveText(G), x + 12, y + 44, w - 24, 17, 3);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12px system-ui, sans-serif";
  const heroes = livingHeroes(G);
  const enemies = livingEnemies(G);
  ctx.fillText("Hero HP " + heroes.reduce((s, u) => s + u.hp, 0) + " · Enemy HP " + enemies.reduce((s, u) => s + u.hp, 0)
    + " · Kills " + G.stats.kills + " · Damage dealt " + G.stats.damageDealt, x + 12, y + 104);
}

function drawCommands(ctx, G, x, y, w) {
  const active = activeUnit(G);
  const heroTurn = active && active.side === "hero" && G.screen === "battle" && !G.busy;
  panelBox(ctx, x, y, w, 104, active ? "COMMANDS — " + active.name.toUpperCase() + (active.side === "enemy" ? " (ENEMY)" : "") : "COMMANDS");
  const bw = (w - 30) / 2;
  const abilities = active ? active.abilities : [];
  for (let i = 0; i < 2; i++) {
    const key = abilities[i];
    const bx = x + 10 + i * (bw + 10);
    if (!key) {
      addButton(G, ctx, "none" + i, bx, y + 32, bw, 34, "—", { enabled: false });
      continue;
    }
    const ability = ABILITIES[key];
    const cd = active.cooldowns[key] || 0;
    const label = (i + 1) + " " + ability.icon + " " + ability.name + (cd > 0 ? " (cd " + cd + ")" : "");
    addButton(G, ctx, "ability", bx, y + 32, bw, 34, label, {
      enabled: heroTurn && !active.acted && cd === 0,
      accent: G.pendingAbility === key,
      data: key, fontSize: 12,
    });
  }
  addButton(G, ctx, "wait", x + 10, y + 72, bw, 26, "Wait [Space]", { enabled: heroTurn, fontSize: 12 });
  addButton(G, ctx, "end-turn", x + 20 + bw, y + 72, bw, 26, "End activation [E]", { enabled: heroTurn, fontSize: 12 });
}

const LOG_COLORS = {
  info: "#c9b995", good: "#7dd87d", bad: "#ff7a66", miss: "#e8d9ae",
  move: "#7cc4ff", heal: "#8ae8a8", banner: "#e8b64c",
};

function drawLog(ctx, G, x, y, w, h) {
  panelBox(ctx, x, y, w, h, "BATTLE LOG");
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = "12px system-ui, sans-serif";
  const maxLines = Math.floor((h - 34) / 16);
  const lines = [];
  for (const entry of G.log) {
    // Wrap manually so colour survives per entry.
    const words = entry.text.split(" ");
    let line = "";
    for (const word of words) {
      const trial = line ? line + " " + word : word;
      if (ctx.measureText(trial).width > w - 22 && line) {
        lines.push({ text: line, kind: entry.kind });
        line = word;
      } else line = trial;
    }
    if (line) lines.push({ text: line, kind: entry.kind });
  }
  const shown = lines.slice(-maxLines);
  shown.forEach((line, i) => {
    ctx.fillStyle = LOG_COLORS[line.kind] || COLORS.dim;
    if (line.kind === "banner") ctx.font = "bold 12px system-ui, sans-serif";
    else ctx.font = "12px system-ui, sans-serif";
    ctx.fillText(line.text, x + 11, y + 38 + i * 16);
  });
}

function drawFooter(ctx, G) {
  panelBox(ctx, FOOTER.x, FOOTER.y, FOOTER.w, FOOTER.h, null);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = "11.5px system-ui, sans-serif";
  ctx.fillStyle = COLORS.dim;
  ctx.fillText("Click move/target · Arrows+Enter cursor · 1-2 abilities · Space wait · E end · T threat · Esc cancel · M mute", FOOTER.x + 10, FOOTER.y + 16);
  ctx.fillStyle = COLORS.ink;
  ctx.fillText("Terrain: thornwood +2DEF · hill +range · river slow · bridge · fort +3DEF/heal · wall blocks shots", FOOTER.x + 668, FOOTER.y + 16);
}

function drawBanner(ctx, G) {
  if (!G.banner || (!G.frozen && G.time > G.banner.until)) return;
  const cx = BOARD_AREA.x + BOARD_AREA.w / 2;
  ctx.fillStyle = "rgba(18,12,5,0.82)";
  ctx.fillRect(cx - 230, BOARD_AREA.y + 14, 460, 64);
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 230, BOARD_AREA.y + 14, 460, 64);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(G.banner.text, cx, BOARD_AREA.y + 38);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText(G.banner.sub || "", cx, BOARD_AREA.y + 62);
}

function drawMenu(ctx, G) {
  ctx.fillStyle = "rgba(10,7,3,0.72)";
  ctx.fillRect(0, 0, STAGE_W, 720);
  const x = 150;
  const y = 66;
  const w = 980;
  const h = 588;
  panelBox(ctx, x, y, w, h, null);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 52px Georgia, serif";
  ctx.fillText("⚑ THORNBANNER TACTICS", x + w / 2, y + 56);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("6 campaign missions + skirmish · 8 hero classes · 9 enemy kinds · 14 abilities · 7 terrain types · 3 difficulties", x + w / 2, y + 96);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText("Lead Mara's company against Ghorza the Thorn Tyrant. Blue tiles move, red tiles strike, every blow is forecast before it lands.", x + w / 2, y + 120);

  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("CAMPAIGN", x + 36, y + 152);
  MISSIONS.forEach((mission, i) => {
    const bx = x + 36 + (i % 3) * 306;
    const by = y + 168 + Math.floor(i / 3) * 86;
    const locked = i + 1 > G.unlocked;
    const goal = mission.objective === "seize" ? "Seize the banner tile"
      : mission.objective === "boss" ? "Defeat Ghorza the Tyrant" : "Rout every enemy";
    addButton(G, ctx, "mission", bx, by, 292, 74,
      (locked ? "🔒 " : "") + mission.name + "\n" + goal + " · par " + mission.par + " rounds",
      { enabled: !locked, data: i, fontSize: 13 });
  });

  addButton(G, ctx, "skirmish", x + 36, y + 352, 446, 48, "⚔ SKIRMISH — random company, random foe", { accent: true, fontSize: 15 });
  addButton(G, ctx, "difficulty", x + 498, y + 352, 446, 48,
    "Difficulty: " + DIFFICULTIES[G.difficulty].name + " — " + DIFFICULTIES[G.difficulty].blurb, { fontSize: 13 });

  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("HOW TO PLAY", x + 36, y + 432);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "13.5px system-ui, sans-serif";
  const lines = [
    "Units act in initiative order (strip on top). On a hero's activation: move once (blue tiles, terrain costs apply),",
    "then attack or cast one ability — in either order. Click an enemy in the red weapon band to see the damage",
    "forecast (hit%, damage, counterattack, terrain notes), click again or press STRIKE to commit. Misses explain",
    "themselves in the log. Thornwood and forts protect, hills extend ranged reach, rivers slow, walls block shots.",
    "Pin a foe with an ally beside it to FLANK (+15% hit, +2 dmg); enemy intent tags name each foe's target.",
    "Combine abilities: root a brute, rally the line, veil in smoke, backstab a flanked foe. Win by rout, seizing",
    "the ⚑ banner tile, or felling the boss. Keys: arrows/WASD, Enter, 1-2 abilities, Space wait, E end, T threat, M mute.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 36, y + 456 + i * 19));
}

function drawEndPanel(ctx, G) {
  const victory = G.screen === "victory";
  ctx.fillStyle = "rgba(10,7,3,0.55)";
  ctx.fillRect(0, 0, STAGE_W, 720);
  const x = 340;
  const y = 150;
  const w = 600;
  const h = 420;
  panelBox(ctx, x, y, w, h, null);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = victory ? COLORS.gold : COLORS.bad;
  ctx.font = "bold 54px Georgia, serif";
  ctx.fillText(victory ? "⚑ VICTORY" : "✕ DEFEAT", x + w / 2, y + 62);
  if (victory) {
    ctx.font = "44px system-ui, sans-serif";
    ctx.fillStyle = COLORS.gold;
    ctx.fillText("★".repeat(G.stars) + "☆".repeat(3 - G.stars), x + w / 2, y + 118);
  }
  ctx.fillStyle = COLORS.ink;
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText(G.mission.name + " — " + (G.mode === "skirmish" ? "skirmish" : DIFFICULTIES[G.difficulty].name), x + w / 2, y + 158);
  const rows = [
    ["Rounds fought", G.round + (victory ? " (par " + G.mission.par + ")" : "")],
    ["Heroes standing", livingHeroes(G).length + " / " + G.units.filter((u) => u.side === "hero").length],
    ["Enemies defeated", G.stats.kills + " / " + G.units.filter((u) => u.side === "enemy").length],
    ["Damage dealt", String(G.stats.damageDealt)],
  ];
  ctx.font = "15px system-ui, sans-serif";
  rows.forEach(([label, value], i) => {
    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(label, x + 150, y + 198 + i * 28);
    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(value, x + w - 150, y + 198 + i * 28);
    ctx.font = "15px system-ui, sans-serif";
  });
  const by = y + h - 72;
  if (victory && G.mode === "campaign" && G.missionIdx < MISSIONS.length - 1) {
    addButton(G, ctx, "next-mission", x + 36, by, 252, 48, "Next mission ▶", { accent: true, fontSize: 15 });
  } else if (victory && G.mode === "skirmish") {
    addButton(G, ctx, "skirmish", x + 36, by, 252, 48, "New skirmish ⚔", { accent: true, fontSize: 15 });
  } else {
    addButton(G, ctx, "replay", x + 36, by, 252, 48, victory ? "Replay mission" : "Try again", { accent: true, fontSize: 15 });
  }
  addButton(G, ctx, "replay", x + 304, by, 120, 48, "Replay", { fontSize: 14 });
  addButton(G, ctx, "menu", x + 440, by, 124, 48, "Menu", { fontSize: 14 });
}

export function drawHud(ctx, G) {
  G.buttons = [];
  drawTopBar(ctx, G);
  drawTurnStrip(ctx, G);
  drawUnitCard(ctx, G, PANEL.x, PANEL.y, PANEL.w);
  drawForecastBox(ctx, G, PANEL.x, PANEL.y + 156, PANEL.w);
  drawCommands(ctx, G, PANEL.x, PANEL.y + 286, PANEL.w);
  drawLog(ctx, G, PANEL.x, PANEL.y + 398, PANEL.w, PANEL.h - 398);
  drawFooter(ctx, G);
  drawBanner(ctx, G);
  if (G.screen === "menu") drawMenu(ctx, G);
  if (G.screen === "victory" || G.screen === "defeat") drawEndPanel(ctx, G);
}
