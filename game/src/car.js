// Car physics: one car, player or AI. Top-down arcade handling with a drift model:
// the velocity splits into forward and lateral parts; the road grips the lateral
// part hard, grass barely grips it, and the handbrake lets the tail step out.

import { TRACK_HALF, nearestSample } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

// Tuning, in world units (pixels, seconds). Top speed ~ 560 px/s ≈ 201 km/h on the HUD.
const ENGINE_ACCEL = 420;
const REVERSE_ACCEL = 260;
const BRAKE_ACCEL = 620;
const DRAG = 0.22;
const ROLLING_DRAG = 18;
const GRIP_ROAD = 9.5;
const GRIP_GRASS = 2.2;
const GRIP_HANDBRAKE = 3.2;
const STEER_RATE = 2.6;
const MAX_SPEED = 560;
const MAX_REVERSE = 140;

export function makeCar(def) {
  return {
    name: def.name,
    color: def.color,
    number: def.number,
    isPlayer: !!def.isPlayer,
    x: def.x,
    y: def.y,
    angle: def.angle,
    vx: 0,
    vy: 0,
    steer: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    offroad: false,
    drifting: false,
    speedKmh: 0,
    // Race progress, maintained by race.js: nearest sample index + lap distance.
    sample: 0,
    progress: 0,
    lap: 1,
    finished: false,
    finishTime: null,
    // Skid / dust particles this car emitted this frame (render.js consumes them).
    skid: 0,
  };
}

// Steering input: -1 (left) .. 1 (right). Throttle 0..1, brake 0..1.
export function drive(car, input, dt) {
  car.steer = input.steer;
  car.throttle = input.throttle;
  car.brake = input.brake;
  car.handbrake = !!input.handbrake;
}

export function stepCar(car, dt) {
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const rightX = -forwardY;
  const rightY = forwardX;

  // Split velocity into forward and lateral components.
  let vForward = car.vx * forwardX + car.vy * forwardY;
  let vLateral = car.vx * rightX + car.vy * rightY;

  // Where is the car: road or grass?
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.offroad = near.distance > TRACK_HALF + 6;

  // Engine / brake along the heading.
  if (car.throttle > 0) {
    const accel = car.offroad ? ENGINE_ACCEL * 0.45 : ENGINE_ACCEL;
    vForward += accel * car.throttle * dt;
  }
  if (car.brake > 0) {
    if (vForward > 5) {
      vForward -= BRAKE_ACCEL * car.brake * dt;
    } else {
      vForward -= REVERSE_ACCEL * car.brake * dt;
    }
  }
  if (car.throttle === 0 && car.brake === 0) {
    vForward -= ROLLING_DRAG * Math.sign(vForward) * dt;
    if (Math.abs(vForward) < 2) vForward = 0;
  }

  // Drag grows with speed; grass drags much harder.
  const drag = DRAG + (car.offroad ? 0.55 : 0);
  vForward -= vForward * drag * dt;

  // Clamp speed.
  const cap = car.offroad ? MAX_SPEED * 0.55 : MAX_SPEED;
  if (vForward > cap) vForward = cap;
  if (vForward < -MAX_REVERSE) vForward = -MAX_REVERSE;

  // Steering: stronger at speed, useless standing still, reversed in reverse.
  const speedFactor = Math.min(1, Math.abs(vForward) / 180);
  const steerAmount = car.steer * STEER_RATE * speedFactor * dt * (vForward < 0 ? -1 : 1);
  car.angle += steerAmount * (car.handbrake ? 1.5 : 1);

  // Lateral grip: the road kills sideways slide, grass and the handbrake let it live.
  const grip = car.handbrake ? GRIP_HANDBRAKE : car.offroad ? GRIP_GRASS : GRIP_ROAD;
  vLateral *= Math.max(0, 1 - grip * dt);
  car.drifting = Math.abs(vLateral) > 60 && Math.abs(vForward) > 120;
  car.skid = car.drifting ? Math.abs(vLateral) : 0;

  // Recompose velocity from the (possibly rotated) heading.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  car.vx = fx * vForward + rx * vLateral;
  car.vy = fy * vForward + ry * vLateral;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Keep cars inside the world.
  car.x = Math.max(30, Math.min(2570, car.x));
  car.y = Math.max(30, Math.min(1770, car.y));

  car.speedKmh = Math.round(Math.abs(vForward) * 0.36);
}

// Simple circle push-apart so cars cannot drive through each other.
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = CAR_LENGTH * 0.9;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        // Swap a little speed along the push so bumps feel physical.
        const aAlong = a.vx * nx + a.vy * ny;
        const bAlong = b.vx * nx + b.vy * ny;
        const swap = (aAlong - bAlong) * 0.3;
        a.vx -= nx * swap;
        a.vy -= ny * swap;
        b.vx += nx * swap;
        b.vy += ny * swap;
      }
    }
  }
}
