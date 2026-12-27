// The synapse as a level package (step perf-10, plans/performance/perf-10-synapse-package.md): the package is reproducible and
// fresh, holds the generator's geometry and random draws in both layers, and the built scene has the meshes, parts, place and
// motion that the level had when it was built in the page (__snapshots__/synapse.json: recorded from that code, at seven times of
// the loop, for a few instances of every set).
import { describe, it, expect, beforeAll } from 'vitest';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as registry from '../../registry.js';
import { bakeLevel, indexEntry, inputFiles } from '../bake.js';
import { decodeData } from '../format.js';
import { loadLevelsForNode } from '../node.js';
import LEVELS from '../levels.json';
import GRAPH from '../../../../knowledge/parts/synapse.json';
import { meshError, gridStep, reachedBy, GENERATORS } from '../packageChecks.js';
import { TIMES, momentAt, partsOf, descriptor, layerSample, coloursAt, sampleDiff } from './sample.js';
import { layer, proteinGeos, eaatMatrices, heroSpots } from './bake.js';
import './register.js';

await loadLevelsForNode();
const want = JSON.parse(readFileSync(new URL('./__snapshots__/synapse.json', import.meta.url), 'utf8'));
const place = registry.get('synapse');
const inflate = bytes => new Uint8Array(inflateRawSync(bytes));
const LAYERS = { healthy: null, alzheimers: 'alzheimers' };
const build = name => place.build({ layer: LAYERS[name] });
let first, second, decoded, H, A;
beforeAll(async () => {
  first = await bakeLevel('synapse');
  second = await bakeLevel('synapse');
  decoded = await decodeData(first.manifest, first.data, { inflate, decoder: MeshoptDecoder });
  H = layer(false); A = layer(true);
}, 120000);

