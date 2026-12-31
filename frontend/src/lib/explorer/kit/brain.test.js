import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { brainGeometry, cortexSag, baseRadiusOf, insideSmooth, distToPoly, polyY, K, C0, OCCIP, LATERAL, TEMPORAL, fT, fO, fF, CORTEX_COLOUR, CEREBELLUM_AT, HEMI_CM_PER_UNIT, hippoToBrain, temporalAlpha, temporalAlphas, TEMPORAL_LOW, ENTORHINAL_AT, SX, SY, STEM_END, mainSulci, allSulci } from './brain.js';
import { tubeGeometry, smoothPoints } from './tube.js';
import { buildOrgan } from './hippoOrgan.js';
import { BRAIN_UNITS } from './body.js';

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
    expect(cortexSag('low')).toBeLessThan(0.08);   // 6s46: the low mesh is its own (lowCortexMesh), no longer the icosphere of 24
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
  let lo = 1e9, hi = -1e9;
  const spans = [];
  for (const e of seen.values()) {
    if (e.s.size < 2 || e.a[2] < 0.05 || e.b[2] < 0.05 || Math.abs(f(e.a[0], e.a[1])) > 1e-3 || Math.abs(f(e.b[0], e.b[1])) > 1e-3) continue;
    if (e.a[c] < w0 || e.a[c] > w1 || e.b[c] < w0 || e.b[c] > w1) continue;
    spans.push([Math.min(e.a[c], e.b[c]), Math.max(e.a[c], e.b[c])]); lo = Math.min(lo, e.a[c], e.b[c]); hi = Math.max(hi, e.a[c], e.b[c]);
  }
  // the share of [lo, hi] the edges cover, and the widest hole (the path may go back and forth over a fold, so its length is not compared)
  spans.sort((u, v) => u[0] - v[0]);
  let covered = 0, at = lo, gap = 0;
  for (const [u, v] of spans) { gap = Math.max(gap, u - at); if (v > at) { covered += v - Math.max(u, at); at = v; } }
  return { lo, hi, gap, share: covered / (hi - lo) };
}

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
    it(`${detail}: the borders are smooth (the mesh edges lying exactly on each border cover it without a hole; a staircase would not)`, () => {
      const T = borderLength(d, 'temporal', 'parietal', fT, 0, -0.9, 3.8), O = borderLength(d, 'occipital', 'parietal', fO, 1, 1.7, 3.0), F = borderLength(d, 'frontal', 'parietal', fF, 1, 0.7, 3.0);
      // the length each border must span in the window (the parietal lobe meets the temporal from the central sulcus back to the occipital border, the
      // occipital from the top margin down, the frontal from the lateral sulcus up to the top margin)
      for (const [name, b, least] of [['temporal', T, 4.5], ['occipital', O, 0.5], ['frontal', F, 2.0]]) {
        expect(b.hi - b.lo, name).toBeGreaterThan(least);
        expect(b.share, `${name} covered`).toBeGreaterThan(0.99);
        expect(b.gap, `${name} widest hole`).toBeLessThan(0.02);
      }
    });
    it(`${detail}: the cortex area is unchanged and the triangle count rises only by the cuts`, () => {
      const base = detail === 'high' ? { area: 385.9276, tris: 118580 } : { area: 364.1378, tris: 16438 };   // area: with 6s44's grooves (high was 302.9848 with 95220 triangles, low 298.3957, step 6s38's outline; low 306.7036 with 12500 triangles until 6s46 gave it the high detail's folds on a mesh of its own; before that 320.1086 and 314.0585 for the ellipsoid of 6s34, 329.4510 and 323.2591 at 13.7 cm, 242.6564 and 236.4241 before 6-0c); tris: before 6-0b (centroid buckets), unchanged by the stretch
      expect(Math.abs(area(d) / base.area - 1)).toBeLessThan(1e-4);
      const n = tris(d);
      expect(n).toBeGreaterThan(base.tris);
      expect(n / base.tris - 1).toBeLessThan(detail === 'high' ? 0.045 : 0.12);   // the borders are longer since 6s38 (the temporal one runs to the occipital border)
    });
  }
});

