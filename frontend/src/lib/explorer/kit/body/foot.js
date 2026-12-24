// The foot: heel, loft, arch, toes, nails, ankle bones, Achilles cord (footPiece, footSd).
// Frame: cm; f from the back of the heel toward the toes (-x), y up, g across from the foot's midline (+g outer).
// Tests: foot.test.js.
import { smin } from '../sdf.js';
import { sstep, curveRows, chain, superEllipse2, smax, ellipsoid, chainSd } from './math.js';

// A superellipsoid (used for the heel): an ellipsoid at its middle; above it the exponent of the shape grows from 2 (the ellipsoid) to n (3 is boxier), and below it
// to nLow, over the next 40 % of its half height. Distance to first order, (f - 1) / |grad f| (the change of the exponent with height is left out of the gradient).
function vault(x, y, z, cx, cy, cz, rx, ry, rz, n, nLow) {
  const ux = Math.abs(x - cx) / rx, uy = Math.abs(y - cy) / ry, uz = Math.abs(z - cz) / rz;
  const e = y > cy ? 2 + (n - 2) * sstep((y - cy) / (0.4 * ry)) : 2 + (nLow - 2) * sstep((cy - y) / (0.4 * ry));
  const f = Math.pow(Math.pow(ux, e) + Math.pow(uy, e) + Math.pow(uz, e), 1 / e) || 1e-9, k = Math.pow(f, 1 - e);
  const gx = k * Math.pow(ux, e - 1) / rx, gy = k * Math.pow(uy, e - 1) / ry, gz = k * Math.pow(uz, e - 1) / rz;
  return (f - 1) / (Math.hypot(gx, gy, gz) || 1e-9);
}
// ---- the foot (steps 6s2, 6s5, 6s5b) ----
// Local axes: f from the back of the heel toward the toes (forward = -x), y up, g across from the foot's midline (the outer side is +g, the arch side
// -g). Shape unless said: the heel (a pad over the calcaneus: round in side view and from above), the dorsum (the roof of the tarsus and metatarsals:
// the instep is highest on the inner side, the outer border is lower), the sole (flat on the floor along the outer border, the heel and the ball; the
// inner border lifted off the floor under the arch), five separate toes with the big toe longest and thickest, and the ankle bones, the inner one
// higher and further forward than the outer; footLength (heel to the longest toe), footBreadth (at the ball) and bimalleolarBreadth (across the two
// ankle bones) are surveyed figures. A toe is a chain (see the hand): elliptic sections along its joints (the knuckle at the middle joint, the pulp at the
// tip), the pad on the sole side, the nail plate on top.
// The body of the foot is a loft: at each f an oval section (a half ellipse on the inner side, another on the outer side, joined at the crest of the
// instep), cut by the sole, whose inner part is lifted by the arch. Nothing of the foot acts above FOOT_TOP: there the leg is the leg (a field that
// stops short at a height leaves a step in the skin, a ring round the ankle: the cause of the ring the first foot had at about 13.5 cm).
export const FOOT_TOP = 17;
export const FOOT_FADE = 2.2;   // cm above FOOT_TOP, outside which the far bound is returned (the leg joins the foot with a blend of 1 cm: farther than this the foot cannot reach it)
// the Achilles tendon as one smooth cord: its middle line f(y) and its radius r(y) are natural cubic splines through the key points (a polyline tube has a joint at every key point, a line of sudden curvature across the heel).
// cordSpline: the keys y[] (ascending) and the values v[]; the second derivatives m[] from the tridiagonal system
function cordSpline(Y, V) {
  const n = Y.length, m = new Array(n).fill(0), c = new Array(n).fill(0), d = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const h0 = Y[i] - Y[i - 1], h1 = Y[i + 1] - Y[i], r = 2 * (h0 + h1) - h0 * (i > 1 ? c[i - 1] : 0);
    c[i] = h1 / r; d[i] = (6 * ((V[i + 1] - V[i]) / h1 - (V[i] - V[i - 1]) / h0) - h0 * (i > 1 ? d[i - 1] : 0)) / r;
  }
  for (let i = n - 2; i >= 1; i--) m[i] = d[i] - c[i] * m[i + 1];
  return { Y, V, m };
}
function cordAt(S, y) {
  const { Y, V, m } = S, n = Y.length;
  let i = 0; while (i < n - 2 && y > Y[i + 1]) i++;
  const h = Y[i + 1] - Y[i], a = (Y[i + 1] - y) / h, b = (y - Y[i]) / h;
  return a * V[i] + b * V[i + 1] + ((a * a * a - a) * m[i] + (b * b * b - b) * m[i + 1]) * h * h / 6;
}
// the distance to the cord: the point's own height clamped to the cord's ends (the ends are inside the heel and the calf)
function cordSd(f, y, g, A) {
  const yc = y < A.fS.Y[0] ? A.fS.Y[0] : y > A.fS.Y[A.fS.Y.length - 1] ? A.fS.Y[A.fS.Y.length - 1] : y;
  return Math.hypot(f - cordAt(A.fS, yc), g, y - yc) - cordAt(A.rS, yc);
}
export function footPiece(ankle, F, s) {
  const FL = F.footLength, FB = F.footBreadth, heelX = ankle[0] + 4.9 * s;
  // the sections of the body of the foot: rows [f, centre of the ellipses across, half width on the inner side, on the outer side, height of the crest, height of the ellipses'
  // centre, the exponent of the section (2 an ellipse, larger squarer)]; a smooth curve through them (no steps). The foot is widest (footBreadth) at the ball, f 17.8 to 19.
  const hb = FB / s / 2;
  const body = curveRows([
    [2.6, 0.0, 2.2, 2.3, 5.0, 1.9, 2.4], [4.0, -0.1, 3.0, 3.15, 7.0, 2.4, 2.4], [6.5, -0.3, 3.4, 3.7, 8.1, 2.8, 2.4],
    [8.8, -0.6, 3.3, 4.2, 8.0, 2.8, 2.45], [11.0, -0.9, 3.25, 5.0, 7.5, 2.7, 2.5], [13.2, -1.0, 3.35, 5.1, 6.9, 2.5, 2.55],
    [15.2, -0.9, 3.7, 5.2, 6.1, 2.3, 2.6], [17.0, -0.8, hb - 0.2, hb - 0.4, 5.2, 1.9, 2.6], [18.6, -0.75, hb - 0.05, hb - 0.1, 4.5, 1.55, 2.6],
    [20.3, -0.7, hb - 0.4, hb - 0.9, 3.4, 1.3, 2.6], [22.0, -0.75, hb - 1.2, hb - 2.0, 2.4, 1.0, 2.6],
  ].map(k => [k[0] * s, k[1] * s, k[2] * s, k[3] * s, k[4] * s, k[5] * s, k[6]]));
  // toes, from the big toe: [f of the first joint, g, f of the tip, size, the lift of the middle joints above the straight line, the turn of the tip toward the big toe, half width at the base, the height of the
  // sections (1 = the second toe's), the roll about the toe's own axis (the nail turns toward the outer side)]
  // The first joints lie on an oblique line (the second toe's furthest forward, the fifth's furthest back); the toes lie side by side, touching over their first halves and with a cleft of 0.2 to 0.45 cm
  // over their front halves (6s17: it was 0.5 to 1 cm); each is shorter, narrower and lower than the one inside it, and the fifth is low, turned in and rolled.
  const spec = [
    [21.2, -3.85, FL / s, 1.00, 0.08, 0, 1.30, 1, 0],
    [20.9, -1.42, FL / s - 1.2, 1.00, 0.35, 0, 0.93, 1.0, 0],
    [20.4, 0.66, FL / s - 2.6, 1.00, 0.33, -0.15, 0.84, 0.94, 0.06],
    [19.7, 2.52, FL / s - 3.7, 1.00, 0.30, -0.25, 0.76, 0.88, 0.14],
    [18.9, 4.2, FL / s - 4.5, 1.00, 0.25, -0.5, 0.66, 0.78, 0.25],
  ];
  const toes = spec.map(([f0, g0, f1, sz, lift, curl, hw, dz, roll], n) => {
    const big = n === 0;
    // sections along the toe [position 0..1, half width, depth on the sole side, depth on top], in cm: the knuckle (the middle joint) stands up on top, the shaft is thinner, the tip has the full pulp
    const rowsBig = [[0, 1.22, 1.30, 1.25], [0.28, 1.14, 1.26, 1.18], [0.52, 1.15, 1.26, 1.12], [0.70, 1.22, 1.20, 1.04], [0.86, 1.24, 1.18, 0.92], [1.0, 1.15, 1.10, 0.80]];
    const rowsLes = [[0, 1.0, 1.0, 1.06], [0.3, 0.95, 0.92, 0.92], [0.55, 0.97, 0.90, 1.26], [0.72, 0.93, 0.84, 0.78], [0.88, 0.96, 0.84, 0.62], [1.0, 0.84, 0.80, 0.46]];
    const rows = big ? rowsBig : rowsLes.map(r => [r[0], r[1] * hw, r[2] * hw * 1.3 * dz, r[3] * hw * 1.22 * dz]);
    const last = rows[rows.length - 1];
    const ft = f1 - (0.85 * last[1] + 0.2 * last[2]) * sz;   // the end of the last segment; the cap adds the rest to the tip
    const P = [], R = [];
    for (const r of rows) {
      const q = r[0];
      // the centre line: the sole of the toe is on the floor; the big toe's tip turns up a little, the others arch at their middle joints; the fifth curls in toward the fourth
      const y = r[2] + (big ? 0.2 * q * q * q : lift * 0.45 * Math.sin(Math.PI * Math.pow(q, 1.3)));   // the arch: the toe rises a little at the middle joint (q 0.6; the underside stays within 0.2 cm of the floor, so each toe is one run on the floor) and the knuckle stands up on top (the section depths), down to the pad on the floor at the tip
      P.push([(f0 + (ft - f0) * q) * s, y * s * sz, (g0 + curl * q * q) * s]); R.push([r[1] * sz * s, r[2] * sz * s, r[3] * sz * s]);
    }
    const pad = [0, -Math.cos(roll), -Math.sin(roll)], ch = chain(P, R, pad);   // roll: the pad side turns toward the inner side, so the nail faces a little outward
    // the nail plate: a flat oval lying on the back of the last two segments, standing 0.1 cm proud of the skin; [centre, frame d (along the toe), s (across), m (toward the sole), half sizes]
    const i0 = P.length - 3, A = P[i0], B = P[P.length - 1], dd = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], dl = Math.hypot(dd[0], dd[1], dd[2]);
    const dv = dd.map(v => v / dl), mv0 = pad, kk = dv[0] * mv0[0] + dv[1] * mv0[1] + dv[2] * mv0[2], mv = [mv0[0] - kk * dv[0], mv0[1] - kk * dv[1], mv0[2] - kk * dv[2]], ml = Math.hypot(mv[0], mv[1], mv[2]), mvn = mv.map(v => v / ml);
    const sv = [dv[1] * mvn[2] - dv[2] * mvn[1], dv[2] * mvn[0] - dv[0] * mvn[2], dv[0] * mvn[1] - dv[1] * mvn[0]];
    const nr = big ? [0.95, 0.9, 0.2] : [0.36 + 0.1 * hw, 0.74 * hw, 0.15], tN = big ? 0.5 : 0.5, topD = R[i0][2] * (1 - tN) + R[P.length - 1][2] * tN;
    const cN = [0, 1, 2].map(k => A[k] + dd[k] * tN - mvn[k] * (topD - (nr[2] - (big ? 0.09 : 0.05)) * s * sz));
    return { ch, nail: { o: cN, d: dv, s: sv, m: mvn, r: nr.map(v => v * s * sz), k: (big ? 0.32 : 0.45) * s } };
  });
  // the skin between neighbouring toes at their bases (the web): [f, y, g, rf, ry, rg, blend]
  const he = [1.27, 0.90, 0.82, 0.74, 0.64];   // the toes' half widths over their first segments (the big toe at its neck and pad, the others from hw)
  const webs = [0, 1, 2, 3].map(i => { const A = spec[i], B = spec[i + 1]; return [(Math.max(A[0], B[0]) + 1.0) * s, 1.05 * s, (A[1] + he[i] + B[1] - he[i + 1]) / 2 * s, 1.5 * s, 0.72 * s, 0.6 * s, 0.5 * s]; });
  // the tendon of the big toe's extensor, which shows on the back of a lean foot (they lie on the section's crest): [f where it starts, g there, f where it ends, g there, radius, height above the skin]
  const ridges = [[8.8, -1.4, 21.0, -3.7, 0.8, 0.14]]
    .map(r => ({ f0: r[0] * s, g0: r[1] * s, f1: r[2] * s, g1: r[3] * s, r: r[4] * s, h: r[5] * s }));
  // soft masses that show under the skin [f, y, g, rf, ry, rg, blend]: the base of the fifth metatarsal on the outer border (a small bump) and the ball pad, the fat and the heads of the metatarsals
  // under the roots of the toes (so the toes start from a thick forefoot)
  // the ball pad: the fat and the heads of the metatarsals under the roots of the toes, so the toes start from a thick forefoot [f, y, g, rf, ry, rg, blend]
  const knobs = [[14.3 * s, 2.0 * s, 3.55 * s, 1.5 * s, 1.0 * s, 0.85 * s, 0.9 * s], [20.5 * s, 1.25 * s, -2.4 * s, 1.7 * s, 1.25 * s, 2.0 * s, 0.8 * s], [19.8 * s, 1.0 * s, 2.0 * s, 1.6 * s, 1.0 * s, 2.5 * s, 0.8 * s]];
  return {
    heelX, z0: ankle[2], FL, body, toes, webs, ridges, knobs, s,
    heel: [4.1 * s, 3.2 * s, 0.1 * s, 3.9 * s, 3.2 * s, 3.1 * s],      // the heel: the calcaneus under its fat pad (round from the side and from above); centre f, y, g and half sizes
    // the Achilles tendon: a cord down the back of the ankle into the heel bone; it fades into the calf above (a thin end inside the leg, so the foot's reach stops at FOOT_TOP)
    achilles: { fS: cordSpline([2.0 * s, 4.2 * s, 6.5 * s, 9 * s, 12 * s, 17 * s], [3.0 * s, 2.5 * s, 2.4 * s, 3.0 * s, 3.2 * s, 3.2 * s]), rS: cordSpline([2.0 * s, 4.2 * s, 6.5 * s, 9 * s, 12 * s, 17 * s], [0.9 * s, 1.5 * s, 1.5 * s, 1.1 * s, 1.0 * s, 0.15 * s]) },   // (see cordSd)
    // the shallow hollows beside the Achilles tendon behind the ankle bones (carved from the leg, see bodySd): [f, y, g, rf, ry, rg]
    hollows: [[1.3 * s, 9.2 * s, 2.7 * s, 1.2 * s, 3.2 * s, 1.35 * s], [1.3 * s, 9.2 * s, -2.7 * s, 1.2 * s, 3.2 * s, 1.35 * s]],
    groove: [2.4 * s, 6.3 * s, 3.9 * s, 1.5 * s, 1.0 * s, 1.0 * s],
    ankleBones: [
      [4.5 * s, F.ankleHeight + 1.3 * s, (F.bimalleolarBreadth / 2 - 0.75 * s), 1.05 * s, 1.7 * s, 0.75 * s],   // outer (lateral malleolus): its outside is half the bimalleolar breadth from the midline
      [6.1 * s, F.ankleHeight + 2.3 * s, -(F.bimalleolarBreadth / 2 - 0.8 * s), 1.3 * s, 1.8 * s, 0.8 * s],  // inner (medial malleolus): higher and further forward
    ],
  };
}
// a nail plate: a thin rounded rectangle (half sizes a along the toe, b across, c thick, corners of radius rc, edges rounded by rw) in the frame of the nail
function plateSd(a, b, c, n) {
  const x = a - n.o[0], y = b - n.o[1], z = c - n.o[2];
  const u = x * n.d[0] + y * n.d[1] + z * n.d[2], v = x * n.s[0] + y * n.s[1] + z * n.s[2], w = x * n.m[0] + y * n.m[1] + z * n.m[2];
  const [ha, hb, hc] = n.r, rc = 0.7 * Math.min(ha, hb), rw = 0.8 * hc;
  const qu = Math.abs(u) - ha + rc, qv = Math.abs(v) - hb + rc, dp = Math.hypot(qu > 0 ? qu : 0, qv > 0 ? qv : 0) + Math.min(Math.max(qu, qv), 0) - rc;
  const q1 = dp + rw, q2 = Math.abs(w) - hc + rw;
  return Math.hypot(q1 > 0 ? q1 : 0, q2 > 0 ? q2 : 0) + Math.min(Math.max(q1, q2), 0) - rw;
}
export function footSd(x, y, az, Fp, s) {
  const f = Fp.heelX - x, g = az - Fp.z0;
  const e = Math.max(-4 * s - f, f - Fp.FL - 3 * s, Math.abs(g) - 9 * s, y - (FOOT_TOP + FOOT_FADE) * s);
  if (e > 2.0 * s) return e;   // the foot cannot reach farther than this (the blend with the leg is 1.6 cm), so the bound ends the foot's effect without a step
  const hl = Fp.heel;
  let d = vault(f, y, g, hl[0], hl[1], hl[2], hl[3], hl[4], hl[5], 2.0, 2.1);   // nearly an ellipsoid: the back of the heel is a round arc from the sole up to the Achilles
  if (f < 9 * s) d = smin(d, cordSd(f, y, g, Fp.achilles), 0.4 * s);
  // the loft: the section at f (clamped to the first and last row, the ends are rounded off below)
  const f0 = 2.6 * s, f1 = 22.0 * s, fc = f < f0 ? f0 : f > f1 ? f1 : f, kv = Fp.body(fc, _fk), gc = kv[0], nn = kv[5], la = (f - 12.0 * s) / (6.8 * s), lift = la > -1 && la < 1 ? 1.95 * s * (1 - la * la) : 0;   // the arch: a dome of 1.95 cm over the inner border, from f 5.2 to 18.8, highest at 12
  // behind the ankle the loft is made narrower and lower (by up to 40 % of its width at the heel) so that the heel's own round shape, not the loft's squarer section, is the back of the foot; the sole stays flat
  const wh = 1 - sstep((f - 1.0 * s) / (8.0 * s)), aI = kv[1] * (1 - 0.4 * wh), aO = kv[2] * (1 - 0.4 * wh), T = kv[3] * (1 - 0.12 * wh), yc = kv[4] * (1 - 0.12 * wh);
  // the outer half of the section is lower: the outer border is a rounded wall, the inner side slopes up to the crest; the two halves change over into each other within 1.2 cm of the crest
  const pl = 0.05 * s * sstep((f - 4.5 * s) / (3 * s)) * sstep((17.5 * s - f) / (4 * s)), u = g - gc, bI = T - yc, bO = bI * 0.74, wO = sstep(u / (3.6 * s));
  const dEl = superEllipse2(u, y - yc, aI + (aO - aI) * wO, bI + (bO - bI) * wO, nn);
  // the sole: flat on the floor, the inner border lifted by the arch (the lift grows toward the inner border)
  const sole = Math.max(lift * sstep((gc + 0.35 * aI - g) / (1.1 * aI)), pl) - y;   // pl: the plantar surface lies a little off the floor between the heel pad and the ball, so the sole outline is not a straight line
  let sec = smax(dEl, sole, (0.55 + 0.9 * wh + 0.7 * sstep((-u - 1.0 * s) / (3 * s))) * s);   // rounder at the heel and under the arch's inner edge (no knife edge, no crease along the sole)
  // the tendons on the back of the foot lie on the crest of the section
  for (const rd of Fp.ridges) {
    const t = (f - rd.f0) / (rd.f1 - rd.f0), env = sstep(t * 2.5) * sstep((1 - t) * 3);
    if (env < 0.02) continue;
    const gi = rd.g0 + (rd.g1 - rd.g0) * (t < 0 ? 0 : t > 1 ? 1 : t), ui = gi - gc, wi = sstep(ui / (3.6 * s)), ai = aI + (aO - aI) * wi, bi = bI + (bO - bI) * wi, qi = Math.min(Math.abs(ui) / ai, 0.9);
    const rq = Math.pow(1 - Math.pow(qi, nn), 1 / nn), top = yc + bi * rq, slope = bi * Math.pow(qi, nn - 1) * Math.pow(1 - Math.pow(qi, nn), 1 / nn - 1) / ai, deep = rd.r * Math.sqrt(1 + slope * slope);   // (the tube sits deeper on a slope, so it stays inside the skin where its height is zero)
    sec = smin(sec, Math.hypot(g - gi, y - (top - deep + rd.h * env)) - rd.r, 0.9 * s * env);
  }
  // the front of the loft is an arc (the second toe's base the furthest forward, the fifth's the nearest); behind f0 the heel ellipsoid is the foot
  const gg = (g + 1.0 * s) / (4.6 * s), rE = 1.1 * s, fEnd = f1 - (0.3 + 0.8 * gg * gg) * s - rE, ex = f < f0 ? f0 - f : f - fEnd;
  const q1 = sec + rE, q2 = ex;   // the end is rounded (radius rE): a rounded box's end
  d = smin(d, Math.min(Math.max(q1, q2), 0) + Math.hypot(q1 > 0 ? q1 : 0, q2 > 0 ? q2 : 0) - rE, 2.0 * s);
  for (const e2 of Fp.webs) d = smin(d, ellipsoid(f, y, g, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), e2[6]);
  for (const e2 of Fp.knobs) d = smin(d, ellipsoid(f, y, g, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), e2[6]);
  if (f > 16 * s) for (const tj of Fp.toes) d = smin(smin(d, chainSd(f, y, g, tj.ch, 0.18 * s), 0.35 * s), plateSd(f, y, g, tj.nail), tj.nail.k);   // (the nail is a smooth raised plate joined with 0.32 cm: a groove narrower than the skin grid's 0.25 cm cell prints as a cut, and a sharper rim read as a dark diagonal mark at the big toe's tip)
  for (const e2 of Fp.ankleBones) d = smin(d, ellipsoid(f, y, g, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), 0.45 * s);
  const pg = Fp.groove; d = smax(d, -ellipsoid(f, y, g, pg[0], pg[1], pg[2], pg[3], pg[4], pg[5]), 0.7 * s);   // the soft groove behind and below the outer ankle bone (the peroneal tendons run in it)
  return smax(d, -y, 0.1 * s);   // the sole is on the floor (a soft contact: the rim of the sole rolls into it)
}
const _fk = [0, 0, 0, 0, 0, 0];