describe('the synapse bake', () => {
  it('is reproducible: two bakes give the same bytes and the same hash', () => {
    expect(second.hash).toBe(first.hash);
    expect(second.manifestText).toBe(first.manifestText);
    expect(Buffer.from(second.data).equals(Buffer.from(first.data))).toBe(true);
  });

  it('is fresh (levels.json holds what a bake gives now: npm run bake:levels) and under 1.3 MB with its manifest', () => {
    expect(LEVELS.levels.synapse).toEqual(JSON.parse(JSON.stringify(indexEntry(first))));
    expect(first.data.length + first.manifestText.length).toBeLessThan(1.3 * 1024 * 1024);
  });

  it('the input hash covers the generators and the files it needs', () => {
    const files = inputFiles('synapse').map(f => f.replace(/^.*\/src\//, 'src/'));
    for (const f of ['src/lib/explorer/kit/proteins.js', 'src/lib/explorer/kit/membrane.js', 'src/lib/explorer/levels/synapse/motion.js', 'src/lib/explorer/places/synapseAnchors.js', 'src/knowledge/parts/synapse.json']) expect(files, f).toContain(f);
  });

  it('every mesh is the generator\'s: the same triangles in the same order, each corner within the format\'s rounding, the same colours', () => {
    const G = { ...H.geos, ...Object.fromEntries(['spine-outer', 'spine-inner', 'spine-rim', 'actin'].map(n => [`${n}:ad`, A.geos[n]])), ...proteinGeos() };
    expect(first.manifest.meshes.map(m => m.name).sort()).toEqual(Object.keys(G).sort());
    for (const rec of first.manifest.meshes) {
      const g = G[rec.name];
      const src = { position: g.attributes.position.array, normal: g.attributes.normal.array, index: g.index && g.index.array };
      const idx = decoded[rec.index];
      expect(meshError(src, decoded[rec.attributes.position], decoded[rec.attributes.normal], idx, gridStep(first.manifest, rec.attributes.position)).worst, rec.name).toBeLessThanOrEqual(1);
      if (!g.attributes.color) { expect(rec.attributes.color).toBeUndefined(); continue; }
      const C = decoded[rec.attributes.color], c = g.attributes.color.array;
      const P = decoded[rec.attributes.position], p = g.attributes.position.array;
      let worst = 0;
      for (let t = 0; t < idx.length / 3; t++) {
        // the codec may start a triangle at another corner: the turn whose corners lie nearest the generator's
        const corner = (k, r) => idx[t * 3 + (k + r) % 3], was = k => (src.index ? src.index[t * 3 + k] : t * 3 + k);
        const off = r => [0, 1, 2].reduce((m, k) => m + [0, 1, 2].reduce((d, a) => d + Math.abs(P[corner(k, r) * 3 + a] - p[was(k) * 3 + a]), 0), 0);
        const turn = [0, 1, 2].reduce((best, r) => (off(r) < off(best) ? r : best), 0);
        for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) worst = Math.max(worst, Math.abs(C[corner(k, turn) * 3 + a] - c[was(k) * 3 + a]));
      }
      expect(worst, rec.name).toBeLessThan(1 / 1000);
    }
  }, 120000);

  it('the arrays and lists hold the random draws the page made, in both layers', () => {
    const a = name => decoded[first.manifest.arrays[name]], E = first.manifest.extra;
    for (const [sfx, L, D] of [['', H, E.healthy], [':ad', A, E.alzheimers]]) {
      for (const [name, list] of [['vesicles', L.data.ves], ['dots', L.data.dots], ['cleft', L.data.cleftPos]]) {
        const got = a(name + sfx), flat = list.flat();
        expect(got.length, name + sfx).toBe(flat.length);
        expect(Math.max(...flat.map((v, i) => Math.abs(got[i] - v))), name + sfx).toBeLessThan(1e-4);
      }
      expect(D.abBase, 'amyloid' + sfx).toEqual(L.data.abBase);
      expect(D.naIons).toEqual(L.data.naIons);
      expect(D.glu).toEqual(JSON.parse(JSON.stringify(L.data.glu)));
    }
    const m = eaatMatrices(H.data.eaatSites);
    expect(Math.max(...m.map((v, i) => Math.abs(a('eaat')[i] - v)))).toBeLessThan(1e-4);
  });

  it('puts the close-ups that follow particles where the old build put them', () => {
    const got = heroSpots(H.data);
    const was = Object.fromEntries(want.place.timeline.steps.filter(s => typeof s.focusOn[0] === 'object').map(s => [s.id, s.focusOn[0]]));
    expect([got.fuse, got.na, got.mg, got.ves]).toEqual([was.fuse, was.depol, was['mg-out'], was.recycle]);
  });

  it('the parts are in the click order, with the text, sources and standard ids of parts/synapse.json', () => {
    expect(first.manifest.parts.map(p => p.id)).toEqual(GRAPH.parts.map(n => n.id));
    for (const p of first.manifest.parts) {
      const n = GRAPH.parts.find(x => x.id === p.id);
      expect([p.name, p.text, p.body ?? null, p.xrefs, p.sources.map(s => s.id)], p.id).toEqual([n.name, n.text, n.body ?? null, n.xrefs, n.sources]);
      expect([first.manifest.extra.ad.name[p.id], first.manifest.extra.ad.text[p.id]], p.id).toEqual([n.adName, n.adText]);
    }
  });
});

describe('the synapse: the built level is the one that was built in the page', () => {
  it('has the same place: texts, legend, regions, camera, limits, bounds, anchor, layers and steps', () => {
    expect(JSON.parse(JSON.stringify(descriptor(place)))).toEqual(want.place);
  });

  it.each(Object.keys(LAYERS))('%s: the same meshes in the same order and the same parts, texts word for word', name => {
    const b = build(name), w = want[name];
    // the one difference from the old build: the healthy spine was called "Dendritic dendritic spine", a fault
    const fixed = list => list.map(p => (p.name === 'Dendritic dendritic spine' ? { ...p, name: 'Dendritic spine' } : p));
    expect(layerSample(b).shape).toEqual({ ...w.shape, parts: fixed(w.shape.parts) });
    expect(partsOf(b)).toEqual(fixed(w.parts));
    b.dispose();
  });

  it.each(Object.keys(LAYERS))('%s: moves the same: every mesh at seven times of the loop, within the format\'s rounding', name => {
    const b = build(name), w = want[name];
    expect(want.times).toEqual(TIMES);
    TIMES.forEach((t, i) => expect(sampleDiff(momentAt(b, t), w.motion[i]), `t = ${t}`).toBeLessThan(5e-4));
    TIMES.forEach((t, i) => expect(sampleDiff(coloursAt(b, t), w.colours[i]), `colours at t = ${t}`).toBeLessThan(5e-4));
    expect(sampleDiff(momentAt(b, 0), w.motion[0]), 't = 0 again, after the others').toBeLessThan(5e-4);
    b.dispose();
  });

  it.each(Object.keys(LAYERS))('%s: the loop has no seam: update(0) equals update(12)', name => {
    const b = build(name);
    expect(sampleDiff(momentAt(b, 0), momentAt(b, place.timeline.duration))).toBeLessThan(2e-4);
    b.dispose();
  });

  it('the runtime and the shared motion reach no generator', () => {
    for (const entry of ['levels/synapse/runtime.js', 'levels/synapse/motion.js']) {
      const reached = reachedBy(entry);
      for (const g of [...GENERATORS, 'kit/blobs.js', 'kit/proteins.js']) expect(reached, `${entry} -> ${g}`).not.toContain(g);
    }
    expect(reachedBy('levels/synapse/motion.js').filter(f => f.startsWith('engine/'))).toEqual([]);
  });
});
