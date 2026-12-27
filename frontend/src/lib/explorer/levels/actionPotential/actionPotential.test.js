// "Action potential" as a level package (step perf-11, plans/performance/perf-11-action-potential-package.md): the package is
// reproducible and fresh, holds the generator's geometry, random draws and the Hodgkin-Huxley cable without loss, and the built
// scene has the meshes, parts, place, motion, voltage colours, live labels and trace panel that the level had when it was built in
// the page (__snapshots__/actionPotential.json: recorded from that code, at five moments of the timeline, sample.js).
import { describe, it, expect, beforeAll } from 'vitest';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as registry from '../../registry.js';
import { detail } from '../../engine/detail.js';
import { bakeLevel, indexEntry, inputFiles } from '../bake.js';
import { decodeData } from '../format.js';
import { loadLevelsForNode } from '../node.js';
import LEVELS from '../levels.json';
import GRAPH from '../../../../knowledge/parts/actionPotential.json';
import { resolveCite } from '../../../../knowledge/index.js';
import { meshError, gridStep, reachedBy, GENERATORS } from '../packageChecks.js';
import { shapeOf, descriptorOf } from '../motionChecks.js';
import { cachedCable } from '../../models/hh.js';
import { liveAt, traces } from '../../../../components/explorer/model/live.js';
import { axonModel, unpackCable, apModel, blockAt, naGate, naBall, kGate, CABLE_FIELDS, XL } from './model.js';
import { CABLE, N_COL, HEAD_BANDS, meshSources, sources, cable, packCable, placesKept } from './bake.js';
import { sample, panelSample, liveSample, TIMES } from './sample.js';

await loadLevelsForNode();
const want = JSON.parse(readFileSync(new URL('./__snapshots__/actionPotential.json', import.meta.url), 'utf8'));
const place = registry.get('actionPotential');
const inflate = bytes => new Uint8Array(inflateRawSync(bytes));
let first, second, decoded, S, C;
beforeAll(async () => {
  first = await bakeLevel('actionPotential');
  second = await bakeLevel('actionPotential');
  decoded = await decodeData(first.manifest, first.data, { inflate, decoder: MeshoptDecoder });
  S = sources();
  C = cable();
}, 120000);

// the bytes of a "texture" of the package
const bytes = name => decoded[first.manifest.textures.find(t => t.name === name).buffer];
// the largest difference between two equally shaped structures of numbers, strings and nulls (strings and nulls must be equal)
function worst(a, b, path = '') {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b);
  if (a === null || b === null || typeof a !== 'object') { expect(b, path).toEqual(a); return 0; }
  expect(Object.keys(b), path).toEqual(Object.keys(a));
  return Object.keys(a).reduce((w, k) => Math.max(w, worst(a[k], b[k], `${path}.${k}`)), 0);
}

