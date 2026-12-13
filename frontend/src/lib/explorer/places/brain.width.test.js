// The brain level's hemisphere is at its real width (step 6-0): lateral extent within the source's range, the hippocampus tube inside
// the hemisphere, and the hippocampus package's anchor on the brain's hippocampus.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as registry from '../registry.js';
import { HEMI_CM_PER_UNIT, HIP_CTRL, insideSmooth } from '../kit/brain.js';
import './brain.js';   // registers the place

// Lancaster et al. 2007 (lancaster-2007), Table I: left-right brain width 136 mm (Talairach 1988 atlas) to 144 mm (ICBM-152 average),
// so a hemisphere reaches 68 to 72 mm from the midline.
const LATERAL_CM = [6.8, 7.2];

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
    // Lancaster et al. 2007, Table I: front-back 172 to 180 mm, top-bottom 118 to 132 mm (cerebrum, so no cerebellum or brainstem)
    const ext = parts => { const lo = [1e9, 1e9], hi = [-1e9, -1e9];
      for (const p of parts) { const a = p.objects[0].geometry.attributes.position; const [ox, oy] = p.objects[0].position.toArray();
        for (let i = 0; i < a.count; i++) { lo[0] = Math.min(lo[0], a.getX(i) + ox); hi[0] = Math.max(hi[0], a.getX(i) + ox); lo[1] = Math.min(lo[1], a.getY(i) + oy); hi[1] = Math.max(hi[1], a.getY(i) + oy); } }
      return { lo, hi }; };
    const c = ext(lobes), cere = ext(built.parts.filter(p => p.id === 'cerebellum'));
    const len = (c.hi[0] - c.lo[0]) * HEMI_CM_PER_UNIT, height = (c.hi[1] - c.lo[1]) * HEMI_CM_PER_UNIT;
    expect(len).toBeGreaterThanOrEqual(17.2); expect(len).toBeLessThanOrEqual(18.0);
    expect(height).toBeGreaterThanOrEqual(11.8); expect(height).toBeLessThanOrEqual(13.2);
    expect(cere.hi[0]).toBeLessThanOrEqual(c.hi[0]);   // the occipital lobe overhangs the cerebellum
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
