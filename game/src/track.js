// The Coral Cove circuit: a closed Catmull-Rom loop sampled into a centreline.
// Every kart measures its race progress against these samples, so laps, positions
// and the minimap all agree with each other.

import { ROAD_HALF, WORLD } from './config.js';

// Hand-placed corners of the island loop (world units). The start/finish straight
// runs along the south shore; a dirt shortcut chords the north-west hairpin.
const CORNERS = [
  [760, 1780], [1450, 1840], [2180, 1760], [2620, 1420], [2500, 980],
  [2050, 820], [1960, 470], [1500, 330], [1030, 430], [880, 760],
  [520, 900], [380, 1300], [470, 1620],
];

export const SAMPLES = 720;
export const SHORTCUT = { from: 0.585, to: 0.715 }; // fractions of the lap the dirt chord joins

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function buildTrack() {
  const pts = [];
  const n = CORNERS.length;
  for (let i = 0; i < SAMPLES; i++) {
    const f = (i / SAMPLES) * n;
    const seg = Math.floor(f) % n;
    const t = f - Math.floor(f);
    const p0 = CORNERS[(seg - 1 + n) % n], p1 = CORNERS[seg];
    const p2 = CORNERS[(seg + 1) % n], p3 = CORNERS[(seg + 2) % n];
    pts.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t), y: catmull(p0[1], p1[1], p2[1], p3[1], t) });
  }
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[(i - 1 + SAMPLES) % SAMPLES], b = pts[(i + 1) % SAMPLES];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / len; pts[i].ty = dy / len;      // tangent (direction of travel)
    pts[i].nx = -dy / len; pts[i].ny = dx / len;     // left normal
    pts[i].angle = Math.atan2(dy, dx);
  }
  // Curvature ahead of each sample, so AI karts brake for corners they can see coming.
  for (let i = 0; i < SAMPLES; i++) {
    let worst = 0;
    for (let k = 4; k <= 42; k += 4) {
      const j = (i + k) % SAMPLES;
      let d = Math.abs(pts[j].angle - pts[i].angle);
      if (d > Math.PI) d = 2 * Math.PI - d;
      worst = Math.max(worst, d);
    }
    pts[i].bend = worst;
  }
  return pts;
}

export const TRACK = buildTrack();
export const START_INDEX = 36; // mid south-shore straight, so the whole grid sits on the flat

/** A point on the centreline at sample `index` (wraps), shifted sideways by `lateral`. */
export function trackPoint(index, lateral = 0) {
  const i = ((Math.round(index) % SAMPLES) + SAMPLES) % SAMPLES;
  const p = TRACK[i];
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: p.angle, bend: p.bend, index: i };
}

/**
 * Nearest centreline sample to (x, y), searched in a window around `hint` so a kart
 * on a parallel straight never snaps to the wrong leg of the circuit.
 * Returns { index, lateral, dist } — lateral is signed distance from the centreline.
 */
export function nearestOnTrack(x, y, hint) {
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = (((hint + k) % SAMPLES) + SAMPLES) % SAMPLES;
    const dx = x - TRACK[i].x, dy = y - TRACK[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = TRACK[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, lateral, dist: Math.sqrt(bestD) };
}

/** Signed shortest sample-step from index a to index b around the loop. */
export function sampleDelta(a, b) {
  let d = b - a;
  if (d > SAMPLES / 2) d -= SAMPLES;
  if (d < -SAMPLES / 2) d += SAMPLES;
  return d;
}

/** Distance from a point to the dirt shortcut chord (for off-road checks and drawing). */
export function shortcutEnds() {
  const a = trackPoint(SHORTCUT.from * SAMPLES, 0);
  const b = trackPoint(SHORTCUT.to * SAMPLES, 0);
  const mid = { x: (a.x + b.x) / 2 - 130, y: (a.y + b.y) / 2 + 60 };
  return { a, b, mid };
}

export function distanceToShortcut(x, y) {
  const { a, b, mid } = shortcutEnds();
  let best = Infinity;
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const u = 1 - t;
    const px = u * u * a.x + 2 * u * t * mid.x + t * t * b.x;
    const py = u * u * a.y + 2 * u * t * mid.y + t * t * b.y;
    best = Math.min(best, Math.hypot(x - px, y - py));
  }
  return best;
}

export function isOnRoad(x, y, near) {
  if (Math.abs(near.lateral) <= ROAD_HALF) return true;
  return distanceToShortcut(x, y) <= 62; // the dirt chord is narrow but drivable
}

// Deterministic scenery: palms, pines, rocks and flowers scattered off the asphalt.
export function scatterScenery() {
  let seed = 20261223;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const items = [];
  let guard = 0;
  while (items.length < 240 && guard++ < 6000) {
    const x = 180 + rand() * (WORLD.width - 360);
    const y = 160 + rand() * (WORLD.height - 320);
    let clear = true;
    for (let i = 0; i < SAMPLES; i += 6) {
      const dx = x - TRACK[i].x, dy = y - TRACK[i].y;
      if (dx * dx + dy * dy < 210 * 210) { clear = false; break; }
    }
    if (!clear || distanceToShortcut(x, y) < 120) continue;
    const roll = rand();
    const kind = roll < 0.42 ? 'palm' : roll < 0.68 ? 'pine' : roll < 0.84 ? 'rock' : 'flowers';
    items.push({ kind, x, y, s: 0.75 + rand() * 0.7, lean: (rand() - 0.5) * 0.35, hue: rand() });
  }
  return items;
}
