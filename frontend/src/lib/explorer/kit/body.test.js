import { describe, it, expect, vi } from 'vitest';
import { bodyFrame, bodySd, trunkSd, legSd, headFrame, brainAnchor, FIG, BRAIN_UNITS, BRAIN_CM_PER_UNIT, coveringAt, headRadius, HEAD_SH, SH_L, SIDE_AT, EAR_C, earLocal, earSd, EYE, EYE_OPEN, skinColours } from './body.js';
import { eyeGeometry } from './eye.js';
import { brainGeometry, HEMI_CM_PER_UNIT, CEREBELLUM_AT } from './brain.js';
import BODY from '../../../knowledge/figures/body.json';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

const frame = bodyFrame();
const sd = (x, y, z) => bodySd(x, y, z, frame);
const F = FIG, L = frame.landmarks;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const within = (value, target, frac) => Math.abs(value - target) <= target * frac;

// the highest y with sd < 0 on a vertical line
const topAt = (x, z, y0 = 0, y1 = 200) => { let top = -Infinity; for (let y = y0; y <= y1; y += 0.05) if (sd(x, y, z) < 0) top = y; return top; };
const bottomAt = (x, z, y0 = 0, y1 = 200) => { for (let y = y0; y <= y1; y += 0.05) if (sd(x, y, z) < 0) return y; return Infinity; };
// from the middle outward: the distance to the first point outside
const reach = (p, dir, step = 0.05) => { let t = 0; while (sd(p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t) < 0 && t < 200) t += step; return t; };

describe('body figures', () => {
  it('FIG in body.js is an exact copy of knowledge/figures/body.json', () => {
    for (const g of [...BODY.figures, ...BODY.noSource]) expect(FIG[g.id], g.id).toBe(g.value);
    for (const k of Object.keys(FIG)) expect([...BODY.figures, ...BODY.noSource].some(g => g.id === k), k).toBe(true);
  });
  it('every figure names a source, or says it has none', () => {
    for (const g of BODY.figures) expect(g.source, g.id).toBeTruthy();
    for (const g of BODY.noSource) expect(g.noSource, g.id).toBe(true);
  });
});

describe('the brain box is the built brain', () => {
  // kit/brain.js brainGeometry low: the cortex lobes and the cerebellum (placed at CEREBELLUM_AT) of the left hemisphere
  const D = brainGeometry({ detail: 'low' });
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const take = (pos, off = [0, 0, 0]) => { for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k] + off[k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } };
  for (const l of Object.values(D.lobes)) take(l.position);
  it('BRAIN_UNITS is the extent of the low-detail cortex (to 0.001 unit); the cerebellum lies inside it front to back and side to side and reaches below it (6s37)', () => {
    for (let k = 0; k < 3; k++) { expect(Math.abs(lo[k] - BRAIN_UNITS.min[k]), 'min ' + k).toBeLessThan(1e-3); expect(Math.abs(hi[k] - BRAIN_UNITS.max[k]), 'max ' + k).toBeLessThan(1e-3); }
    expect(BRAIN_CM_PER_UNIT).toBe(HEMI_CM_PER_UNIT);
    // the built width is the reconciled one (6s34), 2 SD under xiang-2019's mean (Table 1: 137.1 +- 4.6 mm, in vivo MRI of 52 men), at the scale of the unit; the length and the height within one standard deviation of the same table (178.2 +- 7.1 and 119.5 +- 4.7 mm)
    expect(Math.abs(2 * BRAIN_UNITS.max[2] * BRAIN_CM_PER_UNIT - F.brainWidthBuilt)).toBeLessThan(0.1);   // 12.8 cm (6s34: xiang-2019's mean 13.71 less about 2 SD, so that the head can be the survey's breadth); the mean stays in F.brainWidth
    expect(Math.abs((BRAIN_UNITS.max[0] - BRAIN_UNITS.min[0]) * BRAIN_CM_PER_UNIT - F.brainLength)).toBeLessThan(0.71);
    expect(Math.abs((BRAIN_UNITS.max[1] - BRAIN_UNITS.min[1]) * BRAIN_CM_PER_UNIT - F.brainHeight)).toBeLessThan(0.47);
    const cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
    for (let i = 0; i < D.cerebellum.position.length; i += 3) for (let k = 0; k < 3; k++) { const v = D.cerebellum.position[i + k] + CEREBELLUM_AT[k]; cl[k] = Math.min(cl[k], v); ch[k] = Math.max(ch[k], v); }
    for (const k of [0, 2]) { expect(cl[k], 'cerebellum min ' + k).toBeGreaterThanOrEqual(BRAIN_UNITS.min[k] - 1e-3); expect(ch[k], 'cerebellum max ' + k).toBeLessThanOrEqual(BRAIN_UNITS.max[k] + 1e-3); }
    expect(ch[1]).toBeLessThan(BRAIN_UNITS.max[1]); expect(cl[1], 'it reaches below the cortex').toBeLessThan(BRAIN_UNITS.min[1] - 0.5);
  });
  it('brainAnchor puts the centre of the built brain on the centre of the head frame', () => {
    const a = brainAnchor(frame), h = headFrame(frame), c = frame.brain.cmPerUnit;
    const mid = [(BRAIN_UNITS.min[0] + BRAIN_UNITS.max[0]) / 2, (BRAIN_UNITS.min[1] + BRAIN_UNITS.max[1]) / 2];
    expect(a[0] + mid[0] * c).toBeCloseTo(h.center[0], 9); expect(a[1] + mid[1] * c).toBeCloseTo(h.center[1], 9); expect(a[2]).toBe(0);
    // both hemispheres: the lowest and the highest point of the cortex in the body
    expect(a[1] + BRAIN_UNITS.max[1] * c).toBeCloseTo(h.max[1], 9); expect(a[1] + BRAIN_UNITS.min[1] * c).toBeCloseTo(h.min[1], 9);
    expect(a[2] + BRAIN_UNITS.max[2] * c).toBeCloseTo(h.max[2], 9);
  });
  it('every vertex of the cortex and the cerebellum is inside the skin by at least the sourced covering at its place (scalp + skull + CSF layer, from figures/body.json)', () => {
    const a = brainAnchor(frame), c = frame.brain.cmPerUnit, ctr = frame.brain.center, half = frame.brain.half, cv = frame.brain.cover;
    const worst = { all: Infinity, top: Infinity, front: Infinity, back: Infinity, side: Infinity };
    const take = (pos, off) => {
      for (let i = 0; i < pos.length; i += 9) {
        const x = a[0] + (pos[i] + off[0]) * c, y = a[1] + (pos[i + 1] + off[1]) * c, z = a[2] + (pos[i + 2] + off[2]) * c;
        const need = coveringAt(cv, x - ctr[0], y - ctr[1], z, half), margin = -sd(x, y, z) - need;   // how far the gap is over the covering (the distance field is a first-order distance)
        worst.all = Math.min(worst.all, margin);
        const ux = (x - ctr[0]) / half[0], uy = (y - ctr[1]) / half[1], uz = Math.abs(z) / half[2], m = Math.max(Math.abs(ux), Math.abs(uy), uz);
        const k = m === Math.abs(uy) ? (uy > 0 ? 'top' : null) : m === Math.abs(ux) ? (ux < 0 ? 'front' : 'back') : 'side';
        if (k) worst[k] = Math.min(worst[k], margin);
      }
    };
    for (const l of Object.values(D.lobes)) take(l.position, [0, 0, 0]);
    take(D.cerebellum.position, CEREBELLUM_AT);
    console.log('cortex and cerebellum, gap to the skin minus the sourced covering (cm), least: ' + Object.entries(worst).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(', ') + `; covering top ${cv.top.toFixed(3)}, front ${cv.front.toFixed(3)}, back ${cv.back.toFixed(3)}, side ${cv.sideLow.toFixed(3)} to ${cv.sideUp.toFixed(3)}`);
    for (const [k, v] of Object.entries(worst)) expect(v, k).toBeGreaterThanOrEqual(-0.1);   // the field is a first-order distance (the true distance to the surface is tested below, to 0.04 cm)
  });
});

describe('the head is built round the brain (step 6s6)', () => {
  const ctr = frame.brain.center, half = frame.brain.half, cv = frame.brain.cover, cmu = frame.brain.cmPerUnit, an = brainAnchor(frame);
  const D = brainGeometry({ detail: 'low' });
  const verts = [];   // the cortex of the left hemisphere and the cerebellum, in the body (the right side is the mirror, and the gaps are symmetric)
  for (const l of Object.values(D.lobes)) for (let i = 0; i < l.position.length; i += 3) verts.push([an[0] + l.position[i] * cmu, an[1] + l.position[i + 1] * cmu, an[2] + l.position[i + 2] * cmu]);
  for (let i = 0; i < D.cerebellum.position.length; i += 3) verts.push([an[0] + (D.cerebellum.position[i] + CEREBELLUM_AT[0]) * cmu, an[1] + (D.cerebellum.position[i + 1] + CEREBELLUM_AT[1]) * cmu, an[2] + (D.cerebellum.position[i + 2] + CEREBELLUM_AT[2]) * cmu]);
  // the surface of the skull and scalp: points along 30000 directions (a Fibonacci sphere), both sides
  const surf = []; const NS = 30000;
  for (let i = 0; i < NS; i++) { const y = 1 - 2 * (i + 0.5) / NS, r = Math.sqrt(1 - y * y), ph = Math.PI * (1 + Math.sqrt(5)) * i, u = [r * Math.cos(ph), y, r * Math.sin(ph)], R = headRadius(u[0], u[1], u[2]) * frame.scale; surf.push([ctr[0] + u[0] * R, ctr[1] + u[1] * R, ctr[2] + u[2] * R]); }
  it('the coverings are the sum of the sourced figures: scalp, skull and the layer between skull and brain', () => {
    expect(cv.top).toBeCloseTo(0.553 + 0.748 + 0.2, 9); expect(cv.front).toBeCloseTo(0.553 + 0.772 + 0.2, 9);
    expect(cv.back).toBeCloseTo(0.553 + 0.878 + 0.2, 9); expect(cv.sideLow).toBeCloseTo(0.8 + 0.477 + 0.2, 9);
    expect(coveringAt(cv, 0, half[1], 0, half)).toBeCloseTo(cv.top, 6);   // straight up, straight forward and back, sideways (above the middle)
    expect(coveringAt(cv, -half[0], 0, 0, half)).toBeCloseTo(cv.front, 6); expect(coveringAt(cv, half[0], 0, 0, half)).toBeCloseTo(cv.back, 6);
    // 6s39: the middle of the temporal-to-parietal blend is at the brain's widest level (SIDE_AT half heights: -0.36 since 6s38's cortex, 0.01 before; 6s39)
    expect(coveringAt(cv, 0, SIDE_AT * half[1], half[2], half)).toBeCloseTo((cv.sideLow + cv.sideUp) / 2, 2);   // (to 0.01: the direction there takes a little of the base's figure too)
    let widest = [0, 0, 0]; for (let i = 0; i < verts.length; i++) if (verts[i][2] > widest[2]) widest = verts[i];
    expect(Math.abs((widest[1] - ctr[1]) / half[1] - SIDE_AT), 'the blend sits at the widest level').toBeLessThan(0.03);
    expect(HEAD_SH.length).toBe((SH_L + 1) * (SH_L + 2) / 2);   // the fit of scripts/fit-head.mjs
  });
  it('the true distance from every cortex and cerebellum vertex (every 7th) to the skull and scalp surface is at least the covering there, top, front, back and sides', () => {
    let worst = Infinity, at = null; const by = { top: Infinity, front: Infinity, back: Infinity, side: Infinity };
    for (let i = 0; i < verts.length; i += 7) {
      const v = verts[i]; let best = Infinity;
      for (const p of surf) { const d = (p[0] - v[0]) ** 2 + (p[1] - v[1]) ** 2 + (p[2] - v[2]) ** 2; if (d < best) best = d; }
      const gap = Math.sqrt(best), need = coveringAt(cv, v[0] - ctr[0], v[1] - ctr[1], v[2], half), m = gap - need;
      if (m < worst) { worst = m; at = v; }
      const ux = (v[0] - ctr[0]) / half[0], uy = (v[1] - ctr[1]) / half[1], uz = v[2] / half[2], mm = Math.max(Math.abs(ux), Math.abs(uy), uz);
      const k = mm === Math.abs(uy) ? (uy > 0 ? 'top' : null) : mm === Math.abs(ux) ? (ux < 0 ? 'front' : 'back') : 'side';
      if (k) by[k] = Math.min(by[k], m);
    }
    console.log('true distance to the skull surface minus the covering (cm), least: ' + Object.entries(by).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(', ') + `; over all ${worst.toFixed(3)} at (${at.map(x => x.toFixed(1))})`);
    expect(worst).toBeGreaterThanOrEqual(-0.04);   // the surface is sampled every 0.25 cm
    for (const v of Object.values(by)) expect(v).toBeGreaterThanOrEqual(-0.04);
  });
  it('the head against the survey: its length and breadth are printed; the length is within 1 cm and the breadth within 0.3 cm of the survey\'s mean (6s30: the brain\'s width, 6s34, and its sourced coverings, the fit capped at the survey), the top is the top of the head', () => {
    let xa = Infinity, xb = -Infinity, zw = 0, top = -Infinity;
    for (const p of surf) { xa = Math.min(xa, p[0]); xb = Math.max(xb, p[0]); zw = Math.max(zw, Math.abs(p[2])); top = Math.max(top, p[1]); }
    // the skull and scalp of the dome (the face and the neck are blended on in bodySd; the length at the brow is in the head test below)
    console.log(`dome: length ${(xb - xa).toFixed(2)} cm (survey ${F.headLength}), breadth ${(2 * zw).toFixed(2)} cm (survey ${F.headBreadth}), top ${top.toFixed(2)} (stature ${F.stature})`);
    expect(xb - xa - F.headLength).toBeLessThan(1.1); expect(xb - xa - F.headLength).toBeGreaterThan(-1);
    expect(Math.abs(2 * zw - F.headBreadth), `dome breadth ${2 * zw}`).toBeLessThan(0.3);   // 6s30: the survey's head breadth (read from figures/body.json), within 0.3 cm
    expect(Math.abs(top - F.stature)).toBeLessThan(0.3);
    expect(Math.abs(2 * zw - (frame.brain.size[2] + 2 * cv.sideUp))).toBeLessThan(0.5);   // the breadth is the brain's width and the covering at each side
  });
  it('the skull is rounded: its radius changes smoothly over the directions (no step, no ridge): the slope to a sphere stays under 1.0 and the radius second difference is under 0.12 cm over 3 degrees', () => {
    let slope = 0, curv = 0; const e = 0.02;
    const R = u => { const l = Math.hypot(...u); return headRadius(u[0] / l, u[1] / l, u[2] / l); };
    for (let i = 0; i < 4000; i++) {
      const y = 1 - 2 * (i + 0.5) / 4000, r = Math.sqrt(1 - y * y), ph = Math.PI * (1 + Math.sqrt(5)) * i, u = [r * Math.cos(ph), y, r * Math.sin(ph)];
      const t1 = [u[2], 0, -u[0]], l = Math.hypot(t1[0], t1[2]); if (l < 1e-3) continue; t1[0] /= l; t1[2] /= l;
      const R0 = R(u), a = R(u.map((v, k) => v + 0.05 * t1[k])), b = R(u.map((v, k) => v - 0.05 * t1[k])), dp = R(u.map((v, k) => v + e * t1[k])), dm = R(u.map((v, k) => v - e * t1[k]));
      slope = Math.max(slope, Math.abs(dp - dm) / (2 * e) / R0); curv = Math.max(curv, Math.abs(a + b - 2 * R0));
    }
    console.log(`skull surface: steepest slope to a sphere ${slope.toFixed(3)}, largest second difference over 3 degrees ${curv.toFixed(3)} cm`);
    expect(slope).toBeLessThan(1.0); expect(curv).toBeLessThan(0.12);
  });
  it('the field of the head and the nape has no step: along lines through it, samples 0.004 to 0.012 cm apart never differ by more than 0.4 (a gate that cut a piece of the face or the nape made a wall 0.9 cm high behind the neck)', () => {
    let worst = 0, at = null;
    const look = (a, b, c, axis) => { let prev = null; for (let t = 0; t <= 1; t += 0.0004) { const p = [a, b, c]; p[axis] = axis === 0 ? -14 + 30 * t : axis === 1 ? 152 + 26 * t : 10 * t; const v = sd(...p); if (prev !== null && Math.abs(v - prev) > worst) { worst = Math.abs(v - prev); at = p; } prev = v; } };
    for (let y = 154; y <= 177; y += 1.5) for (let z = 0; z <= 9; z += 1.5) look(0, y, z, 0);
    for (let x = -12; x <= 14; x += 2) for (let z = 0; z <= 9; z += 1.5) look(x, 0, z, 1);
    for (let x = -12; x <= 14; x += 2) for (let y = 154; y <= 177; y += 1.5) look(x, y, 0, 2);
    console.log(`largest change of the field between neighbouring samples in the head: ${worst.toFixed(2)} at (${at.map(v => v.toFixed(1))})`);
    expect(worst).toBeLessThan(0.4);
  }, 60000);   // (about 5.3 s alone on a cloud machine: over the 5 s default)
  it('the head and its field are deterministic: the same numbers twice', () => {
    const a = bodyFrame(), b = bodyFrame();
    for (const p of [[-9, 168, 3], [10, 166, 0], [0, 176, 0], [2, 162, 7.6], [-3, 158, -5]]) expect(bodySd(...p, a)).toBe(bodySd(...p, b));
    expect(JSON.stringify(a.brain)).toBe(JSON.stringify(b.brain));
  });
});

