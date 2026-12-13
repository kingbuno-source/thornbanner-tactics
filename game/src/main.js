// main.js — boot, render loop, move-animation stepping, persistence of
// unlocks/difficulty, and the ?shot= staging hook for screenshots.

import { createGame, startMission, finishMoveAnimation } from "./battle-state.js";
import { drawBoard } from "./render-board.js";
import { drawUnits } from "./render-units.js";
import { drawHud } from "./render-hud.js";
import { attachInput, clickTile, updateHover } from "./input-controls.js";
import { stageShot } from "./shot-staging.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const G = createGame();

function loadPersisted() {
  try {
    const raw = window.localStorage.getItem("thornbanner-tactics");
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.unlocked >= 1 && saved.unlocked <= 6) G.unlocked = saved.unlocked;
    if (["story", "normal", "hard"].includes(saved.difficulty)) G.difficulty = saved.difficulty;
    G.muted = !!saved.muted;
  } catch (err) {
    // Storage may be unavailable; the game plays fine without it.
  }
}

G.onPersist = () => {
  try {
    window.localStorage.setItem("thornbanner-tactics", JSON.stringify({
      unlocked: G.unlocked, difficulty: G.difficulty, muted: G.muted,
    }));
  } catch (err) {
    // Ignore: persistence is a nicety, never a requirement.
  }
};

loadPersisted();
attachInput(canvas, G);

const params = new URLSearchParams(window.location.search);
const shot = Number(params.get("shot") || 0);
if (shot >= 1 && shot <= 4) {
  stageShot(G, shot);
} else {
  // The menu sits over a live mission-1 board, never an empty screen.
  startMission(G, 0, "campaign");
  G.screen = "menu";
  G.busy = false;
}

function frame(now) {
  if (!G.frozen) G.time = now;
  if (G.anim && !G.frozen) {
    const totalMs = G.anim.perTile * (G.anim.path.length - 1);
    if (G.time - G.anim.started >= totalMs) finishMoveAnimation(G);
  }
  G.floaters = G.floaters.filter((f) => G.frozen || G.time - f.born <= f.life);
  ctx.fillStyle = "#14100c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const geo = drawBoard(ctx, G);
  drawUnits(ctx, G, geo);
  drawHud(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook: lets the headless play-test drive real game functions.
window.__thornbanner = { G, startMission, clickTile, updateHover };
