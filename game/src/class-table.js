// class-table.js — the 8 hero classes of the Thornbanner company.
// shape: the silhouette drawn for the class; letter: its badge on the token.

export const HERO_CLASSES = {
  bladewarden: { name: "Bladewarden", hero: "Mara Vane", letter: "B", shape: "sword", color: "#e8b64c", trim: "#8a5a17",
                 hp: 34, atk: 12, def: 3, acc: 6, eva: 8, move: 5, range: [1, 1], spd: 7,
                 abilities: ["cleave", "guard"], role: "Front-line duellist; cleaves packs, guards chokes." },
  longbow:     { name: "Longbow", hero: "Sef Arlowe", letter: "L", shape: "bow", color: "#7dd87d", trim: "#2f6b2f",
                 hp: 26, atk: 11, def: 1, acc: 10, eva: 12, move: 5, range: [2, 4], spd: 8,
                 abilities: ["volley", "pin"], role: "Hilltop artillery; volleys and roots chargers." },
  thornmage:   { name: "Thornmage", hero: "Ilya Sorrel", letter: "T", shape: "hat", color: "#b07fe8", trim: "#5b2f8a",
                 hp: 25, atk: 13, def: 1, acc: 8, eva: 10, move: 4, range: [1, 3], spd: 6,
                 abilities: ["nova", "bramble"], role: "Area thorn magic; roots brutes before they arrive." },
  shieldbearer:{ name: "Shieldbearer", hero: "Bram Hallow", letter: "S", shape: "shield", color: "#5aa7e8", trim: "#24507e",
                 hp: 42, atk: 9, def: 6, acc: 4, eva: 2, move: 4, range: [1, 1], spd: 4,
                 abilities: ["shieldwall"], role: "Walking wall; anchors bridges and fort gates." },
  spearlancer: { name: "Spearlancer", hero: "Tova Renn", letter: "P", shape: "spear", color: "#e87f4c", trim: "#8a3d17",
                 hp: 32, atk: 11, def: 2, acc: 7, eva: 10, move: 6, range: [1, 2], spd: 9,
                 abilities: ["charge", "impale"], role: "Fastest lance on the field; charges back lines." },
  nightknife:  { name: "Nightknife", hero: "Nyx Calder", letter: "N", shape: "hood", color: "#4ce0c3", trim: "#17685a",
                 hp: 27, atk: 12, def: 2, acc: 9, eva: 20, move: 6, range: [1, 1], spd: 10,
                 abilities: ["backstab", "veil"], role: "Flanker; devastating with a partner, gone in smoke." },
  warhammer:   { name: "Warhammer", hero: "Orin Flint", letter: "W", shape: "hammer", color: "#e85a7f", trim: "#7e2440",
                 hp: 38, atk: 13, def: 4, acc: 3, eva: 3, move: 4, range: [1, 1], spd: 5,
                 abilities: ["earthshake"], role: "Slow thunder; stuns whole knots of enemies." },
  bannerbearer:{ name: "Bannerbearer", hero: "Alba Marrow", letter: "A", shape: "banner", color: "#f2e38a", trim: "#8a7a24",
                 hp: 29, atk: 9, def: 2, acc: 6, eva: 8, move: 5, range: [1, 2], spd: 7,
                 abilities: ["rally", "mend"], role: "Heart of the company; rallies and mends the line." },
};

export const HERO_CLASS_COUNT = Object.keys(HERO_CLASSES).length;
export const HERO_CLASS_KEYS = Object.keys(HERO_CLASSES);