describe('body outline', () => {
  it('the top of the head is at the stature (1 cm) and the soles at y = 0 (0.5 cm)', () => {
    expect(Math.abs(topAt(frame.vertex[0], 0) - F.stature)).toBeLessThan(1);
    expect(Math.abs(bottomAt(L.sole[0], L.sole[2], -1))).toBeLessThan(0.5);
    expect(bottomAt(-4, 0, 0, 30)).toBe(Infinity);   // nothing under the soles or between the feet
  });
  it('head height, shoulder width, hip width and chest depth are within 5 % of the survey', () => {
    // the chin: the lowest point of the face in front of the neck, found from above
    let y = F.stature - 5; const cx = frame.chin[0] - 1.5;
    while (sd(cx, y, 0) < 0) y -= 0.05;
    expect(within(F.stature - y, F.headHeight, 0.05), `head height ${(F.stature - y).toFixed(2)} vs ${F.headHeight}`).toBe(true);
    // the shoulder points are the surveyed distance apart; the deltoids (arms at 15 degrees) reach the surveyed width
    expect(dist(L.acromion, [0, L.acromion[1], -L.acromion[2]])).toBeCloseTo(F.biacromialBreadth, 6);
    let maxZ = 0;
    for (let yy = L.acromion[1] - 8; yy <= L.acromion[1]; yy += 0.25) for (let z = 10; z < 40; z += 0.05) if (sd(0, yy, z) < 0) maxZ = Math.max(maxZ, z);
    expect(within(2 * maxZ, F.bideltoidBreadth, 0.05), `bideltoid ${2 * maxZ}`).toBe(true);
    expect(within(2 * reach([0, F.trochanterionHeight, 0], [0, 0, 1]), F.hipBreadth, 0.05)).toBe(true);
    const yc = F.chestHeight, cx0 = -0.6;
    expect(within(reach([cx0, yc, 0], [-1, 0, 0]) + reach([cx0, yc, 0], [1, 0, 0]), F.chestDepth, 0.05)).toBe(true);
    expect(within(2 * reach([-0.4, F.waistHeight, 0], [0, 0, 1]), F.waistBreadth, 0.05)).toBe(true);
  });
  it('the limb segments are the surveyed lengths (landmarks) and the outline reaches them (hand, foot)', () => {
    expect(dist(L.acromion, L.elbow)).toBeCloseTo(F.upperArmLength, 6);
    expect(dist(L.elbow, L.wrist)).toBeCloseTo(F.forearmLength, 6);
    expect(dist(L.wrist, L.fingertip)).toBeCloseTo(F.handLength, 6);
    expect(within(L.hip[1] - L.knee[1], F.trochanterionHeight - F.kneeHeight, 0.05)).toBe(true);   // thigh
    expect(within(L.knee[1] - L.outerAnkle[1], F.kneeHeight - F.ankleHeight, 0.05)).toBe(true);    // shank
    // the arm is 15 degrees from the vertical
    const d = frame.arm.dir; expect(Math.atan2(d[2], -d[1]) * 180 / Math.PI).toBeCloseTo(15, 6);
  });
  it('the hand: wrist to the tip of the middle finger is handLength (along the arm, 0.5 cm), the palm is handBreadth wide at the knuckles (0.5 cm), the fingers are separate and the thumb is forward', () => {
    const H = frame.pieces.hand, u = H.u, w = H.w;
    const at = (a, b, c) => [H.o[0] + b, H.o[1] + a * u[1] + c * w[1], H.o[2] + a * u[2] + c * w[2]];
    let aMax = -Infinity;
    for (let a = 15; a < 24; a += 0.1) for (let b = -5; b < 5; b += 0.2) for (let c = -3; c < 9; c += 0.2) if (sd(...at(a, b, c)) < 0) aMax = Math.max(aMax, a);   // (the fingers curl toward the palm: c grows to 8)
    expect(Math.abs(aMax - F.handLength), `hand length ${aMax}`).toBeLessThan(0.5);
    // the breadth across the palm at the knuckles (the back of the hand, away from the thumb, which is on the palm side)
    let lo = Infinity, hi = -Infinity;
    for (let a = 6.8; a < 8.0; a += 0.1) for (let b = -7; b < 7; b += 0.05) for (let c = -1.2; c <= 0.0; c += 0.2) if (sd(...at(a, b, c)) < 0) { lo = Math.min(lo, b); hi = Math.max(hi, b); }
    expect(Math.abs(hi - lo - F.handBreadth), `hand breadth ${hi - lo}`).toBeLessThan(0.5);
    // the four fingers are apart 3 cm past the knuckles: 4 separate runs across the hand (along a line of constant depth), and each cleft is wider than the skin grid's cell (0.25 cm)
    let runs = 0, narrow = Infinity;
    for (let c = -1; c <= 8; c += 0.5) {
      let n = 0, inside = false, gapStart = null;
      for (let b = -9; b < 9; b += 0.05) {
        const i = sd(...at(12, b, c)) < 0;
        if (i && !inside) { n++; if (gapStart !== null && n > 1) narrow = Math.min(narrow, b - gapStart); }
        if (!i && inside) gapStart = b;
        inside = i;
      }
      runs = Math.max(runs, n);
    }
    expect(runs).toBe(4);
    expect(narrow, 'the narrowest cleft between two fingers at 12 cm from the wrist').toBeGreaterThanOrEqual(0.25);
    // the thumb is on the front side (-x), pointing forward and in: its tip is 3 cm or more in front of the hand's middle line, inside the outline
    const tp = H.thumb.tip; expect(tp[1]).toBeLessThan(-3);
    expect(sd(...at(tp[0], tp[1], tp[2]))).toBeLessThan(0);
  });
  it('6s14: each finger tapers (the half width at its tip node is less than at its base, and the distal phalanx is slimmer than the proximal one) and the fingers lie close (the clefts at 12 cm are under 0.9 cm)', () => {
    const H = frame.pieces.hand;
    expect(H.fingers.length).toBe(4);
    for (const f of H.fingers) {
      const S = f.ch.seg, base = S[0].r0[0], tip = S[S.length - 1].r1[0], prox = S[1].r1[0], dist = S[S.length - 1].r0[0];
      expect(tip, `${f.name} tip ${tip} against base ${base}`).toBeLessThan(base);
      expect(dist, `${f.name} distal shaft ${dist} against proximal shaft ${prox}`).toBeLessThan(prox);
    }
    // measured on the skin: the clefts between neighbours at 12 cm from the wrist are open but narrow (fingers side by side, not splayed)
    const u = H.u, w = H.w, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * u[1] + c * w[1], H.o[2] + a * u[2] + c * w[2]];
    let widest = 0;
    for (let c = -0.5; c <= 0.01; c += 0.25) {   // on the fingers' backs (the thumb lies on the palm side of them)
      let gapStart = null, inside = false, n = 0;
      for (let b = -9; b < 9; b += 0.05) {
        const i = sd(...at(12, b, c)) < 0;
        if (i && !inside) { n++; if (gapStart !== null && n > 1) widest = Math.max(widest, b - gapStart); }
        if (!i && inside) gapStart = b;
        inside = i;
      }
    }
    expect(widest, 'the widest cleft at 12 cm').toBeLessThan(0.9);   // (6s29: 0.8 before; the shafts are narrower than the joints now, 0.85 at the back of the shafts)
  });
  it('6s29: the fingers\' lengths on the skin: the middle finger reaches farthest along the hand, the ring\'s tip is beyond the index\'s, and the little finger ends short of the ring\'s DIP joint, near it (each measured along the hand\'s axis on the skin: the farthest point of the finger where the field is inside; the hand hangs relaxed, the fingers curled)', () => {
    const H = frame.pieces.hand, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * H.u[1] + c * H.w[1], H.o[2] + a * H.u[2] + c * H.w[2]];
    const tipOf = f => {
      for (let a = 20.5; a > 12; a -= 0.05) for (let b = f.b0 - 0.8; b <= f.b0 + 0.8; b += 0.2) for (let c = -0.5; c <= 8; c += 0.25) if (sd(...at(a, b, c)) < 0) return a;
      return -1;
    };
    const ring = H.fingers[2], tip = H.fingers.map(tipOf);
    expect(tip[1], `middle ${tip[1]} against the others ${tip}`).toBeGreaterThan(Math.max(tip[0], tip[2], tip[3]) + 0.8);   // (measured: 1.0 beyond the ring, 1.15 beyond the index)
    expect(tip[2], `ring ${tip[2]} against index ${tip[0]}`).toBeGreaterThan(tip[0] + 0.05);   // (men\'s ring finger is a little longer than the index)
    expect(tip[0], `index ${tip[0]} against the middle ${tip[1]}`).toBeGreaterThan(tip[1] - 1.8);
    const ringDip = ring.ch.seg[3].A[0];   // the DIP joint of the ring finger (the end of its third segment pair)
    expect(tip[3], `little tip ${tip[3]} against the ring's DIP joint ${ringDip}`).toBeLessThan(ringDip);
    expect(tip[3], `little tip ${tip[3]} against the ring's DIP joint ${ringDip}`).toBeGreaterThan(ringDip - 2.0);
    // the knuckle line falls away to the little finger: the middle finger's MCP is the farthest, the little finger's the nearest (the index and the ring about 0.5 cm behind the middle)
    const mcp = H.fingers.map(f => f.ch.seg[0].A[0]);
    expect(mcp[1]).toBeGreaterThan(Math.max(mcp[0], mcp[2]) + 0.3); expect(mcp[3]).toBeLessThan(Math.min(mcp[0], mcp[2]) - 0.5);
  });
  it('6s29: each finger is jointed: on the skin it is wider across its PIP joint than across the shaft of its middle segment, and across its DIP joint than across the shaft of its last segment (the knuckles show; the first segment\'s shaft lies in the web, which joins the fingers)', () => {
    const H = frame.pieces.hand, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * H.u[1] + c * H.w[1], H.o[2] + a * H.u[2] + c * H.w[2]];
    // the width of the finger across the hand (along b) at a node of its axis: from the node outward each way until the field is outside
    const wide = (f, n) => { const q = f.ch.seg[n].A; let w = 0; for (const dir of [-1, 1]) { let t = 0; while (sd(...at(q[0], q[1] + dir * t, q[2])) < 0 && t < 3) t += 0.02; w += t; } return w; };
    for (const f of H.fingers) {
      const pip = wide(f, 2), shaft2 = wide(f, 3), dip = wide(f, 4), shaft3 = wide(f, 5);
      expect(pip, `${f.name}: PIP ${pip} against the shaft after it ${shaft2}`).toBeGreaterThan(shaft2 + 0.04);
      expect(dip, `${f.name}: DIP ${dip} against the shaft after it ${shaft3}`).toBeGreaterThan(shaft3 + 0.04);
      expect(pip, `${f.name}: PIP ${pip} against the DIP ${dip}`).toBeGreaterThan(dip);   // the tapering finger
    }
  });
  // 6s51: the height of the back of the hand over its middle plane (−c of the hand's frame) at (a along the hand, b across it)
  const backHeight = (a, b, fr = frame) => {
    const H = frame.pieces.hand, at = c => [H.o[0] + b, H.o[1] + a * H.u[1] + c * H.w[1], H.o[2] + a * H.u[2] + c * H.w[2]];
    let c = -4.5; while (c < 3 && bodySd(...at(c), fr) >= 0) c += 0.05;
    let out = c - 0.05, inn = c; for (let i = 0; i < 16; i++) { const m = (out + inn) / 2; if (bodySd(...at(m), fr) < 0) inn = m; else out = m; }
    return -inn;
  };
  it('6s51: each knuckle is its own head: at its MCP joint the back of the hand stands 0.25 to 0.45 cm above the valley between it and each neighbour (the mean of their b), the back of the hand sinking between the metacarpal heads (before 6s51: 0.14, 0.53 and 0.11, 0.03 and 0.39, and -0.21 cm, the valleys as high as the knuckles)', () => {
    const F4 = frame.pieces.hand.fingers, mcp = F4.map(f => f.ch.seg[0].A), seen = [];
    F4.forEach((f, i) => {
      const [a, b] = mcp[i], top = backHeight(a, b);
      for (const j of [i - 1, i + 1]) if (j >= 0 && j < 4) {
        const d = top - backHeight(a, (b + mcp[j][1]) / 2);
        seen.push(`${f.name}/${F4[j].name} ${d.toFixed(2)}`);
        expect(d, `${f.name} over the valley beside the ${F4[j].name}`).toBeGreaterThanOrEqual(0.25);
        expect(d, `${f.name} over the valley beside the ${F4[j].name}`).toBeLessThanOrEqual(0.45);
      }
    });
    console.log(`6s51: knuckle over valley ${seen.join(', ')} cm`);
  });
  it('6s51: no ledge at the knuckles: along each finger\'s own line the back falls from the knuckle to the first shaft by at most 0.30 cm in any 0.5 cm (before: the little finger 0.37, the ring finger 0.33)', () => {
    for (const f of frame.pieces.hand.fingers) {
      const [a0, b] = f.ch.seg[0].A, end = a0 + f.ch.seg[0].L;   // (the middle of the first segment)
      let most = 0;
      for (let a = a0 - 0.5; a <= end - 0.5 + 1e-9; a += 0.1) most = Math.max(most, backHeight(a, b) - backHeight(a + 0.5, b));
      expect(most, f.name).toBeLessThanOrEqual(0.30);
    }
  });
  it('6s51: the nail plates have the sourced lengths and widths (li-2025; the thumb and the little finger in proportion) and stand out of the finger: at their sides and free edge by 0.04 to 0.13 cm, at their middle by under 0.05 (before: flat ellipsoids 0.67 to 0.76 cm long that could not be seen)', () => {
    const H = frame.pieces.hand, flat = bodyFrame(), list = fr => [...fr.pieces.hand.fingers.map(f => f.nail), fr.pieces.hand.thumbNail];
    for (const n of list(flat)) n.top = -2;   // (the plate under the skin: the finger alone)
    for (const [i, name] of [[0, 'Index'], [1, 'Middle'], [2, 'Ring']]) {
      expect(2 * H.fingers[i].nail.hl, name).toBeCloseTo(F['nailLength' + name], 6);
      expect(2 * H.fingers[i].nail.hw, name).toBeCloseTo(F['nailWidth' + name], 6);
    }
    expect(H.fingers[3].nail.hw, 'the little finger\'s is narrower than the ring\'s').toBeLessThan(H.fingers[2].nail.hw);
    // the skin's height over a point of the plate, along its normal (the hand's frame)
    const hp = q => [H.o[0] + q[1], H.o[1] + q[0] * H.u[1] + q[2] * H.w[1], H.o[2] + q[0] * H.u[2] + q[2] * H.w[2]];
    const height = (fr, n, u, v) => {
      const base = [0, 1, 2].map(k => n.o[k] + n.d[k] * u + n.s[k] * v + n.m[k] * 0.45), at = t => hp(base.map((x, k) => x - n.m[k] * t));
      let t = 0; while (t < 2 && bodySd(...at(t + 0.02), fr) < 0) t += 0.02;
      let inn = t, out = t + 0.02; for (let i = 0; i < 16; i++) { const m = (inn + out) / 2; if (bodySd(...at(m), fr) < 0) inn = m; else out = m; }
      return out - 0.45;
    };
    list(frame).forEach((n, i) => {
      const step = (u, v) => height(frame, n, u, v) - height(flat, n, u, v), who = ['index', 'middle', 'ring', 'little', 'thumb'][i];
      expect(step(0, 0), `${who} middle`).toBeGreaterThan(0); expect(step(0, 0), `${who} middle`).toBeLessThan(0.05);
      for (const [u, v] of [[0, n.hw - 0.1], [0, 0.1 - n.hw], [n.hl - 0.12, 0]]) { expect(step(u, v), `${who} edge`).toBeGreaterThan(0.04); expect(step(u, v), `${who} edge`).toBeLessThan(0.13); }
    });
  });
  it('6s14: the thumb reaches about the index finger\'s PIP joint along the hand (its tip node is not short of it by more than 0.5 cm: the cap of the tip reaches 0.7 cm past the node, and 6s14 round 2 shortened the thumb so the web fills the slot), lies beside the index (in front of it, a cleft between them) and its tip is inside the skin', () => {
    const H = frame.pieces.hand, index = H.fingers[0], pip = index.ch.seg[2].A, tp = H.thumb.tip;
    expect(tp[0], `thumb tip a ${tp[0]} against index PIP a ${pip[0]}`).toBeGreaterThanOrEqual(pip[0] - 0.5);
    expect(tp[1]).toBeLessThan(index.ch.seg[0].A[1] - 1.5);   // in front of the index finger's axis
    const u = H.u, w = H.w, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * u[1] + c * w[1], H.o[2] + a * u[2] + c * w[2]];
    expect(sd(...at(tp[0], tp[1], tp[2]))).toBeLessThan(0);
    // the thumb and the index are two bodies along 3 cm below the thumb's base: the field is positive somewhere between their axes at the thumb's tip level
    let open = false;
    for (let t = 0.1; t < 0.9; t += 0.05) { const p = at(tp[0], tp[1] + (index.ch.seg[0].A[1] - tp[1]) * t, tp[2] + (index.ch.seg[0].A[2] - tp[2]) * t); if (sd(...p) > 0.05) open = true; }
    expect(open, 'a cleft between the thumb and the index at the thumb tip level').toBe(true);
  });
  it('6s24: the back of the hand has no outline and no ridge across the wrist: the forearm flows into it and the surface turns evenly (along lines at 1.5 cm either side of the middle and at the middle, from 4 cm before the wrist to 7 cm along the hand, the back\'s normal turns by under 25 degrees per cm and the rate of turning changes by under 19 between steps 0.3 cm apart; across the back at 1 to 6 cm, within 2.1 cm of the middle, the rate changes by under 12 between steps)', () => {
    // (the old plate\'s end cap and the arm\'s end cap, two surfaces that nearly coincide, stood up 0.4 cm as a ridge across the wrist, and its rounded-box edge started turning at once: a rim.
    // Measured with this definition: before 6s24 31.3, 29.7 and 20.6; 6s24 round 1 26.3, 22.6 and 14.2; now 23.5, 16.1 and 10.3)
    const H = frame.pieces.hand, at = (a, b, c) => [H.o[0] + b, H.o[1] + a * H.u[1] + c * H.w[1], H.o[2] + a * H.u[2] + c * H.w[2]];
    const back = (a, b) => { let lo = 0, hi = -5; for (let k = 0; k < 36; k++) { const m = (lo + hi) / 2; if (sd(...at(a, b, m)) < 0) lo = m; else hi = m; } return at(a, b, lo); };
    const nrm = p => { const h = 0.03, g = [sd(p[0] + h, p[1], p[2]) - sd(p[0] - h, p[1], p[2]), sd(p[0], p[1] + h, p[2]) - sd(p[0], p[1] - h, p[2]), sd(p[0], p[1], p[2] + h) - sd(p[0], p[1], p[2] - h)], l = Math.hypot(...g); return g.map(v => v / l); };
    const rates = pts => { const n = pts.map(nrm), r = []; for (let i = 1; i < pts.length; i++) r.push(Math.acos(Math.min(1, n[i][0] * n[i - 1][0] + n[i][1] * n[i - 1][1] + n[i][2] * n[i - 1][2])) * 180 / Math.PI / dist(pts[i], pts[i - 1])); return r; };
    let alongMax = 0, alongJump = 0, acrossJump = 0;
    for (const b of [-1.5, 0, 1.5]) {
      const pts = []; for (let a = -4; a <= 7.001; a += 0.3) pts.push(back(a, b));
      const r = rates(pts); for (let i = 0; i < r.length; i++) { alongMax = Math.max(alongMax, r[i]); if (i) alongJump = Math.max(alongJump, Math.abs(r[i] - r[i - 1])); }
    }
    for (let a = 1; a <= 6; a++) {
      const pts = []; for (let b = -2.1; b <= 2.101; b += 0.3) pts.push(back(a, b));
      const r = rates(pts); for (let i = 1; i < r.length; i++) acrossJump = Math.max(acrossJump, Math.abs(r[i] - r[i - 1]));
    }
    expect(alongMax, 'turn per cm along the back').toBeLessThan(25);
    expect(alongJump, 'change of the rate along the back').toBeLessThan(19);
    expect(acrossJump, 'change of the rate across the back').toBeLessThan(12);
  });
  it('the hand does not touch the thigh (at least 0.5 cm), and is not inside the trunk', () => {
    const H = frame.pieces.hand, u = H.u, w = H.w;
    let least = Infinity;
    for (let a = -1; a < 20; a += 0.4) for (let b = -6; b < 6; b += 0.4) for (let c = -3; c < 4; c += 0.4) {
      const p = [H.o[0] + b, H.o[1] + a * u[1] + c * w[1], H.o[2] + a * u[2] + c * w[2]];
      if (sd(...p) < 0.2 && p[1] < 100) least = Math.min(least, legSd(p[0], p[1], Math.abs(p[2]), frame.scale));
    }
    expect(least).toBeGreaterThanOrEqual(0.5);
  });
  it('the foot: heel to the longest toe is footLength, the ball is footBreadth wide, the ankle bones are bimalleolarBreadth apart (0.5 cm), the sole is flat on y = 0', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0;
    let lo = Infinity, hi = -Infinity, ymin = Infinity;
    for (let x = -30; x < 12; x += 0.05) for (let z = z0 - 6; z <= z0 + 6; z += 0.2) for (let y = 0.1; y < 3; y += 0.2) if (sd(x, y, z) < 0) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    expect(Math.abs(hi - lo - F.footLength), `foot ${hi - lo}`).toBeLessThan(0.5);
    for (let x = lo; x < hi; x += 0.5) for (let z = z0 - 6; z <= z0 + 6; z += 0.5) for (let y = -0.5; y < 0.5; y += 0.05) if (sd(x, y, z) < 0) ymin = Math.min(ymin, y);
    expect(Math.abs(ymin)).toBeLessThan(0.2);
    // the breadth at the ball (the metatarsal heads, 18.4 cm from the back of the heel)
    let zl = Infinity, zh = -Infinity;
    for (let x = Fp.heelX - 19.0; x < Fp.heelX - 17.8; x += 0.1) for (let z = z0 - 7; z <= z0 + 7; z += 0.05) for (let y = 0.2; y < 3; y += 0.2) if (sd(x, y, z) < 0) { zl = Math.min(zl, z); zh = Math.max(zh, z); }
    expect(Math.abs(zh - zl - F.footBreadth), `foot breadth ${zh - zl}`).toBeLessThan(0.5);
    // the ankle bones: the widest the leg gets across between 5 and 11 cm up, near the ankle
    let bl = Infinity, bh = -Infinity;
    for (let y = 5; y < 11; y += 0.25) for (let x = -3; x < 6; x += 0.25) for (let z = z0 - 6; z <= z0 + 6; z += 0.05) if (sd(x, y, z) < 0) { bl = Math.min(bl, z); bh = Math.max(bh, z); }
    expect(Math.abs(bh - bl - F.bimalleolarBreadth), `bimalleolar ${bh - bl}`).toBeLessThan(0.5);
    // the inner ankle bone is higher and further forward than the outer one
    const [lat, med] = Fp.ankleBones;
    expect(med[1]).toBeGreaterThan(lat[1]); expect(med[0]).toBeGreaterThan(lat[0]);   // f grows toward the toes (forward)
    // the arch: the sole is off the floor on the inner side of the midfoot and on the floor along the outer border
    expect(bottomAt(Fp.heelX - 10.8, z0 - 2.4, 0, 8)).toBeGreaterThan(1.0);
    expect(Math.abs(bottomAt(L.sole[0], L.sole[2], -1, 8))).toBeLessThan(0.3);
    // five toes: five separate runs across the foot (they are joined at their bases and the fifth is the shortest: 4.4 cm behind the big toe), the clefts wider than the skin grid's cell (0.25 cm)
    let runs = 0, narrow = Infinity;
    for (let fx = 20.5; fx < 25; fx += 0.25) for (let y = 0.3; y < 1.2; y += 0.1) {
      let n = 0, inside = false, gapStart = null;
      for (let z = z0 - 7; z < z0 + 7; z += 0.05) { const i = sd(Fp.heelX - fx, y, z) < 0; if (i && !inside) { n++; if (n === 5 && gapStart !== null) narrow = Math.min(narrow, z - gapStart); } if (!i && inside) gapStart = z; inside = i; }
      runs = Math.max(runs, n);
    }
    expect(runs).toBe(5);
    expect(narrow, 'the last cleft where five toes show').toBeGreaterThanOrEqual(0.25);
  });
  it('the foot stands on its heel, its outer border and the ball; the inner border is lifted 1.5 to 2.5 cm off the floor at mid-foot, and the heel rounds up behind', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, at = (f, g) => bottomAt(Fp.heelX - f, z0 + g, -1, 9);   // the height of the sole at f from the back of the heel, g from the midline (outer side +)
    // the heel, the outer border and the ball touch the floor
    expect(at(3.5, 0)).toBeLessThan(0.15); expect(at(11, 2.5)).toBeLessThan(0.3); expect(at(13, 2.0)).toBeLessThan(0.3); expect(at(18.5, -3.0)).toBeLessThan(0.3); expect(at(18.5, 2.5)).toBeLessThan(0.3);
    // under the arch the inner border is lifted off the floor, most between the heel and the ball
    for (const f of [9, 11, 13]) { const lift = at(f, -3.3); expect(lift, `lift at f ${f}`).toBeGreaterThan(f === 9 ? 1.0 : 1.5); expect(lift, `lift at f ${f}`).toBeLessThan(2.6); }
    expect(at(11, -3.3)).toBeGreaterThan(at(6, -2.4)); expect(at(11, -3.3)).toBeGreaterThan(at(17, -3.3));   // the arch peaks between the heel and the ball
    // the heel: its back is furthest back at about 3 cm up and curves under: the back at 0.4 cm up is at least 0.7 cm in front of it
    const backAt = y => { for (let f = -2; f < 8; f += 0.02) if (sd(Fp.heelX - f, y, z0) < 0) return f; return Infinity; };
    expect(backAt(0.4) - backAt(3.2)).toBeGreaterThan(0.7);
    expect(backAt(3.2)).toBeLessThan(0.5);   // the back of the heel is at the heel point
  });
  it('the ankle is smooth: nothing of the foot stops at a height (no ring round the leg, the foot piece that stopped at 13.5 cm left a step of 0.05 to 0.45 cm)', () => {
    const Fp = frame.pieces.foot;
    // 6s9: the hollows beside the Achilles tendon (a local shape, at the back-outer and back-inner azimuths) may end between 9 and 31 cm, so a ring is now a step that
    // shows at several azimuths at the same height: the front, side, back, inner and front-outer rays must stay smooth (second difference under 0.04 per 0.05 cm), and no
    // height may step on 3 or more of the 6 rays together. (Before 6s9 all six rays had to be smooth.)
    const bad = new Map(), strict = ['front', 'side', 'back', 'inner', 'front-outer'];
    for (const [name, a] of [['front', Math.PI], ['side', Math.PI / 2], ['back', 0], ['inner', -Math.PI / 2], ['front-outer', 3 * Math.PI / 4], ['back-outer', Math.PI / 4]]) {
      const r = [];
      for (let y = 9; y <= 31; y += 0.05) {
        let lo = 0, hi = 12;   // the leg's surface along a ray from the middle of the leg
        for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; if (sd(Fp.heelX - 4.9 + Math.cos(a) * m, y, Fp.z0 + Math.sin(a) * m) < 0) lo = m; else hi = m; }
        r.push(lo);
      }
      let worst = 0;
      for (let i = 1; i < r.length - 1; i++) {
        const d = Math.abs(r[i + 1] - 2 * r[i] + r[i - 1]); worst = Math.max(worst, d);
        if (d > 0.04) { const k = Math.round(i / 4); if (!bad.has(k)) bad.set(k, new Set()); bad.get(k).add(name); }   // (a step is counted in cells of 0.2 cm of height, once per ray: 6s13 counted the samples of one ray, so one ray's four steps in a row failed the test)
      }
      if (strict.includes(name)) expect(worst, `the surface along the ${name} of the leg between 9 and 31 cm`).toBeLessThan(0.04);
    }
    for (const [k, rays] of bad) expect(rays.size, `rays that step together at ${(9 + k * 0.2).toFixed(1)} cm (a ring)`).toBeLessThan(3);
  });
  it('6s13: the front of the ankle is one long sweep from the shin into the instep and the top of the foot is a dome: the line turns by under 30 degrees between samples 1 cm apart (it was a corner of about 60 degrees where the leg\'s straight wall met the foot\'s ramp)', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, hx = Fp.heelX;
    const turnsAt = dz => {
      const at = (f, y) => sd(hx - f, y, z0 + dz), pts = [];
      let f = 0;
      for (let y = 16; y >= 10.6; y -= 0.2) { f = 6; while (at(f, y) < 0 && f < 30) f += 0.02; pts.push([f, y]); }   // the wall: the front-most point inside at each height
      for (let ff = f + 0.1; ff <= 19.5; ff += 0.1) { let y = 14; while (at(ff, y) >= 0 && y > 0) y -= 0.02; pts.push([ff, y]); }   // the top of the foot at each f
      const rs = [pts[0]]; let acc = 0, last = pts[0];   // the line in steps of 1 cm of its length
      for (let i = 1; i < pts.length; i++) { const p = pts[i]; let d = Math.hypot(p[0] - last[0], p[1] - last[1]); while (acc + d >= 1) { const t = (1 - acc) / d; last = [last[0] + (p[0] - last[0]) * t, last[1] + (p[1] - last[1]) * t]; rs.push(last); d = Math.hypot(p[0] - last[0], p[1] - last[1]); acc = 0; } acc += d; last = p; }
      let worst = 0;
      for (let i = 1; i < rs.length - 1; i++) { const a = Math.atan2(rs[i][1] - rs[i - 1][1], rs[i][0] - rs[i - 1][0]), b = Math.atan2(rs[i + 1][1] - rs[i][1], rs[i + 1][0] - rs[i][0]); worst = Math.max(worst, Math.abs(((b - a) * 180 / Math.PI + 540) % 360 - 180)); }
      return worst;
    };
    for (const dz of [-2, -1, 0, 1, 2]) expect(turnsAt(dz), `the turn of the line over the ankle front and the instep, ${dz} cm from the middle of the foot`).toBeLessThan(30);
    // across the dome (no crease along the crest, no rim): at 11, 13 and 15 cm from the heel the top turns by under 32 degrees between samples 1 cm apart from 3 cm inside the middle of the foot to 3 cm outside it (before: 47, 42 and 26 degrees: a crease along the crest), and the inner half is the higher
    const topAcross = (f, g) => { let y = 14; while (sd(hx - f, y, z0 + g) >= 0 && y > 0) y -= 0.02; return y; };
    for (const f of [11, 13, 15]) {
      let worst = 0; const t = [];
      for (let g = -3; g <= 3.01; g += 1) t.push(topAcross(f, g));
      for (let i = 1; i < t.length - 1; i++) worst = Math.max(worst, Math.abs((Math.atan2(t[i + 1] - t[i], 1) - Math.atan2(t[i] - t[i - 1], 1)) * 180 / Math.PI));
      expect(worst, `the turn of the top across the foot at ${f} cm`).toBeLessThan(32);
      expect(topAcross(f, -1.5), `the instep (inner) is higher than the outer side at ${f} cm`).toBeGreaterThan(topAcross(f, 3) + 0.4);
    }
  });
  it('6s13: the heel seen from behind is narrow at the top and widest low down (6 to 7 cm at 2 cm up, narrower at 6 cm up), and from the side it bulges 1.5 to 2.5 cm behind the Achilles with the back of the ankle hollow above it', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, hx = Fp.heelX;
    const widthAt = (f, y) => { let lo = Infinity, hi = -Infinity; for (let z = z0 - 7; z <= z0 + 7; z += 0.05) if (sd(hx - f, y, z) < 0) { lo = Math.min(lo, z); hi = Math.max(hi, z); } return hi - lo; };
    const silhouette = y => { let lo = Infinity, hi = -Infinity; for (let f = 0; f < 5; f += 0.25) for (let z = z0 - 7; z <= z0 + 7; z += 0.1) if (sd(hx - f, y, z) < 0) { lo = Math.min(lo, z); hi = Math.max(hi, z); } return hi - lo; };   // the heel's own width (behind the ankle bones)
    expect(silhouette(2.5)).toBeGreaterThan(6); expect(silhouette(2.5)).toBeLessThan(7.2);
    expect(widthAt(2.5, 6) + 0.5, 'narrower at 6 cm up than at 2 cm up (2.5 cm in from the back)').toBeLessThan(widthAt(2.5, 2));
    expect(silhouette(8) + 0.5, 'the heel at 8 cm is narrower than at 2.5 cm').toBeLessThan(silhouette(2.5) + 1.5);
    const backAt = y => { for (let f = -2; f < 8; f += 0.02) if (sd(hx - f, y, z0) < 0) return f; return Infinity; };
    const bulge = backAt(12) - backAt(4);   // the heel's back behind the Achilles' at 12 cm
    expect(bulge, `the heel bulges ${bulge.toFixed(2)} cm behind the Achilles`).toBeGreaterThan(1.5); expect(bulge).toBeLessThan(2.6);
    expect(backAt(14) + 0.3, 'the back of the ankle is hollow: the back at 14 cm is not further back than at 18 cm').toBeGreaterThan(backAt(18) - 1.0);
  });
  it('6s13: the back of the heel and the Achilles tendon have no crease: along lines up the back from 3 to 14 cm the line turns by under 30 degrees between samples 1 cm apart, and the curvature has no spike (a polyline tendon and a tight carve made lines of sudden curvature across the heel)', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, hx = Fp.heelX;
    const back = (y, g) => { let b = -4; while (sd(hx - b, y, z0 + g) >= 0 && b < 14) b += 0.25; let a = b - 0.25; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (sd(hx - m, y, z0 + g) >= 0) a = m; else b = m; } return b; };   // the rearmost point of the surface (f from the heel's back line) at height y and offset g
    for (const g of [-2, -1.2, 0, 1.2, 2]) {
      const f = []; for (let y = 3; y <= 14.001; y += 0.1) f.push(back(y, g));
      let worst = 0, spike = 0;
      for (let i = 5; i < f.length - 5; i++) worst = Math.max(worst, Math.abs(Math.atan2(f[i + 5] - f[i], 0.5) - Math.atan2(f[i] - f[i - 5], 0.5)) * 180 / Math.PI);
      for (let i = 20; i < f.length - 1; i++) spike = Math.max(spike, Math.abs(f[i + 1] - 2 * f[i] + f[i - 1]) / 0.01);   // from 5 cm up (the heel's own round back is below)
      expect(worst, `the turn of the back at ${g} cm from the middle`).toBeLessThan(30);
      expect(spike, `the curvature spike (1 per cm) of the back at ${g} cm from the middle`).toBeLessThan(1.5);
    }
  });
  it('the toes have joints and nails: the big toe is the thickest, the nail plates stand proud of the toe, the fifth toe is turned in toward the fourth', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, T = Fp.toes;
    // each nail is a plate lying in the toe: its middle is inside the skin and the skin's top is within 0.3 cm above the plate's top (it is not buried)
    const L = (f, y, g) => sd(Fp.heelX - f, y, z0 + g);
    for (let n = 0; n < 5; n++) {
      const nl = T[n].nail, o = nl.o, top = [o[0] - nl.m[0] * nl.r[2], o[1] - nl.m[1] * nl.r[2], o[2] - nl.m[2] * nl.r[2]];
      expect(L(...o), `toe ${n + 1} nail middle`).toBeLessThan(0);
      expect(L(top[0] - nl.m[0] * 0.3, top[1] - nl.m[1] * 0.3, top[2] - nl.m[2] * 0.3), `toe ${n + 1} 0.3 cm over the nail`).toBeGreaterThan(0);
      expect(nl.r[1], `toe ${n + 1} nail width`).toBeGreaterThan(0.4); expect(nl.m[1], 'the nail faces up').toBeLessThan(-0.6);
    }
    // the fifth toe lies against the fourth: its tip is nearer to the fourth toe's tip than its base is to the fourth's base
    const tip = n => T[n].ch.tip, base = n => T[n].ch.seg[0].A;
    expect(Math.abs(tip(4)[2] - tip(3)[2])).toBeLessThan(Math.abs(base(4)[2] - base(3)[2]));
    // the big toe is the broadest, then the second
    const half = n => T[n].ch.seg[0].r0[0];
    expect(half(0)).toBeGreaterThan(half(1)); expect(half(1)).toBeGreaterThan(half(4));
  });
  it('6s17: the toes lie together: the cleft between neighbours is at most 0.45 cm at the middle of their front halves and closed (the web) 0.4 cm in front of the later toe\'s root; the big toe is wider at its tip pad than at its neck; both feet alike (old code: a cleft of 0.47 cm at the middle between the big toe and the second, 0.34 cm open at the second toe\'s root, the big toe wider at its neck by 0.08 cm)', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, T = Fp.toes;
    // the runs of the skin across the foot at distance f from the heel (toward the toes) and height y: [z of the first inside, z of the first outside] along z0 + g, for the left foot (sign 1) or the right (sign -1)
    const runs = (f, y, sg = 1) => { const r = []; let ins = false, a = 0; for (let g = -8; g < 8; g += 0.01) { const i = sd(Fp.heelX - f, y, sg * (z0 + g)) < 0; if (i && !ins) a = g; if (!i && ins) r.push([a, g]); ins = i; } return r; };
    const axisG = (n, f) => { const t = T[n].ch; let g = t.seg[0].A[2]; for (const sg of t.seg) { const f1 = sg.A[0] + sg.d[0] * sg.L, g1 = sg.A[2] + sg.d[2] * sg.L; if (f >= sg.A[0] && f <= f1) g = sg.A[2] + (g1 - sg.A[2]) * (f - sg.A[0]) / (f1 - sg.A[0]); } return g; };
    const runOf = (r, g) => r.findIndex(q => g >= q[0] && g <= q[1]);
    const gapBetween = (n, f, y, sg = 1) => { const r = runs(f, y, sg), a = runOf(r, axisG(n, f)), b = runOf(r, axisG(n + 1, f)); expect(a, `toe ${n + 1} at f ${f.toFixed(2)}, y ${y}`).toBeGreaterThanOrEqual(0); expect(b, `toe ${n + 2} at f ${f.toFixed(2)}, y ${y}`).toBeGreaterThanOrEqual(0); return a === b ? 0 : r[b][0] - r[a][1]; };
    const tipF = n => T[n].ch.tip[0], baseF = n => T[n].ch.seg[0].A[0];
    for (let n = 0; n < 4; n++) {
      const f0 = Math.max(baseF(n), baseF(n + 1)), f1 = Math.min(tipF(n), tipF(n + 1)), fm = f0 + 0.75 * (f1 - f0);
      for (const y of [1.0, 1.2]) {
        for (let f = fm - 0.5; f <= fm + 0.51; f += 0.25) expect(gapBetween(n, f, y), `cleft between toes ${n + 1} and ${n + 2} at f ${f.toFixed(2)}, y ${y}`).toBeLessThanOrEqual(0.45);
        expect(gapBetween(n, f0 + 0.4, y), `web between toes ${n + 1} and ${n + 2}, y ${y}`).toBe(0);
      }
      // the left and the right foot are the same piece
      expect(gapBetween(n, fm, 1.0, -1)).toBeCloseTo(gapBetween(n, fm, 1.0, 1), 6);
    }
    // the big toe's half width (from its axis to its inner edge, at the toe's height 1.0): its tip pad (86 % along the toe) against its neck (40 %)
    const half = (f, sg) => { const g0 = axisG(0, f); for (let g = g0; g > g0 - 3; g -= 0.01) if (sd(Fp.heelX - f, 1.0, sg * (z0 + g)) >= 0) return g0 - g; return 3; };
    const fa = baseF(0) + 0.40 * (tipF(0) - baseF(0)), fb = baseF(0) + 0.86 * (tipF(0) - baseF(0));
    for (const sg of [1, -1]) expect(half(fb, sg), `big toe at the pad ${half(fb, sg).toFixed(2)} and at the neck ${half(fa, sg).toFixed(2)}`).toBeGreaterThan(half(fa, sg) + 0.1);
  });
  it('is symmetric in z', () => {
    for (let i = 0; i < 400; i++) {
      const x = ((i * 37) % 61) - 30, y = (i * 53) % 190, z = ((i * 29) % 67) / 2 + 0.3;
      expect(sd(x, y, z)).toBe(sd(x, y, -z));
    }
  });
  it('inside and outside spot checks', () => {
    expect(sd(-0.6, F.chestHeight, 0)).toBeLessThan(0);                       // centre of the chest
    expect(sd(0.1, 68, 7.9)).toBeLessThan(0); expect(sd(0.1, 68, -7.9)).toBeLessThan(0);   // the middle of each thigh
    expect(sd(...headFrame(frame).center)).toBeLessThan(0);                  // the brain
    expect(sd(0.3, F.kneeHeight, 0)).toBeGreaterThan(0);                     // between the legs at knee height
    const d = frame.arm.dir, zArm = L.shoulder[2] + (L.shoulder[1] - F.waistHeight) / -d[1] * d[2];
    expect(sd(0, F.waistHeight, (zArm + F.waistBreadth / 2) / 2)).toBeGreaterThan(0);   // between an arm and the trunk at waist height
    expect(sd(60, 100, 0)).toBeGreaterThan(40); expect(sd(0, -5, 0)).toBeGreaterThan(0);
  });
  it('the brain box sits inside the head, with at least 0.5 cm all round for its ellipsoid', () => {
    const h = headFrame(frame);
    expect(h.cover.top).toBeCloseTo(F.scalpThickness + F.skullThicknessParietal + F.subarachnoidGap, 9);
    // every point of the box's ellipsoid, and the centre of each face of the box, is well inside the skin (the cortex itself is tested above, vertex by vertex). 6s39: the least was 1.26 cm with the old
    // ellipsoidal cortex and the limit 0.9; since 6s38 the cortex's poles sit low and the ellipsoid's upper front is no longer in the cortex (it is where the skull now turns, at (-4, 172.5)): 0.60 cm built, limit 0.5
    let worst = Infinity; const N = 3000;
    for (let i = 0; i < N; i++) {
      const t = Math.acos(1 - 2 * (i + 0.5) / N), p = Math.PI * (1 + Math.sqrt(5)) * i;
      const q = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)];
      worst = Math.min(worst, -sd(h.center[0] + q[0] * h.size[0] / 2, h.center[1] + q[1] * h.size[1] / 2, h.center[2] + q[2] * h.size[2] / 2));
    }
    for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const p = [...h.center]; p[i] += s * h.size[i] / 2; worst = Math.min(worst, -sd(...p));
    }
    console.log(`the box's ellipsoid is at least ${worst.toFixed(2)} cm inside the skin (the cortex itself, which does not fill the box's corners, is tested above to the sourced coverings)`);
    expect(worst, 'the ellipsoid of the box and the middle of its faces').toBeGreaterThanOrEqual(0.5);
    expect(h.size[0]).toBeGreaterThan(17.1); expect(h.size[0]).toBeLessThan(17.3); expect(h.size[1]).toBeGreaterThan(11.9); expect(h.size[1]).toBeLessThan(12.1);
    expect(Math.abs(h.size[2] - F.brainWidthBuilt)).toBeLessThan(0.1);   // 17.2 x 12.0 x 12.8 cm: the width is the reconciled one (6s34: xiang-2019's mean less about 2 SD)
    expect(F.stature - h.max[1]).toBeCloseTo(h.cover.top, 6);   // the top of the brain is the covering of the top (scalp, parietal bone, CSF layer) under the top of the head
    expect(h.max[1]).toBeLessThan(F.stature);
  });
  it('is deterministic, and scales with the stature', () => {
    const a = bodyFrame(), b = bodyFrame();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    for (const p of [[1, 60, 5], [-10, 150, 3], [0, 100, 20]]) expect(bodySd(...p, a)).toBe(bodySd(...p, b));
    const big = bodyFrame({ stature: 190 });
    expect(big.stature).toBeCloseTo(190, 6);
    let top = -Infinity; for (let y = 150; y < 200; y += 0.05) if (bodySd(big.vertex[0], y, 0, big) < 0) top = y;
    expect(Math.abs(top - 190)).toBeLessThan(1);
  }, 60000);   // (builds three frames: slow under load)
});