describe('the action potential bake', () => {
  it('is reproducible: two bakes give the same bytes and the same hash', () => {
    expect(second.hash).toBe(first.hash);
    expect(second.manifestText).toBe(first.manifestText);
    expect(Buffer.from(second.data).equals(Buffer.from(first.data))).toBe(true);
  });

  it('is fresh (levels.json holds what a bake gives now: npm run bake:levels) and under 500 KB', () => {
    expect(LEVELS.levels.actionPotential).toEqual(JSON.parse(JSON.stringify(indexEntry(first))));
    expect(first.data.length + first.manifestText.length).toBeLessThan(500 * 1024);
  });

  it('the input hash covers the generators and the files it needs', () => {
    const files = inputFiles('actionPotential').map(f => f.replace(/^.*\/src\//, 'src/'));
    for (const f of ['src/lib/explorer/kit/proteins.js', 'src/lib/explorer/kit/blobs.js', 'src/lib/explorer/models/hh.js', 'src/lib/explorer/levels/actionPotential/model.js',
      'src/lib/explorer/places/layout.js', 'src/knowledge/parts/actionPotential.json', 'src/knowledge/steps/actionPotential.json']) expect(files, f).toContain(f);
  });

  it('every mesh is the generator\'s: the same triangles in the same order, the same colours, within the format\'s rounding', () => {
    const G = meshSources();
    expect(first.manifest.meshes.map(m => m.name)).toEqual(Object.keys(G));
    for (const rec of first.manifest.meshes) {
      const g = G[rec.name];
      const src = { position: g.attributes.position.array, normal: g.attributes.normal.array, index: g.index && g.index.array };
      expect(meshError(src, decoded[rec.attributes.position], decoded[rec.attributes.normal], decoded[rec.index], gridStep(first.manifest, rec.attributes.position)).worst, rec.name).toBeLessThanOrEqual(1);
      expect(!!rec.attributes.color, rec.name).toBe(!!g.attributes.color);
      if (!rec.attributes.color) continue;
      const col = decoded[rec.attributes.color], idx = decoded[rec.index], from = g.attributes.color.array;
      let off = 0;
      // the index codec may start a triangle at another corner: compare the sum of each triangle's corner colours
      for (let t = 0; t < idx.length; t += 3) for (let c = 0; c < 3; c++) {
        const d = [0, 1, 2].reduce((n, k) => n + col[idx[t + k] * 3 + c] - from[(src.index ? src.index[t + k] : t + k) * 3 + c], 0) / 3;
        off = Math.max(off, Math.abs(d));
      }
      expect(off, `${rec.name}.colour`).toBeLessThan(1 / 1000);
    }
  }, 120000);

  it('every vertex of a head band keeps its column after welding (the voltage colours are written by column)', () => {
    for (const id of HEAD_BANDS) {
      const rec = first.manifest.meshes.find(m => m.name === `band-${id}`), pos = decoded[rec.attributes.position], col = decoded[first.manifest.arrays[`col-${id}`]];
      expect(col.length).toBe(pos.length / 3);
      for (let v = 0; v < col.length; v++) expect(col[v], `${id} ${v}`).toBe(Math.round((pos[v * 3] + XL) / (2 * XL) * N_COL));
      expect(new Set(col).size).toBe(N_COL + 1);
    }
  });

  it('holds the channels\' places, rolls and fixed draws exactly, in the order the page drew them', () => {
    const b = bytes('channels'), rows = new Float64Array(b.buffer, b.byteOffset, b.byteLength / 8);
    const all = [...S.nas, ...S.ks, ...S.pumps];
    expect(rows.length).toBe(all.length * 5);
    all.forEach((c, i) => expect([...rows.subarray(i * 5, i * 5 + 5)], `channel ${i}`).toEqual([c.x, c.a, c.roll, c.u1 ?? 0, c.u2 ?? 0]));
    expect(first.manifest.extra.counts).toEqual({ na: 320, k: 110, pump: 26 });
  });

  it('holds the cable without loss: every voltage and gate of the places kept, bit for bit', () => {
    const res = cachedCable(CABLE), { first: f0, places } = placesKept(), meta = first.manifest.extra.cable;
    expect([meta.first, meta.places, meta.nt, meta.nx]).toEqual([f0, places, res.nt, res.nx]);
    expect([f0, f0 + places - 1]).toEqual([24, 125]);   // the window 250 to 1250 um of the 1500 um cable, and one place beyond
    const fields = unpackCable(bytes('cable'), places, res.nt);
    for (const name of CABLE_FIELDS) {
      let bad = 0;
      for (let it = 0; it < res.nt; it++) for (let p = 0; p < places; p++) if (!Object.is(fields[name][it * places + p], res[name][it * res.nx + f0 + p])) bad++;
      expect(bad, name).toBe(0);
    }
    expect(packCable(res, f0, places)).toEqual(bytes('cable'));
  });

  it('the package\'s model is the whole cable\'s: the same times, events, traces and open or shut draws of every channel at 100 moments', () => {
    const res = cachedCable(CABLE), meta = first.manifest.extra.cable;
    const P = axonModel(meta, unpackCable(bytes('cable'), meta.places, meta.nt));
    const W = axonModel({ ...meta, places: res.nx, first: 0 }, res);
    expect([...P.res.t]).toEqual([...res.t]);
    expect(P.traces).toEqual(W.traces);
    const all = [...S.nas, ...S.ks], at = M => all.map(c => ({ ...c, L: M.loc(c.x) }));
    const cp = at(P), cw = at(W);
    let checked = 0, differ = 0;
    for (let i = 0; i < 100; i++) {
      const tl = 27.4 * i / 100;
      expect(P.msAt(tl)).toBe(W.msAt(tl));
      const Bp = blockAt(P, tl), Bw = blockAt(W, tl);
      cp.forEach((c, k) => {
        const d = cw[k];
        const a = c.id < 10000 ? [naGate(P, c, Bp), naBall(P, c, Bp)] : [kGate(P, c, Bp)];
        const b = d.id < 10000 ? [naGate(W, d, Bw), naBall(W, d, Bw)] : [kGate(W, d, Bw)];
        a.forEach((v, j) => { checked++; if (v !== b[j]) differ++; });
      });
    }
    expect(checked).toBe(100 * (320 * 2 + 110));
    expect(differ).toBe(0);
  });

  it('the parts are in the click order, with the text, sources and standard ids of parts/actionPotential.json', () => {
    expect(first.manifest.parts.map(p => p.id)).toEqual(GRAPH.parts.map(n => n.id));
    for (const p of first.manifest.parts) {
      const n = GRAPH.parts.find(x => x.id === p.id);
      expect([p.name, p.text, p.body ?? null, p.xrefs, p.sources.map(s => s.id)], p.id).toEqual([n.name, n.text, n.body ?? null, n.xrefs, n.sources]);
    }
  });
});

describe('the action potential: the built level is the one that was built in the page', () => {
  const build = () => place.build();

  it('has the same place: texts, legend, regions, camera, limits, bounds, anchor, steps and the two close-ups', () => {
    expect(descriptorOf(place)).toEqual(want.place);
    expect(place.timeline.steps[2].focusOn[0].at).toEqual(want.place.timeline.steps[2].focusOn[0].at);
  });

  it('has the same meshes in the same order (triangles, materials, places, instances) and the same parts, texts word for word', () => {
    const b = build();
    expect(shapeOf(b)).toEqual(want.shape);
    const parts = b.parts.map(x => ({ id: x.id, name: x.name, body: x.body || null, text: x.text, sources: x.sources.map(resolveCite), objects: x.objects.length, noFade: !!x.noFade, anchorOk: !!x.anchorOk, anchorPenalty: !!x.anchorPenalty, anchorMinScale: x.anchorMinScale ?? null }));
    expect(parts).toEqual(want.parts);
    b.dispose();
  });

  it('moves the same at five moments: channel frames, every moving set, every channel colour, the voltage colours and the live labels', () => {
    const b = build(), got = JSON.parse(JSON.stringify(sample(b, TIMES)));
    expect(got.frames.length).toBe(want.frames.length);
    expect(worst(want.frames, got.frames)).toBeLessThan(5e-4);
    expect(got.moving.map(m => m.sets.map(s => [s.id, s.shown, s.pick, s.colours]))).toEqual(want.moving.map(m => m.sets.map(s => [s.id, s.shown, s.pick, s.colours])));
    got.moving.forEach((m, i) => {
      expect(worst(want.moving[i].sets.map(s => s.matrices), m.sets.map(s => s.matrices)), `matrices at ${TIMES[i]}`).toBeLessThan(5e-4);
      expect(worst(want.moving[i].heads, m.heads), `voltage colours at ${TIMES[i]}`).toBe(0);
      expect(worst(want.moving[i].marks, m.marks), `live labels at ${TIMES[i]}`).toBeLessThan(5e-4);
    });
    b.dispose();
  });

  it('has the same trace panel', () => {
    const b = build();
    expect(worst(want.panel, JSON.parse(JSON.stringify(panelSample(b))))).toBeLessThan(1e-4);
    b.dispose();
  });

  it('a second build shares the package\'s geometry but has its own head colours, and neither writes the package', async () => {
    const a = build(), c = build();
    const bandOf = b => b.parts.find(p => p.id === 'bilayer').objects[0].geometry.attributes;
    expect(bandOf(a).position.array).toBe(bandOf(c).position.array);
    expect(bandOf(a).color.array).not.toBe(bandOf(c).color.array);
    const before = Buffer.from(bandOf(a).position.array.buffer).toString('base64');
    a.update(9, 0, null);
    expect(Buffer.from(bandOf(a).position.array.buffer).toString('base64')).toBe(before);
    a.dispose(); c.dispose();
  });

  it('"How the model works" reads the same numbers at the electrode (within 0.01 mV), and rests without a built level', () => {
    const b = build();
    expect(apModel()).toBeTruthy();
    const got = liveSample(liveAt);
    got.forEach((g, i) => {
      expect(Math.abs(g.V - want.live[i].V), `V at ${i}`).toBeLessThan(0.01);
      for (const k of ['m', 'h', 'n']) expect(Math.abs(g[k] - want.live[i][k]), `${k} at ${i}`).toBeLessThan(1e-4);
      expect(worst(want.live[i], g), `all at ${i}`).toBeLessThan(1e-4);
    });
    expect(traces().V.length).toBe(241);
    b.dispose();
    expect(apModel()).toBeNull();
    const rest = liveAt(8);
    expect(rest.V).toBeCloseTo(-65, 1);
    expect(rest.cap).toBe(0);
    expect(traces().V).toEqual([]);
  });

  it('keeps its detail groups while built, and drops them on dispose', () => {
    const b = build();
    const names = b.lodGroups.map(g => g.name);
    expect(names.length).toBe(6);
    for (const n of names) expect(detail.stats().groups.map(x => x.name)).toContain(n);
    b.dispose();
    for (const n of names) expect(detail.stats().groups.map(x => x.name)).not.toContain(n);
  });

  it('the runtime reaches no generator and draws no random number', () => {
    const reached = reachedBy('levels/actionPotential/runtime.js');
    expect(reached).toContain('kit/pastel.js');
    for (const g of [...GENERATORS, 'kit/blobs.js', 'kit/proteins.js']) expect(reached, g).not.toContain(g);
  });
});
