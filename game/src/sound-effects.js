// sound-effects.js — tiny WebAudio bleeps, synthesised, no audio files.
// The context is only created after a user gesture, and M mutes everything.

let audioCtx = null;

export function unlockAudio() {
  if (audioCtx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  } catch (err) {
    audioCtx = null;
  }
}

const TONES = {
  select: [660, 0.05, "sine"],
  move: [330, 0.07, "triangle"],
  hit: [180, 0.1, "square"],
  crit: [120, 0.16, "sawtooth"],
  miss: [520, 0.08, "sine"],
  down: [90, 0.28, "sawtooth"],
  ability: [880, 0.12, "triangle"],
  heal: [740, 0.14, "sine"],
  win: [784, 0.35, "triangle"],
  lose: [147, 0.45, "sine"],
};

export function playSound(G, name) {
  if (!audioCtx || (G && G.muted)) return;
  const tone = TONES[name];
  if (!tone) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = tone[2];
    osc.frequency.value = tone[0];
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + tone[1]);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + tone[1]);
  } catch (err) {
    // Sound is decoration; never let it break a battle.
  }
}
