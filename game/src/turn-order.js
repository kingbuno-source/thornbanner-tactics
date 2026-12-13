// turn-order.js — initiative: every living unit activates once per round,
// fastest first; heroes win ties so the player opens most rounds.

export function buildInitiative(units) {
  return units
    .filter((u) => u.alive)
    .sort((a, b) => (b.spd - a.spd) || (a.side === b.side ? a.id - b.id : a.side === "hero" ? -1 : 1))
    .map((u) => u.id);
}

export function unitById(units, id) {
  return units.find((u) => u.id === id) || null;
}

// The next `count` activations from the queue pointer, wrapping into a
// fresh round preview when the current round runs out.
export function upcomingActivations(units, queue, pointer, count) {
  const out = [];
  let q = queue;
  let p = pointer;
  let guard = 0;
  while (out.length < count && guard++ < 8) {
    while (p < q.length && out.length < count) {
      const unit = unitById(units, q[p]);
      if (unit && unit.alive) out.push(unit);
      p++;
    }
    if (out.length < count) {
      q = buildInitiative(units);
      p = 0;
      if (!q.length) break;
    }
  }
  return out;
}
