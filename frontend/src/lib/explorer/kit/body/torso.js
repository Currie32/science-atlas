// The torso: the core rows, the reliefs, ridges and grooves, the pectoral and back bands of the armpit, the trunk alone (torsoPiece, trunkSd).
// Frame: cm, body axes (y up, front -x, left +z), scaled with the stature.
// Tests: torso.test.js.
import { tubeSd, smin } from '../sdf.js';
import { sstep, smax, curveRows, ellipsoid } from './math.js';

// ---- the torso (step 6s4) ----
// The torso is a core (a stack of squared ellipses: the ribcage, the abdomen, the pelvis) with the surface anatomy of a lean adult man put on
// it as relief: each muscle or fold is a footprint in (y, |z|) that raises or sinks the skin along the core's own normal, by a height in cm
// (relief = displacement of the signed distance). Front reliefs act on the front half of the core, back reliefs on the back half.
// The core's sizes are ANSUR columns where a figure is named (chest, waist and hip breadths and depths, heights of the landmarks); the rest is
// "shape" (the artist's choice), like the rest of this file.
// the accumulated relief at a point: height (cm, positive = raised) and a bound of how fast it changes (used to keep the field a distance)
const _rl = { h: 0, s: 0 };
const SLOPE_MAX = 4;
const RELIEF_GAIN = 1.6;   // shape: how much the surface anatomy stands out (the skin is drawn translucent and softly lit: a 0.5 cm fold barely shows)
// a 'bump': an ellipse (half sizes across and along its axis, the axis turned by rot from +z toward +y) of height h, profile (1 - r^2)^p
// a 'region': a swelling over the outline of a muscle on the wall (a polygon [y, |z|, ...], mirrored across the midline), whose edges are soft: the outline is
// filled on a small grid, blurred (a Gaussian, sigma = w / 2) and the blurred mask m (0.5 on the outline) gives the height h * sstep(m) * (1 + dome * m2), where m2
// is the mask blurred 3 times as wide (the muscle is thicker in the middle). A blurred mask has none of the creases of a polygon's distance.
// the outline's corners are rounded: the points are the knots of a closed Catmull-Rom spline, sampled 8 times per segment
function smoothLoop(P) {
  const n = P.length / 2, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = [P[((i + n - 1) % n) * 2], P[((i + n - 1) % n) * 2 + 1]], p1 = [P[i * 2], P[i * 2 + 1]], p2 = [P[((i + 1) % n) * 2], P[((i + 1) % n) * 2 + 1]], p3 = [P[((i + 2) % n) * 2], P[((i + 2) % n) * 2 + 1]];
    for (let k = 0; k < 8; k++) {
      const t = k / 8, t2 = t * t, t3 = t2 * t;
      for (let c = 0; c < 2; c++) out.push(0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3));
    }
  }
  return out;
}
function insideLoop(P, y, z) {
  let inside = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    const yi = P[i], zi = P[i + 1], yj = P[j], zj = P[j + 1];
    if ((zi > z) !== (zj > z) && y < (yj - yi) * (z - zi) / (zj - zi) + yi) inside = !inside;
  }
  return inside;
}
function blur2(a, ny, nz, rad, sig) {
  const k = []; let sum = 0;
  for (let i = -rad; i <= rad; i++) { const v = Math.exp(-0.5 * i * i / (sig * sig)); k.push(v); sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { let v = 0; for (let i = -rad; i <= rad; i++) { const zz = z + i; v += k[i + rad] * (zz < 0 ? a[y * nz] : zz >= nz ? a[y * nz + nz - 1] : a[y * nz + zz]); } t[y * nz + z] = v; }
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { let v = 0; for (let i = -rad; i <= rad; i++) { const yy = y + i; v += k[i + rad] * (yy < 0 ? t[z] : yy >= ny ? t[(ny - 1) * nz + z] : t[yy * nz + z]); } o[y * nz + z] = v; }
  return o;
}
function makeMask(P, sigma, c) {
  const pad = Math.ceil(9 * sigma / c) * c;
  let lo = 1e9, hi = -1e9, zh = -1e9;
  for (let i = 0; i < P.length; i += 2) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); zh = Math.max(zh, P[i + 1]); }
  const kz = Math.ceil((zh + pad) / c), y0 = lo - pad, z0 = -kz * c, ny = Math.ceil((hi - lo + 2 * pad) / c) + 1, nz = 2 * kz + 1;   // z = 0 is a grid column: the mask is symmetric (no crease on the midline)
  const M = P.map((v, i) => i % 2 ? -v : v), a = new Float32Array(ny * nz);
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { const yy = y0 + y * c, zz = z0 + z * c; a[y * nz + z] = insideLoop(P, yy, zz) || insideLoop(M, yy, zz) ? 1 : 0; }
  const m1 = blur2(a, ny, nz, Math.ceil(3 * sigma / c), sigma / c), m2 = blur2(a, ny, nz, Math.ceil(9 * sigma / c), 3 * sigma / c);
  // the gradients at the grid nodes (central differences), interpolated bilinearly in sampleMask: the gradient of the bilinear mask itself is constant in a cell and steps
  // at every cell border (a faint line every 0.25 cm across the relief: the hairlines over the chest; step 6s10)
  const grad = A => {
    const gy = new Float32Array(A.length), gz = new Float32Array(A.length);
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) {
      const y1 = Math.min(ny - 1, y + 1), y2 = Math.max(0, y - 1), z1 = Math.min(nz - 1, z + 1), z2 = Math.max(0, z - 1);
      gy[y * nz + z] = (A[y1 * nz + z] - A[y2 * nz + z]) / ((y1 - y2) * c); gz[y * nz + z] = (A[y * nz + z1] - A[y * nz + z2]) / ((z1 - z2) * c);
    }
    return [gy, gz];
  };
  const [g1y, g1z] = grad(m1), [g2y, g2z] = grad(m2);
  return { y0, z0, c, ny, nz, m1, m2, g1y, g1z, g2y, g2z, yEnd: y0 + (ny - 1) * c, zEnd: z0 + (nz - 1) * c };
}
const _sm = { m: 0, my: 0, mz: 0, d: 0, dy: 0, dz: 0 };
function sampleMask(K, y, z) {
  const fy = (y - K.y0) / K.c, fz = (z - K.z0) / K.c;
  if (fy < 0 || fz < 0 || fy >= K.ny - 1 || fz >= K.nz - 1) return false;
  const iy = Math.floor(fy), iz = Math.floor(fz), ty = fy - iy, tz = fz - iz, n = K.nz, o = iy * n + iz;
  const bil = A => (A[o] * (1 - tz) + A[o + 1] * tz) * (1 - ty) + (A[o + n] * (1 - tz) + A[o + n + 1] * tz) * ty;
  _sm.m = bil(K.m1); _sm.d = bil(K.m2); _sm.my = bil(K.g1y); _sm.mz = bil(K.g1z); _sm.dy = bil(K.g2y); _sm.dz = bil(K.g2z);
  return true;
}
function addRelief(R, y, az, mF, mB) {
  const wgt = R.side === 'F' ? mF : R.side === 'B' ? mB : 1;
  if (wgt <= 0 || y < R.y0 || y > R.y1 || az > R.z1 || az < R.z0) return;
  if (R.mask) {
    if (!sampleMask(R.mask, y, az)) return;
    const x = (_sm.m - 0.1) / 0.8; if (x <= 0) return;
    const t = x > 1 ? 1 : x, g = t * t * (3 - 2 * t), gp = 6 * t * (1 - t) / 0.8, dm = 1 + R.dome * _sm.d;
    const v = R.h * g * dm, sl = Math.abs(R.h) * (gp * dm * Math.hypot(_sm.my, _sm.mz) + g * R.dome * Math.hypot(_sm.dy, _sm.dz));
    _rl.h += v * wgt; _rl.s += Math.min(SLOPE_MAX, sl) * wgt + Math.abs(v) * 0.15;
    return;
  }
  const dy = y - R.c[0], dz = az - R.c[1], ca = R.cs, sa = R.sn;
  const pa = (dz * ca + dy * sa) / R.r[1], pp = (-dz * sa + dy * ca) / R.r[0], r2 = pa * pa + pp * pp;
  if (r2 >= 1) return;
  const t = 1 - r2, v = R.h * Math.pow(t, R.p), sl = Math.min(SLOPE_MAX, Math.abs(R.h) * R.p * Math.pow(t, R.p - 1) * 2 * Math.sqrt(r2) / Math.min(R.r[0], R.r[1]));
  _rl.h += v * wgt; _rl.s += sl * wgt + Math.abs(v) * 0.15;
}
function prepRelief(list, s) {
  return list.map(r => {
    if (r.poly) {
      const P = smoothLoop(r.poly.map(v => v * s)), R = { ...r, poly: P, h: r.h * s * RELIEF_GAIN, dome: r.dome ?? 0.35 };
      let lo = 1e9, hi = -1e9, zh = -1e9;
      for (let i = 0; i < P.length; i += 2) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); zh = Math.max(zh, P[i + 1]); }
      const pad = 3 * r.w * s;
      R.mask = makeMask(P, r.w * s / 2, 0.25 * s); R.y0 = lo - pad; R.y1 = hi + pad; R.z0 = -1e9; R.z1 = zh + pad; return R;
    }
    const R = { ...r, c: r.c.map(v => v * s), r: r.r.map(v => v * s), h: r.h * s * RELIEF_GAIN };
    const th = (r.rot || 0) * Math.PI / 180; R.cs = Math.cos(th); R.sn = Math.sin(th);
    const hy = Math.hypot(R.r[0] * R.cs, R.r[1] * R.sn), hz = Math.hypot(R.r[0] * R.sn, R.r[1] * R.cs);
    R.y0 = R.c[0] - hy; R.y1 = R.c[0] + hy; R.z1 = R.c[1] + hz; R.z0 = -1e9;
    return R;
  });
}
// squared ellipse |dx / a|^n + |z / w|^n = 1, distance to first order
function squaredSd(dx, az, a, w, n) {
  const ux = (dx < 0 ? -dx : dx) / a, uz = az / w;
  const f = Math.pow(Math.pow(ux, n) + Math.pow(uz, n), 1 / n) || 1e-9, k = Math.pow(f, 1 - n);
  const gx = k * Math.pow(ux, n - 1) / a, gz = k * Math.pow(uz, n - 1) / w;
  return (f - 1) / (Math.hypot(gx, gz) || 1e-9);
}
const _tp = [0, 0, 0, 0, 0, 0];
function torsoCoreSd(x, y, az, T) {
  const yc = y < T.y0 ? T.y0 : y > T.y1 ? T.y1 : y;
  const [xF, xB, xW, w, nF, nB] = T.core(yc, _tp);
  const dx = x - xW, d = squaredSd(dx, az, dx < 0 ? xW - xF : xB - xW, w, dx < 0 ? nF : nB);
  const ex = y - yc;   // beyond the ends: round the end off
  // (6s54: inside, within 3 cm above the lower end, the distance to the end counts too, smoothly: it jumped from -5 to 0 across the end, a step in the blend with the legs that showed as a line across
  // the backs of the thighs at y 80. d t / (t - d) is 0 at the end, meets the slope of the outside there and at the wall (d = 0), and is d again 3 cm up)
  if (ex === 0) {
    const t = y - T.y0;
    if (d >= 0 || t >= 3) return d;
    const u = 1 - t / 3, g = t / (u * u);
    return d * g / (g - d);
  }
  const e = d > 0 ? d : 0;
  return Math.sqrt(e * e + ex * ex);
}
// the torso: the core with the reliefs on it, then the ridges and grooves (tubes along the core's wall)
function torsoSd(x, y, az, T) {
  const d0 = torsoCoreSd(x, y, az, T);
  // (6s8: the shortcut was at 8 cm; the collarbone and trapezius muscles reach farther from the core than that near the shoulder top, where the field jumped by 0.3 cm and left a crease)
  if (d0 > 12 || y < T.y0 - 6 || y > T.y1 + 6) return d0;
  let d = d0;
  if (d0 < 6 && d0 > -4 && y > T.y0 && y < T.y1) {
    const xW = T.core(y, _tp)[2], u = x - xW, mF = sstep(0.5 - u / 9), mB = 1 - mF;
    _rl.h = 0; _rl.s = 0;
    for (const R of T.relief) addRelief(R, y, az, mF, mB);
    // (6s10: the reliefs fade out between 4 and 6 cm from the core, and in between -4 and -2 inside: the hard gate at 6 cm made the field step by up to 2 cm along a slanted line
    // over the shoulder top, a ledge in the skin where the girdle's surface crosses that shell)
    const gw = sstep((6 - d0) / 2) * sstep((d0 + 4) / 2);
    d = (d0 - _rl.h * gw) / (1 + _rl.s * gw);
  }
  for (const G of T.ridges) {
    if (y < G.y0 || y > G.y1 || az > G.z1) continue;
    let t = tubeSd(x, y, az, G.P, G.R);
    if (G.mirror) t = smin(t, tubeSd(x, y, -az, G.P, G.R), G.k);   // a ridge that comes near the midline is joined to its mirror image
    d = smin(d, t, G.k);
  }
  for (const G of T.grooves) {
    if (y < G.y0 || y > G.y1 || az > G.z1) continue;
    d = smax(d, -tubeSd(x, y, az, G.P, G.R), G.k);
  }
  return d;
}
// ---- building the torso's ridges and grooves on the core ----
// the core's wall at (y, z): the x of the surface on the front or back, and its outward unit normal
function wallPoint(T, y, z, front) {
  const [xF, xB, xW] = T.core(y, _tp);
  let out = front ? xF - 6 : xB + 6, inn = xW;
  for (let i = 0; i < 40; i++) { const m = (out + inn) / 2; if (torsoCoreSd(m, y, z, T) > 0) out = m; else inn = m; }
  const x = (out + inn) / 2, e = 0.05;
  let nx = torsoCoreSd(x + e, y, z, T) - torsoCoreSd(x - e, y, z, T), ny = torsoCoreSd(x, y + e, z, T) - torsoCoreSd(x, y - e, z, T), nz = torsoCoreSd(x, y, z + e, T) - torsoCoreSd(x, y, Math.max(0, z - e), T);
  const l = Math.hypot(nx, ny, nz); return { p: [x, y, z], n: [nx / l, ny / l, nz / l] };
}
function buildTube(T, G, s, groove) {
  const P = [], R = [], r = G.r * s, gain = G.ownGain ?? RELIEF_GAIN;
  // a ridge's centre lies (r - height) inside the wall, a groove's (r - depth) outside it; the height runs from h[0] at the start of the path to h[1] at its end
  const hs = Array.isArray(G.h) ? G.h : [G.h ?? G.depth, G.h ?? G.depth];
  let total = 0;
  for (let i = 2; i < G.P.length; i += 2) total += Math.hypot(G.P[i] - G.P[i - 2], G.P[i + 1] - G.P[i - 1]);
  let run = 0;
  const put = (y, z, t) => {
    const wp = wallPoint(T, y * s, z * s, G.side === 'F'), h = (hs[0] + (hs[1] - hs[0]) * t) * s * gain, k = groove ? r - h + (G.lift ?? 0) * s * gain : -(r - h);
    P.push(wp.p[0] + wp.n[0] * k, wp.p[1] + wp.n[1] * k, wp.p[2] + wp.n[2] * k); R.push(r);
  };
  for (let i = 0; i + 2 < G.P.length; i += 2) {
    const L = Math.hypot(G.P[i + 2] - G.P[i], G.P[i + 3] - G.P[i + 1]), n = Math.max(1, Math.ceil(L / 1.5));
    for (let j = 0; j < n; j++) { const u = j / n; put(G.P[i] + (G.P[i + 2] - G.P[i]) * u, G.P[i + 1] + (G.P[i + 3] - G.P[i + 1]) * u, (run + L * u) / total); }
    run += L;
  }
  put(G.P[G.P.length - 2], G.P[G.P.length - 1], 1);
  let lo = 1e9, hi = -1e9, zm = 0;
  for (let i = 0; i < P.length; i += 3) { lo = Math.min(lo, P[i + 1]); hi = Math.max(hi, P[i + 1]); zm = Math.max(zm, P[i + 2]); }
  const ext = (G.r + (G.k ?? 0.5) + 4) * s;
  let zmin = 1e9; for (let i = 2; i < P.length; i += 3) zmin = Math.min(zmin, P[i]);
  return { P, R, y0: lo - ext, y1: hi + ext, z1: zm + ext, k: (G.k ?? 0.5) * s, mirror: zmin < r + 0.5 * s };
}
// small reliefs: bumps (see addRelief) on the front (F), the back (B) or all round (A); c = [y, |z|] cm, height h (negative = a dent)
export const TORSO_RELIEF = [
  { side: 'F', h: 0.14, c: [129.11, 11.45], r: [1.5, 1.5], rot: 0, p: 2 },       // nipple (at the height of chestHeight; 6s49: beer-2001, 11.8 cm along the skin from the midline)
  { side: 'F', h: 0.5, c: [89.0, 0], r: [5.5, 6.5], rot: 0, p: 2 },               // pubic mound
  { side: 'F', h: 0.08, c: [100.8, 12.4], r: [3.0, 3.0], rot: 0, p: 2 },         // anterior superior iliac spine (6s25: an average man's does not show)
  // pectoralis major: a flat sheet from the collarbone and the breastbone to the arm; its lower border runs from the breastbone at the sixth rib up and out to
  // the armpit's front fold; and its thicker lower-outer part (the fibres twist there); a shallow furrow lies between the two muscles over the breastbone
  { side: 'F', poly: [140.2, -2.0, 140.4, 5.0, 139.8, 10.0, 138.0, 13.8, 134.4, 15.0, 130.4, 15.0, 127.2, 13.8, 124.8, 11.6, 123.4, 8.0, 123.0, 4.5, 123.2, -2.0], w: 4.0, h: 0.43, dome: 1.81 },
  // (6s48: the chest from the side was a cone with its point at the nipple, 27.7 cm deep there; now a long gentle curve, 27.0 cm: the sheets are thinner (h 0.43 and 0.32) and the lower-outer one
  // is spread wider (w 6.4, no dome) so it has no peak; the fullness above comes from the rows (y 134.5 to 141 further forward) and the girth from the squarer row at the nipples; the furrow 0.18)
  { side: 'F', poly: [133.0, 6.0, 134.0, 11.0, 131.6, 15.8, 127.0, 13.6, 124.4, 10.6, 124.0, 6.5], w: 6.4, h: 0.32, dome: 0.0 },
  // the belly (6s25: an average man's: no rectus panel, no intersections). One broad, soft swell from under the
  // ribs to the pubis, its edge spread wide (w 7) so the front turns gently, and a little fuller under the navel
  { side: 'F', poly: [121.0, 0.8, 120.6, 5.0, 118.0, 8.6, 112.0, 9.6, 106.0, 9.4, 101.0, 8.2, 97.0, 6.0, 94.6, 3.0, 94.4, 0.8], w: 7.0, h: 0.36, dome: 0.5 },
  { side: 'F', poly: [103.0, 0.8, 102.6, 5.0, 99.0, 6.4, 96.0, 4.8, 94.4, 2.8, 94.2, 0.8], w: 5.0, h: 0.16, dome: 0.3 },
  // latissimus dorsi: a broad sheet from the lower back up to the armpit (its edge shows as the flare under the arm; 6s43: reaching out to the side of the wider chest and half as thick, 0.55: the width is in the rows now)
  { side: 'B', poly: [134.4, 16.6, 130.4, 14.6, 127.0, 9.6, 125.0, 9.0, 116.0, 8.6, 109.0, 9.6, 106.4, 10.8, 109.0, 13.0, 116.0, 15.2, 124.0, 16.8], w: 5.0, h: 0.55, dome: 1.0 },
  // the shoulder blade (the muscles over it), the erector muscles beside the spine
  // the spine over the ribs (6s59: the upper back's rounding on the midline, between the shoulder blades, is the top of the lumbar arrow)
  { side: 'B', h: 0.3, c: [132.0, 0], r: [9.0, 4.5], rot: 0, p: 2 },
  { side: 'B', poly: [136.8, 6.0, 138.6, 10.6, 137.2, 13.8, 131.5, 14.0, 127.6, 10.8, 126.0, 8.0, 129.5, 6.2, 133.5, 5.8], w: 5.0, h: 0.7, dome: 1.2 },
  { side: 'B', poly: [128.0, 1.8, 128.4, 3.6, 124.0, 5.6, 116.0, 7.0, 108.0, 7.6, 102.0, 6.6, 99.6, 4.6, 100.4, 2.2, 108.0, 1.4, 120.0, 1.4], w: 7.0, h: 0.34, dome: 0.9 },
];
// ridges and grooves along the wall: P = [y, z, ...], r the tube's radius, h how far it stands out of (ridge) or sinks into (groove) the wall, from the
// start to the end of the path ([h0, h1] or one number). The fibres of a fan run together at its end.
const PEC = [134.0, 13.0], LAT = [135.0, 13.0];
const TORSO_RIDGES = [
  // pectoralis major: a fan of fibres from the collarbone and the breastbone to the arm
  { side: 'F', P: [101.0, 12.4, 104.0, 14.4, 106.2, 15.0], r: 2.6, h: [-0.3, 0.05], k: 1.8 },   // iliac crest (front part; 6s25: the crest is not seen)
  { side: 'B', P: [106.2, 15.0, 105.4, 12.0, 103.0, 8.0, 100.4, 5.2], r: 2.6, h: 0.04, k: 2.2 },   // (back part, to the back of the pelvis)
  // latissimus dorsi: a fan from the lower back to the arm
  // erector spinae (each side of the spine): a round column, fullest in the loin and fading upward under the shoulder blade (step 6s12)
  { side: 'B', P: [98.6, 4.6, 103.0, 5.4, 109.0, 5.8], r: 7.0, h: [0.03, 0.16], k: 3.5 },   // (6s43: a little higher in the loin and gone sooner under the blade (-0.12), as the rounder section at the waist and the squarer one above need)
  { side: 'B', P: [109.0, 5.8, 117.0, 6.0, 127.0, 6.0], r: 7.0, h: [0.16, -0.12], k: 3.5 },
  // the spine of the scapula
  { side: 'B', P: [137.6, 5.6, 138.8, 9.0, 140.0, 12.0], r: 2.0, h: [0.2, 0.02], k: 2.5 },
  { side: 'B', P: [137.0, 5.8, 132.0, 6.2, 127.2, 7.4], r: 2.4, h: 0.1, k: 1.6 },     // medial border of the shoulder blade, to its lower angle
];
// (the groove's centre is moved lift cm out along the wall's normal first, to the surface of a muscle it crosses)
const TORSO_GROOVES = [
  { side: 'F', P: [100.4, 12, 96, 9], r: 2.8, h: [-0.5, 0.06], k: 2.0 },     // inguinal fold (6s25: a soft fold; 6s54: its upper end comes out of the skin gradually, it began as a blunt notch at the front of the hip)
  { side: 'F', P: [96, 9, 91.5, 5.5, 88, 2.6], r: 2.8, h: 0.06, k: 2.0 },
  { side: 'F', P: [142.0, 0, 123.5, 0], r: 2.6, h: 0.18, lift: 1.3, k: 2.0 },                    // the shallow furrow over the breastbone between the two pectoral muscles
  { side: 'F', P: [118.5, 0, 109.5, 0], r: 2.0, h: 0.04, lift: 0.6, k: 1.6 },                    // linea alba (two pieces, the navel between them)
  { side: 'F', P: [105.65, 0, 105.7, 0], r: 1.2, h: 0.62, lift: 0.4, k: 0.7 },              // navel
  { side: 'F', P: [144.6, 0, 143.4, 0], r: 1.5, h: 0.6, lift: 1.0, k: 1.2 },                // notch of the breastbone
  { side: 'F', P: [120.6, 1.2, 119.6, 4.8, 116.8, 9.3, 113.2, 12.6, 110.8, 14.4], r: 2.6, h: [0.1, -1.6], lift: 0.7, k: 2.2 },   // under the costal margin (6s20: lifted 0.7 cm, so it no longer cuts the top of the rectus panel down to the core's wall; 6s16: it ends on the side of the ribs and fades out)
  // spine furrow (a soft groove between the erector muscles): shallow over the thoracic spine, deepest in the loin, fading into the sacral triangle (step 6s12)
  { side: 'B', P: [146, 0, 108, 0], r: 2.6, h: [0.06, 0.1], lift: 0.55, k: 2.4 },
  { side: 'B', P: [108, 0, 97, 0], r: 2.6, h: [0.1, 0.03], lift: 0.6, k: 2.4 },
  { side: 'B', P: [98.6, 4.4, 98.65, 4.4], r: 1.4, h: 0.3, lift: 0.8, k: 1.2 },            // dimples of Venus (over the back of the pelvis)
  { side: 'B', P: [93.0, 0, 90.0, 0, 86.0, 0], r: 2.0, h: [0.0, 2.0], k: 1.6 },            // cleft between the buttocks
];
// 6s49: the outer part of the pectoral, a flat thick band from the sheet's outer edge, under the front of the deltoid, to the front of the upper arm; its lower edge is the front fold of the armpit.
// The trunk's wall ends at z 13 to 14 and the arm starts at z 17 and out: without the band the front fell 2.5 to 5 cm under the straight line from the chest to the arm, a deep curved groove from
// under the collarbone to the armpit. The third solid (below, the collarbone's hollow) was made broader and flatter with it: it showed as a knob beside the band. A slab 2.4 cm thick with a rounded rim (shape): `x` is its front (the table's rows are y from y0 and its columns z from z0, `step` cm apart, joined by a
// cubic), `edge` its outline seen from the front [y, z, ...], `r` the rounding of the rim (the fold of the armpit), `kt` its blend with the trunk. Where the front lies behind the chest's own
// surface the slab is inside it and shows nothing; the back of the slab leaves the armpit open.
const PEC_BAND = {
  y0: 122, z0: 7, step: 2, t: 1.2, r: 1.0, kt: 1.2,
  x: [
    // z 7     9     11     13     15     17    19    21    23
    [-10.0, -9.6, -9.0, -8.4, -7.2, -5.6, -4.6, -4.0, -4.0],   // y 122
    [-10.6, -10.2, -9.6, -9.0, -7.8, -6.0, -4.8, -4.0, -4.0],   // 124
    [-11.8, -11.4, -10.8, -9.7, -8.2, -6.4, -5.0, -4.2, -4.0],   // 126
    [-12.4, -12.2, -11.8, -11.0, -9.25, -7.5, -5.8, -4.8, -4.4],   // 128
    [-12.6, -12.4, -12.1, -11.5, -9.85, -8.3, -6.4, -5.2, -4.8],   // 130
    [-12.4, -12.3, -12.0, -11.3, -10.0, -8.6, -7.0, -5.9, -5.4],   // 132
    [-11.6, -11.5, -11.2, -10.5, -9.4, -8.2, -7.1, -6.2, -5.6],   // 134
    [-10.6, -10.4, -10.0, -9.4, -8.4, -7.6, -6.9, -6.3, -5.6],   // 136
    [-9.2, -9.0, -8.5, -7.8, -7.3, -6.9, -6.5, -6.0, -5.4],   // 138
    [-7.6, -7.4, -6.9, -6.7, -6.6, -6.2, -5.7, -5.2, -4.8],   // 140
  ],
  edge: [126.4, 9.0, 126.2, 12.0, 126.8, 14.0, 128.4, 15.6, 130.4, 17.2, 131.8, 18.8, 133.2, 20.2, 135.6, 20.6, 137.2, 19.0, 138.6, 16.0, 139.0, 12.0, 138.0, 9.0, 132.0, 8.0],
};
// 6s53: the back fold of the armpit (the teres major with the latissimus), the mirror of PEC_BAND: a flat thick band from the outer part of the shoulder blade to the back of the upper arm, whose
// lower edge is the fold. Without it the back fell 5.6 to 6.8 cm under the straight line from the blade to the arm, a deep trench between a barrel of a trunk and an arm hung beside it (review 9). `x` is
// its back face (columns as in PEC_BAND, rows from y 116), the slab runs 2 t inward. Over the blade its face lies inside the trunk and shows nothing. The edge has a notch (an inverted V) at z 17 to 18,
// so that the gap between arm and trunk, seen from behind, ends in a point and not under a flat shelf with a pit below it; it meets the trunk only from y 129 up, so the armpit stays open (6s43), and its
// outer part runs a little down the arm's back. Every number is shape.
const BACK_BAND = {
  y0: 116, z0: 7, step: 2, t: 2.0, r: 1.6, kt: 1.4,
  x: [
    // z 7    9    11    13    15    17    19   21   23
    [9.0, 8.6, 7.9, 6.8, 5.6, 4.5, 3.8, 3.4, 3.2],   // y 116
    [9.6, 9.2, 8.4, 7.3, 6.0, 4.8, 4.0, 3.6, 3.4],   // y 118
    [9.8, 9.6, 8.8, 7.7, 6.3, 5.0, 4.2, 3.8, 3.6],   // 120
    [10.4, 10.3, 9.6, 9.0, 7.8, 5.6, 4.5, 4.2, 4.0],   // 122
    [10.8, 10.8, 10.2, 9.7, 8.5, 6.2, 4.9, 4.6, 4.4],   // 124
    [11.0, 11.0, 10.5, 9.9, 8.8, 6.6, 5.6, 5.6, 5.4],   // 126
    [11.2, 11.3, 10.8, 10.0, 8.6, 6.6, 6.0, 5.8, 5.6],   // 128
    [11.3, 11.4, 10.7, 9.6, 8.0, 6.8, 6.4, 6.0, 5.6],   // 130
    [11.0, 11.1, 10.4, 9.4, 8.0, 6.6, 5.9, 5.4, 5.0],   // 132
    [10.6, 10.7, 10.0, 9.1, 7.9, 6.8, 6.0, 5.5, 5.1],   // 134
    [10.0, 10.0, 9.4, 8.6, 7.6, 6.5, 5.8, 5.3, 5.0],   // 136
    [9.4, 9.4, 8.8, 8.1, 7.2, 6.3, 5.6, 5.1, 4.8],   // 138
    [8.4, 8.4, 8.0, 7.3, 6.6, 5.9, 5.3, 4.9, 4.6],   // 140
    [7.4, 7.4, 7.2, 6.8, 6.1, 5.5, 4.9, 4.5, 4.2],   // 142
    [6.6, 6.6, 6.5, 6.1, 5.6, 5.0, 4.5, 4.1, 3.8],   // 144
  ],
  edge: [120.0, 9.0, 121.4, 12.6, 123.8, 14.6, 126.0, 15.4, 128.2, 16.0, 129.5, 16.7, 129.8, 17.2, 129.8, 17.6, 129.2, 18.2, 127.4, 19.4, 127.6, 20.6, 130.0, 21.2, 133.0, 21.4, 136.4, 21.2, 138.6, 19.0, 139.6, 16.0, 139.6, 12.0, 137.0, 9.6, 128.0, 8.0],
};
// 6s54: the gluteal mass, a thick slab of each side like the bands: `x` is its back face (rows from y 80, 2 cm apart, columns z from 0), round from side to side and from top to bottom, fullest near
// y 90 and z 7; `edge` is its outline seen from behind. Its lower edge is the fold under the buttock: it curves, lowest near z 5, and fades out by z 12 where the face comes down to the thigh's; its
// rounded rim turns the face under into the thigh in a crease, deepest toward the midline. Its inner edge leaves the cleft between the two buttocks. It is added to the finished trunk and legs
// (bodySd) with its own blend (gluteBlend: narrow at the fold, wide elsewhere, since within the leg's blend of 4.5 the fold would be smeared) and fades out toward the side and the top
// (gluteWeight), so that its own rim never shows. The leg's rows and the trunk's lie under it. Every number is shape (no reference shows a bare buttock from behind; the fold's course follows
// general anatomy).
const GLUTE_BAND = {
  y0: 80, z0: 0, step: 2, t: 2.6, r: 2.2, kt: 0.8, faceOnly: true,
  x: [
    // z 0   2     4     6     8     10    12    14    16
    [7.27, 8.47, 9.5, 10.15, 10.4, 10.42, 10.03, 8.8, 5.68],   // 80
    [9.44, 10.64, 11.53, 11.96, 11.93, 11.49, 10.47, 8.52, 5.01],   // 82
    [10.63, 11.83, 12.53, 13.03, 13.05, 12.47, 11.27, 9.15, 5.12],   // 84
    [11.0, 12.2, 12.94, 13.46, 13.46, 12.83, 11.44, 9.25, 5.19],   // 86
    [11.23, 12.43, 13.36, 13.85, 13.83, 13.2, 11.77, 9.47, 5.58],   // 88
    [11.0, 12.2, 13.24, 13.76, 13.82, 13.22, 11.79, 9.49, 5.81],   // 90
    [10.48, 11.68, 12.6, 13.21, 13.32, 12.73, 11.31, 9.05, 5.53],   // 92
    [10.15, 11.35, 12.14, 12.91, 13.14, 12.38, 10.75, 8.4, 5.25],   // 94
    [9.61, 10.81, 11.67, 12.36, 12.49, 11.69, 10.14, 7.89, 5.12],   // 96
    [8.98, 10.18, 10.85, 11.73, 11.68, 10.76, 9.25, 7.33, 5],   // 98
    [8.47, 9.67, 10.51, 11.15, 10.74, 9.41, 8.14, 6.76, 4.81],   // 100
    [8.15, 9.35, 10.3, 10.46, 10, 8.74, 7.36, 6.1, 4.05],   // 102
    [8.21, 9.41, 10.03, 9.8, 9.15, 8.06, 6.7, 5.26, 2.42],   // 104
  ],
  edge: [83.8, 1.0, 82.8, 2.4, 82.3, 4.8, 82.7, 7.4, 83.6, 9.4, 85.2, 11.6, 85.0, 13.6, 87.0, 16.6, 95.0, 17.4, 103.6, 15.0, 104.4, 7.0, 104.0, 1.4, 95.0, 0.8, 87.0, 0.8],
};
const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
function bandFront(B, y, z) {
  const fy = Math.min(Math.max((y - B.y0) / B.step, 0), B.x.length - 1.001), fz = Math.min(Math.max((z - B.z0) / B.step, 0), B.x[0].length - 1.001);
  const iy = Math.floor(fy), iz = Math.floor(fz), ty = fy - iy, tz = fz - iz, n = B.x.length - 1, m = B.x[0].length - 1;
  const row = j => { const r = B.x[j < 0 ? 0 : j > n ? n : j]; return cr(r[iz > 0 ? iz - 1 : 0], r[iz], r[iz + 1], r[iz + 2 > m ? m : iz + 2], tz); };
  return cr(row(iy - 1), row(iy), row(iy + 1), row(iy + 2), ty);
}
// the signed distance in the (y, z) plane to the outline (negative inside)
function loopSd(P, y, z) {
  let best = 1e18, inside = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    const yi = P[i], zi = P[i + 1], by = P[j] - yi, bz = P[j + 1] - zi, py = y - yi, pz = z - zi;
    let t = (py * by + pz * bz) / (by * by + bz * bz || 1e-12); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dy = py - by * t, dz = pz - bz * t, d = dy * dy + dz * dz;
    if (d < best) best = d;
    if ((zi > z) !== (P[j + 1] > z) && y < (P[j] - yi) * (z - zi) / (P[j + 1] - zi) + yi) inside = !inside;
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}
// the slab of a band: `x` is the skin's own face of it (front: toward -x, dir 1; back: toward +x, dir -1), the slab runs 2 t inward from it
function bandSd(x, y, az, B, reach = 1e9) {
  if (y < B.lo[0] || y > B.hi[0] || az < B.lo[1] || az > B.hi[1] || -B.dir * x < (B.dir > 0 ? 1 : -3) * B.s || -B.dir * x > 18 * B.s) return 1e9;
  const s = B.s, X = x / s, Y = y / s, Z = az / s;
  const xf = bandFront(B, Y, Z), e = 0.1, gy = (bandFront(B, Y + e, Z) - xf) / e, gz = (bandFront(B, Y, Z + e) - xf) / e;
  const n = Math.sqrt(1 + gy * gy + gz * gz);
  // (`faceOnly`, 6s54: the slab's middle moved in by t puts the skin t (n - 1) beyond the table where the face is steep, 4 cm at the side of the buttock; here the face is measured on its own, and
  // the back of the slab is only its far end)
  const a = B.faceOnly ? Math.max(-B.dir * (X - xf) / n, B.dir * (X - xf) - 2 * B.t) + B.r : Math.abs(X - xf - B.dir * B.t) / n - (B.t - B.r);
  if ((a - B.r) * s >= reach) return 1e9;   // the slab's distance is at least a - r: the outline (the costly part) is not needed beyond the caller's reach
  const b = loopSd(B.loop, Y, Z) + B.r;
  return (Math.hypot(a > 0 ? a : 0, b > 0 ? b : 0) + Math.min(a > b ? a : b, 0) - B.r) * s;
}
function makeBand(def, dir, s) {
  const loop = smoothLoop(def.edge);
  let lo = [1e9, 1e9], hi = [-1e9, -1e9];
  for (let i = 0; i < loop.length; i += 2) for (let c = 0; c < 2; c++) { lo[c] = Math.min(lo[c], loop[i + c]); hi[c] = Math.max(hi[c], loop[i + c]); }
  return { ...def, dir, s, loop, kt: def.kt * s, lo: lo.map(v => (v - 6) * s), hi: hi.map(v => (v + 6) * s) };
}
// the torso's data (all sizes in cm, scaled with the stature). Core knots [y, xF (front at the midline), xB (back at the midline), xW (x of the
// widest point), half width, squareness of the front, of the back]; the front is toward -x.
// ANSUR (figures/body.json): the heights of the rows at the navel (waistHeight), the nipples (chestHeight) and the notch of the breastbone (suprasternaleHeight),
// the half width at the navel (waistBreadth); the depths (front, back) are chosen so that the front-to-back distance on the midline is chestDepth and waistDepth (6s48: 25.1 at the nipples, the outline from the side 27.0 there, a caliper's depth),
// and the chest's half width and the squareness of the rows so that a tape round the trunk without the arms is chestCircumference at the nipples and
// waistCircumference at the navel (6s43, hsiao-2023; torso.test.js checks them, and hipBreadth, buttockDepth). The survey's chestBreadth is a caliper breadth and
// is not the skin's whole width: with the surveyed depth even a full ellipse of that breadth is only 85 cm round. The chest is a broad flattened barrel (about 34 cm wide at the
// nipples), and the trunk's side widens in one line from the waist to the armpit (the lats), where it meets the inner arm. Every other number in
// the rows, the reliefs, the ridges and the grooves is "shape": the artist's choice from a surface-anatomy atlas, not a measurement.
export function torsoPiece(F, s) {
  const rows = [
    // (6s54: a first row the same as the second, so that the core's section starts flat: it froze below its end with a slope of 0 but grew by 0.5 cm a cm above it, a line across the thighs at y 80)
    [79.0, -7.2, 8.7, 0.3, 10.0, 2.4, 2.4],
    [80.0, -7.2, 8.7, 0.3, 10.0, 2.4, 2.4],
    [84.0, -8.9, 10.7, 0.3, 13.8, 2.4, 2.4],
    [88.0, -10.3, 11.0, 0.2, 15.2, 2.4, 2.4],
    [92.0, -11.2, 10.4, 0.2, 16.1, 2.4, 2.4],
    [97.0, -12.15, 10.08, 0.0, 16.4, 2.5, 2.4],
    [101.0, -13.25, 9.58, 0.0, 16.62, 2.55, 2.3],
    [F.waistHeight / s, -14.22, 9.17, -0.2, F.waistBreadth / 2 / s - 0.2, 2.65, 2.0],
    [107.4, -14.0, 8.82, -0.27, 15.86, 2.65, 2.05],
    [109.1, -13.8, 8.86, -0.3, 15.6, 2.65, 2.1],
    [110.8, -13.57, 9.08, -0.3, 15.4, 2.65, 2.15],
    [112.5, -13.3, 9.34, -0.3, 15.26, 2.65, 2.2],
    [114.2, -13.08, 9.65, -0.25, 15.24, 2.65, 2.25],
    [116.0, -13.03, 9.98, -0.17, 15.33, 2.66, 2.3],
    [117.8, -13.08, 10.45, -0.1, 15.52, 2.68, 2.35],
    [119.5, -13.04, 10.73, -0.03, 15.65, 2.68, 2.4],
    // (6s48: the front of the rows from 121 to 141 and the half widths and squareness at 125 to 134.5: the chest in profile is full under the collarbone and nearly level from 131 to 126; no two rows share a front, which made a flat strip with a
    // shading band across the chest)
    // (6s49: at 121 a little squarer and 0.05 wider, at 125 less square (3.0): the fold under the chest turns up toward the armpit past z 11 and is no level belt across the ribs at y 119 to 123)
    [121.0, -13.16, 11.05, 0.0, 15.70, 2.66, 2.4],
    [125.0, -12.56, 11.6, 0.0, 16.08, 3.0, 2.65],
    [F.chestHeight / s, -12.22, 11.99, 0.2, 16.57, 4.18, 3.0],
    [132.0, -11.93, 12.4, 0.3, 16.24, 3.69, 2.55],
    [134.5, -11.3, 12.15, 0.45, 15.72, 3.19, 2.4],   // (6s43: the back and side turn in gradually above the armpit: a row of 16.4 at 133 and 15.0 at 136 made an edge across the upper back at y 133.5)
    [137.5, -10.09, 11.55, 0.5, 14.4, 2.7, 2.3],
    [141.0, -7.85, 10.7, 0.5, 13.0, 2.5, 2.3],
    [F.suprasternaleHeight / s, -6.0, 10.0, 0.5, 12.0, 2.2, 2.1],
    [146.0, -3.9, 8.4, 0.5, 9.5, 2.0, 2.0],
    [149.3, -0.8, 6.8, 0.8, 5.0, 2.0, 2.0],
  ].map(r => r.map((v, i) => i < 5 ? v * s : v));
  const T = {
    y0: rows[0][0], y1: rows[rows.length - 1][0], core: curveRows(rows),
    relief: prepRelief(TORSO_RELIEF, s),
    bands: [makeBand(PEC_BAND, 1, s), makeBand(BACK_BAND, -1, s)],   // 6s49: the outer part of the pectoral; 6s53: the back fold of the armpit
    glute: makeBand(GLUTE_BAND, -1, s),   // 6s54: the gluteal mass and the fold under it (united in bodySd, after the legs)
    // ellipsoids [cx, cy, cz, rx, ry, rz, blend] united with the torso, and carved out of it (the cleft between the buttocks)
    // (6s19: the fifth is the upper outer end of the pectoralis, running out under the front of the deltoid to the arm: the trunk's wall ends at z 13 to 14, and from there to the front head of the
    // deltoid (z 20 and out) there was only the arm's loft, 1.3 to 1.8 cm behind the pectoral's surface, so the front of the shoulder had a groove 1.3 cm deep and a round knob beside it)
    solids: [[3.5, 99.0, 12.6, 4.5, 5.5, 4.0, 3.0], [-3.0, 140.0, 14.0, 3.4, 3.7, 5.0, 3.0], [7.3, F.cervicaleHeight - 1.2, 0, 1.2, 2.6, 1.2, 1.8], [-2.8, 137.4, 17.5, 3.4, 3.0, 3.8, 2.6]].map(e => e.map(v => v * s)),
    carves: [[1.0, 79.7, 0, 20.0, 6.0, 3.0, 1.2]].map(e => e.map(v => v * s)),
  };
  T.ridges = TORSO_RIDGES.map(G => buildTube(T, G, s, false));
  T.grooves = TORSO_GROOVES.map(G => buildTube(T, G, s, true));
  return T;
}
// the trunk alone: the torso's core with its surface anatomy and its solids and carves, without the arms, the deltoids, the shoulder girdle, the neck or the legs
export function trunkOnly(x, y, az, P) {
  let tr = torsoSd(x, y, az, P.torso);
  for (const e of P.torso.solids) tr = smin(tr, ellipsoid(x, y, az, e[0], e[1], e[2], e[3], e[4], e[5]), e[6]);
  for (const B of P.torso.bands) {
    const band = bandSd(x, y, az, B);
    if (band < 1e9) tr = smin(tr, band, B.kt);
  }
  for (const e of P.torso.carves) tr = smax(tr, -ellipsoid(x, y, az, e[0], e[1], e[2], e[3], e[4], e[5]), e[6]);
  return tr;
}
// the gluteal mass (6s54): its signed distance, 1e9 far away or beyond `reach`; bodySd unites it with the trunk and the legs
export const gluteSd = (x, y, az, P, reach) => bandSd(x, y, az, P.torso.glute, reach);
// the slight hollow behind the hip of a standing man (the side of the buttock behind the thigh bone's knob): a shallow ellipsoid [x, y, |z|, rx, ry, rz, blend], cm, carved after the buttock is on
export const HIP_HOLLOW = [13.7, 93.0, 15.0, 3.0, 5.0, 3.0, 3.5];
// how much of it counts: all of it in the middle and at the fold, fading out toward the side and the top, so that the slab's own rim never shows
export const gluteWeight = (y, az, P) => { const s = P.torso.glute.s; return (1 - sstep((az / s - 13) / 4)) * (1 - sstep((y / s - 100) / 5)); };
// its blend with the trunk and legs: narrow at the fold, wide above and at the side, where the mass passes into the back and the hip without a line
export const gluteBlend = (y, az, P) => { const B = P.torso.glute, s = B.s, up = sstep((y / s - 84) / 6), side = sstep((az / s - 9) / 4); return B.kt + 1.8 * Math.max(up, side) * s; };
// the trunk alone at a point (z of either side): torso.test.js tapes the chest and the waist round it, so that the arm, which touches the chest at the armpit, is not counted
export function trunkSd(x, y, z, frame) { return trunkOnly(x, y, z < 0 ? -z : z, frame.pieces); }
