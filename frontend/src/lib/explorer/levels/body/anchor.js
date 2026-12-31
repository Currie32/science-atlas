// Where things sit in the whole-body level: pure maths, no randomness. 1 unit = 1 cm, the body's axes (y up, front -x, left +z,
// feet at y = 0, the midline at z = 0; kit/body.js).
//
// The brain: the brain level's own origin is at BRAIN_AT (kit/body.js brainAnchor), a point p of the left hemisphere (brain units) is at
// BRAIN_AT + p * CM_PER_UNIT, the right hemisphere is the mirror in z. 6c2 hangs the brain level under this with the same numbers.
//
// The spinal cord: a swept tube with an elliptical cross-section, from the lower end of the brainstem to the conus medullaris. It lies
// in the midline plane (z = 0) behind the trunk's middle and follows its own smooth line (step 6s58), not the skin of the back: from the
// brainstem's end, in the direction in which the brainstem ends, a gentle forward bow through the neck, a gentle backward bow in the
// chest, and forward again toward the tip. The shape of the line is our estimate (no measured source of the cord's depth). Sources:
//   length: 42.3 cm, the mean of 73 men, from the top of the cord to its tip (Boonpirak & Apinhasmit 1994, `boonpirak-1994`)
//   end: opposite the disc between L1 and L2 on average (Boonpirak 1994); the lower third of L1 on MRI (Saifuddin 1998, `saifuddin-1998`)
//   widths: transverse 13.3 mm at C5, 8.3 mm at T8, 9.4 mm at L3; front-to-back 7.4, 6.3 and 7.5 mm (Frostell 2016, `frostell-2016`);
//   the enlargements at C5 and in the lumbar cord (Ko 2004, `ko-2004`)
// The line's shape and depth, the place of each width along the cord, the 11 mm at the top and the rounded end are drawn without a source.
import { bodySd, FIG, BRAIN_CM_PER_UNIT } from '../../kit/body.js';

export const CM_PER_UNIT = BRAIN_CM_PER_UNIT;
export const CORD_LENGTH = 42.3;   // cm, from the top to the tip (men, Boonpirak 1994)
// widths along the cord: [fraction of the length from the top, transverse diameter, front-to-back diameter] in mm. C5, T8 and L3 are
// Frostell 2016's; the fractions (C5 near the top, T8 in the middle of the thoracic cord, L3 low) and the other rows are drawn
const WIDTHS = [
  [0.0, 11.0, 8.0],
  [0.14, 13.3, 7.4],     // C5: the cervical enlargement
  [0.3, 10.5, 7.0],
  [0.45, 9.0, 6.5],
  [0.62, 8.3, 6.3],      // T8
  [0.78, 8.8, 6.9],
  [0.88, 9.4, 7.5],      // L3: the lumbar enlargement
  [1.0, 7.4, 6.2],
];
const CONUS_FROM = 0.9;   // the last tenth is the conus: it closes like the end of an egg

const sstep = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
function knotAt(rows, u, col) {
  if (u <= rows[0][0]) return rows[0][col];
  for (let i = 0; i < rows.length - 1; i++) {
    if (u <= rows[i + 1][0]) { const t = sstep((u - rows[i][0]) / (rows[i + 1][0] - rows[i][0])); return rows[i][col] + (rows[i + 1][col] - rows[i][col]) * t; }
  }
  return rows[rows.length - 1][col];
}
// half transverse and half front-to-back width (cm) at the fraction u of the cord's length
export function cordHalfWidths(u) {
  const cap = u <= CONUS_FROM ? 1 : Math.sqrt(Math.max(0, 1 - ((u - CONUS_FROM) / (1 - CONUS_FROM)) ** 2));
  return [knotAt(WIDTHS, u, 1) / 20 * cap, knotAt(WIDTHS, u, 2) / 20 * cap];
}