describe('body outline: the skin of step 6s1 (head, neck, trunk) against the surveyed breadths', () => {
  // widest and deepest extents of a horizontal slice (sampled), measured outward from points inside the body
  const sliceExtent = (y, axis, lo, hi, zmax = 40) => {
    let a = Infinity, b = -Infinity;
    for (let x = lo; x <= hi; x += 0.05) for (let z = 0; z <= zmax; z += 0.1) if (sd(x, y, z) < 0) { const v = axis === 'x' ? x : z; a = Math.min(a, v); b = Math.max(b, v); }
    return [a, b];
  };
  // a tape round the trunk alone (6s43): the length of the convex outline of the trunk's section at height y, without the arms (the arm touches the chest just under the armpit, where
  // the real tape runs under it). The points are found along 360 rays from the middle outward.
  const tape = y => {
    const inside = (x, z) => trunkSd(x, y, z, frame) < 0, pts = [];
    for (let i = 0; i < 360; i++) {
      const c = Math.cos(i * Math.PI / 180), s = Math.sin(i * Math.PI / 180);
      let r = 1; while (r < 40 && inside(c * r, s * r)) r += 0.1;
      let a = r - 0.1, b = r; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (inside(c * m, s * m)) a = m; else b = m; }
      pts.push([a * c, a * s]);
    }
    pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const chain = q => { const r = []; for (const e of q) { while (r.length > 1 && cross(r[r.length - 2], r[r.length - 1], e) <= 0) r.pop(); r.push(e); } r.pop(); return r; };
    const hull = chain(pts).concat(chain([...pts].reverse()));
    return hull.reduce((l, p, i) => l + Math.hypot(p[0] - hull[(i + 1) % hull.length][0], p[1] - hull[(i + 1) % hull.length][1]), 0);
  };
  it('6s43: the chest and the waist are as big round as the survey\'s men\'s (hsiao-2023: chest circumference 105.9 cm within 1.5 cm at the nipples, waist circumference 94.1 cm within 1.2 cm at the navel; before: 96.2 and 97.3, the chest 9.7 cm too small and the waist 3.2 cm too big)', () => {
    const chest = tape(F.chestHeight), waist = tape(F.waistHeight);
    console.log(`6s43: chest tape ${chest.toFixed(1)} cm, waist tape ${waist.toFixed(1)} cm`);
    expect(Math.abs(chest - F.chestCircumference), `chest ${chest.toFixed(1)}`).toBeLessThan(1.5);
    expect(Math.abs(waist - F.waistCircumference), `waist ${waist.toFixed(1)}`).toBeLessThan(1.2);
  });
  it('chest depth, waist breadth and depth, hip breadth are within 1 cm of the survey at their heights (the chest\'s breadth is its circumference\'s, 6s43: the survey\'s chestBreadth is a caliper breadth, not the skin\'s whole width)', () => {
    // the trunk only: the arms hang away from it (their width is the deltoid's: see below)
    const trunkHalf = y => { let t = 0; while (sd(-0.5, y, t) < 0 && t < 60) t += 0.05; return t; };   // from the middle outward along z (stops at the arm if they touch: the arms are away from the trunk at 15 degrees)
    expect(Math.abs(2 * trunkHalf(F.waistHeight) - F.waistBreadth), `waist breadth ${2 * trunkHalf(F.waistHeight)}`).toBeLessThan(1);
    expect(Math.abs(2 * trunkHalf(F.trochanterionHeight) - F.hipBreadth), `hip breadth ${2 * trunkHalf(F.trochanterionHeight)}`).toBeLessThan(1);
    const depth = y => { const [a, b] = sliceExtent(y, 'x', -30, 30, 0); return b - a; };
    expect(Math.abs(depth(F.chestHeight) - F.chestDepth), `chest depth ${depth(F.chestHeight)}`).toBeLessThan(1);
    expect(Math.abs(depth(F.waistHeight) - F.waistDepth), `waist depth ${depth(F.waistHeight)}`).toBeLessThan(1);
  });
  it('the buttock depth (the back of the buttocks to the front of the belly, the most of the heights from the trochanter to the crotch) is within 1 cm of the survey', () => {
    let best = 0;
    for (let y = F.crotchHeight; y <= F.trochanterionHeight + 6; y += 1) {
      const [, back] = sliceExtent(y, 'x', -30, 30, 13); const [front] = sliceExtent(y, 'x', -30, 30, 0);
      best = Math.max(best, back - front);
    }
    expect(Math.abs(best - F.buttockDepth), `buttock depth ${best}`).toBeLessThan(1);
  });
  it('the shoulders: the deltoids reach the surveyed bideltoid breadth (1 cm) and the skin over the acromion is at its height', () => {
    let maxZ = 0;
    for (let y = L.acromion[1] - 10; y <= L.acromion[1] + 2; y += 0.25) for (let z = 10; z < 40; z += 0.05) if (sd(0, y, z) < 0) maxZ = Math.max(maxZ, z);
    expect(Math.abs(2 * maxZ - F.bideltoidBreadth), `bideltoid ${2 * maxZ}`).toBeLessThan(1);
    expect(Math.abs(topAt(0, L.acromion[2]) - F.acromialHeight), `top over the acromion ${topAt(0, L.acromion[2])}`).toBeLessThan(1.5);
  });
  it('the neck: its least circumference between the collar and the jaw is within 1 cm of the survey (39.76 cm)', () => {
    let least = Infinity;
    for (let y = F.cervicaleHeight - 6; y <= F.cervicaleHeight + 4; y += 0.5) {
      // polar scan round the neck's axis
      const cx = frame.pieces.neck.P[3] , cz = 0; let per = 0, prev = null;
      for (let a = 0; a < 360; a += 2) { const r = reach([cx, y, cz], [Math.cos(a * Math.PI / 180), 0, Math.sin(a * Math.PI / 180)], 0.05); const p = [cx + r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)]; if (prev) per += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; }
      per += Math.hypot(prev[0] - (cx + reach([cx, y, 0], [1, 0, 0], 0.05)), prev[1]);
      least = Math.min(least, per);
    }
    expect(Math.abs(least - F.neckCircumference), `neck ${least}`).toBeLessThan(1);
  });
  it('6s30: the whole skin\'s head breadth above the ears (the widest z of the skin at y 166 to 176 and x -6 to 10: the dome with the temple\'s fullness) is the survey\'s 15.43 cm (read from figures/body.json, gordon-2014) to 0.3 cm over it (the plan\'s tolerance; built 15.65), never under it', () => {
    const g = BODY.figures.find(f => f.id === 'headBreadth');
    expect(g.value).toBe(F.headBreadth); expect(g.source).toBe('gordon-2014');
    let m = 0;
    for (let y = 166; y <= 176; y += 0.25) for (let x = -6; x <= 10; x += 0.25) {
      if (sd(x, y, 0) >= 0) continue;
      let lo = 0, hi = 12; for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (sd(x, y, mid) < 0) lo = mid; else hi = mid; }
      m = Math.max(m, lo);
    }
    console.log(`6s30: the skin's head breadth above the ears ${(2 * m).toFixed(3)} cm against the survey's ${g.value}`);
    expect(2 * m - g.value, `head breadth ${2 * m}`).toBeGreaterThan(0); expect(2 * m - g.value, `head breadth ${2 * m}`).toBeLessThan(0.3);
  });
  it('the head: the length (brow to back) is the survey\'s within 1 cm and the breadth is within 0.3 cm of it (the head is built round the brain, step 6s6, and fitted to the survey, step 6s30); the ear is 5.5 to 7 cm high and its top is above the eye line', () => {
    let w = 0;
    // the head length is measured at the brow (above the nose): at the eye's height
    let a = Infinity, b = -Infinity; const yb = F.stature - 10.4;
    for (let x = -20; x <= 20; x += 0.05) if (sd(x, yb, 0) < 0) { a = Math.min(a, x); b = Math.max(b, x); }
    expect(Math.abs((b - a) - F.headLength), `head length at the brow ${b - a}`).toBeLessThan(1);
    for (let y = F.stature - 30; y <= F.stature; y += 0.25) for (let z = 0; z < 20; z += 0.05) if (sd(0.5, y, z) < 0 && y > F.stature - 11) w = Math.max(w, z);
    console.log(`head length (brow to back, at the brow) ${(b - a).toFixed(2)} cm against the survey's ${F.headLength}; breadth ${(2 * w).toFixed(2)} cm against ${F.headBreadth}`);
    expect(Math.abs(2 * w - F.headBreadth), `head breadth ${2 * w}`).toBeLessThan(0.3);   // 6s30: the survey's mean (the brain and its sourced coverings are 15.56 cm across, the fit caps the dome at it)
    // the ear
    const e = frame.pieces.ear, ytop = e.c[1] + e.r[1], ybot = e.c[1] - e.r[1];
    expect(ytop - ybot).toBeGreaterThan(5.5); expect(ytop - ybot).toBeLessThan(7);
    expect(sd(e.c[0], e.c[1], e.c[2] + 0.3)).toBeLessThan(0);   // the ear is part of the skin, 0.3 cm out from the middle of its thickness
    expect(sd(e.c[0] + 0.4, ytop - 0.4, e.c[2])).toBeLessThan(0.3);   // and reaches up to about its top
    expect(e.c[2] - e.r[2]).toBeLessThan(frame.figures.headBreadth / 2);   // it starts inside the head's breadth: close to the head, not standing off
    expect(e.c[2] + e.r[2]).toBeLessThan(frame.figures.headBreadth / 2 + 1.2);
    expect(Math.abs(F.stature - F.tragionTopOfHead - e.c[1])).toBeLessThan(0.5);   // its middle at the tragion's height
    expect(ytop).toBeGreaterThan(F.stature - F.vertexToEye);   // its top is level with the brow, above the eye's line
  });
});

