// Coral Cove Kart Clash — race director. Owns the state machine
// (title → countdown → racing → results), laps, positions, items in flight,
// particles, and the fixed-step loop. Drawing lives in render.js/screens.js.

import { BEST_KEY, ITEMS, STAGE, TOTAL_LAPS } from './config.js';
import { START_INDEX, SAMPLES, trackPoint } from './track.js';
import { aiControl, collideKarts, hitKart, makeKart, placeOnGrid, stepKart } from './karts.js';
import { dropPeel, launchFirefly, makeBoostPads, makeCrates, rollItem, stepFirefly } from './items.js';
import { Input } from './input.js';
import { KartAudio } from './audio.js';
import { drawHud, drawWorld } from './render.js';
import { drawCountdown, drawPause, drawResults, drawTitle } from './screens.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input(canvas);
const audio = new KartAudio();

const state = {
  phase: 'title', // title | countdown | racing | paused | results
  time: 0,
  raceTime: 0,
  countdown: 0,
  lastCount: 4,
  karts: Array.from({ length: 8 }, (_, i) => makeKart(i)),
  crates: makeCrates(),
  pads: makeBoostPads(),
  peels: [],
  fireflies: [],
  particles: [],
  cam: { x: 0, y: 0 },
  announce: null,
  toast: null,
  items: ITEMS,
  best: '',
  shake: 0,
};
try { state.best = localStorage.getItem(BEST_KEY) || ''; } catch { state.best = ''; }

function announce(text, colour = '#ffd60a', seconds = 1.6) {
  state.announce = { text, colour, until: state.time + seconds };
}
function toast(text, seconds = 2.4) {
  state.toast = { text, until: state.time + seconds };
}
function say(text) { statusEl.textContent = text; }

function resetRace() {
  placeOnGrid(state.karts, START_INDEX);
  state.crates = makeCrates();
  state.peels = [];
  state.fireflies = [];
  state.particles = [];
  state.raceTime = 0;
  state.announce = null;
  state.toast = null;
  const player = state.karts[0];
  state.cam.x = player.x;
  state.cam.y = player.y - 40;
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.lastCount = 4;
  audio.ensure();
  say('On the grid. Countdown starting.');
}

function spawnParticles(x, y, colour, count, speed = 130, size = 7, life = 0.7) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      colour, size: size * (0.5 + Math.random()), life: life * (0.6 + Math.random() * 0.7),
      maxLife: life,
    });
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

function kartAheadOf(kart) {
  let best = null;
  for (const other of state.karts) {
    if (other === kart || other.finished) continue;
    const gap = other.progress - kart.progress;
    if (gap > 0 && (!best || gap < best.progress - kart.progress)) best = other;
  }
  return best;
}

function useItem(kart) {
  if (!kart.item || kart.spinTime > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item.id === 'comet') {
    kart.boostTime = Math.max(kart.boostTime, 1.7);
    spawnParticles(kart.x, kart.y, '#ffd60a', 22, 190, 8, 0.8);
    if (kart.isPlayer) { audio.boost(); toast('☄ Comet Boost!'); }
  } else if (item.id === 'bubble') {
    kart.shieldTime = 9;
    if (kart.isPlayer) { audio.pop(); toast('◯ Bubble Shield up — one hit blocked'); }
  } else if (item.id === 'peel') {
    state.peels.push(dropPeel(kart));
    if (kart.isPlayer) toast('🍌 Slick Peel dropped behind you');
  } else if (item.id === 'firefly') {
    const target = kartAheadOf(kart);
    if (target) {
      state.fireflies.push(launchFirefly(kart, target));
      if (kart.isPlayer) { audio.firefly(); toast(`✦ Firefly hunting ${target.name}!`); }
    } else {
      kart.boostTime = Math.max(kart.boostTime, 1.1); // leading: it becomes a boost
      if (kart.isPlayer) toast('✦ No one ahead — firefly becomes a boost!');
    }
  }
}

function applyHit(victim, cause) {
  const result = hitKart(victim);
  if (result === 'blocked') {
    spawnParticles(victim.x, victim.y, '#4cc9f0', 20, 170, 7, 0.7);
    if (victim.isPlayer) { audio.pop(); toast('◯ Bubble popped — hit blocked!'); }
  } else if (result === 'spun') {
    spawnParticles(victim.x, victim.y, '#ffd60a', 18, 150, 7, 0.8);
    if (victim.isPlayer) {
      audio.spin();
      state.shake = 0.45;
      toast(cause === 'peel' ? '🍌 You hit a Slick Peel!' : '✦ A firefly got you!');
      say('You spun out!');
    }
  }
  return result;
}

function updatePositions() {
  const order = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.position = i + 1; });
}

