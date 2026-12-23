// Kart physics and rival brains. A kart is a velocity vector plus a heading:
// grip pulls the velocity toward where the nose points, and drifting loosens
// that pull so the kart slides — hold the slide, earn a boost, release to fire it.

import { AI_TUNE, PLAYER_TUNE, RACERS, ROAD_HALF } from './config.js';
import { SAMPLES, isOnRoad, nearestOnTrack, sampleDelta, trackPoint } from './track.js';

export function makeKart(index) {
  const r = RACERS[index];
  return {
    index, name: r.name, short: r.short, paint: r.paint, trim: r.trim, helmet: r.helmet,
    skill: r.skill, aggression: r.aggression, isPlayer: index === 0,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    sample: 0, lateral: 0, progress: 0, lap: 1, position: index + 1,
    drifting: false, driftCharge: 0, driftDir: 0,
    boostTime: 0, spinTime: 0, shieldTime: 0, invulnTime: 0,
    item: null, roulette: 0, finished: false, finishTime: 0, bestLap: 0, lapStart: 0,
    laneBias: (index % 3 - 1) * 34, wobble: index * 1.7, aiItemTimer: 4 + index * 2.3,
    offroad: false, wheelSpin: 0,
  };
}

/** Place the field on the start grid: two columns behind the line, player in row three. */
export function placeOnGrid(karts, startIndex) {
  const slots = [2, 0, 1, 3, 4, 5, 6, 7]; // grid slot per kart index; player starts 5th
  for (const kart of karts) {
    const slot = slots[kart.index];
    const row = Math.floor(slot / 2), col = slot % 2;
    const back = 58 + row * 98;
    const sample = startIndex - Math.round(back / 11);
    const p = trackPoint(sample, col === 0 ? -52 : 52);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.vx = 0; kart.vy = 0; kart.speed = 0;
    kart.sample = ((sample % SAMPLES) + SAMPLES) % SAMPLES;
    kart.progress = -back / 11; // samples behind the line
    kart.lap = 1; kart.position = slot + 1;
    kart.drifting = false; kart.driftCharge = 0; kart.boostTime = 0;
    kart.spinTime = 0; kart.shieldTime = 0; kart.invulnTime = 0;
    kart.item = null; kart.roulette = 0; kart.finished = false; kart.finishTime = 0;
    kart.bestLap = 0; kart.lapStart = 0;
  }
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/**
 * Advance one kart. `control` is { throttle, brake, steer (-1..1), drift }.
 * Returns events the caller may announce: 'driftBoost', 'offroad' transitions are
 * read from kart.offroad directly.
 */
export function stepKart(kart, control, dt, racing) {
  const tune = kart.isPlayer ? PLAYER_TUNE : null;
  const topBase = kart.isPlayer ? tune.topSpeed : AI_TUNE.topSpeed * kart.skill;
  const near = nearestOnTrack(kart.x, kart.y, kart.sample);
  kart.lateral = near.lateral;
  kart.offroad = !isOnRoad(kart.x, kart.y, near);
  if (racing) {
    const delta = sampleDelta(kart.sample, near.index);
    if (Math.abs(delta) <= 40) kart.progress += delta;
  }
  kart.sample = near.index;

  const forwardX = Math.cos(kart.angle), forwardY = Math.sin(kart.angle);
  let forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;
  kart.speed = forwardSpeed;

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += dt * 11 * (kart.spinTime > 0.25 ? 1 : kart.spinTime * 4);
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    kart.x += kart.vx * dt; kart.y += kart.vy * dt;
    kart.drifting = false; kart.driftCharge = 0;
    return null;
  }
  kart.invulnTime = Math.max(0, kart.invulnTime - dt);
  kart.shieldTime = Math.max(0, kart.shieldTime - dt);
  kart.boostTime = Math.max(0, kart.boostTime - dt);

  const boosting = kart.boostTime > 0;
  let top = boosting ? PLAYER_TUNE.boostSpeed : topBase;
  if (kart.offroad && !boosting) top = Math.min(top, PLAYER_TUNE.offroadSpeed);

  // Steering only bites while rolling; drifting sharpens it and charges a boost.
  const roll = Math.max(-1, Math.min(1, forwardSpeed / 190));
  const totalSpeed = Math.hypot(kart.vx, kart.vy);
  const wantDrift = control.drift && Math.abs(control.steer) > 0.15 && totalSpeed > 235 && racing;
  let event = null;
  if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(control.steer); kart.driftCharge = 0; }
  if (kart.drifting) {
    if (!control.drift || totalSpeed < 150) {
      if (kart.driftCharge >= 0.85) { kart.boostTime = Math.max(kart.boostTime, 0.85); event = 'driftBoost'; }
      else if (kart.driftCharge >= 0.42) { kart.boostTime = Math.max(kart.boostTime, 0.45); event = 'driftBoost'; }
      kart.drifting = false; kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(1.2, kart.driftCharge + dt * (0.55 + Math.abs(control.steer) * 0.45));
    }
  }
  const steerRate = kart.drifting ? PLAYER_TUNE.driftSteerRate : (kart.isPlayer ? tune.steerRate : AI_TUNE.steerRate);
  kart.angle += control.steer * steerRate * roll * dt * (kart.drifting ? 1 : 0.92);

  const accel = kart.isPlayer ? tune.accel : AI_TUNE.accel;
  if (!racing) {
    kart.vx *= Math.pow(0.02, dt); kart.vy *= Math.pow(0.02, dt);
  } else if (control.throttle > 0) {
    const push = accel * control.throttle * (forwardSpeed < top ? 1 : 0.12);
    kart.vx += Math.cos(kart.angle) * push * dt;
    kart.vy += Math.sin(kart.angle) * push * dt;
  }
  if (racing && control.brake > 0) {
    if (forwardSpeed > 24) {
      kart.vx -= Math.cos(kart.angle) * PLAYER_TUNE.brake * dt;
      kart.vy -= Math.sin(kart.angle) * PLAYER_TUNE.brake * dt;
    } else if (forwardSpeed > -PLAYER_TUNE.reverseMax) {
      kart.vx -= Math.cos(kart.angle) * 260 * dt;
      kart.vy -= Math.sin(kart.angle) * 260 * dt;
    }
  }
  if (boosting && racing) {
    kart.vx += Math.cos(kart.angle) * 560 * dt;
    kart.vy += Math.sin(kart.angle) * 560 * dt;
  }
  if (kart.drifting && racing && totalSpeed > 1) {
    // The engine keeps pulling along the slide, so a held drift stays fast.
    kart.vx += (kart.vx / totalSpeed) * 215 * dt;
    kart.vy += (kart.vy / totalSpeed) * 215 * dt;
  }

  // Grip: bleed sideways velocity. Drift keeps the slide; grass kills momentum.
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  const fSpeed = kart.vx * fx + kart.vy * fy;
  const sideX = kart.vx - fx * fSpeed, sideY = kart.vy - fy * fSpeed;
  const grip = kart.drifting ? PLAYER_TUNE.driftGrip : (kart.isPlayer ? tune.grip : AI_TUNE.grip);
  const sideKeep = Math.exp(-grip * dt);
  let newForward = fSpeed;
  const dragRate = kart.offroad ? 1.15 : PLAYER_TUNE.drag * 0.28;
  newForward -= newForward * dragRate * dt * (Math.abs(newForward) > top ? 3.2 : 0.35);
  if (newForward > top + 130) newForward = top + 130;
  kart.vx = fx * newForward + sideX * sideKeep;
  kart.vy = fy * newForward + sideY * sideKeep;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += (newForward / 16) * dt;
  kart.speed = newForward;
  return event;
}