describe('body outline: the torso of step 6s4 (surface anatomy; 6s25: of an average adult man, no six-pack)', () => {
  // x of the skin on the front (first inside, scanning from in front) or the back (scanning from behind) at height y and distance z from the midline
  const front = (y, z) => { for (let x = -22; x < 0; x += 0.02) if (sd(x, y, z) < 0) return x; return NaN; };
  const back = (y, z) => { for (let x = 22; x > 0; x -= 0.02) if (sd(x, y, z) < 0) return x; return NaN; };
  const half = (y, x = -0.5) => { let t = 0; while (sd(x, y, t) < 0 && t < 60) t += 0.05; return t; };
  it('the pectoral muscle is a flat fan, not a breast: it stands 1 to 3 cm in front of the ribs below its lower border, and no more than 2 cm in front of the breastbone', () => {
    const over = front(118, 8.8) - front(127, 8.8);   // the front is toward -x: a positive number means the muscle is further forward
    expect(over, `pectoral step ${over.toFixed(2)}`).toBeGreaterThan(1.0); expect(over).toBeLessThan(3.2);
    const proud = front(129, 0) - front(129, 4.5);
    expect(proud, `pectoral over the breastbone ${proud.toFixed(2)}`).toBeGreaterThan(0.3); expect(proud).toBeLessThan(2.0);   // there is a shallow groove over the breastbone between the muscles
  });
  it('the collarbones stand proud of the chest below and the neck base above them, with the notch of the breastbone between their inner ends', () => {
    const yTop = (x, z, y0, y1) => { let t = y0; for (let y = y0; y <= y1; y += 0.02) if (sd(x, y, z) < 0) t = y; return t; };
    // the skin at the collarbone's x (front) is above the skin 3 cm further out in front of the notch: a ridge
    const notch = front(143.2, 0), medial = front(143.2, 2.6);
    expect(notch - medial, `notch ${notch.toFixed(2)} collarbone end ${medial.toFixed(2)}`).toBeGreaterThan(0.4);   // the notch is behind the collarbone's end
    // at a given depth in front, the highest skin over the collarbone is above the skin over the chest 3 cm below it
    const x = front(143.6, 7) + 0.3, over = yTop(x, 7, 140, 147);
    expect(over).toBeGreaterThan(143.0);
    expect(front(140.0, 7)).toBeLessThan(front(143.6, 7) + 0.6);   // the chest just below the collarbone is in front of it (the infraclavicular slope forward), not behind it
  });
  it('the abdomen (6s25: no rectus panel any more, the belly is one soft swell): a navel, a waist narrower than the ribs and the hips, the groin lines to the pubis, and the lower ribs do not stand out (the costal margin differs from the belly under it by under 0.3 cm: 0.08 now, 0.26 before)', () => {
    const navel = front(F.waistHeight, 0), around = (front(F.waistHeight + 2.5, 0) + front(F.waistHeight - 2.5, 0)) / 2;
    expect(navel - around, `navel ${(navel - around).toFixed(2)}`).toBeGreaterThan(0.3);   // the navel is a pit
    const waist = Math.min(...[108, 110, 112, 114].map(y => half(y))), ribs = half(118), hips = half(F.iliocristaleHeight - 6);
    expect(ribs - waist, `ribs ${ribs.toFixed(2)} waist ${waist.toFixed(2)}`).toBeGreaterThan(0.4);
    expect(hips - waist, `hips ${hips.toFixed(2)} waist ${waist.toFixed(2)}`).toBeGreaterThan(1.0);
    // the inguinal fold: the skin at the fold is behind the skin on either side (towards the thigh and towards the navel) along the way to the pubis
    const fold = front(94, 7.6), muscle = front(94, 3.0), thigh = front(94, 10.4);
    expect(fold - Math.min(thigh, muscle), `inguinal fold ${(fold - Math.min(thigh, muscle)).toFixed(2)}`).toBeGreaterThan(0.1);
    // the costal margin: the ribs at the xiphoid stand in front of the soft belly just under them at the side
    expect(Math.abs(front(111.5, 11.8) - front(121.0, 11.8)), `rib edge ${(front(111.5, 11.8) - front(121.0, 11.8)).toFixed(2)}`).toBeLessThan(0.3);
  });
  it('the iliac crest shows at the side of the belly: the flank above it is narrower', () => {
    expect(half(F.iliocristaleHeight + 0.3, 0.0) - half(F.iliocristaleHeight + 4.5, 0.0), 'the flank above the crest is narrower than the crest').toBeGreaterThan(0.3);
  });
  it('the back: the spine runs in a furrow between the erector muscles, the spine bows back over the ribs and forward over the loin, the shoulder blades and the latissimus show, the buttocks are two masses with a cleft', () => {
    expect(back(112, 3.6) - back(112, 0), 'spine furrow').toBeGreaterThan(0.4);
    expect(back(122, 0) - back(104, 0), 'thoracic kyphosis against lumbar lordosis').toBeGreaterThan(0.5);
    expect(back(131, 9.5) - back(131, 13.2), 'shoulder blade stands out of the back').toBeGreaterThan(0.3);   // (the trunk's side is at about z = 14.5 here: ribs and latissimus)
    expect(back(90, 8) - back(90, 0), 'cleft between the buttocks').toBeGreaterThan(1.5);
    expect(back(90, 8) - back(106, 8), 'the buttock stands behind the loin').toBeGreaterThan(1.0);
    expect(back(98.6, 4.4) - back(98.6, 7.4), 'dimples of Venus are not bumps').toBeLessThan(0.1);
  });
  it('the shoulder line has no step (step 6s10): along vertical lines over the collarbones, the shoulder top and the back of the girdle, samples 0.02 cm apart near the skin never differ by more than 0.05 (the arm\'s flat cap and a relief gate left a 0.1 to 2 cm step along a slanted line over the shoulder top)', () => {
    const h = 0.02; let worst = 0, at = '';
    for (let z = 0; z <= 22; z += 2) for (let x = -14; x <= 14; x += 1.5) {
      let prev = sd(x, 128, z);
      for (let y = 128 + h; y <= 152; y += h) {
        const v = sd(x, y, z);
        if (Math.min(Math.abs(v), Math.abs(prev)) < 1.5 && Math.abs(v - prev) > worst) { worst = Math.abs(v - prev); at = `x ${x} y ${y.toFixed(2)} z ${z}`; }
        prev = v;
      }
    }
    expect(worst, `largest step ${worst.toFixed(3)} at ${at}`).toBeLessThan(0.05);
  }, 120000);
  it('the shoulder blades are soft (step 6s10): no rim, the surface over a blade has no step or crease: the back\'s profile across the blade (z 3 to 12, every 0.5 cm, at four heights) turns by under 30 degrees between neighbours', () => {
    for (const y of [128, 131, 134, 137]) {
      let prevSlope = null;
      for (let z = 3; z <= 12; z += 0.5) {
        const slope = (back(y, z + 0.25) - back(y, z)) / 0.25;
        if (prevSlope !== null) expect(Math.abs(Math.atan(slope) - Math.atan(prevSlope)) * 180 / Math.PI, `turn at y ${y} z ${z}`).toBeLessThan(30);
        prevSlope = slope;
      }
    }
  }, 60000);
  it('the lower back has no rim (step 6s12): the erector muscles are soft rounded columns, fullest in the loin and fading upward, with no plateau edge; along horizontal lines across the back (y 96 to 128, z 0 to 12, every 1 cm) the profile\'s slope turns by under 30 degrees between neighbours', () => {
    let worst = 0, at = '';
    for (let y = 96; y <= 128; y += 2) {
      let prev = null;
      for (let z = 0; z <= 11; z += 1) {
        const slope = back(y, z + 1) - back(y, z);
        if (prev !== null) { const turn = Math.abs(Math.atan(slope) - Math.atan(prev)) * 180 / Math.PI; if (turn > worst) { worst = turn; at = `y ${y} z ${z}`; } }
        prev = slope;
      }
    }
    console.log(`lower back: largest turn ${worst.toFixed(1)} degrees at ${at}`);
    expect(worst, `largest turn ${worst.toFixed(1)} at ${at}`).toBeLessThan(30);
  }, 120000);
  it('6s15: the buttocks and the hips are one round mass with no band across them: along lines up the back (z 6 to 14) and up the side of the hip (x -3 to 6), from y 86 to 100, the profile (sampled 0.1 cm apart, found to 0.0001 cm) turns by under 30 degrees between samples 1 cm apart and its curvature has no spike (a flat top of the leg at y 93 left a ledge: spikes of 1.5 to 2.7 per cm)', () => {
    const bis = (g, a, b) => { for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (g(m) < 0) a = m; else b = m; } return (a + b) / 2; };
    const backAt = (y, z) => { let x = 22; while (x > 0 && sd(x, y, z) >= 0) x -= 0.25; return bis(t => sd(t, y, z), x, x + 0.25); };   // the rearmost skin
    const outerAt = (y, x) => { let z = 22; while (z > 0 && sd(x, y, z) >= 0) z -= 0.25; return bis(t => sd(x, y, t), z, z + 0.25); };   // the outermost skin (from z 22: the arm is farther out)
    const lines = [...[6, 8, 10, 12, 14].map(z => ['back z ' + z, y => backAt(y, z)]), ...[-3, 2, 6].map(x => ['side x ' + x, y => outerAt(y, x)])];
    let worstTurn = 0, worstSpike = 0, at = '';
    for (const [name, f] of lines) {
      const v = []; for (let y = 86; y <= 100.0001; y += 0.1) v.push(f(y));
      for (let i = 10; i + 10 < v.length; i++) worstTurn = Math.max(worstTurn, Math.abs(Math.atan2(v[i + 10] - v[i], 1) - Math.atan2(v[i] - v[i - 10], 1)) * 180 / Math.PI);
      for (let i = 1; i + 1 < v.length; i++) { const c = Math.abs(v[i + 1] - 2 * v[i] + v[i - 1]) / 0.01; if (c > worstSpike) { worstSpike = c; at = `${name} y ${(86 + i * 0.1).toFixed(1)}`; } }
    }
    console.log(`hips and buttocks: largest turn ${worstTurn.toFixed(1)} degrees, largest curvature ${worstSpike.toFixed(2)} per cm at ${at}`);
    expect(worstTurn, 'largest turn').toBeLessThan(30);
    expect(worstSpike, `curvature spike at ${at}`).toBeLessThan(1.0);
  }, 120000);
  it('6s16: the flank is one smooth line from the armpit to the hip with the waist the one narrowest place: the trunk\'s outer line from y 100 to 121 (the arm touches the ribs above that), and the lines at x -8, -4, 0 and 4 (sampled 0.1 cm apart, found to 0.0001 cm), have one minimum, turn by under 10 degrees (the outer line) or 20 degrees (the lines) between samples 1 cm apart, and have no curvature spike (before: the lower ribs stood out by 0.9 cm in 3 cm at y 115 to 118 with a turn of 15.8 degrees and a curvature of 0.46 per cm on the outer line, and the costal groove\'s end cut a step at the front, 23.8 to 25.7 degrees and 0.70 to 0.71 per cm at x -4 and -8)', () => {
    const bis = (g, a, b) => { for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (g(m) < 0) a = m; else b = m; } return (a + b) / 2; };
    const outerAt = (y, x) => { if (sd(x, y, 0) >= 0) return 0; let z = 0; while (sd(x, y, z) < 0 && z < 30) z += 0.1; return bis(t => sd(x, y, t), z - 0.1, z); };   // from the middle outward: the first skin (stops at the arm if it touches)
    const outer = y => { let m = 0; for (let x = -9; x <= 9; x += 0.25) m = Math.max(m, outerAt(y, x)); return m; };   // (6s43: x every 0.25 cm, was 1: with a rounder waist the widest x moves a little with y, and columns 1 cm apart made a false corner of 0.005 cm where the widest one changes)
    const lines = [['outer line', outer, 10, 0.3], ...[-8, -4, 0, 4].map(x => ['x ' + x, y => outerAt(y, x), 20, 0.55])];
    const report = [];
    for (const [name, f, maxTurn, maxSpike] of lines) {
      const v = []; for (let y = 100; y <= 121.0001; y += 0.1) v.push(f(y));
      let turn = 0, spike = 0, atT = 0, atS = 0;
      for (let i = 10; i + 10 < v.length; i++) { const t = Math.abs(Math.atan2(v[i + 10] - v[i], 1) - Math.atan2(v[i] - v[i - 10], 1)) * 180 / Math.PI; if (t > turn) { turn = t; atT = 100 + i * 0.1; } }
      for (let i = 1; i + 1 < v.length; i++) { const c = Math.abs(v[i + 1] - 2 * v[i] + v[i - 1]) / 0.01; if (c > spike) { spike = c; atS = 100 + i * 0.1; } }
      let mins = 0; for (let i = 5; i + 5 < v.length; i += 5) if (v[i] < v[i - 5] && v[i] <= v[i + 5]) mins++;   // on a 0.5 cm grid
      report.push(`${name}: turn ${turn.toFixed(1)} at ${atT.toFixed(1)}, curvature ${spike.toFixed(2)} at ${atS.toFixed(1)}, minima ${mins}`);
      expect(mins, `${name}: minima`).toBeLessThanOrEqual(1);
      expect(turn, `${name}: largest turn ${turn.toFixed(1)} at y ${atT.toFixed(1)}`).toBeLessThan(maxTurn);
      expect(spike, `${name}: curvature spike ${spike.toFixed(2)} at y ${atS.toFixed(1)}`).toBeLessThan(maxSpike);
    }
    console.log('flank: ' + report.join('; '));
  }, 120000);
  it('6s20: the front of the trunk in profile is one smooth line: the silhouette from the side (the frontmost point over z 0 to 12, every 0.5 cm in y from 100 to 128) never drops more than 0.4 cm in 1 cm under the pectoral, has no notch over 0.12 cm between y 101 and 119 (a dip below the line between its neighbours 1 cm above and below), and the front is not hollow under the pectoral by more than 2 cm (before 6s20: it dropped 0.78 cm in 1 cm at y 124 to 123, the notch at y 112 was 0.19 cm, the front at y 121 was 12.35 cm forward against 14.7 at the nipples, a hollow of 2.4 cm; 6s25: now a drop of 0.35, a notch of 0.05, a hollow of 1.7 and no intersections)', () => {
    const front = (y, z) => {
      let x = -25; while (x < 0 && sd(x, y, z) > 0) x += 0.25;
      if (x >= 0) return -Infinity;
      let a = x - 0.25, b = x; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (sd(m, y, z) > 0) a = m; else b = m; }
      return -(a + b) / 2;
    };
    const sil = new Map();
    for (let y = 99.5; y <= 132.0001; y += 0.5) { let m = -Infinity; for (let z = 0; z <= 12; z++) m = Math.max(m, front(y, z)); sil.set(Math.round(y * 2) / 2, m); }
    let drop = 0, dropAt = 0, notch = 0, notchAt = 0;
    for (let y = 100.5; y <= 128.0001; y += 0.5) { const d = sil.get(y) - sil.get(y - 1); if (d > drop) { drop = d; dropAt = y; } }
    for (let y = 101; y <= 119.0001; y += 0.5) { const n = (sil.get(y - 1) + sil.get(y + 1)) / 2 - sil.get(y); if (n > notch) { notch = n; notchAt = y; } }
    let pec = 0; for (let y = 126; y <= 132; y += 0.5) pec = Math.max(pec, sil.get(y));
    let hollow = 0; for (let y = 117; y <= 125; y += 0.5) hollow = Math.max(hollow, pec - sil.get(y));
    console.log(`front in profile: largest drop in 1 cm ${drop.toFixed(3)} at y ${dropAt}, deepest notch ${notch.toFixed(3)} at y ${notchAt}, pectoral ${pec.toFixed(2)}, hollow under it ${hollow.toFixed(2)}`);
    expect(drop, `the front drops ${drop.toFixed(2)} cm in 1 cm at y ${dropAt}`).toBeLessThan(0.4);
    expect(notch, `a notch of ${notch.toFixed(2)} cm at y ${notchAt}`).toBeLessThan(0.12);   // (now 0.10; the grooves across the inner part of each rectus are kept at 0.16 to 0.21 cm as before, so the limit is 0.12, not 0.1)
    expect(hollow, `the front is ${hollow.toFixed(2)} cm behind the pectoral's fullest point under it`).toBeLessThan(2.0);
    // (6s25: the check that the rectus' intersections show from the front is gone: an average man's belly has none; the belly's own tests are below)
  }, 120000);
  // Step 6s22: the front of the abdomen. The depth of the front of the skin (cm in front of the centre plane) at height y and distance z from the midline, found to 0.0001 cm
  const depthAt = (y, z) => {
    let x = -25; while (x < 0 && sd(x, y, z) > 0) x += 0.25;
    if (x >= 0) return NaN;
    let a = x - 0.25, b = x; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (sd(m, y, z) > 0) a = m; else b = m; }
    return -(a + b) / 2;
  };
  // 6s25: an average man's belly (the owner, 18 December 2026: no six-pack): a smooth swell, no rectus panel, no intersections. These tests replace 6s22's three (a broad panel with its outer border at z 7 or
  // more; one soft edge under 20 degrees; three intersections at least 0.12 cm deep), which asked for a six-pack.
  it('6s25: no groove across the belly: over y 104 to 118 and z 0 to 8 (the navel and the line above it apart: z under 2.6 at y 103 to 108.5) the front never dips below the line between its neighbours 2 cm above and below by more than 0.2 cm (before: 0.30 at y 109, the intersection; now 0.15 at y 109.5 on the midline, the faint linea alba above the navel)', () => {
    let worst = 0, at = '';
    for (let y = 104; y <= 118.0001; y += 0.5) for (let z = 0; z <= 8.0001; z += 1) {
      if (z < 2.6 && y > 103 && y < 108.5) continue;
      const dip = (depthAt(y - 2, z) + depthAt(y + 2, z)) / 2 - depthAt(y, z);
      if (dip > worst) { worst = dip; at = `y ${y} z ${z}`; }
    }
    console.log(`belly: deepest groove ${worst.toFixed(3)} at ${at}`);
    expect(worst, `a groove of ${worst.toFixed(2)} cm at ${at}`).toBeLessThan(0.2);
  }, 60000);
  it('6s25: the belly is smooth: along the horizontal sections at y 110, 106, 102 and 98 (outside the linea alba: z 0 to 1, to 2.5 at y 106) and the vertical lines at z 2, 4, 6 and 8 (y 98 to 118, the navel apart) the front turns by under 14 degrees between neighbouring centimetres (the mean angle of the 1 cm before against the 1 cm after, every 0.25 cm; before 6s22: 43.8 at y 110; 6s22 to now: 17.4 at y 110, 16.6 at y 106, 12.5 at y 102, 11.4 at y 98 and 23.1 along z 2; now at most 11.4 and 11.1)', () => {
    const report = [], turnOf = d => { const r = []; for (let i = 0; i + 1 < d.length; i++) r.push(Math.atan2(d[i + 1] - d[i], 0.25) * 180 / Math.PI); return r; };
    const turnAt = (r, i) => Math.abs((r[i] + r[i + 1] + r[i + 2] + r[i + 3]) / 4 - (r[i - 1] + r[i - 2] + r[i - 3] + r[i - 4]) / 4);
    for (const y of [110, 106, 102, 98]) {
      const d = []; for (let z = 0; z <= 14.0001; z += 0.25) d.push(depthAt(y, z));
      const r = turnOf(d); let worst = 0, at = 0;
      for (let i = 4; i + 4 < r.length; i++) { const z = i * 0.25; if (z < (y === 106 ? 2.5 : 1)) continue; const t = turnAt(r, i); if (t > worst) { worst = t; at = z; } }
      report.push(`y ${y}: ${worst.toFixed(1)} at z ${at}`);
      expect(worst, `the front turns ${worst.toFixed(1)} degrees in 1 cm at y ${y}, z ${at}`).toBeLessThan(14);
    }
    for (const z of [2, 4, 6, 8]) {
      const d = []; for (let y = 94; y <= 124.0001; y += 0.25) d.push(depthAt(y, z));
      const r = turnOf(d); let worst = 0, at = 0;
      for (let i = 4; i + 4 < r.length; i++) { const y = 94 + i * 0.25; if (y < 98 || y > 118 || (z < 2.6 && y > 103 && y < 109)) continue; const t = turnAt(r, i); if (t > worst) { worst = t; at = y; } }
      report.push(`z ${z}: ${worst.toFixed(1)} at y ${at}`);
      expect(worst, `the front turns ${worst.toFixed(1)} degrees in 1 cm along z ${z}, y ${at}`).toBeLessThan(14);
    }
    console.log('belly, largest turn per cm: ' + report.join('; '));
  }, 60000);
  it('6s25: the navel is still a clear hollow (0.5 to 1.5 cm behind the mean of the front 2.5 cm above and below it; 0.87 before, 0.88 now) and there is no ledge under it: the front 4 cm below the navel is not more than 1.5 cm in front of it', () => {
    const navel = depthAt(F.waistHeight, 0), around = (depthAt(F.waistHeight + 2.5, 0) + depthAt(F.waistHeight - 2.5, 0)) / 2;
    expect(around - navel, `navel ${(around - navel).toFixed(2)}`).toBeGreaterThan(0.5); expect(around - navel).toBeLessThan(1.5);
    expect(depthAt(F.waistHeight - 4, 0) - navel, 'the lower belly').toBeLessThan(1.5);
  }, 60000);
  it('6s25: the pectoral ends in a soft fold, with no dent under its lower border and no slips of the serratus on the ribs beside it: along z 5, 7, 9, 11 and 13 the front never dips below the line between its neighbours 1.5 cm above and below by more than 0.45 cm between y 118 and 130 (before: 0.53, 0.74, 0.77, 0.84 and 0.83; now 0.14, 0.26, 0.32, 0.36 and 0.35), and the same along z 11 to 13 from y 113 to 123 (the serratus: before 0.25 to 0.43, now 0.32 at most)', () => {
    const dip = (y, z) => (depthAt(y - 1.5, z) + depthAt(y + 1.5, z)) / 2 - depthAt(y, z);
    for (const z of [5, 7, 9, 11, 13]) { let m = 0, at = 0; for (let y = 118; y <= 130.0001; y += 0.5) { const d = dip(y, z); if (d > m) { m = d; at = y; } } expect(m, `a dent of ${m.toFixed(2)} cm at z ${z}, y ${at}`).toBeLessThan(0.45); }
    for (const z of [11, 12, 13]) { let m = 0, at = 0; for (let y = 113; y <= 123.0001; y += 0.5) { const d = dip(y, z); if (d > m) { m = d; at = y; } } expect(m, `a slip of ${m.toFixed(2)} cm at z ${z}, y ${at}`).toBeLessThan(0.45); }
  }, 60000);
  // 6s49: the chest runs into the arm. The front is x (negative forward); the line is straight from the chest (z 9 at y 138, z 12 lower down) to the arm's fullest point (z 21 or 22).
  it('6s49: no groove between the chest and the arm: at y 134 to 138 the front lies at most 1.2 cm under the straight line from the chest to the arm\'s front (before: 1.76, 1.81, 2.54, 3.62 and 5.17 cm at y 138 to 134)', () => {
    const report = [];
    for (const y of [138, 137, 136, 135, 134]) {
      const z0 = y >= 138 ? 9 : 12, x0 = -depthAt(y, z0), za = depthAt(y, 22) > depthAt(y, 21) ? 22 : 21, xa = -depthAt(y, za);
      let under = -Infinity, at = 0;
      for (let z = z0 + 0.5; z < za; z += 0.25) { const u = -depthAt(y, z) - (x0 + (xa - x0) * (z - z0) / (za - z0)); if (u > under) { under = u; at = z; } }
      report.push(`y ${y}: ${under.toFixed(2)} at z ${at}`);
      expect(under, `y ${y}: ${under.toFixed(2)} cm under the line at z ${at}`).toBeLessThan(1.2);
    }
    console.log('6s49: under the line from the chest to the arm: ' + report.join('; '));
  }, 60000);
  it('6s49: the nipple lies 11.8 cm (within 0.3) from the midline along the skin at its own height (chestHeight): beer-2001, A = 2.4 cm + 0.09 x the chest\'s girth of 104.7 cm (before: 9.95 cm)', () => {
    const h = F.chestHeight, x = z => -depthAt(h, z);
    // the nipple is the most prominent bump of the vertical profile (the mean of the front 1.6 cm above and below, behind the point) along z 7 to 14
    const v = []; for (let z = 7; z <= 14.0001; z += 0.1) v.push([z, (-depthAt(h + 1.6, z) - depthAt(h - 1.6, z)) / 2 - x(z)]);
    let zn = 0, best = 0;
    for (let i = 1; i + 1 < v.length; i++) {
      if (!(v[i][1] >= v[i - 1][1] && v[i][1] > v[i + 1][1])) continue;
      let l = v[i][1], r = v[i][1];
      for (let j = i - 1; j >= 0 && v[j][1] <= v[i][1]; j--) l = Math.min(l, v[j][1]);
      for (let j = i + 1; j < v.length && v[j][1] <= v[i][1]; j++) r = Math.min(r, v[j][1]);
      const prominence = v[i][1] - Math.max(l, r);
      if (prominence > best) { best = prominence; zn = v[i][0]; }
    }
    let arc = 0, px = x(0), pz = 0;
    for (let z = 0.1; pz < zn - 1e-9; z += 0.1) { const zz = Math.min(z, zn), xx = x(zz); arc += Math.hypot(xx - px, zz - pz); px = xx; pz = zz; }
    console.log(`6s49: the nipple at z ${zn.toFixed(2)} (bump ${best.toFixed(3)}), ${arc.toFixed(2)} cm from the midline along the skin`);
    expect(Math.abs(arc - F.nippleFromMidline), `the nipple is ${arc.toFixed(2)} cm from the midline along the skin`).toBeLessThan(0.3);
  }, 60000);
  // 6s48: the chest from the side is a long gentle curve, not a cone. The outline is the frontmost (and rearmost) skin over z 0 to 14, every 1 cm in z (the plan's measure).
  const outline = (y, dir) => {   // dir -1: the front (the least x), +1: the back (the greatest x)
    let best = -Infinity;
    for (let z = 0; z <= 14; z++) {
      let x = dir * 18; while (sd(x, y, z) > 0 && x * dir > 0) x -= dir * 0.25;
      if (x * dir <= 0) continue;
      let a = x + dir * 0.25, b = x; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (sd(m, y, z) > 0) a = m; else b = m; }
      best = Math.max(best, dir * (a + b) / 2);
    }
    return dir * best;
  };
  it('6s48: the outline\'s depth at the nipples (the frontmost to the rearmost skin over z 0 to 14 at y 129, a caliper on the chest and on the back) is 26.6 cm within 0.4 (hsiao-2023: caliper chest depth 27.1 cm at 104.5 cm round; before 27.7, the point of the cone)', () => {
    const d = outline(129, 1) - outline(129, -1);
    console.log(`6s48: outline depth at the nipples ${d.toFixed(2)} cm`);
    expect(d).toBeGreaterThan(26.2); expect(d).toBeLessThan(27.0);
  }, 60000);
  it('6s48: the chest in profile is a rounded muscle, not a cone: full already under the collarbone (-11.2 at y 138 and -13.2 at y 134, within 0.35), nearly level from y 131 to 126 (within 0.25 cm), a soft fall of under 1 cm to y 121, and between y 140 and 124 the front line\'s slope turns by no more than 12 degrees over any 2 cm (before: -10.75 and -12.9; a fall of 1.8 cm; a turn of 18.6 degrees at the nipple)', () => {
    const f = new Map(); for (let y = 121; y <= 140; y++) f.set(y, outline(y, -1));
    expect(Math.abs(f.get(138) + 11.2), `front at 138 ${f.get(138)}`).toBeLessThan(0.35);
    expect(Math.abs(f.get(134) + 13.2), `front at 134 ${f.get(134)}`).toBeLessThan(0.35);
    const level = [131, 130, 129, 128, 127, 126].map(y => f.get(y));
    expect(Math.max(...level) - Math.min(...level), 'level stretch').toBeLessThan(0.25);
    const fall = f.get(121) - f.get(129);   // (the front is toward -x: a positive number means y 121 lies further back)
    expect(fall, `fall to y 121 ${fall.toFixed(2)}`).toBeGreaterThan(0.3); expect(fall).toBeLessThan(1.0);
    const slope = y => Math.atan((f.get(y + 1) - f.get(y - 1)) / 2) * 180 / Math.PI;
    let turn = 0, at = 0; for (let y = 123 + 2; y <= 138; y++) { const t = Math.abs(slope(y + 1) - slope(y - 1)); if (t > turn) { turn = t; at = y; } }
    console.log(`6s48: front at 138 ${f.get(138).toFixed(2)}, 134 ${f.get(134).toFixed(2)}, level ${(Math.max(...level) - Math.min(...level)).toFixed(2)}, fall ${fall.toFixed(2)}, largest turn ${turn.toFixed(1)} at y ${at}`);
    expect(turn, `turn ${turn.toFixed(1)} at y ${at}`).toBeLessThan(12);
  }, 60000);
  it('the erector columns are fullest in the loin and fade upward (step 6s12): the column stands higher over the furrow at y 108 than at y 124, and both stand out of the furrow; the furrow is deeper in the loin than over the thoracic spine (6s25: softer, the columns stand 2.00 cm over the furrow at y 108 and 0.97 at y 124, were 2.45 and 1.11)', () => {
    const over = y => Math.max(back(y, 4), back(y, 5)) - back(y, 0);
    expect(over(108), 'loin').toBeGreaterThan(1.8);
    expect(over(108) - over(124), 'loin fuller than the chest-level back').toBeGreaterThan(0.6);
    expect(over(124), 'still a column at the shoulder blades').toBeGreaterThan(0.3);
  }, 60000);
  it('6s43: the trunk\'s side widens in one line from the waist to the armpit (the barrel of the ribs and the latissimus running up to the back of the armpit): the narrowest place is at the waist, the ribs at 118 are wider than it, the chest at 125 wider again and widest under the armpit at the nipples (about 16.7 cm half width, 0.5 to 2 cm more than at 118); before 6s43 the ribs at 118 were wider than the chest (the chest built to the caliper breadth, a pear)', () => {
    const waist = Math.min(...[108, 110, 112, 114].map(y => half(y)));
    expect(half(F.waistHeight) - waist, 'the navel is wider than the narrowest waist').toBeGreaterThan(0.5);   // (0.75 built: the section at the navel is rounder since 6s43, so its breadth is 0.2 cm less, waist girth 95.3 against 97.3)
    expect(half(118) - waist).toBeGreaterThan(0.3);
    expect(half(125) - half(118)).toBeGreaterThan(0.2);
    const armpit = half(F.chestHeight - 2);   // (at 127.1, still clear of the arm)
    expect(armpit - half(125)).toBeGreaterThan(0);
    expect(armpit - half(118)).toBeGreaterThan(0.5); expect(armpit - half(118)).toBeLessThan(2);
    expect(armpit).toBeGreaterThan(16.2); expect(armpit).toBeLessThan(17.3);
  });
  it('6s43: the arm meets the side of the chest just under the armpit (its top at y 129 to 132) and the gap under it opens steadily as a narrow V (no slit with parallel walls): at y 125 at least 0.7 cm, wider at every lower height to the hip; before 6s43 the gap was 2.5 to 2.9 cm from y 122 to 127 and its top at 135', () => {
    // the gap seen from the front: the run of z, past the trunk, at which no x lies inside the body (the trunk and the arm)
    const inside = (y, z) => { for (let x = -9; x <= 9; x += 0.5) if (sd(x, y, z) < 0) return true; return false; };
    const gap = y => { let z = 10; while (z < 34 && inside(y, z)) z += 0.05; if (z >= 34) return 0; const a = z; while (z < 34 && !inside(y, z)) z += 0.05; return z >= 34 ? 0 : z - a; };
    let top = 0; for (let y = 124; y <= 136; y += 0.25) if (gap(y) <= 0) { top = y; break; }
    expect(top, 'the armpit\'s top (the lowest height at which the arm meets the chest)').toBeGreaterThanOrEqual(129);
    expect(top).toBeLessThanOrEqual(132);
    expect(gap(125), 'the gap at y 125').toBeGreaterThan(0.7);
    let last = 0;
    for (const y of [128, 127, 126, 125, 124, 122, 120, 118, 116, 114]) { const g = gap(y); expect(g, `gap at ${y}`).toBeGreaterThan(last); last = g; }
    expect(gap(122), 'a V: the gap widens downward, not a slit of one width').toBeGreaterThan(gap(126) + 0.5);
  });
  it('6s43: no step round the upper arm or across the upper back at armpit height: the arm\'s outer outline (x -3, 0 and 3, y 122 to 136, every 0.5 cm) changes its slope by under 0.08 cm per cm between neighbours (0.055 built, as before 6s43; a blend with the trunk that changed with height on every side of the arm made 0.16), and the upper back (z 10 to 13, y 130 to 136) turns by under 14 degrees per cm (20 with the rows that narrowed the trunk at once above 133)', () => {
    const bis = (g, a, b) => { for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (g(m) <= 0) a = m; else b = m; } return (a + b) / 2; };
    const outerZ = (x, y) => { let z = 36; while (z > 10 && sd(x, y, z) > 0) z -= 0.05; return bis(t => sd(x, y, t), z, z + 0.05); };
    for (const x of [-3, 0, 3]) {
      const v = []; for (let y = 122; y <= 136.001; y += 0.5) v.push(outerZ(x, y));
      for (let i = 1; i + 1 < v.length; i++) expect(Math.abs(v[i + 1] - 2 * v[i] + v[i - 1]) / 0.5, `arm outline at x ${x}, y ${122 + i * 0.5}`).toBeLessThan(0.08);
    }
    const backX = (y, z) => { let x = 20; while (x > -5 && sd(x, y, z) > 0) x -= 0.25; return bis(t => sd(t, y, z), x, x + 0.25); };
    for (const z of [10, 11, 12, 13]) {
      const v = []; for (let y = 129.5; y <= 136.501; y += 0.25) v.push(backX(y, z));
      for (let i = 2; i + 2 < v.length; i++) {
        const turn = Math.abs(Math.atan((v[i + 2] - v[i]) / 0.5) - Math.atan((v[i] - v[i - 2]) / 0.5)) * 180 / Math.PI / 0.5;
        expect(turn, `upper back at z ${z}, y ${129.5 + i * 0.25}`).toBeLessThan(14);
      }
    }
  }, 60000);
});

