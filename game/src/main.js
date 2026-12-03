// Lantern Loop Rally: game loop and wiring. Builds the cars, runs the race phases,
// updates the HUD, and hands drawing to render.js. Keyboard drives; mouse clicks
// the START RACE / RACE AGAIN buttons (or Enter does the same).

import { gridSlot, pointAt, headingAt, nearestSample } from './track.js';
import { makeCar, drive, stepCar, separateCars } from './car.js';
import { DRIVERS, driveAI, gridOrder } from './ai.js';
import { makeRace, startCountdown, updateRace, racePosition, PHASE, TOTAL_LAPS, formatTime } from './race.js';
import { makeInput, attachInput, drivingInput, pressed } from './input.js';
import { makeAudio, startAudio, setMuted, updateEngineSound, stopEngineSound, countdownBeeps, lapChime, finishFanfare } from './audio.js';
import { makeRenderer, render, renderTitle, renderCountdown, renderFinish, startButtonRect, againButtonRect, drawMinimap, addSkid, addDust } from './render.js';

const canvas = document.getElementById('game');
const mapCanvas = document.getElementById('minimap');
const hud = {
  lap: document.getElementById('hud-lap'),
  speed: document.getElementById('hud-speed'),
  pos: document.getElementById('hud-pos'),
  time: document.getElementById('hud-time'),
  msg: document.getElementById('hud-msg'),
};

const input = makeInput();
attachInput(input, canvas);
const audio = makeAudio();
const renderer = makeRenderer(canvas);
const mapCtx = mapCanvas.getContext('2d');

let cars;
let race;
let paused = false;
let lastLapShown = 1;
let fanfarePlayed = false;
let lastFrame = performance.now();

function buildCars() {
  const order = gridOrder();
  cars = order.map((def, slot) => {
    const spot = gridSlot(slot);
    const car = makeCar({ ...def, x: spot.x, y: spot.y, angle: spot.angle });
    car.sample = nearestSample(spot.x, spot.y, 0).index;
    return car;
  });
  race = makeRace(cars);
  lastLapShown = 1;
  fanfarePlayed = false;
}

// A fresh race from the title or results screen.
function startRace() {
  buildCars();
  paused = false;
  startCountdown(race, performance.now());
  countdownBeeps(audio);
  hud.msg.textContent = '';
}

function inRect(click, rect) {
  return click && click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
}

function updateHud() {
  const player = race.player;
  hud.lap.textContent = player.finished ? `LAP ${TOTAL_LAPS}/${TOTAL_LAPS}` : `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;
  hud.speed.textContent = `${player.speedKmh} km/h`;
  hud.pos.textContent = `P${racePosition(race, player)}/4`;
  hud.time.textContent = formatTime(race.phase === PHASE.RACING || race.phase === PHASE.FINISHED ? race.raceTime : 0);
  drawMinimap(mapCtx, race, mapCanvas.width, mapCanvas.height);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  // First gesture unlocks audio.
  if (input.keys.size > 0 || input.click) startAudio(audio);
  if (pressed(input, 'm')) {
    audio.muted = !audio.muted;
    setMuted(audio, audio.muted);
  }

  if (race.phase === PHASE.TITLE) {
    if (pressed(input, 'Enter') || inRect(input.click, startButtonRect(canvas.width))) {
      startRace();
    }
    input.click = null;
    render(renderer, race, race.player, now);
    renderTitle(renderer.ctx, canvas.width, canvas.height, now);
    updateHud();
    requestAnimationFrame(frame);
    return;
  }

  if (race.phase === PHASE.FINISHED) {
    if (pressed(input, 'Enter') || inRect(input.click, againButtonRect(canvas.width))) {
      startRace();
    }
    input.click = null;
    stopEngineSound(audio);
    render(renderer, race, race.player, now);
    renderFinish(renderer.ctx, canvas.width, canvas.height, race);
    updateHud();
    requestAnimationFrame(frame);
    return;
  }

  if (pressed(input, 'p')) paused = !paused;
  if (paused) {
    render(renderer, race, race.player, now);
    renderer.ctx.fillStyle = 'rgba(10,18,30,0.6)';
    renderer.ctx.fillRect(0, 0, canvas.width, canvas.height);
    renderer.ctx.fillStyle = '#fff';
    renderer.ctx.font = 'bold 44px sans-serif';
    renderer.ctx.textAlign = 'center';
    renderer.ctx.fillText('PAUSED — press P', canvas.width / 2, canvas.height / 2);
    updateHud();
    requestAnimationFrame(frame);
    return;
  }

  const racing = race.phase === PHASE.RACING;
  const player = race.player;

  if (racing) {
    // Player.
    drive(player, drivingInput(input), dt);
    // Rivals.
    for (let i = 1; i < cars.length; i++) {
      const def = DRIVERS[i - 1];
      drive(cars[i], driveAI(cars[i], def, player.progress, dt), dt);
    }
    for (const car of cars) stepCar(car, dt);
    separateCars(cars);

    // Skid marks + dust where cars slide or run wide.
    for (const car of cars) {
      if (car.drifting) addSkid(renderer, car.x, car.y, car.angle);
      if (car.offroad && Math.hypot(car.vx, car.vy) > 80 && Math.random() < 0.5) {
        addDust(renderer, car.x + (Math.random() - 0.5) * 20, car.y + (Math.random() - 0.5) * 20, true);
      }
    }

    // Reset to the road.
    if (pressed(input, 'r')) {
      const spot = pointAt(player.sample, 0);
      player.x = spot.x;
      player.y = spot.y;
      player.angle = headingAt(player.sample);
      player.vx = 0;
      player.vy = 0;
    }

    // Lap chime.
    if (player.lap > lastLapShown) {
      lastLapShown = player.lap;
      if (player.lap <= TOTAL_LAPS) {
        lapChime(audio);
        hud.msg.textContent = player.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${player.lap}`;
        setTimeout(() => { hud.msg.textContent = ''; }, 2000);
      }
    }
    updateEngineSound(audio, player.speedKmh, player.drifting);
  }

  updateRace(race, now, dt);

  // Finish fanfare, once, the moment the player crosses the line.
  if (player.finished && !fanfarePlayed) {
    fanfarePlayed = true;
    finishFanfare(audio);
  }

  // Countdown lights tick.
  if (race.phase === PHASE.COUNTDOWN) {
    stopEngineSound(audio);
    render(renderer, race, race.player, now);
    renderCountdown(renderer.ctx, canvas.width, canvas.height, now - race.countdownStart);
  } else {
    render(renderer, race, race.player, now);
  }
  updateHud();
  requestAnimationFrame(frame);
}

buildCars();
requestAnimationFrame(frame);
