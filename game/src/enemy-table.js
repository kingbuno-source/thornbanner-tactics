// enemy-table.js — the 9 enemy kinds the Thorn Tyrant throws at you.

export const ENEMY_KINDS = {
  thorn_hound:  { name: "Thorn Hound", letter: "h", shape: "beast", color: "#c96a4a", trim: "#6e2f1a",
                  hp: 20, atk: 9, def: 1, acc: 5, eva: 16, move: 6, range: [1, 1], spd: 9, abilities: [],
                  role: "Fast pack hunter; worries your archers." },
  mire_archer:  { name: "Mire Archer", letter: "a", shape: "bow", color: "#8a9a4a", trim: "#46521f",
                  hp: 21, atk: 10, def: 1, acc: 8, eva: 10, move: 4, range: [2, 4], spd: 6, abilities: ["pin"],
                  role: "Shoots from the reeds and pins your advance." },
  rust_raider:  { name: "Rust Raider", letter: "r", shape: "sword", color: "#b0563a", trim: "#5e2716",
                  hp: 28, atk: 11, def: 2, acc: 5, eva: 8, move: 5, range: [1, 1], spd: 7, abilities: [],
                  role: "Honest steel, dishonest intentions." },
  stone_brute:  { name: "Stone Brute", letter: "b", shape: "hammer", color: "#8d8578", trim: "#4a443a",
                  hp: 44, atk: 13, def: 5, acc: 2, eva: 0, move: 3, range: [1, 1], spd: 3, abilities: ["earthshake"],
                  role: "A wall that hits back. Root it or flank it." },
  hex_acolyte:  { name: "Hex Acolyte", letter: "x", shape: "hat", color: "#7a4a9e", trim: "#3d1f57",
                  hp: 22, atk: 11, def: 1, acc: 7, eva: 9, move: 4, range: [1, 3], spd: 6, abilities: ["bramble", "mend"],
                  role: "Roots your heroes and mends its own brutes." },
  pike_revenant:{ name: "Pike Revenant", letter: "p", shape: "spear", color: "#6a8a9e", trim: "#31454f",
                  hp: 30, atk: 11, def: 3, acc: 6, eva: 6, move: 5, range: [1, 2], spd: 6, abilities: ["impale"],
                  role: "Dead spearman; strikes over its allies' heads." },
  wolf_rider:   { name: "Wolf Rider", letter: "w", shape: "beast", color: "#a8843a", trim: "#59430f",
                  hp: 26, atk: 11, def: 2, acc: 6, eva: 14, move: 7, range: [1, 1], spd: 10, abilities: ["charge"],
                  role: "Circles wide and charges your softest hero." },
  siege_golem:  { name: "Siege Golem", letter: "g", shape: "shield", color: "#5e6a72", trim: "#2c343a",
                  hp: 52, atk: 14, def: 7, acc: 1, eva: 0, move: 3, range: [1, 1], spd: 2, abilities: ["earthshake"],
                  role: "Fort-breaker. Bring thorns, hammers and patience." },
  thorn_tyrant: { name: "Ghorza, Thorn Tyrant", letter: "★", shape: "crown", color: "#d63f6a", trim: "#6e1230",
                  hp: 78, atk: 15, def: 5, acc: 8, eva: 8, move: 5, range: [1, 3], spd: 8, abilities: ["nova", "rally"], boss: true,
                  role: "The boss of the Throne of Thorns. End him, end the war." },
};

export const ENEMY_KIND_COUNT = Object.keys(ENEMY_KINDS).length;
export const ENEMY_KIND_KEYS = Object.keys(ENEMY_KINDS);
