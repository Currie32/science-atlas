// The cell membrane as a level package (step perf-7, plans/performance/perf-7-membrane-ampa-packages.md): the package is
// reproducible and fresh, holds the generator's geometry and random draws, and the built scene has the meshes, parts, place and
// motion that the level had when it was built in the page (__snapshots__/membrane.json: recorded from that code, at five times of the
// loop, for a few instances of every set).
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
import GRAPH from '../../../../knowledge/parts/membrane.json';
import { resolveCite } from '../../../../knowledge/index.js';
import { meshError, gridStep, reachedBy, GENERATORS } from '../packageChecks.js';
import { motionAt, motionDiff, coloursOf, shapeOf, descriptorOf } from '../motionChecks.js';
import { sources, meshSources, T } from './bake.js';

await loadLevelsForNode();
const want = JSON.parse(readFileSync(new URL('./__snapshots__/membrane.json', import.meta.url), 'utf8'));
const place = registry.get('membrane');
const inflate = bytes => new Uint8Array(inflateRawSync(bytes));
let first, second, decoded, S;
beforeAll(async () => {
  first = await bakeLevel('membrane');
  second = await bakeLevel('membrane');
  decoded = await decodeData(first.manifest, first.data, { inflate, decoder: MeshoptDecoder });
  S = sources();
}, 120000);

describe('the cell membrane bake', () => {
  it('is reproducible: two bakes give the same bytes and the same hash', () => {
    expect(second.hash).toBe(first.hash);
    expect(second.manifestText).toBe(first.manifestText);
    expect(Buffer.from(second.data).equals(Buffer.from(first.data))).toBe(true);
  });

  it('is fresh (levels.json holds what a bake gives now: npm run bake:levels) and under 250 KB', () => {
    expect(LEVELS.levels.membrane).toEqual(JSON.parse(JSON.stringify(indexEntry(first))));
    expect(first.data.length + first.manifestText.length).toBeLessThan(250 * 1024);
  });

  it('the input hash covers the generators and the files it needs', () => {
    const files = inputFiles('membrane').map(f => f.replace(/^.*\/src\//, 'src/'));
    for (const f of ['src/lib/explorer/kit/proteins.js', 'src/lib/explorer/kit/lipids.js', 'src/lib/explorer/places/synapseAnchors.js', 'src/knowledge/parts/membrane.json']) expect(files, f).toContain(f);
  });

  it('every mesh is the generator\'s: the same triangles in the same order, each corner within the format\'s rounding, the same colours', () => {
    const G = meshSources();
    expect(first.manifest.meshes.map(m => m.name)).toEqual(Object.keys(G));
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

  it('the arrays hold the draws the page made, and the whole numbers of cycles come back exact (the loop has no seam only then)', () => {
    const a = name => decoded[first.manifest.arrays[name]];
    const sites = a('sites'), water = a('water');
    expect(sites.length).toBe(S.sites.length * 12);
    S.sites.forEach((s, i) => {
      const row = sites.subarray(i * 12, i * 12 + 12);
      expect([row[2], first.manifest.extra.lipids[row[3]], row[9], row[10]], `site ${i}`).toEqual([s.leaf, s.type, s.kj, s.kt]);
      [s.x, s.z, undefined, undefined, s.psi, ...s.ph, undefined, undefined, s.calm].forEach((v, k) => { if (v !== undefined) expect(Math.abs(row[k] - v), `site ${i} ${k}`).toBeLessThan(1e-3); });
    });
    expect(water.length).toBe(S.water.length * 12);
    S.water.forEach((w, i) => expect([...water.subarray(i * 12 + 6, i * 12 + 10)], `water ${i}`).toEqual([...w.k, w.kr]));
    expect([...a('glyco')]).toEqual(S.glyco.map(s => s.k));
    expect(first.manifest.extra.flip).toBe(S.flip.k);
    expect(a('protGly').length).toBe(S.protGly.length * 7);
  });

  it('the parts are in the click order, with the text, sources and standard ids of parts/membrane.json', () => {
    expect(first.manifest.parts.map(p => p.id)).toEqual(GRAPH.parts.map(n => n.id));
    for (const p of first.manifest.parts) {
      const n = GRAPH.parts.find(x => x.id === p.id);
      expect([p.name, p.text, p.body ?? null, p.xrefs, p.sources.map(s => s.id)], p.id).toEqual([n.name, n.text, n.body ?? null, n.xrefs, n.sources]);
    }
  });
});

describe('the cell membrane: the built level is the one that was built in the page', () => {
  const build = () => place.build();

  it('has the same place: texts, legend, regions, camera, limits, bounds, anchor and steps', () => {
    expect(descriptorOf(place)).toEqual(want.place);
  });

  it('has the same meshes in the same order (triangles, materials, places, instances) and the same parts, texts word for word', () => {
    const b = build();
    expect(shapeOf(b)).toEqual(want.shape);
    const parts = b.parts.map(x => ({ id: x.id, name: x.name, body: x.body || null, text: x.text, sources: x.sources.map(resolveCite), objects: x.objects.length, anchorOk: !!x.anchorOk, anchorPenalty: !!x.anchorPenalty }));
    expect(parts).toEqual(want.parts);
  });

  it('moves the same: the matrices of every moving set at five times of the loop, within the format\'s rounding', () => {
    const b = build();
    want.times.forEach((t, i) => expect(motionDiff(motionAt(b, t), want.motion[i]), `t = ${t}`).toBeLessThan(5e-4));
    expect(motionDiff(motionAt(b, 0), want.motion[0]), 't = 0 again, after the others').toBeLessThan(5e-4);
    expect(motionDiff(motionAt(b, T), want.motion[0]), 't = the loop\'s length').toBeLessThan(5e-4);
  });

  it('has the same head tints', () => {
    const got = coloursOf(build());
    expect(got.map(c => c.length)).toEqual(want.colours.map(c => c.length));
    got.forEach((c, i) => c.forEach((v, j) => expect(Math.abs(v - want.colours[i][j])).toBeLessThan(1e-4)));
  });

  it('the runtime reaches no generator', () => {
    const reached = reachedBy('levels/membrane/runtime.js');
    expect(reached).toContain('kit/pastel.js');
    for (const g of [...GENERATORS, 'kit/blobs.js', 'kit/proteins.js', 'kit/lipids.js', 'kit/ampaParts.js']) expect(reached, g).not.toContain(g);
  });
});
