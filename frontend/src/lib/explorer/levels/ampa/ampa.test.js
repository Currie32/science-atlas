// The AMPA receptor as a level package (step perf-7, plans/performance/perf-7-membrane-ampa-packages.md): the package is
// reproducible and fresh, holds the generator's geometry (both forms of every receptor part) and random draws, and the built scene
// has the meshes, parts, place, motion and detail switching that the level had when it was built in the page
// (__snapshots__/ampa.json: recorded from that code, at five times of the loop, for a few instances of every set).
import { describe, it, expect, beforeAll } from 'vitest';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as registry from '../../registry.js';
import { detail, evaluate } from '../../engine/detail.js';
import { FOV } from '../../transition.js';
import { bakeLevel, indexEntry, inputFiles } from '../bake.js';
import { decodeData } from '../format.js';
import { loadLevelsForNode } from '../node.js';
import LEVELS from '../levels.json';
import GRAPH from '../../../../knowledge/parts/ampa.json';
import { resolveCite } from '../../../../knowledge/index.js';
import { meshError, gridStep, reachedBy, GENERATORS } from '../packageChecks.js';
import { motionAt, motionDiff, coloursOf, shapeOf, descriptorOf } from '../motionChecks.js';
import { AMPA_PARTS } from '../../kit/ampaParts.js';
import { AMPA_T } from '../../models/ampa.js';
import { sources, meshSources } from './bake.js';

await loadLevelsForNode();
const want = JSON.parse(readFileSync(new URL('./__snapshots__/ampa.json', import.meta.url), 'utf8'));
const place = registry.get('ampa');
const inflate = bytes => new Uint8Array(inflateRawSync(bytes));
let first, second, decoded, S;
beforeAll(async () => {
  first = await bakeLevel('ampa');
  second = await bakeLevel('ampa');
  decoded = await decodeData(first.manifest, first.data, { inflate, decoder: MeshoptDecoder });
  S = sources();
}, 120000);