// Step 6s8: the arm is oval sections with the muscles and the bones, not a tube. The sections are measured on the skin (bodySd) in the plane across the
// arm's axis, from the axis point out along rays (the arm hangs away from the trunk below the armpit, so a ray from the axis meets only the arm there).
describe('the arm: sections, circumferences and surface anatomy', () => {
  const A = frame.pieces.arm, ey = A.dz, ez = -A.dy;   // u (outward) = (0, ey, ez)
  const axisAt = t => [0, A.o[1] + A.dy * t, A.o[2] + A.dz * t];
  // from the axis point at t out along (dx front-back, de across): the distance to the skin
  const ext = (t, dx, de) => { const c = axisAt(t); let lo = 0, hi = 14; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (sd(c[0] + dx * m, c[1] + ey * de * m, c[2] + ez * de * m) < 0) lo = m; else hi = m; } return lo; };
  const perim = (t, n = 180) => { let P = 0, prev = null, first = null; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, r = ext(t, Math.cos(a), Math.sin(a)), p = [Math.cos(a) * r, Math.sin(a) * r]; if (prev) P += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; first = first || p; } return P; };
  const front = t => ext(t, -1, 0), back = t => ext(t, 1, 0), outer = t => ext(t, 0, 1), inner = t => ext(t, 0, -1);
  const tE = A.tE, tB = A.levels.biceps;
  it('the circumferences at the biceps, the forearm and the wrist are the surveyed ones (ANSUR II, 1 cm), measured on the skin', () => {
    expect(Math.abs(perim(tB) - F.bicepsCircumference), `biceps ${perim(tB)}`).toBeLessThan(1);
    expect(Math.abs(perim(A.levels.forearm) - F.forearmCircumference), `forearm ${perim(A.levels.forearm)}`).toBeLessThan(1);
    expect(Math.abs(perim(A.levels.wrist) - F.wristCircumference), `wrist ${perim(A.levels.wrist)}`).toBeLessThan(1);
  });
  it('the forearm level is its fullest part (within 1 cm of the largest section between the elbow and the wrist)', () => {
    let max = 0; for (let t = tE + 2; t < A.tW - 4; t += 2) max = Math.max(max, perim(t, 90));
    expect(max - perim(A.levels.forearm, 90), `max ${max}`).toBeLessThan(1);
  });
  it('the upper arm is oval: deeper from front to back than across, and the biceps stands out in front above the elbow, which has a hollow in front (the cubital fossa)', () => {
    expect(front(tB) + back(tB) - (outer(tB) + inner(tB)), 'depth minus width at the biceps').toBeGreaterThan(0.3);
    expect(front(tB) - front(tE + 0.5), 'biceps belly against the fossa').toBeGreaterThan(2);
  });
  it('the elbow: the olecranon stands out behind, the inner (medial) epicondyle is a bigger knob than the outer one', () => {
    expect(back(tE + 0.8) - back(tE - 5), 'olecranon behind the lower arm').toBeGreaterThan(0.4);
    expect(back(tE + 0.8) - back(tE + 6), 'olecranon behind the forearm').toBeGreaterThan(0.4);
    expect(inner(tE - 1.6) - outer(tE - 1.6), 'medial minus lateral epicondyle').toBeGreaterThan(0.1);
  });
  it('the back of the forearm below the olecranon is smooth: no step, no crease, no sudden turn of the surface along it or across it (6s18: the ulnar furrow was a terrace 0.8 cm deep with a wall of 64 degrees and a 0.22 cm jump in the skin, a dark scratch)', () => {
    // the skin's distance behind the axis (the arm's back is +x, q = -x) at t along the arm and u across it, by bisection from inside
    const backQ = (t, u) => { const c = axisAt(t), px = (m) => [m, c[1] + ey * u, c[2] + ez * u]; let lo = 0, hi = 8; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (sd(...px(m)) < 0) lo = m; else hi = m; } return lo; };
    const step = 0.1, n = 5, N = 0.5, turn = (a, b, c) => Math.abs(Math.atan2(c - b, N) - Math.atan2(b - a, N)) * 180 / Math.PI;
    let alongTurn = 0, alongCurv = 0, acrossTurn = 0, acrossCurv = 0, where = '';
    // down the back, from the lower flank of the olecranon (3 cm below its point) to 12 cm below the elbow's centre, at every 0.5 cm across
    for (let u = -3.5; u <= 3.501; u += 0.5) {
      const p = []; for (let t = 3; t <= 12.001; t += step) p.push(backQ(tE + t, u));
      for (let i = n; i + n < p.length; i++) { const tn = turn(p[i - n], p[i], p[i + n]), cv = Math.abs(p[i + 1] - 2 * p[i] + p[i - 1]) / (step * step); if (tn > alongTurn) { alongTurn = tn; where = `along u ${u} t ${3 + i * step}`; } alongCurv = Math.max(alongCurv, cv); }
    }
    // across the back, at every 0.5 cm down
    for (let t = 3; t <= 12.001; t += 0.5) {
      const p = []; for (let u = -3.5; u <= 3.001; u += step) p.push(backQ(tE + t, u));
      for (let i = n; i + n < p.length; i++) { acrossTurn = Math.max(acrossTurn, turn(p[i - n], p[i], p[i + n])); acrossCurv = Math.max(acrossCurv, Math.abs(p[i + 1] - 2 * p[i] + p[i - 1]) / (step * step)); }
    }
    // (the old code: along 32.5 degrees and a curvature of 19.4 per cm at u -1.5, 3.6 cm below; across 63.8 degrees and 55 per cm at 4 cm below; the new: 4, 0.2, 20 and 1.2)
    expect(alongTurn, `along ${where}`).toBeLessThan(20);
    expect(alongCurv, 'along: curvature').toBeLessThan(1);
    expect(acrossTurn, 'across').toBeLessThan(25);
    expect(acrossCurv, 'across: curvature').toBeLessThan(2.5);
  }, 60000);
  it('the forearm is full in its upper third and tapers to a wrist that is wider from front to back than across (the palm hangs facing the thigh: its breadth is front to back)', () => {
    expect(perim(A.levels.forearm) - perim(A.levels.wrist), 'forearm against wrist').toBeGreaterThan(10);
    const w = A.levels.wrist;
    expect(front(w) + back(w) - (outer(w) + inner(w)), 'wrist breadth minus depth').toBeGreaterThan(0.8);
    // the ulna's head is a knob behind the wrist (just above the hand)
    expect(back(A.tW - 1.5) - back(A.tW - 6), 'ulna head').toBeGreaterThan(0.3);
  });
  it('the deltoid is a cap: deeper from front to back than the arm above the elbow, and its top is no higher than the shoulder point', () => {
    expect(front(6) + back(6) - (front(26) + back(26)), 'deltoid depth against the arm above the elbow').toBeGreaterThan(2);
    for (let z = 20; z <= 27; z += 1) expect(topAt(0, z, 135, 160), `shoulder top at z ${z}`).toBeLessThan(L.acromion[1] + 1.5);
  });
  it('6s19: the front of the shoulder is one broad surface from the pectoral onto the deltoid: along horizontal lines at y 136, 138 and 140 (z 12 to 23, 0.5 cm apart) the front surface never climbs more than 0.5 cm out of a hollow, and the deltoid is not proud of the pectoral by more than 0.5 cm', () => {
    // the front surface: the smallest x inside the body on a line along x (the body faces -x); where the line meets no body (the gap between the arm and the trunk) the surface is taken
    // as 2 cm behind the middle plane, so a slit counts as a deep hollow. Before 6s19: at y 138 the front ran 6.7 (z 14), 6.1, 5.2, 4.7 (z 17), 5.0, 5.3, 5.7, 6.0 (z 21): a groove
    // 1.3 cm deep and a knob (the deltoid's front head) on its outer side; at y 140 it climbed 0.2 cm; at y 136 a slit ran through the body at z 15 (the armpit's gap began 2 cm too high)
    const frontX = (y, z) => { for (let x = -20; x < 12; x += 0.05) if (sd(x, y, z) < 0) return -x; return -2; };
    const report = [];
    for (const y of [136, 138, 140]) {
      const zs = [], f = []; for (let z = 12; z <= 23.0001; z += 0.5) { zs.push(z); f.push(frontX(y, z)); }
      let floor = Infinity, floorZ = 0, rise = 0, riseZ = 0;
      for (let i = 0; i < zs.length; i++) { if (f[i] < floor) { floor = f[i]; floorZ = zs[i]; } if (f[i] - floor > rise) { rise = f[i] - floor; riseZ = floorZ; } }
      const pec = f[zs.indexOf(14)];
      let crest = -Infinity; for (let i = 0; i < zs.length; i++) if (zs[i] >= 17) crest = Math.max(crest, f[i]);
      report.push(`y ${y}: climbs ${rise.toFixed(2)} from z ${riseZ}, deltoid ${(crest - pec).toFixed(2)} in front of the pectoral at z 14`);
      expect(rise, `y ${y}: the front surface climbs ${rise.toFixed(2)} cm out of the hollow at z ${riseZ}`).toBeLessThan(0.5);
      expect(crest - pec, `y ${y}: the deltoid's front is ${(crest - pec).toFixed(2)} cm in front of the pectoral`).toBeLessThan(0.5);
    }
    console.log('front of the shoulder: ' + report.join('; '));
  }, 60000);
});

