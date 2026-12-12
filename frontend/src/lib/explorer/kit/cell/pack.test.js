import { describe, it, expect } from 'vitest';
import { packCell } from './pack.js';
import { TEST_CELL } from '../cells/testCell.js';
import { createRng } from '../../rng.js';

const T = TEST_CELL, sd = T.shape.sd, CL = T.clearances;
const run = (opts) => packCell(T, opts);

// independent checks: exact segment distance by ternary search on a convex function (no grid, no closest-point formula)
// distance from point (x, y, z) to segment a-b, by ternary search on the (convex) distance along it; scalar math, no allocation
function ptSeg(x, y, z, a, b) {
  const d = t => Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y, a[2] + (b[2] - a[2]) * t - z);
  let lo = 0, hi = 1;
  for (let i = 0; i < 14; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (d(m1) < d(m2)) hi = m2; else lo = m1; }
  return d((lo + hi) / 2);
}
function segDist(a1, b1, a2, b2) {
  const f = t => ptSeg(a1[0] + (b1[0] - a1[0]) * t, a1[1] + (b1[1] - a1[1]) * t, a1[2] + (b1[2] - a1[2]) * t, a2, b2);
  let lo = 0, hi = 1;
  for (let i = 0; i < 14; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (f(m1) < f(m2)) hi = m2; else lo = m1; }
  return f((lo + hi) / 2);
}
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// every piece as {kind, a, b, r}
function all(out) {
  const L = [];
  for (const m of out.mitos) { const h = (m.L - m.w) / 2; L.push({ kind: 'mitochondria', a: m.p.map((v, k) => v - m.dir[k] * h), b: m.p.map((v, k) => v + m.dir[k] * h), r: m.w / 2 }); }
  for (const [key, kind] of [['lyso', 'lysosomes'], ['perox', 'peroxisomes'], ['vesicles', 'vesicles']]) for (const s of out[key]) L.push({ kind, a: s.p, b: s.p, r: s.r });
  return L;
}
const wallOf = { mitochondria: CL.mitoWall, lysosomes: CL.lysoWall, peroxisomes: CL.peroxWall, vesicles: CL.vesicleWall };
const nuc = T.nucleus;
// the nucleus keep-out, independent of the packer's formula: the nearest of a few thousand points on the nucleus surface (spacing about 0.1 um)
const NUC_PTS = [];
for (let i = 0; i <= 60; i++) for (let j = 0; j < 120; j++) {
  const th = Math.PI * i / 60, ph = 2 * Math.PI * j / 120;
  NUC_PTS.push([nuc.centre[0] + nuc.radii[0] * Math.sin(th) * Math.cos(ph), nuc.centre[1] + nuc.radii[1] * Math.sin(th) * Math.sin(ph), nuc.centre[2] + nuc.radii[2] * Math.cos(th)]);
}
const nucOk = (q, r) => { let m = Infinity; for (const s of NUC_PTS) m = Math.min(m, Math.hypot(s[0] - q[0], s[1] - q[1], s[2] - q[2])); return m >= r + nuc.gap - 0.08; };   // 0.08: the surface points are 0.1 to 0.3 apart

describe('packCell on the test cell', () => {
  const out = run(), pieces = all(out);

  it('places the counts asked', () => {
    expect(out.lyso.length).toBe(30); expect(out.perox.length).toBe(60); expect(out.vesicles.length).toBe(400);
    expect(out.report.kinds.mitochondria.placedCount).toBe(out.report.kinds.mitochondria.askedCount);
    expect(out.mitos.length).toBe(out.report.kinds.mitochondria.askedCount);
  });
  it('mitochondria volume fraction is within 10 % of 0.20 (own point sampling)', () => {
    const rng = createRng('pack-test-volume'); const B = T.shape.body; let inside = 0; const N = 300000;
    for (let i = 0; i < N; i++) { const p = [rng.range(...B.x), rng.range(...B.y), rng.range(...B.z)]; if (sd(...p) < 0 && Math.hypot((p[0] - nuc.centre[0]) / nuc.radii[0], (p[1] - nuc.centre[1]) / nuc.radii[1], (p[2] - nuc.centre[2]) / nuc.radii[2]) > 1) inside++; }
    const cyto = 20 * 14 * 10 * inside / N;
    const vol = out.mitos.reduce((s, m) => { const r = m.w / 2; return s + Math.PI * r * r * (m.L - m.w) + 4 / 3 * Math.PI * r ** 3; }, 0);
    expect(Math.abs(vol / cyto - 0.2) / 0.2).toBeLessThan(0.1);
    expect(Math.abs(out.report.kinds.mitochondria.placedVolumeFraction - 0.2) / 0.2).toBeLessThan(0.1);
  });
  it('every piece lies inside the surface with its wall clearance and outside the nucleus', () => {
    for (const p of pieces) for (let i = 0; i <= 4; i++) {
      const q = lerp(p.a, p.b, i / 4);
      expect(sd(...q)).toBeLessThanOrEqual(-(p.r + wallOf[p.kind]) + 1e-9);
      expect(nucOk(q, p.r)).toBe(true);
    }
  }, 30000);
  it('no two pieces overlap (brute force, O(n^2))', () => {
    let bad = 0;
    for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
      const A = pieces[i], B = pieces[j];
      const reach = A.r + B.r + (A.len + B.len) / 2;   // centres further apart than this cannot touch
      if (Math.hypot(A.a[0] + A.b[0] - B.a[0] - B.b[0], A.a[1] + A.b[1] - B.a[1] - B.b[1], A.a[2] + A.b[2] - B.a[2] - B.b[2]) / 2 > reach) continue;
      const gap = [0, 1, 2].reduce((m, k) => Math.max(m, Math.min(A.a[k], A.b[k]) - Math.max(B.a[k], B.b[k]), Math.min(B.a[k], B.b[k]) - Math.max(A.a[k], A.b[k])), 0);
      if (gap >= A.r + B.r) continue;   // the boxes of the two segments are further apart than the radii
      if (segDist(A.a, A.b, B.a, B.b) < A.r + B.r) bad++;
    }
    expect(bad).toBe(0);
  }, 60000);
  it('the same seed gives the same output; another seed a different one', () => {
    expect(run()).toEqual(out);
    expect(run({ seed: 7 })).toEqual(run({ seed: 7 }));
    expect(run({ seed: 7 }).mitos[0].p).not.toEqual(out.mitos[0].p);
  });
  it('runs in under 2 s', () => { const t = Date.now(); run({ seed: 3 }); expect(Date.now() - t).toBeLessThan(2000); });
});