/** Rival brain: chase a point up the centreline, brake for bends, rubber-band gently. */
export function aiControl(kart, player, time) {
  const gap = player.progress - kart.progress; // samples the player is ahead
  const rubber = Math.max(-0.055, Math.min(0.075, gap * 0.00016));
  const look = Math.round((AI_TUNE.lookAhead + Math.max(0, kart.speed) * 0.42) / 11);
  const sway = Math.sin(time * 0.45 + kart.wobble) * 26;
  const lane = Math.max(-ROAD_HALF + 34, Math.min(ROAD_HALF - 34, kart.laneBias + sway));
  const target = trackPoint(kart.sample + look, lane);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = wrapAngle(want - kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.1));
  const bend = trackPoint(kart.sample + 26, 0).bend;
  const cornerSpeed = 505 - Math.min(265, bend * 300);
  const desired = Math.min(AI_TUNE.topSpeed * (kart.skill + rubber), cornerSpeed * (0.94 + kart.skill * 0.1));
  const throttle = kart.speed < desired ? 1 : 0.25;
  const brake = kart.speed > desired + 95 ? 1 : 0;
  const drift = Math.abs(diff) > 0.62 && kart.speed > 300;
  return { throttle, brake, steer, drift };
}

/** Soft body contact: karts shove each other apart and trade a little speed. */
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 52 * 52 || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (52 - d) / 2;
      const ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= ux * impulse; a.vy -= uy * impulse;
        b.vx += ux * impulse; b.vy += uy * impulse;
      }
    }
  }
}

/** A hit spins a kart exactly once — unless a bubble shield eats it. */
export function hitKart(kart) {
  if (kart.invulnTime > 0 || kart.spinTime > 0 || kart.finished) return 'ignored';
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    kart.invulnTime = 1.2;
    return 'blocked';
  }
  kart.spinTime = 1.15;
  kart.invulnTime = 2.2;
  kart.boostTime = 0;
  return 'spun';
}