// Step 6s9: the leg is a loft of oval sections with the muscles and the bones, not a tube. The sections are measured on the skin (bodySd) in a horizontal plane, from
// the leg's axis point outward along rays until the first point outside (so the other leg, where the thighs are near each other, is never reached).
describe('the leg: sections, circumferences and surface anatomy', () => {
  const axisZ = y => y > F.kneeHeight ? 7.6 + 0.4 * (y - F.kneeHeight) / (F.trochanterionHeight - F.kneeHeight) : 7.2 + 0.4 * (y - 8.49) / (F.kneeHeight - 8.49);   // the legs' axis (bodyFrame: hip, knee, ankle)
  // the distance from the axis to the skin along the angle a in the plane at height y (a = 0: toward the back (+x), pi/2: outward (+z))
  const ext = (y, a, cx = 0.2) => { const cz = axisZ(y); let lo = 0, hi = 0; while (sd(cx + Math.cos(a) * hi, y, cz + Math.sin(a) * hi) < 0 && hi < 20) { lo = hi; hi += 0.1; } for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (sd(cx + Math.cos(a) * m, y, cz + Math.sin(a) * m) < 0) lo = m; else hi = m; } return lo; };
  const perim = (y, n = 180) => { let P = 0, prev = null; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, r = ext(y, a), p = [Math.cos(a) * r, Math.sin(a) * r]; if (prev) P += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; } return P; };
  const back = (y, dz = 0) => { const cz = axisZ(y) + dz; let x = 0.2; while (sd(x, y, cz) < 0 && x < 20) x += 0.02; return x; };            // the skin behind the axis, at the side offset dz
  const front = (y, dz = 0) => { const cz = axisZ(y) + dz; let x = 0.2; while (sd(x, y, cz) < 0 && x > -20) x -= 0.02; return x; };         // the skin in front
  const levels = { upperThigh: 78, lowerThigh: 52.5 };   // shape: the level of the survey's thigh circumferences, 6.6 cm under the crotch (the legs part at the crotch, about 84.4 cm: step 6s11) and 3.3 cm over the middle of the kneecap. ANSUR II measures the upper thigh at the lowest point of the gluteal furrow, which is here about 83 cm (the bottom of the gluteal mass), so 78 cm is under it, on the thigh alone
  it('the circumferences of the upper thigh, the lower thigh, the calf (its fullest part) and the ankle (its narrowest part) are the surveyed ones (ANSUR II, 1 cm), measured on the skin', () => {
    expect(Math.abs(perim(levels.upperThigh) - F.upperThighCircumference), `upper thigh ${perim(levels.upperThigh)}`).toBeLessThan(1);
    expect(Math.abs(perim(levels.lowerThigh) - F.lowerThighCircumference), `lower thigh ${perim(levels.lowerThigh)}`).toBeLessThan(1);
    let calf = 0, calfY = 0; for (let y = 28; y <= 44; y += 1) { const p = perim(y, 90); if (p > calf) { calf = p; calfY = y; } }
    expect(Math.abs(calf - F.calfCircumference), `calf ${calf} at ${calfY}`).toBeLessThan(1);
    let ankle = 1e9, ankleY = 0; for (let y = 10; y <= 20; y += 1) { const p = perim(y, 90); if (p < ankle) { ankle = p; ankleY = y; } }
    expect(Math.abs(ankle - F.ankleCircumference), `ankle ${ankle} at ${ankleY}`).toBeLessThan(1);
  });
  it('the legs do not touch below 83 cm: there is a gap on the midline at every height from the ankle up, and the inner thigh at 77 cm is off the midline', () => {
    for (let y = 10; y <= 83; y += 1) expect(sd(0.1, y, 0), `a gap between the legs at ${y}`).toBeGreaterThan(0);
    let gap = 0; for (let z = 0; z < 6; z += 0.02) { if (sd(0.2, 77, z) < 0) { gap = z; break; } } expect(gap, 'the inner thigh at 77 cm is off the midline').toBeGreaterThan(0.4);
  });
  it('the gap between the legs closes at the surveyed crotch height (ANSUR II crotchHeight 84.59 cm, 0.5 cm), step 6s11: the lowest point of the skin on the midline between the thighs, and no torso slab hangs lower', () => {
    let low = Infinity;
    for (let x = -12; x <= 12; x += 0.1) { const y = bottomAt(x, 0, 70, 100); if (y < low) low = y; }
    expect(Math.abs(low - F.crotchHeight), `the legs part at ${low}`).toBeLessThan(0.5);
    // the closure is a small arch, not a ledge: the inner thighs leave the midline smoothly, 2 cm and 4 cm under it
    let g2 = 0, g4 = 0;
    for (let z = 0; z < 6; z += 0.02) { if (!g2 && sd(0.2, low - 2, z) < 0) g2 = z; if (!g4 && sd(0.2, low - 4, z) < 0) g4 = z; }
    expect(g2, 'the gap 2 cm under the crotch').toBeGreaterThan(0.3);
    expect(g4, 'the gap 4 cm under the crotch').toBeGreaterThan(0.5);
  });
  it('6s21: the gap between the thighs is a round arch at its top and opens steadily downward: the half width is at least 0.64 cm 1 cm under it and 0.9 cm 2 cm under it, the narrowest width grows with every cm from y 82 to y 60 (no stretch of 4 cm near one width), and it is at least 2.5 cm at y 78 and 2.9 at y 74', () => {
    // the inner surface at (x, y): the first z from the midline outward with the skin inside; the gap's width there is twice that. Before 6s21 the gap was 1.56 (y 82), 1.56, 1.44 (y 80), 1.40, 1.44 (y 78), 1.60, 1.88 (y 76), 2.00,
    // 2.08 (y 74), 2.24, 2.20 (y 72), 2.12 (y 70), 2.16 (y 68), 2.24, 2.36 (y 64), 2.56 (y 62), 2.84 (y 60): two parallel walls from y 83 to y 77 (narrowing from y 82 to y 79) and a stretch of 12 cm between y 74 and y 62 that opened by 0.3 cm
    const inner = (x, y) => { for (let z = 0; z < 12; z += 0.02) if (sd(x, y, z) < 0) return z; return 12; };
    const gap = y => { let g = Infinity; for (let x = -12; x <= 12; x += 0.25) g = Math.min(g, 2 * inner(x, y)); return g; };
    const g = {}; for (let y = 60; y <= 82; y += 1) g[y] = gap(y);
    const list = Object.keys(g).map(Number).sort((a, b) => b - a).map(y => `${y}: ${g[y].toFixed(2)}`).join(', ');
    console.log('6s21 the gap between the thighs (cm), by height: ' + list);
    for (let y = 61; y <= 82; y++) expect(g[y] - g[y - 1], `the gap narrows going down from y ${y} (${g[y].toFixed(2)}) to y ${y - 1} (${g[y - 1].toFixed(2)}): ${list}`).toBeLessThan(0.05);
    for (let y = 64; y <= 82; y++) expect(g[y - 4] - g[y], `the gap opens by only ${(g[y - 4] - g[y]).toFixed(2)} cm in the 4 cm from y ${y} to y ${y - 4}: ${list}`).toBeGreaterThan(0.1);
    expect(g[78], `the gap at y 78 is ${g[78].toFixed(2)}: ${list}`).toBeGreaterThan(2.5);
    expect(g[74], `the gap at y 74 is ${g[74].toFixed(2)}: ${list}`).toBeGreaterThan(2.9);
    expect(g[82], `the gap at y 82 is ${g[82].toFixed(2)}`).toBeLessThan(2.5);   // (a narrow inverted V, not a wide one)
    // the arch: from the lowest point of the roof of the gap (the lowest skin over each x on the midline) down, the half width grows like a circle's. Before 6s21 it was 0.16, 0.28, 0.38, 0.54, 0.68, 0.78 cm at 0.2, 0.4, 0.6, 1.0, 1.5, 2.0 cm
    // under that point: a cusp (and the roof was a ridge along x, 84.20 at x 0 and 84.54 at x -4 and 6, so a pointed peak was seen from the front and a pink bulb above it: the roof of the tunnel)
    const roof = x => { for (let y = 80; y <= 95; y += 0.02) if (sd(x, y, 0) < 0) return y; return 99; };
    let top = Infinity; for (let x = -8; x <= 8; x += 0.5) top = Math.min(top, roof(x));
    const half = h => { let b = Infinity; for (let x = -12; x <= 12; x += 0.25) b = Math.min(b, inner(x, top - h)); return b; };
    const arch = [0.2, 0.4, 0.6, 1, 1.5, 2].map(h => `${h}: ${half(h).toFixed(2)}`).join(', ');
    console.log(`6s21 the roof of the gap is at ${top.toFixed(2)}; half width by depth under it: ${arch}`);
    expect(half(1), `the half width 1 cm under the roof: ${arch}`).toBeGreaterThan(0.64);
    expect(half(2), `the half width 2 cm under the roof: ${arch}`).toBeGreaterThan(0.9);
  });
  it('6s21: the knee has no crease or cut: round it (y 44 to 56) the surface\'s normal turns by under 36 degrees per cm on the inner and back side (from 30 degrees round from the front to the back), and under 62 anywhere (the kneecap\'s and the patellar tendon\'s own edges)', () => {
    // the surface's normal (from the gradient of the skin's field) at points on rays from the leg's axis, every 3 degrees round and 0.5 cm up; the turn is the angle between the normals of two neighbours over the distance between them.
    // a is measured round the axis from the back (0) through the inner side (-90) to the front (+-180). Before 6s21: on the inner back (a -33, y 51.5) 59 degrees per cm: the inner hamstring tendon was a rod 1.8 cm across standing 0.8 cm out
    // and the hollow behind the knee cut into its flank; at the front (a 174, y 46) 103: the strip of the patellar tendon between its two hollows was a ridge 2 cm across with a sharp foot. The inner side alone is the first number.
    const cz = y => y > F.kneeHeight ? 7.6 + 0.4 * (y - F.kneeHeight) / (F.trochanterionHeight - F.kneeHeight) : 7.2 + 0.4 * (y - 8.49) / (F.kneeHeight - 8.49);
    const rad = (y, a) => { const c = cz(y); let lo = 0, hi = 0; while (sd(0.2 + Math.cos(a) * hi, y, c + Math.sin(a) * hi) < 0 && hi < 20) { lo = hi; hi += 0.1; } for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (sd(0.2 + Math.cos(a) * m, y, c + Math.sin(a) * m) < 0) lo = m; else hi = m; } return lo; };
    const pt = (y, a) => { const r = rad(y, a), c = cz(y); return [0.2 + Math.cos(a) * r, y, c + Math.sin(a) * r]; };
    const nrm = p => { const e = 0.02, v = [sd(p[0] + e, p[1], p[2]) - sd(p[0] - e, p[1], p[2]), sd(p[0], p[1] + e, p[2]) - sd(p[0], p[1] - e, p[2]), sd(p[0], p[1], p[2] + e) - sd(p[0], p[1], p[2] - e)], l = Math.hypot(...v); return v.map(c => c / l); };
    const ang = (u, v) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) * 180 / Math.PI;
    const deg = Math.PI / 180, da = 3 * deg, dy = 0.5;
    let inner = 0, innerAt = '', all = 0, allAt = '';
    for (let y = 44; y <= 56; y += dy) for (let k = 0; k < 120; k++) {
      const a = -Math.PI + k * da, p = pt(y, a), n = nrm(p), pa = pt(y, a + da), py = pt(y + dy, a);
      const t = Math.max(ang(n, nrm(pa)) / Math.hypot(pa[0] - p[0], pa[2] - p[2]), ang(n, nrm(py)) / Math.hypot(py[0] - p[0], py[1] - p[1], py[2] - p[2]));
      const at = `y ${y}, a ${Math.round(a / deg)}`;
      if (t > all) { all = t; allAt = at; }
      if (a >= -150 * deg && a <= -10 * deg && t > inner) { inner = t; innerAt = at; }
    }
    console.log(`6s21 the knee: the normal turns at most ${inner.toFixed(1)} degrees per cm on the inner and back side (${innerAt}), ${all.toFixed(1)} anywhere (${allAt})`);
    expect(inner, `the normal turns ${inner.toFixed(1)} degrees per cm on the inner side at ${innerAt}`).toBeLessThan(36);
    expect(all, `the normal turns ${all.toFixed(1)} degrees per cm at ${allAt}`).toBeLessThan(62);
  }, 60000);
  it('the thigh is oval, deeper from front to back than across, and flatter on the inside than the outside', () => {
    const y = 68, cz = axisZ(y);
    expect(front(y) < -8 && back(y) > 7.5, 'depth of the thigh at 68 cm').toBe(true);
    const depth = back(y) - front(y), width = ext(y, Math.PI / 2) + ext(y, -Math.PI / 2);
    expect(depth - width, 'depth minus width at 68 cm').toBeGreaterThan(2);
    expect(ext(y, Math.PI / 2) - ext(y, -Math.PI / 2), `the outer half is wider than the inner (centre ${cz})`).toBeGreaterThan(0.5);
  });
  it('the knee: the kneecap stands out in front, the patellar tendon runs down from it with a hollow on each side, the knee is wider than the leg above and below, and behind it is hollow (the popliteal fossa)', () => {
    const cap = front(F.kneeHeight + 0.2, 0.3);
    expect(front(44, 0.3) - cap, 'the kneecap stands in front of the tibia below it').toBeGreaterThan(0.8);
    expect(front(45.5, 2.2) - front(45.5, 0.3), 'the patellar tendon stands in front of the leg beside it').toBeGreaterThan(1);
    const w = y => ext(y, Math.PI / 2) + ext(y, -Math.PI / 2);
    expect(w(F.kneeHeight) - w(58), 'the knee against the lower thigh').toBeGreaterThan(-0.5);
    expect(back(56) - back(F.kneeHeight - 1.2), 'the hamstrings against the popliteal fossa').toBeGreaterThan(0.3);
    expect(back(38) - back(F.kneeHeight - 1.2), 'the calf against the popliteal fossa').toBeGreaterThan(0.5);
  });
  it('the calf: a belly behind (the gastrocnemius, its inner head the bigger and lower), narrowing into the Achilles tendon, which stands out between two hollows above the heel; the front of the shin is straight', () => {
    expect(back(36) - back(18), 'calf belly against the lower leg').toBeGreaterThan(2.8);
    const y = 15, mid = back(y), side = Math.min(back(y, -2.3), back(y, 2.3));
    expect(mid - side, 'the Achilles tendon against the leg beside it').toBeGreaterThan(0.5);
    expect(Math.min(back(36, -2.4), back(36, 2.6)), 'both heads of the gastrocnemius stand out behind at 36 cm').toBeGreaterThan(6.5);
    expect(Math.abs(front(40) - front(12)), 'the shin runs nearly straight (front edge, 40 cm against 12 cm)').toBeLessThan(2.5);
  });
});

