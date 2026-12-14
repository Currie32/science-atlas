import { describe, it, expect } from 'vitest';
import { bodyFrame, bodySd, headFrame, brainAnchor, FIG, BRAIN_UNITS, BRAIN_CM_PER_UNIT } from './body.js';
import { brainGeometry, HEMI_CM_PER_UNIT } from './brain.js';
import BODY from '../../../knowledge/figures/body.json';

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
  it('BRAIN_UNITS is the extent of the low-detail cortex (to 0.001 unit), and the cerebellum lies inside it', () => {
    for (let k = 0; k < 3; k++) { expect(Math.abs(lo[k] - BRAIN_UNITS.min[k]), 'min ' + k).toBeLessThan(1e-3); expect(Math.abs(hi[k] - BRAIN_UNITS.max[k]), 'max ' + k).toBeLessThan(1e-3); }
    expect(BRAIN_CM_PER_UNIT).toBe(HEMI_CM_PER_UNIT);
    const cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9], at = [4.35 * 1.21 - 1.2, -2.75 * 1.27, 0];   // CEREBELLUM_AT
    for (let i = 0; i < D.cerebellum.position.length; i += 3) for (let k = 0; k < 3; k++) { const v = D.cerebellum.position[i + k] + at[k]; cl[k] = Math.min(cl[k], v); ch[k] = Math.max(ch[k], v); }
    for (let k = 0; k < 3; k++) { expect(cl[k], 'cerebellum min ' + k).toBeGreaterThanOrEqual(BRAIN_UNITS.min[k] - 1e-3); expect(ch[k], 'cerebellum max ' + k).toBeLessThanOrEqual(BRAIN_UNITS.max[k] + 1e-3); }
  });
  it('brainAnchor puts the centre of the built brain on the centre of the head frame', () => {
    const a = brainAnchor(frame), h = headFrame(frame), c = frame.brain.cmPerUnit;
    const mid = [(BRAIN_UNITS.min[0] + BRAIN_UNITS.max[0]) / 2, (BRAIN_UNITS.min[1] + BRAIN_UNITS.max[1]) / 2];
    expect(a[0] + mid[0] * c).toBeCloseTo(h.center[0], 9); expect(a[1] + mid[1] * c).toBeCloseTo(h.center[1], 9); expect(a[2]).toBe(0);
    // both hemispheres: the lowest and the highest point of the cortex in the body
    expect(a[1] + BRAIN_UNITS.max[1] * c).toBeCloseTo(h.max[1], 9); expect(a[1] + BRAIN_UNITS.min[1] * c).toBeCloseTo(h.min[1], 9);
    expect(a[2] + BRAIN_UNITS.max[2] * c).toBeCloseTo(h.max[2], 9);
  });
  it('the real gaps between the cortex and the skin (the box is an ellipsoid test; here the cortex itself)', () => {
    const a = brainAnchor(frame), c = frame.brain.cmPerUnit;
    let worst = Infinity;
    for (const l of Object.values(D.lobes)) for (let i = 0; i < l.position.length; i += 9) worst = Math.min(worst, -sd(a[0] + l.position[i] * c, a[1] + l.position[i + 1] * c, a[2] + l.position[i + 2] * c));
    expect(worst).toBeGreaterThanOrEqual(F.minGap);
  });
});

describe('body outline', () => {
  it('the top of the head is at the stature (1 cm) and the soles at y = 0 (0.5 cm)', () => {
    expect(Math.abs(topAt(frame.vertex[0], 0) - F.stature)).toBeLessThan(1);
    expect(Math.abs(bottomAt(L.sole[0], L.sole[2]))).toBeLessThan(0.5);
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
    // the hand ends at the fingertip, the foot is one foot long
    const a = [(L.wrist[0]), L.wrist[1] + d[1] * 1, L.wrist[2] + d[2] * 1];
    const along = reach(a, [0, d[1], d[2]]) + 1;
    expect(within(along, F.handLength, 0.05), `hand ${along}`).toBe(true);
    let lo = Infinity, hi = -Infinity;
    for (let x = -40; x < 30; x += 0.05) if (sd(x, 3.8, L.ankle[2]) < 0) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    expect(within(hi - lo, F.footLength, 0.05), `foot ${hi - lo}`).toBe(true);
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
  it('the brain box sits inside the head with at least the minimum gap all round', () => {
    const h = headFrame(frame);
    expect(h.minGap).toBe(F.minGap);
    // the brain fills its box like an ellipsoid (the corners of a box are empty in life too): every point of that ellipsoid, and the centre of each face of the box
    let worst = Infinity; const N = 3000;
    for (let i = 0; i < N; i++) {
      const t = Math.acos(1 - 2 * (i + 0.5) / N), p = Math.PI * (1 + Math.sqrt(5)) * i;
      const q = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)];
      worst = Math.min(worst, -sd(h.center[0] + q[0] * h.size[0] / 2, h.center[1] + q[1] * h.size[1] / 2, h.center[2] + q[2] * h.size[2] / 2));
    }
    for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const p = [...h.center]; p[i] += s * h.size[i] / 2; worst = Math.min(worst, -sd(...p));
    }
    expect(worst).toBeGreaterThanOrEqual(h.minGap);
    expect(h.size[0]).toBeGreaterThan(17.5); expect(h.size[0]).toBeLessThan(17.8); expect(h.size[1]).toBeGreaterThan(12.2); expect(h.size[1]).toBeLessThan(12.4);
    expect(h.size[2]).toBeGreaterThan(14); expect(h.size[2]).toBeLessThan(14.1);
    expect(F.stature - h.max[1]).toBeCloseTo(F.scalpSkullGap, 6);   // the top of the brain is the scalp-skull gap under the top of the head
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
  });
});
