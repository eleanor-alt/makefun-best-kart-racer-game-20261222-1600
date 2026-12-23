// Item crates, boost pads, dropped peels and homing fireflies.
// Crates sit in rows across the road so grabbing one is a racing-line decision.

import { ITEMS } from './config.js';
import { trackPoint } from './track.js';

// Rows of crates at these lap fractions; each row spans the road.
const CRATE_ROWS = [0.10, 0.30, 0.47, 0.66, 0.86];
const CRATE_LANES = [-62, 0, 62];
// Chevron boost pads on the exits of slow corners, rewarding a tidy line.
const BOOST_PADS = [
  { at: 0.205, lane: 30 }, { at: 0.415, lane: -25 }, { at: 0.565, lane: 20 },
  { at: 0.755, lane: -30 }, { at: 0.955, lane: 0 },
];

export function makeCrates() {
  const crates = [];
  for (const at of CRATE_ROWS) {
    for (const lane of CRATE_LANES) {
      const p = trackPoint(at * 720, lane);
      crates.push({ x: p.x, y: p.y, angle: p.angle, active: true, respawn: 0, bob: Math.random() * 6.28 });
    }
  }
  return crates;
}

export function makeBoostPads() {
  return BOOST_PADS.map(({ at, lane }) => {
    const p = trackPoint(at * 720, lane);
    return { x: p.x, y: p.y, angle: p.angle };
  });
}

/**
 * The item roulette: trailing racers draw stronger comebacks.
 * position 1 mostly gets defence; last place often gets the firefly.
 */
export function rollItem(position, fieldSize) {
  const behind = (position - 1) / Math.max(1, fieldSize - 1); // 0 leading … 1 last
  const weights = [
    0.34 + behind * 0.10,        // comet boost
    0.34 - behind * 0.16,        // bubble shield
    0.20 - behind * 0.04,        // slick peel
    0.12 + behind * 0.42,        // homing firefly
  ];
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < ITEMS.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return ITEMS[i];
  }
  return ITEMS[0];
}

export function dropPeel(kart) {
  return {
    x: kart.x - Math.cos(kart.angle) * 46,
    y: kart.y - Math.sin(kart.angle) * 46,
    owner: kart, age: 0, spin: Math.random() * 6.28,
  };
}

export function launchFirefly(kart, target) {
  return {
    x: kart.x + Math.cos(kart.angle) * 40,
    y: kart.y + Math.sin(kart.angle) * 40,
    vx: Math.cos(kart.angle) * 420,
    vy: Math.sin(kart.angle) * 420,
    owner: kart, target, age: 0,
  };
}

/** Steer a firefly toward its target with a limited turn rate, so a sharp corner can shake it. */
export function stepFirefly(fly, dt) {
  fly.age += dt;
  if (fly.target && !fly.target.finished) {
    const want = Math.atan2(fly.target.y - fly.y, fly.target.x - fly.x);
    let turn = want - Math.atan2(fly.vy, fly.vx);
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const maxTurn = 2.6 * dt;
    const applied = Math.max(-maxTurn, Math.min(maxTurn, turn));
    const speed = Math.min(760, Math.hypot(fly.vx, fly.vy) + 520 * dt);
    const heading = Math.atan2(fly.vy, fly.vx) + applied;
    fly.vx = Math.cos(heading) * speed;
    fly.vy = Math.sin(heading) * speed;
  }
  fly.x += fly.vx * dt;
  fly.y += fly.vy * dt;
  return fly.age > 7; // true when it fizzles out
}