// ---- step 6s44: the sulci and gyri (measured on the built mesh, by rays from the middle point) ----
// how far the mesh of `d` lies inside the smooth surface in the direction of the point p (null where it has no cortex); the flat medial face is left out
function depthMeter(d) {
  // the cortex's triangles sorted by direction from C0, so that a ray meets only the few near it
  const cells = new Map(), Q = 14, key = (i, j, k) => (i + 20) * 1600 + (j + 20) * 40 + k + 20;
  for (const l of Object.values(d.lobes)) for (let t = 0; t < l.position.length; t += 9) {
    const v = [0, 3, 6].map(o => [l.position[t + o] - C0[0], l.position[t + o + 1] - C0[1], l.position[t + o + 2] - C0[2]]);
    if (l.position[t + 2] === 0 && l.position[t + 5] === 0 && l.position[t + 8] === 0) continue;
    const u = v.map(p => { const n = Math.hypot(...p); return p.map(c => c / n); });
    const lo = [0, 1, 2].map(c => Math.floor((Math.min(u[0][c], u[1][c], u[2][c]) - 0.01) * Q)), hi = [0, 1, 2].map(c => Math.floor((Math.max(u[0][c], u[1][c], u[2][c]) + 0.01) * Q));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const id = key(i, j, k); if (!cells.has(id)) cells.set(id, []); cells.get(id).push(v); }
  }
  const ray = new THREE.Ray(), zero = new THREE.Vector3(), hit = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3();
  return p => {
    const u = [p[0] - C0[0], p[1] - C0[1], p[2] - C0[2]], n = Math.hypot(...u); u.forEach((c, i) => { u[i] = c / n; });
    ray.set(zero, A.set(...u).clone());
    for (const v of cells.get(key(...u.map(c => Math.floor(c * Q)))) || []) if (ray.intersectTriangle(A.set(...v[0]), B.set(...v[1]), Cc.set(...v[2]), false, hit)) return baseRadiusOf(...u) - hit.length();
    return null;
  };
}
const add = (a, b, k) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), unit = a => a.map(v => v / Math.hypot(...a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// the point of the smooth surface under p, and the sideways direction of the course at point i (in the surface)
const smooth = p => { const u = unit(sub(p, C0)); return add(C0, u, baseRadiusOf(...u)); };
const sideways = (pts, i) => unit(cross(sub(pts[i], C0), sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])));
// the interior points of a course (`from` units from each end: they fade out there), away from the flat medial face
const innerOf = (c, from) => {
  const s = [0]; for (let i = 1; i < c.pts.length; i++) s.push(s[i - 1] + Math.hypot(...sub(c.pts[i], c.pts[i - 1])));
  return c.pts.map((_, i) => i).filter(i => s[i] > from && s[i] < s[s.length - 1] - from && c.pts[i][2] > 0.8);
};