// x of the skin of the back (the largest x with sd < 0) on the midline at height y
export function backX(frame, y) {
  let x = 40;
  while (x > -10 && bodySd(x, y, 0, frame) >= 0) x -= 0.5;
  let lo = x, hi = x + 0.5;   // sd < 0 at lo, >= 0 at hi
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (bodySd(m, y, 0, frame) < 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// The knots of the cord's own line below the brainstem's end, [y, x] in cm for a man of the figures' stature (a positive x is toward the
// back): the middle of the neck (forward of the straight line from the top to the neck's base), the neck's base, two in the chest (the
// backward bow), the loin and below the tip. Our estimate: no knot is from a measurement.
const KNOTS = [[154, 3.5], [147, 5.0], [139, 6.65], [131, 7.6], [124, 7.25], [117, 6.1]];
const TOP_SLOPE = Math.tan(4 * Math.PI / 180);   // the direction of the line at the top: 4 degrees back of straight down, as the brainstem's lower end

// x as a function of y: the cubic spline through `points` [y, x] (from the top down), with slope `slope0` (dx per cm downward) at the
// first and no curvature at the last, so that its direction and its bend change smoothly everywhere
function spline(points, slope0) {
  const n = points.length, t = points.map(p => points[0][0] - p[0]), x = points.map(p => p[1]);
  const b = new Array(n), c = new Array(n), d = new Array(n), M = new Array(n);
  const h = i => t[i + 1] - t[i];
  b[0] = 2 * h(0); c[0] = h(0); d[0] = 6 * ((x[1] - x[0]) / h(0) - slope0);
  for (let i = 1; i < n; i++) {
    const a = i < n - 1 ? h(i - 1) : 0;
    b[i] = i < n - 1 ? 2 * (h(i - 1) + h(i)) : 1;
    c[i] = i < n - 1 ? h(i) : 0;
    d[i] = i < n - 1 ? 6 * ((x[i + 1] - x[i]) / h(i) - (x[i] - x[i - 1]) / h(i - 1)) : 0;
    const m = a / b[i - 1]; b[i] -= m * c[i - 1]; d[i] -= m * d[i - 1];
  }
  M[n - 1] = d[n - 1] / b[n - 1];
  for (let i = n - 2; i >= 0; i--) M[i] = (d[i] - c[i] * M[i + 1]) / b[i];
  return y => {
    const u = points[0][0] - y;
    let i = 0; while (i < n - 2 && u > t[i + 1]) i++;
    const H = h(i), A = (t[i + 1] - u) / H, B = 1 - A;
    return A * x[i] + B * x[i + 1] + ((A ** 3 - A) * M[i] + (B ** 3 - B) * M[i + 1]) * H * H / 6;
  };
}

// The cord's middle line from `top` (the lower end of the brainstem, in cm) down CORD_LENGTH cm along the curve:
// { points: [[x, y, 0]], len: [length from the top at each point], tip }
export function cordLine(frame, top, step = 0.35) {
  const s = frame.stature / FIG.stature;
  const xAt = spline([[top[1], top[0]], ...KNOTS.map(([y, x]) => [y * s, x * s])], TOP_SLOPE);
  const point = y => [xAt(y), y, 0];
  const points = [[top[0], top[1], 0]], len = [0];
  let y = top[1], total = 0;
  while (total < CORD_LENGTH - 1e-9) {
    // go down in y until the path has grown by `step` (or to the end)
    const p0 = points[points.length - 1], want = Math.min(step, CORD_LENGTH - total);
    let lo = 0, hi = want * 1.2;   // y distance
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, q = point(y - m); if (Math.hypot(q[0] - p0[0], q[1] - p0[1]) < want) lo = m; else hi = m; }
    y -= (lo + hi) / 2;
    const q = point(y);
    points.push(q); total += Math.hypot(q[0] - p0[0], q[1] - p0[1]); len.push(total);
  }
  return { points, len, tip: points[points.length - 1] };
}

// The cord as indexed geometry: rings of `radial` points round each point of the line, in an ellipse (transverse across z, front-to-back
// in the plane of the line). The top ring is closed by a flat cap (it lies inside the brainstem), the tip by the narrowing of the conus.
export function cordMesh(line, radial = 16) {
  const { points, len } = line, n = points.length, total = len[n - 1];
  const pos = new Float32Array((n * radial + 2) * 3), idx = [];
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty); tx /= l; ty /= l;
    const nx = -ty, ny = tx;   // in the plane, across the line
    const [hz, hn] = cordHalfWidths(len[i] / total);
    for (let j = 0; j < radial; j++) {
      const t = j / radial * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), o = (i * radial + j) * 3;
      pos[o] = points[i][0] + nx * hn * c; pos[o + 1] = points[i][1] + ny * hn * c; pos[o + 2] = hz * s;
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + (j + 1) % radial, c = a + radial, d = b + radial;
    idx.push(a, c, b, b, c, d);
  }
  // the top cap (a fan round its middle) and the tip (the last ring is a point of zero width: its vertices coincide, so close it with a middle point)
  const topC = n * radial, tipC = n * radial + 1;
  pos.set([points[0][0], points[0][1], 0], topC * 3); pos.set([points[n - 1][0], points[n - 1][1], 0], tipC * 3);
  for (let j = 0; j < radial; j++) { idx.push(topC, j, (j + 1) % radial); idx.push(tipC, (n - 1) * radial + (j + 1) % radial, (n - 1) * radial + j); }
  return { position: pos, index: new Uint32Array(idx) };
}
