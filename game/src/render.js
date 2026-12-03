// Rendering: everything the player sees, drawn on one canvas. A north-up camera
// follows the player so the whole track shape stays readable; the road, kerbs, start
// line, lanterns and trees are drawn from the track data, cars from their state.

import { CENTRELINE, TRACK_SAMPLES, TRACK_HALF, TRACK_LENGTH, headingAt, curvatureAhead, pointAt, lanternPosts, tracksideTrees } from './track.js';
import { CAR_LENGTH, CAR_WIDTH } from './car.js';
import { TOTAL_LAPS, PHASE, formatTime } from './race.js';

const WORLD_W = 2600;
const WORLD_H = 1800;

export function makeRenderer(canvas) {
  return {
    canvas,
    ctx: canvas.getContext('2d'),
    trees: tracksideTrees(),
    lanterns: lanternPosts(),
    skids: [],
    dust: [],
    grassDots: makeGrassDots(),
  };
}

function makeGrassDots() {
  const dots = [];
  let seed = 987654;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 500; i++) {
    dots.push({ x: rand() * WORLD_W, y: rand() * WORLD_H, r: 2 + rand() * 5, shade: rand() });
  }
  return dots;
}

export function addSkid(renderer, x, y, angle) {
  renderer.skids.push({ x, y, angle, life: 1 });
  if (renderer.skids.length > 600) renderer.skids.splice(0, renderer.skids.length - 600);
}

export function addDust(renderer, x, y, offroad) {
  renderer.dust.push({ x, y, life: 1, offroad });
  if (renderer.dust.length > 200) renderer.dust.shift();
}

function drawTrackShape(ctx, cam) {
  // Asphalt: one thick stroked polyline along the centreline.
  ctx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLES; i++) {
    const p = CENTRELINE[i % TRACK_SAMPLES];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3d3d4d';
  ctx.lineWidth = TRACK_HALF * 2;
  ctx.stroke();
  // Inner asphalt tone.
  ctx.strokeStyle = '#464654';
  ctx.lineWidth = TRACK_HALF * 2 - 14;
  ctx.stroke();
  // Centre dashed line.
  ctx.setLineDash([26, 30]);
  ctx.strokeStyle = 'rgba(240, 240, 220, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  // Edge lines.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= TRACK_SAMPLES; i++) {
      const p = pointAt(i % TRACK_SAMPLES, side * (TRACK_HALF - 5));
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  void cam;
}

function drawKerbs(ctx) {
  // Red/white kerb blocks on the outside of the tightest corners.
  for (let i = 0; i < TRACK_SAMPLES; i += 4) {
    const curve = curvatureAhead(i, 30);
    if (Math.abs(curve) < 0.0011) continue;
    const side = curve > 0 ? 1 : -1;
    const p = pointAt(i, side * (TRACK_HALF + 2));
    const h = headingAt(i);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(h);
    ctx.fillStyle = Math.floor(i / 4) % 2 === 0 ? '#e63946' : '#f1faee';
    ctx.fillRect(-8, -7, 16, 14);
    ctx.restore();
  }
}