describe('kit/brain: the sulci and gyri (6s44)', () => {
  const depthAt = depthMeter(brainGeometry({ detail: 'high' }));
  const MAIN = ['lateral', 'central', 'postcentral', 'precentralLow', 'precentralUp', 'frontSup', 'frontInf', 'intraparietal', 'temporalSup', 'temporalInf'];
  const courses = mainSulci().filter(c => MAIN.includes(c.name)), inner = c => innerOf(c, 0.6);

  it('along every main sulcus the surface lies at least 0.25 units deeper than 0.4 units to either side, at 80 % of its points', () => {
    expect(courses.length).toBe(MAIN.length);
    for (const c of courses) {
      let deeper = 0, n = 0;
      for (const i of inner(c)) {
        const s = sideways(c.pts, i), floor = Math.max(...[-0.06, 0, 0.06].map(o => depthAt(add(c.pts[i], s, o)) ?? 0));
        const crowns = [-0.4, 0.4].map(o => depthAt(smooth(add(c.pts[i], s, o)))).filter(v => v !== null);
        n++; if (floor - Math.min(...crowns) >= 0.25) deeper++;
      }
      expect(n, c.name).toBeGreaterThan(2);
      expect(deeper / n, `${c.name}: ${deeper} of ${n}`).toBeGreaterThanOrEqual(0.8);
    }
  }, 120000);

  it('the grooves are narrow: the width at half depth is under 0.35 units (the median over each main sulcus)', () => {
    for (const c of courses) {
      const widths = [];
      for (const i of inner(c)) {
        const s = sideways(c.pts, i), at = o => depthAt(smooth(add(c.pts[i], s, o))) ?? 0;
        const across = Array.from({ length: 41 }, (_, k) => at((k - 20) * 0.025)), floor = Math.max(...across.slice(17, 24));
        const half = (floor + Math.min(at(-0.5), at(0.5))) / 2;
        let a = across.indexOf(floor), b = a; while (a > 0 && across[a - 1] > half) a--; while (b < 40 && across[b + 1] > half) b++;
        widths.push((b - a + 1) * 0.025);
      }
      widths.sort((a, b) => a - b);
      expect(widths[widths.length >> 1], c.name).toBeLessThan(0.35);
    }
  }, 120000);

  it('the gyri: a line down the side of the frontal lobe meets a sulcus at least every 1.3 units', () => {
    for (const x of [-5.5, -4.5, -3.5]) {   // across the three frontal gyri (further back the line would run along the precentral gyrus)
      let gap = 0, worst = 0, prev = null;
      for (let a = 0.05; a < 2.2; a += 0.012) {   // the angle round the front-back axis through the middle point, from the top margin down the side
        // the point of the smooth surface at this x and angle
        let lo = 0, hi = 9; for (let i = 0; i < 24; i++) { const r = (lo + hi) / 2; if (insideSmooth(x, C0[1] + Math.cos(a) * r, Math.sin(a) * r)) lo = r; else hi = r; }
        const p = [x, C0[1] + Math.cos(a) * lo, Math.sin(a) * lo];
        if (p[1] < polyY(LATERAL, x) + 0.3) break;
        if (p[2] < 0.5) continue;   // the margin onto the flat medial face
        const depth = depthAt(p);
        gap = prev ? gap + Math.hypot(...sub(p, prev)) : 0; prev = p;
        if (depth !== null && depth > 0.2) gap = 0;   // the crowns lie 0.07 to 0.13 in
        worst = Math.max(worst, gap);
      }
      expect(worst, `at x ${x}`).toBeLessThan(1.3);
    }
  }, 120000);
});

