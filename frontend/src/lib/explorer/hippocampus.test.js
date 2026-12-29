import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as registry from './registry.js';
import './places/index.js';
import { createRng } from './rng.js';
import * as kit from './kit/index.js';
import { stateAt } from './timeline.js';
import { XREFS } from './xrefs.js';
import { CA, DG, KIND, classify, at, caEdges, CA1_LAYERS, CA1_MM, DG_LAYERS, UNIT, OUTLINE, BOX, FIELDS, makeCells, pathways, srEnd, slmEnd, insideOutline } from './kit/hippoSection.js';
import { smoothPoints } from './kit/tube.js';
import { buildOrgan } from './kit/hippoOrgan.js';
import { CA1_ANCHOR } from './levels/hippocampus/bake.js';
import { loadLevelsForNode } from './levels/node.js';

await loadLevelsForNode();   // the place is a level package: it builds from its baked files, the generators are tested below
const organ = () => buildOrgan(new THREE.MeshBasicMaterial());   // the generator, run directly

const place = registry.get('hippocampus');
const build = () => place.build({ THREE, rng: createRng(place.id), kit, layer: null });

describe('hippocampus place', () => {
  it('builds with unique part ids, names, short text and sources', () => {
    const b = build();
    const seen = new Set();
    for (const p of b.parts) {
      expect(seen.has(p.id), p.id).toBe(false); seen.add(p.id);
      expect(p.name).toBeTruthy();
      expect(p.text.split(/(?<=[.!?])\s+/).length, p.id).toBeLessThanOrEqual(4);
      expect(p.objects.length, p.id).toBeGreaterThan(0);
      expect((p.sources || []).length, p.id).toBeGreaterThan(0);
    }
    for (const id of ['head', 'body', 'tail', 'fimbria', 'ca1', 'ca3', 'dentate', 'entorhinal', 'sr', 'sp', 'perforant']) expect(seen.has(id), id).toBe(true);
    b.update(0, 0.016, stateAt(place.timeline, 0));
    b.update(20, 0.016, stateAt(place.timeline, 20));
  }, 60000);

  it('five steps cover the loop; highlights, labels and focus name real parts; every step is sourced', () => {
    const ids = new Set(build().parts.map(p => p.id));
    const steps = place.timeline.steps;
    expect(steps).toHaveLength(5);
    expect(steps[0].t0).toBe(0); expect(steps.at(-1).t1).toBe(place.timeline.duration);
    steps.forEach((s, i) => {
      if (i) expect(s.t0).toBe(steps[i - 1].t1);
      s.highlight.forEach(h => expect(ids.has(h), h).toBe(true));
      (s.labels || []).forEach(l => { if (l.part) expect(ids.has(l.part), l.part).toBe(true); else expect(l.at.length).toBe(3); expect(l.text.length).toBeGreaterThan(2); });
      (s.focusOn || []).forEach(f => expect(f.r > 0 && f.at.length === 3).toBe(true));
      expect(s.sources.length).toBeGreaterThan(0);
      expect(stateAt(place.timeline, s.t0).step.id).toBe(s.id);
    });
    expect(steps[0].prev ?? null).toBe(null); expect(steps[4].next ?? null).toBe(null);
  });

  it('is life size: the organ is 35 to 50 mm along its axis; the section 8 to 15 mm wide', () => {
    const { sp } = organ();
    let len = 0;
    for (let i = 1; i <= sp.organRings; i++) len += sp.P[i].distanceTo(sp.P[i - 1]);
    expect(len * UNIT * 1000).toBeGreaterThan(35); expect(len * UNIT * 1000).toBeLessThan(50);
    const xs = OUTLINE.map(p => p[0]);
    const w = (Math.max(...xs) - Math.min(...xs)) * UNIT * 1000;
    expect(w).toBeGreaterThan(8); expect(w).toBeLessThan(15);
  });

  it('the cut ring lies in the plane z = 0 and has the section outline', () => {
    const { sp, pieces } = organ();
    expect(Math.abs(sp.P[sp.iCut].z)).toBeLessThan(1e-6);
    expect(sp.T[sp.iCut].z).toBeCloseTo(1, 6);
    const m = pieces['bodyP:alveus'].geometry.attributes.position;
    let maxz = 0; for (let i = 0; i < Math.min(40, m.count); i++) maxz = Math.max(maxz, Math.abs(m.getZ(i)));
    expect(maxz).toBeLessThan(1e-4);   // the first ring of the posterior half is the cut ring
  });

  // the kind at offset d on the normal at u (the borders wander, so take the commonest of a few normals near u)
  const kindAcross = (u, d) => {
    const n = {}, k = {};
    for (let i = -4; i <= 4; i++) { const [x, y] = at(CA, u + i * 0.003, d); const kind = classify(x, y, k).kind; n[kind] = (n[kind] || 0) + 1; }
    return +Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
  };

  it('layers come in the right order across CA: alveus, oriens, pyramidale, radiatum, lacunosum-moleculare, then the sulcus', () => {
    const order = ['alveus', 'so', 'sp', 'sr', 'slm'];
    for (const u of [0.2, 0.3, 0.4, 0.55, 0.7]) {
      const e = caEdges(u);
      for (let i = 1; i < order.length; i++) expect(e[order[i]][0]).toBeCloseTo(e[order[i - 1]][1], 6);
      // stratum oriens is only 60 µm thick in CA1: its middle is found on one normal or the other
      for (const [layer, kind] of [['alveus', KIND.alveus], ['sp', KIND.sp], ['sr', KIND.sr], ['slm', KIND.slm]]) expect(kindAcross(u, (e[layer][0] + e[layer][1]) / 2), `${layer} at u ${u}`).toBe(kind);
      expect([KIND.so, KIND.alveus, KIND.sp]).toContain(kindAcross(u, (e.so[0] + e.so[1]) / 2));
    }
    expect(slmEnd(0.3)).toBeGreaterThan(srEnd(0.3));
    // dentate gyrus: hilus, granule cell layer, molecular layer going outwards
    const k = {}, dk = [-0.4, 0, 0.3].map(e => { const [x, y] = at(DG, 0.3, e); return classify(x, y, k).kind; });
    expect(dk).toEqual([KIND.hilus, KIND.gcl, KIND.ml]);
    expect(DG_LAYERS.hilus[1]).toBeLessThan(DG_LAYERS.gcl[1]);
  });

  // thickness in mm of each CA layer at u, measured by classifying along the normals near u
  const thickness = u => {
    const names = { [KIND.alveus]: 'alveus', [KIND.so]: 'so', [KIND.sp]: 'sp', [KIND.sr]: 'sr', [KIND.slm]: 'slm' };
    const out = { alveus: 0, so: 0, sp: 0, sr: 0, slm: 0 }, k = {}, step = 0.002, ns = 11;
    for (let i = 0; i < ns; i++) {
      for (let d = -0.82; d < 2.2; d += step) {
        const [x, y] = at(CA, u + (i - 5) * 0.004, d);
        classify(x, y, k);
        if (k.family === 'ca' && names[k.kind]) out[names[k.kind]] += step * UNIT * 1000 / ns;
      }
    }
    return out;
  };

  it('CA1 has the layers measured in people, each within one SD, at u 0.2, 0.3 and 0.4 (Montero-Crespo 2020)', () => {
    for (const u of [0.2, 0.3, 0.4]) {
      const t = thickness(u);
      for (const [layer, [mean, sd]] of Object.entries(CA1_MM)) {
        expect(t[layer], `${layer} at u ${u}: ${t[layer].toFixed(3)} mm`).toBeGreaterThan(mean - sd);
        expect(t[layer], `${layer} at u ${u}: ${t[layer].toFixed(3)} mm`).toBeLessThan(mean + sd);
      }
    }
    // CA2 keeps a narrow layer: the contrast a Nissl section shows
    expect(thickness(0.55).sp).toBeLessThan(0.45);
    const mm = ([a, b]) => (b - a) * UNIT * 1000;
    expect(mm(CA1_LAYERS.sp)).toBeCloseTo(1.13, 6);
    expect(mm(DG_LAYERS.ml)).toBeGreaterThan(0.4); expect(mm(DG_LAYERS.ml)).toBeLessThan(0.8);
    expect(mm(DG_LAYERS.gcl)).toBeGreaterThan(0.1); expect(mm(DG_LAYERS.gcl)).toBeLessThan(0.3);
  });

  it('the outline has not moved (the organ and the brain are built from it)', () => {
    let sx = 0, sy = 0, len = 0;
    OUTLINE.forEach(([x, y], i) => { const [a, b] = OUTLINE[(i + 1) % OUTLINE.length]; sx += x; sy += y; len += Math.hypot(a - x, b - y); });
    expect(OUTLINE.length).toBe(200);
    expect(sx).toBeCloseTo(-95.16644, 3); expect(sy).toBeCloseTo(-157.52056, 3); expect(len).toBeCloseTo(31.73041, 3);
    expect(BOX.x0).toBeCloseTo(-5.418326, 4); expect(BOX.x1).toBeCloseTo(4.800794, 4); expect(BOX.y0).toBeCloseTo(-4.989323, 4); expect(BOX.y1).toBeCloseTo(3.899082, 4);
  });

  // The longest straight run (units) of borders between two kinds of tissue inside a window: a ruled edge. The same
  // measure on the code before step hr-1 gave 0.87, 0.87, 1.07, 0.66 and 0.82 units (the cuts where bands stopped dead).
  const longestStraightEdge = ([x0, y0, x1, y1], px = 0.01) => {
    const W = Math.round((x1 - x0) / px), H = Math.round((y1 - y0) / px), g = new Int16Array(W * H), k = {};
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = x0 + (i + 0.5) * px, y = y0 + (j + 0.5) * px;
      g[j * W + i] = insideOutline(x, y) ? classify(x, y, k).kind : -1;
    }
    const pts = [];
    for (let j = 0; j + 1 < H; j++) for (let i = 0; i + 1 < W; i++) {
      const a = g[j * W + i], b = g[j * W + i + 1], c = g[(j + 1) * W + i];
      if (a >= 0 && b >= 0 && a !== b) pts.push([x0 + (i + 1) * px, y0 + (j + 0.5) * px]);
      if (a >= 0 && c >= 0 && a !== c) pts.push([x0 + (i + 0.5) * px, y0 + (j + 1) * px]);
    }
    let best = 0;
    for (let t = 0; t < 180; t += 1.5) {
      const c = Math.cos(t * Math.PI / 180), s = Math.sin(t * Math.PI / 180), bins = new Map();
      for (const [x, y] of pts) {
        const r = (x * c + y * s) / (px * 1.2), along = -x * s + y * c;
        for (const key of [Math.round(r), Math.round(r + 0.5) + 100000]) { let l = bins.get(key); if (!l) bins.set(key, l = []); l.push(along); }
      }
      for (const l of bins.values()) {
        if (l.length < 10) continue;
        l.sort((a, b) => a - b);
        let from = 0;
        for (let i = 1; i <= l.length; i++) if (i === l.length || l[i] - l[i - 1] > px * 2.2) { best = Math.max(best, l[i - 1] - l[from]); from = i; }
      }
    }
    return best;
  };

  it('no layer changes kind across a straight ruled edge where the bands end', () => {
    const windows = {
      subiculum: [-4.9, -2.4, -3.0, -0.4], strataOnTheLeft: [-3.9, -2.0, -2.4, 0.0], dentateTipsAndHilus: [1.9, -1.6, 3.2, 1.3],
      hook: [0.8, -1.0, 2.4, 0.3], lowerBladeTip: [1.6, -1.8, 3.0, -0.6],
    };
    for (const [name, w] of Object.entries(windows)) expect(longestStraightEdge(w), name).toBeLessThan(0.55);
  }, 30000);

  it('CA1 cells fill the whole depth of stratum pyramidale, out to both thirds, with strays beyond', () => {
    const k = [], e = {};
    let outer = 0, middle = 0, inner = 0, beyond = 0;
    for (const c of makeCells().pyr) {
      if (c.u < 0.15 || c.u > 0.42) continue;
      // the offset of the cell from the middle line, at the nearest point of CA
      let best = 0, bd = 1e9;
      for (let i = 0; i < CA.n; i++) { const d = (CA.x[i] - c.x) ** 2 + (CA.y[i] - c.y) ** 2; if (d < bd) { bd = d; best = i; } }
      const d = (c.x - CA.x[best]) * CA.nx[best] + (c.y - CA.y[best]) * CA.ny[best];
      const [a, b] = (e[best] || (e[best] = caEdges(best / (CA.n - 1)).sp)), t = (d - a) / (b - a);
      if (t < 0 || t > 1) beyond++; else if (t < 1 / 3) outer++; else if (t < 2 / 3) middle++; else inner++;
      k.push(t);
    }
    const n = k.length;
    expect(n).toBeGreaterThan(2500);
    expect(outer / n).toBeGreaterThan(0.2); expect(middle / n).toBeGreaterThan(0.25); expect(inner / n).toBeGreaterThan(0.25);
    expect(inner).toBeGreaterThan(outer);   // a little denser towards stratum radiatum
    expect(beyond / n).toBeGreaterThan(0.02); expect(beyond / n).toBeLessThan(0.15);
  });

  it('the child place hangs in CA1 stratum pyramidale, on the cut face, inside the outline', () => {
    const k = {};
    expect(CA1_ANCHOR[2]).toBe(0);
    expect(classify(CA1_ANCHOR[0], CA1_ANCHOR[1], k).kind).toBe(KIND.sp);
    expect(k.u).toBeGreaterThan(0.12); expect(k.u).toBeLessThan(0.5);   // inside CA1
    expect(insideOutline(CA1_ANCHOR[0], CA1_ANCHOR[1])).toBe(true);
    expect(registry.get('neurons').anchor.at).toEqual(CA1_ANCHOR);
    expect(registry.get('neurons').parent).toBe('hippocampus');
  });

  it('cells are real-sized (8 to 40 µm), the layers are dense, and the sample is seeded', () => {
    const c = makeCells();
    for (const [k, list] of Object.entries(c)) for (const cell of list.slice(0, 200)) {
      const um = cell.s * UNIT * 1e6;
      expect(um, k).toBeGreaterThan(8); expect(um, k).toBeLessThan(40);
    }
    expect(c.pyr.length).toBeGreaterThan(9000); expect(c.gran.length).toBeGreaterThan(6000);
    expect(c.pyr.filter(cell => cell.u >= FIELDS.ca1[0] && cell.u < FIELDS.ca1[1]).length).toBeGreaterThan(5000);
    expect(makeCells().pyr[100].x).toBe(c.pyr[100].x);
  });

  it('every pathway starts and ends where the anatomy says', () => {
    const P = pathways(), k = {};
    const kindAt = ([x, y]) => classify(x, y, k).kind;
    // perforant path: begins in the entorhinal cortex (parahippocampal cortex), ends in the dentate molecular layer
    expect([KIND.phII, KIND.phIII, KIND.phI, KIND.phIV, KIND.phV]).toContain(kindAt(P.perforant.routes[0][0]));
    expect(kindAt(P.perforant.routes[0].at(-1))).toBe(KIND.ml);
    // mossy fibres: start in the granule layer, end along CA3
    expect(kindAt(P.mossy.routes[0][0])).toBe(KIND.gcl);
    k.u = 0; classify(...P.mossy.routes[0].at(-1), k); expect(k.u).toBeGreaterThan(0.58);
    // Schaffer collaterals: from CA3 into CA1 stratum radiatum
    k.u = 0; classify(...P.schaffer.routes[0][0], k); expect(k.u).toBeGreaterThan(0.58);
    classify(...P.schaffer.routes[0].at(-1), k); expect(k.kind).toBe(KIND.sr); expect(k.u).toBeLessThan(0.3);
  });

  it('the pathways stay in their layers: Schaffer in radiatum, perforant in lacunosum-moleculare and the dentate molecular layer', () => {
    const P = pathways(), k = {};
    const smooth = route => smoothPoints(route.map(([x, y]) => [x, y, 0]), 90).map(p => [p.x, p.y]);
    const inCa1 = ([x, y]) => { classify(x, y, k); return k.family === 'ca' && k.u > 0.14 && k.u < 0.42; };
    for (const [route, kind, name] of [[P.schaffer.routes[0], KIND.sr, 'schaffer'], [P.perforant.extra[0], KIND.slm, 'temporoammonic']]) {
      const pts = smooth(route).filter(inCa1);
      expect(pts.length, name).toBeGreaterThan(10);
      expect(pts.filter(([x, y]) => classify(x, y, k).kind === kind).length / pts.length, name).toBeGreaterThan(0.95);
    }
    // the dentate part of the perforant path, over the top blade: from the point where it reaches the molecular layer
    const pts = smooth(P.perforant.routes[0]), last = pts.slice(-22);
    expect(last.filter(([x, y]) => classify(x, y, k).kind === KIND.ml).length / last.length).toBeGreaterThan(0.9);
  });

  it('standard ids exist for the parts that have one, with labels', () => {
    for (const id of ['fimbria', 'alveus', 'so', 'sp', 'sr', 'slm', 'sulcus', 'ca2', 'ca3', 'dml', 'gcl', 'hilus', 'entorhinal', 'perforant', 'mossy']) expect(XREFS[`hippocampus/${id}`], id).toBeTruthy();
  });
});
