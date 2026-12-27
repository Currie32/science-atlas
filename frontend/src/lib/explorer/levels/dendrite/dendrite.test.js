// The dendrite as a level package (step perf-9, plans/performance/perf-9-dendrite-package.md): the package is reproducible, fresh and
// small, holds the generator's geometry and random draws, and the built scene has the meshes, the 39 copies, the parts and the place that
// the level had when it was built in the page (__snapshots__/dendrite.json: recorded from that code, before places/dendrite.js went).
import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as registry from '../../registry.js';
import { bakeLevel, indexEntry, inputFiles } from '../bake.js';
import { decodeData } from '../format.js';
import { loadLevelsForNode } from '../node.js';
import LEVELS from '../levels.json';
import GRAPH from '../../../../knowledge/parts/dendrite.json';
import { resolveCite } from '../../../../knowledge/index.js';
import { sceneOf, meshError, gridStep, reachedBy, GENERATORS } from '../packageChecks.js';
import { descriptorOf } from '../motionChecks.js';
import { sources, matrixRows } from './bake.js';

await loadLevelsForNode();
const want = JSON.parse(readFileSync(new URL('./__snapshots__/dendrite.json', import.meta.url), 'utf8'));
const place = registry.get('dendrite');
const inflate = bytes => new Uint8Array(inflateRawSync(bytes));
let first, second, decoded;
beforeAll(async () => {
  first = await bakeLevel('dendrite');
  second = await bakeLevel('dendrite');
  decoded = await decodeData(first.manifest, first.data, { inflate, decoder: MeshoptDecoder });
}, 120000);

describe('the dendrite bake', () => {
  it('is reproducible: two bakes give the same bytes and the same hash', () => {
    expect(second.hash).toBe(first.hash);
    expect(second.manifestText).toBe(first.manifestText);
    expect(Buffer.from(second.data).equals(Buffer.from(first.data))).toBe(true);
  });

  it('is fresh (levels.json holds what a bake gives now: npm run bake:levels) and under 120 KB with its manifest', () => {
    expect(LEVELS.levels.dendrite).toEqual(JSON.parse(JSON.stringify(indexEntry(first))));
    expect(first.data.length + first.manifestText.length).toBeLessThan(120 * 1024);
  });

  it('the input hash covers the generator, the neuron it hangs on and the part file', () => {
    const files = inputFiles('dendrite').map(f => f.replace(/^.*\/src\//, 'src/'));
    for (const f of ['src/lib/explorer/kit/tube.js', 'src/lib/explorer/kit/pyramidal.js', 'src/lib/explorer/places/dendriteAnchors.js', 'src/knowledge/parts/dendrite.json']) expect(files, f).toContain(f);
  });

  it('every mesh is the generator\'s: the same triangles in the same order, each corner within the format\'s rounding', () => {
    const { geos } = sources();
    expect(first.manifest.meshes.map(m => m.name)).toEqual(Object.keys(geos));
    for (const rec of first.manifest.meshes) {
      const g = geos[rec.name];
      const src = { position: g.attributes.position.array, normal: g.attributes.normal.array, index: g.index && g.index.array };
      expect(meshError(src, decoded[rec.attributes.position], decoded[rec.attributes.normal], decoded[rec.index], gridStep(first.manifest, rec.attributes.position)).worst, rec.name).toBeLessThanOrEqual(1);
    }
  });

  it('holds the 39 matrices of the generator, within the format\'s rounding', () => {
    const { matrices } = sources();
    expect(Object.values(matrices).flat().length).toBe(39);
    for (const [name, list] of Object.entries(matrices)) {
      const got = decoded[first.manifest.arrays[`${name}.m`]], src = matrixRows(list);
      expect(got.length, name).toBe(src.length);
      src.forEach((v, i) => expect(Math.abs(got[i] - v), `${name} ${i}`).toBeLessThanOrEqual(Math.abs(v) * 2 ** -15 + 1e-6));
    }
  });

  it('the parts are in the click order, with the text, sources and standard ids of parts/dendrite.json', () => {
    expect(first.manifest.parts.map(p => p.id)).toEqual(GRAPH.parts.map(n => n.id));
    for (const p of first.manifest.parts) {
      const n = GRAPH.parts.find(x => x.id === p.id);
      expect([p.name, p.text, p.body ?? null, p.xrefs, p.sources.map(s => s.id)], p.id).toEqual([n.name, n.text, n.body ?? null, n.xrefs, n.sources]);
    }
  });
});

describe('the dendrite: the built level is the one that was built in the page', () => {
  const build = () => place.build();

  it('has the same place: texts, legend, labels, camera, limits, bounds, span and anchor', () => {
    expect({ ...descriptorOf(place), labels: place.labels }).toEqual(want.place);
  });

  it('has the same meshes in the same order: materials, instance counts, the same triangles drawn and the 39 matrices', () => {
    const got = sceneOf(build()), old = want.shape;
    expect(got.parts).toEqual(old.parts);
    const strip = m => ({ ...m, matrices: undefined });
    expect(got.meshes.map(strip)).toEqual(old.meshes.map(strip));
    expect(got.meshes.map(m => m.triangles)).toEqual([2440, 1440, 1440, 1080, 5824, 520]);
    expect(got.meshes.reduce((n, m) => n + (m.count || 0), 0)).toBe(39);
    got.meshes.forEach((m, i) => {
      if (!m.matrices) return;
      expect(m.matrices.length).toBe(old.meshes[i].matrices.length);
      m.matrices.forEach((v, j) => expect(Math.abs(v - old.meshes[i].matrices[j]), `mesh ${i}, ${j}`).toBeLessThan(5e-4));
    });
  });

  it('every mesh covers the same space: the same box and surface area', () => {
    const b = build(), got = [];
    b.root.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry, P = g.attributes.position, I = g.index.array, a = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
      let area = 0;
      for (let t = 0; t < I.length; t += 3) { a.fromBufferAttribute(P, I[t]); c.fromBufferAttribute(P, I[t + 1]).sub(a); d.fromBufferAttribute(P, I[t + 2]).sub(a); area += c.cross(d).length() / 2; }
      g.computeBoundingBox();
      got.push({ area, min: g.boundingBox.min.toArray(), max: g.boundingBox.max.toArray(), sphere: o.boundingSphere ? o.boundingSphere.radius : null, culled: o.frustumCulled });
    });
    expect(got.length).toBe(want.geom.length);
    got.forEach((m, i) => {
      const w = want.geom[i];
      expect(Math.abs(m.area - w.area) / w.area, `area ${i}`).toBeLessThan(1e-3);
      for (const k of ['min', 'max']) m[k].forEach((v, j) => expect(Math.abs(v - w[k][j]), `${k} ${i}`).toBeLessThan(1e-3));
      expect([m.sphere, m.culled]).toEqual([w.sphere, w.culled]);
    });
  });

  it('has the same parts, texts and sources word for word', () => {
    const parts = build().parts.map(x => ({ id: x.id, name: x.name, body: x.body || null, text: x.text, sources: x.sources.map(resolveCite), objects: x.objects.length }));
    expect(parts).toEqual(want.parts);
  });

  it('the runtime reaches no generator', () => {
    const reached = reachedBy('levels/dendrite/runtime.js');
    expect(reached).toContain('kit/instances.js');
    for (const g of [...GENERATORS, 'levels/dendrite/bake.js']) expect(reached, g).not.toContain(g);
  });
});