// ---- step 6s46: the body's brain (the low detail) has the brain level's folds, on a mesh of its own ----
describe('kit/brain: the low cortex (6s46)', () => {
  const d = brainGeometry({ detail: 'low' });
  // the triangles of all four lobes as vertex triples
  const T = Object.values(d.lobes).flatMap(l => Array.from({ length: l.position.length / 9 }, (_, f) => [0, 3, 6].map(o => Array.from(l.position.subarray(f * 9 + o, f * 9 + o + 3)))));

  it('the flat medial face takes under 1,000 triangles (the old mesh spent 6,894 on it), so 15,000 to 19,000 lie on the outer side', () => {
    const flatOnes = T.filter(t => t.every(v => v[2] === 0)).length;
    expect(flatOnes).toBeGreaterThan(100); expect(flatOnes).toBeLessThan(1000);
    expect(T.length - flatOnes).toBeGreaterThan(15000); expect(T.length - flatOnes).toBeLessThan(19000);
  });

  it('is closed: every edge is matched by one going the other way, and it faces outward', () => {
    const ids = new Map(), points = [], id = v => { const k = v.join(','); if (!ids.has(k)) { ids.set(k, ids.size); points.push(v); } return ids.get(k); };
    const balance = new Map(), walk = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a, v = balance.get(k) || 0, w = v + (a < b ? 1 : -1); if (w) balance.set(k, w); else balance.delete(k); };
    let volume = 0;
    for (const t of T) {
      const n = t.map(id);
      for (let k = 0; k < 3; k++) if (n[k] !== n[(k + 1) % 3]) walk(n[k], n[(k + 1) % 3]);
      const [a, b, c] = t; volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    // the lobe cuts may put a point on an edge that the lobe beside it has whole (a T-junction, no gap): split the edges left over at such points
    const open = [...balance].map(([k, w]) => [Math.floor(k / 1e6), k % 1e6, w]), ends = [...new Set(open.flatMap(e => [e[0], e[1]]))];
    balance.clear();
    for (const [a, b, w] of open) {
      const A = points[a], d = sub(points[b], A), l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      const on = ends.map(v => [sub(points[v], A).reduce((s, x, c) => s + x * d[c], 0) / l2, v]).filter(([u, v]) => u > 1e-9 && u < 1 - 1e-9 && Math.hypot(...sub(points[v], add(A, d, u))) < 1e-5).sort((x, y) => x[0] - y[0]);
      const chain = [a, ...on.map(o => o[1]), b];
      for (let i = 0; i + 1 < chain.length; i++) for (let k = 0; k < Math.abs(w); k++) walk(chain[w > 0 ? i : i + 1], chain[w > 0 ? i + 1 : i]);
    }
    expect(balance.size).toBe(0);
    expect(volume).toBeGreaterThan(0);
  });

  it('has the brain level\'s secondary sulci: at 60 % of the points along them at least, the surface lies 0.08 units deeper than the crowns 0.4 units to either side', () => {
    const depthAt = depthMeter(d), secondary = allSulci().filter(c => c.name === 'secondary');
    expect(secondary.length).toBeGreaterThan(100);
    let deeper = 0, n = 0;
    for (const c of secondary) for (const i of innerOf(c, 0.3)) {
      const s = sideways(c.pts, i), floor = Math.max(...[-0.06, 0, 0.06].map(o => depthAt(add(c.pts[i], s, o)) ?? 0));
      const crowns = [-0.4, 0.4].map(o => depthAt(smooth(add(c.pts[i], s, o)))).filter(v => v !== null);
      if (!crowns.length) continue;
      n++; if (floor - Math.max(...crowns) >= 0.08) deeper++;
    }
    console.log(`low cortex: ${(100 * deeper / n).toFixed(1)} % of ${n} points along the secondary sulci lie 0.08 deeper than both crowns (the mesh before 6s46: 0 %)`);
    expect(n).toBeGreaterThan(400);
    expect(deeper / n).toBeGreaterThan(0.6);
  }, 120000);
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
      const [ponsFront] = at(-4.1, -3.7), ponsBack = Math.max(...Array.from({ length: stem.length / 3 }, (_, i) => i).filter(i => Math.abs(stem[i * 3 + 2]) < 0.05 && stem[i * 3 + 1] >= -4.1 && stem[i * 3 + 1] <= -3.7).map(i => stem[i * 3])), midFront = front(mid.filter(v => v[1] >= -5 && v[1] <= -3.5));
      expect(ponsFront, 'the pons sticks out in front of the cerebellum').toBeLessThan(lo[0] - 0.4);
      expect(midFront - ponsBack).toBeLessThan(0.3); expect(midFront - ponsBack).toBeGreaterThan(-1.2);
    });
  }
});

// ---- step 6s38: the cortex's outline, measured from the atlas volumes (TemplateFlow, 22 Dec 2026; see kit/brain.js), in brain units ----
// [x, top y, bottom y, half width]: the MNI cerebrum's box mapped onto our cortex's box
const ATLAS = [
  [-6.19, 0.89, -3.54, 2.92], [-4.79, 2.36, -3.84, 3.86], [-3.40, 3.17, -4.43, 4.30], [-2.00, 3.84, -5.24, 4.67], [-0.61, 4.13, -5.09, 5.03],
  [0.79, 4.35, -3.98, 5.25], [2.18, 4.21, -3.76, 5.10], [3.58, 3.62, -3.17, 4.52], [4.97, 2.36, -3.17, 3.79], [5.90, 1.18, -3.10, 2.92],
];
// the smooth surface's silhouette from the side at x (highest and lowest y over z) and its greatest z over y
function silhouette(x) {
  const edge = (f, a, b) => { for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (f(m)) a = m; else b = m; } return (a + b) / 2; };
  let top = -99, bot = 99, width = 0;
  for (let z = 0; z <= 6; z += 0.2) for (let y0 = -4; y0 <= 2; y0 += 0.5) if (insideSmooth(x, y0, z)) { top = Math.max(top, edge(y => insideSmooth(x, y, z), y0, 9)); bot = Math.min(bot, edge(y => insideSmooth(x, y, z), y0, -9)); break; }
  for (let y = -4; y <= 2; y += 0.1) if (insideSmooth(x, y, 0)) width = Math.max(width, edge(z => insideSmooth(x, y, z), 0, 9));
  return [top, bot, width];
}