describe('the AMPA receptor bake', () => {
  it('is reproducible: two bakes give the same bytes and the same hash', () => {
    expect(second.hash).toBe(first.hash);
    expect(second.manifestText).toBe(first.manifestText);
    expect(Buffer.from(second.data).equals(Buffer.from(first.data))).toBe(true);
  });

  it('is fresh (levels.json holds what a bake gives now: npm run bake:levels) and under 120 KB', () => {
    expect(LEVELS.levels.ampa).toEqual(JSON.parse(JSON.stringify(indexEntry(first))));
    expect(first.data.length + first.manifestText.length).toBeLessThan(120 * 1024);
  });

  it('the input hash covers the generators and the files it needs', () => {
    const files = inputFiles('ampa').map(f => f.replace(/^.*\/src\//, 'src/'));
    for (const f of ['src/lib/explorer/kit/ampaParts.js', 'src/lib/explorer/kit/lipids.js', 'src/lib/explorer/kit/blobs.js', 'src/lib/explorer/places/synapseAnchors.js', 'src/knowledge/parts/ampa.json']) expect(files, f).toContain(f);
  });

  it('every mesh is the generator\'s, both forms of every receptor part: the same triangles in the same order, within the format\'s rounding', () => {
    const G = meshSources();
    expect(first.manifest.meshes.map(m => m.name)).toEqual(Object.keys(G));
    for (const n of AMPA_PARTS) for (const lod of ['lo', 'hi']) expect(Object.keys(G)).toContain(`${n}.${lod}`);
    for (const rec of first.manifest.meshes) {
      const g = G[rec.name];
      const src = { position: g.attributes.position.array, normal: g.attributes.normal.array, index: g.index && g.index.array };
      expect(meshError(src, decoded[rec.attributes.position], decoded[rec.attributes.normal], decoded[rec.index], gridStep(first.manifest, rec.attributes.position)).worst, rec.name).toBeLessThanOrEqual(1);
      expect(!!rec.attributes.color, rec.name).toBe(!!g.attributes.color);
    }
  }, 120000);

  it('the array holds the draws the page made, and the whole numbers of cycles come back exact (the loop has no seam only then)', () => {
    const sites = decoded[first.manifest.arrays.sites];
    expect(sites.length).toBe(S.sites.length * 12);
    S.sites.forEach((s, i) => {
      const row = sites.subarray(i * 12, i * 12 + 12);
      expect([row[2], first.manifest.extra.lipids[row[3]], row[9], row[10]], `site ${i}`).toEqual([s.leaf, s.type, s.kj, s.kt]);
      [s.x, s.z, undefined, undefined, s.psi, ...s.ph, undefined, undefined, s.calm].forEach((v, k) => { if (v !== undefined) expect(Math.abs(row[k] - v), `site ${i} ${k}`).toBeLessThan(1e-3); });
    });
  });

  it('the parts are in the click order, with the text, sources and standard ids of parts/ampa.json', () => {
    expect(first.manifest.parts.map(p => p.id)).toEqual(GRAPH.parts.map(n => n.id));
    for (const p of first.manifest.parts) {
      const n = GRAPH.parts.find(x => x.id === p.id);
      expect([p.name, p.text, p.body ?? null, p.xrefs, p.sources.map(s => s.id)], p.id).toEqual([n.name, n.text, n.body ?? null, n.xrefs, n.sources]);
    }
  });
});

describe('the AMPA receptor: the built level is the one that was built in the page', () => {
  const build = () => place.build();

  it('has the same place: texts, legend, regions, camera, limits, bounds, anchor and steps', () => {
    expect(descriptorOf(place)).toEqual(want.place);
  });

  it('has the same meshes in the same order (triangles, materials, places, instances) and the same parts, texts word for word', () => {
    const b = build();
    expect(shapeOf(b)).toEqual(want.shape);
    const parts = b.parts.map(x => ({ id: x.id, name: x.name, body: x.body || null, text: x.text, sources: x.sources.map(resolveCite), objects: x.objects.length, anchorOk: !!x.anchorOk, anchorPenalty: !!x.anchorPenalty }));
    expect(parts).toEqual(want.parts);
    b.dispose();
  });

  it('moves the same: matrices of every moving set and the linkers\' tubes at five times of the loop, within the format\'s rounding', () => {
    const b = build();
    want.times.forEach((t, i) => expect(motionDiff(motionAt(b, t), want.motion[i]), `t = ${t}`).toBeLessThan(5e-4));
    expect(motionDiff(motionAt(b, 0), want.motion[0]), 't = 0 again, after the others').toBeLessThan(5e-4);
    expect(motionDiff(motionAt(b, AMPA_T), want.motion[0]), 't = the loop\'s length').toBeLessThan(5e-4);
    b.dispose();
  });

  it('has the same head tints', () => {
    const b = build(), got = coloursOf(b);
    expect(got.map(c => c.length)).toEqual(want.colours.map(c => c.length));
    got.forEach((c, i) => c.forEach((v, j) => expect(Math.abs(v - want.colours[i][j])).toBeLessThan(1e-4)));
    b.dispose();
  });

  it('the detail group switches at the same distances (the same features, radii, triangles, thresholds and places)', () => {
    const b = build(), g = b.lodGroups[0], L = want.lod, CTX = { fov: FOV, viewPx: 820 };
    expect([g.count, g.featureSize, g.triangles]).toEqual([L.count, L.featureSize, L.triangles]);
    expect(g.thresholds(FOV, 820)).toEqual(L.thresholds);
    expect(detail.stats().groups.map(x => x.name)).toContain(g.name);
    g.radius.forEach((r, i) => expect(Math.abs(r - L.radius[i]), `radius ${i}`).toBeLessThan(1e-3));
    b.update(9.5, 0, null); b.root.updateMatrixWorld(true);
    const out = {};
    for (let i = 0; i < g.count; i++) { g.position(i, out); [out.x, out.y, out.z].forEach((v, k) => expect(Math.abs(v - L.positions[i][k]), `position ${i}`).toBeLessThan(1e-3)); }
    let k = 0;
    for (let d = 20; d <= 400; d += 2) expect(Array.from(evaluate(g, { x: 5, y: 3, z: d }, CTX).lods).join(''), `distance ${d}`).toBe(L.levels[k++]);
    b.dispose();
  });

  it('the runtime reaches no generator', () => {
    const reached = reachedBy('levels/ampa/runtime.js');
    expect(reached).toContain('kit/pastel.js');
    for (const g of [...GENERATORS, 'kit/blobs.js', 'kit/proteins.js', 'kit/lipids.js', 'kit/ampaParts.js']) expect(reached, g).not.toContain(g);
  });
});
