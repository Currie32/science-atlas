// Guards head.js (the brain box, the head round the brain, the nape, the head's size) and the neck (index.js pieces).
import { describe, it, expect, vi } from 'vitest';
import { bodyFrame, bodySd, headFrame, brainAnchor, BRAIN_UNITS, BRAIN_CM_PER_UNIT, coveringAt, headRadius, HEAD_SH, SH_L, SIDE_AT } from '../body.js';
import { brainGeometry, HEMI_CM_PER_UNIT, CEREBELLUM_AT } from '../brain.js';
import BODY from '../../../../knowledge/figures/body.json';
import { frame, sd, F, topAt, reach } from './testHelpers.js';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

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
  it('the field of the head and the nape has no step: along lines through it, samples 0.004 to 0.012 cm apart never differ by more than 0.4 (a gate that cut a piece of the face or the nape made a wall 0.9 cm high behind the neck); deeper than 1 cm inside is not counted (6s61: the warp of the nape brought a sample onto the middle of the floor-of-the-mouth ellipsoid, where the distance bound of an ellipsoid has no single value)', () => {
    let worst = 0, at = null;
    const look = (a, b, c, axis) => { let prev = null; for (let t = 0; t <= 1; t += 0.0004) { const p = [a, b, c]; p[axis] = axis === 0 ? -14 + 30 * t : axis === 1 ? 152 + 26 * t : 10 * t; const v = sd(...p); if (prev !== null && Math.max(v, prev) > -1 && Math.abs(v - prev) > worst) { worst = Math.abs(v - prev); at = p; } prev = v; } };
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
});


describe('body outline: the skin of step 6s1 (head, neck, trunk) against the surveyed breadths', () => {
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


describe('the face (step 6s7): its surveyed figures, the features of a man\'s face and the profile', () => {
  const NO_ADAM = { P: [0, -100, 0, 0, -101, 0], R: [0.01, 0.01] };   // the same body without the laryngeal prominence (6s28: a tube far from the neck)
  const chinY = F.stature - F.headHeight;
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

describe('6s61: the nape is one long hollow (the midline, seen from the left)', () => {
  // the back of the skin on the midline at height y (the largest x inside)
  const back = y => { let x = 20; while (sd(x, y, 0) >= 0) x -= 0.2; let lo = x, hi = x + 0.2; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (sd(m, y, 0) < 0) lo = m; else hi = m; } return lo; };
  it('the cervical arrow (level distance from the back\'s farthest point between the shoulders to the deepest point of the neck) is 5.4 to 6.2 cm (ludwig-2023 measures 6.8 to 7.0 in men, yin-2026 and roggio-2023 5.4 to 6.9; 4.6 before)', () => {
    let deep = { x: 1e9 }, apex = { x: -1e9 };
    for (let y = 150; y <= 160; y += 0.05) { const x = back(y); if (x < deep.x) deep = { x, y }; }
    for (let y = 125; y <= 138; y += 0.05) { const x = back(y); if (x > apex.x) apex = { x, y }; }
    console.log(`6s61: arrow ${(apex.x - deep.x).toFixed(2)} cm (apex x ${apex.x.toFixed(2)} at y ${apex.y.toFixed(1)}, deepest ${deep.x.toFixed(2)} at y ${deep.y.toFixed(1)})`);
    expect(apex.x - deep.x).toBeGreaterThan(5.4); expect(apex.x - deep.x).toBeLessThan(6.2);
  });
  it('from under the occiput (y 161.5) over C7 into the upper back (y 138) the outline turns by at most 9 degrees per cm (chords of 1 cm; before 6s61 it turned 20, a corner at y 156, with a shelf at y 148 and a step at y 145)', () => {
    const line = []; let acc = 0, prev = null;
    for (let y = 161.5; y >= 138; y -= 0.05) { const p = [back(y), y]; if (prev) acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]); if (!prev || acc >= 0.25) { line.push(p); acc = 0; } prev = p; }
    const angle = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI;
    let worst = 0, at = 0;
    for (let i = 4; i < line.length - 4; i++) {
      const a = line[i - 4], b = line[i], c = line[i + 4];
      const turn = Math.abs(angle(b, c) - angle(a, b)) / ((Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2);
      if (turn > worst) { worst = turn; at = b[1]; }
    }
    console.log(`6s61: the nape turns by at most ${worst.toFixed(1)} degrees per cm, at y ${at.toFixed(1)}`);
    expect(worst).toBeLessThan(9);
  });
});