describe('kit/brain: the cortex\'s outline (6s38)', () => {
  it('the smooth surface\'s top, bottom and half width are the atlas\'s within 0.35 units at ten values of x', () => {
    for (const [x, top, bot, hw] of ATLAS) {
      const [T, B, W] = silhouette(x);
      expect(Math.abs(T - top), `top at x ${x}: ${T.toFixed(2)} (atlas ${top})`).toBeLessThan(0.35);
      expect(Math.abs(B - bot), `bottom at x ${x}: ${B.toFixed(2)} (atlas ${bot})`).toBeLessThan(0.35);
      expect(Math.abs(W - hw), `half width at x ${x}: ${W.toFixed(2)} (atlas ${hw})`).toBeLessThan(0.35);
    }
  });
  for (const detail of ['high', 'low']) {
    const d = brainGeometry({ detail }), V = [];
    for (const l of Object.values(d.lobes)) for (let i = 0; i < l.position.length; i += 3) V.push([l.position[i], l.position[i + 1], l.position[i + 2]]);
    const lo = [0, 1, 2].map(k => V.reduce((a, v) => Math.min(a, v[k]), Infinity)), hi = [0, 1, 2].map(k => V.reduce((a, v) => Math.max(a, v[k]), -Infinity));
    it(`${detail}: the built cortex's box is kit/body.js BRAIN_UNITS within 0.05 units`, () => {
      for (let k = 0; k < 3; k++) { expect(Math.abs(lo[k] - BRAIN_UNITS.min[k]), 'min ' + k).toBeLessThan(0.05); expect(Math.abs(hi[k] - BRAIN_UNITS.max[k]), 'max ' + k).toBeLessThan(0.05); }
    });
    it(`${detail}: both poles are low, at 36 to 46 % of the height above the temporal lobe's lowest point (atlas 41 %)`, () => {
      for (const [name, end] of [['frontal', lo[0]], ['occipital', hi[0]]]) {
        const tip = V.filter(v => Math.abs(v[0] - end) < 0.1), y = tip.reduce((a, v) => a + v[1], 0) / tip.length, at = (y - lo[1]) / (hi[1] - lo[1]);
        expect(at, `${name} pole at ${(at * 100).toFixed(1)} %`).toBeGreaterThan(0.36); expect(at, name).toBeLessThan(0.46);
      }
    });
  }
});

