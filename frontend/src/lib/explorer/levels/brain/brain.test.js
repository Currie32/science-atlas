// The brain as a level package (step perf-4, plans/performance/perf-4-brain-package.md): the package is reproducible and fresh, holds the
// generator's high-detail geometry (same triangles in the same order, every corner within the quantising step; the vertices welded), and the
// built scene has the meshes, materials and parts that the place had when it was built in the page (__snapshots__/brain.json: recorded
// from that place, so it fails on any change nobody meant).
import { describe, it, expect, beforeAll } from 'vitest';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as registry from '../../registry.js';
import { bakeLevel, indexEntry, inputFiles } from '../bake.js';
import { decodeData } from '../format.js';
import { decodeWebp, loadLevelsForNode } from '../node.js';
import LEVELS from '../levels.json';
import GRAPH from '../../../../knowledge/parts/brain.json';
import { brainGeometry, temporalAlphas, CEREBELLUM_AT } from '../../kit/brain.js';
import { brainBox, brainAnchor } from '../../kit/body/head.js';
import { generate, sourceOf, MESHES, PARTS } from './bake.js';
import { gridStep } from '../packageChecks.js';

await loadLevelsForNode();
const inflate = bytes => new Uint8Array(inflateRawSync(bytes));
let first, second, decoded, D;
beforeAll(async () => {
  first = await bakeLevel('brain');
  second = await bakeLevel('brain');
  decoded = await decodeData(first.manifest, first.data, { inflate, decoder: MeshoptDecoder, webp: decodeWebp });
  D = brainGeometry({ detail: 'high' });
}, 180000);

const mesh = name => first.manifest.meshes.find(m => m.name === name);

