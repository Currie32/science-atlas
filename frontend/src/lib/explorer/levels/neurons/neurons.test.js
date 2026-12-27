// "CA1 neurons" as a level package (step perf-6, plans/performance/perf-6-neuron-packages.md): the package is reproducible and
// fresh, holds the generator's geometry (same triangles in the same order, every corner within the format's rounding; the vertices
// welded), and the built scene has the meshes, materials, places and parts that the level had when it was built in the page
// (__snapshots__/neurons.json: recorded from that code).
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
import GRAPH from '../../../../knowledge/parts/neurons.json';
import { sceneOf, meshError, gridStep, reachedBy, GENERATORS } from '../packageChecks.js';
import { sources, CAP_PTS } from './bake.js';
import { NEURON_ANCHOR } from './anchor.js';

await loadLevelsForNode();
const inflate = bytes => new Uint8Array(inflateRawSync(bytes));
let first, second, decoded, S;
beforeAll(async () => {
  first = await bakeLevel('neurons');
  second = await bakeLevel('neurons');
  decoded = await decodeData(first.manifest, first.data, { inflate, decoder: MeshoptDecoder });
  S = sources();
}, 120000);

describe('the CA1 neurons bake', () => {
  it('is reproducible: two bakes give the same bytes and the same hash', () => {
    expect(second.hash).toBe(first.hash);
    expect(second.manifestText).toBe(first.manifestText);
    expect(Buffer.from(second.data).equals(Buffer.from(first.data))).toBe(true);
  });

  it('is fresh (levels.json holds what a bake gives now: npm run bake:levels) and under 200 KB', () => {
    expect(LEVELS.levels.neurons).toEqual(JSON.parse(JSON.stringify(indexEntry(first))));
    expect(first.data.length + first.manifestText.length).toBeLessThan(200 * 1024);
  });

  it('the input hash covers the generators and the files it needs', () => {
    const files = inputFiles('neurons').map(f => f.replace(/^.*\/src\//, 'src/'));
    for (const f of ['src/lib/explorer/levels/neurons/anchor.js', 'src/lib/explorer/kit/neuron.js', 'src/lib/explorer/kit/tube.js', 'src/lib/explorer/levels/hippocampus/bake.js', 'src/knowledge/parts/neurons.json']) expect(files, f).toContain(f);
  });

  it('every mesh is the generator\'s: the same triangles in the same order, each corner within the format\'s rounding', () => {
    expect(first.manifest.meshes.map(m => m.name)).toEqual(Object.keys(S.meshes));
    for (const rec of first.manifest.meshes) {
      const g = S.meshes[rec.name];
      const src = { position: g.attributes.position.array, normal: g.attributes.normal.array, index: g.index && g.index.array };
      const e = meshError(src, decoded[rec.attributes.position], decoded[rec.attributes.normal], decoded[rec.index], gridStep(first.manifest, rec.attributes.position));
      expect(e.worst, rec.name).toBeLessThanOrEqual(1);
    }
  }, 120000);

  it('the parts are in the click order, with the text and standard ids of parts/neurons.json; the other points are the generator\'s', () => {
    expect(first.manifest.parts.map(p => p.id)).toEqual(GRAPH.parts.map(n => n.id));
    for (const p of first.manifest.parts) {
      const n = GRAPH.parts.find(x => x.id === p.id);
      expect([p.name, p.text, p.body ?? null, p.xrefs], p.id).toEqual([n.name, n.text, n.body ?? null, n.xrefs]);
    }
    expect(registry.get('neurons').points.neuronAnchor).toEqual(NEURON_ANCHOR);
    expect(registry.get('neuron').anchor.at).toEqual(NEURON_ANCHOR);
    expect(first.manifest.extra.capPts).toEqual(CAP_PTS);
    expect(first.manifest.extra.somas).toEqual(S.cells.map(c => c.soma.toArray()));
  });
});

describe('CA1 neurons: the built scene is the one the level built in the page', () => {
  it('has the same meshes in the same order (triangles, materials, places, instances) and the same parts', () => {
    const got = sceneOf(registry.get('neurons').build());
    const want = JSON.parse(readFileSync(new URL('./__snapshots__/neurons.json', import.meta.url), 'utf8'));
    expect(got.parts).toEqual(want.parts);
    expect(got.meshes).toEqual(want.meshes);
  });

  it('the red blood cells flow along the capillary, in a step and in explore mode', () => {
    const b = registry.get('neurons').build(), rbc = b.parts.find(p => p.id === 'rbc').objects[0];
    const at = () => { const m = new THREE.Matrix4(); rbc.getMatrixAt(0, m); return new THREE.Vector3().setFromMatrixPosition(m); };
    const a = at(); b.ambient(0, 1); const c = at(); b.update(0, 1); const d = at();
    expect(a.distanceTo(c)).toBeGreaterThan(0.1); expect(c.distanceTo(d)).toBeGreaterThan(0.1);
  });

  it('the runtime reaches no generator', () => {
    const reached = reachedBy('levels/neurons/runtime.js');
    expect(reached).toContain('kit/instances.js');
    for (const g of GENERATORS) expect(reached, g).not.toContain(g);
  });
});