// Step 6s40: the brain's hippocampus is the hippocampus level's own organ, at its true size, placed from the atlas figures of the Harvard-Oxford
// subcortical atlas (measured from the atlas volumes, TemplateFlow, 22 Dec 2026; in brain units: x, then the section's centre y and z).
describe('kit/brain: the hippocampus, the entorhinal cortex and the see-through temporal lobe (6s40)', () => {
  const ATLAS = [[-0.5, -3.20, 1.67], [-0.1, -3.00, 1.83], [0.3, -2.78, 2.02], [0.7, -2.51, 2.09], [1.1, -2.25, 2.00]];
  const off = { clone: () => undefined };
  // the organ's centre line: its long axis (the point of the section the rings are built round, step hr-3; the ring's middle would also count
  // the parahippocampal gyrus under it, which the atlas's hippocampus does not), in brain units, and its (y, z) at a given x
  const spine = buildOrgan(off, off, { ringStep: 1, pointStep: 1 }).sp;
  const centre = spine.P.slice(0, spine.organRings + 1).map(p => hippoToBrain(p.x, p.y, p.z));
  const at = (line, x) => { for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1]; if (a[0] !== b[0] && (a[0] - x) * (b[0] - x) <= 0) { const t = (x - a[0]) / (b[0] - a[0]); return a.map((v, k) => v + t * (b[k] - v)); } } return null; };
  const worst = line => Math.max(...ATLAS.map(([x, y, z]) => { const p = at(line, x); return p ? Math.hypot(p[1] - y, p[2] - z) : 9; }));
  const H = brainGeometry({ detail: 'high' }), L = brainGeometry({ detail: 'low' });
  const pts = d => Array.from({ length: d.position.length / 3 }, (_, i) => [d.position[i * 3], d.position[i * 3 + 1], d.position[i * 3 + 2]]);
  const organVerts = (D, detail) => pts(D.hippocampus).slice(0, buildOrgan(off, off, detail).surface.position.length / 3);   // the organ comes first, the fimbria after it
  const organ = { high: organVerts(H, { ringStep: 4, pointStep: 2 }), low: organVerts(L, { ringStep: 14, pointStep: 5 }) };

  it('the organ\'s centre line is within 0.3 units of the atlas at five values of x; the old tube was not', () => {
    expect(worst(centre)).toBeLessThan(0.3);
    const old = [[-1.7, -1.55, 1.15], [-0.5, -2.0, 1.2], [0.9, -1.95, 1.15], [2.2, -1.45, 1.05], [3.1, -0.55, 0.9]].map(([x, y, z]) => [x * SX, y * SY, z * K]);
    expect(worst(old)).toBeGreaterThan(0.6);
  });

  it('the organ is at its true size (4.3 cm along its curved axis) and lies inside the smooth hemisphere, at least 95 % of it below the lateral sulcus', () => {
    let len = 0; for (let i = 1; i < centre.length; i++) len += Math.hypot(...centre[i].map((v, k) => v - centre[i - 1][k]));
    expect(len * HEMI_CM_PER_UNIT).toBeGreaterThan(4.0); expect(len * HEMI_CM_PER_UNIT).toBeLessThan(4.6);
    for (const [name, D] of Object.entries({ high: H, low: L })) {
      const v = pts(D.hippocampus);
      expect(v.filter(p => !insideSmooth(...p)).length, name).toBe(0);
      expect(v.filter(p => p[1] < polyY(LATERAL, p[0])).length / v.length, name).toBeGreaterThan(0.95);
    }
  });

  it('is coarser than the hippocampus level\'s organ and coarser still for the body; without a detail the generator is as before', () => {
    expect(H.hippocampus.index.length / 3).toBeGreaterThan(8000); expect(H.hippocampus.index.length / 3).toBeLessThan(12500);
    expect(L.hippocampus.index.length / 3).toBeGreaterThan(900); expect(L.hippocampus.index.length / 3).toBeLessThan(1500);
    const m = buildOrgan(new THREE.MeshBasicMaterial());
    expect(Object.keys(m.pieces).length).toBe(16);   // four stretches of the organ round four surfaces (step hr-3)
    expect(Object.values(m.pieces).reduce((s, p) => s + p.geometry.index.count / 3, 0)).toBe(31680);   // every second ring, the gyrus's side every second point (step hr-4: the pieces meet)
  });

  it('the entorhinal cortex is a patch below, in front of and medial to the hippocampus\'s head, which touches it, inside the atlas\'s box', () => {
    for (const [name, D] of Object.entries({ high: H, low: L })) {
      const e = pts(D.entorhinal), h = organ[name], lo = [0, 1, 2].map(k => Math.min(...e.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...e.map(p => p[k])));
      expect(e.filter(p => !insideSmooth(...p)).length, name).toBe(0);
      expect(lo[0]).toBeGreaterThan(-1.8); expect(hi[0]).toBeLessThan(0.7); expect(lo[1]).toBeGreaterThan(-4.8); expect(hi[1]).toBeLessThan(-2.8);
      expect(lo[2]).toBeGreaterThan(0.65); expect(hi[2]).toBeLessThan(2.6);
      let gap = 1e9; for (const a of e) for (const b of h) gap = Math.min(gap, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      expect(gap, name).toBeLessThan(0.12);
      const mid = [0, 1].map(k => (lo[k] + hi[k]) / 2);
      expect(Math.hypot(mid[0] - ENTORHINAL_AT[0], mid[1] - ENTORHINAL_AT[1]), name).toBeLessThan(0.3);
    }
  });

  it('the temporal lobe is opaque at its borders with the other lobes and see-through over the hippocampus and the entorhinal cortex', () => {
    const along = poly => { const out = []; for (let i = 0; i + 1 < poly.length; i++) for (let t = 0; t <= 1; t += 0.02) out.push([0, 1].map(k => poly[i][k] + t * (poly[i + 1][k] - poly[i][k]))); return out; };
    for (const [x, y] of [...along(TEMPORAL), ...along(OCCIP), [-3.6, -3.9], [-3.6, -4.6]]) expect(temporalAlpha(x, y), `${x.toFixed(2)}, ${y.toFixed(2)}`).toBeCloseTo(1, 3);
    for (const p of [...organ.high, ...pts(H.entorhinal)]) expect(temporalAlpha(p[0], p[1])).toBeLessThan(0.4);
    expect(TEMPORAL_LOW).toBeGreaterThanOrEqual(0.25); expect(TEMPORAL_LOW).toBeLessThanOrEqual(0.36);
    // a soft edge: over 0.1 units the alpha never changes by more than a fifth (the whole change takes at least 0.8 units)
    for (let x = -3.5; x <= 4.5; x += 0.1) for (let y = -6; y <= 0; y += 0.1) if (fT(x, y) < 0) expect(Math.abs(temporalAlpha(x + 0.1, y) - temporalAlpha(x, y))).toBeLessThan(fT(x + 0.1, y) < 0 ? 0.2 : 1);
    // the lobe\'s mesh: every vertex on the lobe\'s border with another lobe is opaque, as is the medial face the window looks onto
    const t = H.lobes.temporal.position, a = temporalAlphas(t);
    let border = 0;
    for (let i = 0; i < a.length; i++) {
      const [x, y, z] = [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]];
      if (Math.abs(fT(x, y)) < 1e-3) { expect(a[i]).toBeCloseTo(1, 4); border++; }
      if (z === 0) expect(a[i]).toBe(1);
    }
    expect(border).toBeGreaterThan(50);
    expect(Math.min(...a)).toBeCloseTo(TEMPORAL_LOW, 2);
  });
});

