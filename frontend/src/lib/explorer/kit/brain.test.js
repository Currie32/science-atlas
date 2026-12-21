import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { brainGeometry, cortexSag, baseRadiusOf, distToPoly, K, C0, LATERAL, CENTRAL, OCCIP, polyX, polyY, fT, fO, fF, CORTEX_COLOUR, CEREBELLUM_AT, HEMI_CM_PER_UNIT } from './brain.js';

const tris = d => Object.values(d.lobes).reduce((s, l) => s + l.position.length / 9, 0);
const flat = d => [...Object.values(d.lobes), d.lateral, d.central, d.cerebellum, d.brainstem, d.hippocampus, d.entorhinal];

describe('kit/brain: brainGeometry', () => {
  const hi = brainGeometry({ detail: 'high' }), lo = brainGeometry({ detail: 'low' });

  it('twice gives equal data (no state kept between calls)', () => {
    const again = brainGeometry({ detail: 'low' });
    flat(lo).forEach((p, i) => { for (const k of Object.keys(p)) expect(Array.from(again && flat(again)[i][k]), k).toEqual(Array.from(p[k])); });
  });

  it('makes plain typed arrays, no meshes or materials', () => {
    for (const p of flat(hi)) for (const v of Object.values(p)) expect(ArrayBuffer.isView(v)).toBe(true);
    expect(hi.lobes.frontal.position.length % 9).toBe(0);
  });

  it('the brainstem is one, centred on the midline (z 0), in both detail levels; it reaches both sides of the medial cut', () => {
    for (const D of [lo, hi]) {
      const p = D.brainstem.position; let zmin = 1e9, zmax = -1e9;
      for (let i = 2; i < p.length; i += 3) { zmin = Math.min(zmin, p[i]); zmax = Math.max(zmax, p[i]); }
      expect(zmin + zmax).toBeCloseTo(0, 3); expect(zmax).toBeGreaterThan(0.3);
      expect(D.brainstem.position.slice(-3)[2]).toBeCloseTo(0, 6);   // the middle of the last cap (stemEnd) is on the midline
    }
  });

  it('the cortex is one colour: every lobe\'s vertex colours lie between the sulcus and crown colours, the same for the four lobes', () => {
    const a = new THREE.Color(CORTEX_COLOUR.sulcus), b = new THREE.Color(CORTEX_COLOUR.crown), mean = {};
    for (const [name, l] of Object.entries(hi.lobes)) {
      let s = 0; for (let i = 0; i < l.color.length; i += 3) { expect(l.color[i]).toBeGreaterThanOrEqual(a.r - 1e-3); expect(l.color[i]).toBeLessThanOrEqual(b.r + 1e-3); s += l.color[i]; }
      mean[name] = s / (l.color.length / 3);
    }
    const all = Object.values(mean); expect(Math.max(...all) / Math.min(...all)).toBeLessThan(1.12);
  }, 20000);   // one expect per vertex: about 5 s on a cloud machine

  it('low has fewer triangles than high in every part', () => {
    expect(tris(lo)).toBeLessThan(tris(hi) / 4);
    const t = p => (p.index ? p.index.length : p.position.length / 3) / 3;
    for (const k of ['lateral', 'central', 'cerebellum', 'brainstem', 'hippocampus', 'entorhinal']) expect(t(lo[k]), k).toBeLessThan(t(hi[k]));
  });

  it('low cortex: the triangles stay within 1 mm (0.08 units) of the smooth surface, and no vertex sticks out of it', () => {
    expect(cortexSag(24)).toBeLessThan(0.08);
    const P = Object.values(lo.lobes).map(l => l.position);
    for (const pos of P) for (let i = 0; i < pos.length; i += 3) {
      const dx = pos[i] - C0[0], dy = pos[i + 1] - C0[1], dz = pos[i + 2] - C0[2], l = Math.hypot(dx, dy, dz);
      expect(l).toBeLessThanOrEqual(baseRadiusOf(dx / l, dy / l, dz / l) + 1e-4);
    }
  });

  it('low outline: its ray hits over 200 directions never lie beyond the smooth surface', () => {
    const g = new THREE.BufferGeometry();
    const all = Object.values(lo.lobes).map(l => l.position), n = all.reduce((s, a) => s + a.length, 0), pos = new Float32Array(n);
    let o = 0; for (const a of all) { pos.set(a, o); o += a.length; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
    for (let i = 0; i < 200; i++) {
      const y = 1 - 2 * (i + 0.5) / 200, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653;
      const d = new THREE.Vector3(r * Math.cos(a), y, Math.abs(r * Math.sin(a)));
      ray.set(new THREE.Vector3(...C0), d);
      const hit = ray.intersectObject(mesh, false)[0];
      if (hit) expect(hit.distance).toBeLessThanOrEqual(baseRadiusOf(d.x, d.y, d.z) + 0.08);
    }
  });

  it('keeps no module-level mutable state and builds no mesh or material', () => {
    const src = readFileSync(new URL('./brain.js', import.meta.url), 'utf8');
    expect(src.match(/^(let|var) /gm)).toBeNull();
    expect(src).not.toMatch(/new THREE\.Mesh/);
  });
});

// ---- step 6-0b: lobe borders are clipped, not staircased ----
const SIDE = { temporal: fT, occipital: fO, frontal: fF };   // inside = negative
const area = d => { let a = 0; for (const l of Object.values(d.lobes)) { const p = l.position; for (let i = 0; i < p.length; i += 9) {
  const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
  a += 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); } } return a; };