describe('the brain bake', () => {
  it('is reproducible: two bakes give the same bytes and the same hash', () => {
    expect(second.hash).toBe(first.hash);
    expect(second.manifestText).toBe(first.manifestText);
    expect(Buffer.from(second.data).equals(Buffer.from(first.data))).toBe(true);
  });

  it('is fresh (levels.json holds what a bake gives now: npm run bake:levels) and under 1 MB', () => {
    expect(LEVELS.levels.brain).toEqual(JSON.parse(JSON.stringify(indexEntry(first))));
    expect(first.data.length + first.manifestText.length).toBeLessThan(1024 * 1024);
  });

  it('the input hash covers the generator and the files it needs', () => {
    const files = inputFiles('brain').map(f => f.replace(/^.*\/src\//, 'src/'));
    for (const f of ['src/lib/explorer/levels/brain/bake.js', 'src/lib/explorer/kit/brain.js', 'src/lib/explorer/kit/body/head.js', 'src/lib/explorer/places/layout.js', 'src/knowledge/parts/brain.json']) expect(files, f).toContain(f);
  });

  it('every mesh is the generator\'s: the same triangles in the same order, each corner within the quantising step (positions half the mesh\'s grid, normals 0.05 degrees, colours 1/2000)', () => {
    expect(first.manifest.meshes.map(m => m.name)).toEqual(MESHES);
    for (const name of MESHES) {
      const src = sourceOf(D, name), rec = mesh(name), idx = decoded[rec.index];
      const pos = decoded[rec.attributes.position], nor = decoded[rec.attributes.normal], col = rec.attributes.color && decoded[rec.attributes.color];
      const tris = (src.index ? src.index.length : src.position.length / 3) / 3;
      expect(idx.length / 3, name).toBe(tris);
      expect(!!col, name).toBe(!!src.color);
      const step = gridStep(first.manifest, rec.attributes.position);
      expect(step, name).toBeGreaterThan(0);
      // how far the decoded vertex v is from the generator's vertex g, as a share of what is allowed (positions also: the weld's 1e-5)
      const off = (g, v) => {
        let w = 0;
        for (let k = 0; k < 3; k++) w = Math.max(w, Math.abs(pos[v * 3 + k] - src.position[g * 3 + k]) / (step * 0.501 + 2e-5));
        const a = [0, 1, 2].map(k => src.normal[g * 3 + k]), b = [0, 1, 2].map(k => nor[v * 3 + k]), l = Math.hypot(...a) * Math.hypot(...b);
        w = Math.max(w, l > 1e-12 ? Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / l)) * 180 / Math.PI / 0.05 : 0);
        if (col) for (let k = 0; k < 3; k++) w = Math.max(w, Math.abs(col[v * 3 + k] - src.color[g * 3 + k]) * 2000);
        return w;
      };
      let worst = 0;
      for (let t = 0; t < tris; t++) {
        const g = [0, 1, 2].map(k => (src.index ? src.index[t * 3 + k] : t * 3 + k));
        // the index codec may start a triangle at another corner (same winding): take the best of the three turns
        let best = Infinity;
        for (let r = 0; r < 3 && best > 1; r++) best = Math.min(best, Math.max(...[0, 1, 2].map(k => off(g[k], idx[t * 3 + (k + r) % 3]))));
        worst = Math.max(worst, best);
      }
      expect(worst, name).toBeLessThanOrEqual(1);
    }
  }, 120000);

  it('the temporal lobe\'s see-through alpha is the generator\'s rule at every vertex', () => {
    const pos = decoded[mesh('temporal').attributes.position], alpha = decoded[first.manifest.arrays.temporalAlpha];
    const want = temporalAlphas(generate().meshes[MESHES.indexOf('temporal')].position);
    expect(alpha.length).toBe(pos.length / 3);
    let worst = 0, low = 1;
    for (let i = 0; i < alpha.length; i++) { worst = Math.max(worst, Math.abs(alpha[i] - want[i])); low = Math.min(low, alpha[i]); }
    expect(worst).toBeLessThan(2 ** -14);
    expect(low).toBeLessThan(0.35);
  });

  it('the parts are in the click order, with the text, sources and standard ids of parts/brain.json', () => {
    expect(first.manifest.parts.map(p => p.id)).toEqual(PARTS);
    expect(GRAPH.parts.map(n => n.id)).toEqual(PARTS);
    for (const p of first.manifest.parts) {
      const n = GRAPH.parts.find(x => x.id === p.id);
      expect([p.name, p.text, p.body ?? null], p.id).toEqual([n.name, n.text, n.body ?? null]);
      expect(p.sources.map(s => s.id), p.id).toEqual(n.sources);
      expect(p.xrefs, p.id).toEqual(n.xrefs);
    }
  });

  it('the place hangs under the body where the head\'s box puts the brain (no body outline needed)', () => {
    const place = registry.get('brain');
    expect(place.anchor.at).toEqual(brainAnchor({ brain: brainBox() }));
    expect(first.place.anchor).toEqual(place.anchor);
    expect(registry.path('hippocampus')).toEqual(['body', 'brain', 'hippocampus']);
  });
});

describe('brain: the built scene is the one the place built in the page', () => {
  it('has the same meshes in the same order (triangles, materials, draw order, places) and the same parts', () => {
    const b = registry.get('brain').build();
    const meshes = [];
    b.root.updateMatrixWorld(true);
    b.root.traverse(o => { if (o.isMesh) meshes.push(o); });
    const r6 = x => { const v = Math.round(x * 1e6) / 1e6; return Object.is(v, -0) ? 0 : v; };
    const got = JSON.parse(JSON.stringify({
      meshes: meshes.map(o => ({
        name: o.name || null, triangles: o.geometry.index.count / 3,
        material: { color: '#' + o.material.color.getHexString(), opacity: r6(o.material.opacity), transparent: !!o.material.transparent, vertexColors: !!o.material.vertexColors, side: o.material.side },
        renderOrder: o.renderOrder, position: o.position.toArray().map(r6), scale: o.scale.toArray().map(r6),
      })),
      parts: b.parts.map(p => ({ id: p.id, meshes: p.objects.map(o => meshes.indexOf(o)) })),
    }));
    const want = JSON.parse(readFileSync(new URL('./__snapshots__/brain.json', import.meta.url), 'utf8'));
    expect(got.parts).toEqual(want.parts);
    expect(got.meshes).toEqual(want.meshes);
    expect(meshes[2].geometry.attributes.color.itemSize).toBe(4);   // the temporal lobe: colour and alpha
    expect(meshes[6].position.toArray()).toEqual(CEREBELLUM_AT);
  });
});