// ---- step 6s42: the brainstem is a loft of sections, not a tube. Rows [y, midline x front, midline x back, half width] from the Harvard-Oxford
// subcortical atlas (25 %, TemplateFlow, 22 Dec 2026), mapped as above ----
const STEM_TABLE = [
  [-1.7, 0.94, 1.25, 0.58], [-2.1, 0.71, 1.71, 0.87], [-2.5, 0.63, 1.79, 1.09], [-2.9, 0.32, 1.86, 1.16], [-3.3, -0.30, 1.94, 1.16],
  [-3.7, -0.37, 1.79, 1.45], [-4.1, -0.30, 1.94, 1.67], [-4.5, -0.22, 2.17, 1.59], [-4.9, 0.17, 2.25, 1.09], [-5.3, 0.63, 2.33, 0.87],
  [-5.7, 1.01, 2.48, 0.72], [-6.1, 1.17, 2.56, 0.65], [-6.5, 1.40, 2.56, 0.51],
];
const triangles = d => { const p = d.position, I = d.index, n = I ? I.length : p.length / 3; return Array.from({ length: n / 3 }, (_, f) => [0, 1, 2].map(k => { const v = I ? I[f * 3 + k] : f * 3 + k; return [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]]; })); };
// where the plane y = y0 cuts the mesh: [x, z] points
const slice = (T, y0) => { const out = []; for (const t of T) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if ((a[1] - y0) * (b[1] - y0) < 0) { const u = (y0 - a[1]) / (b[1] - a[1]); out.push([a[0] + u * (b[0] - a[0]), a[2] + u * (b[2] - a[2])]); } } return out; };
// the midline's front and back and the greatest half width at height y0
const section = (T, y0) => { const p = slice(T, y0), mid = p.filter(q => Math.abs(q[1]) < 0.07).map(q => q[0]); return [Math.min(...mid), Math.max(...mid), Math.max(...p.map(q => Math.abs(q[1])))]; };
// is (x, y, z) inside the closed mesh (ray along +x, odd number of crossings)
const insideMesh = (T, x, y, z) => { let n = 0; for (const [a, b, c] of T) { const d = (b[2] - c[2]) * (a[1] - c[1]) + (c[1] - b[1]) * (a[2] - c[2]); if (Math.abs(d) < 1e-12) continue; const l1 = ((b[2] - c[2]) * (y - c[1]) + (c[1] - b[1]) * (z - c[2])) / d, l2 = ((c[2] - a[2]) * (y - c[1]) + (a[1] - c[1]) * (z - c[2])) / d, l3 = 1 - l1 - l2; if (l1 >= 0 && l2 >= 0 && l3 >= 0 && l1 * a[0] + l2 * b[0] + l3 * c[0] > x) n++; } return n % 2 === 1; };
const HEIGHTS = [-2.1, -2.9, -3.7, -4.5, -5.3, -6.1];
const offTable = T => Math.max(...HEIGHTS.map(y => { const [, f, b] = STEM_TABLE.find(r => r[0] === y), [front, back] = section(T, y); return Math.max(Math.abs(front - f), Math.abs(back - b)); }));

