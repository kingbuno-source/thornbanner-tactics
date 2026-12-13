// ability-table.js — all 14 hero abilities. target: self | ally | enemy | tile.
// shape: single | cross (radius 1 plus) | block (3x3) | ring (adjacent) | aura2.
// dmg is an offset from the caster's ATK; heal is flat HP restored.

export const ABILITIES = {
  cleave:     { name: "Whirlwind Cleave", icon: "◐", target: "self", shape: "ring", range: [0, 0], dmg: -1, hit: 92, cooldown: 3,
                blurb: "Strike every adjacent enemy for ATK-1." },
  guard:      { name: "Riposte Guard", icon: "▣", target: "self", shape: "single", range: [0, 0], dmg: 0, hit: 100, cooldown: 3,
                blurb: "Shielded 2 turns (+3 DEF, counters hit harder). Heal 3." },
  volley:     { name: "Arrow Volley", icon: "☄", target: "tile", shape: "block", range: [2, 4], dmg: -3, hit: 82, cooldown: 3,
                blurb: "Rain arrows on a 3x3 area at range 2-4 for ATK-3." },
  pin:        { name: "Pinning Shot", icon: "➤", target: "enemy", shape: "single", range: [2, 4], dmg: -4, hit: 88, cooldown: 3, status: "rooted", statusTurns: 2,
                blurb: "ATK-4 and Rooted 2 turns: the target cannot move." },
  nova:       { name: "Thorn Nova", icon: "✦", target: "tile", shape: "cross", range: [1, 3], dmg: -2, hit: 90, cooldown: 3,
                blurb: "Thorns burst in a cross at range 1-3 for ATK-2." },
  bramble:    { name: "Bramble Root", icon: "♣", target: "enemy", shape: "single", range: [1, 3], dmg: -4, hit: 90, cooldown: 3, status: "rooted", statusTurns: 2,
                blurb: "ATK-4 and Rooted 2 turns: vines pin the target down." },
  shieldwall: { name: "Shield Wall", icon: "▦", target: "self", shape: "ring", range: [0, 0], dmg: 0, hit: 100, cooldown: 4,
                blurb: "You and adjacent allies gain Shielded 2 turns (+3 DEF)." },
  charge:     { name: "Lancer Charge", icon: "♞", target: "enemy", shape: "single", range: [2, 4], dmg: 4, hit: 90, cooldown: 3,
                blurb: "Gallop to an enemy 2-4 away and strike for ATK+4." },
  impale:     { name: "Impale", icon: "†", target: "enemy", shape: "line", range: [1, 1], dmg: 1, hit: 90, cooldown: 3,
                blurb: "ATK+1 to an adjacent enemy and the foe directly behind it." },
  backstab:   { name: "Backstab", icon: "✕", target: "enemy", shape: "single", range: [1, 1], dmg: 2, hit: 94, cooldown: 2,
                blurb: "ATK+2, or ATK+7 if an ally also threatens the target." },
  veil:       { name: "Smoke Veil", icon: "☁", target: "self", shape: "ring", range: [0, 0], dmg: 0, hit: 100, cooldown: 4,
                blurb: "You and adjacent allies gain Veiled 2 turns (+35 dodge)." },
  earthshake: { name: "Earthshaker", icon: "⚒", target: "self", shape: "ring", range: [0, 0], dmg: -2, hit: 88, cooldown: 4, status: "stunned", statusTurns: 1,
                blurb: "ATK-2 to adjacent enemies and Stun them 1 turn." },
  rally:      { name: "Banner Rally", icon: "⚑", target: "self", shape: "aura2", range: [0, 0], dmg: 0, hit: 100, cooldown: 4,
                blurb: "Allies within 2 gain Rallied 2 turns (+3 ATK)." },
  mend:       { name: "Field Mend", icon: "✚", target: "ally", shape: "single", range: [0, 3], dmg: 0, heal: 13, hit: 100, cooldown: 2,
                blurb: "Restore 13 HP to an ally at range 0-3." },
};

export const ABILITY_COUNT = Object.keys(ABILITIES).length;

// Tiles an ability shape covers, centred on (cx, cy).
export function shapeTiles(shape, cx, cy) {
  const out = [];
  if (shape === "single") out.push({ x: cx, y: cy });
  else if (shape === "cross") {
    out.push({ x: cx, y: cy }, { x: cx + 1, y: cy }, { x: cx - 1, y: cy }, { x: cx, y: cy + 1 }, { x: cx, y: cy - 1 });
  } else if (shape === "block") {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.push({ x: cx + dx, y: cy + dy });
  } else if (shape === "ring") {
    out.push({ x: cx + 1, y: cy }, { x: cx - 1, y: cy }, { x: cx, y: cy + 1 }, { x: cx, y: cy - 1 });
  } else if (shape === "aura2") {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= 2) out.push({ x: cx + dx, y: cy + dy });
    }
  } else if (shape === "line") out.push({ x: cx, y: cy });
  return out;
}