function checkLapAndFinish(kart) {
  const lapFloat = kart.progress / SAMPLES;
  const newLap = Math.max(1, Math.floor(lapFloat) + 1);
  if (newLap > kart.lap && !kart.finished) {
    const lapTime = state.raceTime - kart.lapStart;
    if (kart.lap >= 1 && lapTime > 8 && (!kart.bestLap || lapTime < kart.bestLap)) kart.bestLap = lapTime;
    kart.lapStart = state.raceTime;
    kart.lap = newLap;
    if (kart.isPlayer) {
      if (newLap === TOTAL_LAPS) { announce('FINAL LAP!', '#ff5964', 2); audio.lap(); say('Final lap!'); }
      else if (newLap <= TOTAL_LAPS) { announce(`LAP ${newLap}`, '#8affc1', 1.5); audio.lap(); }
    }
  }
  if (!kart.finished && kart.progress >= TOTAL_LAPS * SAMPLES) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    spawnParticles(kart.x, kart.y, '#ffd60a', 34, 240, 8, 1.1);
    spawnParticles(kart.x, kart.y, kart.paint, 24, 200, 8, 1.1);
    if (kart.isPlayer) finishRace();
  }
}

function finishRace() {
  updatePositions();
  state.phase = 'results';
  audio.fanfare();
  const player = state.karts[0];
  announce(player.position === 1 ? '🏆 YOU WIN!' : '🏁 FINISH!', '#ffd60a', 3);
  say(`Finished in position ${player.position} of 8.`);
  const label = `P${player.position} · ${player.finishTime.toFixed(1)}s`;
  if (!state.best || player.position < Number(state.best[1] || 9)) {
    state.best = label;
    try { localStorage.setItem(BEST_KEY, label); } catch { /* private mode */ }
  }
}

function resetPlayerToTrack() {
  const player = state.karts[0];
  const p = trackPoint(player.sample, 0);
  player.x = p.x; player.y = p.y; player.angle = p.angle;
  player.vx = 0; player.vy = 0; player.spinTime = 0;
  toast('Back on the racing line');
}

function stepRace(dt) {
  state.raceTime += dt;
  const player = state.karts[0];

  if (input.take(' ', 'e')) useItem(player);
  if (input.take('r')) resetPlayerToTrack();

  for (const kart of state.karts) {
    const control = kart.isPlayer
      ? input.drivingControl()
      : aiControl(kart, player, state.time);
    const event = stepKart(kart, control, dt, true);
    if (event === 'driftBoost' && kart.isPlayer) {
      audio.boost();
      toast('💨 Drift boost!');
      spawnParticles(kart.x, kart.y, '#4cc9f0', 14, 150, 7, 0.6);
    }
    if (kart.drifting && Math.random() < 0.75) {
      spawnParticles(
        kart.x - Math.cos(kart.angle) * 30, kart.y - Math.sin(kart.angle) * 30,
        kart.driftCharge >= 0.85 ? '#ffd60a' : kart.driftCharge >= 0.42 ? '#fb8500' : '#e8fbff',
        2, 46, 8, 0.55,
      );
    }
    if (kart.boostTime > 0 && Math.random() < 0.8) {
      spawnParticles(kart.x - Math.cos(kart.angle) * 42, kart.y - Math.sin(kart.angle) * 42,
        '#ffb703', 2, 60, 7, 0.45);
    }
    checkLapAndFinish(kart);
  }
  collideKarts(state.karts);

  // Rival item brains: they draw from crates too and use what they get.
  for (const kart of state.karts) {
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.roulette <= 0) {
        kart.item = rollItem(kart.position, state.karts.length);
        if (kart.isPlayer) {
          audio.pickup();
          toast(`${kart.item.icon} ${kart.item.name} — ${kart.item.blurb} [SPACE]`);
        }
      }
    }
    if (!kart.isPlayer && kart.item) {
      kart.aiItemTimer -= dt;
      if (kart.aiItemTimer <= 0) {
        useItem(kart);
        kart.aiItemTimer = 5 + Math.random() * 7 - kart.aggression * 2;
      }
    }
  }

  // Crates.
  for (const crate of state.crates) {
    if (!crate.active) {
      crate.respawn -= dt;
      if (crate.respawn <= 0) crate.active = true;
      continue;
    }
    for (const kart of state.karts) {
      if (kart.item || kart.roulette > 0 || kart.finished) continue;
      const dx = kart.x - crate.x, dy = kart.y - crate.y;
      if (dx * dx + dy * dy < 52 * 52) {
        crate.active = false;
        crate.respawn = 6;
        kart.roulette = 0.75;
        spawnParticles(crate.x, crate.y, '#ffb703', 16, 160, 7, 0.7);
        if (kart.isPlayer) audio.pickup();
        break;
      }
    }
  }

  // Boost pads.
  for (const pad of state.pads) {
    for (const kart of state.karts) {
      const dx = kart.x - pad.x, dy = kart.y - pad.y;
      if (dx * dx + dy * dy < 58 * 58 && kart.boostTime < 0.35) {
        kart.boostTime = Math.max(kart.boostTime, 0.8);
        if (kart.isPlayer) audio.boost();
      }
    }
  }

  // Peels.
  state.peels = state.peels.filter((peel) => {
    peel.age += dt;
    if (peel.age > 26) return false;
    for (const kart of state.karts) {
      if (kart === peel.owner && peel.age < 1.6) continue;
      const dx = kart.x - peel.x, dy = kart.y - peel.y;
      if (dx * dx + dy * dy < 40 * 40) {
        applyHit(kart, 'peel');
        return false;
      }
    }
    return true;
  });

  // Fireflies.
  state.fireflies = state.fireflies.filter((fly) => {
    if (stepFirefly(fly, dt)) return false;
    if (Math.random() < 0.85) spawnParticles(fly.x, fly.y, '#b8f135', 1, 24, 5, 0.5);
    for (const kart of state.karts) {
      if (kart === fly.owner) continue;
      const dx = kart.x - fly.x, dy = kart.y - fly.y;
      if (dx * dx + dy * dy < 44 * 44) {
        applyHit(kart, 'firefly');
        return false;
      }
    }
    return true;
  });

  updatePositions();
}