describe('kit/brain: the brainstem (6s42)', () => {
  for (const detail of ['high', 'low']) {
    const d = brainGeometry({ detail }), T = triangles(d.brainstem);
    it(`${detail}: the midline's front and back are within 0.25 units of the atlas at six heights, and the half width within 0.15 at every row`, () => {
      expect(offTable(T)).toBeLessThan(0.25);
      for (const [y, , , w] of STEM_TABLE.slice(1)) expect(Math.abs(section(T, y)[2] - w), 'half width at ' + y).toBeLessThan(0.15);
    });
    it(`${detail}: it is one closed surface, faces outward, ends at STEM_END with a flat cut face, and its closed top lies inside the hemisphere`, () => {
      // weld by position (the cut face has its own ring): every edge is shared by exactly two triangles
      const edges = new Map(), key = v => v.map(x => Math.round(x * 1e4)).join(',');
      let volume = 0;
      for (const t of T) {
        for (let k = 0; k < 3; k++) { const a = key(t[k]), b = key(t[(k + 1) % 3]), e = a < b ? a + '|' + b : b + '|' + a; if (a !== b) edges.set(e, (edges.get(e) || 0) + 1); }
        const [a, b, c] = t; volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      }
      expect([...edges.values()].filter(n => n !== 2).length).toBe(0);
      expect(volume).toBeGreaterThan(0);
      const p = d.brainstem.position;
      for (let k = 0; k < 3; k++) expect(p[p.length - 3 + k]).toBeCloseTo(STEM_END[k], 4);
      let top = -99; for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
      expect(top).toBeGreaterThan(-1.55);
      for (let i = 0; i < p.length; i += 3) if (p[i + 1] > -3.6) expect(insideSmooth(p[i], p[i + 1], Math.abs(p[i + 2]))).toBe(true);
    });
    it(`${detail}: it does not cut into the middle of the cerebellum, and the hippocampus is not in it`, () => {
      const c = d.cerebellum, C = { position: c.position.map((v, i) => v + CEREBELLUM_AT[i % 3]), index: c.index }, CT = triangles(C), p = d.brainstem.position, h = d.hippocampus.position;
      let into = 0, hip = 0;
      for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 2]) < 0.5 && insideMesh(CT, p[i], p[i + 1] + 1e-4, Math.abs(p[i + 2]) + 1e-3)) into++;
      for (let i = 0; i < h.length; i += 3) if (h[i + 2] < 1.8 && insideMesh(T, h[i], h[i + 1] + 1e-4, h[i + 2])) hip++;
      expect(into).toBe(0); expect(hip).toBe(0);
    }, 60000);
  }
  it('the old smooth tube of radius 0.5 to 0.78 fails the same check (so the test can tell them apart)', () => {
    const pts = smoothPoints([[1.3, -1.7], [1.0, -2.7], [0.95, -3.7], [1.35, -4.7], [1.65, -5.5]].map(([x, y]) => [x * SX, y * SY, 0]), 40);
    const g = tubeGeometry(pts, u => 0.5 + 0.28 * Math.exp(-(((u - 0.38) / 0.18) ** 2)) - 0.2 * u, 20, true);
    expect(offTable(triangles({ position: g.attributes.position.array, index: g.index.array }))).toBeGreaterThan(0.25);
  });
  it('has the pons\'s bulge: the front at the pons stands at least 0.6 units in front of the midbrain\'s and the medulla\'s', () => {
    const T = triangles(brainGeometry({ detail: 'high' }).brainstem), pons = section(T, -3.9)[0];
    expect(section(T, -2.5)[0] - pons).toBeGreaterThan(0.6); expect(section(T, -5.5)[0] - pons).toBeGreaterThan(0.6);
  });
});
