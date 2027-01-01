// One smooth warp of space for the beating left heart (step mv-3a; plans/heart/mv-3-beat.md): where a point of the baked (still) heart is
// at a moment of the beat. Plain arithmetic and smoothsteps from the position alone, no data and no randomness, so that part 2 can write the
// same function in the shaders of the wall, meshwork, muscles, floor of the atrium and curtain. No imports: the browser's runtime may use it.
// p' = warp(p, state), state = { travel (mm), ap, side (ring scale), squeeze (0 filled .. 1 emptied), heads (how far the muscles'
// heads have drawn up, 0 .. 1) } as beat.js gives. 1 unit = 1 mm,
// y up, the ring near y = 0, the inner tip at y = -97, the long axis x = z = 0.
//
//  - along the axis: the ring comes down by `travel`, the tip does not move; in between the share grows with height, half at the muscle bases
//    (y = -52), so that the muscles shorten (measured: about a quarter);
//  - across: the chamber narrows by up to 9 mm at its widest (inner width about 53 -> 35 mm, Kawel-Boehm 2020), nothing at the ring and at the
//    tip; in the wall each ring of tissue keeps its volume (it thickens);
//  - the ring's own size (ap, side) scales the points near it, front to back and side to side;
//  - each papillary muscle is carried by the move of its own axis: its base as the wall there, its heads toward the ring and toward the other
//    muscle (our figures, from what keeps the cords' length: plan, "Next round").

// how the ring's travel is shared out along the axis (monotone cubic through y = -97, -52, -8): 0 at the tip, 1 at and above the ring
const Y = [-97, -52, -8], L = [0, 0.5, 1], M = [0.008, 0.012, 0];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// [share of the travel at height y, its slope]
export function travelShare(y) {
  if (y <= Y[0]) return [0, 0];
  if (y >= Y[2]) return [1, 0];
  const i = y < Y[1] ? 0 : 1, h = Y[i + 1] - Y[i], s = (y - Y[i]) / h, s2 = s * s, s3 = s2 * s;
  const v = L[i] * (2 * s3 - 3 * s2 + 1) + M[i] * h * (s3 - 2 * s2 + s) + L[i + 1] * (3 * s2 - 2 * s3) + M[i + 1] * h * (s3 - s2);
  const d = (L[i] * (6 * s2 - 6 * s) + M[i] * h * (3 * s2 - 4 * s + 1) + L[i + 1] * (6 * s - 6 * s2) + M[i + 1] * h * (3 * s2 - 2 * s)) / h;
  return [v, d];
}

// the chamber's compact inner radius at depth h (the same numbers as ventricleShape.js, which the test compares)
export const CHAMBER = { radius: 26.5, full: 28, apex: 97, narrow: 9 };
export function chamberRadius(h) {
  if (h <= CHAMBER.full) return CHAMBER.radius;
  const k = clamp((h - CHAMBER.full) / (CHAMBER.apex - CHAMBER.full));
  return CHAMBER.radius * Math.pow(Math.max(0, 1 - Math.pow(k, 1.8)), 0.7);
}

// the move of the wall (axis and across; not the muscles, not the ring's size)
function wallMove(x, y, z, s, out) {
  const [share, slope] = travelShare(y);
  const y2 = y - s.travel * share;
  const r = Math.hypot(x, z);
  let x2 = x, z2 = z;
  // the inward move starts under the ring, is whole through the mid chamber and ends toward the tip
  const f = (1 - smooth(-20, -6, y)) * smooth(-96, -62, y);
  const stretch = 1 - s.travel * slope;
  if (r > 1e-6 && (f > 0 || stretch < 1)) {
    const a = Math.max(chamberRadius(-y), 8), d = s.squeeze * CHAMBER.narrow * f, k = Math.min(r, a + 3) / a;
    const inner = r * (1 - (d / a) * (1.25 - 0.25 * k * k));
    const a2 = a - d, wall = Math.sqrt(Math.max(0, a2 * a2 + (r * r - a * a) / stretch));
    const r2 = r >= a + 3 ? wall : mix(inner, wall, smooth(a - 3, a + 3, r));
    x2 = x * (r2 / r); z2 = z * (r2 / r);
  }
  out[0] = x2 - x; out[1] = y2 - y; out[2] = z2 - z;
  return out;
}

// the two muscles (the same places as mitralMuscles.js, which the test compares): base, fork and the middle of the two heads, as baked (the
// heads are drawn 2.8 mm low at 0.35 open); `heads`: the move of the heads relative to the ring when the ventricle has emptied
export const MUSCLE_AXES = [
  { which: 'al', base: [8, -52, 20], fork: [7, -37, 14], top: [4.5, -26.55, 10.9], heads: [-1.5, 5.5, -2.2] },
  { which: 'pm', base: [8, -52, -20], fork: [7.5, -36.5, -13.5], top: [6, -25.6, -10.5], heads: [-0.5, 5.5, 3] },
];

// move of a muscle axis at height y: the base as the wall there, the heads as given, going over between them
function muscleMove(m, y, s, out) {
  wallMove(m.base[0], m.base[1], m.base[2], s, out);
  const k = smooth(m.base[1], m.top[1], y);
  out[0] = mix(out[0], s.heads * m.heads[0], k);
  out[1] = mix(out[1], -s.travel + s.heads * m.heads[1], k);
  out[2] = mix(out[2], s.heads * m.heads[2], k);
  return out;
}

// where a muscle's axis is at height y (its x and z)
function axisAt(m, y) {
  const lo = y < m.fork[1] ? m.base : m.fork, hi = y < m.fork[1] ? m.fork : m.top;
  const t = clamp((y - lo[1]) / (hi[1] - lo[1]));
  return [mix(lo[0], hi[0], t), mix(lo[2], hi[2], t)];
}

const TMP = [0, 0, 0];
export function warp(p, s, out = [0, 0, 0]) {
  const x = p[0], y = p[1], z = p[2];
  wallMove(x, y, z, s, out);
  // the ring's size: near its height, and out to a little beyond it
  const r = Math.hypot(x, z), w = (1 - smooth(5, 20, Math.abs(y))) * (1 - smooth(24, 36, r));
  if (w > 0) { out[0] += w * (s.ap - 1) * x; out[2] += w * (s.side - 1) * z; }
  // a papillary muscle and its cords' roots are carried with its axis (not squashed by the move across), and swell a little as they shorten
  for (const m of MUSCLE_AXES) {
    if (y < -64 || y > -5) break;
    const [ax, az] = axisAt(m, y), dist = Math.hypot(x - ax, z - az);
    const wm = (1 - smooth(6, 13, dist)) * smooth(-64, -52, y) * (1 - smooth(-12, -5, y));
    if (wm <= 0) continue;
    muscleMove(m, y, s, TMP);
    const swell = 0.1 * s.squeeze * smooth(-52, -40, y) * (1 - smooth(-30, -18, y));
    out[0] = mix(out[0], TMP[0] + (x - ax) * swell, wm);
    out[1] = mix(out[1], TMP[1], wm);
    out[2] = mix(out[2], TMP[2] + (z - az) * swell, wm);
  }
  out[0] += x; out[1] += y; out[2] += z;
  return out;
}