function stepParticles(dt) {
  state.particles = state.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.12, dt);
    p.vy *= Math.pow(0.12, dt);
    return p.life > 0;
  });
}

function updateCamera(dt) {
  const player = state.karts[0];
  const lead = 0.32;
  const tx = player.x + player.vx * lead;
  const ty = player.y + player.vy * lead - 26;
  const ease = 1 - Math.exp(-4.2 * dt);
  state.cam.x += (tx - state.cam.x) * ease;
  state.cam.y += (ty - state.cam.y) * ease;
  state.shake = Math.max(0, state.shake - dt);
}

function step(dt) {
  state.time += dt;
  if (input.take('m')) {
    audio.ensure();
    toast(audio.toggleMute() ? '🔇 Sound off' : '🔊 Sound on');
  }

  if (state.phase === 'title') {
    if (input.take('enter', ' ', 'click')) startCountdown();
    // Slow orbit over the grid behind the title.
    const p = trackPoint(START_INDEX - 6, 0);
    state.cam.x = p.x + Math.sin(state.time * 0.16) * 130;
    state.cam.y = p.y - 90 + Math.cos(state.time * 0.13) * 46;
  } else if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown - 0.6);
    if (n !== state.lastCount && n >= 1 && n <= 3) { state.lastCount = n; audio.countBeep(false); }
    for (const kart of state.karts) stepKart(kart, { throttle: 0, brake: 1, steer: 0, drift: false }, dt, false);
    updateCamera(dt);
    if (state.countdown <= 0) {
      state.phase = 'racing';
      state.raceTime = 0;
      for (const kart of state.karts) kart.lapStart = 0;
      announce('GO! 🏁', '#8affc1', 1.4);
      audio.countBeep(true);
      say('Go! Five laps. Grab item crates and finish first.');
    }
  } else if (state.phase === 'racing') {
    if (input.take('p', 'escape')) { state.phase = 'paused'; }
    else {
      stepRace(dt);
      stepParticles(dt);
      updateCamera(dt);
    }
  } else if (state.phase === 'paused') {
    if (input.take('p', 'escape', 'enter', 'click')) state.phase = 'racing';
  } else if (state.phase === 'results') {
    // Rivals keep circulating behind the results tower.
    for (const kart of state.karts) {
      if (kart.isPlayer) stepKart(kart, { throttle: 0.4, brake: 0, steer: 0, drift: false }, dt, true);
      else stepKart(kart, aiControl(kart, state.karts[0], state.time), dt, true);
      checkLapAndFinish(kart);
    }
    collideKarts(state.karts);
    updatePositions();
    stepParticles(dt);
    updateCamera(dt);
    if (input.take('enter', ' ', 'click')) startCountdown();
  }
  input.clearPressed();
  const player = state.karts[0];
  audio.update(dt, player.speed / 620, state.phase === 'racing' || state.phase === 'countdown');
}

function draw() {
  const scale = Math.min(canvas.width / STAGE.width, canvas.height / STAGE.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b3d5c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate((canvas.width - STAGE.width * scale) / 2, (canvas.height - STAGE.height * scale) / 2);
  ctx.scale(scale, scale);
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 26, (Math.random() - 0.5) * state.shake * 26);
  }
  drawWorld(ctx, state);
  if (state.phase !== 'title') drawHud(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'countdown') drawCountdown(ctx, state);
  else if (state.phase === 'paused') drawPause(ctx);
  else if (state.phase === 'results') drawResults(ctx, state);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();