// xy length of the mesh edges shared by the lobe `name` and `other` that lie on the border `f`, inside the window [w0, w1] of coordinate c
function borderLength(d, name, other, f, c, w0, w1) {
  const seen = new Map(), q = v => v.map(x => Math.round(x * 1e4)).join(',');
  for (const [lobe, l] of Object.entries(d.lobes)) { if (lobe !== name && lobe !== other) continue; const p = l.position;
    for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) {
      const a = [p[i + k * 3], p[i + k * 3 + 1], p[i + k * 3 + 2]], j = i + ((k + 1) % 3) * 3, b = [p[j], p[j + 1], p[j + 2]];
      const ka = q(a), kb = q(b), key = ka < kb ? ka + '|' + kb : kb + '|' + ka, e = seen.get(key) || { s: new Set(), a, b };
      e.s.add(lobe); seen.set(key, e); } }
  let len = 0, lo = 1e9, hi = -1e9;
  for (const e of seen.values()) {
    if (e.s.size < 2 || e.a[2] < 0.05 || e.b[2] < 0.05 || Math.abs(f(e.a[0], e.a[1])) > 1e-3 || Math.abs(f(e.b[0], e.b[1])) > 1e-3) continue;
    if (e.a[c] < w0 || e.a[c] > w1 || e.b[c] < w0 || e.b[c] > w1) continue;
    len += Math.hypot(e.a[0] - e.b[0], e.a[1] - e.b[1]); lo = Math.min(lo, e.a[c], e.b[c]); hi = Math.max(hi, e.a[c], e.b[c]);
  }
  return { len, lo, hi };
}
const analytic = (P, lo, hi) => { let s = 0; for (let i = 0; i < 4000; i++) { const a = P(lo + (hi - lo) * i / 4000), b = P(lo + (hi - lo) * (i + 1) / 4000); s += Math.hypot(a[0] - b[0], a[1] - b[1]); } return s; };

describe('kit/brain: lobe borders (6-0b)', () => {
  for (const detail of ['high', 'low']) {
    const d = brainGeometry({ detail });
    it(`${detail}: every lobe vertex is on its side of every border function`, () => {
      // order: temporal, occipital, frontal, parietal. A lobe is inside its own function and outside the earlier ones.
      const names = ['temporal', 'occipital', 'frontal', 'parietal'], tol = detail === 'low' ? 0.08 : 5e-3;   // high: 5e-3 units (0.06 mm) since 6s34: at the narrower width one occipital vertex near the end of the lateral border lies 0.0026 units (0.03 mm) past the temporal border function, a chord of a cut triangle;   // low: 1 mm (0.08 units), the level's own tolerance; a cut on a chord of a coarse triangle near the triple point at the lateral sulcus's tip is off by up to 0.05 after the 6-0c stretch
      names.forEach((name, li) => {
        const p = d.lobes[name].position;
        for (let i = 0; i < p.length; i += 3) {
          const x = p[i], y = p[i + 1];
          names.slice(0, 3).forEach((other, oi) => {
            const v = SIDE[other](x, y);
            if (oi < li) expect(v).toBeGreaterThanOrEqual(-tol);
            else if (oi === li) expect(v).toBeLessThanOrEqual(tol);
            else if (name === 'parietal' || oi === li) expect(v).toBeGreaterThanOrEqual(-tol);
          });
        }
      });
    }, 20000);   // one expect per vertex per border: about 5 s for high on a cloud machine
    it(`${detail}: the borders are smooth (mesh border length within 3 % of the analytic one)`, () => {
      const T = borderLength(d, 'temporal', 'parietal', fT, 0, -3.5, 3.5), O = borderLength(d, 'occipital', 'parietal', fO, 1, 1.9, 3.0), F = borderLength(d, 'frontal', 'parietal', fF, 1, 0.7, 3.0);
      const tests = [[T, t => [t, polyY(LATERAL, t)]], [O, t => [polyX(OCCIP, t), t]], [F, t => [polyX(CENTRAL, t), t]]];
      for (const [b, P] of tests) { expect(b.len).toBeGreaterThan(0.5); expect(Math.abs(b.len / analytic(P, b.lo, b.hi) - 1)).toBeLessThan(0.03); }
    });
    it(`${detail}: the cortex area is unchanged and the triangle count rises only by the cuts`, () => {
      const base = detail === 'high' ? { area: 320.1086, tris: 95220 } : { area: 314.0585, tris: 12500 };   // area: step 6s34's narrower hemisphere (12.8 cm; was 329.4510 and 323.2591 at 13.7 cm, step 6-0c's stretched hemisphere before it, 242.6564 and 236.4241 before that); high 329.3609 before the 6-0d notch; tris: before 6-0b (centroid buckets), unchanged by the stretch
      expect(Math.abs(area(d) / base.area - 1)).toBeLessThan(1e-4);
      const n = tris(d);
      expect(n).toBeGreaterThan(base.tris);
      expect(n / base.tris - 1).toBeLessThan(detail === 'high' ? 0.04 : 0.11);
    });
  }
});

