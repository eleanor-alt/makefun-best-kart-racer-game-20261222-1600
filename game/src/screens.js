// Title, countdown, pause and results screens, drawn over the live circuit
// so the karts on the grid are always part of the picture.

import { FONT, STAGE, TOTAL_LAPS } from './config.js';
import { formatTime } from './render.js';

function shade(ctx, alpha) {
  ctx.fillStyle = `rgba(6,34,52,${alpha})`;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
}

function bigTitle(ctx, y) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 92px ${FONT}`;
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#0a3048';
  ctx.strokeText('CORAL COVE', STAGE.width / 2, y);
  const grad = ctx.createLinearGradient(0, y - 50, 0, y + 50);
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(0.55, '#ffb703');
  grad.addColorStop(1, '#fb8500');
  ctx.fillStyle = grad;
  ctx.fillText('CORAL COVE', STAGE.width / 2, y);
  ctx.font = `900 64px ${FONT}`;
  ctx.lineWidth = 13;
  ctx.strokeText('KART CLASH', STAGE.width / 2, y + 82);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KART CLASH', STAGE.width / 2, y + 82);
}

export function drawTitle(ctx, state) {
  shade(ctx, 0.34);
  bigTitle(ctx, 128);
  ctx.textAlign = 'center';
  ctx.font = `bold 27px ${FONT}`;
  ctx.fillStyle = '#e8fbff';
  ctx.fillText(`8 karts · ${TOTAL_LAPS} laps · item crates · one dirt shortcut · cross the line first`, STAGE.width / 2, 268);
  // Controls card.
  const x = STAGE.width / 2 - 330, y = 306, w = 660, h = 218;
  ctx.fillStyle = 'rgba(10,32,48,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  const rows = [
    ['W / ↑  or hold mouse', 'accelerate — steer with A D / ← → or the pointer'],
    ['SHIFT / X + steer', 'drift: hold the slide, release for a boost'],
    ['SPACE / E or click', 'fire your item — comet, bubble, peel, firefly'],
    ['R  reset to track      P  pause      M  mute', 'grab ? crates; trailing racers draw comebacks'],
  ];
  rows.forEach(([key, what], i) => {
    const ry = y + 42 + i * 48;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd60a';
    ctx.font = `900 23px ${FONT}`;
    ctx.fillText(key, x + 300, ry);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 21px ${FONT}`;
    ctx.fillText(what, x + 322, ry);
  });
  const pulse = 1 + Math.sin(state.time * 4) * 0.035;
  ctx.save();
  ctx.translate(STAGE.width / 2, 592);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.roundRect(-240, -40, 480, 80, 40); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = `900 38px ${FONT}`;
  ctx.fillText('🏁  START RACE  [ENTER]', 0, 2);
  ctx.restore();
  if (state.best) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `bold 21px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Your best finish here: ${state.best}`, STAGE.width / 2, 672);
  }
}

export function drawCountdown(ctx, state) {
  const remain = state.countdown; // 3.6 … 0, then GO flashes via announce
  const n = Math.ceil(remain - 0.6);
  if (n < 1 || n > 3) return;
  const frac = (remain - 0.6) - (n - 1); // 1 → 0 within each number
  ctx.save();
  ctx.translate(STAGE.width / 2, 300);
  const scale = 0.7 + frac * 0.55;
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, frac * 2.4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 190px ${FONT}`;
  ctx.lineWidth = 24;
  ctx.strokeStyle = '#0a3048';
  ctx.strokeText(String(n), 0, 0);
  ctx.fillStyle = ['#ff5964', '#ffb703', '#8affc1'][3 - n] || '#ffffff';
  ctx.fillText(String(n), 0, 0);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = `900 30px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(10,32,48,0.85)';
  const label = 'ON THE GRID — HOLD W TO LAUNCH';
  ctx.strokeText(label, STAGE.width / 2, 452);
  ctx.fillText(label, STAGE.width / 2, 452);
}

export function drawPause(ctx) {
  shade(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 84px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', STAGE.width / 2, 300);
  ctx.font = `bold 27px ${FONT}`;
  ctx.fillStyle = '#e8fbff';
  ctx.fillText('P or ESC to keep racing · R to reset to the track · M to mute', STAGE.width / 2, 382);
}

const TROPHIES = ['🥇', '🥈', '🥉'];

export function drawResults(ctx, state) {
  shade(ctx, 0.42);
  const order = [...state.karts].sort((a, b) => a.position - b.position);
  const player = state.karts[0];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 76px ${FONT}`;
  ctx.lineWidth = 15;
  ctx.strokeStyle = '#0a3048';
  const headline = player.position === 1 ? '🏆 YOU WIN!' : `FINISHED ${player.position}${['st', 'nd', 'rd'][player.position - 1] || 'th'}`;
  ctx.strokeText(headline, STAGE.width / 2, 92);
  ctx.fillStyle = player.position === 1 ? '#ffd60a' : '#ffffff';
  ctx.fillText(headline, STAGE.width / 2, 92);
  ctx.font = `bold 25px ${FONT}`;
  ctx.fillStyle = '#e8fbff';
  ctx.fillText(`Your time ${formatTime(player.finishTime || state.raceTime)} · best lap ${formatTime(player.bestLap)}`, STAGE.width / 2, 148);
  // Results tower.
  const x = STAGE.width / 2 - 300, y = 182, w = 600;
  ctx.fillStyle = 'rgba(10,32,48,0.9)';
  ctx.beginPath(); ctx.roundRect(x, y, w, order.length * 46 + 24, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  order.forEach((kart, i) => {
    const ry = y + 36 + i * 46;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,214,10,0.22)';
      ctx.beginPath(); ctx.roundRect(x + 12, ry - 20, w - 24, 40, 10); ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.font = '27px serif';
    ctx.fillText(TROPHIES[i] || '', x + 30, ry);
    ctx.fillStyle = kart.paint;
    ctx.beginPath(); ctx.roundRect(x + 78, ry - 13, 26, 26, 7); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd60a' : '#ffffff';
    ctx.font = `${kart.isPlayer ? '900' : 'bold'} 26px ${FONT}`;
    ctx.fillText(`${i + 1}.  ${kart.name}`, x + 120, ry);
    ctx.textAlign = 'right';
    ctx.font = `bold 23px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(kart.finishTime ? formatTime(kart.finishTime) : 'racing…', x + w - 34, ry);
  });
  const pulse = 1 + Math.sin(state.time * 4) * 0.03;
  ctx.save();
  ctx.translate(STAGE.width / 2, 640);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.roundRect(-230, -36, 460, 72, 36); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = `900 33px ${FONT}`;
  ctx.fillText('RACE AGAIN  [ENTER]', 0, 2);
  ctx.restore();
}
