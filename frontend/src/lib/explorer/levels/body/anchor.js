// Where things sit in the whole-body level: pure maths, no randomness. 1 unit = 1 cm, the body's axes (y up, front -x, left +z,
// feet at y = 0, the midline at z = 0; kit/body.js).
//
// The brain: the brain level's own origin is at BRAIN_AT (kit/body.js brainAnchor), a point p of the left hemisphere (brain units) is at
// BRAIN_AT + p * CM_PER_UNIT, the right hemisphere is the mirror in z. 6c2 hangs the brain level under this with the same numbers.
//
// The spinal cord: a swept tube with an elliptical cross-section, from the lower end of the brainstem to the conus medullaris. It lies
// in the midline plane (z = 0) behind the trunk's middle, a set distance in from the skin of the back (the distance is the shape of
// the spine: nearest to the back at the thoracic hump, kyphosis; further in at the neck and the loin, lordosis). Sources:
//   length: 42.3 cm, the mean of 73 men, from the top of the cord to its tip (Boonpirak & Apinhasmit 1994, `boonpirak-1994`)
//   end: opposite the disc between L1 and L2 on average (Boonpirak 1994); the lower third of L1 on MRI (Saifuddin 1998, `saifuddin-1998`)
//   widths: transverse 13.3 mm at C5, 8.3 mm at T8, 9.4 mm at L3; front-to-back 7.4, 6.3 and 7.5 mm (Frostell 2016, `frostell-2016`);
//   the enlargements at C5 and in the lumbar cord (Ko 2004, `ko-2004`)
// The depth in from the skin, the place of each width along the cord, the 11 mm at the top and the rounded end are drawn without a source.
import { bodySd, BRAIN_CM_PER_UNIT } from '../../kit/body.js';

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

// how far in from the skin of the back the middle of the cord lies, by height (cm): [y, depth]. Thoracic kyphosis (the spine bows back
// between the shoulders and the waist) is the nearest, 3.9 cm; the neck and the loin curve forward (lordosis), so the cord lies deeper.
// The top value is made to meet the brainstem.
const DEPTH = [[156.0, 5.0], [151.7, 4.5], [143.0, 4.1], [133.0, 3.9], [124.0, 4.5], [116.0, 5.4], [106.0, 6.2]];
const depthAt = (y, topY, topDepth) => {
  const rows = [[topY, topDepth], ...DEPTH.filter(r => r[0] < topY - 3)];
  if (y >= rows[0][0]) return rows[0][1];
  for (let i = 0; i < rows.length - 1; i++) if (y >= rows[i + 1][0]) return rows[i][1] + (rows[i + 1][1] - rows[i][1]) * sstep((rows[i][0] - y) / (rows[i][0] - rows[i + 1][0]));
  return rows[rows.length - 1][1];
};

// The cord's middle line from `top` (the lower end of the brainstem, in cm) down CORD_LENGTH cm along the curve:
// { points: [[x, y, 0]], len: [length from the top at each point], tip }
export function cordLine(frame, top, step = 0.35) {
  const topDepth = backX(frame, top[1]) - top[0];
  const point = y => [backX(frame, y) - depthAt(y, top[1], topDepth), y, 0];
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
