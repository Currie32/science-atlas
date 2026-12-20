// The brain level's hemisphere is at the width of a man's brain (steps 6s6 and 6s34): lateral extent at the reconciled width (12.8 cm, see below), length
// and height within one standard deviation of the measured men's brain (xiang-2019), the same scale as the body's brain and the view, the hippocampus
// tube inside the hemisphere, and the hippocampus package's anchor on the brain's hippocampus.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as registry from '../registry.js';
import { HEMI_CM_PER_UNIT, HIP_CTRL, insideSmooth } from '../kit/brain.js';
import { VIEWS } from './layout.js';
import BODY from '../../../knowledge/figures/body.json';
import { BRAIN_CM_PER_UNIT } from '../kit/body.js';
import './brain.js';   // registers the place

// Xiang et al. 2019 (xiang-2019), Table 1, men (n = 52, in vivo MRI, the smooth outer surface of the cerebrum): width 137.1 +- 4.6 mm, length
// 178.2 +- 7.1 mm, height 119.5 +- 4.7 mm.
// The width built is not xiang's mean (13.71 cm) but the reconciled 12.8 cm (6s34, plans/whole-body/6s34-brain-width.md): the mean less about 2 SD. The survey's head
// (gordon-2014: 15.43 cm) round a brain at the mean and the sourced coverings (thulung-2019, abdi-2024) is 1.28 cm too wide for its sources, so the inside gives within
// its spread. The figure is read from figures/body.json (brainWidthBuilt); half of it is the reach from the midline, within 0.1 cm of the whole width.
const WIDTH_BUILT = BODY.figures.find(g => g.id === 'brainWidthBuilt').value;
const LATERAL_CM = [(WIDTH_BUILT - 0.1) / 2, (WIDTH_BUILT + 0.1) / 2];
const LENGTH_CM = [17.82 - 0.71, 17.82 + 0.71], HEIGHT_CM = [11.95 - 0.47, 11.95 + 0.47];

describe('brain: proportions', () => {
  const built = registry.get('brain').build();
  const lobes = built.parts.filter(p => ['frontal', 'parietal', 'temporal', 'occipital'].includes(p.id));

  it('the cortex reaches the source lateral extent from the midline', () => {
    let maxZ = 0, minZ = 0;
    for (const p of lobes) {
      const a = p.objects[0].geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { maxZ = Math.max(maxZ, a.getZ(i)); minZ = Math.min(minZ, a.getZ(i)); }
    }
    expect(minZ).toBeGreaterThanOrEqual(0);   // the flat medial face stays at z = 0
    const cm = maxZ * HEMI_CM_PER_UNIT;
    expect(cm).toBeGreaterThanOrEqual(LATERAL_CM[0]);
    expect(cm).toBeLessThanOrEqual(LATERAL_CM[1]);
  });

  it('the cortex is at the source length and height (step 6-0c), and the cerebellum does not stick out behind it', () => {
    // xiang-2019, Table 1, men: length 178.2 +- 7.1 mm, height 119.5 +- 4.7 mm (cerebrum, so no cerebellum or brainstem)
    const ext = parts => { const lo = [1e9, 1e9], hi = [-1e9, -1e9];
      for (const p of parts) { const a = p.objects[0].geometry.attributes.position; const [ox, oy] = p.objects[0].position.toArray();
        for (let i = 0; i < a.count; i++) { lo[0] = Math.min(lo[0], a.getX(i) + ox); hi[0] = Math.max(hi[0], a.getX(i) + ox); lo[1] = Math.min(lo[1], a.getY(i) + oy); hi[1] = Math.max(hi[1], a.getY(i) + oy); } }
      return { lo, hi }; };
    const c = ext(lobes), cere = ext(built.parts.filter(p => p.id === 'cerebellum'));
    const len = (c.hi[0] - c.lo[0]) * HEMI_CM_PER_UNIT, height = (c.hi[1] - c.lo[1]) * HEMI_CM_PER_UNIT;
    expect(len).toBeGreaterThanOrEqual(LENGTH_CM[0]); expect(len).toBeLessThanOrEqual(LENGTH_CM[1]);
    expect(height).toBeGreaterThanOrEqual(HEIGHT_CM[0]); expect(height).toBeLessThanOrEqual(HEIGHT_CM[1]);
    expect(cere.hi[0]).toBeLessThanOrEqual(c.hi[0]);   // the occipital lobe overhangs the cerebellum
  });

  it('the brain is the same size at the brain level, in the view and inside the body: one scale, 1.2196 cm a unit', () => {
    expect(VIEWS.brain.unit).toBeCloseTo(HEMI_CM_PER_UNIT / 100, 12);
    expect(BRAIN_CM_PER_UNIT).toBe(HEMI_CM_PER_UNIT);
  });

  it('the hippocampus tube lies inside the smooth hemisphere', () => {
    for (const p of HIP_CTRL) expect(insideSmooth(p[0], p[1], p[2])).toBe(true);
  });

  it('the hippocampus package anchor sits on the brain hippocampus (z within 0.1 units)', () => {
    const src = readFileSync(new URL('../levels/hippocampus/bake.js', import.meta.url), 'utf8');
    const m = src.match(/anchorFor\('brain', 'hippocampus', \[([-\d.]+), ([-\d.]+), ([-\d.]+)\]\)/);
    expect(m).toBeTruthy();
    const [ax, ay, az] = m.slice(1).map(Number);
    // the tube's centre line, by linear interpolation between control points, at the control point nearest the anchor's x and y
    let best = null, bd = 1e9;
    for (let i = 0; i < HIP_CTRL.length - 1; i++) {
      for (let t = 0; t <= 1; t += 0.01) {
        const p = HIP_CTRL[i].map((v, k) => v + t * (HIP_CTRL[i + 1][k] - v));
        const d = Math.hypot(p[0] - ax, p[1] - ay);
        if (d < bd) { bd = d; best = p; }
      }
    }
    expect(bd).toBeLessThan(0.3);
    expect(Math.abs(best[2] - az)).toBeLessThan(0.1);
  });
});