// ---- step 6-0d: a shallow parieto-occipital notch over the top margin ----
describe('kit/brain: parieto-occipital notch (6-0d)', () => {
  const d = brainGeometry({ detail: 'high' });
  // every cortex vertex: [dip below the smooth surface, distance to a polyline, zn]
  const dips = poly => {
    const out = [];
    for (const l of Object.values(d.lobes)) for (let i = 0; i < l.position.length; i += 3) {
      const x = l.position[i], y = l.position[i + 1], z = l.position[i + 2];
      const dx = x - C0[0], dy = y - C0[1], dz = z - C0[2], r = Math.hypot(dx, dy, dz);
      out.push([baseRadiusOf(dx / r, dy / r, dz / r) - r, distToPoly(x, y, poly), z / K]);
    }
    return out;
  };
  const forward = OCCIP.map(([x, y]) => [x + 0.6, y]);
  it('dips along OCCIP near the top margin', () => {
    const near = dips(OCCIP).filter(([, dist, zn]) => dist < 0.15 && zn < 0.3);
    expect(near.length).toBeGreaterThan(5);
    expect(Math.max(...near.map(v => v[0]))).toBeGreaterThanOrEqual(0.2);
  });
  it('has no extra dip on the lower lateral surface (compared with a line 0.6 units forward)', () => {
    const mean = poly => { const v = dips(poly).filter(([, dist, zn]) => dist < 0.15 && zn > 1.5).map(a => a[0]); expect(v.length).toBeGreaterThan(50); return v.reduce((s, a) => s + a, 0) / v.length; };
    expect(mean(OCCIP)).toBeLessThan(mean(forward) + 0.05);
  });
});