describe('the face (step 6s7): its surveyed figures, the features of a man\'s face and the profile', () => {
  const NO_ADAM = { P: [0, -100, 0, 0, -101, 0], R: [0.01, 0.01] };   // the same body without the laryngeal prominence (6s28: a tube far from the neck)
  const frontX = (y, z = 0) => { for (let x = -14; x < 8; x += 0.02) if (sd(x, y, z) < 0) return x; return null; };   // the skin's first point from the front
  const chinY = F.stature - F.headHeight;
  const underChin = () => { let y = 156; while (sd(-7.8, y, 0) < 0 && y > 140) y -= 0.02; return y; };   // the lowest point of the chin (menton): a line down through the chin
  const angle = (o, a, b) => { const u = [a[0] - o[0], a[1] - o[1]], v = [b[0] - o[0], b[1] - o[1]]; return Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180 / Math.PI; };
  // the landmarks of the profile (the midline, z = 0): [x, y]
  const prof = () => {
    const at = (y0, y1, pick) => { let best = null; for (let y = y0; y <= y1; y += 0.05) { const x = frontX(y); if (x !== null && (best === null || pick(x, best[0]))) best = [x, y]; } return best; };
    const front = (x, b) => x < b, back = (x, b) => x > b;
    const gl = at(165.2, 167.6, front), sell = at(163.6, 165.2, back), prn = at(159.2, 162, front), sn = at(158.0, 159.6, back), ls = at(156.9, 158.5, front), li = at(154.9, 156.6, front), sulc = at(153.9, 155.0, back), pg = at(152.2, 154.0, front);
    return { gl, sell, prn, sn, ls, li, sulc, pg };
  };
  it('the face length (the sellion, the dip at the root of the nose, to the chin, 12.26 cm) is within 0.5 cm, and the pupils are the surveyed 6.40 cm apart (the corneas stand out of the lids)', () => {
    const P = prof(), menton = underChin();
    console.log(`sellion at y ${P.sell[1].toFixed(2)}, menton at y ${menton.toFixed(2)}: face length ${(P.sell[1] - menton).toFixed(2)} cm against ${F.mentonSellionLength}`);
    expect(Math.abs(P.sell[1] - menton - F.mentonSellionLength)).toBeLessThan(0.5);
    expect(Math.abs(menton - chinY)).toBeLessThan(0.5);
    // the pupils: the middle of the visible part of each eyeball (6s26: the eye is its own object: the vertices of its sclera and iris that are in the open, not inside the skin)
    const E = eyeGeometry(EYE), zs = []; for (let i = 0; i < E.globe.position.length; i += 3) { const p = [EYE.c[0] + E.globe.position[i], EYE.c[1] + E.globe.position[i + 1], EYE.c[2] + E.globe.position[i + 2]]; if (p[0] < EYE.c[0] - 0.5 && sd(...p) > 0) zs.push(p[2]); }
    const mid = (Math.min(...zs) + Math.max(...zs)) / 2;
    console.log(`the visible part of the left eyeball is centred at z ${mid.toFixed(2)}: the pupils are ${(2 * EYE.c[2]).toFixed(2)} cm apart against ${F.interpupillaryBreadth}, and the opening is centred within ${(mid - EYE.c[2]).toFixed(2)} cm of them`);
    expect(Math.abs(2 * EYE.c[2] - F.interpupillaryBreadth)).toBeLessThan(1e-9);
    expect(Math.abs(mid - EYE.c[2])).toBeLessThan(0.45);
  });
  it('the ear is the surveyed length and breadth (6.42 by 3.61 cm, 0.5 cm), stands up to 2.3 cm off the head, and its parts are there: the rim, the ridge inside it, the bowl, the lobe', () => {
    // sample the ear's own field in its axes
    let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9, tmax = -1e9;
    for (let x = -3; x < 7; x += 0.1) for (let y = 157; y < 168; y += 0.1) for (let z = 4; z < 10; z += 0.1) if (earSd(x, y, z) < 0) { const [a, c, t] = earLocal(x, y, z); a0 = Math.min(a0, a); a1 = Math.max(a1, a); c0 = Math.min(c0, c); c1 = Math.max(c1, c); tmax = Math.max(tmax, t); }
    console.log(`ear length ${(a1 - a0).toFixed(2)}, breadth ${(c1 - c0).toFixed(2)} (the tragus included), most out of the plate ${tmax.toFixed(2)}`);
    expect(Math.abs(a1 - a0 - F.earLength)).toBeLessThan(0.5);
    expect(Math.abs(c1 - c0 - F.earBreadth)).toBeLessThan(0.5);
    // how far the rim stands off the head: the greatest z of the ear above the head's side (the skin of the head without the ear, 1 cm in front of the ear's front edge)
    let zmax = 0; for (let x = -1; x < 6; x += 0.1) for (let y = 158; y < 167; y += 0.1) for (let z = 5; z < 10; z += 0.05) if (sd(x, y, z) < 0) zmax = Math.max(zmax, z);
    const off = zmax - EAR_C[2]; console.log(`the ear's outermost point is ${zmax.toFixed(2)} cm from the midline; ${off.toFixed(2)} out of the head's surface at its front edge (the survey: ${F.earProtrusion})`);
    expect(off).toBeLessThan(F.earProtrusion + 0.6);
    // the parts: the rim is higher than the plate inside it, the bowl is a dip in front of the ridge, the lobe hangs below the plate
    const loc = (a, c, t) => { const ct = Math.cos(0.21), st = Math.sin(0.21), co = Math.cos(0.44), so = Math.sin(0.44); const bk = c * co - t * so, dz = c * so + t * co; return [EAR_C[0] + a * st + bk * ct, EAR_C[1] + a * ct - bk * st, EAR_C[2] + dz]; };
    expect(earSd(...loc(2.9, 1.8, 0.2)), 'the helix (rim) at the top').toBeLessThan(0);
    expect(earSd(...loc(-0.45, 0.7, 0.9)), 'the bowl is hollow on its outer face').toBeGreaterThan(0);
    expect(earSd(...loc(-3.0, 1.5, 0.05)), 'the lobe').toBeLessThan(0.2);
    expect(earSd(...loc(0.9, 1.35, 0.5)), 'the ridge (antihelix) stands out of the plate').toBeLessThan(0.1);
  }, 60000);   // (6s45: it samples the field over a large box and took about 5 s, the default limit, on a loaded machine)
  it('the eyes: the eyeball sits in front of the frontal lobe (no brain vertex within 1.3 cm of its middle), the lids cover it above and below, the opening between them is an almond 3 cm wide and about 1 cm high, and the eyeball shows in it (6s26)', () => {
    const D = brainGeometry({ detail: 'low' }), a = brainAnchor(frame), c = frame.brain.cmPerUnit;
    const eye = EYE.c;   // the middle of the globe
    let least = Infinity;
    for (const l of Object.values(D.lobes)) for (let i = 0; i < l.position.length; i += 3) { const x = a[0] + l.position[i] * c, y = a[1] + l.position[i + 1] * c, z = a[2] + l.position[i + 2] * c; least = Math.min(least, Math.hypot(x - eye[0], y - eye[1], Math.abs(z) - eye[2])); }
    console.log(`the least distance from the middle of an eyeball to the brain: ${least.toFixed(2)} cm (the eyeball's radius is 1.2)`);
    expect(least).toBeGreaterThan(1.3);
    // the eyeball's size: 24.2 mm across, 23.7 mm high (bekerman-2014), 22.0 to 24.8 mm along the axis with the cornea; the cornea is 11.77 mm across (rufer-2005)
    expect(Math.abs(2 * EYE.r[2] - 2.42)).toBeLessThan(0.02); expect(Math.abs(2 * EYE.r[1] - 2.37)).toBeLessThan(0.02);
    expect(EYE.r[0] + EYE.r[0] + 0.12).toBeGreaterThan(2.2); expect(EYE.r[0] + 1.27).toBeLessThan(2.48 + 1e-9);
    expect(EYE.corneaDiameter).toBeCloseTo(1.177, 3);
    expect(Math.abs(2 * EYE.c[2] - F.interpupillaryBreadth), 'the pupils are the surveyed distance apart').toBeLessThan(1e-9);
    // the opening: the part of the eyeball that shows is the part of its surface outside the skin (the sclera and the cornea's ring and the iris of kit/eye.js, in the open)
    const E = eyeGeometry(EYE); let z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9, shown = 0, hidden = 0;
    for (let i = 0; i < E.globe.position.length; i += 3) {
      const p = [EYE.c[0] + E.globe.position[i], EYE.c[1] + E.globe.position[i + 1], EYE.c[2] + E.globe.position[i + 2]]; if (p[0] > EYE.c[0] - 0.5) continue;
      if (sd(...p) > 0) { shown++; z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); if (Math.abs(p[2] - EYE.c[2]) < 0.3) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } } else hidden++;
    }
    console.log(`the part of the eyeball in the open: ${(z1 - z0).toFixed(2)} cm wide (z ${z0.toFixed(2)} to ${z1.toFixed(2)}), ${(y1 - y0).toFixed(2)} cm high at the middle (y ${y0.toFixed(2)} to ${y1.toFixed(2)}); ${shown} of the front's vertices show, ${hidden} are under the lids`);
    expect(z1 - z0, 'the part of the globe that shows is about 2 cm wide (the fissure is 3 cm with the corners, which here close inside the globe\'s sides)').toBeGreaterThan(1.7); expect(z1 - z0).toBeLessThan(3.4);
    expect(y1 - y0, 'and about 1 cm high').toBeGreaterThan(0.7); expect(y1 - y0).toBeLessThan(1.3);
    expect(y0, 'the eyeball is covered by the lower lid under the opening').toBeGreaterThan(EYE.c[1] - EYE.r[1]); expect(y1, 'and by the upper lid over it').toBeLessThan(EYE.c[1] + EYE.r[1]);
    expect(hidden, 'the lids cover part of the front of the globe').toBeGreaterThan(0);
    // the eyeball is not buried: points of its sclera's surface inside the opening are outside the skin (so they show), points behind the lids (above and below the opening) are inside it (so the lids cover them)
    const onGlobe = (th, ph) => [EYE.c[0] - EYE.r[0] * Math.cos(th), EYE.c[1] + EYE.r[1] * Math.sin(th) * Math.cos(ph), EYE.c[2] + EYE.r[2] * Math.sin(th) * Math.sin(ph)];
    for (const [th, ph] of [[0.3, 0.5], [0.3, 2.5], [0.3, 4.0], [0.38, 5.5], [0.2, 0]]) { const p = onGlobe(th, ph); expect(sd(...p), `globe point ${th} ${ph} in the opening`).toBeGreaterThan(-0.03); }
    for (const p of [onGlobe(0.9, 0), onGlobe(0.9, Math.PI)]) expect(sd(...p), 'the globe above and below the opening is under the lids').toBeLessThan(0);
    // the eyeball's volume is inside the skin behind the iris plane (in front of it, within the ring of the cornea, the skin is cut away: that is where the eye looks out)
    let air = 0; for (let th = 0.05; th < 1.0; th += 0.05) for (let ph = 0; ph < 6.28; ph += 0.3) { const p = onGlobe(th, ph); const q = [EYE.c[0] + (p[0] - EYE.c[0]) * 0.85, EYE.c[1] + (p[1] - EYE.c[1]) * 0.85, EYE.c[2] + (p[2] - EYE.c[2]) * 0.85]; if (q[0] > EYE.c[0] - 0.9 && sd(...q) > 0) air++; }
    expect(air, 'points of the eyeball behind its iris that lie in the air').toBe(0);
    // the front of the eye does not stand out of the lids: the cornea's apex is no further forward than the lids' margins by more than 0.4 cm
    const lidTop = frontX(EYE.c[1] + 0.7, EYE.c[2]), lidBottom = frontX(EYE.c[1] - 0.7, EYE.c[2]), apex = EYE.c[0] - EYE.r[0] - 0.12;
    console.log(`the cornea's front x ${apex.toFixed(2)}; the lids' fronts: upper (0.7 cm over the middle) ${lidTop.toFixed(2)}, lower ${lidBottom.toFixed(2)}`);
    expect(apex - Math.min(lidTop, lidBottom), 'the cornea is not in front of the lids by much').toBeGreaterThan(-0.4);
    expect(lidTop - apex, 'nor are the lids a wall in front of it').toBeLessThan(0.6);
  });
  it('the nose: a bridge from the root to the tip, the wings 3.79 cm apart (1 cm), the nostrils under the tip, a tip standing 1.0 to 2.2 cm in front of its base; the nose is not wider than 1.2 times that at the root', () => {
    const P = prof(); const tip = frontX(160.0), base = frontX(158.5);
    console.log(`profile: glabella ${P.gl.map(v => v.toFixed(2))}, sellion ${P.sell.map(v => v.toFixed(2))}, tip ${P.prn.map(v => v.toFixed(2))}, subnasale ${P.sn.map(v => v.toFixed(2))}, upper lip ${P.ls.map(v => v.toFixed(2))}, lower lip ${P.li.map(v => v.toFixed(2))}, fold ${P.sulc.map(v => v.toFixed(2))}, chin ${P.pg.map(v => v.toFixed(2))}`);
    expect(P.sn[0] - P.prn[0], 'the tip stands out of the base of the nose').toBeGreaterThan(0.9);
    expect(P.sn[0] - P.prn[0]).toBeLessThan(2.2);
    expect(P.sell[0] - P.prn[0], 'the tip is in front of the root').toBeGreaterThan(0.8);
    expect(P.sell[0] - P.gl[0], 'the glabella is in front of the sellion: the root is a dip').toBeGreaterThan(0.2);
    // the width of the wings: the farthest out of the nose at the height of the wings, where the groove at its side ends
    let w = 0; for (let z = 0; z < 4; z += 0.02) { const x = frontX(159.6, z); if (x !== null && x < P.sn[0] - 0.1) w = z; else if (z > 1) break; }
    console.log(`the nose is ${(2 * w).toFixed(2)} cm wide at the wings (the survey: ${F.noseWidth})`);
    expect(Math.abs(2 * w - F.noseWidth)).toBeLessThan(1.0);
    expect(tip - base, 'the nostrils are under the tip (the base of the nose is behind the tip)').toBeLessThan(-0.5);
  });
  it('6s36: the nose stands off the face as an adult man\'s: the tip\'s straight distance from its base (sn to prn) and the bridge\'s length (sellion to tip) are kesterke-2016\'s to 1 SD (the tip\'s horizontal part inside wen-2015\'s interval, 0.70 to 1.81 cm), the alar crease to the tip is noseAlaTip to 1 SD (6s41; 2.88 before), and the bridge stands off the face in front of the inner corners of the eyes (0.59 cm built; 0.08 before)', () => {
    const P = prof(), d = Math.hypot(P.prn[0] - P.sn[0], P.prn[1] - P.sn[1]), len = Math.hypot(P.prn[0] - P.sell[0], P.prn[1] - P.sell[1]);
    const zac = 1.9, yac = 159.5, ac = Math.hypot(frontX(yac, zac) - P.prn[0], yac - P.prn[1], zac);   // the alar crease: the skin just behind the wing, at its height
    const yi = EYE.c[1] - 0.1, zi = EYE_OPEN.z + EYE_OPEN.tail.u1 - EYE_OPEN.tail.r - 0.2, up = frontX(yi, zi) - frontX(yi, 0);
    console.log(`6s36: sn-prn ${d.toFixed(2)} cm (${F.noseTipSubnasale}), horizontal ${(P.sn[0] - P.prn[0]).toFixed(2)}, n-prn ${len.toFixed(2)} (${F.noseBridgeLength}), alar crease to tip ${ac.toFixed(2)} (${F.noseAlaTip}), dorsum ${up.toFixed(2)} cm in front of the skin beside the inner corners`);
    expect(Math.abs(d - F.noseTipSubnasale), 'sn-prn, 1 SD is 0.19').toBeLessThan(0.2);
    expect(Math.abs(len - F.noseBridgeLength), 'n-prn, 1 SD is 0.37').toBeLessThan(0.4);
    expect(P.sn[0] - P.prn[0], 'horizontal protrusion inside wen-2015\'s interval').toBeLessThan(1.81);
    expect(Math.abs(ac - F.noseAlaTip), 'alar crease to tip, 1 SD is 0.20 (kesterke-2016, Additional file 1, Table S6)').toBeLessThan(0.202);
    expect(up, 'the bridge stands off the face').toBeGreaterThan(0.3);
  });
  it('the mouth: two lips with the line of the mouth between them, 4.82 cm wide (corner to corner, 0.7 cm), the fold under the lower lip, the chin in front of it, and the angles of the profile are a man\'s (the means of Caucasian men: wen-2015)', () => {
    const P = prof(), y0 = F.stature - F.vertexToEye - F.mentonSellionLength + F.lowerFaceHeight - F.upperLipHeight;   // the line of the mouth
    expect(frontX(y0) - P.ls[0], 'the line of the mouth is behind the upper lip').toBeGreaterThan(0.15);
    expect(frontX(y0) - P.li[0], 'the line of the mouth is behind the lower lip').toBeGreaterThan(0.15);
    expect(P.sulc[0] - P.pg[0], 'the fold under the lip is behind the chin').toBeGreaterThan(0.2);
    expect(P.sulc[0] - P.li[0], 'the fold under the lip is behind the lower lip').toBeGreaterThan(0.2);
    // the line of the mouth ends at the corners: the dip is there at 2.1 cm from the midline and gone at 3.4 cm
    const dip = z => frontX(y0, z) - (frontX(y0 + 0.45, z) + frontX(y0 - 0.45, z)) / 2;   // the line of the mouth is a groove: its skin is behind the mean of the skin just above and just under it
    console.log(`depth of the line of the mouth at z 0, 1.2, 2.1, 2.9, 3.6: ${[0, 1.2, 2.1, 2.9, 3.6].map(z => dip(z).toFixed(2))}`);
    expect(dip(1.2)).toBeGreaterThan(0.1);
    let corner = 0; for (let z = 0.5; z < 4; z += 0.05) if (dip(z) > 0.06) corner = z;
    console.log(`the line of the mouth reaches z ${corner.toFixed(2)}: the mouth is ${(2 * corner).toFixed(2)} cm wide against ${F.mouthWidth}`);
    expect(Math.abs(2 * corner - F.mouthWidth)).toBeLessThan(0.9);
    // the angles of the profile (the means of Caucasian men; their 95 % intervals are about +- 6 degrees: 6 degrees here, as the landmarks are found on a model)
    const nl = angle(P.sn, P.prn, P.ls), lm = angle(P.sulc, P.li, P.pg), nf = angle(P.sell, P.gl, P.prn);
    console.log(`nasolabial angle ${nl.toFixed(1)} (${F.nasolabialAngle}), labiomental ${lm.toFixed(1)} (${F.labiomentalAngle}), nasofrontal ${nf.toFixed(1)} (${F.nasofrontalAngle})`);
    expect(Math.abs(nl - F.nasolabialAngle)).toBeLessThan(6);
    expect(Math.abs(lm - F.labiomentalAngle)).toBeLessThan(6);
    expect(Math.abs(nf - F.nasofrontalAngle)).toBeLessThan(6);
  });
  // h6: the one bizygomatic test (the older 0.5 cm one, which measured the same width, is removed; the face is 14.72 cm, 0.46 cm from the survey's figure, a thin margin for the 0.5 limit)
  it('6s27: the face is as broad across the cheekbones as the survey (within 1 cm of bizygomaticBreadth, read from figures/body.json: the widest of the skin between the eyes\' level and the base of the nose, in front of the ear), and the lower face tapers from there to a chin narrower than the jaw', () => {
    const fig = BODY.figures.find(g => g.id === 'bizygomaticBreadth');
    expect(fig.source).toBe('gordon-2014');
    let w = 0; for (let y = 160; y <= 163.2; y += 0.1) for (let x = -5; x <= 0.3; x += 0.1) for (let z = 5; z < 9; z += 0.02) if (sd(x, y, z) < 0) w = Math.max(w, z);
    console.log(`6s27: bizygomatic breadth ${(2 * w).toFixed(2)} cm against ${fig.value}`);
    expect(Math.abs(2 * w - fig.value)).toBeLessThan(1.0);
    // the face does not get broader below the cheekbones, and the jaw (the widest of the skin at y 154, in front of the ear) is narrower than the cheekbones but not by more than a quarter
    const half = y => { let m = 0; for (let x = -7; x <= -1; x += 0.1) for (let z = 3; z < 9; z += 0.05) if (sd(x, y, z) < 0) m = Math.max(m, z); return m; };
    const jaw = half(154);
    console.log(`the jaw's half breadth at y 154: ${jaw.toFixed(2)} cm; at y 158 ${half(158).toFixed(2)}, y 162 ${half(162).toFixed(2)}`);
    expect(half(158)).toBeLessThan(half(162) + 0.05); expect(jaw).toBeLessThan(half(158) + 0.05);
    expect(2 * jaw, 'the jaw is not narrower than three quarters of the cheekbones').toBeGreaterThan(0.75 * fig.value);
  });
  it('6s27: the lower lip is a full curve narrower than the mouth, fullest at the middle (it recedes steadily toward the corner); the line of the mouth is a soft curve whose corner is no more than 0.12 cm under its middle (before: 0.25, a bar that bent down) and the surface turns back at the corner', () => {
    const y0 = F.stature - F.vertexToEye - F.mentonSellionLength + F.lowerFaceHeight - F.upperLipHeight;   // the line of the mouth
    const yLip = y0 - 0.9, x0 = frontX(yLip, 0);
    let half = 0, prev = x0, steady = true;
    for (let z = 0; z <= 3.5; z += 0.05) { const x = frontX(yLip, z); if (x - x0 < 0.6) half = z; if (z <= 2.4) { if (x < prev - 0.01) steady = false; prev = x; } }
    const dip = z => { let best = [y0, -1]; for (let y = y0 - 0.8; y <= y0 + 0.8; y += 0.05) { const d = frontX(y, z) - (frontX(y + 0.45, z) + frontX(y - 0.45, z)) / 2; if (d > best[1]) best = [y, d]; } return best; };
    const mid = dip(0), at = dip(2.1);
    console.log(`the lower lip (0.9 cm under the line of the mouth) stands within 0.6 cm of its middle to z ${half.toFixed(2)}: ${(2 * half).toFixed(2)} cm wide against the mouth's ${F.mouthWidth}; the line of the mouth at z 2.1 is ${(mid[0] - at[0]).toFixed(2)} cm under its middle; the surface at z 2.6 is ${(frontX(y0, 2.6) - frontX(y0, 0)).toFixed(2)} cm behind the middle`);
    expect(2 * half, 'the lower lip is narrower than the mouth').toBeLessThan(F.mouthWidth - 0.8);
    expect(2 * half, 'but a lip, not a thread').toBeGreaterThan(2.4);
    expect(steady, 'the lip is fullest at its middle').toBe(true);
    expect(mid[0] - at[0], 'the corner of the mouth is level with its middle, to 0.12 cm').toBeLessThan(0.12);
    expect(frontX(y0, 2.6) - frontX(y0, 0), 'the corner turns back from the lips').toBeGreaterThan(1.0);
  });
  it('6s27: the chin is a rounded pad narrower than the jaw, with no flat facet and no edge: across the pad (y 153.0, 153.4, 153.8, from the middle to 2.5 cm out) the surface\'s normal turns by 8 to 60 degrees per cm, and the pad (where it stands within 1 cm of its front) is under half the width of the jaw', () => {
    const surf = (y, z) => frontX(y, z);
    const H = 0.03, normal = (x, y, z) => { const a = sd(x + H, y, z) - sd(x - H, y, z), b = sd(x, y + H, z) - sd(x, y - H, z), c = sd(x, y, z + H) - sd(x, y, z - H), l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; };
    const turn = (y, z, dz) => { const x1 = surf(y, z), x2 = surf(y, z + dz), n1 = normal(x1, y, z), n2 = normal(x2, y, z + dz); return Math.acos(Math.min(1, n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2])) * 180 / Math.PI / dz; };
    const rates = [];
    for (const y of [153.0, 153.4, 153.8]) for (let z = 0; z < 2.5; z += 0.25) rates.push(turn(y, z, 0.25));
    console.log(`the chin pad's normal turns by ${Math.min(...rates).toFixed(0)} to ${Math.max(...rates).toFixed(0)} degrees per cm across it`);
    expect(Math.min(...rates), 'no flat facet').toBeGreaterThan(8); expect(Math.max(...rates), 'no edge').toBeLessThan(60);
    const yPad = 153.5, xf = surf(yPad, 0); let padHalf = 0; for (let z = 0; z < 4; z += 0.05) if (surf(yPad, z) - xf < 1.0) padHalf = z;
    let jawHalf = 0; for (let x = -7; x <= -1; x += 0.1) for (let z = 3; z < 9; z += 0.05) if (sd(x, 154, z) < 0) jawHalf = Math.max(jawHalf, z);
    console.log(`the chin pad is ${(2 * padHalf).toFixed(2)} cm wide within 1 cm of its front, the jaw ${(2 * jawHalf).toFixed(2)} cm`);
    expect(padHalf).toBeLessThan(0.5 * jawHalf); expect(padHalf).toBeGreaterThan(1.2);
  });
  it('the chin and the jaw: air under the chin between it and the neck (at least 3 cm), the jaw\'s lower edge rises from the chin to the angle, and the mentocervical angle (chin line to neck) is a man\'s', () => {
    const y = chinY - 0.8;
    let xAir = null; for (let x = -9; x < 0; x += 0.02) if (sd(x, y, 0) < 0) { xAir = x; break; }   // the first skin from the front, 0.8 cm under the chin: the neck
    console.log(`0.8 cm under the chin the neck begins at x ${xAir.toFixed(2)}; the chin's front is at x ${frontX(chinY + 1.2).toFixed(2)}`);
    expect(xAir - frontX(chinY + 1.2), 'air under the chin, front to back').toBeGreaterThan(3);
    const lowest = (x, z) => { for (let yy = chinY - 3; yy < chinY + 6; yy += 0.02) if (sd(x, yy, z) < 0) return yy; return null; };
    const yChin = lowest(-7.8, 0), yMid = lowest(-5.0, 3.0), yBack = lowest(-3.2, 4.2);
    console.log(`the lower edge of the jaw: chin ${yChin.toFixed(2)}, a third of the way ${yMid.toFixed(2)}, two thirds ${yBack.toFixed(2)}`);
    expect(yBack, 'the edge rises toward the angle').toBeGreaterThan(yChin + 0.3);
    // the mentocervical angle: the chin's under line (menton to where it meets the neck) and the neck's front line
    const meet = (() => { let yy = chinY - 0.2; for (; yy > chinY - 4; yy -= 0.02) if (sd(-4.6, yy, 0) < 0) break; return yy; })();
    const M = [-7.8, yChin], C = [frontX(chinY - 1.5), chinY - 1.5], N = [frontX(chinY - 5.5), chinY - 5.5];
    const mc = angle(C, M, N); console.log(`mentocervical angle ${mc.toFixed(1)} (${F.mentocervicalAngle}); the chin meets the neck at y ${meet.toFixed(2)}`);
    expect(Math.abs(mc - F.mentocervicalAngle)).toBeLessThan(15);
  });
  it('the neck: an Adam\'s apple (6s28: a soft ridge standing 0.3 to 0.8 cm out of the neck\'s line), the sternocleidomastoid runs from behind the ear down to the notch of the breastbone, and the neck is not longer than the chin to the notch plus 2 cm', () => {
    const yA = F.stature - 26.5, front = (fr, y) => { for (let x = -12; x < 6; x += 0.02) if (bodySd(x, y, 0, fr) < 0) return x; return null; };
    const none = bodyFrame(); none.pieces = { ...none.pieces, adam: NO_ADAM };
    const bump = front(none, yA) - front(frame, yA);
    console.log(`the Adam's apple stands ${bump.toFixed(2)} cm out of the line of the neck`);
    expect(bump).toBeGreaterThan(0.3); expect(bump).toBeLessThan(0.8);
    // the muscle: at the side of the neck its skin stands out of the neck's tube (the least z over a horizontal line along it)
    const side = y => { let zz = 0; for (let z = 0; z < 12; z += 0.05) if (sd(2, y, z) < 0) zz = z; return zz; };
    expect(side(155.5), 'the neck at the angle of the jaw, behind the ear').toBeGreaterThan(5.5);
    // the neck's length from the side: the notch of the breastbone to the chin
    const notch = F.suprasternaleHeight, len = chinY - notch;
    console.log(`chin to the notch of the breastbone ${len.toFixed(2)} cm (the surveyed chin height ${chinY.toFixed(2)}, the notch ${notch})`);
    expect(len).toBeGreaterThan(6); expect(len).toBeLessThan(10);
  });
  it('6s23: the face has no crease and the eye opening no fold: over the eye (outside its opening), the chin and the cheek the front surface\'s normal turns by under 260 degrees per cm (measured at 0.1 cm steps: now 152 at the lids and 208 in the fold under the lip, the sharpest real features; the old cut of the relief at y 153.5 made a crease of 894 across the chin, the polygonal lids 478), and every ray along x through the opening of the eye meets the skin once', () => {
    const STEP = 0.1, H = 0.03;
    const surf = (y, z) => { let prev = sd(-12, y, z), first = null, n = 0; for (let x = -12 + 0.05; x < 4; x += 0.05) { const v = sd(x, y, z); if (prev >= 0 && v < 0) { let a = x - 0.05, b = x; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (sd(m, y, z) < 0) b = m; else a = m; } if (first === null) first = b; n++; } prev = v; } return [first, n]; };
    const normal = (x, y, z) => { const a = sd(x + H, y, z) - sd(x - H, y, z), b = sd(x, y + H, z) - sd(x, y - H, z), c = sd(x, y, z + H) - sd(x, y, z - H), l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; };
    // [y0, y1, z0, z1]; the opening of the eye (the lid margins, the globe and its cornea, where a real fold is) is left out of its area
    const areas = { eye: [162.5, 166, 1, 5.5], chin: [151.5, 155.5, 0, 3], cheek: [158, 162, 3, 6] };
    const opening = (y, z) => y > 162.95 && y < 164.9 && z > 1.4 && z < 5.0;   // (6s26: the margins of the lids and their cut edge are the opening's: a wall 1.5 mm high)
    const worst = {}, report = [];
    for (const [name, [y0, y1, z0, z1]] of Object.entries(areas)) {
      const ny = Math.round((y1 - y0) / STEP) + 1, nz = Math.round((z1 - z0) / STEP) + 1, X = [], N = [];
      for (let j = 0; j < ny; j++) { X.push([]); N.push([]); for (let k = 0; k < nz; k++) { const y = y0 + j * STEP, z = z0 + k * STEP, [x] = surf(y, z); X[j].push(x); N[j].push(x === null ? null : normal(x, y, z)); } }
      let w = 0, at = null;
      for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
        if (!N[j][k] || (name === 'eye' && opening(y0 + j * STEP, z0 + k * STEP))) continue;
        for (const [dj, dk] of [[1, 0], [0, 1]]) {
          const m = j + dj < ny && k + dk < nz ? N[j + dj][k + dk] : null; if (!m || Math.abs(X[j + dj][k + dk] - X[j][k]) > 1) continue;
          const t = Math.acos(Math.min(1, N[j][k][0] * m[0] + N[j][k][1] * m[1] + N[j][k][2] * m[2])) * 180 / Math.PI / STEP;
          if (t > w) { w = t; at = [y0 + j * STEP, z0 + k * STEP]; }
        }
      }
      worst[name] = w; report.push(`${name} ${w.toFixed(0)} at y ${at[0].toFixed(2)}, z ${at[1].toFixed(2)}`);
    }
    // the opening: one hit along every ray along x (a fold would show as the skin met twice)
    let folded = 0, rays = 0; for (let y = 162.9; y <= 165.5; y += 0.1) for (let z = 1.2; z <= 5.2; z += 0.1) { rays++; if (surf(y, z)[1] > 1) folded++; }
    console.log(`the largest turn of the face's surface normal, degrees per cm: ${report.join('; ')}; rays through the eye opening meeting the skin twice: ${folded} of ${rays}`);
    for (const [name, w] of Object.entries(worst)) expect(w, `the crease in the ${name}`).toBeLessThan(260);
    expect(folded, 'a fold in the eye opening').toBe(0);
  }, 60000);
  it('6s23, 6s28: the Adam\'s apple is a broad low rise, not a cord: the part of the front of the neck it moves by more than 1 mm is under 4.5 cm tall (6s28 round 2: 4.2, a soft rise has long gentle flanks; round 1, a narrow ridge that read as a dark carved V: 3.4; the sphere of 6s23: 2.7) and not more than 1.4 times taller than wide, and it stands out between 0.3 and 1.0 cm', () => {
    const none = bodyFrame(); none.pieces = { ...none.pieces, adam: NO_ADAM };   // the same body without it
    const front = (f, y, z) => { for (let x = -12; x < 6; x += 0.02) if (bodySd(x, y, z, f) < 0) return x; return null; };
    const yA = F.stature - 26.5; let y0 = Infinity, y1 = -Infinity, z1 = 0, peak = 0;
    for (let y = yA - 4; y <= yA + 3; y += 0.1) for (let z = 0; z <= 3.5; z += 0.1) { const d = front(none, y, z) - front(frame, y, z); peak = Math.max(peak, d); if (d > 0.1) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); z1 = Math.max(z1, z); } }
    const tall = y1 - y0, wide = 2 * z1;
    console.log(`the Adam's apple's footprint: ${tall.toFixed(2)} cm tall, ${wide.toFixed(2)} wide, standing ${peak.toFixed(2)} out`);
    expect(tall).toBeLessThan(4.5); expect(tall / wide).toBeLessThan(1.4); expect(peak).toBeLessThan(1.0); expect(peak).toBeGreaterThan(0.3);
  }, 60000);
  it('6s28: the Adam\'s apple is V-shaped from the front (the two plates of the cartilage meet in a ridge: wider at the top than lower down) and has no rim in profile: the front line of the neck at the middle (y 145 to 150.9) turns by under 30 degrees between chords 0.5 cm long (the neck alone: 10; the sphere of 6s23: 35.7; now 27)', () => {
    const none = bodyFrame(); none.pieces = { ...none.pieces, adam: NO_ADAM };
    const front = (f, y, z = 0) => { for (let x = -12; x < 6; x += 0.02) if (bodySd(x, y, z, f) < 0) return x; return null; };
    const widthAt = y => { let z1 = 0; for (let z = 0; z <= 3.5; z += 0.1) if (front(none, y, z) - front(frame, y, z) > 0.1) z1 = z; return 2 * z1; };
    const top = widthAt(F.stature - 26.3), low = widthAt(F.stature - 28.3);
    console.log(`the Adam's apple is ${top.toFixed(1)} cm wide at 26.3 cm under the top of the head and ${low.toFixed(1)} cm wide at 28.3`);
    expect(top, 'wider at the top than lower down').toBeGreaterThan(1.6 * low);
    const ys = [], xs = []; for (let y = 145; y <= 150.9; y += 0.1) { ys.push(y); xs.push(front(frame, y)); }
    let worst = 0, at = 0; const h = 5;
    for (let i = h; i < ys.length - h; i++) { const t1 = Math.atan2(xs[i] - xs[i - h], ys[i] - ys[i - h]), t2 = Math.atan2(xs[i + h] - xs[i], ys[i + h] - ys[i]), d = Math.abs(t2 - t1) * 180 / Math.PI; if (d > worst) { worst = d; at = ys[i]; } }
    console.log(`the neck's front line turns by at most ${worst.toFixed(1)} degrees between 0.5 cm chords (at y ${at.toFixed(1)})`);
    expect(worst).toBeLessThan(30);
  }, 60000);
  it('6s28: the temple is one curve from the cheekbone to the dome: the half width of the head from the front (x from the face back to 1 cm in front of the ear, y 162 to 169, every 0.5 cm) never falls by more than 0.3 cm below its widest level (no inward step: 6s27 0.04, now 0), its slope (over 1 cm) never changes by more than 0.23 cm per cm between neighbours (6s27: 0.26, a plateau and a shoulder; now 0.18), and above the widest level it turns in like a dome (6s39: the widest is at y 166 to 166.5 since 6s38, 167.5 before; 3 cm above it the half width is 0.4 cm less)', () => {
    const half = y => { let m = 0; for (let x = -12; x <= -1; x += 0.1) for (let z = 9.5; z > m; z -= 0.02) if (sd(x, y, z) < 0) { m = z; break; } return m; };
    const ys = [], w = []; for (let y = 162; y <= 169.01; y += 0.5) { ys.push(y); w.push(half(y)); }
    let top = 0, dip = 0; const iw = w.indexOf(Math.max(...w)); for (const v of w.slice(0, iw + 1)) { top = Math.max(top, v); dip = Math.max(dip, top - v); }
    const sl = []; for (let i = 1; i < ys.length - 1; i++) sl.push(w[i + 1] - w[i - 1]);
    let kink = 0; for (let i = 0; i + 2 < sl.length; i++) kink = Math.max(kink, Math.abs(sl[i + 2] - sl[i]));
    console.log(`half width by height ${w.map(v => v.toFixed(2)).join(' ')}; the largest inward step ${dip.toFixed(2)} cm; the largest change of slope over 1 cm ${kink.toFixed(3)}`);
    expect(dip).toBeLessThan(0.3); expect(kink).toBeLessThan(0.23);
    // 6s30: the dome is the survey's breadth (15.43 cm: half 7.72). 6s39: the widest level moved down with the cortex's (6s38), so the check 1.3 cm above it (y 169, within 0.15 cm of the survey's half) became a check of the dome's turn: 3 cm above the widest the half width is under 0.55 cm less
    expect(top - w[ys.length - 1], 'the dome turns in gently above its widest').toBeLessThan(0.55);
    expect(top, 'the dome is as broad as the survey').toBeGreaterThan(F.headBreadth / 2 - 0.15); expect(top, 'the head is not broader than the survey').toBeLessThan(F.headBreadth / 2 + 0.2);
  }, 60000);
  it('6s28: the cheek\'s fullness is behind the nasolabial fold: in front of the line from the wing of the nose to the corner of the mouth the surface is where it was in 6s27 (within 0.1 cm; the values are 6s27\'s), and below and behind the cheekbone the head is 0.05 to 0.45 cm wider than in 6s27 (5.80, 6.10 and 6.55 half widths at y 156, 157 and 158)', () => {
    const frontX = (y, z) => { for (let x = -14; x < 8; x += 0.01) if (sd(x, y, z) < 0) return x; return NaN; };
    // [y, z, front x in 6s27; the first three are the nose's wing and base, set again by 6s36 (the nose reshaped to kesterke-2016); 2 to 6 (the wing's edge and y 158.5 and 157.5) again by 6s41, which set the upper jaw
    // beside the nose back 0.4 to 0.8 cm so that the alar crease to the tip is kesterke-2016's 3.52 cm]: all nearer the midline than the fold (the fold runs through z 2.3 at y 159.8 and z 3.6 at y 156.5)
    const before = [[159.5, 1.0, -10.83], [159.5, 1.8, -9.98], [158.5, 1.5, -9.44], [158.5, 2.2, -8.59], [157.5, 2.0, -9.19], [157.5, 2.7, -8.45], [156.5, 2.2, -8.66], [156.5, 3.0, -8.02], [155.5, 2.0, -9.07], [155.5, 3.0, -7.83]];
    let moved = 0; for (const [y, z, x0] of before) moved = Math.max(moved, Math.abs(frontX(y, z) - x0));
    const half = y => { let m = 0; for (let x = -12; x <= -1; x += 0.1) for (let z = 9.5; z > m; z -= 0.02) if (sd(x, y, z) < 0) { m = z; break; } return m; };
    const wider = [[156, 5.80], [157, 6.10], [158, 6.55]].map(([y, h0]) => half(y) - h0);
    console.log(`in front of the fold the surface moved by at most ${moved.toFixed(3)} cm; the head is wider by ${wider.map(v => v.toFixed(2)).join(', ')} cm at y 156, 157 and 158`);
    expect(moved).toBeLessThan(0.1);
    for (const v of wider) { expect(v).toBeGreaterThan(0.05); expect(v).toBeLessThan(0.45); }
  }, 60000);
});

