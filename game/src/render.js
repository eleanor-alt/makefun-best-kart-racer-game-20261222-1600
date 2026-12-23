// All drawing: the island, the asphalt ribbon with red-white curbs, karts with
// drivers and spoilers, item crates, particles, and the race HUD.
// The camera follows the player; the world is drawn in world units.

import { FONT, PALETTE, ROAD_HALF, STAGE, TOTAL_LAPS, WORLD } from './config.js';
import { SAMPLES, START_INDEX, TRACK, scatterScenery, shortcutEnds, trackPoint } from './track.js';

const SCENERY = scatterScenery();

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function traceCentreline(ctx) {
  ctx.beginPath();
  ctx.moveTo(TRACK[0].x, TRACK[0].y);
  for (let i = 1; i < SAMPLES; i++) ctx.lineTo(TRACK[i].x, TRACK[i].y);
  ctx.closePath();
}

function drawWater(ctx, cam, time) {
  const grad = ctx.createLinearGradient(0, cam.y - 500, 0, cam.y + 900);
  grad.addColorStop(0, PALETTE.shallowWater);
  grad.addColorStop(1, PALETTE.deepWater);
  ctx.fillStyle = grad;
  ctx.fillRect(cam.x - 900, cam.y - 600, 1800, 1200);
  // Drifting foam sparkles on a deterministic lattice.
  ctx.fillStyle = 'rgba(232,251,255,0.5)';
  const step = 150;
  const x0 = Math.floor((cam.x - 800) / step) * step;
  const y0 = Math.floor((cam.y - 500) / step) * step;
  for (let x = x0; x < cam.x + 900; x += step) {
    for (let y = y0; y < cam.y + 600; y += step) {
      const jx = Math.sin(x * 0.37 + y * 0.91) * 42;
      const jy = Math.cos(x * 0.53 - y * 0.29) * 34;
      const w = 16 + 10 * Math.sin(time * 1.4 + x * 0.05 + y * 0.03);
      ctx.beginPath();
      ctx.ellipse(x + jx, y + jy, Math.max(4, w), 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function islandPath(ctx, inset) {
  const w = WORLD.width, h = WORLD.height;
  ctx.beginPath();
  ctx.moveTo(260 + inset, 130 + inset);
  ctx.bezierCurveTo(900, 40 + inset, 2100, 60 + inset, 2680 - inset, 260 + inset);
  ctx.bezierCurveTo(2960 - inset, 700, 2920 - inset, 1500, 2620 - inset, 1900 - inset);
  ctx.bezierCurveTo(2100, 2140 - inset, 800, 2160 - inset, 380 + inset, 1960 - inset);
  ctx.bezierCurveTo(90 + inset, 1500, 70 + inset, 620, 260 + inset, 130 + inset);
  ctx.closePath();
  void w; void h;
}

function drawIsland(ctx) {
  islandPath(ctx, -46);
  ctx.fillStyle = 'rgba(232,251,255,0.85)';
  ctx.fill();
  islandPath(ctx, 0);
  ctx.fillStyle = PALETTE.sand;
  ctx.fill();
  islandPath(ctx, 64);
  ctx.fillStyle = PALETTE.grass;
  ctx.fill();
  // Mown stripes across the infield.
  ctx.save();
  islandPath(ctx, 64);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  for (let x = -400; x < WORLD.width + 400; x += 260) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(0.32);
    ctx.fillRect(0, -500, 130, WORLD.height + 1200);
    ctx.restore();
  }
  ctx.restore();
}

function drawShortcut(ctx) {
  const { a, b, mid } = shortcutEnds();
  ctx.lineCap = 'round';
  for (const [width, colour] of [[132, '#9a7b58'], [112, PALETTE.dirt]]) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  // Wheel ruts down the dirt chord.
  ctx.setLineDash([26, 30]);
  ctx.strokeStyle = 'rgba(90,64,40,0.55)';
  ctx.lineWidth = 9;
  for (const off of [-26, 26]) {
    ctx.beginPath();
    ctx.moveTo(a.x + off * 0.4, a.y + off);
    ctx.quadraticCurveTo(mid.x + off, mid.y + off * 0.4, b.x + off * 0.4, b.y - off);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // A hand-painted sign so racers spot the cut.
  const sx = mid.x - 90, sy = mid.y - 96;
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(sx - 5, sy, 10, 56);
  ctx.fillStyle = '#a9743f';
  roundedRect(ctx, sx - 78, sy - 44, 156, 48, 8);
  ctx.fill();
  ctx.strokeStyle = '#6d4525'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff8e1';
  ctx.font = `bold 25px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT →', sx, sy - 19);
}

function drawRoad(ctx) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Curbs: a wide red ribbon, then white dashes over it, then the asphalt.
  traceCentreline(ctx);
  ctx.strokeStyle = PALETTE.curbRed;
  ctx.lineWidth = ROAD_HALF * 2 + 34;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = PALETTE.curbWhite;
  ctx.lineWidth = ROAD_HALF * 2 + 34;
  ctx.setLineDash([46, 46]);
  ctx.stroke();
  ctx.setLineDash([]);
  traceCentreline(ctx);
  ctx.strokeStyle = '#2f3640';
  ctx.lineWidth = ROAD_HALF * 2 + 8;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  // Sun-bleached racing line.
  traceCentreline(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = ROAD_HALF * 1.15;
  ctx.stroke();
  // Centre dashes.
  traceCentreline(ctx);
  ctx.strokeStyle = 'rgba(255,244,190,0.75)';
  ctx.lineWidth = 7;
  ctx.setLineDash([34, 44]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStartLine(ctx) {
  const p = trackPoint(START_INDEX, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const rows = 3, cols = 10, cellW = (ROAD_HALF * 2) / cols, cellH = 17;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14181f' : '#ffffff';
      ctx.fillRect(-cellH * 1.5 + r * cellH, -ROAD_HALF + c * cellW, cellH, cellW);
    }
  }
  // Start gantry: two posts and a banner arching over the line.
  ctx.fillStyle = '#37474f';
  ctx.fillRect(-14, -ROAD_HALF - 66, 26, 30);
  ctx.fillRect(-14, ROAD_HALF + 36, 26, 30);
  ctx.restore();
  const a = trackPoint(START_INDEX, -ROAD_HALF - 50);
  const b = trackPoint(START_INDEX, ROAD_HALF + 50);
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = '#e63946';
  roundedRect(ctx, -168, -30, 336, 60, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 34px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('CORAL COVE GP', 0, 2);
  ctx.restore();
}

function drawBoostPads(ctx, pads, time) {
  for (const pad of pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + 0.25 * Math.sin(time * 6 + pad.x * 0.01);
    ctx.fillStyle = `rgba(255,183,3,${0.28 * pulse})`;
    roundedRect(ctx, -52, -58, 104, 116, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffd60a';
    for (let i = 0; i < 3; i++) {
      const x = -30 + i * 30;
      ctx.beginPath();
      ctx.moveTo(x, -40); ctx.lineTo(x + 24, 0); ctx.lineTo(x, 40);
      ctx.lineTo(x + 13, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCrates(ctx, crates, time) {
  for (const crate of crates) {
    if (!crate.active) continue;
    const bobY = Math.sin(time * 3 + crate.bob) * 5;
    ctx.save();
    ctx.translate(crate.x, crate.y + bobY);
    // Ground shadow stays put while the crate floats.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 26 - bobY, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(time * 2 + crate.bob) * 0.12);
    const grad = ctx.createLinearGradient(-30, -30, 30, 30);
    grad.addColorStop(0, '#ffe8a3'); grad.addColorStop(0.5, '#ffb703'); grad.addColorStop(1, '#fb8500');
    ctx.fillStyle = grad;
    roundedRect(ctx, -31, -31, 62, 62, 13);
    ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,60,0,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-31, 0); ctx.lineTo(31, 0);
    ctx.moveTo(0, -31); ctx.lineTo(0, 31);
    ctx.stroke();
    ctx.fillStyle = '#7a3b00';
    ctx.font = `900 38px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 3);
    ctx.restore();
  }
}

function drawScenery(ctx, cam) {
  for (const item of SCENERY) {
    if (Math.abs(item.x - cam.x) > 860 || Math.abs(item.y - cam.y) > 560) continue;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.scale(item.s, item.s);
    if (item.kind === 'palm') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(16, 14, 44, 15, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6242'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 16);
      ctx.quadraticCurveTo(item.lean * 60, -26, item.lean * 110, -58); ctx.stroke();
      const tx = item.lean * 110, ty = -58;
      ctx.strokeStyle = '#2d9d5f'; ctx.lineWidth = 9;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + item.hue * 2;
        ctx.beginPath(); ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + Math.cos(a) * 42, ty + Math.sin(a) * 30 - 16,
          tx + Math.cos(a) * 66, ty + Math.sin(a) * 46 + 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#6d4c2f';
      ctx.beginPath(); ctx.arc(tx - 8, ty + 8, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(tx + 10, ty + 10, 8, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'pine') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(12, 16, 38, 13, 0.3, 0, Math.PI * 2); ctx.fill();
      for (const [r, y, c] of [[46, 8, '#2f7d46'], [36, -18, '#359855'], [25, -42, '#3fae62']]) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(0, y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(-13, -48, 12, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'rock') {
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath();
      ctx.moveTo(-34, 18); ctx.lineTo(-22, -16); ctx.lineTo(6, -28);
      ctx.lineTo(34, -6); ctx.lineTo(28, 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#aeb9c9';
      ctx.beginPath();
      ctx.moveTo(-22, -16); ctx.lineTo(6, -28); ctx.lineTo(14, -2); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
    } else {
      const cols = ['#ff8fab', '#ffd166', '#ffffff', '#c77dff'];
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + item.hue * 6;
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (10 + (i % 3) * 13), Math.sin(a) * (8 + (i % 3) * 10), 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawGrandstand(ctx) {
  const p = trackPoint(START_INDEX + 26, -ROAD_HALF - 150);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundedRect(ctx, -196, -58, 400, 132, 16); ctx.fill();
  ctx.fillStyle = '#e9ecef';
  roundedRect(ctx, -204, -72, 400, 132, 16); ctx.fill();
  const crowd = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f8f9fa', '#ff8fab'];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = crowd[(i * 7 + row * 3) % crowd.length];
      ctx.beginPath();
      ctx.arc(-178 + i * 14.5, -44 + row * 26, 6.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#e63946';
  roundedRect(ctx, -204, -96, 400, 34, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 24px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ CORAL COVE GRAND PRIX ★', -4, -78);
  ctx.restore();
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(5, 9, 42, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);
  // Boost flames behind the exhausts.
  if (kart.boostTime > 0) {
    for (const side of [-13, 13]) {
      const len = 44 + Math.sin(time * 42 + side) * 13;
      const flame = ctx.createLinearGradient(-34, side, -34 - len, side);
      flame.addColorStop(0, '#ffffff'); flame.addColorStop(0.35, '#ffd60a');
      flame.addColorStop(0.75, '#fb8500'); flame.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-32, side - 8); ctx.lineTo(-34 - len, side); ctx.lineTo(-32, side + 8);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels with spinning hubs.
  for (const [wx, wy, wr] of [[24, -27, 13], [24, 27, 13], [-24, -28, 15], [-24, 28, 15]]) {
    ctx.fillStyle = '#171a21';
    roundedRect(ctx, wx - wr, wy - wr * 0.72, wr * 2, wr * 1.44, 6); ctx.fill();
    ctx.fillStyle = '#ced4da';
    ctx.beginPath(); ctx.arc(wx, wy, wr * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#495057'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wx - Math.cos(kart.wheelSpin) * wr * 0.42, wy - Math.sin(kart.wheelSpin) * wr * 0.42);
    ctx.lineTo(wx + Math.cos(kart.wheelSpin) * wr * 0.42, wy + Math.sin(kart.wheelSpin) * wr * 0.42);
    ctx.stroke();
  }
  // Body: nose cone, side pods, seat and spoiler.
  ctx.fillStyle = kart.paint;
  ctx.beginPath();
  ctx.moveTo(46, 0); ctx.quadraticCurveTo(40, -20, 14, -23);
  ctx.lineTo(-26, -24); ctx.quadraticCurveTo(-38, -22, -38, -10);
  ctx.lineTo(-38, 10); ctx.quadraticCurveTo(-38, 22, -26, 24);
  ctx.lineTo(14, 23); ctx.quadraticCurveTo(40, 20, 46, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.moveTo(44, 0); ctx.quadraticCurveTo(36, -11, 16, -12);
  ctx.lineTo(16, 12); ctx.quadraticCurveTo(36, 11, 44, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.paint;
  roundedRect(ctx, -46, -30, 13, 60, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
  ctx.fillStyle = '#22262e';
  roundedRect(ctx, -20, -15, 30, 30, 8); ctx.fill();
  // Driver: suit shoulders, arms to the wheel, glossy helmet with visor.
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(-4, 0, 15, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = kart.trim; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(17, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(17, 8); ctx.stroke();
  ctx.strokeStyle = '#22262e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(19, 0, 10, -1.2, 1.2); ctx.stroke();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-5, 0, 14.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = kart.paint;
  ctx.beginPath(); ctx.arc(-5, 0, 14.5, -0.55, 0.55); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#16324f';
  ctx.beginPath(); ctx.ellipse(5, 0, 5, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-11, -7, 5, 3.4, -0.7, 0, Math.PI * 2); ctx.fill();
  // Race number on the nose.
  ctx.fillStyle = '#14213d';
  ctx.font = `900 17px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.index + 1), 27, 1);
  ctx.restore();
  // Bubble shield and spin stars ride above the kart, unrotated.
  if (kart.shieldTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const pulse = 1 + Math.sin(time * 5) * 0.04;
    ctx.fillStyle = 'rgba(76,201,240,0.20)';
    ctx.strokeStyle = 'rgba(160,235,255,0.9)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 56 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.ellipse(-22, -30, 15, 7, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (kart.spinTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 52);
    ctx.fillStyle = '#ffd60a';
    ctx.font = `22px ${FONT}`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + i * 2.09;
      ctx.fillText('★', Math.cos(a) * 26, Math.sin(a) * 8);
    }
    ctx.restore();
  }
  if (kart.isPlayer) {
    // A bouncing marker so the player never loses their kart in the pack.
    ctx.save();
    ctx.translate(kart.x, kart.y - 74 + Math.sin(time * 5) * 5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-13, -12); ctx.lineTo(13, -12); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e63946'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
}

function drawHazards(ctx, peels, fireflies, time) {
  for (const peel of peels) {
    ctx.save();
    ctx.translate(peel.x, peel.y);
    ctx.rotate(peel.spin);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(2, 6, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f4d35e'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (const a of [-0.9, -0.3, 0.35, 0.95]) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * 16, Math.sin(a) * 16 - 8, Math.cos(a) * 27, Math.sin(a) * 27 + 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6d1f';
    ctx.beginPath(); ctx.arc(0, -3, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const fly of fireflies) {
    ctx.save();
    ctx.translate(fly.x, fly.y);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 42);
    glow.addColorStop(0, 'rgba(220,255,150,0.95)');
    glow.addColorStop(0.4, 'rgba(184,241,53,0.55)');
    glow.addColorStop(1, 'rgba(184,241,53,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.atan2(fly.vy, fly.vx));
    ctx.fillStyle = '#e9ffb0';
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const flap = Math.sin(time * 40) * 9;
    ctx.beginPath(); ctx.ellipse(-4, -13 - flap * 0.3, 13, 5.5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-4, 13 + flap * 0.3, 13, 5.5, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function drawWorld(ctx, state) {
  const { cam, time } = state;
  ctx.save();
  ctx.translate(STAGE.width / 2 - cam.x, STAGE.height / 2 - cam.y);
  drawWater(ctx, cam, time);
  drawIsland(ctx);
  drawShortcut(ctx);
  drawRoad(ctx);
  drawBoostPads(ctx, state.pads, time);
  drawStartLine(ctx);
  drawGrandstand(ctx);
  drawScenery(ctx, cam);
  drawCrates(ctx, state.crates, time);
  drawHazards(ctx, state.peels, state.fireflies, time);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.75;
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  ctx.restore();
  // Soft vignette to seat the HUD.
  const vig = ctx.createRadialGradient(640, 360, 420, 640, 360, 860);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4,32,48,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
}

// ---------- HUD ----------

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(10,32,48,${alpha})`;
  roundedRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawMinimap(ctx, state) {
  const x = STAGE.width / 2 - 118, y = 14, w = 236, h = 128;
  panel(ctx, x, y, w, h, 0.62);
  const sx = (v) => x + 14 + (v / WORLD.width) * (w - 28);
  const sy = (v) => y + 10 + (v / WORLD.height) * (h - 20);
  ctx.beginPath();
  ctx.moveTo(sx(TRACK[0].x), sy(TRACK[0].y));
  for (let i = 4; i < SAMPLES; i += 4) ctx.lineTo(sx(TRACK[i].x), sy(TRACK[i].y));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#3c4450';
  ctx.lineWidth = 4;
  ctx.stroke();
  const start = trackPoint(START_INDEX, 0);
  ctx.fillStyle = '#ffd60a';
  ctx.fillRect(sx(start.x) - 3, sy(start.y) - 3, 6, 6);
  for (const kart of state.karts) {
    ctx.fillStyle = kart.paint;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

export function drawHud(ctx, state) {
  const player = state.karts[0];
  ctx.textBaseline = 'middle';
  // Lap + race clock, top left.
  panel(ctx, 18, 16, 252, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd60a';
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 36, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(`⏱ ${formatTime(state.raceTime)}`, 36, 88);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText(`best ${formatTime(player.bestLap)}`, 158, 88);
  // Position, top right — the biggest number on screen.
  panel(ctx, STAGE.width - 218, 16, 200, 110);
  ctx.textAlign = 'center';
  ctx.fillStyle = player.position === 1 ? '#ffd60a' : '#ffffff';
  ctx.font = `900 62px ${FONT}`;
  ctx.fillText(ordinal(player.position), STAGE.width - 140, 62);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(`/ ${state.karts.length}`, STAGE.width - 58, 80);
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('POSITION', STAGE.width - 118, 106);
  drawMinimap(ctx, state);
  // Standings tower, left edge.
  const order = [...state.karts].sort((a, b) => a.position - b.position);
  panel(ctx, 18, 128, 196, 34 + order.length * 30, 0.6);
  ctx.textAlign = 'left';
  order.forEach((kart, i) => {
    const y = 152 + i * 30;
    ctx.fillStyle = kart.paint;
    roundedRect(ctx, 30, y - 10, 20, 20, 5); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd60a' : '#ffffff';
    ctx.font = `${kart.isPlayer ? '900' : 'bold'} 20px ${FONT}`;
    ctx.fillText(`${i + 1}  ${kart.short}`, 58, y);
    if (kart.finished) {
      ctx.fillStyle = '#8affc1';
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText('FIN', 150, y);
    }
  });
  // Item slot, bottom left.
  panel(ctx, 18, STAGE.height - 128, 118, 110, 0.85);
  ctx.textAlign = 'center';
  if (player.roulette > 0) {
    const spin = state.items[Math.floor(state.time * 14) % state.items.length];
    ctx.fillStyle = spin.colour;
    ctx.font = '52px serif';
    ctx.fillText(spin.icon, 77, STAGE.height - 82);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('ROLLING…', 77, STAGE.height - 34);
  } else if (player.item) {
    ctx.fillStyle = player.item.colour;
    ctx.font = '54px serif';
    ctx.fillText(player.item.icon, 77, STAGE.height - 88);
    ctx.font = `900 15px ${FONT}`;
    const shortName = { comet: 'COMET BOOST', bubble: 'BUBBLE SHIELD', peel: 'SLICK PEEL', firefly: 'FIREFLY' }[player.item.id];
    ctx.fillText(shortName, 77, STAGE.height - 42);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText('[SPACE]', 77, STAGE.height - 24);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    roundedRect(ctx, 44, STAGE.height - 112, 66, 66, 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText('?', 77, STAGE.height - 78);
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText('GRAB A CRATE', 77, STAGE.height - 32);
  }
  // Speedometer + drift boost meter, bottom right.
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  panel(ctx, STAGE.width - 252, STAGE.height - 128, 234, 110, 0.85);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boostTime > 0 ? '#ffd60a' : '#ffffff';
  ctx.font = `900 56px ${FONT}`;
  ctx.fillText(String(kmh), STAGE.width - 104, STAGE.height - 84);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('km/h', STAGE.width - 36, STAGE.height - 72);
  // Drift charge bar: blue while charging, gold when the boost is armed.
  const charge = Math.min(1, player.driftCharge / 0.85);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundedRect(ctx, STAGE.width - 232, STAGE.height - 46, 196, 16, 8); ctx.fill();
  if (charge > 0 || player.boostTime > 0) {
    ctx.fillStyle = player.boostTime > 0 || charge >= 1 ? '#ffd60a' : charge > 0.5 ? '#fb8500' : '#4cc9f0';
    const w = player.boostTime > 0 ? 196 : 196 * charge;
    roundedRect(ctx, STAGE.width - 232, STAGE.height - 46, Math.max(14, w), 16, 8); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(player.boostTime > 0 ? 'BOOST!' : player.drifting ? 'DRIFTING…' : 'DRIFT [SHIFT]', STAGE.width - 232, STAGE.height - 58);
  // Centre announcements (countdown handled by caller, lap/item news here).
  if (state.announce && state.announce.until > state.time) {
    ctx.textAlign = 'center';
    ctx.font = `900 54px ${FONT}`;
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(10,32,48,0.85)';
    ctx.strokeText(state.announce.text, STAGE.width / 2, 196);
    ctx.fillStyle = state.announce.colour || '#ffd60a';
    ctx.fillText(state.announce.text, STAGE.width / 2, 196);
  }
  if (state.toast && state.toast.until > state.time) {
    ctx.textAlign = 'center';
    ctx.font = `bold 25px ${FONT}`;
    const w = ctx.measureText(state.toast.text).width + 44;
    panel(ctx, STAGE.width / 2 - w / 2, STAGE.height - 84, w, 44, 0.8);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.toast.text, STAGE.width / 2, STAGE.height - 61);
  }
}
