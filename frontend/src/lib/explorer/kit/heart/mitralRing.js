// The mitral valve's ring (step mv-1): a D-shaped saddle. Pure, seeded; 1 unit = 1 mm.
// Frame of the whole valve: origin at the ring's middle, +y into the atrium, -x to the aorta, z along the line between the commissures
// (+z the anterolateral one). The turn into the body's axes comes in step mv-4.
//
// Numbers (plans/heart/PLAN-mitral-valve.md, "Numbers checked"): front to back 34 ± 4 mm, side to side 38 mm, length round 122 ± 14 mm,
// height of the saddle 8.9 ± 2.4 mm, bend between the front and back halves 141 ± 17 degrees (Henry 2022, 378 men, 3D echo). Drawn:
// front to back 32 mm (inside 1 SD, so that the leaflets' measured lengths close), side to side 38 mm, height 8.9 mm. The front half
// is flat (the D's straight side, next to the aorta).
import { makeNoise3 } from '../noise.js';

export const RING = { ap: 32, width: 38, height: 8.9, backPeak: 4.0, anteriorShare: 0.36 };
const N = 720;

// the flat D in the x-z plane, from the front middle toward +z and round
function planar() {
  const a = RING.ap / 2, b = RING.width / 2, pts = [];
  const quarter = (fx, fz, rev) => {
    const q = [];
    for (let i = 0; i < N / 4; i++) {
      const t = (rev ? (N / 4 - i) : i) / (N / 4) * Math.PI / 2, sz = Math.sin(t);
      const x = fx < 0 ? -a * Math.sqrt(Math.max(0, 1 - sz ** 4)) : a * Math.cos(t);
      q.push([x, fz * b * sz]);
    }
    return q;
  };
  pts.push(...quarter(-1, 1, false));   // front middle -> +z side
  pts.push(...quarter(1, 1, true));     // +z side -> back middle
  pts.push(...quarter(1, -1, false));   // back middle -> -z side
  pts.push(...quarter(-1, -1, true));   // -z side -> front middle
  return pts;
}

const lengths = p => { const L = [0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; L.push(L[i] + Math.hypot(...a.map((v, k) => b[k] - v))); } return L; };

// The saddle: the height of the ring against the distance round it from the front middle (as a share of the whole length, -0.5 .. 0.5):
// high at the front middle and the back middle, lowest at the two commissures (share +/- anteriorShare / 2).
function saddle(share) {
  const sc = RING.anteriorShare / 2, a = Math.abs(share);
  const h = a <= sc ? RING.height * (0.5 + 0.5 * Math.cos(Math.PI * a / sc)) : RING.backPeak * (0.5 - 0.5 * Math.cos(Math.PI * (a - sc) / (0.5 - sc)));
  return h - RING.height / 2;
}

function build() {
  const flat = planar(), Lf = lengths(flat), P = Lf[flat.length];
  let pts = flat.map(([x, z], i) => { const share = Lf[i] / P; return [x, saddle(share > 0.5 ? share - 1 : share), z]; });
  // resample by the 3D arc length, so that u runs evenly round the ring
  const L = lengths(pts), total = L[pts.length], out = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = (i / N) * total;
    while (L[j + 1] < s) j++;
    const a = pts[j], b = pts[(j + 1) % pts.length], t = (s - L[j]) / (L[j + 1] - L[j] || 1);
    out.push(a.map((v, k) => v + (b[k] - v) * t));
  }
  return { pts: out, length: total };
}
const R = build();
export const RING_LENGTH = R.length;

// the point of the ring at u (0 = front middle, rising toward +z, 1 = once round)
export function ringPoint(u) {
  const t = (((u % 1) + 1) % 1) * N, i = Math.floor(t), f = t - i, a = R.pts[i % N], b = R.pts[(i + 1) % N];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// the horizontal unit direction from the ring's middle out to the ring at u, and the ring's own direction there
export function ringTangent(u) {
  const a = ringPoint(u - 0.002), b = ringPoint(u + 0.002), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  return d.map(v => v / l);
}
export function ringOutward(u) {
  const t = ringTangent(u), x = t[2], z = -t[0], l = Math.hypot(x, z);   // the tangent turned a quarter turn in the x-z plane
  const p = ringPoint(u), sign = x * p[0] + z * p[2] > 0 ? 1 : -1;
  return [sign * x / l, 0, sign * z / l];
}

// how far the cut wall of the ventricle hangs under the ring behind (mm): the rim of mitral.js and the basal cords' start both use it
const wallNoise = makeNoise3('mitral-wall');
export function wallDepth(u) {
  const w = (((u % 1) + 1) % 1), a = Math.abs(w > 0.5 ? w - 1 : w), t = Math.min(1, Math.max(0, (a - 0.14) / 0.22)), back = t * t * (3 - 2 * t);
  return 1.2 + back * Math.max(0, 6.2 + 3.0 * wallNoise(u * 13, 8.8, 0.4) + 0.6 * wallNoise(u * 40, 4.4, 0.2));
}

// Measures of the built ring (the tests compare these with the table above).
export function ringMeasures() {
  const pts = R.pts, at = (f, sel) => pts.reduce((b, p) => (f(p) > f(b) ? p : b), pts[0]);
  const front = at(p => -p[0]), back = at(p => p[0]), side = at(p => p[2]), other = at(p => -p[2]);
  const ys = pts.map(p => p[1]);
  const height = Math.max(...ys) - Math.min(...ys);
  // the non-planar angle: from the two high points in the front-to-back plane to the middle of the side-to-side line
  const c = [(side[0] + other[0]) / 2, (side[1] + other[1]) / 2, (side[2] + other[2]) / 2];
  const v = front.map((x, k) => x - c[k]), w = back.map((x, k) => x - c[k]);
  const cos = (v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) / (Math.hypot(...v) * Math.hypot(...w));
  return { ap: back[0] - front[0], width: side[2] - other[2], length: R.length, height, angle: Math.acos(cos) * 180 / Math.PI, front, back, side, other };
}