resetRace();

// Screenshot staging: ?shot=grid|race|drift|finish freezes a composed moment
// of the real game (same code paths, staged positions) for the entry photos.
function stageShot(kind) {
  resetRace();
  const player = state.karts[0];
  if (kind === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.55;
    state.cam.x = player.x + 170;
    state.cam.y = player.y - 40;
    updatePositions();
  } else if (kind === 'race' || kind === 'drift') {
    // Mid-race pack on the east shore, player charging a drift with an item ready.
    const base = kind === 'race' ? 0.115 : 0.315;
    const lanes = [-58, 44, -14, 70, -76, 18, -40, 58];
    const backs = [0, 17, -11, -21, 29, -33, -45, -57];
    state.karts.forEach((kart, i) => {
      const back = backs[i];
      const p = trackPoint(base * SAMPLES + back, lanes[i]);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle + (i === 0 && kind === 'drift' ? 0.42 : 0);
      kart.sample = ((Math.round(base * SAMPLES + back) % SAMPLES) + SAMPLES) % SAMPLES;
      kart.progress = SAMPLES + base * SAMPLES + back;
      kart.lap = kind === 'drift' ? TOTAL_LAPS : 2;
      kart.vx = Math.cos(p.angle) * 430;
      kart.vy = Math.sin(p.angle) * 430;
      kart.speed = 430;
    });
    player.drifting = kind === 'drift';
    player.driftCharge = kind === 'drift' ? 0.95 : 0.3;
    player.boostTime = kind === 'race' ? 0.9 : 0;
    player.item = ITEMS[kind === 'race' ? 3 : 0];
    state.karts[2].shieldTime = 6;
    state.karts[5].item = ITEMS[1];
    state.peels = [dropPeel(state.karts[4])];
    state.fireflies = [launchFirefly(player, state.karts[1])];
    state.fireflies[0].x = player.x + Math.cos(player.angle) * 170;
    state.fireflies[0].y = player.y + Math.sin(player.angle) * 170;
    state.raceTime = kind === 'race' ? 31.4 : 72.6;
    player.bestLap = 16.8;
    state.phase = 'racing';
    announce(kind === 'race' ? 'LAP 2' : 'FINAL LAP!', kind === 'race' ? '#8affc1' : '#ff5964', 99);
    toast(kind === 'race' ? '✦ Homing Firefly — chases the kart ahead [SPACE]' : '💨 Drift charged — release SHIFT for boost!', 99);
    state.cam.x = player.x + Math.cos(player.angle) * 90;
    state.cam.y = player.y + Math.sin(player.angle) * 90 - 30;
    for (let i = 0; i < 26; i++) {
      spawnParticles(player.x - Math.cos(player.angle) * (30 + i * 4),
        player.y - Math.sin(player.angle) * (30 + i * 4) + (Math.random() - 0.5) * 30,
        i % 3 ? '#e8fbff' : '#ffd60a', 1, 30, 9, 1.4);
    }
    updatePositions();
  } else if (kind === 'finish') {
    const lanes = [-46, 52, -8, 78, -80, 20, -34, 62];
    state.karts.forEach((kart, i) => {
      const back = i === 0 ? 4 : -i * 13;
      const p = trackPoint(START_INDEX + back, lanes[i]);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
      kart.sample = ((START_INDEX + back) % SAMPLES + SAMPLES) % SAMPLES;
      kart.progress = TOTAL_LAPS * SAMPLES + back;
      kart.lap = TOTAL_LAPS;
      kart.vx = Math.cos(p.angle) * 460;
      kart.vy = Math.sin(p.angle) * 460;
      kart.speed = 460;
      kart.finished = true;
      kart.finishTime = i === 0 ? 86.4 : 86.4 + i * 1.9;
    });
    player.bestLap = 16.1;
    state.raceTime = 86.4;
    state.phase = 'results';
    state.cam.x = player.x + 70;
    state.cam.y = player.y - 70;
    for (let i = 0; i < 40; i++) {
      spawnParticles(player.x + (Math.random() - 0.5) * 320, player.y - 120 + Math.random() * 160,
        ['#ffd60a', '#ff5964', '#4cc9f0', '#8affc1'][i % 4], 1, 40, 8, 2);
    }
    updatePositions();
  }
  state.time = 12.34;
  draw();
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  stageShot(shot);
} else {
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    const stepSize = 1 / 60;
    while (accumulator >= stepSize) {
      step(stepSize);
      accumulator -= stepSize;
    }
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Exposed for automated playthrough checks (headless verification only).
window.__kartClash = { state, startCountdown, step, useItem };