// ---- step 6s37: the cerebellum's place, size and form (atlas volumes: diedrichsen-2009 with desikan-2006, cross-checked on fonov-2011/fischl-2002, from TemplateFlow, ciric-2022) ----
describe('kit/brain: the cerebellum (6s37)', () => {
  for (const detail of ['high', 'low']) {
    const d = brainGeometry({ detail });
    const P = d.cerebellum.position, V = [];
    for (let i = 0; i < P.length; i += 3) V.push([P[i] + CEREBELLUM_AT[0], P[i + 1] + CEREBELLUM_AT[1], P[i + 2] + CEREBELLUM_AT[2]]);
    const tris = [];
    for (const l of Object.values(d.lobes)) for (let i = 0; i < l.position.length; i += 9) tris.push(l.position.subarray(i, i + 9));
    // the cortex along a line parallel to axis k (0, 1, 2) through the point p: [lowest, highest] value of coordinate k
    const along = (k, p) => {
      const a = (k + 1) % 3, b = (k + 2) % 3; let lo = Infinity, hi = -Infinity;
      for (const t of tris) {
        const d1 = (t[3 + b] - t[6 + b]) * (t[a] - t[6 + a]) + (t[6 + a] - t[3 + a]) * (t[b] - t[6 + b]); if (Math.abs(d1) < 1e-12) continue;
        const l1 = ((t[3 + b] - t[6 + b]) * (p[a] - t[6 + a]) + (t[6 + a] - t[3 + a]) * (p[b] - t[6 + b])) / d1, l2 = ((t[6 + b] - t[b]) * (p[a] - t[6 + a]) + (t[a] - t[6 + a]) * (p[b] - t[6 + b])) / d1, l3 = 1 - l1 - l2;
        if (l1 < 0 || l2 < 0 || l3 < 0) continue;
        const v = l1 * t[k] + l2 * t[3 + k] + l3 * t[6 + k]; lo = Math.min(lo, v); hi = Math.max(hi, v);
      }
      return [lo, hi];
    };
    const cortex = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] };
    for (const l of Object.values(d.lobes)) for (let i = 0; i < l.position.length; i += 3) for (let k = 0; k < 3; k++) { cortex.lo[k] = Math.min(cortex.lo[k], l.position[i + k]); cortex.hi[k] = Math.max(cortex.hi[k], l.position[i + k]); }
    const lo = [0, 1, 2].map(k => Math.min(...V.map(v => v[k]))), hi = [0, 1, 2].map(k => Math.max(...V.map(v => v[k])));
    const cm = u => u * HEMI_CM_PER_UNIT;

    it(`${detail}: its back is 1.0 to 1.8 cm in front of the occipital pole, its bottom 0.8 to 2.2 cm below the temporal lobe's lowest point, its width within 15 % of 9.9 cm`, () => {
      const back = cm(cortex.hi[0] - hi[0]), below = cm(cortex.lo[1] - lo[1]), width = cm(2 * hi[2]), length = cm(hi[0] - lo[0]);
      console.log(`cerebellum (${detail}): back ${back.toFixed(2)} cm in front of the pole, bottom ${below.toFixed(2)} cm below the temporal lobe, ${width.toFixed(2)} x ${length.toFixed(2)} x ${cm(hi[1] - lo[1]).toFixed(2)} cm (width, front-back, height)`);
      expect(back).toBeGreaterThan(1.0); expect(back).toBeLessThan(1.8);
      expect(below).toBeGreaterThan(0.8); expect(below).toBeLessThan(2.2);
      expect(Math.abs(width / 9.9 - 1)).toBeLessThan(0.15);
      expect(Math.abs(length / 6.0 - 1)).toBeLessThan(0.1);
      expect(lo[2]).toBeGreaterThanOrEqual(0);   // the left half: the right one is its mirror
    });

    it(`${detail}: it never comes through the cortex: nowhere more than 0.45 units into the lobes from below, and where the cortex's side surface is (2 units or more out) it sticks out at most 0.6 units beyond it`, () => {
      let up = 0, out = 0;
      for (const v of V) {
        const under = along(1, v)[0];
        if (under < Infinity && v[1] > under) up = Math.max(up, Math.min(v[1] - under, along(1, v)[1] - v[1]));
        const side = along(2, v)[1];
        if (side >= 2) out = Math.max(out, v[2] - side);
      }
      console.log(`cerebellum (${detail}): ${up.toFixed(2)} units at most above the cortex's underside, ${Math.max(out, 0).toFixed(2)} beyond its side`);
      expect(up).toBeLessThan(0.45); expect(out).toBeLessThan(0.6);
    }, 120000);

    it(`${detail}: two hemispheres with the vermis between: the midline is higher underneath and notched at the back and the front, the pons lies in front of it and meets the midline`, () => {
      const near = (z0, z1) => V.filter(v => v[2] >= z0 && v[2] <= z1);
      const mid = near(0, 0.05), side = near(1.3, 2.2), bottom = s => Math.min(...s.map(v => v[1])), back = s => Math.max(...s.map(v => v[0])), front = s => Math.min(...s.map(v => v[0]));
      const behind = s => s.filter(v => v[0] >= 3.9 && v[0] <= 5.0);   // the back half (26 to 40 mm in front of the pole), where the atlas midline is 9 to 14 mm higher than the hemisphere
      expect(cm(bottom(behind(mid)) - bottom(behind(side))), 'the vermis underneath').toBeGreaterThan(0.5);
      expect(cm(back(side) - back(mid)), 'the back notch').toBeGreaterThan(0.3);
      expect(cm(front(mid) - front(side)), 'the front notch').toBeGreaterThan(0.6);
      const stem = d.brainstem.position, at = (y0, y1) => { let a = Infinity, b = -Infinity; for (let i = 0; i < stem.length; i += 3) if (stem[i + 1] >= y0 && stem[i + 1] <= y1) { a = Math.min(a, stem[i]); b = Math.max(b, stem[i]); } return [a, b]; };
      const [ponsFront, ponsBack] = at(-4.1, -3.7), midFront = front(mid.filter(v => v[1] >= -5 && v[1] <= -3.5));
      expect(ponsFront, 'the pons sticks out in front of the cerebellum').toBeLessThan(lo[0] - 0.4);
      expect(midFront - ponsBack).toBeLessThan(0.3); expect(midFront - ponsBack).toBeGreaterThan(-1.2);
    });
  }
});
