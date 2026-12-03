// Race state: countdown lights, laps, positions, timing and the finish.
// Progress is a continuous distance along the centreline so a lap only counts when
// the car actually drives the whole loop — cutting across the infield cannot bank a
// lap, because per-frame progress is capped at what the car could really travel.

import { TRACK_SAMPLES, TRACK_LENGTH, CUMULATIVE, nearestSample } from './track.js';

export const TOTAL_LAPS = 3;
export const COUNTDOWN_MS = 3000;

export const PHASE = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  FINISHED: 'finished',
};

export function makeRace(cars) {
  return {
    phase: PHASE.TITLE,
    cars,
    countdownStart: 0,
    raceStart: 0,
    raceTime: 0,
    player: cars[0],
    // Per-car progress bookkeeping.
    prevSample: cars.map((c) => c.sample),
    results: [],
    winner: null,
    // Best lap tracking for the player.
    lapTimes: [],
  };
}

export function startCountdown(race, now) {
  race.phase = PHASE.COUNTDOWN;
  race.countdownStart = now;
  for (const car of race.cars) {
    car.progress = 0;
    car.lap = 1;
    car.finished = false;
    car.finishTime = null;
    car.lapStartTime = 0;
    car.vx = 0;
    car.vy = 0;
  }
  race.prevSample = race.cars.map((c) => c.sample);
  race.results = [];
  race.winner = null;
  race.lapTimes = [];
  race.lastLapTime = null;
  race.bestLapTime = null;
}

export function updateRace(race, now, dt) {
  if (race.phase === PHASE.COUNTDOWN) {
    if (now - race.countdownStart >= COUNTDOWN_MS) {
      race.phase = PHASE.RACING;
      race.raceStart = now;
      for (const car of race.cars) car.lapStartTime = now;
    }
    return;
  }
  if (race.phase !== PHASE.RACING) return;

  race.raceTime = (now - race.raceStart) / 1000;

  for (let i = 0; i < race.cars.length; i++) {
    const car = race.cars[i];
    if (car.finished) continue;
    const near = nearestSample(car.x, car.y, car.sample);
    car.sample = near.index;
    // Signed sample delta, wrapped to the short way round the loop.
    let delta = car.sample - race.prevSample[i];
    if (delta > TRACK_SAMPLES / 2) delta -= TRACK_SAMPLES;
    if (delta < -TRACK_SAMPLES / 2) delta += TRACK_SAMPLES;
    // Cap the step at what the car could cover in one frame, so a teleport across
    // the infield (or a nearest-sample jump on a hairpin) banks no distance.
    const maxStep = Math.ceil((Math.hypot(car.vx, car.vy) * dt + 30) / (TRACK_LENGTH / TRACK_SAMPLES)) + 2;
    if (Math.abs(delta) > maxStep) delta = 0;
    race.prevSample[i] = car.sample;
    car.progress += (delta / TRACK_SAMPLES) * TRACK_LENGTH;

    const lap = Math.floor(car.progress / TRACK_LENGTH) + 1;
    if (lap > car.lap) {
      // Per-car lap clock: a rival crossing the line must not reset the
      // player's own lap time (a shared clock once showed a 4.78 s "best lap"
      // for a ~14 s lap).
      const lapTime = (now - car.lapStartTime) / 1000;
      car.lapStartTime = now;
      if (car.isPlayer) {
        race.lapTimes.push(lapTime);
        race.lastLapTime = lapTime;
        if (race.bestLapTime === null || lapTime < race.bestLapTime) race.bestLapTime = lapTime;
      }
      car.lap = lap;
    }
    if (car.progress >= TOTAL_LAPS * TRACK_LENGTH) {
      car.finished = true;
      car.finishTime = (now - race.raceStart) / 1000;
      race.results.push(car);
      if (!race.winner) race.winner = car;
    }
  }

  // Everyone home, or the player home and the stragglers given their places: end it.
  if (race.player.finished && race.results.length === race.cars.length) {
    race.phase = PHASE.FINISHED;
  } else if (race.player.finished && race.raceTime - race.player.finishTime > 20) {
    for (const car of race.cars) {
      if (!car.finished) {
        car.finished = true;
        car.finishTime = null;
        race.results.push(car);
      }
    }
    race.phase = PHASE.FINISHED;
  }
}

// Race position of a car, 1-based, by total progress (finished cars first, in the
// order they crossed the line).
export function racePosition(race, car) {
  const ordered = [...race.cars].sort((a, b) => {
    if (a.finished && !b.finished) return -1;
    if (!a.finished && b.finished) return 1;
    if (a.finished && b.finished) return (a.finishTime ?? 1e9) - (b.finishTime ?? 1e9);
    return b.progress - a.progress;
  });
  return ordered.indexOf(car) + 1;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

// Sample index the car is nearest to, for the minimap dot.
export function sampleOf(car) {
  return car.sample;
}

export { CUMULATIVE };