function drawStartLine(ctx) {
  // Checkered finish line across the road at sample 0.
  const p = CENTRELINE[0];
  const h = headingAt(0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(h);
  for (let row = -2; row < 2; row++) {
    for (let col = -5; col < 5; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(col * 11, row * 7 + TRACK_HALF - 28, 11, 7);
    }
  }
  ctx.restore();
}

function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH);
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 6);
  ctx.fill();
  // Nose stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(CAR_LENGTH / 2 - 8, -3, 6, 6);
  // Cabin.
  ctx.fillStyle = '#1d3557';
  roundRect(ctx, -6, -CAR_WIDTH / 2 + 3, 14, CAR_WIDTH - 6, 4);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -12, 0);
  ctx.restore();
  // Name tag above AI cars.
  if (!isPlayer) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 12px sans-serif';
    const w = ctx.measureText(car.name).width + 10;
    roundRect(ctx, car.x - w / 2, car.y - 38, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.name, car.x, car.y - 29);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function render(renderer, race, player, now) {
  const { ctx, canvas } = renderer;
  const W = canvas.width;
  const H = canvas.height;
  const camX = Math.max(W / 2, Math.min(WORLD_W - W / 2, player.x));
  const camY = Math.max(H / 2, Math.min(WORLD_H - H / 2, player.y));
  const ox = W / 2 - camX;
  const oy = H / 2 - camY;

  // Dusk sky-grass: deep green with a warm horizon tint at the top of the world.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2c5d3f');
  sky.addColorStop(1, '#3a7d4f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(ox, oy);

  // Grass texture dots.
  for (const d of renderer.grassDots) {
    if (d.x < camX - W / 2 - 20 || d.x > camX + W / 2 + 20 || d.y < camY - H / 2 - 20 || d.y > camY + H / 2 + 20) continue;
    ctx.fillStyle = d.shade > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Trees.
  for (const t of renderer.trees) {
    if (t.x < camX - W / 2 - 40 || t.x > camX + W / 2 + 40 || t.y < camY - H / 2 - 40 || t.y > camY + H / 2 + 40) continue;
    ctx.fillStyle = '#1b4332';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d6a4f';
    ctx.beginPath();
    ctx.arc(t.x - 3, t.y - 3, t.size * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  drawTrackShape(ctx);
  drawKerbs(ctx);
  drawStartLine(ctx);

  // Lanterns: warm glow posts ringing the circuit.
  const flicker = 0.75 + 0.25 * Math.sin(now / 300);
  for (const lamp of renderer.lanterns) {
    if (lamp.x < camX - W / 2 - 30 || lamp.x > camX + W / 2 + 30 || lamp.y < camY - H / 2 - 30 || lamp.y > camY + H / 2 + 30) continue;
    const glow = ctx.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, 26);
    glow.addColorStop(0, `rgba(255, 200, 90, ${0.55 * flicker})`);
    glow.addColorStop(1, 'rgba(255, 200, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c3d00';
    ctx.fillRect(lamp.x - 2, lamp.y - 2, 4, 10);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Skid marks fade over time.
  for (const s of renderer.skids) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = `rgba(20, 20, 20, ${0.5 * s.life})`;
    ctx.fillRect(-14, -3, 28, 5);
    ctx.restore();
    s.life -= 0.002;
  }
  renderer.skids = renderer.skids.filter((s) => s.life > 0);

  // Dust puffs.
  for (const d of renderer.dust) {
    ctx.fillStyle = d.offroad ? `rgba(190, 160, 110, ${0.4 * d.life})` : `rgba(200, 200, 200, ${0.25 * d.life})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, 6 + (1 - d.life) * 10, 0, Math.PI * 2);
    ctx.fill();
    d.life -= 0.03;
  }
  renderer.dust = renderer.dust.filter((d) => d.life > 0);

  // Cars: rivals first, player on top.
  const ordered = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of ordered) drawCar(ctx, car, car.isPlayer);

  // Speed streaks at the screen edges when the player is flat out.
  if (player.speedKmh > 150 && race.phase === PHASE.RACING) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = ((i * 137 + now / 6) % (H + 120)) - 60;
      const x = (i % 2 === 0 ? 14 : W - 14) + Math.sin(i * 7) * 6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 46);
      ctx.stroke();
    }
  }

  ctx.restore();

  // Off-track warning vignette.
  if (player.offroad && race.phase === PHASE.RACING) {
    ctx.fillStyle = 'rgba(180, 120, 20, 0.12)';
    ctx.fillRect(0, 0, W, H);
  }
}

// The title screen, drawn over the track.
export function renderTitle(ctx, W, H, now) {
  ctx.fillStyle = 'rgba(10, 18, 30, 0.72)';
  ctx.fillRect(0, 0, W, H);
  const bob = Math.sin(now / 500) * 6;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('LANTERN LOOP', W / 2, 190 + bob);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('R A L L Y', W / 2, 240 + bob);
  ctx.fillStyle = '#e8e8e8';
  ctx.font = '20px sans-serif';
  ctx.fillText('3 laps around the loop at dusk. Beat Mira, Kiko and Bram.', W / 2, 300);
  ctx.fillText('Brake early for the hairpin. Drift the esses with Space.', W / 2, 330);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SPACE drift', W / 2, 400);
  // Start button.
  ctx.fillStyle = '#e5484d';
  roundRect(ctx, W / 2 - 150, 450, 300, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('START RACE', W / 2, 490);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '16px sans-serif';
  ctx.fillText('or press Enter — click the button or tap Enter to race', W / 2, 560);
}

export function startButtonRect(W) {
  return { x: W / 2 - 150, y: 450, w: 300, h: 64 };
}

// Countdown lights, drawn over the race.
export function renderCountdown(ctx, W, H, elapsed) {
  ctx.fillStyle = 'rgba(10, 18, 30, 0.45)';
  ctx.fillRect(0, 0, W, H);
  const lights = Math.floor(elapsed / 1000);
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(W / 2 - 90 + i * 90, 260, 34, 0, Math.PI * 2);
    ctx.fillStyle = i < lights ? '#e63946' : '#333';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(lights < 3 ? String(3 - lights) : 'GO!', W / 2, 380);
}

// Finish panel, drawn over the track.
export function renderFinish(ctx, W, H, race) {
  ctx.fillStyle = 'rgba(10, 18, 30, 0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const pos = race.results.indexOf(race.player) + 1;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(pos === 1 ? 'YOU WIN!' : `FINISHED P${pos}`, W / 2, 170);
  ctx.fillStyle = '#fff';
  ctx.font = '22px sans-serif';
  ctx.fillText(`Your time: ${formatTime(race.player.finishTime)}   Best lap: ${formatTime(race.bestLapTime)}`, W / 2, 220);
  const rows = [...race.results].sort((a, b) => (a.finishTime ?? 1e9) - (b.finishTime ?? 1e9));
  rows.forEach((car, i) => {
    ctx.fillStyle = car.isPlayer ? '#ffd166' : '#e8e8e8';
    ctx.font = car.isPlayer ? 'bold 24px sans-serif' : '22px sans-serif';
    ctx.fillText(
      `${i + 1}.  ${car.name}  —  ${formatTime(car.finishTime)}${car.finishTime === null ? ' (did not finish)' : ''}`,
      W / 2,
      280 + i * 36,
    );
  });
  ctx.fillStyle = '#e5484d';
  roundRect(ctx, W / 2 - 150, 460, 300, 60, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('RACE AGAIN', W / 2, 498);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '16px sans-serif';
  ctx.fillText('press Enter to race again', W / 2, 560);
}

export function againButtonRect(W) {
  return { x: W / 2 - 150, y: 460, w: 300, h: 60 };
}

// Minimap: the whole loop plus a dot per car, drawn on a small canvas.
export function drawMinimap(mapCtx, race, w, h) {
  mapCtx.clearRect(0, 0, w, h);
  mapCtx.fillStyle = 'rgba(10, 18, 30, 0.65)';
  mapCtx.fillRect(0, 0, w, h);
  const sx = w / 2600;
  const sy = h / 1800;
  mapCtx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLES; i++) {
    const p = CENTRELINE[i % TRACK_SAMPLES];
    if (i === 0) mapCtx.moveTo(p.x * sx, p.y * sy);
    else mapCtx.lineTo(p.x * sx, p.y * sy);
  }
  mapCtx.closePath();
  mapCtx.strokeStyle = '#8d99ae';
  mapCtx.lineWidth = 5;
  mapCtx.stroke();
  mapCtx.strokeStyle = '#edf2f4';
  mapCtx.lineWidth = 2;
  mapCtx.stroke();
  // Start line tick.
  const s = CENTRELINE[0];
  mapCtx.fillStyle = '#ffd166';
  mapCtx.fillRect(s.x * sx - 3, s.y * sy - 3, 6, 6);
  for (const car of race.cars) {
    mapCtx.beginPath();
    mapCtx.arc(car.x * sx, car.y * sy, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    mapCtx.fillStyle = car.color;
    mapCtx.fill();
    mapCtx.strokeStyle = '#fff';
    mapCtx.lineWidth = 1;
    mapCtx.stroke();
  }
  void TRACK_LENGTH;
}
