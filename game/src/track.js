// Lantern Loop track: the circuit's centreline, its geometry and its checkpoints.
// The loop is a closed Catmull-Rom spline through hand-placed control points, sampled
// into a dense polyline. Every other module asks this file where the road is: the
// distance from a point to the centreline, the nearest sample, and the racing line.

export const TRACK_WIDTH = 110;
export const TRACK_HALF = TRACK_WIDTH / 2;

// Control points of the Lantern Loop, in world pixels (world is 2600 x 1800).
// The shape: a long start straight along the south, a hairpin at the west end, a
// climbing esses section in the north, and a fast downhill kink back to the line.
const CONTROL_POINTS = [
  { x: 1300, y: 1520 }, // start/finish straight (south)
  { x: 1750, y: 1520 },
  { x: 2150, y: 1480 },
  { x: 2350, y: 1180 }, // east sweeper
  { x: 2280, y: 820 },
  { x: 2050, y: 560 }, // north-east kink
  { x: 1650, y: 420 },
  { x: 1250, y: 500 }, // north esses
  { x: 950, y: 340 },
  { x: 600, y: 480 },
  { x: 380, y: 820 }, // west hairpin approach
  { x: 420, y: 1180 },
  { x: 700, y: 1420 }, // south-west return
  { x: 1000, y: 1500 },
];

const SAMPLES_PER_SEGMENT = 48;

// Catmull-Rom interpolation between p1 and p2, with p0 and p3 as neighbours.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildCentreline() {
  const points = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      points.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  return points;
}

export const CENTRELINE = buildCentreline();
export const TRACK_SAMPLES = CENTRELINE.length;

// Cumulative distance along the centreline, in world pixels, for progress math.
export const CUMULATIVE = (() => {
  const out = new Array(TRACK_SAMPLES + 1).fill(0);
  for (let i = 1; i <= TRACK_SAMPLES; i++) {
    const a = CENTRELINE[i - 1];
    const b = CENTRELINE[i % TRACK_SAMPLES];
    out[i] = out[i - 1] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  return out;
})();

export const TRACK_LENGTH = CUMULATIVE[TRACK_SAMPLES];

// Heading (radians) of the road at a sample index.
export function headingAt(index) {
  const a = CENTRELINE[(index - 1 + TRACK_SAMPLES) % TRACK_SAMPLES];
  const b = CENTRELINE[(index + 1) % TRACK_SAMPLES];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

// Curvature ahead of a sample: average turn rate over the next stretch, radians per
// pixel. The AI brakes when this is high; the renderer uses it for kerb placement.
export function curvatureAhead(index, lookahead = 40) {
  const h0 = headingAt(index);
  const h1 = headingAt((index + lookahead) % TRACK_SAMPLES);
  let d = h1 - h0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d / lookahead;
}

// Nearest centreline sample to a world point, searching near a hint index first so
// the result stays continuous as a car drives (a full scan would jump across the
// infield on a hairpin). Falls back to a full scan when the hint is stale.
export function nearestSample(x, y, hint = 0) {
  let best = hint;
  let bestDist = Infinity;
  const WINDOW = 60;
  for (let k = -WINDOW; k <= WINDOW; k++) {
    const i = (hint + k + TRACK_SAMPLES) % TRACK_SAMPLES;
    const p = CENTRELINE[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  // If even the window's best is far away the hint was wrong: scan everything.
  if (bestDist > TRACK_HALF * TRACK_HALF * 9) {
    for (let i = 0; i < TRACK_SAMPLES; i++) {
      const p = CENTRELINE[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

// Signed lateral offset from the centreline at a sample: positive is left of the
// direction of travel. Used for grid slots, AI racing-line offsets and kerbs.
export function lateralOffset(x, y, index) {
  const p = CENTRELINE[index];
  const h = headingAt(index);
  const dx = x - p.x;
  const dy = y - p.y;
  return -Math.sin(h) * dx + Math.cos(h) * dy;
}

// A point on the road at a sample index, shifted sideways by `offset` pixels.
export function pointAt(index, offset = 0) {
  const p = CENTRELINE[((index % TRACK_SAMPLES) + TRACK_SAMPLES) % TRACK_SAMPLES];
  const h = headingAt(index);
  return { x: p.x - Math.sin(h) * offset, y: p.y + Math.cos(h) * offset };
}

// Grid slot for a car: two rows behind the start line, alternating sides.
export function gridSlot(slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -28 : 28;
  const behind = 26 + row * 52;
  const index = (TRACK_SAMPLES - Math.round(behind / (TRACK_LENGTH / TRACK_SAMPLES))) % TRACK_SAMPLES;
  const pos = pointAt(index, side);
  return { x: pos.x, y: pos.y, angle: headingAt(index) };
}

// Lantern posts ringing the circuit: decoration + the race's namesake. One post every
// few samples, alternating sides just outside the road edge.
export function lanternPosts() {
  const posts = [];
  for (let i = 0; i < TRACK_SAMPLES; i += 18) {
    const side = (i / 18) % 2 === 0 ? 1 : -1;
    const p = pointAt(i, side * (TRACK_HALF + 26));
    posts.push({ x: p.x, y: p.y, phase: (i / 18) % 4 });
  }
  return posts;
}

// Pine trees scattered outside the road, kept clear of the asphalt.
export function tracksideTrees() {
  const trees = [];
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 90; i++) {
    const x = 120 + rand() * 2360;
    const y = 120 + rand() * 1560;
    const near = nearestSample(x, y, 0);
    if (near.distance > TRACK_HALF + 55) {
      trees.push({ x, y, size: 14 + rand() * 16 });
    }
  }
  return trees;
}
