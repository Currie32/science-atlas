import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as registry from './registry.js';
import './places/index.js';
import { createRng } from './rng.js';
import * as kit from './kit/index.js';
import { stateAt } from './timeline.js';
import { XREFS } from './xrefs.js';
import { CA, DG, KIND, classify, at, caEdges, CA1_LAYERS, CA1_MM, DG_LAYERS, UNIT, OUTLINE, OUTLINE_ARC, FIMBRIA, CENTRE, mlEnd, shAt, shTop, SH_FIELDS, SH_END, FIELDS, makeCells, pathways, srEnd, slmEnd, insideOutline, paintSection } from './kit/hippoSection.js';
import { smoothPoints } from './kit/tube.js';
import { buildOrgan, buildFimbria, fissureVessels } from './kit/hippoOrgan.js';
import { B_TOTAL, LENGTH, A_CUT, TEETH, MARGIN_B, MM_PER_UNIT, digitations, teeth, vesselLines, segmentGap, skinTone, paintSkin } from './kit/hippoSkin.js';
import { CA1_ANCHOR, cellSprite, SPR, ATLAS } from './levels/hippocampus/bake.js';
import { softMask, unevenFibres, GLOW_MAX, SHEEN_MAX } from './levels/hippocampus/runtime.js';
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

  it('CA1, CA2, CA3, the dentate gyrus, the fimbria and the point for CA1 neurons have not moved (the way down hangs on them)', () => {
    // as they were before step hr-3 made the outline anew: the middle line of CA at u, then the outer edge and the five inner edges of its strata
    const ca = {
      0.12: [-4.4942, 0.4173, -0.82, -0.537, -0.487, 0.455, 1.035, 1.635], 0.3: [-1.93, 2.7887, -0.82, -0.537, -0.487, 0.455, 1.013, 1.613],
      0.4: [0.2519, 3.0595, -0.82, -0.537, -0.487, 0.455, 0.925, 1.454], 0.55: [2.9859, 2.3367, -0.82, -0.56, -0.12, 0.12, 0.823, 1.133],
      0.65: [3.8982, 1.0645, -0.82, -0.56, -0.16, 0.16, 0.697, 0.967], 0.86: [2.695, -0.5242, -0.291, -0.239, -0.16, 0.16, 0.241, 0.287],
    };
    for (const [u, [x, y, ...edges]] of Object.entries(ca)) {
      const p = at(CA, +u, 0), e = caEdges(+u);
      expect(p[0], `CA x at ${u}`).toBeCloseTo(x, 3); expect(p[1], `CA y at ${u}`).toBeCloseTo(y, 3);
      [e.alveus[0], e.alveus[1], e.so[1], e.sp[1], e.sr[1], e.slm[1]].forEach((v, i) => expect(v, `edge ${i} at ${u}`).toBeCloseTo(edges[i], 2));
    }
    for (const [u, x, y] of [[0, 2.7, 0.85], [0.25, -0.1554, 0.9297], [0.5, -2.0937, -0.1969], [0.75, -0.6015, -1.3968], [1, 2.4, -1.2]]) {
      const p = at(DG, u, 0); expect(p[0]).toBeCloseTo(x, 3); expect(p[1]).toBeCloseTo(y, 3);
    }
    expect(mlEnd(0.5)).toBeCloseTo(0.58, 3);
    expect(FIMBRIA).toEqual({ c: [4.7, 2.8], rx: 0.95, ry: 0.5, rot: 0.85 });
    expect(CA1_ANCHOR[0]).toBeCloseTo(-1.8784, 3); expect(CA1_ANCHOR[1]).toBeCloseTo(2.5955, 3);
    expect(CENTRE[0]).toBeCloseTo(-0.3088, 3); expect(CENTRE[1]).toBeCloseTo(-0.5451, 3);   // the solid's long axis passes where it did
  });

  // Walking along the surface of the section, just under it, from the underside of the parahippocampal gyrus to the dentate gyrus: in the
  // brain the sheet keeps one side to the pia, so only its pial layers (layer I, the molecular layers) are met on the way, never alveus
  // or white matter. The outline before step hr-3 fails it (the gyrus's pial side ran into the alveus of CA).
  it('the sheet keeps one side to the pia: from the gyrus to the dentate gyrus the surface never meets alveus or white matter', () => {
    const n = OUTLINE.length, k = {};
    let low = 0;
    OUTLINE.forEach((p, i) => { if (p[1] < OUTLINE[low][1]) low = i; });
    const inward = i => {
      const [ax, ay] = OUTLINE[(i + n - 1) % n], [bx, by] = OUTLINE[(i + 1) % n], [x, y] = OUTLINE[i];
      let nx = by - ay, ny = ax - bx; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (!insideOutline(x + nx * 0.07, y + ny * 0.07)) { nx = -nx; ny = -ny; }
      return [x + nx * 0.07, y + ny * 0.07];
    };
    const walk = dir => {
      const met = [];
      for (let j = 0; j < n; j++) {
        const kind = classify(...inward((low + dir * j + n * 2) % n), k).kind;
        met.push(kind);
        if (kind === KIND.ml) return { reached: true, met };
      }
      return { reached: false, met };
    };
    const ways = [walk(1), walk(-1)].filter(w => w.reached && !w.met.some(m => [KIND.alveus, KIND.white, KIND.phwm, KIND.so].includes(m)));
    expect(ways.length, 'a way along the surface to the dentate gyrus with only pial layers').toBeGreaterThan(0);
    expect(ways[0].met.length).toBeGreaterThan(40);
  });

  it('along the whole sheet beyond CA1 the pial layer lies on one side and the alveus or white matter on the other', () => {
    const k = {}, pia = [KIND.phI, KIND.sr, KIND.slm, KIND.fissure], deep = [KIND.alveus, KIND.white, KIND.phwm];
    let ok = 0, n = 0;
    for (let s = 0.5; s < SH_END - 0.8; s += 0.25) {
      const outer = classify(...shAt(s, shTop(s) - 0.1), k).kind, inner = classify(...shAt(s, s < SH_FIELDS.pre[0] - 1 ? -0.68 : shTop(s) - 2.05), k).kind;
      n++; if (pia.includes(outer) && deep.includes(inner)) ok++;
    }
    expect(ok / n).toBeGreaterThan(0.95);
  });

  it('the outline is one loop whose surfaces (ventricle side, dentate and sulcus, pial side) each run unbroken', () => {
    const runs = OUTLINE_ARC.filter((t, i) => t !== OUTLINE_ARC[(i + OUTLINE_ARC.length - 1) % OUTLINE_ARC.length]);
    expect(runs.sort()).toEqual(['alveus', 'dg', 'ph', 'sub']);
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
      subiculumToPre: [0.0, -4.5, 2.2, -2.0], preToEntorhinal: [2.4, -4.3, 4.2, -2.0], whiteUnderSubiculum: [-3.0, -5.0, -0.8, -3.6],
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

  // ----- the slice close up (step hr-2) -----
  it('highlights lie between the cells and the face, are light, and fade in from their edge', () => {
    const b = build(), overlays = [];
    b.root.traverse(o => { if (o.isMesh && o.material.transparent && o.material.depthWrite === false && o.material.envMapIntensity === 0) overlays.push(o); });
    expect(overlays.length).toBeGreaterThan(10);
    expect(overlays.filter(m => m.renderOrder < 0).length).toBeGreaterThanOrEqual(overlays.length - 1);
    expect(GLOW_MAX).toBeLessThanOrEqual(0.3);
    // every shape reaches nearly full tint inside and nothing at its edge
    for (const m of overlays) {
      const mask = softMask(m.geometry);
      expect(Math.max(...mask.data)).toBeGreaterThan(180);
      expect(mask.data[0]).toBe(0);
    }
    // a square of side 1 fades in from its edges to its middle
    const g = softMask(new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)))));
    for (let j = 0; j < g.height; j++) for (let i = 0; i < g.width; i++) {
      const x = g.x0 + (i + 0.5) * g.step, y = g.y0 + (j + 0.5) * g.step, edge = Math.min(x, 1 - x, y, 1 - y), v = g.data[j * g.width + i];
      if (edge <= 0) expect(v).toBe(0);
      if (edge > 0.2) expect(v).toBe(255);
      if (edge > 0.02 && edge < 0.05) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(128); }
    }
  }, 30000);

  it('no point of the natural cut face can burn out: the painted face, with the moist sheen screened over it at its strongest', () => {
    const d = paintSection('natural', 400).data;
    let worst = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      worst = Math.max(worst, Math.min(...[0, 1, 2].map(c => d[i + c] + (255 - d[i + c]) * SHEEN_MAX)));
    }
    expect(worst).toBeLessThan(250);
  }, 30000);

  // the mean of the sprite's red (how pale) and alpha in a ring of radius [r0, r1] of one shape of an atlas; y is up
  const ringMean = (data, shape, r0, r1, side = 0, mid = -0.08) => {
    const tx = shape % ATLAS, ty = Math.floor(shape / ATLAS), W = SPR * ATLAS;
    let v = 0, a = 0, n = 0;
    for (let j = 0; j < SPR; j++) for (let i = 0; i < SPR; i++) {
      const x = (i + 0.5) / SPR * 2 - 1, y = (j + 0.5) / SPR * 2 - 1, r = Math.hypot(x, y - mid);
      if (r < r0 || r >= r1 || (side && Math.sign(y) !== side)) continue;
      const o = ((ty * SPR + j) * W + tx * SPR + i) * 4;
      v += data[o] * data[o + 3]; a += data[o + 3]; n++;
    }
    return { pale: a ? v / a : 0, cover: a / n / 255 };
  };

  it('a stained cell has a body shape with a pale nucleus and a dark nucleolus, its apex towards the radiatum', () => {
    const pyr = cellSprite('pyr', 'cell-pyr'), cort = cellSprite('cort', 'cell-cort');
    for (let shape = 0; shape < 3; shape++) {
      const nucleus = ringMean(pyr, shape, 0.1, 0.18), cytoplasm = ringMean(pyr, shape, 0.3, 0.4);
      expect(nucleus.pale, `nucleus ${shape}`).toBeGreaterThan(cytoplasm.pale * 1.4);
      expect(ringMean(pyr, shape, 0, 0.05).pale, `nucleolus ${shape}`).toBeLessThan(nucleus.pale * 0.7);
      // more of the cell above the middle than below (the apical dendrite); the cortex cells' the other way (towards the pia)
      expect(ringMean(pyr, shape, 0.5, 1, 1).cover, `apex ${shape}`).toBeGreaterThan(ringMean(pyr, shape, 0.5, 1, -1).cover);
      expect(ringMean(cort, shape, 0.5, 1, -1, 0.08).cover, `cortex apex ${shape}`).toBeGreaterThan(ringMean(cort, shape, 0.5, 1, 1, 0.08).cover);
    }
    // the last shape lies out of the focal plane: fainter
    expect(ringMean(pyr, 3, 0, 0.3).cover).toBeLessThan(ringMean(pyr, 0, 0, 0.3).cover);
  });

  it('fibres are uneven and thin and fade towards both ends; their ends are not cut in one line', () => {
    const b = build();
    const fibre = [...b.root.children].flatMap(o => [o, ...o.children]).find(o => o.isMesh && o.geometry.attributes.aThick);
    expect(fibre).toBeTruthy();
    // one straight tube: rings of 5 vertices round the x axis
    const points = 91, sides = 4;
    const out = unevenFibres(new THREE.BufferGeometry(), { count: 1, points, sides });
    const radii = Array.from({ length: points }, (_, i) => out.attributes.aThick.array[i * 5]);
    const mid = radii.slice(30, 60);
    expect(radii[0]).toBeLessThan(Math.min(...mid) * 0.8);
    expect(Math.max(...mid) / Math.min(...mid)).toBeGreaterThan(1.4);
    expect(out.attributes.color.array[3]).toBeLessThan(0.2);
    expect(out.attributes.color.array[45 * 5 * 4 + 3]).toBeCloseTo(1, 5);
  });

  // step hr-4: the solid
  it('the head has its digitations side by side and running forwards, not rings: at one place along it, three swellings round it', () => {
    const across = a => Array.from({ length: 120 }, (_, i) => digitations(a, 4 + i * 0.1).d);
    for (const a of [6, 8]) {
      const d = across(a), peaks = d.filter((v, i) => i > 0 && i < d.length - 1 && v > d[i - 1] && v >= d[i + 1] && v > 0.3);
      expect(peaks.length, `a ${a}`).toBe(3);
      expect(Math.max(...peaks) / Math.min(...peaks)).toBeGreaterThan(1.2);   // of uneven size
    }
    expect(Math.max(...across(16).map(Math.abs))).toBe(0);   // the body has none
  });
  it('the dentate margin is a row of teeth 1.6 to 3 mm wide (haladaj-2019), none at the cut in the solid\'s own shape', () => {
    for (const t of TEETH) { const mm = (t.a1 - t.a0) * UNIT * 1000; expect(mm).toBeGreaterThan(1.6); expect(mm).toBeLessThan(3.1); }
    const b = (MARGIN_B[0] + MARGIN_B[1]) / 2, along = Array.from({ length: 160 }, (_, i) => teeth(14 + i * 0.1, b).d);
    const dips = along.filter((v, i) => i > 0 && i < along.length - 1 && v < along[i - 1] && v <= along[i + 1]);
    expect(dips.length).toBeGreaterThanOrEqual(6);
  });
  it('near the cut nothing is added: the solid\'s ring there is the section outline, and the vessels are inside the organ\'s length', () => {
    const o = organ(), r = o.sp.iCut;
    for (let i = 0; i < OUTLINE.length; i += 5) {
      const k = o.grid.idx(r, i) * 3;
      expect(Math.hypot(o.grid.pos[k] - OUTLINE[i][0], o.grid.pos[k + 1] - OUTLINE[i][1]), `point ${i}`).toBeLessThan(0.02);
    }
    const lines = fissureVessels(o);
    expect(lines.length).toBeGreaterThan(4);
    for (const l of lines) for (const v of l.points) expect(Number.isFinite(v.x + v.y + v.z)).toBe(true);
  });
  it('the fimbria is a flat band away from the cut, the section\'s oval at it', () => {
    const o = organ(), f = buildFimbria(o, new THREE.MeshBasicMaterial());
    const extents = (g, ring) => {   // the widest and the narrowest diameter of one ring of 29
      const pts = Array.from({ length: 28 }, (_, i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, ring * 29 + i));
      const d = Array.from({ length: 14 }, (_, i) => pts[i].distanceTo(pts[i + 14]));
      return [Math.max(...d), Math.min(...d)];
    };
    const [w0, t0] = extents(f.post.geometry, 0), [w1, t1] = extents(f.post.geometry, 50);
    expect(w0 / t0).toBeLessThan(2.3);
    expect(w1 / t1).toBeGreaterThan(3);
  });
  // step hr-5: the vessels as trees
  it('vessels are seeded trees: a branch starts on its parent, no wider than it; no two veins cross', () => {
    const lines = vesselLines(), mm = w => 2 * w * MM_PER_UNIT;
    expect(lines).toEqual(vesselLines());
    expect(lines.filter(l => l.parent === null).length).toBeLessThanOrEqual(12);   // the collecting vein and the pial trunks
    for (const [i, l] of lines.entries()) {
      for (const p of l.pts) {
        expect(mm(p[2]), `line ${i}`).toBeGreaterThan(0.038);
        expect(mm(p[2]), `line ${i}`).toBeLessThan(l.kind === 'vein' ? (l.role === 'collector' ? 0.5001 : 0.2001) : 0.5001);
        if (l.kind === 'artery' && l.level > 0 && l.role !== 'fissure') expect(mm(p[2]), `side branch ${i}`).toBeLessThan(0.1501);
      }
      if (l.parent === null) continue;
      const parent = lines[l.parent], q = parent.pts[l.at];
      expect(l.pts[0].slice(0, 2), `line ${i} starts on its parent`).toEqual(q.slice(0, 2));
      expect(l.pts[0][2], `line ${i}`).toBeLessThanOrEqual(q[2] + 1e-9);
    }
    // the trunks on the alveus: about a dozen, 0.1 to 0.2 mm, uneven steps apart, each forking
    const trunks = lines.filter(l => l.role === 'trunk');
    expect(trunks.length).toBeGreaterThanOrEqual(10); expect(trunks.length).toBeLessThanOrEqual(14);
    for (const t of trunks) {
      expect(mm(t.pts[0][2])).toBeGreaterThanOrEqual(0.099);
      expect(lines.filter(l => l.parent === lines.indexOf(t)).length).toBeGreaterThanOrEqual(2);
    }
    // the hippocampal arteries that feed the fissure: 0.3 to 0.6 mm where they arrive
    for (const f of lines.filter(l => l.role === 'feeder')) { expect(mm(f.pts.at(-1)[2])).toBeGreaterThan(0.3); expect(mm(f.pts.at(-1)[2])).toBeLessThan(0.6); }
    const veins = lines.filter(l => l.kind === 'vein');
    let crossings = 0;
    for (let i = 0; i < veins.length; i++) for (let j = i + 1; j < veins.length; j++) {
      for (let a = 0; a + 1 < veins[i].pts.length; a++) for (let b = 0; b + 1 < veins[j].pts.length; b++) {
        const [p, q, r, t] = [veins[i].pts[a], veins[i].pts[a + 1], veins[j].pts[b], veins[j].pts[b + 1]];
        if (Math.abs(p[0] - r[0]) > 2 || segmentGap(p, q, r, t) > 0) continue;
        if (![p, q].some(x => [r, t].some(y => Math.hypot(x[0] - y[0], x[1] - y[1]) < 1e-6))) crossings++;
      }
    }
    expect(crossings).toBe(0);
  }, 30000);
  it('the painted skin is seeded, and its two ends and the join round the outline do not show', () => {
    const a = paintSkin(64, 64);
    expect(a).toEqual(paintSkin(64, 64));
    for (const x of [1.3, 10, 20, 33]) {
      const p = skinTone(x, 0.001), q = skinTone(x, B_TOTAL - 0.001);
      for (let k = 0; k < 3; k++) expect(Math.abs(p[k] - q[k]), `join at ${x}`).toBeLessThan(0.02);
    }
    for (const x of [0.01, LENGTH - 0.01]) {
      const tones = Array.from({ length: 40 }, (_, i) => skinTone(x, i * B_TOTAL / 40)[0]);
      expect(Math.max(...tones) - Math.min(...tones), `the tip at ${x}`).toBeLessThan(0.03);
    }
    expect(B_TOTAL).toBeGreaterThan(40); expect(LENGTH).toBeGreaterThan(A_CUT);
  });
});
