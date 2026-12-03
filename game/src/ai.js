// AI drivers: each rival follows the racing line with its own character — a different
// top speed, braking point and line offset — and a gentle rubber band that keeps the
// field close for a whole race without ever teleporting or cheating.

import { CENTRELINE, TRACK_SAMPLES, TRACK_LENGTH, headingAt, curvatureAhead, pointAt } from './track.js';

export const DRIVERS = [
  { name: 'Mira', color: '#2ec4b6', number: 7, topSpeed: 0.97, brakeEarly: 1.15, lineOffset: -14 },
  { name: 'Kiko', color: '#ff9f1c', number: 12, topSpeed: 0.93, brakeEarly: 1.0, lineOffset: 16 },
  { name: 'Bram', color: '#9b5de5', number: 23, topSpeed: 0.9, brakeEarly: 0.9, lineOffset: 0 },
];

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Decide throttle / brake / steer for one AI car this frame.
// `playerProgress` is the player's race progress, for the rubber band.
export function driveAI(car, def, playerProgress, dt) {
  void dt;
  const lookSamples = 26;
  const targetIndex = (car.sample + lookSamples) % TRACK_SAMPLES;

  // The racing line: hug the inside of the corner ahead, drift wide on the straight.
  const curve = curvatureAhead(car.sample, 55);
  const cornerOffset = Math.max(-30, Math.min(30, -curve * 2600));
  const target = pointAt(targetIndex, def.lineOffset + cornerOffset);

  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDiff(desired, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Target speed: full pace on the straight, slower the tighter the corner ahead.
  const corner = Math.abs(curvatureAhead(car.sample, 30));
  let targetSpeed = 560 * def.topSpeed;
  if (corner > 0.0012) targetSpeed = 300;
  else if (corner > 0.0006) targetSpeed = 420;

  // Rubber band: a rival far behind the player gets a little more pace, one far
  // ahead a little less, so the pack stays within sight either way.
  const gap = playerProgress - car.progress;
  if (gap > TRACK_LENGTH * 0.25) targetSpeed *= 1.05;
  else if (gap < -TRACK_LENGTH * 0.25) targetSpeed *= 0.94;

  const speed = Math.hypot(car.vx, car.vy);
  const brakeZone = corner > 0.0009 && speed > targetSpeed;

  return {
    steer,
    throttle: brakeZone ? 0 : 1,
    brake: brakeZone ? 1 : 0,
    handbrake: false,
  };
}

// Where a driver sits on the grid: AI cars take the back rows, the player leads.
export function gridOrder() {
  return [
    { name: 'You', color: '#e5484d', number: 1, isPlayer: true },
    DRIVERS[0],
    DRIVERS[1],
    DRIVERS[2],
  ];
}