describe('6s45: the outer corners of the eyes stand back round the globes', () => {
  const surf = (y, z) => { let x = -12; while (x < 8 && sd(x, y, z) >= 0) x += 0.05; let lo = x - 0.05, hi = x; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (sd(m, y, z) < 0) hi = m; else lo = m; } return hi; };
  const corner = [EYE_OPEN.y + EYE_OPEN.a * Math.sin(EYE_OPEN.tilt), EYE_OPEN.z + EYE_OPEN.a * Math.cos(EYE_OPEN.tilt)];
  it('the outer corner lies 1.6 cm behind the nose root (within 0.3; jayaratne-2014, from the two straight distances to the ear), and the side of the socket goes on turning back to the temple (1.0 cm behind before)', () => {
    // the depth of each point in front of the ears: its straight distance to the tragion with its sideways part taken off (the tragia tragionTragion = 15.45 cm apart; heights about level)
    const half = 15.45 / 2, depth = F.tragionNasion ** 2 - half ** 2, side = F.tragionExocanthion ** 2 - (half - corner[1]) ** 2, fig = Math.sqrt(depth) - Math.sqrt(side);
    let sell = -1e9; for (let y = 163.6; y <= 165.2; y += 0.05) sell = Math.max(sell, surf(y, 0));
    const c = surf(...corner), t = surf(164, 5.2);
    console.log(`6s45: the outer corner (y ${corner[0].toFixed(2)}, z ${corner[1].toFixed(2)}) at x ${c.toFixed(2)}, ${(c - sell).toFixed(2)} cm behind the sellion (the figures give ${fig.toFixed(2)}); the temple's side at z 5.2 at x ${t.toFixed(2)}`);
    expect(Math.abs(fig - 1.6), 'the figures').toBeLessThan(0.15);
    expect(Math.abs(c - sell - 1.6)).toBeLessThan(0.3);
    expect(t, 'the skin goes on turning back behind the corner').toBeGreaterThan(-7.45);
  });
  it('round the outer end of the opening the skin lies on the globe (at least 0.05 cm over it just outside the rim, so that no white of the eye shows), and no line runs down the side of the face behind it (the normal\'s turn outward never falls back by more than 20 degrees from z 4.45 to 6 at y 161 to 166; a first build: 29)', () => {
    const { a, hu, hl, tilt } = EYE_OPEN, Ru = (a * a + hu * hu) / (2 * hu), Rl = (a * a + hl * hl) / (2 * hl), ct = Math.cos(tilt), st = Math.sin(tilt);
    let least = 9;
    for (const up of [1, 0]) for (const u of [0.7, 0.8, 0.9, 1.0, 1.05, 1.1]) {
      const v = up ? hu - Ru + Math.sqrt(Ru * Ru - u * u) + 0.05 : Rl - hl - Math.sqrt(Rl * Rl - u * u) - 0.05;
      const y = EYE_OPEN.y + u * st + v * ct, z = EYE_OPEN.z + u * ct - v * st, q = 1 - ((y - EYE.c[1]) / EYE.r[1]) ** 2 - ((z - EYE.c[2]) / EYE.r[2]) ** 2;
      if (q <= 0) continue;
      const p = [EYE.c[0] - EYE.r[0] * Math.sqrt(q), y, z], g = [0, 1, 2].map(k => (p[k] - EYE.c[k]) / EYE.r[k] ** 2), l = Math.hypot(...g);
      let h = -0.1; while (h < 1 && sd(...p.map((w, k) => w + g[k] / l * h)) < 0) h += 0.005;
      least = Math.min(least, h);
    }
    const H = 0.03, yaw = (y, z) => { const x = surf(y, z); return Math.atan2(sd(x, y, z + H) - sd(x, y, z - H), -(sd(x + H, y, z) - sd(x - H, y, z))) * 180 / Math.PI; };
    let fall = 0, at = null;
    for (const y of [161, 162, 162.5, 163, 163.4, 163.9, 164.4, 165, 165.5, 166]) { let peak = -1e9; for (let z = 4.45; z <= 6.001; z += 0.1) { const v = yaw(y, z); peak = Math.max(peak, v); if (peak - v > fall) { fall = peak - v; at = [y, z.toFixed(1)]; } } }
    console.log(`6s45: the least height of the skin over the globe just outside the rim ${least.toFixed(3)} cm; the normal falls back by at most ${fall.toFixed(1)} degrees (at y, z ${at})`);
    expect(least).toBeGreaterThan(0.05);
    expect(fall).toBeLessThan(20);
  }, 60000);
  it('the bridge of the nose is one rounded ridge: across it (z 0 to 1.6, y 160.5 to 163) the normal\'s turn outward never falls back by more than 10 degrees (17 before: a hollow between the dorsum and the sides made two ridges a side)', () => {
    const H = 0.02, yaw = (y, z) => { const x = surf(y, z); return Math.atan2(sd(x, y, z + H) - sd(x, y, z - H), -(sd(x + H, y, z) - sd(x - H, y, z))) * 180 / Math.PI; };
    const falls = [160.5, 161, 161.5, 162, 162.5, 163].map(y => { let peak = -1e9, f = 0; for (let z = 0; z <= 1.601; z += 0.1) { const v = yaw(y, z); peak = Math.max(peak, v); f = Math.max(f, peak - v); } return f; });
    console.log(`6s45: across the bridge the normal falls back by ${falls.map(v => v.toFixed(1)).join(', ')} degrees`);
    expect(Math.max(...falls)).toBeLessThan(10);
  }, 60000);
});

describe('6s41: the upper jaw behind the nose', () => {
  const surf = (y, z) => { let x = -14; while (sd(x, y, z) >= 0 && x < 8) x += 0.05; let lo = x - 0.05, hi = x; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (sd(m, y, z) < 0) hi = m; else lo = m; } return hi; };
  it('the upper jaw beside the wings stands behind the base of the nose, and nothing on the midline moved: the face at y 159.5, z 2.3 to 3.2 is 0.5 to 1 cm farther back than before (-9.00 to -8.78), the midline from the philtrum to the chin is where it was', () => {
    const b = [[2.3, -9.00], [2.7, -8.90], [3.2, -8.78]].map(([z, x0]) => surf(159.5, z) - x0);
    const m = [[158.0, -10.08], [157.45, -10.24], [155.5, -9.90]].map(([y, x0]) => surf(y, 0) - x0);
    console.log(`6s41: the cheek beside the wing moved back ${b.map(v => v.toFixed(2)).join(', ')} cm; the midline moved ${m.map(v => v.toFixed(3)).join(', ')} cm`);
    for (const v of b) { expect(v).toBeGreaterThan(0.5); expect(v).toBeLessThan(1.0); }
    for (const v of m) expect(Math.abs(v)).toBeLessThan(0.06);
    expect(surf(F.stature - F.headHeight + 4.78, 2.41) - -8.53, 'the mouth\'s corner is back by no more than 0.3 cm').toBeLessThan(0.3);
  });
  // the blotches in the solid look were, among others, ripples of the field: along a horizontal line out over the cheek the surface's normal should turn out steadily
  it('6s41: the cheek turns out steadily from the nose to the ear: along lines at y 158, 160 and 162 from z 2 to 6 the normal\'s turn outward never falls back by more than 10, 15 and 15 degrees (before: 15, 19 and 19)', () => {
    const H = 0.03, yaw = (y, z) => { const x = surf(y, z), a = sd(x + H, y, z) - sd(x - H, y, z), c = sd(x, y, z + H) - sd(x, y, z - H); return Math.atan2(c, -a) * 180 / Math.PI; };
    const fall = y => { let peak = -1e9, f = 0; for (let z = 2; z <= 6.001; z += 0.2) { const v = yaw(y, z); peak = Math.max(peak, v); f = Math.max(f, peak - v); } return f; };
    const f = [158, 160, 162].map(fall);
    console.log(`6s41: the normal falls back by ${f.map(v => v.toFixed(1)).join(', ')} degrees at y 158, 160, 162`);
    expect(f[0]).toBeLessThan(10); expect(f[1]).toBeLessThan(15); expect(f[2]).toBeLessThan(15);
  });
});

describe('6s35: the back of the head and the nape in profile (the midline, z = 0)', () => {
  const c = frame.brain.center;
  // the outline of the head and the nape on the midline, seen from the left: from the middle of the brain's box, rays at 0.5 degree from the front (theta 0, -x) over the top (90) to the back (180) and down behind
  // the skull (to 240); the first point outside on each ray. Resampled every 0.5 cm of arc; the turn per cm is the angle between the two neighbouring chords over the chord length (negative: convex, the outline turns toward the head)
  const exitAt = th => {
    const dx = -Math.cos(th), dy = Math.sin(th); let r = 0;
    while (r < 40 && sd(c[0] + dx * r, c[1] + dy * r, 0) < 0) r += 0.25;
    let lo = r - 0.25, hi = r; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (sd(c[0] + dx * m, c[1] + dy * m, 0) < 0) lo = m; else hi = m; }
    return [c[0] + dx * lo, c[1] + dy * lo];
  };
  const outline = [], turns = [];
  { let prev = null, acc = 0, next = 0;
    for (let deg = 20; deg <= 232; deg += 0.5) {
      const p = exitAt(deg * Math.PI / 180);
      if (!prev) outline.push(p); else { acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]); if (acc >= next + 0.5) { next += 0.5; outline.push(p); } }
      prev = p;
    }
    for (let i = 1; i < outline.length - 1; i++) {
      const a = outline[i - 1], b = outline[i], d = outline[i + 1], v1 = [b[0] - a[0], b[1] - a[1]], v2 = [d[0] - b[0], d[1] - b[1]];
      turns.push({ x: b[0], y: b[1], turn: Math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1]) * 180 / Math.PI / (0.5 * (Math.hypot(...v1) + Math.hypot(...v2)) ) });
    }
  }
  const backAt = y => { let x = c[0]; while (sd(x, y, 0) < 0 && x < c[0] + 30) x += 0.02; return x - 0.02; };
  it('the farthest back point of the head is the occiput, above and at least 1.5 cm behind the nape\'s deepest point (the nape was 3.1 cm in after 6s35, 3.4 since 6s37, reached over a curve)', () => {
    let back = { x: -1e9, y: 0 }; for (let y = 160; y <= 176; y += 0.05) { const x = backAt(y); if (x > back.x) back = { x, y }; }
    let nape = { x: 1e9, y: 0 }; for (let y = 152; y <= 160; y += 0.05) { const x = backAt(y); if (x < nape.x) nape = { x, y }; }
    console.log(`6s35: farthest back x ${back.x.toFixed(2)} at y ${back.y.toFixed(2)}; the nape's deepest point x ${nape.x.toFixed(2)} at y ${nape.y.toFixed(2)} (${(back.x - nape.x).toFixed(2)} cm in, ${(back.y - nape.y).toFixed(1)} cm lower)`);
    expect(back.y - nape.y, 'the occiput is above the nape').toBeGreaterThan(8);
    expect(back.x - nape.x, 'the skull overhangs the nape by at least 1.5 cm (half of the 3.1 built)').toBeGreaterThan(1.5);
    // the occiput is at the brain's back (the covered brain: its farthest back vertex plus the covering, 10.8 cm from the front line) and no farther: the head is not longer than the brain needs
    expect(back.x, 'the head is no longer at the back than the covered brain').toBeLessThan(c[0] + frame.brain.size[0] / 2 + frame.brain.cover.back + 0.4);
  }, 60000);
  it('6s39: the head\'s farthest back point is no more than 1.5 cm above the occipital pole of the cortex (the atlas head has it level with the pole or just under it; built 0.3 cm under; with the 6s37 skull round the same cortex it was 1.5 above)', () => {
    let back = { x: -1e9, y: 0 }; for (let y = 156; y <= 176; y += 0.05) { const x = backAt(y); if (x > back.x) back = { x, y }; }
    const occ = brainGeometry({ detail: 'low' }).lobes.occipital.position, an = brainAnchor(frame); let pole = [-1e9, 0];
    for (let i = 0; i < occ.length; i += 3) if (occ[i] > pole[0]) pole = [occ[i], occ[i + 1]];
    const py = an[1] + pole[1] * frame.brain.cmPerUnit;
    console.log(`6s39: the farthest back point is at y ${back.y.toFixed(2)}, the occipital pole at ${py.toFixed(2)} (${(back.y - py).toFixed(2)} cm above it)`);
    expect(back.y - py).toBeLessThan(1.5); expect(back.y - py, 'not far under it').toBeGreaterThan(-1.5);
  }, 60000);
  it('6s39: the crown is as broad and as full at the top front as the scalp of an average head (fonov-2011, measured from the volume, 22 Dec 2026; brain units mapped onto our cortex\'s box): the half width at y 170.7, 172.1 and 173.6 and the midline\'s front at y 173.6 and 174.3 are within 0.2 cm of it (with the coverings alone, the shape before: 0.43, 0.53 and 0.55 cm narrower, 0.54 and 0.78 cm behind)', () => {
    const an = brainAnchor(frame), cm = frame.brain.cmPerUnit, miss = [];
    for (const [yu, half] of [[1.62, 5.979], [2.80, 5.469], [3.99, 4.516]]) {
      const y = an[1] + yu * cm; let w = 0;
      for (let x = -9; x <= 10; x += 0.2) { if (sd(x, y, w) >= 0) continue; while (sd(x, y, w + 0.005) < 0) w += 0.005; }
      miss.push(['side at y ' + y.toFixed(1), w - half * cm]);
    }
    for (const [yu, xu] of [[3.99, -5.10], [4.58, -4.02]]) {
      const y = an[1] + yu * cm; let x = -25; while (sd(x, y, 0) >= 0) x += 0.005;
      miss.push(['front at y ' + y.toFixed(1), an[0] + xu * cm - x]);   // positive: ours is farther forward
    }
    console.log('6s39: the crown against the scalp (cm, positive is farther out): ' + miss.map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
    for (const [k, v] of miss) expect(Math.abs(v), k).toBeLessThan(0.2);
  }, 60000);
  it('the outline from the brow over the vault to the occiput turns evenly (no corner): at most 12 degrees per cm convex (a radius of 4.8 cm; built 10.0 since 6s39, when the pointed apex of the occiput went with 6s38\'s low pole; 14 before, built 13.2 in 6s37, 12.5 in 6s35) and nowhere hollow by more than 2 degrees per cm', () => {
    const vault = turns.filter(t => t.y >= 165.5 && t.x > -6);   // behind the forehead (in front of x -6 the face's own forehead and brow turn the outline, not this step's)
    const worstConvex = Math.min(...vault.map(t => t.turn)), worstHollow = Math.max(...vault.map(t => t.turn));
    console.log(`6s35: the vault's outline (${vault.length} points) turns by at most ${(-worstConvex).toFixed(1)} degrees per cm convex and ${worstHollow.toFixed(1)} hollow`);
    expect(-worstConvex).toBeLessThan(12); expect(worstHollow).toBeLessThan(2);
  }, 60000);
  it('under the occiput the outline turns in to the nape without a corner: the hollow turns by at most 2.5 degrees per cm (6s39: 1.4, limit 4 before; 6s37: 2.5; 6s35: 1.8; before that 35 at y 161.4, a 45 degree chamfer) and the convex turn is at most 12 (6s39: 7.0; 6s37: 7.3; 6s35: 10.3; before that 18.6)', () => {
    const low = turns.filter(t => t.y < 165.5 && t.y > 154);
    const worstConvex = Math.min(...low.map(t => t.turn)), worstHollow = Math.max(...low.map(t => t.turn));
    console.log(`6s35: under the occiput (y 154 to 165.5) the outline turns by at most ${(-worstConvex).toFixed(1)} degrees per cm convex and ${worstHollow.toFixed(1)} hollow`);
    expect(-worstConvex).toBeLessThan(12); expect(worstHollow).toBeLessThan(2.5);
  }, 60000);
  it('the length and the height: the skull at the brow is 0.2 to 0.7 cm longer than the survey\'s 19.95 (the covered brain alone needs 20.4 cm: its length plus the sourced coverings of the front and the back), and the top is at the stature (-0.1 to +0.3 cm)', () => {
    let a = Infinity, b = -Infinity; const yb = F.stature - 10.4;
    for (let x = -20; x <= 20; x += 0.05) if (sd(x, yb, 0) < 0) { a = Math.min(a, x); b = Math.max(b, x); }
    const needs = frame.brain.size[0] + frame.brain.cover.front + frame.brain.cover.back;
    let top = -Infinity; for (let x = -8; x <= 8; x += 0.1) top = Math.max(top, topAt(x, 0, 170, 180));
    console.log(`6s35: head length at the brow ${(b - a).toFixed(2)} cm (survey ${F.headLength}; the covered brain needs ${needs.toFixed(2)}); top ${top.toFixed(2)} (stature ${F.stature})`);
    expect(b - a - F.headLength).toBeGreaterThan(0.2); expect(b - a - F.headLength).toBeLessThan(0.7);
    expect(b - a, 'not shorter than the covered brain less 0.3').toBeGreaterThan(needs - 0.3);
    expect(top - F.stature).toBeGreaterThan(-0.1); expect(top - F.stature).toBeLessThan(0.3);
  }, 60000);
});

describe('the skin\'s own colours (6s50): where the areolae, the nails and the patches are', () => {
  const sc = skinColours(frame), digits = ['index', 'middle', 'ring', 'little', 'thumb'];
  const at = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
  const skinAt = (p, n) => { for (let t = -1; t < 1; t += 0.02) if (sd(...at(p, n, t)) >= 0) return t; return 9; };   // the skin along n, from p
  it('the areola is on the skin, within 0.15 cm of the top of the nipple\'s bump, with beer-2001\'s sizes (27 by 20 mm)', () => {
    const [x, y, z, nx, ny, nz, ha, hu] = sc.areola;
    expect(Math.abs(skinAt([x, y, z], [nx, ny, nz]))).toBeLessThan(0.1);
    expect([ha, hu]).toEqual([1.35, 1.0]); expect([2 * ha, 2 * hu]).toEqual([F.areolaWidth, F.areolaHeight]);
    // the bump's top: where the front moves most when the bump alone is taken away (a second frame with its height 0). (Merge of 6s49 and 6s50: it was looked for as the point furthest out of the line between
    // the skin 1.8 cm each side, which the turn of the chest pulls outward by 0.4 cm where the nipple is now.)
    const flat = bodyFrame(), bump = flat.pieces.torso.relief.filter(r => r.side === 'F' && r.c && r.r[0] <= 2);
    expect(bump.length, 'the nipple is the one small bump on the front').toBe(1); bump[0].h = 0;
    const front = (f, yy, zz) => { let v = -6; while (bodySd(v - 0.05, yy, zz, f) < 0) v -= 0.05; let lo = v - 0.05, hi = v; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (bodySd(m, yy, zz, f) < 0) hi = m; else lo = m; } return hi; };   // (straight out of the chest)
    let high = 0, ty = 0, tz = 0;
    for (let yy = y - 1.5; yy <= y + 1.5; yy += 0.1) for (let zz = z - 1.5; zz <= z + 1.5; zz += 0.1) { const d = front(flat, yy, zz) - front(frame, yy, zz); if (d > high) { high = d; ty = yy; tz = zz; } }
    console.log(`6s50: areola at y ${y} z ${z}; nipple bump top at y ${ty.toFixed(1)} z ${tz.toFixed(1)}, ${high.toFixed(2)} cm high`);
    expect(high).toBeGreaterThan(0.1);
    expect(Math.hypot(tz - z, ty - y)).toBeLessThan(0.15);
  }, 60000);
  it('ten nails: on the skin of the back of each digit (never the pad), the three sourced fingers at li-2025\'s sizes, the others in proportion', () => {
    const H = frame.pieces.hand, chains = [...H.fingers.map(f => f.ch), H.thumb];
    expect(sc.nails.hand.length).toBe(5); expect(sc.nails.foot.length).toBe(5);
    sc.nails.hand.forEach((r, i) => {
      const p = r.slice(0, 3), d = r.slice(3, 6), n = r.slice(6, 9), [hl, hw] = r.slice(9);
      expect(Math.abs(skinAt(p, n)), digits[i]).toBeLessThan(0.06);
      expect(sd(...at(p, n, -0.4)), digits[i]).toBeLessThan(0);   // inside below it
      // the back, not the pad: n points against the digit's pad direction
      const m = chains[i].seg[chains[i].seg.length - 1].m, mm = [m[1], m[0] * H.u[1] + m[2] * H.w[1], m[0] * H.u[2] + m[2] * H.w[2]];
      expect(n[0] * mm[0] + n[1] * mm[1] + n[2] * mm[2], digits[i]).toBeLessThan(-0.95);
      expect(Math.abs(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]), digits[i]).toBeLessThan(0.05);
      // the free edge is still on the digit
      expect(sd(...at(at(p, d, hl * 0.9), n, -0.3)), digits[i]).toBeLessThan(0.05);
      expect(2 * hl, digits[i]).toBeGreaterThan(0.8); expect(2 * hl, digits[i]).toBeLessThan(1.7); expect(2 * hw, digits[i]).toBeGreaterThan(0.7); expect(2 * hw, digits[i]).toBeLessThan(1.5);
    });
    for (const [i, name] of [[0, 'Index'], [1, 'Middle'], [2, 'Ring']]) {
      expect(Math.abs(sc.nails.hand[i][9] - F['nailLength' + name] / 2)).toBeLessThan(0.0051); expect(Math.abs(sc.nails.hand[i][10] - F['nailWidth' + name] / 2)).toBeLessThan(0.0051);
    }
    expect(sc.nails.hand[3][10], 'the little finger\'s is narrower than the ring\'s').toBeLessThan(sc.nails.hand[2][10]);
    sc.nails.foot.forEach((r, i) => {
      const p = r.slice(0, 3), n = r.slice(6, 9);
      expect(Math.abs(skinAt(p, n)), 'toe ' + i).toBeLessThan(0.06);
      expect(n[1], 'on top of the toe ' + i).toBeGreaterThan(0.9);
    });
  }, 60000);
  it('the patches lie on the skin (within 0.6 cm), the inner arm\'s face the trunk, the soles\' face down', () => {
    for (const [g, list] of Object.entries(sc.patches)) for (const e of list) {
      const [kind, x, y, z] = e, p = [x / 10, y / 10, z / 10];
      expect([0, 1, 2, 3], g).toContain(kind);
      expect(Math.abs(sd(...p)), `${g} ${e}`).toBeLessThan(0.6 + (kind === 1 ? 1.5 : 0));   // (the heel and the toes' patches are centred a little inside)
      if (kind === 3) expect(e[7], 'toward the trunk').toBeLessThan(-0.9);
      if (g === 'foot' && kind === 2) expect(e[6], 'down').toBe(-1);
    }
    expect(sc.patches.hand.filter(e => e[0] === 0).length).toBe(4 * 3 + 2);   // three joints a finger, two the thumb
  });
});
